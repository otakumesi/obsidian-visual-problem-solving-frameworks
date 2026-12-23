import * as obsidian from 'obsidian';
import { Plugin, PluginSettingTab, Setting, type App, type Editor } from 'obsidian';
import { EditorView } from '@codemirror/view';
import { PartsView, VIEW_TYPE } from './view.ts';
import { disposeDiagrams } from './diagram.ts';
import { processInline } from './inline.ts';
import { insertPart, liveExtension, showPartsMenu, toggleAtCursor } from './live.ts';
import { COMMAND_NAMES, allParts, isPartShown, setHiddenParts, setPartOrder } from './parts.ts';
import { setHiddenPrefixes, setTagBase, TAG_BASE_RE } from './core/outline.ts';
import { ToolTagSuggest } from './suggest.ts';
import { resolveLang, setLang, t, type LangSetting } from './i18n.ts';

interface Settings {
	language: LangSetting;
	/** この言葉で始まる項目は図に出さない */
	hiddenPrefixes: string[];
	/** パーツの印のタグの頭（#tool/issue-tree の「tool」） */
	tagBase: string;
	/** メニューに出さないパーツの id。新しく足したパーツは出るように、出さないほうを覚える */
	hiddenParts: string[];
	/** パーツの並び（id）。空なら既定の並び */
	partOrder: string[];
}
const DEFAULTS: Settings = { language: 'auto', hiddenPrefixes: [], tagBase: 'tool', hiddenParts: [], partOrder: [] };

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
		this.applyOutline();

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
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	/**
	 * コマンドを登録する。名前は、/ で呼びやすいように言語の設定によらず英語にする（Obsidian が前に「Outline Parts:」を付ける）。
	 * 公式のガイドラインに合わせて、キーは最初から割り当てない（設定 → ホットキーで割り当てる）
	 */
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
			id: 'insert-part', name: 'Insert part…',
			editorCallback: (ed) => {
				const cm = cmOf(ed);
				if (!cm) return;
				const c = cm.coordsAtPos(cm.state.selection.main.head);
				showPartsMenu(cm, c ? { x: c.left, y: c.bottom } : { x: 200, y: 200 });
			},
		});
		// 全部のパーツを登録し、設定で出さないことにしたものは、コマンドの一覧に出さない
		for (const part of allParts()) {
			this.addCommand({
				id: `insert-${part.id}`, name: COMMAND_NAMES[part.id] ?? `Insert ${part.name}`,
				editorCheckCallback: (checking, ed) => {
					if (!isPartShown(part.id)) return false;
					if (!checking) {
						const cm = cmOf(ed);
						// 言語を切り替えたあとでも、いまの言語のひな形を入れる
						const now = allParts().find((p) => p.id === part.id) ?? part;
						if (cm) insertPart(cm, now);
					}
					return true;
				},
			});
		}
		this.addCommand({ id: 'open-view', name: 'Open diagram pane', callback: () => void this.openView() });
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
				.addOption('en', t().langEn)
				.addOption('ja', t().langJa)
				.setValue(this.plugin.settings.language)
				.onChange(async (v) => {
					this.plugin.settings.language = v as LangSetting;
					await this.plugin.saveSettings();
					this.plugin.applyLanguage();
					this.display(); // 設定の画面も新しい言語で描き直す
				}));
		new Setting(containerEl)
			.setName(t().settingHidden)
			.setDesc(t().settingHiddenDesc)
			.addTextArea((a) => {
				a.setValue(this.plugin.settings.hiddenPrefixes.join('\n'))
					.onChange(async (v) => {
						this.plugin.settings.hiddenPrefixes = v.split('\n').map((x) => x.trim()).filter((x) => x);
						await this.plugin.saveSettings();
						this.plugin.applyOutline();
					});
				a.inputEl.rows = 4;
			});
		new Setting(containerEl)
			.setName(t().settingTag)
			.setDesc(t().settingTagDesc)
			.addText((x) => x
				.setPlaceholder('tool')
				.setValue(this.plugin.settings.tagBase)
				.onChange(async (v) => {
					const base = v.trim().replace(/^#/, '').replace(/\/$/, '');
					if (!TAG_BASE_RE.test(base)) return;
					this.plugin.settings.tagBase = base;
					await this.plugin.saveSettings();
					this.plugin.applyOutline();
				}));
		new Setting(containerEl).setName(t().settingParts).setDesc(t().settingPartsDesc).setHeading()
			.addButton((b) => b.setButtonText(t().settingPartsReset).onClick(async () => {
				this.plugin.settings.partOrder = [];
				await this.plugin.saveSettings();
				this.plugin.applyOutline();
				this.display();
			}));
		const ordered = allParts();
		const move = async (i: number, d: number) => {
			const ids = ordered.map((p) => p.id);
			const j = i + d;
			if (j < 0 || j >= ids.length) return;
			[ids[i], ids[j]] = [ids[j], ids[i]];
			this.plugin.settings.partOrder = ids;
			await this.plugin.saveSettings();
			this.plugin.applyOutline();
			this.display();
		};
		ordered.forEach((part, i) => {
			new Setting(containerEl)
				.setName(part.name)
				.setDesc(part.desc)
				.addExtraButton((b) => b.setIcon('arrow-up').setTooltip(t().moveUp).setDisabled(i === 0).onClick(() => void move(i, -1)))
				.addExtraButton((b) => b.setIcon('arrow-down').setTooltip(t().moveDown)
					.setDisabled(i === ordered.length - 1).onClick(() => void move(i, 1)))
				.addToggle((tg) => tg
					.setValue(!this.plugin.settings.hiddenParts.includes(part.id))
					.onChange(async (on) => {
						const hidden = new Set(this.plugin.settings.hiddenParts);
						if (on) hidden.delete(part.id);
						else hidden.add(part.id);
						this.plugin.settings.hiddenParts = [...hidden];
						await this.plugin.saveSettings();
						this.plugin.applyOutline();
					}));
		});
	}
}
