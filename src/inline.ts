// 閲覧モードとホバーのプレビューで、#tool/〇〇 の付いた項目の下を図に置き換える。
// 「箇条書き」「図」のボタンで、その場で行き来できる。
import { TFile, type App, type MarkdownPostProcessorContext } from 'obsidian';
import { findTools, displayText, rootEditable, type Tool } from './core/outline.ts';
import { Diagram } from './diagram.ts';
import { applyEdit, confirmModal, pending } from './host.ts';
import { t } from './i18n.ts';

/** 図と箇条書きのどちらで見ているか。描き直しても保つ */
const mode = new Map<string, 'diagram' | 'bullets'>();

export async function processInline(app: App, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
	const tagged = Array.from(el.querySelectorAll('li')).filter((li) =>
		Array.from(li.children).some((c) =>
			c.matches('a.tag') && /^#tool\/(issue-tree|concept-map)$/.test(c.getAttribute('href') ?? '')));
	if (tagged.length === 0) return;

	const file = app.vault.getAbstractFileByPath(ctx.sourcePath);
	if (!(file instanceof TFile)) return;

	const info = ctx.getSectionInfo(el);
	const text = info ? info.text : await app.vault.cachedRead(file);
	const lines = text.split('\n');
	const { tools } = findTools(lines);

	let candidates: Tool[] = tools;
	if (info) candidates = tools.filter((t) => t.start >= info.lineStart && t.start <= info.lineEnd);

	tagged.forEach((li, i) => {
		// 根の文字で照らし合わせる。合わなければ並び順で
		const liText = displayText(ownText(li));
		const tool = candidates.find((t) => displayText(rootEditable(t.root.content)) === liText) ?? candidates[i];
		if (!tool) return;
		mount(app, file, li as HTMLLIElement, tool, lines);
	});
}

function ownText(li: Element): string {
	let s = '';
	li.childNodes.forEach((n) => {
		if (n.nodeType === Node.TEXT_NODE) s += n.textContent;
		else if (n instanceof HTMLElement && !['UL', 'OL', 'DIV'].includes(n.tagName) && !n.matches('a.tag')) s += n.textContent;
	});
	return s;
}

function mount(app: App, file: TFile, li: HTMLLIElement, tool: Tool, lines: string[]) {
	const key = `${file.path}:${tool.kind}:${displayText(rootEditable(tool.root.content))}`;
	const list = li.querySelector(':scope > ul, :scope > ol') as HTMLElement | null;
	const wrap = li.createDiv({ cls: 'op-inline' });
	let toggle!: HTMLButtonElement;
	const diagram = new Diagram(wrap, {
		apply: (fn) => void applyEdit(app, file, fn),
		confirm: (msg) => confirmModal(app, msg),
	}, (bar) => {
		toggle = bar.createEl('button', { cls: 'op-toggle' });
	});
	const show = (m: 'diagram' | 'bullets') => {
		mode.set(key, m);
		const d = m === 'diagram';
		list?.toggle(!d);
		diagram.el.toggleClass('is-collapsed', !d);
		toggle.setText(d ? t().showBullets : t().showDiagram);
	};
	toggle.addEventListener('click', (e) => {
		e.stopPropagation();
		show(mode.get(key) === 'bullets' ? 'diagram' : 'bullets');
	});
	const p = pending.get(file.path);
	if (p) pending.delete(file.path);
	diagram.render(tool, lines, p ?? {});
	show(mode.get(key) ?? 'diagram');
}
