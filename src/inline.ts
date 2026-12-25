import { TFile, type App, type MarkdownPostProcessorContext } from 'obsidian';
import { findTools, displayText, rootEditable, getTagBase, TOOL_KINDS, type Tool } from './core/outline.ts';
import { Diagram } from './diagram.ts';
import { applyEdit, collectExternals, confirmModal, openAt, pending } from './host.ts';
import { t } from './i18n.ts';

function isElement(n: Node): n is HTMLElement {
	return n.nodeType === Node.ELEMENT_NODE;
}

const mode = new Map<string, 'diagram' | 'bullets'>();

export async function processInline(app: App, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
	const base = getTagBase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const tagRe = new RegExp(`^#${base}/(${TOOL_KINDS.join('|')})$`);
	const tagged = Array.from(el.querySelectorAll('li')).filter((li) =>
		ownChildren(li).some((c) => c.matches('a.tag') && tagRe.test(c.getAttribute('href') ?? '')));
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
		const liText = displayText(ownText(li));
		const tool = candidates.find((t) => displayText(rootEditable(t.root.content)) === liText) ?? candidates[i];
		if (!tool) return;
		mount(app, file, li, tool, lines);
	});
}

function ownChildren(li: Element): Element[] {
	return Array.from(li.children).flatMap((c) => (c.tagName === 'P' ? Array.from(c.children) : [c]));
}

function ownText(li: Element): string {
	let s = '';
	li.childNodes.forEach((n) => {
		if (n.nodeType === Node.TEXT_NODE) s += n.textContent;
		else if (isElement(n) && n.tagName === 'P') s += ownText(n);
		else if (isElement(n) && !['UL', 'OL', 'DIV'].includes(n.tagName) && !n.matches('a.tag')) s += n.textContent;
	});
	return s;
}

function mount(app: App, file: TFile, li: HTMLLIElement, tool: Tool, lines: string[]) {
	const key = `${file.path}:${tool.kind}:${displayText(rootEditable(tool.root.content))}`;
	const list = li.querySelector<HTMLElement>(':scope > ul, :scope > ol');
	const wrap = li.createDiv({ cls: 'op-inline' });
	let toggle!: HTMLButtonElement;
	const diagram = new Diagram(wrap, {
		apply: (fn) => void applyEdit(app, file, fn),
		confirm: (msg) => confirmModal(app, msg),
		externals: (start) => collectExternals(app, file, start),
		openAt: (path, line) => openAt(app, path, line),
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
