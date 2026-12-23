// 図を描き、図の上での操作を箇条書きの書き換えにして host に渡す。
import { Graph, layout } from '@dagrejs/dagre';
import {
	type Tool, type OutlineNode, type Family, flatten, displayText, rootEditable, rootContent, parseEdgeLine, formatEdgeLine, renameInLine, conceptTextIn, keyIn, conceptKey, findLoops, stageRates, splitStance, unansweredObjections, type Problem,
	buildConceptGraph, nodeAtLine, parseLine, familyOf, KINDS,
} from './core/outline.ts';
import { matrixModel, axisOf, axisText, quadrantOf } from './core/matrix.ts';
import {
	type EditResult, setContent, addChild, addSibling, removeNode, removeNodes, moveNode, removeLine, removeLinesOnly,
} from './core/edits.ts';
import { t } from './i18n.ts';
import { buildProblems } from './core/problems.ts';

export interface DiagramHost {
	/** 行の配列を受け取って書き換える関数を、最新のノートに当てる */
	apply(fn: (lines: string[]) => EditResult): void;
	/** 図で項目を選んだとき（エディタのカーソルを動かすのに使う） */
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
	/** この項目が出てくる行。先頭が、子を足すときの行 */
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

const kindName = (tool: Tool) => (tool.kind === 'matrix' ? t().matrixName : KINDS[tool.kind].name);
const HINT: Record<Family, () => string> = {
	tree: () => t().hintTree, graph: () => t().hintGraph, matrix: () => t().hintMatrix,
};
const SVG_NS = 'http://www.w3.org/2000/svg';

// 隠れていた図が見えたときと、字体があとから読み込まれたときに測り直す。見張りは全部の図で1つずつ
const diagramOf = new WeakMap<Element, Diagram>();
let resizeObserver: ResizeObserver | null = null;
let fontsListening = false;
function onFontsLoaded() {
	document.querySelectorAll('.op-diagram:not(.op-measure)').forEach((el) => diagramOf.get(el)?.onFontsLoaded());
}
function watch(d: Diagram) {
	diagramOf.set(d.el, d);
	resizeObserver ??= new ResizeObserver((entries) => entries.forEach((e) => diagramOf.get(e.target)?.onResize()));
	resizeObserver.observe(d.el);
	if (!fontsListening && document.fonts) {
		document.fonts.addEventListener('loadingdone', onFontsLoaded);
		fontsListening = true;
	}
}
/** プラグインを止めるときに、見張りを外す */
export function disposeDiagrams() {
	resizeObserver?.disconnect();
	resizeObserver = null;
	if (fontsListening) document.fonts.removeEventListener('loadingdone', onFontsLoaded);
	fontsListening = false;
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
	private selected: { type: 'node'; key: string } | { type: 'edge'; line: number } | null = null;
	private editing = false;
	private scale = 1;
	private size = { w: 0, h: 0 };
	private markerId = `op-arrow-${++uid}`;
	/** 見えていないところで測った（字体や幅が本番とずれうる）。見えたら測り直す */
	private measuredHidden = false;
	/** はみ出しを直すために描き直した回数。描き直しが続かないように */
	private fixRuns = 0;
	private lastCursor: number | null = null;

	constructor(parent: HTMLElement, private host: DiagramHost, extraButtons?: (bar: HTMLElement) => void) {
		this.el = parent.createDiv({ cls: 'op-diagram' });
		this.toolbar = this.el.createDiv({ cls: 'op-toolbar' });
		this.scroller = this.el.createDiv({ cls: 'op-scroller' });
		this.scroller.tabIndex = 0;
		this.sizer = this.scroller.createDiv({ cls: 'op-sizer' });
		this.canvas = this.sizer.createDiv({ cls: 'op-canvas' });
		this.buildToolbar(extraButtons);
		this.scroller.addEventListener('keydown', (e) => this.onKey(e));
		watch(this);
		this.scroller.addEventListener('pointerdown', (e) => {
			if (e.target === this.scroller || e.target === this.canvas || e.target === this.sizer) {
				this.setSelected(null);
				this.scroller.focus();
			}
		});
	}

	private kindLabel!: HTMLElement;
	private hintEl!: HTMLElement;
	private problemsEl!: HTMLElement;
	private notesEl!: HTMLElement;

	/** 隠れていた図が見えるようになったら、本番の場所で測り直す */
	onResize() {
		if (this.measuredHidden && this.isVisible()) this.relayout();
	}

	/** 字体があとから読み込まれたら、測り直す */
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
		const zoom = this.toolbar.createDiv({ cls: 'op-zoom' });
		const btn = (text: string, title: string, f: () => void) => {
			const b = zoom.createEl('button', { text, attr: { 'aria-label': title } });
			b.addEventListener('click', f);
		};
		btn('－', t().zoomOut, () => this.setScale(this.scale / 1.2));
		btn('100%', t().zoomReset, () => this.setScale(1));
		btn('＋', t().zoomIn, () => this.setScale(this.scale * 1.2));
		extra?.(this.toolbar);
	}

