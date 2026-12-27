import { Modal, Notice, Setting, TFile, TFolder, normalizePath, type App, type TAbstractFile } from 'obsidian';
import { snippetBody, snippetFileName, snippetKind } from './core/snippet.ts';
import type { ToolKind } from './core/outline.ts';
import { confirmModal } from './host.ts';
import { t } from './i18n.ts';

export interface Snippet {
	name: string;
	path: string;
	lines: string[];
	kind: ToolKind | null;
}

export const DEFAULT_SNIPPET_FOLDER = 'Diagram snippets';

export function normalizeFolder(v: string): string {
	const f = v.trim().replace(/^\/+|\/+$/g, '');
	return f ? normalizePath(f) : '';
}

class SnippetStore {
	private app: App | null = null;
	private folder = DEFAULT_SNIPPET_FOLDER;
	private cache = new Map<string, Snippet>();

	init(app: App, folder: string) {
		this.app = app;
		this.setFolder(folder);
	}

	setFolder(folder: string) {
		this.folder = normalizeFolder(folder);
		this.cache.clear();
		void this.reloadAll();
	}

	getApp(): App | null {
		return this.app;
	}

	getFolder(): string {
		return this.folder;
	}

	private inFolder(f: TAbstractFile): f is TFile {
		return !!this.folder && f instanceof TFile && f.extension === 'md' && f.path.startsWith(this.folder + '/');
	}

	private async reloadAll() {
		const app = this.app;
		if (!app || !this.folder) return;
		const dir = app.vault.getAbstractFileByPath(this.folder);
		if (!(dir instanceof TFolder)) return;
		const files: TFile[] = [];
		const walk = (d: TFolder) => d.children.forEach((c) => (c instanceof TFolder ? walk(c) : this.inFolder(c) && files.push(c)));
		walk(dir);
		await Promise.all(files.map((f) => this.load(f)));
	}

	private async load(f: TFile) {
		if (!this.app) return;
		const lines = snippetBody(await this.app.vault.cachedRead(f));
		this.cache.set(f.path, { name: f.basename, path: f.path, lines, kind: snippetKind(lines) });
	}

	onChange(f: TAbstractFile) {
		if (this.inFolder(f)) void this.load(f);
	}

	onDelete(f: TAbstractFile) {
		this.cache.delete(f.path);
	}

	onRename(f: TAbstractFile, oldPath: string) {
		this.cache.delete(oldPath);
		if (f instanceof TFolder) {
			for (const p of [...this.cache.keys()]) if (p.startsWith(oldPath + '/')) this.cache.delete(p);
			void this.reloadAll();
		} else this.onChange(f);
	}

	list(): Snippet[] {
		return [...this.cache.values()].filter((s) => s.lines.length).sort((a, b) => a.name.localeCompare(b.name));
	}

	async save(name: string, lines: string[]): Promise<boolean> {
		const app = this.app;
		const base = snippetFileName(name);
		if (!app || !base) return false;
		const folder = this.folder || DEFAULT_SNIPPET_FOLDER;
		if (!app.vault.getAbstractFileByPath(folder)) await app.vault.createFolder(folder);
		const path = normalizePath(`${folder}/${base}.md`);
		const text = lines.join('\n') + '\n';
		const existing = app.vault.getAbstractFileByPath(path);
		if (existing instanceof TFile) {
			if (!(await confirmModal(app, t().snippetExists(base), t().overwrite))) return false;
			await app.vault.modify(existing, text);
		} else await app.vault.create(path, text);
		new Notice(t().snippetSaved(base));
		return true;
	}
}

export const snippets = new SnippetStore();

export function saveSnippetFlow(lines: string[], suggested: string) {
	const app = snippets.getApp();
	if (!app) return;
	const m = new Modal(app);
	m.setTitle(t().saveSnippetTitle);
	m.contentEl.createEl('p', { text: t().saveSnippetDesc(snippets.getFolder() || DEFAULT_SNIPPET_FOLDER), cls: 'setting-item-description' });
	let name = snippetFileName(suggested);
	const submit = async () => {
		if (!snippetFileName(name)) return;
		if (await snippets.save(name, lines)) m.close();
	};
	new Setting(m.contentEl).setName(t().snippetName).addText((txt) => {
		txt.setValue(name).onChange((v) => (name = v));
		txt.inputEl.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' && !e.isComposing) {
				e.preventDefault();
				void submit();
			}
		});
		window.setTimeout(() => txt.inputEl.select(), 0);
	});
	new Setting(m.contentEl)
		.addButton((b) => b.setButtonText(t().save).setCta().onClick(() => void submit()))
		.addButton((b) => b.setButtonText(t().cancel).onClick(() => m.close()));
	m.open();
}
