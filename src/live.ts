// 編集画面（ライブプレビュー・ソースモード）の中で、#tool/〇〇 の付いた項目とその下の行を
// 図に置き換える。コマンド「図と箇条書きを切り替える」で行き来する。
// 図での書き換えは同じエディタへの変更として入るので、Cmd+Z で戻せる。
import { StateEffect, StateField, type EditorState, type Extension } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { Menu, Notice, Platform, editorInfoField, setIcon, type App, type Editor } from 'obsidian';
import { findTools, parseLine, rootEditable, subtreeEnd, type Tool, type ToolKind } from './core/outline.ts';
import { StaleError, computeChange, toTextChange, type EditResult } from './core/edits.ts';
import { Diagram, type RenderState } from './diagram.ts';
import { confirmModal } from './host.ts';
import { t } from './i18n.ts';

/** 根の行の頭の位置を渡して、その道具の図と箇条書きを入れ替える */
const toggleEffect = StateEffect.define<number>();
/** 図にしている道具を、まとめて置き直す（ノートを開き直したとき） */
const setShownEffect = StateEffect.define<number[]>();

/** 図にしていた道具を、ノートごとに覚えておく（このセッションのあいだだけ） */
const remembered = new Map<string, Set<string>>();
/** 書き換えたあと、描き直した図で何を選ぶか。エディタごとに1つ */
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

/** 道具の根の行の頭の位置 */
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
			// 根の行の頭を追いかける。根の行が書き換わったときは前寄り、上に行が足されたときは後ろ寄りが当たる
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
		return false; // いつも updateDOM で描き直す（DOM は使い回す）
	}

	get estimatedHeight() {
		return 260;
	}

	toDOM(view: EditorView): HTMLElement {
		const dom = createDiv({ cls: 'op-live' });
		const diagram = new Diagram(dom, {
			apply: (fn) => this.applyTo(view, dom, fn),
			confirm: (msg) => confirmModal(this.app, msg),
		}, (bar) => {
			const b = bar.createEl('button', { text: t().backToBullets, cls: 'op-toggle' });
			b.addEventListener('click', () => {
				const st = domStates.get(dom);
				if (st) setShown(view, st.widget.rootPos, false);
			});
		});
		// 図の中で押した Cmd+Z は、エディタの取り消しに回す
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
		if (st.diagram.isEditing()) return true; // 書いている最中は描き直さない（確定すると描き直る）
		// 図の外だけが変わったときは描き直さない（行番号がずれたときは描き直す）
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
		// 図を出した直後は、まだ画面に付いていない。選ぶ・書き換えるには、付いてから描く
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
				// 文字は変わらなかった（空のまま確定した、など）。選び直しだけする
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
		return true; // 図の中のキーやマウスは図が受け持つ（Outliner などに渡さない）
	}
}

function editorOf(view: EditorView): Editor | null {
	try {
		return view.state.field(editorInfoField, false)?.editor ?? null;
	} catch {
		return null;
	}
}

function setShown(view: EditorView, rootPos: number, on: boolean, editRoot = false) {
	const state = view.state;
	const isOn = state.field(shownField).includes(rootPos);
	if (isOn === on) return;
	const { tools } = findTools(linesOf(state));
	const tool = tools.find((t) => state.doc.line(t.start + 1).from === rootPos);
	if (!tool) return;
	const rootLine = state.doc.line(tool.start + 1);
	const lastLine = state.doc.line(tool.end);
	if (on) {
		// カーソルを図の外（すぐ下の行）へ出す。隠れた行に文字が入らないように
		const anchor = lastLine.number < state.doc.lines ? state.doc.line(lastLine.number + 1).from : rootLine.from;
		pendingByView.set(view, { select: tool.start, edit: editRoot });
		view.dispatch({ effects: toggleEffect.of(rootPos), selection: { anchor } });
	} else {
		view.dispatch({ effects: toggleEffect.of(rootPos), selection: { anchor: rootLine.to } });
		view.focus();
	}
}

