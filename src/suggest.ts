// 項目の中で「#tool/」と打つと、パーツの種類を補う。子がなければ、ひな形の子も足す。
import {
	EditorSuggest, type App, type Editor, type EditorPosition, type EditorSuggestContext, type EditorSuggestTriggerInfo,
} from 'obsidian';
import { parseLine } from './core/outline.ts';
import { parts, type Part } from './live.ts';

export class ToolTagSuggest extends EditorSuggest<Part> {
	constructor(app: App) {
		super(app);
	}

	onTrigger(cursor: EditorPosition, editor: Editor): EditorSuggestTriggerInfo | null {
		const line = editor.getLine(cursor.line);
		if (!parseLine(line).bullet) return null;
		const m = /(?:^|\s)#tool\/([\w-]*)$/.exec(line.slice(0, cursor.ch));
		if (!m) return null;
		return {
			start: { line: cursor.line, ch: cursor.ch - m[1].length - '#tool/'.length },
			end: cursor,
			query: m[1],
		};
	}

	getSuggestions(ctx: EditorSuggestContext): Part[] {
		const q = ctx.query.toLowerCase();
		return parts().filter((p) => p.kind.startsWith(q) || p.name.toLowerCase().includes(q));
	}

	renderSuggestion(part: Part, el: HTMLElement) {
		el.createDiv({ text: part.name });
		el.createDiv({ text: part.desc, cls: 'op-suggest-desc' });
	}

	selectSuggestion(part: Part) {
		const ctx = this.context;
		if (!ctx) return;
		const ed = ctx.editor;
		ed.replaceRange(`#tool/${part.kind}`, ctx.start, ctx.end);
		const n = ctx.start.line;
		const here = parseLine(ed.getLine(n));
		// 子がまだなければ、ひな形の子を足す
		const next = n + 1 < ed.lineCount() ? parseLine(ed.getLine(n + 1)) : null;
		const hasChild = !!next && next.bullet && next.width > here.width;
		if (!hasChild) {
			const end = { line: n, ch: ed.getLine(n).length };
			ed.replaceRange(part.children.map((c) => `\n${here.indentStr}\t- ${c}`).join(''), end);
			ed.setCursor(end);
		}
	}
}
