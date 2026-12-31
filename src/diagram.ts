import { Graph, layout } from '@dagrejs/dagre';
import { Menu, Notice, Platform, setIcon } from 'obsidian';
import {
	type Tool, type OutlineNode, type Family, flatten, displayText, stageText, rootEditable, rootContent, parseEdgeLine, formatEdgeLine, renameInLine, conceptTextIn, keyIn, conceptKey, findLoops, mergeExternal, type ExternalMap, type ExternalRef, stageRates, splitStance, unansweredObjections, type Problem,
	buildConceptGraph, nodeAtLine, parseLine, familyOf, KINDS,
} from './core/outline.ts';
import { matrixModel, axisOf, axisText, quadrantOf } from './core/matrix.ts';
import {
	vennModel, setKey, topChild, regionOfTop, overlapText, overlapLabel, renameInOverlap, vennCenters, regionAnchor, setsAt, rectFits, regionId,
	MAX_SETS, type VennModel, type VennRegion, type Point,
} from './core/venn.ts';
import {
	type EditResult, setContent, addChild, addSibling, removeNode, moveSibling, removeNodes, moveNode, removeLine, removeLinesOnly,
} from './core/edits.ts';
import { english, t } from './i18n.ts';
import { exportForAI, exportJSON } from './core/export.ts';
import skillText from '../skills/visual-problem-solving-frameworks/SKILL.md';
import { fitScale } from './core/zoom.ts';
import {
	positioningModel, parsePosition, formatPosition, axisLabel, fraction, valueAt, pointOf, type PositioningModel,
} from './core/positioning.ts';
import { formatKpi, kpiModel, kpiValueText, parseKpi, type KpiItem } from './core/kpi.ts';
import { blockOf, blockSuffix, canvasModel, formatBlock, parseBlock, withSlot, type CanvasModel, type Slot } from './core/canvas.ts';
import { buildProblems } from './core/problems.ts';
import { toolSnippet } from './core/snippet.ts';
import { layoutTree } from './core/tree.ts';
import { layoutFishbone } from './core/fishbone.ts';
import { FUNNEL_NARROWEST, funnelWidths } from './core/funnel.ts';

let saveSnippetHandler: ((lines: string[], name: string) => void) | null = null;
export function setSaveSnippetHandler(f: (lines: string[], name: string) => void) {
	saveSnippetHandler = f;
}

function markDrop(it: { el: HTMLElement } | null, on: boolean) {
	if (!it) return;
	it.el.toggleClass('is-drop-target', on);
	it.el.parentElement?.closest<HTMLElement>('.op-quad')?.toggleClass('is-drop-into', on);
}

function edgeName(e: { line: number; external?: ExternalRef }): string {
	return e.external ? `${e.external.path}:${e.line}` : String(e.line);
}

export interface ExternalSource {
	path: string;
	maps: ExternalMap[];
	resolve: (target: string, from: string) => string;
}

export interface DiagramHost {
	apply(fn: (lines: string[]) => EditResult): void;
	externals?(start: number): Promise<ExternalSource>;
	openAt?(path: string, line: number): void;

	onSelectLine?(line: number): void;
	confirm(message: string): Promise<boolean>;
}

export interface RenderState {
	select?: number | null;
	edit?: boolean;
	part?: 'node' | 'label';
	isNew?: boolean;
	cursorLine?: number | null;
}

interface Item {
	key: string;
	el: HTMLElement;
	external?: ExternalRef;

	lines: number[];
	isRoot: boolean;
	node?: OutlineNode;
	x: number; y: number; w: number; h: number;
}

interface EdgeItem {
	line: number;
	el: HTMLElement;
	label: string;
}

export function copyText(tool: Tool, lines: string[], as: 'ai' | 'json'): string {
	const en = english();
	const msg = (p: Problem) => en.problem[p.kind];
	return as === 'ai' ? exportForAI(tool, lines, skillText, msg) : exportJSON(tool, lines, msg);
}

type Side = 'left' | 'right' | 'top' | 'bottom';

const kindName = (tool: Tool) => (tool.kind === 'matrix' ? t().matrixName : KINDS[tool.kind].name);

const HINT: Record<Family, () => string> = {
	tree: () => t().hintTree, graph: () => t().hintGraph, matrix: () => t().hintMatrix, venn: () => t().hintVenn, positioning: () => t().hintPositioning,
};
const SVG_NS = 'http://www.w3.org/2000/svg';
const ZOOM_STEPS = [50, 75, 100, 125, 150, 200];

const diagramOf = new WeakMap<Element, Diagram>();
let resizeObserver: ResizeObserver | null = null;
let fontsListening = false;
function onFontsLoaded() {
	activeDocument.querySelectorAll('.op-diagram:not(.op-measure)').forEach((el) => diagramOf.get(el)?.onFontsLoaded());
}
let outsideListening = false;
function onPointerOutside(e: PointerEvent) {
	const target = e.target as HTMLElement | null;
	if (target?.closest?.('.menu, .modal-container, .suggestion-container')) return;
	activeDocument.querySelectorAll('.op-diagram:not(.op-measure)').forEach((el) => {
		if (!target || !el.contains(target)) diagramOf.get(el)?.deselect();
	});
}
function watch(d: Diagram) {
	diagramOf.set(d.el, d);
	if (!outsideListening) {
		activeDocument.addEventListener('pointerdown', onPointerOutside, true);
		outsideListening = true;
	}
	resizeObserver ??= new ResizeObserver((entries) => entries.forEach((e) => diagramOf.get(e.target)?.onResize()));
	resizeObserver.observe(d.el);
	if (!fontsListening && activeDocument.fonts) {
		activeDocument.fonts.addEventListener('loadingdone', onFontsLoaded);
		fontsListening = true;
	}
}

export function disposeDiagrams() {
	resizeObserver?.disconnect();
	resizeObserver = null;
	if (fontsListening) activeDocument.fonts.removeEventListener('loadingdone', onFontsLoaded);
	fontsListening = false;
	if (outsideListening) activeDocument.removeEventListener('pointerdown', onPointerOutside, true);
	outsideListening = false;
}
let uid = 0;

export class Diagram {
	readonly el: HTMLElement;
	private toolbar: HTMLElement;
	private scroller: HTMLElement;
	private sizer: HTMLElement;
	private canvas: HTMLElement;
	private svg!: SVGSVGElement;
	private tool: Tool | null = null;
	private lines: string[] = [];
	private items = new Map<string, Item>();
	private edges: EdgeItem[] = [];
	private selected: { type: 'node'; key: string } | { type: 'edge'; line: number } | { type: 'region'; sets: number[]; x: number; y: number } | null = null;
	private freshOverlap: number | null = null;
	private editing = false;
	private scale = 1;
	private fitWidth = Platform.isMobile;
	private size = { w: 0, h: 0 };
	private markerId = `op-arrow-${++uid}`;

	private measuredHidden = false;

	private fixRuns = 0;
	private lastCursor: number | null = null;
	private picking: Item | null = null;
	private multi = new Set<string>();
	private actionsOpen = false;
	private actionsEl: HTMLElement;
	private venn: { m: VennModel; centers: Point[]; r: number; circles: SVGCircleElement[] } | null = null;
	private plot: { m: PositioningModel; left: number; top: number; w: number; h: number; dots: Map<string, SVGCircleElement> } | null = null;

	constructor(parent: HTMLElement, private host: DiagramHost, extraButtons?: (bar: HTMLElement) => void) {
		this.el = parent.createDiv({ cls: 'op-diagram' });
		this.toolbar = this.el.createDiv({ cls: 'op-toolbar' });
		this.scroller = this.el.createDiv({ cls: 'op-scroller' });
		this.scroller.tabIndex = 0;
		this.sizer = this.scroller.createDiv({ cls: 'op-sizer' });
		this.canvas = this.sizer.createDiv({ cls: 'op-canvas' });
		this.actionsEl = this.sizer.createDiv({ cls: 'op-actions' });
		this.actionsEl.hide();
		this.actionsEl.addEventListener('pointerdown', (e) => e.stopPropagation());
		this.buildToolbar(extraButtons);
		this.scroller.addEventListener('keydown', (e) => this.onKey(e));
		watch(this);
		this.scroller.addEventListener('pointerdown', (e) => {
			if (e.pointerType !== 'mouse' || e.button !== 0 || this.editing || this.picking || !this.canBand()) return;
			const tgt = e.target as HTMLElement | null;
			if (tgt?.closest?.('.op-node, .op-actions, button, .op-canvas-grow, [contenteditable]')) return;
			const bg = tgt === this.scroller || tgt === this.canvas || tgt === this.sizer;
			if (!e.shiftKey && !(bg && this.emptyAt(this.toCanvas(e.clientX, e.clientY)))) return;
			e.stopPropagation();
			e.preventDefault();
			this.band(e);
		}, true);
		this.scroller.addEventListener('pointerdown', (e) => {
			if (e.target === this.scroller || e.target === this.canvas || e.target === this.sizer) {
				if (this.placePickedBlock(e)) return;
				const box = this.blockAt(this.toCanvas(e.clientX, e.clientY));
				if (box && !this.editing) {
					this.onNodePointerDown(e, box);
					return;
				}
				const spot = this.family === 'positioning' && this.picking && !this.editing ? this.plotSpotAt(this.toCanvas(e.clientX, e.clientY)) : null;
				if (spot) {
					const src = this.picking!;
					this.picking = null;
					this.setSelected({ type: 'node', key: src.key });
					this.placePoint(src, spot);
					return;
				}
				const region = this.family === 'venn' && !this.editing ? this.vennRegionAt(this.toCanvas(e.clientX, e.clientY)) : null;
				if (region) {
					const src = this.picking;
					if (src) {
						this.picking = null;
						this.setSelected({ type: 'node', key: src.key });
						this.dropToRegion(src, region);
						return;
					}
					const top = region.nodes[0];
					const it = top && this.items.get(String(top.line));
					if (it) {
						this.tapItem(it);
						return;
					}
					const p = this.toCanvas(e.clientX, e.clientY);
					this.actionsOpen = true;
					this.setSelected({ type: 'region', sets: region.sets, x: p.x, y: p.y });
					this.focus();
					return;
				}
				this.picking = null;
				this.setSelected(null);
				this.scroller.focus();
			}
		});
	}

	private kindLabel!: HTMLElement;
	private hintEl!: HTMLElement;
	private problemsEl!: HTMLElement;
	private notesEl!: HTMLElement;

	onResize() {
		if (this.measuredHidden && this.isVisible()) this.relayout();
		else if (this.fitWidth && this.fit()) this.applyScale();
	}

	private fit(): boolean {
		const s = fitScale(this.size.w, this.scroller.clientWidth);
		if (s === this.scale) return false;
		this.scale = s;
		return true;
	}

	onFontsLoaded() {
		if (this.isVisible()) this.relayout();
	}

	private get family(): Family | null {
		return this.tool ? familyOf(this.tool.kind) : null;
	}

	private buildToolbar(extra?: (bar: HTMLElement) => void) {
		this.kindLabel = this.toolbar.createSpan({ cls: 'op-kind' });
		this.hintEl = this.toolbar.createSpan({ cls: 'op-hint' });
		this.problemsEl = this.el.createDiv({ cls: 'op-problems' });
		this.notesEl = this.el.createDiv({ cls: 'op-problems is-note' });
		this.toolbar.after(this.problemsEl, this.notesEl);
		this.zoomBtn = this.toolbar.createEl('button', { cls: 'op-zoom op-zoom-menu', text: '100% ▾', attr: { 'aria-label': t().zoomMenu } });
		this.zoomBtn.addEventListener('click', (e) => this.showZoomMenu(e));
		if (this.host.externals) {
			this.externalBtn = this.toolbar.createEl('button', {
				text: t().otherNotes, cls: 'op-external-toggle', attr: { 'aria-label': t().otherNotesDesc },
			});
			this.externalBtn.addEventListener('click', () => {
				this.showExternal = !this.showExternal;
				this.externalBtn!.toggleClass('is-active', this.showExternal);
				if (this.showExternal) void this.loadExternal(true);
				else this.relayout();
			});
		}
		const copy = this.toolbar.createEl('button', { cls: 'op-copy', attr: { 'aria-label': t().copyMenuDesc } });
		setIcon(copy.createSpan({ cls: 'op-copy-icon' }), 'copy');
		copy.createSpan({ cls: 'op-copy-label', text: t().copyLabel });
		copy.addEventListener('click', (e) => this.showCopyMenu(e));
		extra?.(this.toolbar);
	}

	private showCopyMenu(e: MouseEvent) {
		const menu = new Menu();
		menu.addItem((i) => i.setTitle(t().copyForAI).setIcon('bot').onClick(() => void this.copy('ai')));
		menu.addItem((i) => i.setTitle(t().copyJSON).setIcon('braces').onClick(() => void this.copy('json')));
		if (saveSnippetHandler) {
			menu.addSeparator();
			menu.addItem((i) => i.setTitle(t().saveSnippet).setIcon('bookmark-plus').onClick(() => this.saveSnippet()));
		}
		menu.showAtMouseEvent(e);
	}

	saveSnippet() {
		if (!this.tool) return;
		saveSnippetHandler?.(toolSnippet(this.tool, this.lines), this.tool.root.content);
	}

	async copy(as: 'ai' | 'json') {
		if (!this.tool) return;
		await navigator.clipboard.writeText(copyText(this.tool, this.lines, as));
		new Notice(t().copied);
	}

	private externalBtn: HTMLButtonElement | null = null;
	private showExternal = false;
	private external: ExternalSource | null = null;
	private externalAt = 0;
	private externalSig = '';

	private async loadExternal(force: boolean) {
		if (!this.host.externals || !this.tool || this.tool.kind !== 'concept-map') return;
		if (!force && Date.now() - this.externalAt < 5000) return;
		this.externalAt = Date.now();
		const src = await this.host.externals(this.tool.start);
		const sig = JSON.stringify(src.maps.map((m) => [m.path, m.line, m.graph.edges.length, m.graph.nodes.map((n) => n.raw)]));
		const changed = sig !== this.externalSig;
		this.external = src;
		this.externalSig = sig;
		if (changed || force) this.relayout();
	}

	private zoomBtn: HTMLButtonElement | null = null;

	private showZoomMenu(e: MouseEvent) {
		const menu = new Menu();
		const cur = Math.round(this.scale * 100);
		menu.addItem((i) => i.setTitle(t().zoomFit).setChecked(this.fitWidth).onClick(() => {
			this.fitWidth = true;
			this.fit();
			this.applyScale();
		}));
		for (const n of ZOOM_STEPS) {
			menu.addItem((i) => i.setTitle(`${n}%`).setChecked(!this.fitWidth && cur === n).onClick(() => {
				this.fitWidth = false;
				this.setScale(n / 100);
			}));
		}
		menu.showAtMouseEvent(e);
	}

	private setScale(s: number) {
		this.scale = Math.min(2.5, Math.max(0.3, s));
		this.applyScale();
	}

	private applyScale() {
		this.zoomBtn?.setText(`${Math.round(this.scale * 100)}% ▾`);
		this.canvas.style.transform = `scale(${this.scale})`;
		this.sizer.style.width = `${this.size.w * this.scale}px`;
		this.sizer.style.height = `${this.size.h * this.scale}px`;
		this.updateActions();
	}

	focus() {
		this.scroller.focus({ preventScroll: true });
	}

	isEditing() {
		return this.editing;
	}

	private isVisible() {
		return this.el.isConnected && this.el.getClientRects().length > 0;
	}

	private relayout() {
		if (!this.tool || this.editing) return;
		this.render(this.tool, this.lines, { cursorLine: this.lastCursor });
	}

	private checkOverflow() {
		if (!this.isVisible()) return;
		const over = Array.from(this.items.values()).some((it) =>
			it.el.scrollWidth > it.el.clientWidth + 1 || it.el.scrollHeight > it.el.clientHeight + 1);
		if (!over) {
			this.fixRuns = 0;
			return;
		}
		if (this.fixRuns >= 2) return;
		this.fixRuns++;
		window.requestAnimationFrame(() => this.relayout());
	}