/** コマンドから呼ぶ。カーソルのある道具の図と箇条書きを入れ替える */
export function toggleAtCursor(view: EditorView): boolean {
	const state = view.state;
	const line = state.doc.lineAt(state.selection.main.head).number - 1;
	const { tools } = findTools(linesOf(state));
	const tool = tools.find((t) => line >= t.start && line < t.end);
	if (!tool) {
		new Notice(t().noToolAtCursor);
		return false;
	}
	const pos = state.doc.line(tool.start + 1).from;
	setShown(view, pos, !state.field(shownField).includes(pos));
	return true;
}

/** ノートを開くたびに、そのノートで図にしていた道具を戻す */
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

// ── パーツを差し込む ─────────────────────────────

export interface Part { kind: ToolKind; name: string; desc: string; root: string; children: string[] }

/** 差し込めるパーツの一覧。言葉は今の言語で */
export function parts(): Part[] {
	const s = t();
	return [
		{ kind: 'issue-tree', name: 'Issue tree', desc: s.issueTreeDesc, root: s.issueTreeRoot, children: s.issueTreeChildren },
		{ kind: 'concept-map', name: 'Concept map', desc: s.conceptMapDesc, root: s.conceptMapRoot, children: s.conceptMapChildren },
	];
}

export const TOGGLE_KEY_LABEL = Platform.isMacOS ? 'Cmd+Shift+D' : 'Ctrl+Shift+D';

/** カーソルの行にパーツを差し込み、すぐ図にして、根の文字を書ける状態にする */
export function insertPart(view: EditorView, kind: ToolKind) {
	const part = parts().find((x) => x.kind === kind)!;
	const state = view.state;
	const line = state.doc.lineAt(state.selection.main.head);
	const p = parseLine(line.text);
	const ind = p.indentStr;
	const tpl = [`${ind}- ${part.root} #tool/${kind}`, ...part.children.map((c) => `${ind}\t- ${c}`)].join('\n');
	const empty = line.text.trim() === '' || (p.bullet && p.content.trim() === '');
	let rootNo: number;
	if (empty) {
		view.dispatch({ changes: { from: line.from, to: line.to, insert: tpl } });
		rootNo = line.number;
	} else {
		// 今の項目の子孫の後ろに、同じ深さで足す
		const parsed = linesOf(state).map(parseLine);
		const endNo = p.bullet ? subtreeEnd(parsed, line.number - 1) : line.number; // 1始まりの最後の行
		const last = state.doc.line(endNo);
		view.dispatch({ changes: { from: last.to, insert: '\n' + tpl } });
		rootNo = endNo + 1;
	}
	setShown(view, view.state.doc.line(rootNo).from, true, true);
}

/** 根の行の末尾に出す「図にする」ボタン */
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

/** 空の項目の右端に出す「+」ボタン。押すとパーツの一覧が出る */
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
	for (const part of parts()) {
		menu.addItem((item) => item
			.setTitle(`${part.name}　${part.desc}`)
			.setIcon(part.kind === 'issue-tree' ? 'git-fork' : 'share-2')
			.onClick(() => insertPart(view, part.kind)));
	}
	if (at instanceof MouseEvent) menu.showAtMouseEvent(at);
	else menu.showAtPosition(at);
}

const EMPTY_BULLET = /^[ \t]*(?:[-*+]|\d+[.)])[ \t]+$/;

const buttonsPlugin = ViewPlugin.fromClass(class {
	decorations: DecorationSet;
	constructor(view: EditorView) {
		this.decorations = this.build(view);
	}
	update(u: ViewUpdate) {
		const touched = u.transactions.some((tr) => tr.effects.some((e) => e.is(toggleEffect) || e.is(setShownEffect)));
		if (u.docChanged || u.selectionSet || u.focusChanged || touched) this.decorations = this.build(u.view);
	}
	build(view: EditorView): DecorationSet {
		const state = view.state;
		const shown = state.field(shownField);
		const ranges = [];
		const { tools } = findTools(linesOf(state));
		const cur = state.doc.lineAt(state.selection.main.head);
		let addAt: number | null = null;
		if (view.hasFocus && state.selection.main.empty && EMPTY_BULLET.test(cur.text)) addAt = cur.to;
		for (const t of tools) {
			const root = state.doc.line(t.start + 1);
			if (addAt != null && addAt <= root.to) {
				ranges.push(Decoration.widget({ widget: new AddButton(), side: 1 }).range(addAt));
				addAt = null;
			}
			if (shown.includes(root.from)) continue;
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
