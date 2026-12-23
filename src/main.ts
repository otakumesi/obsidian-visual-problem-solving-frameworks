import * as obsidian from 'obsidian';
import { Plugin, PluginSettingTab, Setting, type App, type Editor } from 'obsidian';
import { EditorView } from '@codemirror/view';
import { PartsView, VIEW_TYPE } from './view.ts';
import { processInline } from './inline.ts';
import { insertPart, liveExtension, parts, showPartsMenu, toggleAtCursor } from './live.ts';
import { ToolTagSuggest } from './suggest.ts';
import { resolveLang, setLang, t, type LangSetting } from './i18n.ts';

interface Settings {
	language: LangSetting;
}
const DEFAULTS: Settings = { language: 'auto' };

/** Obsidian の表示言語。getLanguage は 1.8.7 から。それより前は localStorage を見る */
function appLanguage(): string {
	const get = (obsidian as unknown as { getLanguage?: () => string }).getLanguage;
	if (typeof get === 'function') return get();
	return window.localStorage.getItem('language') ?? 'en';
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

		this.registerView(VIEW_TYPE, (leaf) => new PartsView(leaf, this));
		this.registerCommands();
		this.addSettingTab(new PartsSettingTab(this.app, this));

		const suggest = new ToolTagSuggest(this.app);
		this.registerEditorSuggest(suggest);
		// 標準のタグの補完より先に出す
		const list = (this.app.workspace as unknown as { editorSuggest?: { suggests: unknown[] } }).editorSuggest?.suggests;
		if (list) {
			list.remove(suggest);
			list.unshift(suggest);
		}

		this.registerMarkdownPostProcessor((el, ctx) => processInline(this.app, el, ctx));
		this.registerEditorExtension(liveExtension(this.app));
		this.registerEditorExtension(EditorView.updateListener.of((u) => {
			if (u.selectionSet) this.cursorListeners.forEach((f) => f());
		}));
	}

	applyLanguage() {
		setLang(resolveLang(this.settings.language, appLanguage()));
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	/** コマンドを登録する。言語を変えたときも呼び直して、名前を新しい言語にする（id が同じなのでキーの割り当ては残る） */
	registerCommands() {
		const cmOf = (ed: Editor) => (ed as Editor & { cm?: EditorView }).cm;
		this.addCommand({
			id: 'toggle-inline', name: t().cmdToggle,
			hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'D' }],
			editorCallback: (ed) => {
				const cm = cmOf(ed);
				if (cm) toggleAtCursor(cm);
			},
		});
		this.addCommand({
			id: 'insert-part', name: t().cmdInsertMenu,
			editorCallback: (ed) => {
				const cm = cmOf(ed);
				if (!cm) return;
				const c = cm.coordsAtPos(cm.state.selection.main.head);
				showPartsMenu(cm, c ? { x: c.left, y: c.bottom } : { x: 200, y: 200 });
			},
		});
		for (const part of parts()) {
			this.addCommand({
				id: `insert-${part.kind}`, name: t().cmdInsert(part.name),
				editorCallback: (ed) => {
					const cm = cmOf(ed);
					if (cm) insertPart(cm, part.kind);
				},
			});
		}
		this.addCommand({ id: 'open-view', name: t().cmdOpenView, callback: () => void this.openView() });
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

	display() {
		const { containerEl } = this;
		containerEl.empty();
		new Setting(containerEl)
			.setName(t().settingLang)
			.setDesc(t().settingLangDesc)
			.addDropdown((d) => d
				.addOption('auto', t().langAuto)
				.addOption('ja', t().langJa)
				.addOption('en', t().langEn)
				.setValue(this.plugin.settings.language)
				.onChange(async (v) => {
					this.plugin.settings.language = v as LangSetting;
					await this.plugin.saveSettings();
					this.plugin.applyLanguage();
					this.plugin.registerCommands();
					this.display(); // 設定の画面も新しい言語で描き直す
				}));
	}
}