	render(tool: Tool, lines: string[], state: RenderState = {}) {
		const prevSel = this.selected;
		const prevKind = this.tool?.kind;
		if (prevKind !== tool.kind || this.tool?.start !== tool.start) this.actionsOpen = false;
		this.tool = tool;
		this.lines = lines;
		this.editing = false;
		this.items.clear();
		this.edges = [];
		this.canvas.empty();
		this.kindLabel.setText(kindName(tool));
		this.hintEl.empty();
		HINT[familyOf(tool.kind)]().split(' · ').forEach((part, i) => {
			if (i) this.hintEl.append(' · ');
			this.hintEl.createSpan({ cls: 'op-hint-item', text: part });
		});
		this.showProblems(buildProblems(tool));
		this.showNotes('', []);
		this.el.dataset.kind = tool.kind;
		this.el.dataset.family = familyOf(tool.kind);
		this.externalBtn?.toggle(tool.kind === 'concept-map');
		this.svg = activeDocument.createElementNS(SVG_NS, 'svg');
		this.svg.classList.add('op-svg');
		this.canvas.appendChild(this.svg);
		this.venn = null;
		this.plot = null;
		this.board = null;

		const fam = familyOf(tool.kind);
		if (tool.kind === 'fishbone') this.buildFishbone(tool);
		else if (tool.kind === 'funnel') this.buildFunnel(tool);
		else if (tool.kind === 'stages') this.buildStages(tool);
		else if (tool.kind === 'pyramid') this.buildPyramid(tool);
		else if (tool.kind === 'canvas') this.buildCanvas(tool);
		else if (tool.kind === 'circles') this.buildCircles(tool);
		else if (tool.kind === 'cycle') this.buildCycle(tool);
		else if (fam === 'tree') this.buildTree(tool);
		else if (fam === 'graph') this.buildConcept(tool);
		else if (fam === 'matrix') this.buildMatrix(tool);
		else if (fam === 'positioning') this.buildPositioning(tool);
		else this.buildVenn(tool);
		if (this.fitWidth) this.fit();
		this.applyScale();

		this.selected = null;
		const prevMulti = [...this.multi];
		this.multi.clear();
		if (state.select != null) {
			if (state.part === 'label') {
				const e = this.edges.find((x) => x.line === state.select);
				if (e) this.setSelected({ type: 'edge', line: e.line });
			} else {
				const it = this.itemAtLine(state.select);
				if (it) this.setSelected({ type: 'node', key: it.key });
			}
		} else if (prevSel && prevKind === tool.kind) {
			if (prevSel.type === 'node' && this.items.has(prevSel.key)) this.setSelected(prevSel);
			if (prevSel.type === 'edge' && this.edges.some((e) => e.line === prevSel.line)) this.setSelected(prevSel);
		}
		if (this.picking) this.picking = this.items.get(this.picking.key) ?? null;
		if (state.select == null && prevMulti.length && prevKind === tool.kind) this.setMulti(prevMulti);
		this.updateActions();
		this.markCursor(state.cursorLine ?? null);
		if (!state.edit) this.checkOverflow();
		const sel = this.selected as Diagram['selected'];
		if (state.edit && sel) {
			this.focus();
			if (sel.type === 'node') this.startEditNode(this.items.get(sel.key)!, !!state.isNew);
			else if (sel.type === 'edge') this.startEditLabel(sel.line);
		} else if (state.select != null) {
			this.focus();
		}
	}

	private makeNodeEl(text: string, isRoot: boolean): HTMLElement {
		const el = createDiv({ cls: 'op-node' + (isRoot ? ' is-root' : '') });
		el.setText(text || '　');
		if (!text) el.addClass('is-empty');
		return el;
	}

	private kpiNodeEl(k: KpiItem, isRoot: boolean): HTMLElement {
		const el = this.makeNodeEl(k.text, isRoot);
		if (k.childOp) el.prepend(createSpan({ cls: 'op-kpi-op', text: k.childOp }));
		const v = kpiValueText(k);
		if (v) el.createDiv({ cls: 'op-kpi-value' + (k.mismatch ? ' is-mismatch' : ''), text: v });
		else if (k.value == null && k.needed != null) el.createDiv({ cls: 'op-kpi-value is-needed', text: t().kpiNeeded(formatKpi(k.needed)) });
		return el;
	}

	private measure(els: HTMLElement[]): { w: number; h: number }[] {
		return this.attached(els, (e) => {
			const r = e.getBoundingClientRect();
			return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
		});
	}

