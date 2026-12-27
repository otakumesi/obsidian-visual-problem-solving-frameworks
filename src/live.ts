import { StateEffect, StateField, type EditorState, type Extension } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { Menu, Notice, Platform, editorInfoField, setIcon, type App, type Editor } from 'obsidian';
import { KINDS, findTools, parseLine, rootEditable, subtreeEnd, getTagBase, type Tool } from './core/outline.ts';
import { allParts, parts, templateLines, type Part } from './parts.ts';
import { snippets, type Snippet } from './snippets.ts';
import { indentSnippet } from './core/snippet.ts';
import { StaleError, computeChange, toTextChange, type EditResult } from './core/edits.ts';
import { Diagram, type RenderState } from './diagram.ts';
import { collectExternals, confirmModal, openAt } from './host.ts';
import { t } from './i18n.ts';

const toggleEffect = StateEffect.define<number>();

const setShownEffect = StateEffect.define<number[]>();
const refreshEffect = StateEffect.define<null>();

export function refreshButtons(view: EditorView) {
	view.dispatch({ effects: refreshEffect.of(null) });
}

const remembered = new Map<string, Set<string>>();

const pendingByView = new WeakMap<EditorView, RenderState>();

const keyOf = (t: Tool) => `${t.kind}:${rootEditable(t.root.content)}`;

function filePath(state: EditorState): string | null {
	try {
		return state.field(editorInfoField, false)?.file?.path ?? null;
	} catch {
		return null;
	}
}

function linesOf(state: EditorState): string[] {
	return state.doc.toString().split('\n');
}

function rootStarts(state: EditorState, tools: Tool[]): number[] {
	return tools.map((t) => state.doc.line(t.start + 1).from);
}

function restoreFor(state: EditorState): number[] {
	const path = filePath(state);
	const keys = path ? remembered.get(path) : undefined;
	if (!keys || keys.size === 0) return [];
	const { tools } = findTools(linesOf(state));
	return tools.filter((t) => keys.has(keyOf(t))).map((t) => state.doc.line(t.start + 1).from);
}

const shownField = StateField.define<number[]>({
	create: (state) => restoreFor(state),
	update(value, tr) {
		let out = value;
		if (tr.docChanged && out.length) {
			const roots = new Set(rootStarts(tr.state, findTools(linesOf(tr.state)).tools));
			out = out.flatMap((p) => {
				const a = tr.changes.mapPos(p, -1);
				const b = tr.changes.mapPos(p, 1);
				if (roots.has(b)) return [b];
				if (roots.has(a)) return [a];
				return [];
			});
		}
		for (const e of tr.effects) {
			if (e.is(toggleEffect)) out = out.includes(e.value) ? out.filter((p) => p !== e.value) : [...out, e.value];
			else if (e.is(setShownEffect)) out = e.value;
		}
		return Array.from(new Set(out));
	},
});

function buildDecorations(state: EditorState, app: App): DecorationSet {
	const shown = state.field(shownField);
	if (shown.length === 0) return Decoration.none;
	const lines = linesOf(state);
	const { tools } = findTools(lines);
	const ranges = [];
	for (const t of tools) {
		const from = state.doc.line(t.start + 1).from;
		if (!shown.includes(from)) continue;
		const to = state.doc.line(t.end).to;
		ranges.push(Decoration.replace({ block: true, widget: new PartWidget(app, t, lines, from) }).range(from, to));
	}
	return Decoration.set(ranges);
}

function rememberShown(state: EditorState) {
	const path = filePath(state);
	if (!path) return;
	const shown = state.field(shownField);
	const { tools } = findTools(linesOf(state));
	const keys = new Set(tools.filter((t) => shown.includes(state.doc.line(t.start + 1).from)).map(keyOf));
	if (keys.size) remembered.set(path, keys);
	else remembered.delete(path);
}

interface DomState {
	diagram: Diagram;
	widget: PartWidget;
}
const domStates = new WeakMap<HTMLElement, DomState>();

class PartWidget extends WidgetType {
	constructor(readonly app: App, readonly tool: Tool, readonly lines: string[], readonly rootPos: number) {
		super();
	}

