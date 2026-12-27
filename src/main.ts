import { Notice, Plugin, PluginSettingTab, getLanguage, type App, type Editor, type SettingDefinitionItem } from 'obsidian';
import { EditorView } from '@codemirror/view';
import { PartsView, VIEW_TYPE } from './view.ts';
import { copyText, disposeDiagrams, setSaveSnippetHandler } from './diagram.ts';
import { processInline } from './inline.ts';
import { insertPart, liveExtension, refreshButtons, setAddButtonShown, setRootButtonShown, showPartsMenu, toggleAtCursor } from './live.ts';
import { COMMAND_NAMES, allParts, isPartShown, setHiddenParts, setPartOrder } from './parts.ts';
import { findTools, getTagBase, setHiddenPrefixes, setTagBase, TAG_BASE_RE } from './core/outline.ts';
import { ToolTagSuggest, setTagSuggestShown } from './suggest.ts';
import { resolveLang, setLang, t, type LangSetting } from './i18n.ts';
import { DEFAULT_SNIPPET_FOLDER, normalizeFolder, saveSnippetFlow, snippets } from './snippets.ts';
import { toolSnippet } from './core/snippet.ts';

interface Settings {
	language: LangSetting;

	hiddenPrefixes: string[];

	tagBase: string;

	hiddenParts: string[];

	showAddButton: boolean;
	showTagSuggest: boolean;
	showRootButton: boolean;

	partOrder: string[];

	snippetFolder: string;
}
const DEFAULTS: Settings = {
	language: 'auto', hiddenPrefixes: [], tagBase: 'diagram', hiddenParts: [], partOrder: [], showAddButton: true, showTagSuggest: true, showRootButton: true,
	snippetFolder: DEFAULT_SNIPPET_FOLDER,
};

