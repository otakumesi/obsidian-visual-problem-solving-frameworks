import { App, MarkdownView, Modal, Notice, TFile, getAllTags, type Editor } from 'obsidian';
import { findTools, buildConceptGraph, getTagBase, type ExternalMap } from './core/outline.ts';
import type { ExternalSource } from './diagram.ts';
import { type EditResult, StaleError, computeChange, toTextChange } from './core/edits.ts';
import { t } from './i18n.ts';

export interface Pending {
	select?: number | null;
	edit?: boolean;
	part?: 'node' | 'label';
	isNew?: boolean;
}

export const pending = new Map<string, Pending>();

export function editorFor(app: App, file: TFile): Editor | null {
	for (const leaf of app.workspace.getLeavesOfType('markdown')) {
		const v = leaf.view;
		if (v instanceof MarkdownView && v.file?.path === file.path && v.getMode() === 'source') return v.editor;
	}
	return null;
}

export async function applyEdit(
	app: App, file: TFile, fn: (lines: string[]) => EditResult, editor?: Editor | null,
): Promise<boolean> {
	const ed = editor ?? editorFor(app, file);
	try {
		if (ed) {
			const old = ed.getValue().split('\n');
			const r = fn(old);
			const c = computeChange(old, r.lines);
			pending.set(file.path, { select: r.select, edit: r.edit, part: r.part, isNew: r.isNew });
			if (!c) return true;
			const t = toTextChange(old, c);
			ed.transaction({ changes: [{ from: t.from, to: t.to, text: t.text }] });
			return true;
		}
		let res: EditResult | null = null;
		await app.vault.process(file, (data) => {
			const old = data.split('\n');
			res = fn(old);
			return res.lines.join('\n');
		});
		const r = res as EditResult | null;
		if (r) pending.set(file.path, { select: r.select, edit: r.edit, part: r.part, isNew: r.isNew });
		return true;
	} catch (e) {
		pending.delete(file.path);
		if (e instanceof StaleError) new Notice(t().stale);
		else new Notice(e instanceof Error ? e.message : String(e));
		return false;
	}
}

export function confirmModal(app: App, message: string, okLabel?: string): Promise<boolean> {
	return new Promise((resolve) => {
		const m = new Modal(app);
		let answered = false;
		m.contentEl.createEl('p', { text: message });
		const row = m.contentEl.createDiv({ cls: 'modal-button-container' });
		const ok = row.createEl('button', { text: okLabel ?? t().delete, cls: 'mod-warning' });
		const cancel = row.createEl('button', { text: t().cancel });
		ok.addEventListener('click', () => {
			answered = true;
			resolve(true);
			m.close();
		});
		cancel.addEventListener('click', () => m.close());
		m.onClose = () => {
			if (!answered) resolve(false);
		};
		m.open();
		cancel.focus();
	});
}

export async function collectExternals(app: App, file: TFile, start: number): Promise<ExternalSource> {
	const tag = `#${getTagBase()}/concept-map`.toLowerCase();
	const maps: ExternalMap[] = [];
	for (const f of app.vault.getMarkdownFiles()) {
		const cache = app.metadataCache.getFileCache(f);
		if (!cache || !(getAllTags(cache) ?? []).some((x) => x.toLowerCase() === tag)) continue;
		const lines = (await app.vault.cachedRead(f)).split('\n');
		for (const tool of findTools(lines).tools) {
			if (tool.kind !== 'concept-map') continue;
			if (f.path === file.path && tool.start === start) continue;
			maps.push({ path: f.path, line: tool.start, graph: buildConceptGraph(tool) });
		}
	}
	return {
		path: file.path,
		maps,
		resolve: (target, from) => app.metadataCache.getFirstLinkpathDest(target, from)?.path ?? target.toLowerCase(),
	};
}

export function openAt(app: App, path: string, line: number) {
	const f = app.vault.getAbstractFileByPath(path);
	if (!(f instanceof TFile)) return;
	void app.workspace.getLeaf(false).openFile(f, { eState: { line } });
}