	eq() {
		return false;
	}

	get estimatedHeight() {
		return 260;
	}

	toDOM(view: EditorView): HTMLElement {
		const dom = createDiv({ cls: 'op-live' });
		const diagram = new Diagram(dom, {
			apply: (fn) => this.applyTo(view, dom, fn),
			confirm: (msg) => confirmModal(this.app, msg),
			externals: (start) => {
				const file = view.state.field(editorInfoField, false)?.file;
				if (!file) return Promise.resolve({ path: '', maps: [], resolve: (x: string) => x.toLowerCase() });
				return collectExternals(this.app, file, start);
			},
			openAt: (path, line) => openAt(this.app, path, line),
		}, (bar) => {
			const b = bar.createEl('button', { cls: 'op-toggle', attr: { 'aria-label': t().backToBullets } });
			setIcon(b.createSpan({ cls: 'op-toggle-icon' }), 'undo-2');
			b.createSpan({ text: t().bulletsShort });
			b.addEventListener('click', () => {
				const st = domStates.get(dom);
				if (st) setShown(view, st.widget.rootPos, false);
			});
		});

		dom.addEventListener('keydown', (e) => {
			const st = domStates.get(dom);
			if (!st || st.diagram.isEditing() || !(e.metaKey || e.ctrlKey)) return;
			const k = e.key.toLowerCase();
			const ed = editorOf(view);
			if (!ed) return;
			if (k === 'z' && !e.shiftKey) ed.undo();
			else if ((k === 'z' && e.shiftKey) || k === 'y') ed.redo();
			else return;
			e.preventDefault();
			e.stopPropagation();
		});
		domStates.set(dom, { diagram, widget: this });
		this.draw(view, dom);
		return dom;
	}

	updateDOM(dom: HTMLElement, view: EditorView): boolean {
		const st = domStates.get(dom);
		if (!st) return false;
		const prev = st.widget;
		st.widget = this;
		if (st.diagram.isEditing()) return true;

		const same = prev.tool.kind === this.tool.kind && prev.tool.start === this.tool.start
			&& prev.tool.end === this.tool.end
			&& prev.lines.slice(prev.tool.start, prev.tool.end).join('\n') === this.lines.slice(this.tool.start, this.tool.end).join('\n');
		if (same && !pendingByView.has(view)) return true;
		this.draw(view, dom);
		return true;
	}

	private draw(view: EditorView, dom: HTMLElement) {
		const st = domStates.get(dom)!;
		const p = pendingByView.get(view);
		pendingByView.delete(view);
		const go = () => {
			st.diagram.render(st.widget.tool, st.widget.lines, p ?? {});
			view.requestMeasure();
		};

		if (p?.select != null && !dom.isConnected) window.requestAnimationFrame(go);
		else go();
	}

	private applyTo(view: EditorView, dom: HTMLElement, fn: (lines: string[]) => EditResult) {
		const old = linesOf(view.state);
		try {
			const r = fn(old);
			pendingByView.set(view, { select: r.select, edit: r.edit, part: r.part, isNew: r.isNew });
			const c = computeChange(old, r.lines);
			if (!c) {
				const st = domStates.get(dom);
				if (st) this.draw(view, dom);
				return;
			}
			const t = toTextChange(old, c);
			const pos = (lc: { line: number; ch: number }) => view.state.doc.line(lc.line + 1).from + lc.ch;
			view.dispatch({ changes: { from: pos(t.from), to: pos(t.to), insert: t.text }, userEvent: 'input' });
		} catch (e) {
			pendingByView.delete(view);
			if (e instanceof StaleError) new Notice(t().stale);
			else new Notice(e instanceof Error ? e.message : String(e));
		}
	}

	ignoreEvent() {
		return true;
	}
}

function editorOf(view: EditorView): Editor | null {
	try {
		return view.state.field(editorInfoField, false)?.editor ?? null;
	} catch {
		return null;
	}
}

