import { ItemView, MarkdownView, TFile, type WorkspaceLeaf, type Editor } from 'obsidian';
import { findTools, displayText, rootEditable, getTagBase, type Tool } from './core/outline.ts';
import { Diagram } from './diagram.ts';
import { applyEdit, collectExternals, confirmModal, openAt, pending } from './host.ts';
import type OutlinePartsPlugin from './main.ts';
import { t as words } from './i18n.ts';

export const VIEW_TYPE = 'visual-problem-solving-frameworks-view';

export class PartsView extends ItemView {
	private mdView: MarkdownView | null = null;
	private file: TFile | null = null;
	private diagram!: Diagram;
	private picker!: HTMLSelectElement;
	private emptyEl!: HTMLElement;
	private tools: Tool[] = [];
	private current: string | null = null;
	private timer: number | null = null;

	constructor(leaf: WorkspaceLeaf, private plugin: OutlinePartsPlugin) {
		super(leaf);
	}

	getViewType() {
		return VIEW_TYPE;
	}
	getDisplayText() {
		return words().viewTitle;
	}
	getIcon() {
		return 'network';
	}

	async onOpen() {
		const root = this.contentEl;
		root.empty();
		root.addClass('op-pane');
		this.emptyEl = root.createDiv({ cls: 'op-empty' });
		this.diagram = new Diagram(root, {
			apply: (fn) => {
				if (!this.file) return;
				void applyEdit(this.app, this.file, fn, this.editor()).then(() => this.renderNow());
			},
			onSelectLine: (line) => this.revealLine(line),
			confirm: (msg) => confirmModal(this.app, msg),
			externals: (start) => this.file
				? collectExternals(this.app, this.file, start)
				: Promise.resolve({ path: '', maps: [], resolve: (x: string) => x.toLowerCase() }),
			openAt: (path, line) => openAt(this.app, path, line),
		}, (bar) => {
			this.picker = bar.createEl('select', { cls: 'op-picker dropdown' });
			this.picker.addEventListener('change', () => {
				this.current = this.picker.value;
				void this.renderNow();
			});
		});

		this.registerEvent(this.app.workspace.on('active-leaf-change', (leaf) => {
			if (leaf?.view instanceof MarkdownView) this.bind(leaf.view);
		}));
		this.registerEvent(this.app.workspace.on('editor-change', (_ed, info) => {
			if (info.file && info.file.path === this.file?.path) this.schedule();
		}));
		this.registerEvent(this.app.vault.on('modify', (f) => {
			if (f.path === this.file?.path && !this.editor()) this.schedule();
		}));
		this.register(this.plugin.onCursor(() => this.onCursor()));

		const active = this.app.workspace.getActiveViewOfType(MarkdownView)
			?? this.app.workspace.getLeavesOfType('markdown').map((l) => l.view as MarkdownView)[0];
		if (active) this.bind(active);
		else void this.renderNow();
	}

	private editor(): Editor | null {
		if (!this.mdView || this.mdView.file?.path !== this.file?.path) return null;
		return this.mdView.editor;
	}

	private bind(v: MarkdownView) {
		if (this.mdView === v && this.file === v.file) return;
		this.mdView = v;
		if (this.file?.path !== v.file?.path) this.current = null;
		this.file = v.file;
		void this.renderNow();
	}

	private schedule() {
		if (this.timer) window.clearTimeout(this.timer);
		this.timer = window.setTimeout(() => {
			this.timer = null;
			if (this.diagram.isEditing()) this.schedule();
			else void this.renderNow();
		}, 150);
	}

	private cursorLine(): number | null {
		const ed = this.editor();
		return ed ? ed.getCursor().line : null;
	}

	private onCursor() {
		const line = this.cursorLine();
		if (line == null) return;

		const t = this.tools.find((x) => line >= x.start && line < x.end);
		if (t && this.keyOf(t) !== this.current) {
			this.current = this.keyOf(t);
			void this.renderNow();
			return;
		}
		this.diagram.markCursor(line);
	}

	private keyOf(t: Tool) {
		return `${t.kind}:${displayText(rootEditable(t.root.content))}`;
	}

	async renderNow() {
		if (!this.file) {
			this.showEmpty(words().viewNoNote);
			return;
		}
		const ed = this.editor();
		const text = ed ? ed.getValue() : await this.app.vault.cachedRead(this.file);
		const lines = text.split('\n');
		const { tools } = findTools(lines);
		this.tools = tools;
		if (tools.length === 0) {
			this.showEmpty(words().viewNoTool(getTagBase()));
			return;
		}
		const cur = this.cursorLine();
		const atCursor = cur != null ? tools.find((x) => cur >= x.start && cur < x.end) : undefined;
		const tool = atCursor ?? tools.find((x) => this.keyOf(x) === this.current) ?? tools[0];
		this.current = this.keyOf(tool);

		this.picker.empty();
		for (const t of tools) {
			const k = this.keyOf(t);
			const o = this.picker.createEl('option', { text: displayText(rootEditable(t.root.content)) || words().untitled, value: k });
			if (k === this.current) o.selected = true;
		}
		this.picker.toggle(tools.length > 1);

		this.emptyEl.hide();
		this.diagram.el.show();
		const p = pending.get(this.file.path);
		pending.delete(this.file.path);
		this.diagram.render(tool, lines, { ...p, cursorLine: cur });
	}

	private showEmpty(msg: string) {
		this.diagram.el.hide();
		this.emptyEl.show();
		this.emptyEl.setText(msg);
	}

	private revealLine(line: number) {
		const ed = this.editor();
		if (!ed) return;
		const ch = ed.getLine(line)?.length ?? 0;
		ed.setCursor({ line, ch });
		ed.scrollIntoView({ from: { line, ch: 0 }, to: { line, ch } }, true);
	}
}
