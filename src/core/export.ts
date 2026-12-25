import { KINDS, type OutlineNode, type Problem, type Tool, type ToolKind, displayText } from './outline.ts';
import { kpiModel, withComputed, type KpiItem } from './kpi.ts';
import { buildProblems } from './problems.ts';

const KIND_SECTION: Record<ToolKind, string> = {
	'issue-tree': 'Issue tree',
	'kpi-tree': 'KPI tree',
	'fishbone': 'Fishbone',
	'funnel': 'Funnel',
	'circles': 'Concentric circles',
	'cycle': 'Concentric circles',
	'stages': 'Stages',
	'pyramid': 'Pyramid',
	'concept-map': 'Concept map',
	'matrix': '2×2 matrix',
	'venn': 'Venn diagram',
	'positioning': 'Positioning map',
	'canvas': 'Canvas',
};

function section(skill: string, level: string, title: string): string {
	const lines = skill.split('\n');
	const start = lines.findIndex((l) => l.startsWith(`${level} ${title}`));
	if (start < 0) return '';
	const depth = level.length;
	let end = lines.length;
	for (let i = start + 1; i < lines.length; i++) {
		const m = /^(#+) /.exec(lines[i]);
		if (m && m[1].length <= depth) { end = i; break; }
	}
	return lines.slice(start, end).join('\n');
}

function withoutChecker(text: string): string {
	return text.split(/\n{2,}/).filter((p) => !/checker/i.test(p)).join('\n\n').trim();
}

export function skillGuide(skill: string, kind: ToolKind): string {
	const body = skill.replace(/^---\n[\s\S]*?\n---\n/, '');
	const intro = body.slice(body.indexOf('\n', body.indexOf('# ')) + 1, body.indexOf('\n## ')).trim();
	const parts = [intro, section(body, '##', 'Rules for every kind'), section(body, '###', KIND_SECTION[kind]), section(body, '##', 'Reading and critiquing')];
	return parts.filter(Boolean).map(withoutChecker).join('\n\n');
}

function dedent(lines: string[]): string[] {
	const ind = (l: string) => /^[ \t]*/.exec(l)![0];
	const base = ind(lines[0] ?? '');
	return lines.map((l) => (l.startsWith(base) ? l.slice(base.length) : l.trimStart()));
}

export function diagramBullets(tool: Tool, lines: string[]): string[] {
	const out = lines.slice(tool.start, tool.end);
	while (out.length && !out[out.length - 1].trim()) out.pop();
	if (tool.kind === 'kpi-tree') {
		for (const [n, k] of kpiModel(tool).items) out[n.line - tool.start] = withComputed(out[n.line - tool.start], k);
	}
	return dedent(out);
}

export interface ProblemText {
	(p: Problem): string;
}

export function exportForAI(tool: Tool, lines: string[], skill: string, problemText: ProblemText): string {
	const bullets = diagramBullets(tool, lines);
	const problems = buildProblems(tool);
	const out = [
		`Below is a ${KINDS[tool.kind].name} written as a Markdown bullet list for the Visual Problem-Solving Frameworks plugin for Obsidian, which draws it as a diagram. This is how the plugin reads it:`,
		'',
		'<how-to-read>',
		skillGuide(skill, tool.kind),
		'</how-to-read>',
		'',
		'<diagram>',
		...bullets,
		'</diagram>',
	];
	if (problems.length) {
		out.push('', 'The plugin reports these problems:', ...problems.map((p) => `- Line ${p.line - tool.start + 1} (${lines[p.line].trim()}): ${problemText(p)}`));
	}
	out.push('', 'When you suggest changes to the diagram, reply with the whole list in the same format, so it can be pasted back into the note.', '');
	return out.join('\n');
}

interface JsonItem {
	text: string;
	line: number;
	value?: number | null;
	computed?: number | null;
	needed?: number | null;
	operator?: string | null;
	children: JsonItem[];
}

export function exportJSON(tool: Tool, lines: string[], problemText: ProblemText): string {
	const kpi = tool.kind === 'kpi-tree' ? kpiModel(tool).items : null;
	const item = (n: OutlineNode): JsonItem => {
		const k: KpiItem | undefined = kpi?.get(n);
		const base: JsonItem = { text: k ? k.text : displayText(n.content), line: n.line - tool.start + 1, children: [] };
		if (k) Object.assign(base, { value: k.written, computed: k.computed, needed: k.needed, operator: k.op });
		base.children = n.children.map(item);
		return base;
	};
	const root = item(tool.root);
	return JSON.stringify({
		plugin: 'visual-problem-solving-frameworks',
		kind: tool.kind,
		title: root.text,
		items: root.children,
		bullets: diagramBullets(tool, lines).join('\n'),
		problems: buildProblems(tool).map((p) => ({ line: p.line - tool.start + 1, text: lines[p.line].trim(), problem: problemText(p) })),
	}, null, 2);
}
