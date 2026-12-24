import {
	EditorSuggest, type App, type Editor, type EditorPosition, type EditorSuggestContext, type EditorSuggestTriggerInfo,
} from 'obsidian';
import { getTagBase, parseLine, toolTag } from './core/outline.ts';
import { parts, templateLines, type Part } from './parts.ts';

let tagSuggestShown = true;
export function setTagSuggestShown(v: boolean) {
	tagSuggestShown = v;
}

export class ToolTagSuggest extends EditorSuggest<Part> {
	constructor(app: App) {
		super(app);
	}

	onTrigger(cursor: EditorPosition, editor: Editor): EditorSuggestTriggerInfo | null {
		if (!tagSuggestShown) return null;
		const line = editor.getLine(cursor.line);
		if (!parseLine(line).bullet) return null;
		const head = `#${getTagBase()}/`;
		const before = line.slice(0, cursor.ch);
		const at = before.lastIndexOf(head);
		if (at < 0 || (at > 0 && !/\s/.test(before[at - 1]))) return null;
		const query = before.slice(at + head.length);
		if (!/^[\w-]*$/.test(query)) return null;
		return {
			start: { line: cursor.line, ch: at },
			end: cursor,
			query,
		};
	}

	getSuggestions(ctx: EditorSuggestContext): Part[] {
		const q = ctx.query.toLowerCase();
		return parts().filter((p) => p.kind.startsWith(q) || p.id.startsWith(q) || p.name.toLowerCase().includes(q)
			|| !!p.keywords?.some((k) => k.startsWith(q)));
	}

	renderSuggestion(part: Part, el: HTMLElement) {
		el.createDiv({ text: part.name });
		el.createDiv({ text: part.desc, cls: 'op-suggest-desc' });
	}

	selectSuggestion(part: Part) {
		const ctx = this.context;
		if (!ctx) return;
		const ed = ctx.editor;
		ed.replaceRange(toolTag(part.kind), ctx.start, ctx.end);
		const n = ctx.start.line;
		const here = parseLine(ed.getLine(n));

		const next = n + 1 < ed.lineCount() ? parseLine(ed.getLine(n + 1)) : null;
		const hasChild = !!next && next.bullet && next.width > here.width;
		if (!hasChild) {
			const end = { line: n, ch: ed.getLine(n).length };
			ed.replaceRange(templateLines(part, here.indentStr).slice(1).map((l) => '\n' + l).join(''), end);
			ed.setCursor(end);
		}
	}
}