	private lineCounts(els: HTMLElement[]): number[] {
		return this.attached(els, (e) => {
			const st = getComputedStyle(e);
			const line = parseFloat(st.lineHeight) || parseFloat(st.fontSize) * 1.4;
			return Math.round((e.getBoundingClientRect().height - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom)) / line);
		});
	}

	private attached<T>(els: HTMLElement[], read: (e: HTMLElement) => T): T[] {
		const visible = this.isVisible();
		this.measuredHidden = !visible;
		const m = (visible ? this.el : activeDocument.body).createDiv({ cls: 'op-diagram op-measure' });
		const c = m.createDiv({ cls: 'op-canvas' });
		els.forEach((e) => c.appendChild(e));
		const values = els.map(read);
		els.forEach((e) => e.remove());
		m.remove();
		return values;
	}

	private treeItems(tool: Tool, cls: (n: OutlineNode) => string | null): Map<OutlineNode, Item> {
		const nodes = flatten(tool.root);
		const els = nodes.map((n) => {
			const el = this.makeNodeEl(tool.kind === 'funnel' && n.depth === 1 ? stageText(n.content) : displayText(n.content), n === tool.root);
			const c = cls(n);
			if (c) el.addClass(c);
			return el;
		});
		const sizes = this.measure(els);
		const byNode = new Map<OutlineNode, Item>();
		nodes.forEach((n, i) => {
			const it: Item = {
				key: String(n.line), el: els[i], lines: [n.line], isRoot: n === tool.root, node: n,
				x: 0, y: 0, w: sizes[i].w, h: sizes[i].h,
			};
			byNode.set(n, it);
			this.items.set(it.key, it);
		});
		return byNode;
	}

	private placeAll(pad: number) {
		let maxX = 0, maxY = 0;
		for (const it of this.items.values()) {
			this.placeEl(it);
			maxX = Math.max(maxX, it.x + it.w);
			maxY = Math.max(maxY, it.y + it.h);
		}
		return { maxX: maxX + pad, maxY: maxY + pad };
	}

	private shape(tag: 'polygon' | 'circle' | 'rect', attrs: Record<string, string | number>, cls: string): SVGElement {
		const el = activeDocument.createElementNS(SVG_NS, tag);
		for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
		el.classList.add(cls);
		this.svg.appendChild(el);
		return el;
	}

	private buildFunnel(tool: Tool) {
		const PAD = 16, BAND_PAD = 10, ITEM_GAP = 4, SIDE_GAP = 28, INDENT = 14, RATE_W = 64, CALLOUT_GAP = 24;
		const byNode = this.treeItems(tool, (n) => (n.depth === 1 ? 'op-funnel-stage' : n.depth >= 2 ? 'op-side-item' : null));
		const head = byNode.get(tool.root)!;
		const stages = tool.root.children;
		const stageItems = stages.map((s) => byNode.get(s)!);
		const { width: W, labelMax } = funnelWidths(stageItems.map((it) => it.w));
		const narrowed = stageItems.filter((it, i) => it.w > labelMax[i]);
		const natural = narrowed.map((it) => ({ w: it.w, h: it.h }));
		narrowed.forEach((it) => {
			it.el.style.maxWidth = `${Math.floor(labelMax[stageItems.indexOf(it)])}px`;
		});
		this.measure(narrowed.map((it) => it.el)).forEach((size, i) => Object.assign(narrowed[i], size));
		const lines = this.lineCounts(narrowed.map((it) => it.el));
		const outside = stageItems.map((it) => {
			const k = narrowed.indexOf(it);
			if (k < 0 || lines[k] <= 3) return false;
			it.el.style.maxWidth = '';
			Object.assign(it, natural[k]);
			return true;
		});
		const Wmin = W * FUNNEL_NARROWEST;
		const n = Math.max(stages.length, 1);
		const widthAt = (i: number) => W - (W - Wmin) * (i / n);
		const leftRoom = Math.max(RATE_W + W / 2, ...stageItems.map((it, i) => (outside[i] ? widthAt(i) / 2 + CALLOUT_GAP + it.w : 0)));
		const cx = PAD + leftRoom;
		head.x = cx - head.w / 2;
		head.y = PAD;
		let y = PAD + head.h + 12;
		const rates = stageRates(stages.map((s) => s.content));
		const sideX = cx + W / 2 + SIDE_GAP;
		stages.forEach((s, i) => {
			const it = byNode.get(s)!;
			const subs = flatten(s).filter((d) => d !== s);
			const subH = subs.reduce((a, d) => a + byNode.get(d)!.h + ITEM_GAP, 0);
			const h = Math.max(it.h, subH) + BAND_PAD * 2;
			const w1 = widthAt(i), w2 = widthAt(i + 1);
			this.shape('polygon', {
				points: `${cx - w1 / 2},${y} ${cx + w1 / 2},${y} ${cx + w2 / 2},${y + h} ${cx - w2 / 2},${y + h}`,
			}, 'op-funnel-band').style.setProperty('--op-band', String(0.12 + 0.5 * (i / n)));
			const my = y + h / 2;
			it.y = my - it.h / 2;
			if (outside[i]) {
				it.x = cx - w1 / 2 - CALLOUT_GAP - it.w;
				this.path(`M ${it.x + it.w + 4} ${my} L ${cx} ${my}`, false).classList.add('op-callout-line');
			} else {
				it.x = cx - it.w / 2;
			}

			let sy = y + h / 2 - subH / 2;
			for (const d of subs) {
				const di = byNode.get(d)!;
				di.x = sideX + (d.depth - 2) * INDENT;
				di.y = sy;
				const ey = sy + di.h / 2;
				const edgeX = cx + (w1 + (w2 - w1) * ((ey - y) / h)) / 2;
				if (d.depth === 2) this.path(`M ${edgeX + 4} ${ey} L ${di.x - 4} ${ey}`, false).classList.add('op-side-line');
				sy += di.h + ITEM_GAP;
			}

			const r = rates[i];
			if (r != null) {
				const el = createDiv({ cls: 'op-funnel-rate' });
				el.setText(`↓ ${r >= 0.1 ? Math.round(r * 100) : (r * 100).toFixed(1)}%`);
				el.style.left = `${cx - w1 / 2 - 8}px`;
				el.style.top = `${y}px`;
				this.canvas.appendChild(el);
			}
			y += h + 2;
		});
		const { maxX, maxY } = this.placeAll(PAD);
		this.setSize(Math.max(maxX, cx + W / 2 + PAD), Math.max(maxY, y + PAD));
	}

	private buildPyramid(tool: Tool) {
		const PAD = 16, BAND_PAD = 10, ITEM_GAP = 4, SIDE_GAP = 24, INDENT = 14, SLOPE = 1.6, FIT = 20, MIN_W = 240, INSIDE_MAX = 140, CALLOUT_GAP = 24;
		const byNode = this.treeItems(tool, (n) => (n.depth === 1 ? 'op-funnel-stage' : n.depth >= 2 ? 'op-side-item' : null));
		const head = byNode.get(tool.root)!;
		const levels = tool.root.children;
		const apex = PAD + head.h + 12;
		const bands = levels.map((lv) => {
			const it = byNode.get(lv)!;
			const subs = flatten(lv).filter((d) => d !== lv);
			const subH = subs.reduce((a, d) => a + byNode.get(d)!.h + ITEM_GAP, 0);
			return { lv, it, subs, subH, h: Math.max(it.h, subH) + BAND_PAD * 2, top: 0, labelTop: 0, outside: false };
		});
		let y = apex;
		for (const b of bands) {
			const need = apex + (b.it.w + FIT) / SLOPE;
			b.top = y;
			b.labelTop = y + (b.h - b.it.h) / 2;
			if (b.labelTop < need) {
				if (b.it.w > INSIDE_MAX) {
					b.outside = true;
				} else {
					b.h = Math.max(b.h, need - y + b.it.h + BAND_PAD);
					b.labelTop = y + b.h - b.it.h - BAND_PAD;
				}
			}
			y += b.h + 2;
		}
		const base = Math.max(MIN_W, (y - apex) * SLOPE);
		const slope = base / Math.max(y - apex, 1);
		const widthAt = (yy: number) => (yy - apex) * slope;
		const calloutLeft = (b: (typeof bands)[number]) => -widthAt(b.top + b.h) / 2 - CALLOUT_GAP - b.it.w;
		const leftRoom = Math.max(Math.max(base, head.w) / 2, ...bands.filter((b) => b.outside).map((b) => -calloutLeft(b)));
		const cx = PAD + leftRoom;
		head.x = cx - head.w / 2;
		head.y = PAD;
		const n = Math.max(levels.length, 1);
		bands.forEach((b, i) => {
			const y1 = b.top, y2 = b.top + b.h, w1 = widthAt(y1), w2 = widthAt(y2);
			this.shape('polygon', {
				points: `${cx - w1 / 2},${y1} ${cx + w1 / 2},${y1} ${cx + w2 / 2},${y2} ${cx - w2 / 2},${y2}`,
			}, 'op-funnel-band').style.setProperty('--op-band', String(0.62 - 0.5 * (i / n)));
			if (b.outside) {
				const my = y1 + b.h / 2;
				b.it.x = cx + calloutLeft(b);
				b.it.y = my - b.it.h / 2;
				this.path(`M ${b.it.x + b.it.w + 4} ${my} L ${cx} ${my}`, false).classList.add('op-callout-line');
			} else {
				b.it.x = cx - b.it.w / 2;
				b.it.y = b.labelTop;
			}
			let sy = y1 + b.h / 2 - b.subH / 2;
			const sideX = cx + w2 / 2 + SIDE_GAP;
			for (const d of b.subs) {
				const di = byNode.get(d)!;
				di.x = sideX + (d.depth - 2) * INDENT;
				di.y = sy;
				const ey = sy + di.h / 2;
				if (d.depth === 2) this.path(`M ${cx + widthAt(ey) / 2 + 4} ${ey} L ${di.x - 4} ${ey}`, false).classList.add('op-side-line');
				sy += di.h + ITEM_GAP;
			}
		});
		const { maxX, maxY } = this.placeAll(PAD);
		this.setSize(Math.max(maxX, cx + base / 2 + PAD), Math.max(maxY, y + PAD));
	}

	private buildCanvas(tool: Tool) {
		const PAD = 16, GAP = 6, IPAD = 10, ITEM_GAP = 6, MIN_UNIT = 80, MIN_ROW_W = 360, MIN_H = 72, TITLE_GAP = 8, HOLE_H = 36;
		const m = canvasModel(tool);
		const entries: { node: OutlineNode; el: HTMLElement }[] = [];
		const add = (node: OutlineNode, el: HTMLElement) => {
			entries.push({ node, el });
			return el;
		};
		add(tool.root, this.makeNodeEl(displayText(tool.root.content), true));
		const blocks = m.blocks.map((b) => {
			const title = add(b.node, this.makeNodeEl(b.text, false));
			title.addClass('op-canvas-title');
			if (b.total != null) title.createDiv({ cls: 'op-kpi-value', text: `= ${formatKpi(b.total)}` });
			const items = flatten(b.node).filter((d) => d !== b.node).map((d) => {
				const k = parseKpi(d.content);
				const el = add(d, this.makeNodeEl(k.text, false));
				el.addClass('op-canvas-item');
				if (d.depth >= 3) el.addClass('is-sub');
				if (k.written != null) el.createSpan({ cls: 'op-canvas-value', text: formatKpi(k.written, k.percent) });
				return { node: d, el };
			});
			return { b, title, items };
		});
		const sizes = this.measure(entries.map((e) => e.el));
		entries.forEach((e, i) => {
			const it: Item = {
				key: String(e.node.line), el: e.el, lines: [e.node.line], isRoot: e.node === tool.root, node: e.node,
				x: 0, y: 0, w: sizes[i].w, h: sizes[i].h,
			};
			this.items.set(it.key, it);
		});
		const item = (n: OutlineNode) => this.items.get(String(n.line))!;
		const { cols, rows } = m.layout;
		let unit = Math.max(MIN_UNIT, MIN_ROW_W / cols);
		for (const bl of blocks) {
			const need = Math.max(item(bl.b.node).w, ...bl.items.map((x) => item(x.node).w)) + 2 * IPAD;
			unit = Math.max(unit, (need - (bl.b.slot.colSpan - 1) * GAP) / bl.b.slot.colSpan);
		}
		const widthOf = (span: number) => span * unit + (span - 1) * GAP;
		const flows = blocks.map((bl) => {
			const inner = widthOf(bl.b.slot.colSpan) - 2 * IPAD;
			let x = 0, y = 0, lineH = 0;
			const pos = bl.items.map((x0) => {
				const it = item(x0.node);
				if (x > 0 && x + it.w > inner) {
					x = 0;
					y += lineH + ITEM_GAP;
					lineH = 0;
				}
				const p = { it, dx: x, dy: y };
				x += it.w + ITEM_GAP;
				lineH = Math.max(lineH, it.h);
				return p;
			});
			const flowH = pos.length ? y + lineH : 0;
			return { pos, need: IPAD + item(bl.b.node).h + (flowH ? TITLE_GAP + flowH : 0) + IPAD };
		});
		const rowH = new Array<number>(rows).fill(MIN_H);
		const spanH = (row: number, span: number) => rowH.slice(row, row + span).reduce((a, h) => a + h, 0) + (span - 1) * GAP;
		blocks.forEach((bl, i) => {
			if (bl.b.slot.rowSpan === 1) rowH[bl.b.slot.row] = Math.max(rowH[bl.b.slot.row], flows[i].need);
		});
		blocks.forEach((bl, i) => {
			const { row, rowSpan } = bl.b.slot;
			const short = flows[i].need - spanH(row, rowSpan);
			if (rowSpan > 1 && short > 0) for (let r = row; r < row + rowSpan; r++) rowH[r] += short / rowSpan;
		});
		const head = item(tool.root);
		head.x = PAD;
		head.y = PAD;
		const top = PAD + head.h + 12;
		const rowY = (row: number) => top + rowH.slice(0, row).reduce((a, h) => a + h + GAP, 0);
		const rect = (x: number, y: number, w: number, h: number, cls: string) =>
			this.shape('rect', { x, y, width: w, height: h, rx: 6 }, cls);
		const rects = new Map<OutlineNode, SVGElement>();
		blocks.forEach((bl, i) => {
			const { col, row, colSpan, rowSpan } = bl.b.slot;
			const bx = PAD + col * (unit + GAP), by = rowY(row);
			rects.set(bl.b.node, rect(bx, by, widthOf(colSpan), spanH(row, rowSpan), 'op-canvas-block'));
			const t = item(bl.b.node);
			t.x = bx + IPAD;
			t.y = by + IPAD;
			for (const p of flows[i].pos) {
				p.it.x = bx + IPAD + p.dx;
				p.it.y = by + IPAD + t.h + TITLE_GAP + p.dy;
			}
		});
		const board = { m, unit, gap: GAP, pad: PAD, top, rowH: [...rowH, HOLE_H], minH: MIN_H, rects };
		this.board = board;
		{
			for (const bl of blocks) {
				const r = this.slotRect(bl.b.slot);
				for (const side of ['left', 'right', 'bottom'] as const) {
					const h = this.canvas.createDiv({ cls: `op-canvas-handle is-${side}` });
					h.dataset.block = String(bl.b.node.line);
					const vertical = side !== 'bottom';
					const grip = 'var(--op-grip) / 2';
					h.style.left = side === 'bottom' ? `${r.x + 12}px` : `calc(${side === 'right' ? r.x + r.w : r.x}px - ${grip})`;
					h.style.top = side === 'bottom' ? `calc(${r.y + r.h}px - ${grip})` : `${r.y + 12}px`;
					h.style.width = vertical ? 'var(--op-grip)' : `${Math.max(8, r.w - 24)}px`;
					h.style.height = vertical ? `${Math.max(8, r.h - 24)}px` : 'var(--op-grip)';
					h.addEventListener('pointerdown', (e) => this.resizeBlock(e, bl.b.node, side));
				}
				const ARROW: Record<Side, [string, string]> = { left: ['', '→'], right: ['', '←'], top: ['', '↓'], bottom: ['', '↑'] };
				const w = t();
				for (const side of ['left', 'right', 'top', 'bottom'] as const) {
					for (const by of [1, -1] as const) {
						if (!this.grown(bl.b.node, side, by)) continue;
						const g = this.canvas.createDiv({ cls: `op-canvas-grow is-${side}${by < 0 ? ' is-shrink' : ''}`, text: by < 0 ? ARROW[side][1] : '',
							attr: { role: 'button', 'aria-label': by > 0 ? w.growBlock : w.shrinkBlock } });
						g.dataset.block = String(bl.b.node.line);
						const across = side === 'left' || side === 'right';
						if (by > 0) {
							const edge = side === 'left' ? r.x : side === 'right' ? r.x + r.w : side === 'top' ? r.y : r.y + r.h;
							g.style.left = across ? `${edge - 12}px` : `${r.x + 12}px`;
							g.style.top = across ? `${r.y + 12}px` : `${edge - 12}px`;
							g.style.width = across ? '24px' : `${Math.max(24, r.w - 24)}px`;
							g.style.height = across ? `${Math.max(24, r.h - 24)}px` : '24px';
						} else {
							const cx = side === 'left' ? r.x + 22 : side === 'right' ? r.x + r.w - 22 : r.x + r.w / 2;
							const cy = side === 'top' ? r.y + 22 : side === 'bottom' ? r.y + r.h - 22 : r.y + r.h / 2;
							g.style.left = `${cx - 12}px`;
							g.style.top = `${cy - 12}px`;
						}
						g.addEventListener('pointerdown', (e) => e.stopPropagation());
						g.addEventListener('click', (e) => {
							e.stopPropagation();
							this.growBlock(bl.b.node, side, by);
						});
					}
				}
			}
		}
		for (const hole of m.holes) {
			const r = this.slotRect(hole);
			const newCol = hole.col === cols;
			const h = this.canvas.createDiv({ cls: `op-canvas-hole${hole.row === rows ? ' is-new-row' : ''}${newCol ? ' is-new-col' : ''}`, text: '+',
				attr: { 'aria-label': newCol ? t().addColumn : t().addBlock, role: 'button' } });
			h.style.left = `${r.x}px`;
			h.style.top = `${r.y}px`;
			h.style.width = `${newCol ? HOLE_H : r.w}px`;
			h.style.height = `${r.h}px`;
			h.addEventListener('pointerdown', (e) => e.stopPropagation());
			h.addEventListener('click', (e) => {
				e.stopPropagation();
				this.useHole(hole);
			});
		}
		const { maxX, maxY } = this.placeAll(PAD);
		this.setSize(Math.max(maxX, PAD + widthOf(cols) + (m.reach > cols ? GAP + HOLE_H : 0) + PAD), Math.max(maxY, rowY(rows) + HOLE_H + PAD));
	}

	private board: {
		m: CanvasModel; unit: number; gap: number; pad: number; top: number; rowH: number[]; minH: number;
		rects: Map<OutlineNode, SVGElement>;
	} | null = null;

	private rowTop(row: number): number {
		const b = this.board!;
		let y = b.top;
		for (let r = 0; r < row; r++) y += (b.rowH[r] ?? b.minH) + b.gap;
		return y;
	}

	private slotRect(sl: Slot): { x: number; y: number; w: number; h: number } {
		const b = this.board!;
		const x = b.pad + sl.col * (b.unit + b.gap);
		const y = this.rowTop(sl.row);
		return { x, y, w: sl.colSpan * b.unit + (sl.colSpan - 1) * b.gap, h: this.rowTop(sl.row + sl.rowSpan) - b.gap - y };
	}

	private cellAt(p: { x: number; y: number }): { row: number; col: number } {
		const b = this.board!;
		const col = Math.max(0, Math.min(b.m.reach - 1, Math.floor((p.x - b.pad) / (b.unit + b.gap))));
		let row = 0;
		while (row < b.m.layout.rows && p.y >= this.rowTop(row + 1)) row++;
		return { row: Math.max(0, row), col };
	}

	private placeBlock(node: OutlineNode, slot: Slot) {
		const b = this.board;
		if (!b) return;
		const targets = b.m.blocks.map((bl) => ({ line: bl.node.line, expected: this.lines[bl.node.line], slot: bl.node === node ? slot : bl.slot }));
		this.host.apply((lines) => {
			let out = lines;
			for (const tg of targets) out = setContent(out, tg.line, tg.expected, withSlot(parseLine(tg.expected).content, tg.slot));
			return { lines: out, select: node.line };
		});
	}

	private showTarget(sl: Slot | null) {
		this.svg.querySelector('.op-canvas-target')?.remove();
		if (!sl) return;
		const r = this.slotRect(sl);
		this.shape('rect', { x: r.x, y: r.y, width: r.w, height: Math.max(r.h, 24), rx: 6 }, 'op-canvas-target');
	}

	private resizeBlock(e: PointerEvent, node: OutlineNode, side: 'left' | 'right' | 'bottom') {
		const b = this.board;
		const bl = b?.m.blocks.find((x) => x.node === node);
		if (!b || !bl || this.editing || e.button !== 0) return;
		e.preventDefault();
		e.stopPropagation();
		const orig = bl.slot;
		let next: Slot = orig;
		const toCanvas = (cx: number, cy: number) => {
			const r = this.canvas.getBoundingClientRect();
			return { x: (cx - r.left) / this.scale, y: (cy - r.top) / this.scale };
		};
		const onMove = (ev: PointerEvent) => {
			const p = toCanvas(ev.clientX, ev.clientY);
			const cell = this.cellAt(p);
			const right = orig.col + orig.colSpan - 1, bottom = orig.row + orig.rowSpan - 1;
			if (side === 'right') next = { ...orig, colSpan: Math.max(orig.col, cell.col) - orig.col + 1 };
			else if (side === 'left') next = { ...orig, col: Math.min(cell.col, right), colSpan: right - Math.min(cell.col, right) + 1 };
			else next = { ...orig, rowSpan: Math.max(orig.row, Math.min(cell.row, bottom + 1)) - orig.row + 1 };
			this.showTarget(next);
		};
		const end = (commit: boolean) => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			this.showTarget(null);
			if (commit && (next.col !== orig.col || next.colSpan !== orig.colSpan || next.rowSpan !== orig.rowSpan)) this.placeBlock(node, next);
		};
		const onUp = () => end(true);
		const onCancel = () => end(false);
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	private useHole(hole: Slot) {
		const tool = this.tool;
		if (!tool || this.editing) return;
		if (this.pickingBlock()) {
			const src = this.picking!;
			const bl = this.board!.m.blocks.find((b) => b.node === src.node);
			this.picking = null;
			this.setSelected({ type: 'node', key: src.key });
			if (bl) {
				const col = Math.max(0, Math.min(this.board!.m.reach - bl.slot.colSpan, hole.col));
				this.placeBlock(bl.node, { ...bl.slot, col, row: hole.row });
			}
			return;
		}
		const root = tool.root.line;
		this.host.apply((lines) => addChild(lines, root, lines[root], formatBlock('', hole).trim()));
	}

	private blockAt(p: { x: number; y: number }): Item | null {
		const b = this.board;
		if (!b || this.tool?.kind !== 'canvas') return null;
		for (const bl of b.m.blocks) {
			const r = this.slotRect(bl.slot);
			if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return this.items.get(String(bl.node.line)) ?? null;
		}
		return null;
	}

	private pickingBlock(): boolean {
		const src = this.picking;
		return !!src && !!this.board && this.tool?.kind === 'canvas' && src.node?.parent === this.tool.root;
	}

	private growBlock(node: OutlineNode, side: Side, by: 1 | -1) {
		const next = this.grown(node, side, by);
		if (next) this.placeBlock(node, next);
	}

	private grown(node: OutlineNode, side: Side, by: 1 | -1): Slot | null {
		const b = this.board;
		const bl = b?.m.blocks.find((x) => x.node === node);
		if (!b || !bl) return null;
		const s = bl.slot;
		const next: Slot = side === 'left' ? { ...s, col: s.col - by, colSpan: s.colSpan + by }
			: side === 'right' ? { ...s, colSpan: s.colSpan + by }
			: side === 'top' ? { ...s, row: s.row - by, rowSpan: s.rowSpan + by }
			: { ...s, rowSpan: s.rowSpan + by };
		if (next.col < 0 || next.row < 0 || next.colSpan < 1 || next.rowSpan < 1 || next.col + next.colSpan > b.m.reach) return null;
		if (by < 0) return next;
		const hit = (o: Slot) => o.col < next.col + next.colSpan && next.col < o.col + o.colSpan && o.row < next.row + next.rowSpan && next.row < o.row + o.rowSpan;
		return b.m.blocks.some((x) => x.node !== node && hit(x.slot)) ? null : next;
	}

	private placePickedBlock(e: PointerEvent): boolean {
		if (!this.pickingBlock() || this.editing) return false;
		const src = this.picking!;
		const bl = this.board!.m.blocks.find((b) => b.node === src.node);
		if (!bl) return false;
		const cell = this.cellAt(this.toCanvas(e.clientX, e.clientY));
		const col = Math.max(0, Math.min(this.board!.m.reach - bl.slot.colSpan, cell.col));
		this.picking = null;
		this.setSelected({ type: 'node', key: src.key });
		if (col !== bl.slot.col || cell.row !== bl.slot.row) this.placeBlock(bl.node, { ...bl.slot, col, row: cell.row });
		return true;
	}

	private dragBlock(e: PointerEvent, it: Item) {
		const b = this.board;
		const bl = b?.m.blocks.find((x) => x.node === it.node);
		if (!b || !bl) return;
		e.stopPropagation();
		const startX = e.clientX, startY = e.clientY;
		const toCanvas = (cx: number, cy: number) => {
			const r = this.canvas.getBoundingClientRect();
			return { x: (cx - r.left) / this.scale, y: (cy - r.top) / this.scale };
		};
		const grab = this.cellAt(toCanvas(startX, startY));
		const dc = Math.max(0, grab.col - bl.slot.col), dr = Math.max(0, grab.row - bl.slot.row);
		let dragging = false;
		let next: Slot | null = null;
		const onMove = (ev: PointerEvent) => {
			if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
			if (!dragging) {
				dragging = true;
				this.actionsEl.hide();
				it.el.addClass('is-drag-source');
			}
			const cell = this.cellAt(toCanvas(ev.clientX, ev.clientY));
			const col = Math.max(0, Math.min(b.m.reach - bl.slot.colSpan, cell.col - dc));
			next = { ...bl.slot, col, row: Math.max(0, cell.row - dr) };
			this.showTarget(next);
		};
		const end = (commit: boolean) => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			it.el.removeClass('is-drag-source');
			this.showTarget(null);
			if (!dragging) {
				if (commit) this.tapItem(it);
				return;
			}
			if (commit && next && (next.col !== bl.slot.col || next.row !== bl.slot.row)) this.placeBlock(it.node!, next);
			else this.updateActions();
		};
		const onUp = () => end(true);
		const onCancel = () => end(false);
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	private buildStages(tool: Tool) {
		const PAD = 16, PADX = 12, PADY = 10, GAP = 4, ITEM_GAP = 4, INDENT = 12, MIN_W = 96, MIN_H = 44;
		const byNode = this.treeItems(tool, (n) => (n.depth === 1 ? 'op-chevron-step' : n.depth >= 2 ? 'op-side-item' : null));
		const head = byNode.get(tool.root)!;
		head.x = PAD;
		head.y = PAD;
		const steps = tool.root.children;
		const top = PAD + head.h + 14;
		const H = Math.max(MIN_H, ...steps.map((st) => byNode.get(st)!.h + 2 * PADY));
		const tip = Math.round(H * 0.3);
		const n = Math.max(steps.length, 1);
		let x = PAD, maxY = top + H;
		steps.forEach((st, i) => {
			const it = byNode.get(st)!;
			const subs = flatten(st).filter((d) => d !== st);
			const itemsW = Math.max(0, ...subs.map((d) => byNode.get(d)!.w + (d.depth - 2) * INDENT));
			const w = Math.max(MIN_W, it.w + tip + 2 * PADX, itemsW);
			const notch = i === 0 ? `${x},${top + H}` : `${x},${top + H} ${x + tip},${top + H / 2}`;
			this.shape('polygon', {
				points: `${x},${top} ${x + w},${top} ${x + w + tip},${top + H / 2} ${x + w},${top + H} ${notch}`,
			}, 'op-chevron').style.setProperty('--op-band', String(0.15 + 0.45 * (i / n)));
			const bodyLeft = i === 0 ? x : x + tip;
			it.x = bodyLeft + (x + w - bodyLeft - it.w) / 2;
			it.y = top + (H - it.h) / 2;
			let y = top + H + 10;
			for (const d of subs) {
				const di = byNode.get(d)!;
				di.x = x + (i === 0 ? 0 : tip / 2) + (d.depth - 2) * INDENT;
				di.y = y;
				y += di.h + ITEM_GAP;
			}
			maxY = Math.max(maxY, y);
			x += w + GAP;
		});
		const { maxX, maxY: placedY } = this.placeAll(PAD);
		this.setSize(Math.max(maxX, x + tip + PAD), Math.max(placedY, maxY + PAD));
	}

	private buildCircles(tool: Tool) {
		const PAD = 16, IPAD = 10, ITEM_GAP = 4, INDENT = 12, TITLE_GAP = 6, ITEM_INSIDE_MAX = 120, TITLE_INSIDE_MAX = 160, MIN_BAND = 24, CALLOUT_GAP = 32, GROUP_GAP = 10;
		const byNode = this.treeItems(tool, (n) => (n.depth === 1 ? 'op-ring-title' : n.depth >= 2 ? 'op-ring-item' : null));
		const head = byNode.get(tool.root)!;
		const rings = tool.root.children;
		const stackH = (xs: OutlineNode[]) => xs.reduce((a, d) => a + byNode.get(d)!.h + ITEM_GAP, 0) - (xs.length ? ITEM_GAP : 0);
		const widthOf = (d: OutlineNode) => byNode.get(d)!.w + (d.depth - 2) * INDENT;
		const tooWide = (item: OutlineNode) => flatten(item).some((d) => widthOf(d) > ITEM_INSIDE_MAX);

		const rel: { it: Item; dx: number; dy: number }[] = [];
		const callouts: { ring: number; nodes: OutlineNode[] }[] = [];
		const radii: number[] = [];
		let r = 0;
		const center = rings.length ? byNode.get(rings[0])! : null;
		if (center && center.w > TITLE_INSIDE_MAX) {
			center.el.style.maxWidth = `${TITLE_INSIDE_MAX}px`;
			Object.assign(center, this.measure([center.el])[0]);
		}
		rings.forEach((ring, k) => {
			const title = byNode.get(ring)!;
			const titleOut = k > 0 && title.w > TITLE_INSIDE_MAX;
			if (titleOut) callouts.push({ ring: k, nodes: [ring] });
			const inside: OutlineNode[] = [];
			for (const item of ring.children) {
				if (tooWide(item)) callouts.push({ ring: k, nodes: flatten(item) });
				else inside.push(...flatten(item));
			}
			if (k === 0) {
				const h = title.h + (inside.length ? TITLE_GAP + stackH(inside) : 0);
				const w = Math.max(title.w, ...inside.map(widthOf));
				let y = -h / 2;
				rel.push({ it: title, dx: -title.w / 2, dy: y });
				y += title.h + TITLE_GAP;
				for (const d of inside) {
					const it = byNode.get(d)!;
					rel.push({ it, dx: -w / 2 + (d.depth - 2) * INDENT, dy: y });
					y += it.h + ITEM_GAP;
				}
				r = Math.hypot(w / 2, h / 2) + IPAD;
			} else {
				const stackW = Math.max(0, ...inside.map(widthOf));
				const stack = stackH(inside);
				let outer = r + IPAD + Math.max(titleOut ? MIN_BAND : title.h + IPAD, inside.length ? stack + IPAD : 0);
				if (inside.length) outer = Math.max(outer, Math.hypot(stackW / 2, r + IPAD + stack) + IPAD);
				let y = r + IPAD;
				for (const d of inside) {
					const it = byNode.get(d)!;
					rel.push({ it, dx: -stackW / 2 + (d.depth - 2) * INDENT, dy: y });
					y += it.h + ITEM_GAP;
				}
				if (!titleOut) {
					for (let i = 0; i < 20; i++) {
						const need = Math.hypot(title.w / 2, (r + outer) / 2 + title.h / 2) + IPAD;
						if (need <= outer) break;
						outer = need;
					}
					rel.push({ it: title, dx: -title.w / 2, dy: -(r + outer) / 2 - title.h / 2 });
				}
				r = outer;
			}
			radii.push(r);
		});
		const R = radii.length ? radii[radii.length - 1] : 40;
		const cx = PAD + Math.max(R, head.w / 2);
		const cy = PAD + head.h + 12 + R;
		head.x = cx - head.w / 2;
		head.y = PAD;

		[...radii].reverse().forEach((rad, i) => {
			const k = radii.length - 1 - i;
			this.shape('circle', { cx, cy, r: rad }, 'op-ring').style.setProperty('--op-band', String(0.08 + 0.4 * ((radii.length - 1 - k) / Math.max(radii.length, 1))));
		});
		for (const p of rel) {
			p.it.x = cx + p.dx;
			p.it.y = cy + p.dy;
		}

		const colX = cx + R + CALLOUT_GAP;
		const groupH = (g: (typeof callouts)[number]) => stackH(g.nodes);
		const total = callouts.reduce((a, g) => a + groupH(g), 0) + GROUP_GAP * Math.max(callouts.length - 1, 0);
		let gy = Math.max(head.y + head.h + 12, cy - total / 2);
		for (const g of callouts) {
			let y = gy;
			for (const d of g.nodes) {
				const it = byNode.get(d)!;
				it.x = colX + Math.max(d.depth - 2, 0) * INDENT;
				it.y = y;
				y += it.h + ITEM_GAP;
			}
			const first = byNode.get(g.nodes[0])!;
			const ly = first.y + first.h / 2;
			const mid = g.ring === 0 ? radii[0] * 0.75 : (radii[g.ring - 1] + radii[g.ring]) / 2;
			const angle = Math.atan2(ly - cy, colX - cx);
			this.path(`M ${colX - 4} ${ly} L ${cx + mid * Math.cos(angle)} ${cy + mid * Math.sin(angle)}`, false).classList.add('op-callout-line');
			gy += groupH(g) + GROUP_GAP;
		}
		const { maxX, maxY } = this.placeAll(PAD);
		this.setSize(Math.max(maxX, cx + R + PAD), Math.max(maxY, cy + R + PAD));
	}

	private buildCycle(tool: Tool) {
		const PAD = 16, GAP = 28, NOTE_GAP = 12, ITEM_GAP = 4, INDENT = 12;
		const byNode = this.treeItems(tool, (n) => (n.depth >= 2 ? 'op-side-item' : null));
		const head = byNode.get(tool.root)!;
		const steps = tool.root.children;
		const n = steps.length;
		const sizes = steps.map((s) => byNode.get(s)!);

		const around = sizes.reduce((a, it) => a + Math.max(it.w, it.h) + GAP, 0);
		const biggest = Math.max(0, ...sizes.map((it) => Math.hypot(it.w, it.h) / 2));
		const r = Math.max(70, around / (2 * Math.PI), head.w / 2 + biggest + GAP, n === 2 ? biggest * 2 + GAP : 0);
		const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / Math.max(n, 1);

		const extentAlong = (it: Item, th: number) => Math.abs((it.w / 2) * Math.sin(th)) + Math.abs((it.h / 2) * Math.cos(th));
		const extentOut = (it: Item, th: number) => Math.abs((it.w / 2) * Math.cos(th)) + Math.abs((it.h / 2) * Math.sin(th));

		head.x = -head.w / 2;
		head.y = -head.h / 2;
		steps.forEach((s, i) => {
			const it = byNode.get(s)!;
			const th = angle(i);
			it.x = r * Math.cos(th) - it.w / 2;
			it.y = r * Math.sin(th) - it.h / 2;

			const notes = flatten(s).filter((d) => d !== s);
			if (!notes.length) return;
			const ax = (r + extentOut(it, th) + NOTE_GAP) * Math.cos(th);
			const ay = (r + extentOut(it, th) + NOTE_GAP) * Math.sin(th);
			const stackW = Math.max(...notes.map((d) => byNode.get(d)!.w + (d.depth - 2) * INDENT));
			const stackH = notes.reduce((a, d) => a + byNode.get(d)!.h + ITEM_GAP, 0) - ITEM_GAP;
			const c = Math.cos(th), sn = Math.sin(th);
			const x0 = c > 0.35 ? ax : c < -0.35 ? ax - stackW : ax - stackW / 2;
			let y = Math.abs(c) > 0.35 ? ay - stackH / 2 : sn > 0 ? ay : ay - stackH;
			for (const d of notes) {
				const di = byNode.get(d)!;
				di.x = x0 + (d.depth - 2) * INDENT;
				di.y = y;
				y += di.h + ITEM_GAP;
			}
		});
		const all = [...this.items.values()];
		const minX = Math.min(-r, ...all.map((it) => it.x)), minY = Math.min(-r, ...all.map((it) => it.y));
		const cx = PAD - minX, cy = PAD - minY;
		for (const it of all) {
			it.x += cx;
			it.y += cy;
		}

		if (n >= 2) {
			steps.forEach((s, i) => {
				const a = byNode.get(s)!, b = byNode.get(steps[(i + 1) % n])!;
				const t1 = angle(i) + (extentAlong(a, angle(i)) + 6) / r;
				let t2 = angle(i + 1) - (extentAlong(b, angle(i + 1)) + 8) / r;
				if (t2 <= t1) t2 = t1 + 0.01;
				const p = (th: number) => `${cx + r * Math.cos(th)} ${cy + r * Math.sin(th)}`;
				this.path(`M ${p(t1)} A ${r} ${r} 0 ${t2 - t1 > Math.PI ? 1 : 0} 1 ${p(t2)}`, true);
			});
		}
		const { maxX, maxY } = this.placeAll(PAD);
		this.setSize(Math.max(maxX, cx + r + PAD), Math.max(maxY, cy + r + PAD));
	}

	private buildFishbone(tool: Tool) {
		const PAD = 16;
		const nodes = flatten(tool.root);
		const els = nodes.map((n) => {
			const el = this.makeNodeEl(displayText(n.content), n === tool.root);
			if (n.depth >= 2) el.addClass('op-fish-cause');
			if (n.depth === 1) el.addClass('op-fish-bone');
			return el;
		});
		const sizes = this.measure(els);
		const byNode = new Map<OutlineNode, Item>();
		nodes.forEach((n, i) => {
			const it: Item = {
				key: String(n.line), el: els[i], lines: [n.line], isRoot: n === tool.root, node: n,
				x: 0, y: 0, w: sizes[i].w, h: sizes[i].h,
			};
			byNode.set(n, it);
			this.items.set(it.key, it);
		});
		const lay = layoutFishbone(tool.root, (n) => byNode.get(n)!);
		for (const [n, spot] of lay.spots) Object.assign(byNode.get(n)!, spot);
		for (const p of lay.paths) {
			const el = this.path('M ' + p.points.map(([x, y]) => `${x} ${y}`).join(' L '), false);
			if (p.cls) el.classList.add(p.cls);
		}

		let maxX = 0, maxY = 0;
		for (const it of this.items.values()) {
			this.placeEl(it);
			maxX = Math.max(maxX, it.x + it.w);
			maxY = Math.max(maxY, it.y + it.h);
		}
		this.setSize(maxX + PAD, maxY + PAD);
	}

	private buildTree(tool: Tool) {
		const nodes = flatten(tool.root);

		const unanswered = new Set(unansweredObjections(tool));
		const kpi = tool.kind === 'kpi-tree' ? kpiModel(tool) : null;
		const els = nodes.map((n) => {
			if (kpi) return this.kpiNodeEl(kpi.items.get(n)!, n === tool.root);
			const st = n === tool.root ? null : splitStance(n.content);
			const el = this.makeNodeEl(displayText(st ? st.text : n.content), n === tool.root);
			if (st?.stance) el.addClass(st.stance === '+' ? 'is-pro' : 'is-con');
			if (unanswered.has(n)) el.addClass('is-unanswered');
			return el;
		});
		this.showNotes(unanswered.size ? t().unansweredTitle(unanswered.size) : '',
			[...unanswered].map((n) => ({ line: n.line, msg: displayText(splitStance(n.content).text) })));
		const sizes = this.measure(els);
		const PAD = 16, HGAP = 48, VGAP = 10;

		const byNode = new Map<OutlineNode, Item>();
		nodes.forEach((n, i) => {
			const it: Item = {
				key: String(n.line), el: els[i], lines: [n.line], isRoot: n === tool.root, node: n,
				x: 0, y: 0, w: sizes[i].w, h: sizes[i].h,
			};
			byNode.set(n, it);
			this.items.set(it.key, it);
		});
		const spots = layoutTree(tool.root, (n) => byNode.get(n)!, { pad: PAD, hgap: HGAP, vgap: VGAP });
		for (const [n, spot] of spots) Object.assign(byNode.get(n)!, spot);
		const all = [...this.items.values()];

		let maxX = 0, maxY = 0;
		for (const it of all) {
			this.placeEl(it);
			maxX = Math.max(maxX, it.x + it.w);
			maxY = Math.max(maxY, it.y + it.h);
		}
		for (const n of nodes) {
			if (!n.parent) continue;
			const a = byNode.get(n.parent)!, b = byNode.get(n)!;
			const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2;
			const mx = (x1 + x2) / 2;
			const p = this.path(`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`, false);
			const st = splitStance(n.content).stance;
			if (st) p.classList.add(st === '+' ? 'is-plus' : 'is-minus');
		}
		this.setSize(maxX + PAD, maxY + PAD);
	}

	private buildConcept(tool: Tool) {
		let g = buildConceptGraph(tool);
		if (this.showExternal && this.external) {
			g = mergeExternal(g, this.external.path, this.external.maps, this.external.resolve);
			void this.loadExternal(false);
		}
		const nodeEls = g.nodes.map((n) => {
			const el = this.makeNodeEl(n.label, n.isRoot || !!n.isTop);
			if (n.external) {
				el.addClass('is-external');
				el.setAttribute('aria-label', t().fromNote(n.external.path));
			}
			return el;
		});
		const edgeEls = g.edges.map((e) => {
			const el = createDiv({ cls: 'op-edge-label' + (e.label ? '' : ' is-empty') + (e.sign ? (e.sign === '+' ? ' is-plus' : ' is-minus') : '') });
			el.setText(e.sign === '-' ? '−' : e.label);
			return el;
		});
		const sizes = this.measure([...nodeEls, ...edgeEls]);
		const nodeSizes = sizes.slice(0, nodeEls.length);
		const edgeSizes = sizes.slice(nodeEls.length);

		const graph = new Graph({ multigraph: true });
		graph.setGraph({ rankdir: 'TB', nodesep: 28, ranksep: 44, edgesep: 12, marginx: 16, marginy: 16 });
		graph.setDefaultEdgeLabel(() => ({}));
		g.nodes.forEach((n, i) => graph.setNode(n.key, { width: nodeSizes[i].w, height: nodeSizes[i].h }));
		g.edges.forEach((e, i) => {
			graph.setEdge(e.from, e.to, {
				width: e.label ? edgeSizes[i].w : 0, height: e.label ? edgeSizes[i].h : 0, labelpos: 'c',
			}, edgeName(e));
		});
		layout(graph);

		g.nodes.forEach((n, i) => {
			const p = graph.node(n.key) as { x: number; y: number };
			const it: Item = {
				key: n.key, el: nodeEls[i], lines: n.lines, isRoot: n.isRoot, external: n.external,
				x: p.x - nodeSizes[i].w / 2, y: p.y - nodeSizes[i].h / 2, w: nodeSizes[i].w, h: nodeSizes[i].h,
			};
			this.items.set(n.key, it);
			this.placeEl(it);
		});
		const pathEls: SVGPathElement[] = [];
		g.edges.forEach((e, i) => {
			const ed = graph.edge({ v: e.from, w: e.to, name: edgeName(e) }) as {
				points: { x: number; y: number }[]; x?: number; y?: number;
			};
			const pts = ed.points;
			let d = `M ${pts[0].x} ${pts[0].y}`;
			for (let k = 1; k < pts.length - 1; k++) {
				const mx = (pts[k].x + pts[k + 1].x) / 2, my = (pts[k].y + pts[k + 1].y) / 2;
				d += ` Q ${pts[k].x} ${pts[k].y}, ${mx} ${my}`;
			}
			const last = pts[pts.length - 1];
			d += ` L ${last.x} ${last.y}`;
			const p = this.path(d, e.dir !== 'none');
			if (e.dir === 'both') p.setAttribute('marker-start', `url(#${this.markerId})`);
			if (e.sign) p.classList.add(e.sign === '+' ? 'is-plus' : 'is-minus');
			if (e.external) p.classList.add('is-external');
			pathEls.push(p);
			const mid = pts[Math.floor(pts.length / 2)];
			const lx = ed.x ?? mid.x, ly = ed.y ?? mid.y;
			const el = edgeEls[i];
			el.style.left = `${lx}px`;
			el.style.top = `${ly}px`;
			el.dataset.line = String(e.line);
			this.canvas.appendChild(el);
			if (e.external) {
				const ref = e.external;
				el.addClass('is-external');
				el.setAttribute('aria-label', t().fromNote(ref.path));
				el.addEventListener('click', (ev) => {
					ev.stopPropagation();
					this.host.openAt?.(ref.path, ref.line);
				});
				return;
			}
			const item: EdgeItem = { line: e.line, el, label: e.label };
			this.edges.push(item);
			el.addEventListener('pointerdown', (ev) => {
				ev.stopPropagation();
				if (this.editing) return;
				this.picking = null;
				this.actionsOpen = true;
				this.setSelected({ type: 'edge', line: e.line });
				this.host.onSelectLine?.(e.line);
				this.focus();
			});
			el.addEventListener('dblclick', (ev) => {
				ev.stopPropagation();
				this.startEditLabel(e.line);
			});
		});
		const gl = graph.graph() as { width?: number; height?: number };
		this.setSize(gl.width ?? 0, gl.height ?? 0);
		this.markLoops(g, pathEls);
	}

	private markLoops(g: ReturnType<typeof buildConceptGraph>, pathEls: SVGPathElement[]) {
		const loops = findLoops(g);
		const w = t();
		const count = { R: 0, B: 0, none: 0 };
		const placed: { x: number; y: number }[] = [];
		for (const loop of loops) {
			const its = loop.nodes.map((k) => this.items.get(k)!).filter(Boolean);
			if (!its.length) continue;

			const mids = loop.edges.map((k) => {
				const p = pathEls[k];
				try {
					const pt = p.getPointAtLength(p.getTotalLength() / 2);
					return { x: pt.x, y: pt.y };
				} catch {
					return null;
				}
			}).filter((p): p is { x: number; y: number } => !!p);
			const pts = mids.length ? mids : its.map((it) => ({ x: it.x + it.w / 2, y: it.y + it.h / 2 }));
			const x = pts.reduce((a, p) => a + p.x, 0) / pts.length;
			let y = pts.reduce((a, p) => a + p.y, 0) / pts.length;

			const hits = () => placed.some((p) => Math.abs(p.x - x) < 28 && Math.abs(p.y - y) < 20)
				|| [...this.items.values()].some((it) => x > it.x - 16 && x < it.x + it.w + 16 && y > it.y - 12 && y < it.y + it.h + 12);
			for (let k = 0; k < 12 && hits(); k++) y += 10;
			placed.push({ x, y });
			const n = loop.polarity ? ++count[loop.polarity] : ++count.none;
			const el = createDiv({ cls: 'op-loop' + (loop.polarity ? ` is-${loop.polarity}` : '') });
			el.setText(`${loop.polarity ?? '↻'}${n}`);
			const names = loop.nodes.map((k) => g.nodes.find((nd) => nd.key === k)?.label ?? k);
			el.setAttribute('aria-label', `${w.loopKind[loop.polarity ?? 'none']}：${[...names, names[0]].join(' → ')}`);
			el.title = el.getAttribute('aria-label')!;
			el.style.left = `${x}px`;
			el.style.top = `${y}px`;
			this.canvas.appendChild(el);
			const targets = [...loop.edges.map((k) => pathEls[k]), ...its.map((it) => it.el)];
			const set = (cls: string, on: boolean) => targets.forEach((t2) => t2?.classList.toggle(cls, on));
			el.addEventListener('mouseenter', () => set('is-loop', true));
			el.addEventListener('mouseleave', () => set('is-loop', false));
			el.addEventListener('pointerdown', (ev) => {
				ev.stopPropagation();
				const on = !el.classList.contains('is-pinned');
				el.toggleClass('is-pinned', on);
				set('is-loop-pinned', on);
			});
		}
	}

	private buildMatrix(tool: Tool) {
		const m = matrixModel(tool);
		const PAD = 16, GAP = 8, QPAD = 10, IGAP = 6, MINW = 160, MINH = 96, AXGAP = 8;
		const entries: { node: OutlineNode; el: HTMLElement }[] = [];
		const add = (node: OutlineNode, text: string, ...cls: string[]) => {
			const el = this.makeNodeEl(text, node === tool.root);
			if (cls.length) el.addClasses(cls);
			entries.push({ node, el });
			return el;
		};
		const rootEl = add(tool.root, displayText(tool.root.content));
		const xEl = m.axisX ? add(m.axisX, axisText(m.axisX.content), 'op-axis', 'is-x') : null;
		const yEl = m.axisY ? add(m.axisY, axisText(m.axisY.content).replace(/\s*(?:→|->)\s*/, '\n↓\n'), 'op-axis', 'is-y') : null;
		const quads = m.quadrants.map((q, i) => q && {
			node: q,

			title: displayText(q.content)
				? add(q, displayText(q.content), 'op-quad-title')
				: add(q, t().quadrantPlaceholders[i], 'op-quad-title', 'is-placeholder'),
			items: q.children.map((c) => add(c, displayText(c.content), 'op-chip')),
		});
		const measured = this.measure(entries.map((e) => e.el));
		const size = new Map(entries.map((e, i) => [e.el, measured[i]]));
		const sz = (el: HTMLElement) => size.get(el)!;

		const qW = Math.max(MINW, ...quads.map((q) => q
			? Math.max(sz(q.title).w, ...q.items.map((i) => sz(i).w)) + 2 * QPAD : 0));
		const qH = (q: (typeof quads)[number]) => q
			? QPAD + sz(q.title).h + q.items.reduce((a, i) => a + IGAP + sz(i).h, 0) + QPAD : 0;
		const rowH = [Math.max(MINH, qH(quads[0]), qH(quads[1])), Math.max(MINH, qH(quads[2]), qH(quads[3]))];
		const gridW = 2 * qW + GAP, gridH = rowH[0] + GAP + rowH[1];

		const pos = new Map<HTMLElement, { x: number; y: number }>();
		pos.set(rootEl, { x: PAD, y: PAD });
		const gridLeft = PAD + (yEl ? sz(yEl).w + AXGAP : 0);
		let top = PAD + sz(rootEl).h + 12;
		if (xEl) {
			pos.set(xEl, { x: gridLeft + Math.max(0, (gridW - sz(xEl).w) / 2), y: top });
			top += sz(xEl).h + AXGAP;
		}
		const gridTop = top;
		if (yEl) pos.set(yEl, { x: PAD, y: gridTop + Math.max(0, (gridH - sz(yEl).h) / 2) });

		quads.forEach((q, i) => {
			const x = gridLeft + (i % 2) * (qW + GAP);
			const y = gridTop + (i < 2 ? 0 : rowH[0] + GAP);
			const box = this.canvas.createDiv({ cls: 'op-quad' + (q ? '' : ' is-missing') });
			box.style.left = `${x}px`;
			box.style.top = `${y}px`;
			box.style.width = `${qW}px`;
			box.style.height = `${rowH[i < 2 ? 0 : 1]}px`;
			if (!q) {
				box.setText(t().missingQuadrant);
				return;
			}
			box.dataset.key = String(q.node.line);
			box.addEventListener('pointerdown', (e) => {
				if (e.target !== box || this.editing) return;
				e.stopPropagation();
				const title = this.items.get(String(q.node.line));
				if (title) this.tapItem(title);
			});
			let cy = y + QPAD;
			pos.set(q.title, { x: x + QPAD, y: cy });
			cy += sz(q.title).h;
			for (const it of q.items) {
				cy += IGAP;
				pos.set(it, { x: x + QPAD, y: cy });
				cy += sz(it).h;
			}
		});

		let maxX = gridLeft + gridW, maxY = gridTop + gridH;
		for (const e of entries) {
			const p = pos.get(e.el)!;
			const s = sz(e.el);
			const it: Item = {
				key: String(e.node.line), el: e.el, lines: [e.node.line], isRoot: e.node === tool.root, node: e.node,
				x: p.x, y: p.y, w: s.w, h: s.h,
			};
			this.items.set(it.key, it);
			this.placeEl(it);
			maxX = Math.max(maxX, it.x + it.w);
			maxY = Math.max(maxY, it.y + it.h);
		}
		this.setSize(maxX + PAD, maxY + PAD);
	}

	private buildPositioning(tool: Tool) {
		const m = positioningModel(tool);
		const PAD = 16, AXGAP = 8, CPAD = 8, LGAP = 6, TICKW = 30, TICKH = 16, MINW = 320, MINH = 240, AXIS_WEIGHT = 50;
		const entries: { node: OutlineNode; el: HTMLElement }[] = [];
		const add = (node: OutlineNode, text: string, ...cls: string[]) => {
			const el = this.makeNodeEl(text, node === tool.root);
			if (cls.length) el.addClasses(cls);
			entries.push({ node, el });
			return el;
		};
		const rootEl = add(tool.root, displayText(tool.root.content));
		const xEl = m.axisX ? add(m.axisX, axisLabel(m.axisX.content), 'op-axis', 'is-x') : null;
		const yEl = m.axisY ? add(m.axisY, axisLabel(m.axisY.content), 'op-axis') : null;
		const corners = m.corners.map((c) => c && add(c, displayText(c.content), 'op-quad-title', 'op-corner'));
		const labels = m.points.map((p) => add(p.node, displayText(p.pos.text), 'op-chip', 'op-point-label'));
		const measured = this.measure(entries.map((e) => e.el));
		const size = new Map(entries.map((e, i) => [e.el, measured[i]]));
		const sz = (el: HTMLElement) => size.get(el)!;

		const cornerSize = (i: number) => {
			const c = corners[i];
			return c ? sz(c) : { w: 0, h: 0 };
		};
		const cw = (i: number) => cornerSize(i).w;
		const ch = (i: number) => cornerSize(i).h;
		const W = Math.max(MINW, cw(0) + cw(1) + 3 * CPAD + 24, cw(2) + cw(3) + 3 * CPAD + 24, xEl ? sz(xEl).w : 0);
		const H = Math.max(MINH, ch(0) + ch(2) + 3 * CPAD + 24, ch(1) + ch(3) + 3 * CPAD + 24);
		const left = PAD + TICKW;
		const top = PAD + sz(rootEl).h + 16 + (yEl ? sz(yEl).h + AXGAP / 2 : 0);

		const pos = new Map<HTMLElement, { x: number; y: number }>();
		pos.set(rootEl, { x: PAD, y: PAD });
		if (yEl) pos.set(yEl, { x: left, y: top - sz(yEl).h - AXGAP / 2 });
		if (xEl) pos.set(xEl, { x: left + (W - sz(xEl).w) / 2, y: top + H + TICKH + AXGAP / 2 });
		corners.forEach((el, i) => {
			if (!el) return;
			const { w, h } = sz(el);
			pos.set(el, { x: i % 2 ? left + W - CPAD - w : left + CPAD, y: i < 2 ? top + CPAD : top + H - CPAD - h });
		});

		const svgEl = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, cls: string) => {
			const el = activeDocument.createElementNS(SVG_NS, tag);
			for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
			el.classList.add(cls);
			this.svg.appendChild(el);
			return el;
		};
		svgEl('rect', { x: left, y: top, width: W, height: H, rx: 8 }, 'op-plot');
		svgEl('line', { x1: left + W / 2, y1: top, x2: left + W / 2, y2: top + H }, 'op-midline');
		svgEl('line', { x1: left, y1: top + H / 2, x2: left + W, y2: top + H / 2 }, 'op-midline');
		const tick = (x: number, y: number, v: number, anchor: string) => {
			svgEl('text', { x, y, 'text-anchor': anchor, 'dominant-baseline': 'middle' }, 'op-tick').textContent = String(v);
		};
		tick(left, top + H + TICKH / 2 + 2, m.rangeX.from, 'start');
		tick(left + W, top + H + TICKH / 2 + 2, m.rangeX.to, 'end');
		tick(left - 6, top + H, m.rangeY.from, 'end');
		tick(left - 6, top, m.rangeY.to, 'end');

		const maxSize = Math.max(0, ...m.points.map((p) => p.pos.size ?? 0));
		const rects: { x: number; y: number; w: number; h: number }[] = corners.flatMap((el) => (el ? [{ ...pos.get(el)!, ...sz(el) }] : []));
		const centers = m.points.map((p) => ({
			x: left + fraction(p.pos.x, m.rangeX) * W,
			y: top + (1 - fraction(p.pos.y, m.rangeY)) * H,
			r: p.pos.size != null && maxSize > 0 ? Math.max(4, 26 * Math.sqrt(Math.max(0, p.pos.size) / maxSize)) : 5,
		}));
		centers.forEach((c) => rects.push({ x: c.x - c.r, y: c.y - c.r, w: 2 * c.r, h: 2 * c.r }));
		const overlap = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
			Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
		const yAxisRect = yEl ? { ...pos.get(yEl)!, ...sz(yEl) } : null;
		const dots = new Map<string, SVGCircleElement>();
		m.points.forEach((p, i) => {
			const c = centers[i], el = labels[i], { w, h } = sz(el);
			const options = [
				{ x: c.x + c.r + LGAP, y: c.y - h / 2 },
				{ x: c.x - c.r - LGAP - w, y: c.y - h / 2 },
				{ x: c.x - w / 2, y: c.y - c.r - LGAP - h },
				{ x: c.x - w / 2, y: c.y + c.r + LGAP },
			];
			const cost = (o: { x: number; y: number }) => {
				const r = { ...o, w, h };
				const hit = rects.reduce((a, b) => a + overlap(r, b), 0) - overlap(r, { x: c.x - c.r, y: c.y - c.r, w: 2 * c.r, h: 2 * c.r });
				const onAxis = yAxisRect ? overlap(r, yAxisRect) : 0;
				return hit + AXIS_WEIGHT * onAxis + (o.x < PAD ? 1e6 : 0) + (o.y < top - h / 2 ? 1e6 : 0);
			};
			const best = options.reduce((a, b) => (cost(b) < cost(a) ? b : a));
			pos.set(el, best);
			rects.push({ ...best, w, h });
			const dot = svgEl('circle', { cx: c.x, cy: c.y, r: c.r }, 'op-point');
			if (p.pos.size != null) dot.classList.add('is-sized');
			dot.dataset.key = String(p.node.line);
			dots.set(String(p.node.line), dot);
		});
		if (xEl) {
			const xp = pos.get(xEl)!, xs = sz(xEl);
			for (const el of [...labels].sort((a, b) => pos.get(a)!.y - pos.get(b)!.y)) {
				const lp = pos.get(el)!, ls = sz(el);
				const sideBySide = lp.x + ls.w <= xp.x || xp.x + xs.w <= lp.x;
				if (!sideBySide && lp.y + ls.h > xp.y - AXGAP / 2) xp.y = Math.max(xp.y, lp.y + ls.h + AXGAP / 2);
			}
		}
		this.plot = { m, left, top, w: W, h: H, dots };

		let maxX = left + W, maxY = top + H + TICKH;
		for (const e of entries) {
			const p = pos.get(e.el)!;
			const s = sz(e.el);
			const it: Item = {
				key: String(e.node.line), el: e.el, lines: [e.node.line], isRoot: e.node === tool.root, node: e.node,
				x: p.x, y: p.y, w: s.w, h: s.h,
			};
			this.items.set(it.key, it);
			this.placeEl(it);
			maxX = Math.max(maxX, it.x + it.w);
			maxY = Math.max(maxY, it.y + it.h);
		}
		for (const [key, dot] of dots) {
			dot.addEventListener('pointerdown', (e) => {
				const it = this.items.get(key);
				if (it) this.onNodePointerDown(e, it);
			});
		}
		this.setSize(maxX + PAD, maxY + PAD);
	}

	private plotSpotAt(p: Point): Point | null {
		const pl = this.plot;
		if (!pl) return null;
		const M = 12;
		if (p.x < pl.left - M || p.x > pl.left + pl.w + M || p.y < pl.top - M || p.y > pl.top + pl.h + M) return null;
		return {
			x: Math.max(pl.left, Math.min(pl.left + pl.w, p.x)),
			y: Math.max(pl.top, Math.min(pl.top + pl.h, p.y)),
		};
	}

	private placePoint(it: Item, p: Point) {
		const pl = this.plot;
		if (!pl) return;
		const line = it.lines[0], expected = this.lines[line];
		const pos = parsePosition(parseLine(expected).content);
		if (!pos) return;
		const x = valueAt((p.x - pl.left) / pl.w, pl.m.rangeX);
		const y = valueAt(1 - (p.y - pl.top) / pl.h, pl.m.rangeY);
		if (x === pos.x && y === pos.y) {
			this.relayout();
			return;
		}
		this.host.apply((lines) => ({ lines: setContent(lines, line, expected, formatPosition({ ...pos, x, y })), select: line }));
	}

	private dragPoint(e: PointerEvent, it: Item) {
		e.stopPropagation();
		const dot = this.plot?.dots.get(it.key);
		const startX = e.clientX, startY = e.clientY;
		const cx0 = Number(dot?.getAttribute('cx')), cy0 = Number(dot?.getAttribute('cy'));
		let dragging = false;
		let spot: Point | null = null;
		const moveTo = (x: number, y: number) => {
			dot?.setAttribute('cx', String(x));
			dot?.setAttribute('cy', String(y));
			it.el.style.left = `${it.x + x - cx0}px`;
			it.el.style.top = `${it.y + y - cy0}px`;
		};
		const onMove = (ev: PointerEvent) => {
			if (e.pointerType !== 'mouse') return;
			if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
			if (!dragging) {
				dragging = true;
				this.actionsEl.hide();
				this.el.addClass('is-dragging');
				it.el.addClass('is-drag-source');
			}
			spot = this.plotSpotAt(this.toCanvas(ev.clientX, ev.clientY));
			if (spot) moveTo(spot.x, spot.y);
			else moveTo(cx0, cy0);
		};
		const end = (commit: boolean) => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			if (!dragging) {
				if (commit) this.tapItem(it);
				return;
			}
			this.el.removeClass('is-dragging');
			it.el.removeClass('is-drag-source');
			if (commit && spot) {
				this.placePoint(it, spot);
				return;
			}
			moveTo(cx0, cy0);
			this.updateActions();
		};
		const onUp = () => end(true);
		const onCancel = () => end(false);
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	private buildVenn(tool: Tool) {
		const m = vennModel(tool);
		const PAD = 16, IGAP = 6, MARGIN = 8, LGAP = 8, R_MAX = 180, CALLOUT_GAP = 32, GROUP_GAP = 10;
		const entries: { node: OutlineNode; el: HTMLElement }[] = [];
		const add = (node: OutlineNode, text: string, ...cls: string[]) => {
			const el = this.makeNodeEl(text, node === tool.root);
			if (cls.length) el.addClasses(cls);
			entries.push({ node, el });
			return el;
		};
		const rootEl = add(tool.root, displayText(tool.root.content));
		const labels = m.sets.map((s, i) => add(s, displayText(s.content), 'op-venn-label', `is-set-${i}`));
		const stacks = m.regions.map((r) => ({
			region: r,
			els: [
				...(r.sets.length > 1 ? r.nodes.map((n) => add(n, overlapLabel(displayText(n.content), m.keys), 'op-venn-overlap')) : []),
				...r.items.map((c) => add(c, displayText(c.content), 'op-chip', 'op-venn-item')),
			],
		}));
		const measured = this.measure(entries.map((e) => e.el));
		const size = new Map(entries.map((e, i) => [e.el, measured[i]]));
		const sz = (el: HTMLElement) => size.get(el)!;
		const n = Math.max(1, m.sets.length);

		const STEPS = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((k) => k * 0.06);
		const fitAt = (st: (typeof stacks)[number], els: HTMLElement[], r: number, out?: Map<HTMLElement, Point>) => {
			if (!els.length) return true;
			const cs = vennCenters(n, r);
			const a = regionAnchor(st.region.sets, cs, r);
			const h = els.reduce((acc, el) => acc + sz(el).h, 0) + IGAP * (els.length - 1);
			const at = (cx: number, cy: number, set?: Map<HTMLElement, Point>) => {
				let y = cy - h / 2;
				return els.every((el) => {
					const q = sz(el);
					const rect = { x: cx - q.w / 2, y, w: q.w, h: q.h };
					set?.set(el, { x: rect.x, y: rect.y });
					y += q.h + IGAP;
					return !!set || rectFits(rect, st.region.sets, cs, r, MARGIN);
				});
			};
			for (const dy of STEPS) {
				for (const dx of STEPS) {
					if (at(a.x + dx * r, a.y + dy * r)) {
						if (out) at(a.x + dx * r, a.y + dy * r, out);
						return true;
					}
				}
			}
			return false;
		};
		let R = 80;
		while (R < R_MAX && !stacks.every((st) => fitAt(st, st.els, R))) R = Math.min(R_MAX, R * 1.08);
		const cs = vennCenters(n, R);
		const local = new Map<HTMLElement, Point>();
		const callouts: { anchor: Point; name: HTMLElement | null; els: HTMLElement[] }[] = [];
		for (const st of stacks) {
			if (fitAt(st, st.els, R, local)) continue;
			const names = st.els.filter((el) => el.hasClass('op-venn-overlap'));
			const kept = names.length && fitAt(st, names, R, local) ? names : [];
			callouts.push({ anchor: regionAnchor(st.region.sets, cs, R), name: kept[kept.length - 1] ?? null, els: st.els.filter((el) => !kept.includes(el)) });
		}
		const circleLeft = Math.min(...cs.map((c) => c.x - R)), circleRight = Math.max(...cs.map((c) => c.x + R));
		const middle = (circleLeft + circleRight) / 2;
		const leaders: { from: Point; to: Point }[] = [];
		[callouts.filter((g) => g.anchor.x < middle), callouts.filter((g) => g.anchor.x >= middle)].forEach((side, si) => {
			let bottom = -Infinity;
			for (const g of [...side].sort((a, b) => a.anchor.y - b.anchor.y)) {
				const h = g.els.reduce((acc, el) => acc + sz(el).h, 0) + IGAP * (g.els.length - 1);
				const w = Math.max(...g.els.map((el) => sz(el).w));
				const x = si === 0 ? circleLeft - CALLOUT_GAP - w : circleRight + CALLOUT_GAP;
				const top = Math.max(g.anchor.y - h / 2, bottom + GROUP_GAP);
				let y = top;
				for (const el of g.els) {
					local.set(el, { x: si === 0 ? x + w - sz(el).w : x, y });
					y += sz(el).h + IGAP;
				}
				bottom = y - IGAP;
				const name = g.name && local.get(g.name);
				const to = name && g.name ? { x: si === 0 ? name.x - 4 : name.x + sz(g.name).w + 4, y: name.y + sz(g.name).h / 2 } : g.anchor;
				leaders.push({ from: { x: si === 0 ? x + w + 4 : x - 4, y: top + sz(g.els[0]).h / 2 }, to });
			}
		});
		labels.forEach((el, i) => {
			const c = cs[i], q = sz(el);
			let x = c.x - q.w / 2;
			if (n >= 2 && i === 0) x = Math.min(x, -LGAP / 2 - q.w);
			if (n >= 2 && i === 1) x = Math.max(x, LGAP / 2);
			const below = n === 3 && i === 2;
			local.set(el, { x, y: below ? c.y + R + LGAP : c.y - R - LGAP - q.h });
		});

		let minX = Infinity, minY = Infinity;
		for (const c of m.sets.length ? cs : []) {
			minX = Math.min(minX, c.x - R);
			minY = Math.min(minY, c.y - R);
		}
		for (const p of local.values()) {
			minX = Math.min(minX, p.x);
			minY = Math.min(minY, p.y);
		}
		if (!Number.isFinite(minX)) minX = minY = 0;
		const ox = PAD - minX, oy = PAD + sz(rootEl).h + 12 - minY;
		const pos = new Map<HTMLElement, Point>([[rootEl, { x: PAD, y: PAD }]]);
		for (const [el, p] of local) pos.set(el, { x: p.x + ox, y: p.y + oy });

		const centers = cs.map((c) => ({ x: c.x + ox, y: c.y + oy }));
		const circles = m.sets.map((_, i) => {
			const c = activeDocument.createElementNS(SVG_NS, 'circle');
			c.setAttribute('cx', String(centers[i].x));
			c.setAttribute('cy', String(centers[i].y));
			c.setAttribute('r', String(R));
			c.classList.add('op-venn-circle', `is-set-${i}`);
			this.svg.appendChild(c);
			return c;
		});
		this.venn = { m, centers, r: R, circles };
		for (const { from, to } of leaders) {
			this.path(`M ${from.x + ox} ${from.y + oy} L ${to.x + ox} ${to.y + oy}`, false).classList.add('op-callout-line');
		}

		let maxX = m.sets.length ? Math.max(...centers.map((c) => c.x + R)) : 0;
		let maxY = m.sets.length ? Math.max(...centers.map((c) => c.y + R)) : 0;
		for (const e of entries) {
			const p = pos.get(e.el)!;
			const q = sz(e.el);
			const it: Item = {
				key: String(e.node.line), el: e.el, lines: [e.node.line], isRoot: e.node === tool.root, node: e.node,
				x: p.x, y: p.y, w: q.w, h: q.h,
			};
			this.items.set(it.key, it);
			this.placeEl(it);
			maxX = Math.max(maxX, it.x + it.w);
			maxY = Math.max(maxY, it.y + it.h);
		}
		this.setSize(maxX + PAD, maxY + PAD);
	}

	private toCanvas(cx: number, cy: number): Point {
		const r = this.canvas.getBoundingClientRect();
		return { x: (cx - r.left) / this.scale, y: (cy - r.top) / this.scale };
	}

	private vennRegionAt(p: Point): VennRegion | null {
		const v = this.venn;
		if (!v) return null;
		const ids = setsAt(p, v.centers, v.r);
		return ids.length ? v.m.regions.find((r) => regionId(r.sets) === regionId(ids)) ?? null : null;
	}

	private markRegion(r: VennRegion | null, on: boolean) {
		r?.sets.forEach((i) => this.venn?.circles[i]?.classList.toggle('is-drop-region', on));
	}

	private dropToRegion(src: Item, region: VennRegion) {
		const tool = this.tool, v = this.venn;
		if (!tool || !v) return;
		const s = src.lines[0], se = this.lines[s];
		const sn = nodeAtLine(tool.root, s);
		if (!sn || sn.depth < 2) return;
		const top = topChild(tool, sn);
		if (top && region.nodes.includes(top)) return;
		const dest = region.nodes[0];
		if (dest) {
			const de = this.lines[dest.line];
			this.host.apply((lines) => moveNode(lines, s, se, dest.line, de));
			return;
		}
		const name = overlapText(region.sets.map((i) => v.m.sets[i].content));
		const rl = tool.root.line, re = this.lines[rl];
		this.host.apply((lines) => {
			const r = addChild(lines, rl, re, name);
			const at = r.select ?? rl;
			return moveNode(r.lines, s, r.lines[s], at, r.lines[at]);
		});
	}

	private addToRegion(sets: number[]) {
		const tool = this.tool, v = this.venn;
		if (!tool || !v) return;
		const name = overlapText(sets.map((i) => v.m.sets[i].content));
		const rl = tool.root.line, re = this.lines[rl];
		this.host.apply((lines) => {
			const r = addChild(lines, rl, re, name);
			const at = r.select ?? rl;
			this.freshOverlap = at;
			return addChild(r.lines, at, r.lines[at], '');
		});
	}


	private setSize(w: number, h: number) {
		this.size = { w, h };
		this.canvas.style.width = `${w}px`;
		this.canvas.style.height = `${h}px`;
		this.svg.setAttribute('width', String(w));
		this.svg.setAttribute('height', String(h));
		if (this.family === 'graph' || this.tool?.kind === 'cycle') {
			const defs = activeDocument.createElementNS(SVG_NS, 'defs');
			const marker = activeDocument.createElementNS(SVG_NS, 'marker');
			const attrs: Record<string, string> = {
				id: this.markerId, viewBox: '0 0 10 10', refX: '9', refY: '5',
				markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse',
			};
			for (const [k, v] of Object.entries(attrs)) marker.setAttribute(k, v);
			const head = activeDocument.createElementNS(SVG_NS, 'path');
			head.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
			head.classList.add('op-arrowhead');
			marker.appendChild(head);
			defs.appendChild(marker);
			this.svg.prepend(defs);
		}
	}

	private path(d: string, arrow: boolean): SVGPathElement {
		const p = activeDocument.createElementNS(SVG_NS, 'path');
		p.setAttribute('d', d);
		p.classList.add('op-edge');
		if (arrow) p.setAttribute('marker-end', `url(#${this.markerId})`);
		this.svg.appendChild(p);
		return p;
	}

	private showProblems(ps: Problem[]) {
		const w = t();
		this.fillBar(this.problemsEl, w.problemsTitle(ps.length),
			ps.map((p) => ({ line: p.line, text: w.problemLine(p.line + 1, w.problem[p.kind]) })));
	}

	private showNotes(title: string, xs: { line: number; msg: string }[]) {
		const w = t();
		this.fillBar(this.notesEl, title, xs.map((x) => ({ line: x.line, text: w.problemLine(x.line + 1, x.msg) })));
	}

	private fillBar(el: HTMLElement, title: string, xs: { line: number; text: string }[]) {
		el.empty();
		el.toggleClass('is-shown', xs.length > 0);
		if (!xs.length) return;
		el.createSpan({ cls: 'op-problems-title', text: title });
		for (const x of xs) {
			const a = el.createEl('a', { cls: 'op-problem', text: x.text });
			a.addEventListener('click', (ev) => {
				ev.preventDefault();
				this.host.onSelectLine?.(x.line);
			});
		}
	}

	private placeEl(it: Item) {
		it.el.style.left = `${it.x}px`;
		it.el.style.top = `${it.y}px`;

		it.el.style.setProperty('--op-w', `${it.w}px`);
		it.el.style.setProperty('--op-h', `${it.h}px`);
		it.el.dataset.key = it.key;
		this.canvas.appendChild(it.el);
		if (it.external) {
			const ref = it.external;
			it.el.addEventListener('pointerdown', (e) => e.stopPropagation());
			it.el.addEventListener('click', (e) => {
				e.stopPropagation();
				this.host.openAt?.(ref.path, ref.line);
			});
			return;
		}
		it.el.addEventListener('pointerdown', (e) => this.onNodePointerDown(e, it));
		it.el.addEventListener('dblclick', (e) => {
			e.stopPropagation();
			this.startEditNode(it, false);
		});
	}

	private itemAtLine(line: number): Item | null {
		if (!this.tool) return null;
		if (this.family !== 'graph') return this.items.get(String(line)) ?? null;

		const content = parseLine(this.lines[line] ?? '').content;
		const e = parseEdgeLine(content);

		const keys = line === this.tool.root.line ? [] : e && !e.target ? [keyIn('', line, 'target')] : e
			? [...(e.source ? [keyIn(e.source, line, 'source')] : []), keyIn(e.target, line, 'target')]
			: [keyIn(content, line, 'only')];
		for (const k of keys) {
			const it = this.items.get(k);
			if (it && it.lines.includes(line)) return it;
		}
		for (const it of this.items.values()) if (it.lines.includes(line)) return it;
		return null;
	}

	deselect() {
		if (this.editing || (!this.selected && !this.picking && !this.multi.size)) return;
		this.picking = null;
		this.setSelected(null);
	}

	private setSelected(sel: Diagram['selected']) {
		this.clearMulti();
		this.selected = sel;
		if (!sel) this.actionsOpen = false;
		const key = sel?.type === 'node' ? sel.key : null;
		this.canvas.querySelectorAll<HTMLElement>('.op-canvas-grow').forEach((g) => g.toggleClass('is-active', g.dataset.block === key));
		this.canvas.querySelectorAll('.is-selected').forEach((e) => e.removeClass('is-selected'));
		this.venn?.circles.forEach((c, i) => c.classList.toggle('is-drop-region', sel?.type === 'region' && sel.sets.includes(i)));
		const el = !sel || sel.type === 'region' ? null
			: sel.type === 'node' ? this.items.get(sel.key)?.el : this.edges.find((e) => e.line === sel.line)?.el;
		if (el) {
			el.addClass('is-selected');
			this.scrollIntoView(el);
		}
		this.updateActions();
	}

	private tapItem(it: Item) {
		if (this.multi.size && this.bandable(it)) {
			this.toggleMulti(it);
			return;
		}
		this.actionsOpen = true;
		const src = this.picking;
		if (src) {
			this.picking = null;
			if (src.key !== it.key && this.items.has(src.key)) {
				this.setSelected({ type: 'node', key: src.key });
				this.drop(src, it);
				return;
			}
		}
		this.setSelected({ type: 'node', key: it.key });
		this.host.onSelectLine?.(it.lines[0]);
		this.focus();
	}

	private canBand(): boolean {
		const fam = this.family;
		return this.tool?.kind === 'canvas' || fam === 'matrix' || fam === 'venn' || fam === 'positioning';
	}

	private bandable(it: Item): boolean {
		if (!this.tool || it.isRoot || !this.canBand()) return false;
		const node = nodeAtLine(this.tool.root, it.lines[0]);
		if (!node) return false;
		if (this.family === 'positioning') return this.canMove(it);
		return node.depth === 2 && !this.board?.m.blocks.some((b) => b.node === node);
	}

	private emptyAt(p: Point): boolean {
		if (this.tool?.kind === 'canvas') return !this.blockAt(p);
		if (this.family === 'venn') return !this.vennRegionAt(p);
		return true;
	}

	private clearMulti() {
		if (!this.multi.size) return;
		this.multi.clear();
		this.canvas.querySelectorAll('.is-multi').forEach((e) => e.removeClass('is-multi'));
	}

	private paintMulti(keys: Set<string>) {
		this.canvas.querySelectorAll('.is-multi').forEach((e) => e.removeClass('is-multi'));
		for (const k of keys) this.items.get(k)?.el.addClass('is-multi');
	}

	private setMulti(keys: Iterable<string>) {
		const next = new Set([...keys].filter((k) => { const it = this.items.get(k); return !!it && this.bandable(it); }));
		if (!next.size) {
			this.setSelected(null);
			return;
		}
		this.picking = null;
		this.selected = null;
		this.canvas.querySelectorAll('.is-selected').forEach((e) => e.removeClass('is-selected'));
		this.multi = next;
		this.paintMulti(next);
		this.actionsOpen = true;
		this.updateActions();
		this.focus();
	}

	private toggleMulti(it: Item) {
		const next = new Set(this.multi);
		const cur = this.selectedItem();
		if (!next.size && cur && cur !== it && this.bandable(cur)) next.add(cur.key);
		if (next.has(it.key)) next.delete(it.key);
		else next.add(it.key);
		this.setMulti(next);
	}

	private keyAtTarget(t: EventTarget | null): string | null {
		const el = t as HTMLElement | null;
		const node = el?.closest?.('.op-node') as HTMLElement | null;
		if (node?.dataset.key && this.items.has(node.dataset.key)) return node.dataset.key;
		for (const [k, dot] of this.plot?.dots ?? []) if ((dot as Element) === (t as Element | null)) return k;
		return null;
	}

	private band(e: PointerEvent) {
		const start = this.toCanvas(e.clientX, e.clientY);
		const base = new Set<string>(e.shiftKey ? this.multi : []);
		const cur = this.selectedItem();
		if (e.shiftKey && !base.size && cur && this.bandable(cur)) base.add(cur.key);
		let rect: HTMLElement | null = null;
		let hit = base;
		const onMove = (ev: PointerEvent) => {
			if (!rect && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 6) return;
			if (!rect) {
				rect = this.canvas.createDiv({ cls: 'op-band' });
				this.actionsEl.hide();
			}
			const p = this.toCanvas(ev.clientX, ev.clientY);
			const x = Math.min(start.x, p.x), y = Math.min(start.y, p.y), w = Math.abs(p.x - start.x), h = Math.abs(p.y - start.y);
			rect.style.left = `${x}px`;
			rect.style.top = `${y}px`;
			rect.style.width = `${w}px`;
			rect.style.height = `${h}px`;
			hit = new Set(base);
			for (const it of this.items.values()) {
				if (this.bandable(it) && it.x < x + w && it.x + it.w > x && it.y < y + h && it.y + it.h > y) hit.add(it.key);
			}
			this.paintMulti(hit);
		};
		const end = (commit: boolean) => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			const dragged = !!rect;
			rect?.remove();
			if (dragged) {
				if (commit) this.setMulti(hit);
				else this.paintMulti(this.multi);
				return;
			}
			if (!commit) return;
			const key = this.keyAtTarget(e.target);
			const it = key ? this.items.get(key) : null;
			if (e.shiftKey && it && this.bandable(it)) this.toggleMulti(it);
			else if (!e.shiftKey) {
				this.setSelected(null);
				this.scroller.focus();
			}
		};
		const onUp = () => end(true);
		const onCancel = () => end(false);
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	private async deleteMulti() {
		const its = [...this.multi].map((k) => this.items.get(k)).filter((x): x is Item => !!x);
		if (!its.length) return;
		if (!(await this.host.confirm(t().confirmDeleteSelected(its.length)))) return;
		const targets = its.map((it) => ({ line: it.lines[0], expected: this.lines[it.lines[0]] }));
		this.clearMulti();
		this.host.apply((lines) => ({ lines: removeNodes(lines, targets) }));
	}

	private canMove(it: Item): boolean {
		const fam = this.family;
		const node = this.tool ? nodeAtLine(this.tool.root, it.lines[0]) : null;
		if (fam === 'positioning') return !!node && !!this.tool && !!pointOf(this.tool, node);
		return fam === 'graph' || (fam === 'tree' && !it.isRoot) || ((fam === 'matrix' || fam === 'venn') && !!node && node.depth >= 2);
	}

	private updateActions() {
		const bar = this.actionsEl;
		bar.empty();
		this.sizer.style.height = `${this.size.h * this.scale}px`;
		const sel = this.selected;
		const multi = [...this.multi].map((k) => this.items.get(k)).filter((x): x is Item => !!x);
		if (!this.actionsOpen || this.editing || (!sel && !multi.length) || !this.tool) {
			bar.hide();
			return;
		}
		const w = t();
		const btn = (text: string, f: () => void, cls = '') => {
			const b = bar.createEl('button', { text, cls });
			b.addEventListener('click', (e) => {
				e.stopPropagation();
				f();
			});
		};
		let anchor: { x: number; y: number; w: number; h: number } | null = null;
		if (multi.length) {
			const x = Math.min(...multi.map((m) => m.x)), y = Math.min(...multi.map((m) => m.y));
			anchor = { x, y, w: Math.max(...multi.map((m) => m.x + m.w)) - x, h: Math.max(...multi.map((m) => m.y + m.h)) - y };
			bar.createSpan({ cls: 'op-actions-note', text: w.selectedCount(multi.length) });
			btn(w.actDelete, () => void this.deleteMulti(), 'mod-warning');
			btn(w.actCancel, () => this.setSelected(null));
		} else if (!sel) {
			return bar.hide();
		} else if (this.picking) {
			const src = this.picking;
			anchor = src;
			const fam = this.family;
			bar.createSpan({ cls: 'op-actions-note', text: fam === 'graph' ? w.pickConnect : fam === 'matrix' ? w.pickQuadrant : fam === 'venn' ? w.pickRegion : fam === 'positioning' || this.pickingBlock() ? w.pickSpot : w.pickMove });
			btn(w.actCancel, () => {
				this.picking = null;
				this.updateActions();
			});
		} else if (sel.type === 'region') {
			anchor = { x: sel.x, y: sel.y, w: 0, h: 0 };
			btn(w.actItem, () => this.addToRegion(sel.sets));
		} else if (sel.type === 'edge') {
			const e = this.edges.find((x) => x.line === sel.line);
			if (!e) return bar.hide();
			anchor = { x: parseFloat(e.el.style.left), y: parseFloat(e.el.style.top), w: e.el.offsetWidth, h: e.el.offsetHeight };
			btn(w.actRename, () => this.startEditLabel(sel.line));
			btn(w.actDelete, () => void this.removeEdge(sel.line), 'mod-warning');
		} else {
			const it = this.items.get(sel.key);
			if (!it) return bar.hide();
			anchor = it;
			const fam = this.family;
			const seen = new Set<string>();
			for (const key of ['tab', 'enter'] as const) {
				const a = this.nextAction(it, key);
				if (!a) continue;
				const inBox = this.tool?.kind === 'canvas' && !it.isRoot;
				const isBox = inBox && it.node?.parent === this.tool?.root;
				if (isBox && a === 'sibling') continue;
				const label = isBox ? w.actItem : inBox && a === 'sibling' ? w.actItem : fam === 'venn' ? (it.isRoot ? w.actSet : w.actItem) : fam === 'matrix' || fam === 'positioning' ? w.actItem : a === 'sibling' ? w.actSibling : fam === 'graph' ? w.actLink : w.actChild;
				if (seen.has(label)) continue;
				seen.add(label);
				btn(label, () => this.addNext(it, key));
			}
			btn(w.actRename, () => this.startEditNode(it, false));
			if (this.canMove(it)) {
				btn(fam === 'graph' ? w.actConnect : w.actMove, () => {
					this.picking = it;
					this.updateActions();
				});
			}
			if (this.bandable(it)) btn(w.actSelect, () => this.setMulti([it.key]));
			if (!it.isRoot) btn(w.actDelete, () => void this.removeItem(it), 'mod-warning');
		}
		const arrow = bar.createSpan({ cls: 'op-actions-arrow' });
		bar.show();
		const s = this.scale;
		const sh = this.size.h * s;
		const bw = bar.offsetWidth, bh = bar.offsetHeight;
		const view = this.scroller.scrollLeft;
		const box = this.board && sel?.type === 'node' && !multi.length ? this.board.m.blocks.find((b) => String(b.node.line) === sel.key) : undefined;
		if (box) anchor = this.slotRect(box.slot);
		const left = Math.max(view, Math.min(anchor.x * s, view + this.scroller.clientWidth - bw - 4));
		const gap = box ? 16 : 9;
		const below = (anchor.y + anchor.h) * s + gap;
		const above = anchor.y * s - bh - gap;
		const isAbove = below + bh > sh && above >= 0;
		const top = isAbove ? above : below;
		bar.style.left = `${left}px`;
		bar.style.top = `${top}px`;
		bar.toggleClass('mod-top', isAbove);
		const cx = (anchor.x + anchor.w / 2) * s - left;
		arrow.style.left = `${Math.max(12, Math.min(bw - 12, cx))}px`;
		if (top + bh + gap > sh) this.sizer.style.height = `${top + bh + gap}px`;
	}

	private scrollIntoView(el: HTMLElement) {
		const s = this.scroller;
		const x = parseFloat(el.style.left) * this.scale, y = parseFloat(el.style.top) * this.scale;
		const w = el.offsetWidth * this.scale, h = el.offsetHeight * this.scale;
		if (x < s.scrollLeft) s.scrollLeft = x - 16;
		else if (x + w > s.scrollLeft + s.clientWidth) s.scrollLeft = x + w - s.clientWidth + 16;
		if (y < s.scrollTop) s.scrollTop = y - 16;
		else if (y + h > s.scrollTop + s.clientHeight) s.scrollTop = y + h - s.clientHeight + 16;
	}

	markCursor(line: number | null) {
		this.lastCursor = line;
		this.canvas.querySelectorAll('.is-cursor').forEach((e) => e.removeClass('is-cursor'));
		if (line == null || !this.tool) return;

		let n = nodeAtLine(this.tool.root, line);
		let it: Item | null = null;
		while (n && !(it = this.itemAtLine(n.line))) n = n.parent;
		if (it) {
			it.el.addClass('is-cursor');
			if (!this.editing) this.scrollIntoView(it.el);
		}
	}

	private selectedItem(): Item | null {
		return this.selected?.type === 'node' ? this.items.get(this.selected.key) ?? null : null;
	}

	private onKey(e: KeyboardEvent) {
		if (this.editing || e.isComposing) return;
		const it = this.selectedItem();
		const edgeSel = this.selected?.type === 'edge' ? this.selected : null;
		const key = e.key;
		if (key === 'Escape') {
			this.picking = null;
			this.setSelected(null);
			return;
		}
		if (this.multi.size) {
			if (key === 'Delete' || key === 'Backspace') {
				e.preventDefault();
				void this.deleteMulti();
			}
			return;
		}
		if (this.selected?.type === 'region') {
			if ((key === 'Tab' || key === 'Enter') && !e.shiftKey) {
				e.preventDefault();
				this.addToRegion(this.selected.sets);
			}
			return;
		}
		if (edgeSel) {
			if (key === 'F2' || key === 'Enter') {
				e.preventDefault();
				this.startEditLabel(edgeSel.line);
			} else if (key === 'Delete' || key === 'Backspace') {
				e.preventDefault();
				void this.removeEdge(edgeSel.line);
			}
			return;
		}
		if (!it) return;
		if (key === 'Tab' && !e.shiftKey) {
			e.preventDefault();
			this.addNext(it, 'tab');
		} else if (key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			this.addNext(it, 'enter');
		} else if (key === 'F2' || key === ' ') {
			e.preventDefault();
			this.startEditNode(it, false);
		} else if (key === 'Delete' || key === 'Backspace') {
			e.preventDefault();
			void this.removeItem(it);
		} else if (key.startsWith('Arrow')) {
			e.preventDefault();
			this.moveSelection(it, key);
		}
	}

	private moveSelection(it: Item, key: string) {
		const n = this.tool && nodeAtLine(this.tool.root, it.lines[0]);
		if (!n) return;
		let next: OutlineNode | null | undefined = null;
		const sib = n.parent?.children ?? [];
		const i = sib.indexOf(n);
		if (key === 'ArrowLeft') next = n.parent;
		else if (key === 'ArrowRight') next = n.children[0];
		else if (key === 'ArrowUp') next = sib[i - 1];
		else if (key === 'ArrowDown') next = sib[i + 1];
		if (!next) return;
		const target = this.itemAtLine(next.line);
		if (target) {
			this.setSelected({ type: 'node', key: target.key });
			this.host.onSelectLine?.(next.line);
		}
	}

	private newContent(parentLine: number | null): string {
		if (this.family === 'positioning' && this.plot && parentLine === this.tool?.root.line) {
			const { rangeX, rangeY } = this.plot.m;
			return formatPosition({ text: '', x: valueAt(0.5, rangeX), y: valueAt(0.5, rangeY), size: null });
		}
		const hole = this.tool?.kind === 'canvas' && parentLine === this.tool.root.line ? this.board?.m.holes[0] : undefined;
		if (hole) return formatBlock('', hole).trim();
		if (this.family !== 'graph' || !this.tool) return '';
		if (parentLine === this.tool.root.line && rootEditable(this.tool.root.content) === '') return '';
		return '-> ';
	}

	private parentLineOf(line: number): number | null {
		return (this.tool && nodeAtLine(this.tool.root, line)?.parent?.line) ?? null;
	}

	private nextAction(it: Item, key: 'tab' | 'enter'): 'child' | 'sibling' | null {
		const fam = this.family;
		if (fam === 'venn') {
			const tool = this.tool!;
			const n = nodeAtLine(tool.root, it.lines[0]);
			if (!n) return null;
			if (n === tool.root) return key === 'tab' && vennModel(tool).sets.length < MAX_SETS ? 'child' : null;
			if (n.parent === tool.root) return key === 'tab' ? 'child' : null;
			return 'sibling';
		}
		if (fam === 'positioning') {
			const tool = this.tool!;
			const n = nodeAtLine(tool.root, it.lines[0]);
			if (!n) return null;
			if (n === tool.root) return key === 'tab' ? 'child' : null;
			return pointOf(tool, n) ? 'sibling' : null;
		}
		if (fam !== 'matrix') {
			if (key === 'tab') return 'child';
			return it.isRoot ? null : 'sibling';
		}
		const tool = this.tool!;
		const n = nodeAtLine(tool.root, it.lines[0]);
		if (!n) return null;
		if (n === tool.root) {
			const m = matrixModel(tool);
			return key === 'tab' && m.quadrants.some((q) => !q) ? 'child' : null;
		}
		if (axisOf(n.content)) return null;
		if (n.parent === tool.root) return key === 'tab' ? 'child' : null;
		return 'sibling';
	}

	private addNext(it: Item, key: 'tab' | 'enter') {
		const a = this.nextAction(it, key);
		if (a === 'child') this.addChildTo(it);
		else if (a === 'sibling') this.addSiblingTo(it);
	}

	private addChildTo(it: Item) {
		const line = it.lines[0];
		const expected = this.lines[line];
		if (this.family === 'graph') {
			this.host.apply((lines) => this.addLinkFrom(it, lines, null));
			return;
		}
		const c = this.newContent(line);
		this.host.apply((lines) => addChild(lines, line, expected, c));
	}

	private addLinkFrom(it: Item, lines: string[], name: string | null): EditResult {
		const tool = this.tool!;
		const own = it.isRoot ? it.lines[0] : it.lines.find((l) => {
			const c = parseLine(lines[l]).content;
			const e = parseEdgeLine(c);
			return e ? (name != null ? conceptKey(e.target) === conceptKey(name) : keyIn(e.target, l, 'target') === it.key) : true;
		});
		if (own != null) return addChild(lines, own, lines[own], '-> ');
		const first = it.lines[0];
		const text = name ?? conceptTextIn(parseLine(lines[first]).content, first, it.key);
		const rl = tool.root.line;
		return addChild(lines, rl, lines[rl], formatEdgeLine({ source: text, label: '', target: '', dir: 'forward' }));
	}

	private addSiblingTo(it: Item) {
		const line = it.lines[0];
		const expected = this.lines[line];
		const c = this.newContent(this.parentLineOf(line));
		this.host.apply((lines) => addSibling(lines, line, expected, c));
	}

	private async removeItem(it: Item) {
		if (it.isRoot) return;
		const n = this.tool && nodeAtLine(this.tool.root, it.lines[0]);
		const parentLine = n?.parent?.line ?? null;
		const targets = it.lines.map((l) => ({ line: l, expected: this.lines[l] }));
		const hasChildren = targets.some((t) => {
			const nn = this.tool && nodeAtLine(this.tool.root, t.line);
			return nn && nn.end - nn.line > 1;
		});
		if (this.family === 'graph') {
			const ls = new Set(it.lines);
			for (const e of buildConceptGraph(this.tool!).edges) if (e.from === it.key || e.to === it.key) ls.add(e.line);
			const tg = [...ls].map((l) => ({ line: l, expected: this.lines[l] }));
			if (tg.length > 1 && !(await this.host.confirm(t().confirmDeleteLines(it.el.textContent ?? '', tg.length)))) return;
			this.host.apply((lines) => ({ lines: removeLinesOnly(lines, tg), select: null }));
			return;
		}
		if (targets.length > 1) {
			if (!(await this.host.confirm(t().confirmDeleteMany(it.el.textContent ?? '', targets.length)))) return;
		} else if (hasChildren) {
			if (!(await this.host.confirm(t().confirmDeleteOne(it.el.textContent ?? '')))) return;
		}
		this.host.apply((lines) => ({ lines: removeNodes(lines, targets), select: parentLine }));
	}

	private async removeEdge(line: number) {
		const n = this.tool && nodeAtLine(this.tool.root, line);
		const expected = this.lines[line];
		const parentLine = n?.parent?.line ?? null;
		this.host.apply((lines) => ({ lines: removeLine(lines, line, expected), select: parentLine }));
	}

	private inlineEdit(el: HTMLElement, initial: string, done: (text: string | null, next: 'none' | 'child') => void) {
		this.editing = true;
		this.actionsEl.hide();
		el.addClass('is-editing');
		el.setText(initial);
		el.contentEditable = 'plaintext-only';
		el.focus();
		const range = activeDocument.createRange();
		range.selectNodeContents(el);
		const sel = window.getSelection();
		sel?.removeAllRanges();
		sel?.addRange(range);
		let finished = false;
		const finish = (text: string | null, next: 'none' | 'child') => {
			if (finished) return;
			finished = true;
			el.contentEditable = 'false';
			el.removeClass('is-editing');
			this.editing = false;
			this.updateActions();
			el.removeEventListener('keydown', onKey);
			el.removeEventListener('blur', onBlur);
			done(text, next);
		};
		const read = () => (el.textContent ?? '').replace(/\s*\n\s*/g, ' ').trim();
		const onKey = (e: KeyboardEvent) => {
			e.stopPropagation();
			if (e.isComposing || e.keyCode === 229) return;

			if (e.key === 'Enter') {
				e.preventDefault();
				finish(read(), 'none');
				if (!this.editing) this.focus();
			} else if (e.key === 'Tab') {
				e.preventDefault();
				finish(read(), 'child');
				if (!this.editing) this.focus();
			} else if (e.key === 'Escape') {
				e.preventDefault();
				finish(null, 'none');
				if (!this.editing) this.focus();
			}
		};
		const onBlur = () => finish(read(), 'none');
		el.addEventListener('keydown', onKey);
		el.addEventListener('blur', onBlur);
	}

	private startEditNode(it: Item, isNew: boolean) {
		if (!this.tool || this.editing) return;
		const tool = this.tool;
		const kind = tool.kind;
		const primary = it.lines[0];
		const content = parseLine(this.lines[primary]).content;
		const fam = familyOf(kind);
		const block = kind === 'canvas' && nodeAtLine(tool.root, primary)?.parent === tool.root && !!parseBlock(content).spec;
		const initial = it.isRoot ? rootEditable(content) : block ? parseBlock(content).text : fam === 'graph' ? conceptTextIn(content, primary, it.key)
			: fam === 'tree' ? splitStance(content).text
			: fam === 'positioning' && !axisOf(content) ? parsePosition(content)?.text ?? content : content;
		const snapshot = this.lines;
		let parentLine = nodeAtLine(tool.root, primary)?.parent?.line ?? null;
		let removeAt = primary;
		if (isNew && parentLine != null && parentLine === this.freshOverlap) {
			removeAt = parentLine;
			parentLine = tool.root.line;
		}
		this.freshOverlap = null;
		this.setSelected({ type: 'node', key: it.key });
		const shown = Array.from(it.el.childNodes, (c) => c.cloneNode(true));
		const restore = () => it.el.replaceChildren(...shown);

		this.inlineEdit(it.el, initial, (text, next) => {
			if (text === null || (text === initial && next === 'none')) {
				if (isNew && !initial) {
					this.host.apply((lines) => ({ lines: removeNode(lines, removeAt, snapshot[removeAt]), select: parentLine }));
				} else {
					restore();
				}
				return;
			}
			if (text === '') {
				if (isNew) this.host.apply((lines) => ({ lines: removeNode(lines, removeAt, snapshot[removeAt]), select: parentLine }));
				else restore();
				return;
			}
			this.host.apply((lines) => {
				let out = lines;
				for (const l of it.lines) {
					const c = parseLine(snapshot[l]).content;
					let nc: string;
					if (l === tool.start) nc = rootContent(text, kind);
					else if (block) nc = `${text} ${blockSuffix(c).trim()}`;
					else if (fam === 'graph') nc = renameInLine(c, l, it.key, text);
					else if (fam === 'tree') nc = splitStance(c).prefix + text;
					else if (fam === 'positioning' && !axisOf(c) && parsePosition(c)) nc = formatPosition({ ...parsePosition(c)!, text });
					else nc = text;
					out = setContent(out, l, snapshot[l], nc);
				}
				const vm = fam === 'venn' ? vennModel(tool) : null;
				if (vm && nodeAtLine(tool.root, primary)?.parent === tool.root && !vm.overlaps.some((o) => o.line === primary)) {
					const same = vm.sets.filter((s) => setKey(s.content) === setKey(content));
					const nth = same.length > 1 ? same.findIndex((s) => s.line === primary) : null;
					for (const o of vm.overlaps) {
						const oc = parseLine(snapshot[o.line]).content;
						const nc = renameInOverlap(oc, content, text, nth, vm.keys);
						if (nc !== oc) out = setContent(out, o.line, snapshot[o.line], nc);
					}
				}
				if (next === 'child') {
					const a = this.nextAction(it, 'tab');
					if (a === 'child' && fam === 'graph') return this.addLinkFrom(it, out, text);
					if (a === 'child') return addChild(out, primary, out[primary], this.newContent(primary));
					if (a === 'sibling') return addSibling(out, primary, out[primary], this.newContent(this.parentLineOf(primary)));
				}
				return { lines: out, select: primary };
			});
		});
	}

	private startEditLabel(line: number) {
		if (!this.tool || this.editing) return;
		const e = this.edges.find((x) => x.line === line);
		if (!e) return;
		const snapshot = this.lines;
		const content = parseLine(snapshot[line]).content;

		const parts = parseEdgeLine(content) ?? { source: '', label: '', target: content.trim(), dir: 'forward' as const };
		this.setSelected({ type: 'edge', line });
		e.el.removeClass('is-empty');
		this.inlineEdit(e.el, parts.label, (text) => {
			if (text === null || text === parts.label) {
				e.el.setText(e.label);
				e.el.toggleClass('is-empty', !e.label);
				return;
			}
			const nc = formatEdgeLine({ ...parts, label: text });
			this.host.apply((lines) => ({
				lines: setContent(lines, line, snapshot[line], nc), select: line, part: 'label',
			}));
		});
	}

	private onNodePointerDown(e: PointerEvent, it: Item) {
		if (this.editing || e.button !== 0) return;
		if (e.shiftKey && e.pointerType === 'mouse' && this.bandable(it)) {
			e.stopPropagation();
			e.preventDefault();
			this.toggleMulti(it);
			return;
		}
		if (this.placePickedBlock(e)) {
			e.stopPropagation();
			return;
		}
		if (this.family === 'positioning' && this.canMove(it)) {
			this.dragPoint(e, it);
			return;
		}
		if (this.tool?.kind === 'canvas' && this.board && e.pointerType === 'mouse' && it.node?.parent === this.tool.root) {
			this.dragBlock(e, it);
			return;
		}
		e.stopPropagation();
		const startX = e.clientX, startY = e.clientY;
		let dragging = false;
		let target: Item | null = null;
		let region: VennRegion | null = null;
		let ghost: SVGLineElement | null = null;
		const canDrag = e.pointerType === 'mouse' && this.canMove(it);

		const toCanvas = (cx: number, cy: number) => {
			const r = this.canvas.getBoundingClientRect();
			return { x: (cx - r.left) / this.scale, y: (cy - r.top) / this.scale };
		};
		const onMove = (ev: PointerEvent) => {
			if (!canDrag) return;
			if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
			if (!dragging) {
				dragging = true;
				this.actionsEl.hide();
				this.el.addClass('is-dragging');
				it.el.addClass('is-drag-source');
				ghost = activeDocument.createElementNS(SVG_NS, 'line');
				ghost.classList.add('op-ghost');
				this.svg.appendChild(ghost);
			}
			const p = toCanvas(ev.clientX, ev.clientY);
			ghost!.setAttribute('x1', String(it.x + it.w / 2));
			ghost!.setAttribute('y1', String(it.y + it.h / 2));
			ghost!.setAttribute('x2', String(p.x));
			ghost!.setAttribute('y2', String(p.y));
			const hit = (activeDocument.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest('.op-node:not(.is-external), .op-quad') as HTMLElement | null;
			const t = hit && this.canvas.contains(hit) ? this.items.get(hit.dataset.key ?? '') ?? null : null;
			if (t !== target) {
				markDrop(target, false);
				target = t && t !== it ? t : null;
				markDrop(target, true);
			}
			const reg = !t && this.family === 'venn' ? this.vennRegionAt(p) : null;
			if (reg !== region) {
				this.markRegion(region, false);
				region = reg;
				this.markRegion(region, true);
			}
		};
		const onUp = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			if (!dragging) {
				this.tapItem(it);
				return;
			}
			this.el.removeClass('is-dragging');
			it.el.removeClass('is-drag-source');
			ghost?.remove();
			markDrop(target, false);
			this.markRegion(region, false);
			if (target) this.drop(it, target);
			else if (region) this.dropToRegion(it, region);
			else this.updateActions();
		};
		const onCancel = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			this.el.removeClass('is-dragging');
			it.el.removeClass('is-drag-source');
			ghost?.remove();
			markDrop(target, false);
			this.markRegion(region, false);
			this.updateActions();
		};
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	private drop(src: Item, dst: Item) {
		const fam = this.family;
		const s = src.lines[0], d = dst.lines[0];
		const se = this.lines[s], de = this.lines[d];
		if (fam === 'venn') {
			const tool = this.tool!;
			const dn = nodeAtLine(tool.root, d);
			const top = dn && topChild(tool, dn);
			const r = top && this.venn ? regionOfTop(this.venn.m, top) : null;
			if (r) this.dropToRegion(src, r);
			return;
		}
		if (fam === 'positioning') return;
		if (fam === 'matrix') {
			const tool = this.tool!;
			const dn = nodeAtLine(tool.root, d);
			const sn = nodeAtLine(tool.root, s);
			const q = dn && quadrantOf(tool, dn);
			if (!q || !sn || quadrantOf(tool, sn) === q) return;
			const qe = this.lines[q.line];
			this.host.apply((lines) => moveNode(lines, s, se, q.line, qe));
			return;
		}
		if (this.tool?.kind === 'canvas') {
			const tool = this.tool;
			const sn = nodeAtLine(tool.root, s), dn = nodeAtLine(tool.root, d);
			const b = dn && blockOf(tool, dn);
			if (!b || !sn || sn === tool.root) return;
			if (sn.parent === tool.root) {
				if (sn === b) return;
				const be = this.lines[b.line];
				this.host.apply((lines) => moveSibling(lines, s, se, b.line, be, b.line > s));
				return;
			}
			const be = this.lines[b.line];
			this.host.apply((lines) => moveNode(lines, s, se, b.line, be));
			return;
		}
		if (fam === 'tree') {
			this.host.apply((lines) => moveNode(lines, s, se, d, de));
		} else {
			const tool = this.tool!;
			const text = (it: Item) => {
				const c = parseLine(this.lines[it.lines[0]]).content;
				return it.isRoot ? rootEditable(c) : conceptTextIn(c, it.lines[0], it.key);
			};
			const rl = tool.root.line, re = this.lines[rl];
			const nc = formatEdgeLine({ source: text(src), label: '', target: text(dst), dir: 'forward' });
			this.host.apply((lines) => {
				const r = addChild(lines, rl, re, nc);
				return { lines: r.lines, select: r.select, part: 'label', edit: true };
			});
		}
	}
}