function setShown(view: EditorView, rootPos: number, on: boolean, editOffset: number | null = null) {
	const state = view.state;
	const isOn = state.field(shownField).includes(rootPos);
	if (isOn === on) return;
	const { tools } = findTools(linesOf(state));
	const tool = tools.find((t) => state.doc.line(t.start + 1).from === rootPos);
	if (!tool) return;
	const rootLine = state.doc.line(tool.start + 1);
	const lastLine = state.doc.line(tool.end);
	if (on) {
		const anchor = lastLine.number < state.doc.lines ? state.doc.line(lastLine.number + 1).from : rootLine.from;
		pendingByView.set(view, { select: tool.start + (editOffset ?? 0), edit: editOffset != null });
		view.dispatch({ effects: toggleEffect.of(rootPos), selection: { anchor } });
	} else {
		view.dispatch({ effects: toggleEffect.of(rootPos), selection: { anchor: rootLine.to } });
		view.focus();
	}
}

export function toggleAtCursor(view: EditorView): boolean {
	const state = view.state;
	const line = state.doc.lineAt(state.selection.main.head).number - 1;
	const { tools } = findTools(linesOf(state));
	const tool = tools.find((t) => line >= t.start && line < t.end);
	if (!tool) {
		new Notice(t().noToolAtCursor(getTagBase()));
		return false;
	}
	const pos = state.doc.line(tool.start + 1).from;
	setShown(view, pos, !state.field(shownField).includes(pos));
	return true;
}

const restorePlugin = ViewPlugin.fromClass(class {
	path: string | null;
	constructor(view: EditorView) {
		this.path = filePath(view.state);
	}
	update(u: ViewUpdate) {
		const p = filePath(u.state);
		if (p !== this.path) {
			this.path = p;
			const view = u.view;
			window.setTimeout(() => view.dispatch({ effects: setShownEffect.of(restoreFor(view.state)) }), 0);
			return;
		}
		const toggled = u.transactions.some((tr) => tr.effects.some((e) => e.is(toggleEffect)));
		if (toggled || (u.docChanged && u.state.field(shownField).length)) rememberShown(u.state);
	}
});

export const TOGGLE_KEY_LABEL = Platform.isMacOS ? 'Cmd+Shift+D' : 'Ctrl+Shift+D';

export function insertPart(view: EditorView, part: Part) {
	insertLines(view, (ind) => templateLines(part, ind), part.root ? 0 : 1);
}

export function insertSnippet(view: EditorView, snippet: Snippet) {
	insertLines(view, (ind) => indentSnippet(snippet.lines, ind), snippet.kind ? null : false);
}

function insertLines(view: EditorView, make: (ind: string) => string[], edit: number | null | false) {
	const state = view.state;
	const line = state.doc.lineAt(state.selection.main.head);
	const p = parseLine(line.text);
	const ind = p.indentStr;
	const tpl = make(ind).join('\n');
	const empty = line.text.trim() === '' || (p.bullet && p.content.trim() === '');
	let rootNo: number;
	if (empty) {
		view.dispatch({ changes: { from: line.from, to: line.to, insert: tpl } });
		rootNo = line.number;
	} else {
		const parsed = linesOf(state).map(parseLine);
		const endNo = p.bullet ? subtreeEnd(parsed, line.number - 1) : line.number;
		const last = state.doc.line(endNo);
		view.dispatch({ changes: { from: last.to, insert: '\n' + tpl } });
		rootNo = endNo + 1;
	}

	if (edit !== false) setShown(view, view.state.doc.line(rootNo).from, true, edit);
}

class RootButton extends WidgetType {
	constructor(readonly rootPos: number) {
		super();
	}
	eq(o: RootButton) {
		return o.rootPos === this.rootPos;
	}
	toDOM(view: EditorView) {
		const b = createSpan({ cls: 'op-root-btn', attr: { 'aria-label': t().makeDiagram(TOGGLE_KEY_LABEL) } });
		setIcon(b, 'network');
		b.addEventListener('mousedown', (e) => e.preventDefault());
		b.addEventListener('click', (e) => {
			e.preventDefault();
			e.stopPropagation();
			setShown(view, this.rootPos, true);
		});
		return b;
	}
	ignoreEvent() {
		return true;
	}
}

