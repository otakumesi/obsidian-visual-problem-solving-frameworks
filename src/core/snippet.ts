import { parseLine, toolKindOf, type Tool, type ToolKind } from './outline.ts';

function commonIndent(lines: string[]): string {
	let common: string | null = null;
	for (const l of lines) {
		if (!l.trim()) continue;
		const ind = /^[ \t]*/.exec(l)![0];
		if (common === null) common = ind;
		else {
			let i = 0;
			while (i < common.length && i < ind.length && common[i] === ind[i]) i++;
			common = common.slice(0, i);
		}
	}
	return common ?? '';
}

function trimBlankEdges(lines: string[]): string[] {
	let a = 0;
	let b = lines.length;
	while (a < b && !lines[a].trim()) a++;
	while (b > a && !lines[b - 1].trim()) b--;
	return lines.slice(a, b);
}

export function dedent(lines: string[]): string[] {
	const body = trimBlankEdges(lines);
	const ind = commonIndent(body);
	return body.map((l) => (l.trim() ? l.slice(ind.length) : ''));
}

export function snippetBody(text: string): string[] {
	let lines = text.replace(/\r\n?/g, '\n').split('\n');
	if (lines[0]?.trim() === '---') {
		const close = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
		if (close > 0) lines = lines.slice(close + 1);
	}
	return dedent(lines);
}

export function indentSnippet(lines: string[], ind: string): string[] {
	return lines.map((l) => (l ? ind + l : l));
}

export function snippetKind(lines: string[]): ToolKind | null {
	const first = lines.find((l) => l.trim());
	if (!first) return null;
	const p = parseLine(first);
	return p.bullet ? toolKindOf(p.content) : null;
}

export function toolSnippet(tool: Tool, lines: string[]): string[] {
	return dedent(lines.slice(tool.start, tool.end));
}

export function snippetFileName(name: string): string {
	return name.replace(/#[^\s#]+/g, '').replace(/\[[^\]]*\]|［[^］]*］/g, '').replace(/[\\/:*?"<>|^[\]#]/g, ' ')
		.replace(/\s+/g, ' ').trim().replace(/^\.+/, '');
}