function normalizeTagBase(v: string): string {
	return v.trim().replace(/^#/, '').replace(/\/$/, '');
}

function appLanguage(): string {
	return getLanguage();
}

export default class OutlinePartsPlugin extends Plugin {
	settings: Settings = { ...DEFAULTS };
	private cursorListeners = new Set<() => void>();

	onCursor(f: () => void): () => void {
		this.cursorListeners.add(f);
		return () => this.cursorListeners.delete(f);
	}

	async onload() {
		this.settings = { ...DEFAULTS, ...((await this.loadData()) as Partial<Settings> | null) };
		this.applyLanguage();
		this.applyOutline();
		setSaveSnippetHandler(saveSnippetFlow);

		this.registerView(VIEW_TYPE, (leaf) => new PartsView(leaf, this));
		this.registerCommands();
		this.addSettingTab(new PartsSettingTab(this.app, this));

		const suggest = new ToolTagSuggest(this.app);
		this.registerEditorSuggest(suggest);

		const list = (this.app.workspace as unknown as { editorSuggest?: { suggests: unknown[] } }).editorSuggest?.suggests;
		if (list) {
			list.remove(suggest);
			list.unshift(suggest);
		}

		this.app.workspace.onLayoutReady(() => {
			snippets.init(this.app, this.settings.snippetFolder);
			this.registerEvent(this.app.vault.on('create', (f) => snippets.onChange(f)));
			this.registerEvent(this.app.vault.on('modify', (f) => snippets.onChange(f)));
			this.registerEvent(this.app.vault.on('delete', (f) => snippets.onDelete(f)));
			this.registerEvent(this.app.vault.on('rename', (f, old) => snippets.onRename(f, old)));
		});

		this.registerMarkdownPostProcessor((el, ctx) => processInline(this.app, el, ctx));
		this.registerEditorExtension(liveExtension(this.app));
		this.registerEditorExtension(EditorView.updateListener.of((u) => {
			if (u.selectionSet) this.cursorListeners.forEach((f) => f());
		}));
	}

	onunload() {
		disposeDiagrams();
	}

	applyLanguage() {
		setLang(resolveLang(this.settings.language, appLanguage()));
	}

	applyOutline() {
		setHiddenPrefixes(this.settings.hiddenPrefixes);
		setTagBase(this.settings.tagBase);
		setHiddenParts(this.settings.hiddenParts);
		setPartOrder(this.settings.partOrder);
		setAddButtonShown(this.settings.showAddButton);
		setTagSuggestShown(this.settings.showTagSuggest);
		setRootButtonShown(this.settings.showRootButton);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	registerCommands() {
		const cmOf = (ed: Editor) => (ed as Editor & { cm?: EditorView }).cm;
		this.addCommand({
			id: 'toggle-inline', name: 'Toggle diagram / bullets',
			editorCallback: (ed) => {
				const cm = cmOf(ed);
				if (cm) toggleAtCursor(cm);
			},
		});
		this.addCommand({
			id: 'insert-framework', name: 'Insert framework…',
			editorCallback: (ed) => {
				const cm = cmOf(ed);
				if (!cm) return;
				const c = cm.coordsAtPos(cm.state.selection.main.head);
				showPartsMenu(cm, c ? { x: c.left, y: c.bottom } : { x: 200, y: 200 });
			},
		});

		for (const part of allParts()) {
			this.addCommand({
				id: `insert-${part.id}`, name: COMMAND_NAMES[part.id] ?? `Insert ${part.name}`,
				editorCheckCallback: (checking, ed) => {
					if (!isPartShown(part.id)) return false;
					if (!checking) {
						const cm = cmOf(ed);

						const now = allParts().find((p) => p.id === part.id) ?? part;
						if (cm) insertPart(cm, now);
					}
					return true;
				},
			});
		}
		this.addCommand({ id: 'open-view', name: 'Open diagram pane', callback: () => void this.openView() });
		const toolAt = (ed: Editor) => {
			const lines = ed.getValue().split('\n');
			const line = ed.getCursor().line;
			const tool = findTools(lines).tools.find((x) => line >= x.start && line < x.end);
			if (!tool) new Notice(t().noToolAtCursor(getTagBase()));
			return tool ? { tool, lines } : null;
		};
		const copyAt = (ed: Editor, as: 'ai' | 'json') => {
			const at = toolAt(ed);
			if (at) void navigator.clipboard.writeText(copyText(at.tool, at.lines, as)).then(() => new Notice(t().copied));
		};
		this.addCommand({
			id: 'save-as-snippet', name: 'Save diagram as snippet',
			editorCallback: (ed) => {
				const at = toolAt(ed);
				if (at) saveSnippetFlow(toolSnippet(at.tool, at.lines), at.tool.root.content);
			},
		});
		this.addCommand({ id: 'copy-for-ai', name: 'Copy diagram for AI', editorCallback: (ed) => copyAt(ed, 'ai') });
		this.addCommand({ id: 'copy-as-json', name: 'Copy diagram as JSON', editorCallback: (ed) => copyAt(ed, 'json') });
	}

	async openView() {
		const ws = this.app.workspace;
		let leaf = ws.getLeavesOfType(VIEW_TYPE)[0];
		if (!leaf) {
			const right = ws.getRightLeaf(false);
			if (!right) return;
			await right.setViewState({ type: VIEW_TYPE, active: false });
			leaf = right;
		}
		await ws.revealLeaf(leaf);
	}
}

class PartsSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: OutlinePartsPlugin) {
		super(app, plugin);
	}

	private async save() {
		await this.plugin.saveSettings();
		this.plugin.applyOutline();
		this.app.workspace.iterateAllLeaves((leaf) => {
			const cm = (leaf.view as { editor?: { cm?: EditorView } }).editor?.cm;
			if (cm) refreshButtons(cm);
		});
	}

	private async resetOrder() {
		this.plugin.settings.partOrder = [];
		await this.save();
		this.update();
	}

	private async moveTo(from: number, to: number) {
		const ids = allParts().map((p) => p.id);
		if (to < 0 || to >= ids.length) return;
		const [id] = ids.splice(from, 1);
		ids.splice(to, 0, id);
		this.plugin.settings.partOrder = ids;
		await this.save();
		this.update();
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const w = t();
		return [
			{
				name: w.settingLang, desc: w.settingLangDesc,
				control: { type: 'dropdown', key: 'language', options: { auto: w.langAuto, en: w.langEn, ja: w.langJa, 'zh-CN': w.langZhCN, 'zh-TW': w.langZhTW, ko: w.langKo } },
			},
			{
				name: w.settingHidden, desc: w.settingHiddenDesc,
				control: { type: 'textarea', key: 'hiddenPrefixes', rows: 4 },
			},
			{
				name: w.settingTag, desc: w.settingTagDesc,
				control: {
					type: 'text', key: 'tagBase', placeholder: 'diagram',
					validate: (v: string) => (TAG_BASE_RE.test(normalizeTagBase(v)) ? undefined : w.settingTagInvalid),
				},
			},
			{
				type: 'group', heading: w.settingAssist,
				items: [
					{ name: w.settingTagSuggest, desc: w.settingTagSuggestDesc, control: { type: 'toggle', key: 'showTagSuggest' } },
					{ name: w.settingAddButton, desc: w.settingAddButtonDesc, control: { type: 'toggle', key: 'showAddButton' } },
					{ name: w.settingRootButton, desc: w.settingRootButtonDesc, control: { type: 'toggle', key: 'showRootButton' } },
				],
			},
			{
				name: w.settingSnippetFolder, desc: w.settingSnippetFolderDesc,
				control: { type: 'text', key: 'snippetFolder', placeholder: DEFAULT_SNIPPET_FOLDER },
			},
			{ name: w.settingParts, desc: w.settingPartsDesc },
			{
				type: 'list',
				extraButtons: [(b) => b.setIcon('rotate-ccw').setTooltip(w.settingPartsReset).onClick(() => void this.resetOrder())],
				onReorder: (from, to) => void this.moveTo(from, to),
				items: allParts().map((p) => ({
					id: p.id, name: p.name, desc: p.desc, aliases: [w.settingParts],
					control: { type: 'toggle', key: `part:${p.id}` },
				})),
			},
		];
	}

	getControlValue(key: string): unknown {
		const s = this.plugin.settings;
		if (key.startsWith('part:')) return !s.hiddenParts.includes(key.slice(5));
		if (key === 'hiddenPrefixes') return s.hiddenPrefixes.join('\n');
		if (key === 'language') return s.language;
		if (key === 'tagBase') return s.tagBase;
		if (key === 'showAddButton') return s.showAddButton;
		if (key === 'showTagSuggest') return s.showTagSuggest;
		if (key === 'showRootButton') return s.showRootButton;
		if (key === 'snippetFolder') return s.snippetFolder;
		return undefined;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const s = this.plugin.settings;
		if (key.startsWith('part:')) {
			const hidden = new Set(s.hiddenParts);
			if (value) hidden.delete(key.slice(5));
			else hidden.add(key.slice(5));
			s.hiddenParts = [...hidden];
		} else if (key === 'hiddenPrefixes') {
			s.hiddenPrefixes = String(value).split('\n').map((x) => x.trim()).filter((x) => x);
		} else if (key === 'tagBase') {
			const base = normalizeTagBase(String(value));
			if (!TAG_BASE_RE.test(base)) return;
			s.tagBase = base;
		} else if (key === 'showAddButton') {
			s.showAddButton = Boolean(value);
		} else if (key === 'showTagSuggest') {
			s.showTagSuggest = Boolean(value);
		} else if (key === 'showRootButton') {
			s.showRootButton = Boolean(value);
		} else if (key === 'snippetFolder') {
			s.snippetFolder = normalizeFolder(String(value)) || DEFAULT_SNIPPET_FOLDER;
			snippets.setFolder(s.snippetFolder);
		} else if (key === 'language') {
			s.language = value as LangSetting;
			await this.plugin.saveSettings();
			this.plugin.applyLanguage();
			this.update();
			return;
		}
		await this.save();
	}
}