class AddButton extends WidgetType {
	eq() {
		return true;
	}
	toDOM(view: EditorView) {
		const b = createSpan({ cls: 'op-add-btn', text: '+', attr: { 'aria-label': t().insertPart } });
		b.addEventListener('mousedown', (e) => e.preventDefault());
		b.addEventListener('click', (e) => {
			e.preventDefault();
			e.stopPropagation();
			showPartsMenu(view, e);
		});
		return b;
	}
	ignoreEvent() {
		return true;
	}
}

export function showPartsMenu(view: EditorView, at: MouseEvent | { x: number; y: number }) {
	const menu = new Menu();
	const ps = parts();
	const mine = snippets.list();
	for (const s of mine) {
		const kind = s.kind;
		const icon = kind ? allParts().find((p) => p.kind === kind)?.icon : undefined;
		const label = kind ? (kind === 'matrix' ? t().matrixName : KINDS[kind].name) : '';
		menu.addItem((item) => item
			.setTitle(label ? `${s.name}\u3000${label}` : s.name)
			.setIcon(icon ?? 'file-text')
			.onClick(() => insertSnippet(view, s)));
	}
	if (mine.length && ps.length) menu.addSeparator();
	for (const part of ps) {
		menu.addItem((item) => item
			.setTitle(`${part.name}\u3000${part.desc}`)
			.setIcon(part.icon)
			.onClick(() => insertPart(view, part)));
	}
	if (at instanceof MouseEvent) menu.showAtMouseEvent(at);
	else menu.showAtPosition(at);
}

let addButtonShown = true;
export function setAddButtonShown(v: boolean) {
	addButtonShown = v;
}

let rootButtonShown = true;
export function setRootButtonShown(v: boolean) {
	rootButtonShown = v;
}

const EMPTY_BULLET = /^[ \t]*(?:[-*+]|\d+[.)])[ \t]+$/;

const buttonsPlugin = ViewPlugin.fromClass(class {
	decorations: DecorationSet;
	constructor(view: EditorView) {
		this.decorations = this.build(view);
	}
	update(u: ViewUpdate) {
		const touched = u.transactions.some((tr) => tr.effects.some((e) => e.is(toggleEffect) || e.is(setShownEffect) || e.is(refreshEffect)));
		if (u.docChanged || u.selectionSet || u.focusChanged || touched) this.decorations = this.build(u.view);
	}
	build(view: EditorView): DecorationSet {
		const state = view.state;
		const shown = state.field(shownField);
		const ranges = [];
		const { tools } = findTools(linesOf(state));
		const cur = state.doc.lineAt(state.selection.main.head);
		let addAt: number | null = null;
		if (addButtonShown && view.hasFocus && state.selection.main.empty && EMPTY_BULLET.test(cur.text)) addAt = cur.to;
		for (const t of tools) {
			const root = state.doc.line(t.start + 1);
			if (addAt != null && addAt <= root.to) {
				ranges.push(Decoration.widget({ widget: new AddButton(), side: 1 }).range(addAt));
				addAt = null;
			}
			if (!rootButtonShown || shown.includes(root.from)) continue;
			ranges.push(Decoration.widget({ widget: new RootButton(root.from), side: 1 }).range(root.to));
		}
		if (addAt != null) ranges.push(Decoration.widget({ widget: new AddButton(), side: 1 }).range(addAt));
		return Decoration.set(ranges, true);
	}
}, { decorations: (v) => v.decorations });

export function liveExtension(app: App): Extension {
	const decoField = StateField.define<DecorationSet>({
		create: (state) => buildDecorations(state, app),
		update(deco, tr) {
			const touched = tr.effects.some((e) => e.is(toggleEffect) || e.is(setShownEffect));
			if (tr.docChanged || touched) return buildDecorations(tr.state, app);
			return deco;
		},
		provide: (f) => [
			EditorView.decorations.from(f),
			EditorView.atomicRanges.of((view) => view.state.field(f)),
		],
	});
	return [shownField, decoField, restorePlugin, buttonsPlugin];
}
