// 図を描き、図の上での操作を箇条書きの書き換えにして host に渡す。
import { Graph, layout } from '@dagrejs/dagre';
import {
	type Tool, type OutlineNode, flatten, displayText, rootEditable, rootContent, splitArrow, joinArrow,
	buildConceptGraph, nodeAtLine, parseLine,
} from './core/outline.ts';
import {
	type EditResult, setContent, addChild, addSibling, removeNode, removeNodes, moveNode,
} from './core/edits.ts';
import { t } from './i18n.ts';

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

const KIND_NAME = { 'issue-tree': 'Issue tree', 'concept-map': 'Concept map' } as const;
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
		// 隠れていた図が見えるようになったら、本番の場所で測り直す
		new ResizeObserver(() => {
			if (this.measuredHidden && this.isVisible()) this.relayout();
		}).observe(this.el);
		// 字体があとから読み込まれたら、測り直す
		document.fonts?.addEventListener('loadingdone', () => {
			if (this.isVisible()) this.relayout();
		});
		this.scroller.addEventListener('pointerdown', (e) => {
			if (e.target === this.scroller || e.target === this.canvas || e.target === this.sizer) {
				this.setSelected(null);
				this.scroller.focus();
			}
		});
	}

	private kindLabel!: HTMLElement;

	private buildToolbar(extra?: (bar: HTMLElement) => void) {
		this.kindLabel = this.toolbar.createSpan({ cls: 'op-kind' });
		this.toolbar.createSpan({
			cls: 'op-hint',
			text: t().hint,
		});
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
		this.kindLabel.setText(KIND_NAME[tool.kind]);
		this.el.dataset.kind = tool.kind;
		this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		this.svg.classList.add('op-svg');
		this.canvas.appendChild(this.svg);

		if (tool.kind === 'issue-tree') this.buildTree(tool);
		else this.buildConcept(tool);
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

	private buildTree(tool: Tool) {
		const nodes = flatten(tool.root);
		const els = nodes.map((n) => this.makeNodeEl(displayText(n.content), n === tool.root));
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
			this.path(`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`, false);
		}
		this.setSize(maxX + PAD, maxY + PAD);
	}

	private buildConcept(tool: Tool) {
		const g = buildConceptGraph(tool);
		const nodeEls = g.nodes.map((n) => this.makeNodeEl(n.label, n.isRoot));
		const edgeEls = g.edges.map((e) => {
			const el = createDiv({ cls: 'op-edge-label' + (e.label ? '' : ' is-empty') });
			el.setText(e.label);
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
			this.path(d, true);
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
	}

	private setSize(w: number, h: number) {
		this.size = { w, h };
		this.canvas.style.width = `${w}px`;
		this.canvas.style.height = `${h}px`;
		this.svg.setAttribute('width', String(w));
		this.svg.setAttribute('height', String(h));
		if (this.tool?.kind === 'concept-map') {
			const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
			defs.innerHTML =
				`<marker id="${this.markerId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" class="op-arrowhead"/></marker>`;
			this.svg.prepend(defs);
		}
	}

	private path(d: string, arrow: boolean) {
		const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		p.setAttribute('d', d);
		p.classList.add('op-edge');
		if (arrow) p.setAttribute('marker-end', `url(#${this.markerId})`);
		this.svg.appendChild(p);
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
		if (this.tool.kind === 'issue-tree') return this.items.get(String(line)) ?? null;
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
		const n = nodeAtLine(this.tool.root, line);
		if (!n) return;
		const it = this.itemAtLine(n.line);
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
			this.addChildTo(it);
		} else if (key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			if (!it.isRoot) this.addSiblingTo(it);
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

	private newContent(): string {
		return this.tool?.kind === 'concept-map' ? '→ ' : '';
	}

	private addChildTo(it: Item) {
		const line = it.lines[0];
		const expected = this.lines[line];
		const c = this.newContent();
		this.host.apply((lines) => addChild(lines, line, expected, c));
	}

	private addSiblingTo(it: Item) {
		const line = it.lines[0];
		const expected = this.lines[line];
		const c = this.newContent();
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
		if (targets.length > 1) {
			if (!(await this.host.confirm(t().confirmDeleteMany(it.el.textContent ?? '', targets.length)))) return;
		} else if (hasChildren) {
			if (!(await this.host.confirm(t().confirmDeleteOne(it.el.textContent ?? '')))) return;
		}
		this.host.apply((lines) => ({ lines: removeNodes(lines, targets), select: parentLine }));
	}

	private async removeEdge(line: number) {
		const n = this.tool && nodeAtLine(this.tool.root, line);
		if (n && n.end - n.line > 1) {
			if (!(await this.host.confirm(t().confirmDeleteEdgeTarget))) return;
		}
		const expected = this.lines[line];
		const parentLine = n?.parent?.line ?? null;
		this.host.apply((lines) => ({ lines: removeNode(lines, line, expected), select: parentLine }));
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
			if (e.key === 'Enter') {
				e.preventDefault();
				finish(read(), 'none');
				this.focus();
			} else if (e.key === 'Tab') {
				e.preventDefault();
				finish(read(), 'child');
				this.focus();
			} else if (e.key === 'Escape') {
				e.preventDefault();
				finish(null, 'none');
				this.focus();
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
		const initial = it.isRoot ? rootEditable(content) : kind === 'concept-map' ? splitArrow(content).concept : content;
		const snapshot = this.lines;
		const parentLine = nodeAtLine(tool.root, primary)?.parent?.line ?? null;
		this.setSelected({ type: 'node', key: it.key });

		this.inlineEdit(it.el, initial, (text, next) => {
			if (text === null || (text === initial && next === 'none')) {
				if (isNew && !initial) {
					this.host.apply((lines) => ({ lines: removeNode(lines, primary, snapshot[primary]), select: parentLine }));
				} else {
					it.el.setText(displayText(it.isRoot ? rootEditable(content) : initial) || '　');
				}
				return;
			}
			if (text === '') {
				if (isNew) this.host.apply((lines) => ({ lines: removeNode(lines, primary, snapshot[primary]), select: parentLine }));
				else it.el.setText(displayText(initial) || '　');
				return;
			}
			this.host.apply((lines) => {
				let out = lines;
				for (const l of it.lines) {
					const c = parseLine(snapshot[l]).content;
					let nc: string;
					if (l === tool.start) nc = rootContent(text, kind);
					else if (kind === 'concept-map') {
						const p = splitArrow(c);
						nc = joinArrow(p.label, text, p.arrow);
					} else nc = text;
					out = setContent(out, l, snapshot[l], nc);
				}
				if (next === 'child') return addChild(out, primary, out[primary], this.newContent());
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
		const parts = splitArrow(content);
		this.setSelected({ type: 'edge', line });
		e.el.removeClass('is-empty');
		this.inlineEdit(e.el, parts.label, (text) => {
			if (text === null || text === parts.label) {
				e.el.setText(e.label);
				e.el.toggleClass('is-empty', !e.label);
				return;
			}
			const nc = text ? joinArrow(text, parts.concept, parts.arrow || '→') : joinArrow('', parts.concept, parts.arrow);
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
		const kind = this.tool?.kind;
		const canDrag = !(kind === 'issue-tree' && it.isRoot);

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
				ghost = document.createElementNS('http://www.w3.org/2000/svg', 'line');
				ghost.classList.add('op-ghost');
				this.svg.appendChild(ghost);
			}
			const p = toCanvas(ev.clientX, ev.clientY);
			ghost!.setAttribute('x1', String(it.x + it.w / 2));
			ghost!.setAttribute('y1', String(it.y + it.h / 2));
			ghost!.setAttribute('x2', String(p.x));
			ghost!.setAttribute('y2', String(p.y));
			const hit = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest('.op-node') as HTMLElement | null;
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
		const kind = this.tool?.kind;
		const s = src.lines[0], d = dst.lines[0];
		const se = this.lines[s], de = this.lines[d];
		if (kind === 'issue-tree') {
			// 付け替え：src を子ごと dst の最後の子へ
			this.host.apply((lines) => moveNode(lines, s, se, d, de));
		} else {
			// つなぐ：src の下に「→ dst」を足す
			const dc = parseLine(de).content;
			const concept = dst.isRoot ? rootEditable(dc) : splitArrow(dc).concept;
			this.host.apply((lines) => {
				const r = addChild(lines, s, se, `→ ${concept}`);
				return { lines: r.lines, select: r.select, part: 'label', edit: true };
			});
		}
	}
}