	private setScale(s: number) {
		this.scale = Math.min(2.5, Math.max(0.3, s));
		this.applyScale();
	}

	private applyScale() {
		this.canvas.style.transform = `scale(${this.scale})`;
		this.sizer.style.width = `${this.size.w * this.scale}px`;
		this.sizer.style.height = `${this.size.h * this.scale}px`;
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

	/** 同じ中身で描き直す（選んでいるものとカーソルの印は保つ） */
	private relayout() {
		if (!this.tool || this.editing) return;
		this.render(this.tool, this.lines, { cursorLine: this.lastCursor });
	}

	/** 描いたあと、箱から文字がはみ出していないか確かめ、はみ出していたら測り直す */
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

	// ── 描く ─────────────────────────────────

	render(tool: Tool, lines: string[], state: RenderState = {}) {
		const prevSel = this.selected;
		const prevKind = this.tool?.kind;
		this.tool = tool;
		this.lines = lines;
		this.editing = false;
		this.items.clear();
		this.edges = [];
		this.canvas.empty();
		this.kindLabel.setText(kindName(tool));
		this.hintEl.setText(HINT[familyOf(tool.kind)]());
		this.showProblems(buildProblems(tool));
		this.showNotes('', []);
		this.el.dataset.kind = tool.kind;
		this.el.dataset.family = familyOf(tool.kind);
		this.svg = document.createElementNS(SVG_NS, 'svg');
		this.svg.classList.add('op-svg');
		this.canvas.appendChild(this.svg);

		const fam = familyOf(tool.kind);
		if (tool.kind === 'fishbone') this.buildFishbone(tool);
		else if (tool.kind === 'funnel') this.buildFunnel(tool);
		else if (tool.kind === 'circles') this.buildCircles(tool);
		else if (tool.kind === 'cycle') this.buildCycle(tool);
		else if (fam === 'tree') this.buildTree(tool);
		else if (fam === 'graph') this.buildConcept(tool);
		else this.buildMatrix(tool);
		this.applyScale();

		// 選んでいたものを戻す
		this.selected = null;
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
		this.markCursor(state.cursorLine ?? null);
		if (!state.edit) this.checkOverflow();
		const sel = this.selected as Diagram['selected'];
		if (state.edit && sel) {
			this.focus();
			if (sel.type === 'node') this.startEditNode(this.items.get(sel.key)!, !!state.isNew);
			else this.startEditLabel(sel.line);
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

	/** 画面の外で大きさを測る（描く場所がまだ DOM に入っていなくても測れるように） */
	private measure(els: HTMLElement[]): { w: number; h: number }[] {
		// 見えていれば、図そのものの中で測る（字体や文字の折り返しの決まりが本番と同じになる）
		const visible = this.isVisible();
		this.measuredHidden = !visible;
		const m = (visible ? this.el : document.body).createDiv({ cls: 'op-diagram op-measure' });
		const c = m.createDiv({ cls: 'op-canvas' });
		els.forEach((e) => c.appendChild(e));
		const sizes = els.map((e) => {
			const r = e.getBoundingClientRect();
			return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
		});
		els.forEach((e) => e.remove());
		m.remove();
		return sizes;
	}

	/**
	 * Fishbone（特性要因図）。根が右端の頭、子が大きな骨（上と下に交互に、左から右へ）、
	 * 孫より下が骨に付く原因。原因は、骨の斜めの線の左に、上から順に並べる
	 */
	/** 木の項目を作って測る。cls で、深さごとの見た目の印を付ける */
	private treeItems(tool: Tool, cls: (n: OutlineNode) => string | null): Map<OutlineNode, Item> {
		const nodes = flatten(tool.root);
		const els = nodes.map((n) => {
			const el = this.makeNodeEl(displayText(n.content), n === tool.root);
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

	/** SVG の図形を足す（線より先に描くように、先頭のほうへ） */
	private shape(tag: 'polygon' | 'circle', attrs: Record<string, string | number>, cls: string): SVGElement {
		const el = document.createElementNS(SVG_NS, tag);
		for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
		el.classList.add(cls);
		this.svg.appendChild(el);
		return el;
	}

	/**
	 * 漏斗。根が題名、子が上から下への段（下ほど細い）、孫より下が段の中身（漏斗の右に並べる）。
	 * 段の文字に数があれば、前の段から残った割合を、段の境目の左に出す
	 */
	private buildFunnel(tool: Tool) {
		const PAD = 16, BAND_PAD = 10, ITEM_GAP = 4, SIDE_GAP = 28, INDENT = 14, RATE_W = 64;
		const byNode = this.treeItems(tool, (n) => (n.depth === 1 ? 'op-funnel-stage' : n.depth >= 2 ? 'op-side-item' : null));
		const head = byNode.get(tool.root)!;
		const stages = tool.root.children;
		const W = Math.max(260, ...stages.map((s) => byNode.get(s)!.w + 80));
		const Wmin = W * 0.38;
		const cx = PAD + RATE_W + W / 2;
		head.x = cx - head.w / 2;
		head.y = PAD;
		let y = PAD + head.h + 12;
		const rates = stageRates(stages.map((s) => s.content));
		const n = Math.max(stages.length, 1);
		const widthAt = (i: number) => W - (W - Wmin) * (i / n);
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
			it.x = cx - it.w / 2;
			it.y = y + h / 2 - it.h / 2;
			// 中身：漏斗の右に、上から並べ、段の右の縁から細い線で結ぶ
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
			// 前の段から残った割合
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

	/**
	 * 同心円。根が題名、子が内側から外側への輪、孫より下が輪の中身。
	 * いちばん内側の円には中身を真ん中に積み、外側の輪では中身を左右に分けて、輪の帯の中に置く。
	 * 中身が多いと、その輪は太くなる
	 */
	private buildCircles(tool: Tool) {
		const PAD = 16, IPAD = 10, ITEM_GAP = 4, INDENT = 12, TITLE_GAP = 6;
		const byNode = this.treeItems(tool, (n) => (n.depth === 1 ? 'op-ring-title' : n.depth >= 2 ? 'op-ring-item' : null));
		const head = byNode.get(tool.root)!;
		const rings = tool.root.children;
		const subsOf = (r: OutlineNode) => flatten(r).filter((d) => d !== r);
		const stackH = (xs: OutlineNode[]) => xs.reduce((a, d) => a + byNode.get(d)!.h + ITEM_GAP, 0) - (xs.length ? ITEM_GAP : 0);
		const widthOf = (d: OutlineNode) => byNode.get(d)!.w + (d.depth - 2) * INDENT;

		// 半径を内側から決める。中心からの位置（dx, dy）で置いておき、最後に中心を決めて動かす
		const rel: { it: Item; dx: number; dy: number }[] = [];
		const radii: number[] = [];
		let r = 0;
		rings.forEach((ring, k) => {
			const title = byNode.get(ring)!;
			const subs = subsOf(ring);
			if (k === 0) {
				// いちばん内側：題名と中身を、真ん中に縦に積む
				const h = title.h + (subs.length ? TITLE_GAP + stackH(subs) : 0);
				const w = Math.max(title.w, ...subs.map(widthOf));
				let y = -h / 2;
				rel.push({ it: title, dx: -title.w / 2, dy: y });
				y += title.h + TITLE_GAP;
				for (const d of subs) {
					const it = byNode.get(d)!;
					rel.push({ it, dx: -w / 2 + (d.depth - 2) * INDENT, dy: y });
					y += it.h + ITEM_GAP;
				}
				r = Math.hypot(w / 2, h / 2) + IPAD;
			} else {
				// 外側の輪：中身の前半を左、後半を右に、輪の内側の縁のすぐ外から並べる
				const half = Math.ceil(subs.length / 2);
				const sides = [subs.slice(0, half), subs.slice(half)];
				let outer = r + IPAD + title.h + IPAD;
				sides.forEach((side, si) => {
					let y = -stackH(side) / 2;
					for (const d of side) {
						const it = byNode.get(d)!;
						const ind = (d.depth - 2) * INDENT;
						const x0 = r + IPAD + ind, x1 = x0 + it.w;
						rel.push({ it, dx: si === 0 ? -x1 : x0, dy: y });
						// 箱の外側の角が、輪の外の縁に収まるように
						outer = Math.max(outer, Math.hypot(x1, Math.max(Math.abs(y), Math.abs(y + it.h))) + IPAD);
						y += it.h + ITEM_GAP;
					}
				});
				rel.push({ it: title, dx: -title.w / 2, dy: -(r + outer) / 2 - title.h / 2 });
				r = outer;
			}
			radii.push(r);
		});
		const R = radii.length ? radii[radii.length - 1] : 40;
		const cx = PAD + Math.max(R, head.w / 2);
		const cy = PAD + head.h + 12 + R;
		head.x = cx - head.w / 2;
		head.y = PAD;
		// 外側から描く（内側が上に重なる）
		[...radii].reverse().forEach((rad, i) => {
			const k = radii.length - 1 - i;
			this.shape('circle', { cx, cy, r: rad }, 'op-ring').style.setProperty('--op-band', String(0.08 + 0.4 * ((radii.length - 1 - k) / Math.max(radii.length, 1))));
		});
		for (const p of rel) {
			p.it.x = cx + p.dx;
			p.it.y = cy + p.dy;
		}
		const { maxX, maxY } = this.placeAll(PAD);
		this.setSize(Math.max(maxX, cx + R + PAD), Math.max(maxY, cy + R + PAD));
	}

	/**
	 * 循環図。根が真ん中の題名、子が時計回りに円の上に並ぶ手順（12時から）、順に矢印で結び、最後から最初へ戻る。
	 * 孫より下は、その手順の外側に添える
	 */
	private buildCycle(tool: Tool) {
		const PAD = 16, GAP = 28, NOTE_GAP = 12, ITEM_GAP = 4, INDENT = 12;
		const byNode = this.treeItems(tool, (n) => (n.depth >= 2 ? 'op-side-item' : null));
		const head = byNode.get(tool.root)!;
		const steps = tool.root.children;
		const n = steps.length;
		const sizes = steps.map((s) => byNode.get(s)!);
		// 半径：箱が円の上で重ならず、真ん中の題名にもかからない大きさ
		const around = sizes.reduce((a, it) => a + Math.max(it.w, it.h) + GAP, 0);
		const biggest = Math.max(0, ...sizes.map((it) => Math.hypot(it.w, it.h) / 2));
		const r = Math.max(70, around / (2 * Math.PI), head.w / 2 + biggest + GAP, n === 2 ? biggest * 2 + GAP : 0);
		const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / Math.max(n, 1);
		// 円の向きに沿った、箱の半分の長さ（矢印を箱の縁から出すため）
		const extentAlong = (it: Item, th: number) => Math.abs((it.w / 2) * Math.sin(th)) + Math.abs((it.h / 2) * Math.cos(th));
		const extentOut = (it: Item, th: number) => Math.abs((it.w / 2) * Math.cos(th)) + Math.abs((it.h / 2) * Math.sin(th));

		// 中心を (0, 0) として置き、最後にずらす
		head.x = -head.w / 2;
		head.y = -head.h / 2;
		steps.forEach((s, i) => {
			const it = byNode.get(s)!;
			const th = angle(i);
			it.x = r * Math.cos(th) - it.w / 2;
			it.y = r * Math.sin(th) - it.h / 2;
			// 補足：手順の外側に、上から積む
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
		// 手順を結ぶ弧（時計回り）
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
		const PAD = 16, SLOPE = 0.45, ITEM_GAP = 4, BOX_GAP = 8, SPINE_GAP = 12, COL_GAP = 28, INDENT = 16, TICK = 8;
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
		const head = byNode.get(tool.root)!;
		const bones = tool.root.children;

		// 骨ごとに、縦の高さ（箱＋原因＋背骨までのすき間）を出す
		const descendants = (n: OutlineNode) => flatten(n).filter((d) => d !== n);
		const heightOf = (b: OutlineNode) => {
			const box = byNode.get(b)!;
			return box.h + BOX_GAP + descendants(b).reduce((a, d) => a + byNode.get(d)!.h + ITEM_GAP, 0) + SPINE_GAP;
		};
		const topH = Math.max(head.h / 2, ...bones.filter((_, i) => i % 2 === 0).map(heightOf));
		const spineY = PAD + topH;

		// 骨を、背骨と交わる点 sx を 0 として置き、左にはみ出す幅を返す
		const layBone = (b: OutlineNode, top: boolean): { minX: number; place: (sx: number) => void } => {
			const box = byNode.get(b)!;
			const H = heightOf(b);
			const xAt = (y: number) => -Math.abs(spineY - y) * SLOPE;
			const rel: { it: Item; x: number; y: number; depth: number; parent: Item | null }[] = [];
			const boxCy = top ? spineY - H + box.h / 2 : spineY + H - box.h / 2;
			rel.push({ it: box, x: xAt(boxCy) - box.w / 2, y: boxCy - box.h / 2, depth: 1, parent: null });
			let y = top ? spineY - H + box.h + BOX_GAP : spineY + SPINE_GAP;
			const rightOf = new Map<OutlineNode, number>();
			for (const d of descendants(b)) {
				const it = byNode.get(d)!;
				let right = xAt(y + it.h / 2) - TICK;
				// さらに下の原因は、親の原因の右端より内側に（折れ線が文字に重ならないように）
				if (d.depth > 2) right = Math.min(right, rightOf.get(d.parent!)! - INDENT);
				rightOf.set(d, right);
				rel.push({ it, x: right - it.w, y, depth: d.depth, parent: d.depth > 2 ? byNode.get(d.parent!)! : null });
				y += it.h + ITEM_GAP;
			}
			const minX = Math.min(...rel.map((r) => r.x));
			return {
				minX,
				place: (sx: number) => {
					for (const r of rel) {
						r.it.x = sx + r.x;
						r.it.y = r.y;
					}
					// 骨：箱から背骨へ斜めに
					this.path(`M ${sx + xAt(boxCy)} ${top ? box.y + box.h : box.y} L ${sx} ${spineY}`, false).classList.add('op-fish-line');
					for (const r of rel.slice(1)) {
						const cy = r.y + r.it.h / 2;
						if (!r.parent) {
							// 原因から骨へ、横の短い線
							this.path(`M ${r.it.x + r.it.w} ${cy} L ${sx + xAt(cy)} ${cy}`, false);
						} else {
							// さらに下の原因は、親の原因の下から折れ線で
							const px = r.parent.x + r.parent.w - INDENT / 2;
							this.path(`M ${px} ${r.parent.y + r.parent.h} L ${px} ${cy} L ${r.it.x + r.it.w} ${cy}`, false);
						}
					}
				},
			};
		};

		// 左から右へ、上と下の骨を1組ずつ並べる
		let x = PAD;
		let lastSx = PAD;
		for (let i = 0; i < bones.length; i += 2) {
			const pair = [layBone(bones[i], true), ...(bones[i + 1] ? [layBone(bones[i + 1], false)] : [])];
			const sx = x - Math.min(...pair.map((p) => p.minX));
			pair.forEach((p) => p.place(sx));
			lastSx = sx;
			x = sx + COL_GAP;
		}
		// 背骨と頭
		head.x = (bones.length ? lastSx : PAD) + COL_GAP;
		head.y = spineY - head.h / 2;
		this.path(`M ${PAD} ${spineY} L ${head.x} ${spineY}`, false).classList.add('op-fish-spine');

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
		// (+) は根拠、(-) は反論として色を分け、答えていない反論に印を付ける
		const unanswered = new Set(unansweredObjections(tool));
		const els = nodes.map((n) => {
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
		const colW: number[] = [];
		nodes.forEach((n) => (colW[n.depth] = Math.max(colW[n.depth] ?? 0, byNode.get(n)!.w)));
		const colX: number[] = [PAD];
		for (let d = 1; d < colW.length; d++) colX[d] = colX[d - 1] + colW[d - 1] + HGAP;

		let cursor = PAD;
		const place = (n: OutlineNode): number => {
			const it = byNode.get(n)!;
			let cy: number;
			if (n.children.length === 0) {
				cy = cursor + it.h / 2;
				cursor += it.h + VGAP;
			} else {
				const cys = n.children.map(place);
				cy = (cys[0] + cys[cys.length - 1]) / 2;
			}
			it.x = colX[n.depth];
			it.y = cy - it.h / 2;
			return cy;
		};
		place(tool.root);
		const all = [...this.items.values()];
		const minY = Math.min(...all.map((i) => i.y));
		if (minY < PAD) all.forEach((i) => (i.y += PAD - minY));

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
		const g = buildConceptGraph(tool);
		const nodeEls = g.nodes.map((n) => this.makeNodeEl(n.label, n.isRoot || !!n.isTop));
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
			}, String(e.line));
		});
		layout(graph);

		g.nodes.forEach((n, i) => {
			const p = graph.node(n.key) as { x: number; y: number };
			const it: Item = {
				key: n.key, el: nodeEls[i], lines: n.lines, isRoot: n.isRoot,
				x: p.x - nodeSizes[i].w / 2, y: p.y - nodeSizes[i].h / 2, w: nodeSizes[i].w, h: nodeSizes[i].h,
			};
			this.items.set(n.key, it);
			this.placeEl(it);
		});
		const pathEls: SVGPathElement[] = [];
		g.edges.forEach((e, i) => {
			const ed = graph.edge({ v: e.from, w: e.to, name: String(e.line) }) as {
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
			pathEls.push(p);
			const mid = pts[Math.floor(pts.length / 2)];
			const lx = ed.x ?? mid.x, ly = ed.y ?? mid.y;
			const el = edgeEls[i];
			el.style.left = `${lx}px`;
			el.style.top = `${ly}px`;
			el.dataset.line = String(e.line);
			this.canvas.appendChild(el);
			const item: EdgeItem = { line: e.line, el, label: e.label };
			this.edges.push(item);
			el.addEventListener('pointerdown', (ev) => {
				ev.stopPropagation();
				if (this.editing) return;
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

	/**
	 * ループに印を付ける。ループの真ん中に R1（強め合う）・B1（釣り合う）・↻1（符号のない線を含む）を置き、
	 * 印に触れると、そのループの線と概念を目立たせる。押すと、目立たせたままにする
	 */
	private markLoops(g: ReturnType<typeof buildConceptGraph>, pathEls: SVGPathElement[]) {
		const loops = findLoops(g);
		const w = t();
		const count = { R: 0, B: 0, none: 0 };
		const placed: { x: number; y: number }[] = [];
		for (const loop of loops) {
			const its = loop.nodes.map((k) => this.items.get(k)!).filter(Boolean);
			if (!its.length) continue;
			// ループの線の中ほどの点の平均に置く（輪の内側に来やすい）。測れなければ概念の真ん中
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
			// 概念の箱や、ほかの印と重なるなら、少し下へずらす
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

	/** 2×2 の表。上に根、その下に x 軸の名前、左に y 軸の名前、真ん中に4つの枠 */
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
		const yEl = m.axisY ? add(m.axisY, axisText(m.axisY.content), 'op-axis', 'is-y') : null;
		const quads = m.quadrants.map((q, i) => q && {
			node: q,
			// 名前のない枠は、位置の名前を薄く出す（書き換えると、空から書ける）
			title: displayText(q.content)
				? add(q, displayText(q.content), 'op-quad-title')
				: add(q, t().quadrantPlaceholders[i], 'op-quad-title', 'is-placeholder'),
			items: q.children.map((c) => add(c, displayText(c.content), 'op-chip')),
		});
		const measured = this.measure(entries.map((e) => e.el));
		const size = new Map(entries.map((e, i) => [e.el, measured[i]]));
		const sz = (el: HTMLElement) => size.get(el)!;

		// 枠の大きさ。幅は4つでそろえ、高さは行ごとにそろえる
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
				this.setSelected({ type: 'node', key: String(q.node.line) });
				this.host.onSelectLine?.(q.node.line);
				this.focus();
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

	/** 項目に出す文字 */
	private labelOf(content: string, isRoot: boolean): string {
		if (isRoot) return displayText(content);
		if (this.family === 'graph') {
			const e = parseEdgeLine(content);
			return displayText(e ? e.target : content);
		}
		if (this.family === 'matrix' && axisOf(content)) return axisText(content);
		if (this.family === 'tree') return displayText(splitStance(content).text);
		return displayText(content);
	}

	private setSize(w: number, h: number) {
		this.size = { w, h };
		this.canvas.style.width = `${w}px`;
		this.canvas.style.height = `${h}px`;
		this.svg.setAttribute('width', String(w));
		this.svg.setAttribute('height', String(h));
		if (this.family === 'graph' || this.tool?.kind === 'cycle') {
			const defs = document.createElementNS(SVG_NS, 'defs');
			const marker = document.createElementNS(SVG_NS, 'marker');
			const attrs: Record<string, string> = {
				id: this.markerId, viewBox: '0 0 10 10', refX: '9', refY: '5',
				markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse',
			};
			for (const [k, v] of Object.entries(attrs)) marker.setAttribute(k, v);
			const head = document.createElementNS(SVG_NS, 'path');
			head.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
			head.classList.add('op-arrowhead');
			marker.appendChild(head);
			defs.appendChild(marker);
			this.svg.prepend(defs);
		}
	}

	private path(d: string, arrow: boolean): SVGPathElement {
		const p = document.createElementNS(SVG_NS, 'path');
		p.setAttribute('d', d);
		p.classList.add('op-edge');
		if (arrow) p.setAttribute('marker-end', `url(#${this.markerId})`);
		this.svg.appendChild(p);
		return p;
	}

	/** 書き方の崩れを、図の上に一覧で出す。押すと、その行へ */
	private showProblems(ps: Problem[]) {
		const w = t();
		this.fillBar(this.problemsEl, w.problemsTitle(ps.length),
			ps.map((p) => ({ line: p.line, text: w.problemLine(p.line + 1, w.problem[p.kind]) })));
	}

	/** 知らせ（崩れではないもの。答えていない反論など）の帯 */
	private showNotes(title: string, xs: { line: number; msg: string }[]) {
		const w = t();
		this.fillBar(this.notesEl, title, xs.map((x) => ({ line: x.line, text: w.problemLine(x.line + 1, x.msg) })));
	}

	/** 図の上の帯に、行の一覧を出す。押すと、その行へ */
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
		// 測った大きさで固定する（キャンバスの右端で折り返されないように）
		it.el.style.width = `${it.w}px`;
		it.el.style.height = `${it.h}px`;
		it.el.dataset.key = it.key;
		this.canvas.appendChild(it.el);
		it.el.addEventListener('pointerdown', (e) => this.onNodePointerDown(e, it));
		it.el.addEventListener('dblclick', (e) => {
			e.stopPropagation();
			this.startEditNode(it, false);
		});
	}

	// ── 選ぶ ─────────────────────────────────

	private itemAtLine(line: number): Item | null {
		if (!this.tool) return null;
		if (this.family !== 'graph') return this.items.get(String(line)) ?? null;
		// 線の行は、書いてある元の概念を先に（なければ先の概念）
		const content = parseLine(this.lines[line] ?? '').content;
		const e = parseEdgeLine(content);
		// 先が空の行（いま足したばかりの線）は、先を書かせる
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

	private setSelected(sel: Diagram['selected']) {
		this.selected = sel;
		this.canvas.querySelectorAll('.is-selected').forEach((e) => e.removeClass('is-selected'));
		if (!sel) return;
		const el = sel.type === 'node' ? this.items.get(sel.key)?.el : this.edges.find((e) => e.line === sel.line)?.el;
		if (!el) return;
		el.addClass('is-selected');
		this.scrollIntoView(el);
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

	/** エディタのカーソルがある項目に印を付ける */
	markCursor(line: number | null) {
		this.lastCursor = line;
		this.canvas.querySelectorAll('.is-cursor').forEach((e) => e.removeClass('is-cursor'));
		if (line == null || !this.tool) return;
		// 図に出ていない深い行なら、出ている親までさかのぼる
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

	// ── キー操作 ───────────────────────────────

	private onKey(e: KeyboardEvent) {
		if (this.editing || e.isComposing) return;
		const it = this.selectedItem();
		const edgeSel = this.selected?.type === 'edge' ? this.selected : null;
		const key = e.key;
		if (key === 'Escape') {
			this.setSelected(null);
			return;
		}
		if (edgeSel) {
			if (key === 'F2' || key === 'Enter') {
				e.preventDefault();
				this.startEditLabel(edgeSel.line);
			} else if (key === 'Delete' || key === 'Backspace') {
				e.preventDefault();
				this.removeEdge(edgeSel.line);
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
		// 箇条書きの並びでたどる（concept map も、先頭の行の並びでたどる）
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

	// ── 書き換え ───────────────────────────────

	/** parentLine の下に足す項目の、最初の文字。concept map では「-> 」（親の概念から線を引く）。ただし空の根の下は、概念だけの行なので空 */
	private newContent(parentLine: number | null): string {
		if (this.family !== 'graph' || !this.tool) return '';
		if (parentLine === this.tool.root.line && rootEditable(this.tool.root.content) === '') return '';
		return '-> ';
	}

	private parentLineOf(line: number): number | null {
		return (this.tool && nodeAtLine(this.tool.root, line)?.parent?.line) ?? null;
	}

	/**
	 * Tab と Enter で何を足すか。tree と graph は Tab で子、Enter で兄弟。
	 * matrix は、枠で Tab を押すとその枠に項目を足し、項目では Tab も Enter も同じ枠に項目を足す。
	 * 根では、枠が4つに足りないときだけ Tab で枠を足す
	 */
	private nextAction(it: Item, key: 'tab' | 'enter'): 'child' | 'sibling' | null {
		const fam = this.family;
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
		if (n.parent === tool.root) return key === 'tab' ? 'child' : null; // 枠
		return 'sibling'; // 項目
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

	/**
	 * concept map で、it の概念から出る線を足す。it を概念として書いた行（概念だけの行か、線の先）があれば
	 * その下に「-> 」を、なければ（線の元としてだけ出てくるなら）図の最後に「概念 -> 」を足す。
	 * name は、書き換えたばかりの名前（まだ this.lines に入っていないとき）
	 */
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
			// その概念を書いた行と、その概念につながる線の行を消す。下の行は1段浅くして残す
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
		// 線の行だけを消す。下の行は1段浅くして残す
		const n = this.tool && nodeAtLine(this.tool.root, line);
		const expected = this.lines[line];
		const parentLine = n?.parent?.line ?? null;
		this.host.apply((lines) => ({ lines: removeLine(lines, line, expected), select: parentLine }));
	}

	/** 書き換えの入力欄。Enter で確定、Tab で確定して子を足す、Esc でやめる */
	private inlineEdit(el: HTMLElement, initial: string, done: (text: string | null, next: 'none' | 'child') => void) {
		this.editing = true;
		el.addClass('is-editing');
		el.setText(initial);
		el.contentEditable = 'plaintext-only';
		el.focus();
		const range = document.createRange();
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
			el.removeEventListener('keydown', onKey);
			el.removeEventListener('blur', onBlur);
			done(text, next);
		};
		const read = () => (el.textContent ?? '').replace(/\s*\n\s*/g, ' ').trim();
		const onKey = (e: KeyboardEvent) => {
			e.stopPropagation();
			if (e.isComposing || e.keyCode === 229) return; // 日本語の変換中は確定しない
			// 確定すると描き直され、次の項目の入力欄が開くことがある。そのときは図にフォーカスを戻さない
			// （戻すと、開いたばかりの入力欄が閉じて、空の項目として消えてしまう）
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
		const initial = it.isRoot ? rootEditable(content) : fam === 'graph' ? conceptTextIn(content, primary, it.key)
			: fam === 'tree' ? splitStance(content).text : content;
		const snapshot = this.lines;
		const parentLine = nodeAtLine(tool.root, primary)?.parent?.line ?? null;
		this.setSelected({ type: 'node', key: it.key });

		this.inlineEdit(it.el, initial, (text, next) => {
			if (text === null || (text === initial && next === 'none')) {
				if (isNew && !initial) {
					this.host.apply((lines) => ({ lines: removeNode(lines, primary, snapshot[primary]), select: parentLine }));
				} else {
					it.el.setText(this.labelOf(content, it.isRoot) || '　');
				}
				return;
			}
			if (text === '') {
				if (isNew) this.host.apply((lines) => ({ lines: removeNode(lines, primary, snapshot[primary]), select: parentLine }));
				else it.el.setText(this.labelOf(content, it.isRoot) || '　');
				return;
			}
			this.host.apply((lines) => {
				let out = lines;
				for (const l of it.lines) {
					const c = parseLine(snapshot[l]).content;
					let nc: string;
					if (l === tool.start) nc = rootContent(text, kind);
					else if (fam === 'graph') nc = renameInLine(c, l, it.key, text);
					else if (fam === 'tree') nc = splitStance(c).prefix + text; // (+)・(-) の印は残す
					else nc = text;
					out = setContent(out, l, snapshot[l], nc);
				}
				if (next === 'child') {
					// Tab で確定したときは、Tab を押したのと同じものを足す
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
		// 概念だけの行（親から引く、名前なしの線）は「-> 概念」として扱う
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

	// ── ドラッグ ───────────────────────────────

	private onNodePointerDown(e: PointerEvent, it: Item) {
		if (this.editing || e.button !== 0) return;
		e.stopPropagation();
		const startX = e.clientX, startY = e.clientY;
		let dragging = false;
		let target: Item | null = null;
		let ghost: SVGLineElement | null = null;
		const fam = this.family;
		const node = this.tool ? nodeAtLine(this.tool.root, it.lines[0]) : null;
		// tree は根のほか全部、graph は全部、matrix は枠の中の項目だけ動かせる
		const canDrag = fam === 'graph' || (fam === 'tree' && !it.isRoot)
			|| (fam === 'matrix' && !!node && node.depth >= 2);

		const toCanvas = (cx: number, cy: number) => {
			const r = this.canvas.getBoundingClientRect();
			return { x: (cx - r.left) / this.scale, y: (cy - r.top) / this.scale };
		};
		const onMove = (ev: PointerEvent) => {
			if (!canDrag) return;
			if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
			if (!dragging) {
				dragging = true;
				this.el.addClass('is-dragging');
				it.el.addClass('is-drag-source');
				ghost = document.createElementNS(SVG_NS, 'line');
				ghost.classList.add('op-ghost');
				this.svg.appendChild(ghost);
			}
			const p = toCanvas(ev.clientX, ev.clientY);
			ghost!.setAttribute('x1', String(it.x + it.w / 2));
			ghost!.setAttribute('y1', String(it.y + it.h / 2));
			ghost!.setAttribute('x2', String(p.x));
			ghost!.setAttribute('y2', String(p.y));
			const hit = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest('.op-node, .op-quad') as HTMLElement | null;
			const t = hit && this.canvas.contains(hit) ? this.items.get(hit.dataset.key ?? '') ?? null : null;
			if (t !== target) {
				target?.el.removeClass('is-drop-target');
				target = t && t !== it ? t : null;
				target?.el.addClass('is-drop-target');
			}
		};
		const onUp = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			if (!dragging) {
				this.setSelected({ type: 'node', key: it.key });
				this.host.onSelectLine?.(it.lines[0]);
				this.focus();
				return;
			}
			this.el.removeClass('is-dragging');
			it.el.removeClass('is-drag-source');
			ghost?.remove();
			target?.el.removeClass('is-drop-target');
			if (target) this.drop(it, target);
		};
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
	}

	private drop(src: Item, dst: Item) {
		const fam = this.family;
		const s = src.lines[0], d = dst.lines[0];
		const se = this.lines[s], de = this.lines[d];
		if (fam === 'matrix') {
			// 枠を移る：落とした先の枠の最後の項目にする
			const tool = this.tool!;
			const dn = nodeAtLine(tool.root, d);
			const sn = nodeAtLine(tool.root, s);
			const q = dn && quadrantOf(tool, dn);
			if (!q || !sn || quadrantOf(tool, sn) === q) return;
			const qe = this.lines[q.line];
			this.host.apply((lines) => moveNode(lines, s, se, q.line, qe));
			return;
		}
		if (fam === 'tree') {
			// 付け替え：src を子ごと dst の最後の子へ
			this.host.apply((lines) => moveNode(lines, s, se, d, de));
		} else {
			// つなぐ：図の最後に「src -> dst」の1行を足し、関係の名前を書く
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
