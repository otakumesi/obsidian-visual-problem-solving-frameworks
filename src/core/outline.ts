export const KINDS = {
	'issue-tree': { family: 'tree', name: 'Issue tree' },
	'logic-tree': { family: 'tree', name: 'Logic tree' },
	'kpi-tree': { family: 'tree', name: 'KPI tree' },
	'fishbone': { family: 'tree', name: 'Fishbone' },
	'funnel': { family: 'tree', name: 'Funnel' },
	'circles': { family: 'tree', name: 'Concentric circles' },
	'cycle': { family: 'tree', name: 'Cycle' },
	'stages': { family: 'tree', name: 'Stages' },
	'pyramid': { family: 'tree', name: 'Pyramid' },
	'canvas': { family: 'tree', name: 'Canvas' },
	'concept-map': { family: 'graph', name: 'Concept map' },
	'matrix': { family: 'matrix', name: '2×2 matrix' },
	'venn': { family: 'venn', name: 'Venn diagram' },
	'positioning': { family: 'positioning', name: 'Positioning map' },
} as const;
export type ToolKind = keyof typeof KINDS;
export type Family = (typeof KINDS)[ToolKind]['family'];
export const TOOL_KINDS = Object.keys(KINDS) as ToolKind[];
export const familyOf = (kind: ToolKind): Family => KINDS[kind].family;
export const TAB_WIDTH = 4;

export interface ParsedLine {
	raw: string;
	indentStr: string;
	width: number;
	bullet: boolean;

	prefix: string;

	content: string;

	blockId: string;
	blank: boolean;
}

export interface OutlineNode {
	line: number;

	end: number;
	content: string;
	depth: number;
	parent: OutlineNode | null;
	children: OutlineNode[];
}

export interface Tool {
	kind: ToolKind;
	start: number;
	end: number;
	root: OutlineNode;
}

const BULLET_RE = /^([ \t]*)((?:[-*+]|\d+[.)])[ \t]+(?:\[.\][ \t]+)?)(.*)$/;
const BLOCK_ID_RE = /(\s+\^[A-Za-z0-9-]+)\s*$/;

let tagBase = 'diagram';
let TOOL_TAG_RE = makeTagRe(false);
let TOOL_TAG_RE_G = makeTagRe(true);

function makeTagRe(global: boolean): RegExp {
	const base = tagBase.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
	return new RegExp(`(^|\\s)#${base}\\/([A-Za-z0-9_-]+)(?=\\s|$)`, global ? 'g' : '');
}

export const TAG_BASE_RE = /^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/;

export function setTagBase(base: string) {
	tagBase = TAG_BASE_RE.test(base) ? base : 'diagram';
	TOOL_TAG_RE = makeTagRe(false);
	TOOL_TAG_RE_G = makeTagRe(true);
}

export function getTagBase(): string {
	return tagBase;
}

export function toolTag(kind: ToolKind): string {
	return `#${tagBase}/${kind}`;
}

let hiddenPrefixes: string[] = [];

export function setHiddenPrefixes(list: string[]) {
	hiddenPrefixes = list.map((x) => x.trim()).filter((x) => x.length > 0);
}

export function indentWidth(s: string): number {
	let w = 0;
	for (const c of s) w += c === '\t' ? TAB_WIDTH - (w % TAB_WIDTH) : 1;
	return w;
}

export function parseLine(raw: string): ParsedLine {
	const m = BULLET_RE.exec(raw);
	if (!m) {
		const ind = /^[ \t]*/.exec(raw)![0];
		return {
			raw, indentStr: ind, width: indentWidth(ind), bullet: false,
			prefix: ind, content: raw.slice(ind.length), blockId: '', blank: raw.trim() === '',
		};
	}
	let content = m[3];
	let blockId = '';
	const b = BLOCK_ID_RE.exec(content);
	if (b) {
		blockId = b[1];
		content = content.slice(0, b.index);
	}
	return {
		raw, indentStr: m[1], width: indentWidth(m[1]), bullet: true,
		prefix: m[1] + m[2], content, blockId, blank: false,
	};
}

export function isHidden(content: string): boolean {
	const c = content.trim();
	return hiddenPrefixes.some((p) => c.startsWith(p));
}

export function subtreeEnd(parsed: ParsedLine[], i: number): number {
	const w = parsed[i].width;
	let end = i + 1;
	for (let j = i + 1; j < parsed.length; j++) {
		const p = parsed[j];
		if (p.blank) continue;
		if (p.width <= w) break;
		end = j + 1;
	}
	return end;
}

export function toolKindOf(content: string): ToolKind | null {
	const m = TOOL_TAG_RE.exec(content);
	if (!m) return null;
	return (TOOL_KINDS as readonly string[]).includes(m[2]) ? (m[2] as ToolKind) : null;
}

function buildTree(parsed: ParsedLine[], start: number, end: number): OutlineNode {
	const root: OutlineNode = {
		line: start, end, content: parsed[start].content, depth: 0, parent: null, children: [],
	};
	const stack: { node: OutlineNode; width: number }[] = [{ node: root, width: parsed[start].width }];
	for (let j = start + 1; j < end; j++) {
		const p = parsed[j];
		if (!p.bullet) continue;
		if (isHidden(p.content)) {
			j = subtreeEnd(parsed, j) - 1;
			continue;
		}
		while (stack.length > 1 && stack[stack.length - 1].width >= p.width) stack.pop();
		const parent = stack[stack.length - 1].node;
		const node: OutlineNode = {
			line: j, end: subtreeEnd(parsed, j), content: p.content,
			depth: parent.depth + 1, parent, children: [],
		};
		parent.children.push(node);
		stack.push({ node, width: p.width });
	}
	return root;
}

export function findTools(lines: string[]): { parsed: ParsedLine[]; tools: Tool[] } {
	const parsed = lines.map(parseLine);
	const tools: Tool[] = [];
	for (let i = 0; i < parsed.length; i++) {
		const p = parsed[i];
		if (!p.bullet) continue;
		const kind = toolKindOf(p.content);
		if (!kind) continue;
		const end = subtreeEnd(parsed, i);
		tools.push({ kind, start: i, end, root: buildTree(parsed, i, end) });
		i = end - 1;
	}
	return { parsed, tools };
}

export function flatten(root: OutlineNode): OutlineNode[] {
	const out: OutlineNode[] = [];
	const walk = (n: OutlineNode) => {
		out.push(n);
		n.children.forEach(walk);
	};
	walk(root);
	return out;
}

export function nodeAtLine(root: OutlineNode, line: number): OutlineNode | null {
	if (line < root.line || line >= root.end) return null;
	for (const c of root.children) {
		const hit = nodeAtLine(c, line);
		if (hit) return hit;
	}
	return root;
}

export function displayText(content: string): string {
	return content
		.replace(TOOL_TAG_RE_G, ' ')
		.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
		.replace(/\[\[([^\]]+)\]\]/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();
}

export function rootEditable(content: string): string {
	return content.replace(TOOL_TAG_RE_G, ' ').replace(/\s+/g, ' ').trim();
}

export function rootContent(edited: string, kind: ToolKind): string {
	return `${edited.trim()} ${toolTag(kind)}`;
}

export type EdgeDir = 'forward' | 'back' | 'both' | 'none';

export interface EdgeLine {
	source: string;
	label: string;
	target: string;
	dir: EdgeDir;
}

const LEFT_ARROW = /^(?:<-|←)$/;
const RIGHT_ARROW = /^(?:->|→|-->)$/;

const LABELED_RE = /^(?:(.*?)\s*(<-|←|-|—)\s+)?[(（]([^()（）]*)[)）]\s*(->|→|-->|-|—)\s+(.*)$/;

const PLAIN_RE = /^(.*?)\s*(<->|↔|-->|->|→|<-|←)\s*(.*)$|^(.*?)\s+(--|—)\s+(.*)$|^(--|—)\s+(.*)$/;

function dirFromEnds(left: string, right: string): EdgeDir {
	const l = LEFT_ARROW.test(left), r = RIGHT_ARROW.test(right);
	if (l && r) return 'both';
	if (l) return 'back';
	if (r) return 'forward';
	return 'none';
}

function dirOfToken(token: string): EdgeDir {
	if (token === '<->' || token === '↔') return 'both';
	if (token === '<-' || token === '←') return 'back';
	if (token === '--' || token === '—') return 'none';
	return 'forward';
}

export function parseEdgeLine(content: string): EdgeLine | null {
	const c = content.trim();
	const m = LABELED_RE.exec(c);
	if (m) {
		return { source: (m[1] ?? '').trim(), label: m[3].trim(), target: m[5].trim(), dir: dirFromEnds(m[2] ?? '-', m[4]) };
	}
	const p = PLAIN_RE.exec(c);
	if (p) {
		const [source, token, target] = p[2] ? [p[1], p[2], p[3]] : p[5] ? [p[4], p[5], p[6]] : ['', p[7], p[8]];
		return { source: source.trim(), label: '', target: target.trim(), dir: dirOfToken(token) };
	}
	return null;
}

export function formatEdgeLine(e: EdgeLine): string {
	const left = e.dir === 'back' || e.dir === 'both' ? '<-' : '-';
	const right = e.dir === 'forward' || e.dir === 'both' ? '->' : '-';
	if (e.label) {
		if (!e.source && left === '-') return `(${e.label}) ${right} ${e.target}`.trimEnd();
		return `${e.source ? e.source + ' ' : ''}${left} (${e.label}) ${right} ${e.target}`.trimEnd();
	}
	const token = e.dir === 'both' ? '<->' : e.dir === 'back' ? '<-' : e.dir === 'none' ? '--' : '->';
	return `${e.source ? e.source + ' ' : ''}${token} ${e.target}`.trimEnd();
}

export function signOf(label: string): '+' | '-' | null {
	const l = label.trim();
	if (l === '+' || l === '＋') return '+';
	if (l === '-' || l === '−' || l === '－' || l === '–') return '-';
	return null;
}

export function conceptKey(text: string): string {
	const resolved = text.replace(/\[\[([^\]|]+)\|[^\]]+\]\]/g, '[[$1]]');
	return displayText(resolved).normalize('NFKC').toLowerCase();
}

export function keyIn(text: string, line: number, side: 'source' | 'target' | 'only'): string {
	return conceptKey(text) || `__empty_${side}_${line}`;
}

export interface ConceptNode {
	key: string;
	label: string;
	raw: string;
	lines: number[];
	isRoot: boolean;
	isTop?: boolean;
	external?: ExternalRef;
}

export interface ExternalRef {
	path: string;
	line: number;
}

export interface ConceptEdge {
	from: string;
	to: string;
	label: string;
	line: number;
	dir: 'forward' | 'both' | 'none';
	sign: '+' | '-' | null;
	external?: ExternalRef;
}

export interface Problem {
	line: number;
	kind: 'badLabel' | 'noTarget' | 'noSource' | 'extraQuadrant' | 'extraSet' | 'badOverlap' | 'dupSet' | 'extraCorner' | 'outOfRange' | 'kpiMismatch' | 'unknownLayout' | 'extraBlock' | 'unbalanced' | 'overlapBlock';
}

export interface ConceptGraph {
	nodes: ConceptNode[];
	edges: ConceptEdge[];
	problems: Problem[];
}

export function isContainerRoot(tool: Tool): boolean {
	return rootEditable(tool.root.content) === '' && tool.root.children.length > 0;
}

function looksLikeBrokenLabel(content: string): boolean {
	return /[(（][^()（）]*[)）]/.test(content) && /(^|\s)(<-|←|-|—|->|→)(\s|$)|[)）]\s*(->|→|-)|(-|<-)\s*[(（]/.test(content);
}

export function buildConceptGraph(tool: Tool): ConceptGraph {
	const nodes = new Map<string, ConceptNode>();
	const edges: ConceptEdge[] = [];
	const problems: Problem[] = [];
	const ensure = (text: string, line: number, side: 'source' | 'target' | 'only'): string => {
		const key = keyIn(text, line, side);
		let node = nodes.get(key);
		if (!node) {
			node = { key, label: displayText(text), raw: text.trim(), lines: [], isRoot: false };
			nodes.set(key, node);
		}
		if (!node.lines.includes(line)) node.lines.push(line);
		return key;
	};
	const addEdge = (a: string, b: string, label: string, line: number, dir: EdgeDir) => {
		if (a === b) return;
		const [from, to] = dir === 'back' ? [b, a] : [a, b];
		edges.push({ from, to, label: displayText(label), line, dir: dir === 'back' ? 'forward' : dir, sign: signOf(label) });
	};

	const visit = (n: OutlineNode, parentKey: string | null) => {
		let key: string | null;
		const e = parseEdgeLine(n.content);
		if (!e) {
			if (looksLikeBrokenLabel(n.content)) problems.push({ line: n.line, kind: 'badLabel' });
			key = ensure(n.content, n.line, 'only');
			if (parentKey) addEdge(parentKey, key, '', n.line, 'forward');
			else if (n.parent === tool.root) nodes.get(key)!.isTop = true;
		} else {
			if (!e.target) problems.push({ line: n.line, kind: 'noTarget' });
			let src: string | null;
			if (e.source) src = ensure(e.source, n.line, 'source');
			else {
				src = parentKey;
				if (!src) problems.push({ line: n.line, kind: 'noSource' });
			}
			key = ensure(e.target, n.line, 'target');
			if (src) addEdge(src, key, e.label, n.line, e.dir);
		}
		n.children.forEach((c) => visit(c, key));
	};
	const rootText = rootEditable(tool.root.content);
	let rootKey: string | null = null;
	if (rootText || tool.root.children.length === 0) {
		rootKey = ensure(rootText, tool.root.line, 'only');
		nodes.get(rootKey)!.isRoot = true;
	}
	tool.root.children.forEach((c) => visit(c, rootKey));
	return { nodes: [...nodes.values()], edges, problems };
}

const COUNT_RE_G = /[[［]\s*(\d[\d,]*(?:\.\d+)?)\s*[\]］]/g;

function toNumber(s: string): number | null {
	const n = Number(s.replace(/,/g, ''));
	return Number.isFinite(n) ? n : null;
}

export function stageNumber(text: string): number | null {
	const counts = [...displayText(text).matchAll(COUNT_RE_G)];
	return counts.length ? toNumber(counts[counts.length - 1][1]) : null;
}

export function stageText(content: string): string {
	return displayText(content).replace(COUNT_RE_G, '$1');
}

export function stageRates(stages: string[]): (number | null)[] {
	const ns = stages.map(stageNumber);
	return ns.map((n, i) => (i === 0 || n == null || ns[i - 1] == null || ns[i - 1] === 0 ? null : n / ns[i - 1]!));
}

export interface Stance {
	stance: '+' | '-' | null;

	prefix: string;
	text: string;
}

const STANCE_RE = /^[(（]\s*([+＋\-−－–])\s*[)）]\s*/;

export function splitStance(content: string): Stance {
	const m = STANCE_RE.exec(content);
	if (!m) return { stance: null, prefix: '', text: content };
	return { stance: signOf(m[1]), prefix: m[0], text: content.slice(m[0].length) };
}

export function unansweredObjections(tool: Tool): OutlineNode[] {
	const against = (n: OutlineNode | null): boolean => {
		let odd = false;
		for (let p = n; p && p !== tool.root; p = p.parent) if (splitStance(p.content).stance === '-') odd = !odd;
		return odd;
	};
	return flatten(tool.root).filter((n) => n !== tool.root
		&& splitStance(n.content).stance === '-'
		&& against(n)
		&& !n.children.some((c) => splitStance(c.content).stance === '-'));
}

export interface Loop {
	edges: number[];

	nodes: string[];

	polarity: 'R' | 'B' | null;
}

export function findLoops(g: ConceptGraph, max = 30): Loop[] {
	const order = new Map(g.nodes.map((n, i) => [n.key, i]));
	const out = new Map<string, { edge: number; to: string }[]>();
	const add = (from: string, to: string, edge: number) => {
		const xs = out.get(from) ?? [];
		xs.push({ edge, to });
		out.set(from, xs);
	};
	g.edges.forEach((e, i) => {
		if (e.dir === 'none') return;
		add(e.from, e.to, i);
		if (e.dir === 'both') add(e.to, e.from, i);
	});
	const loops: Loop[] = [];
	const seen = new Set<string>();
	for (const start of g.nodes) {
		const s = order.get(start.key)!;
		const path: string[] = [start.key];
		const used: number[] = [];
		const onPath = new Set([start.key]);
		const dfs = (at: string) => {
			for (const { edge, to } of out.get(at) ?? []) {
				if (loops.length >= max) return;

				if (used.length && used[used.length - 1] === edge) continue;
				if (to === start.key) {
					const es = [...used, edge];
					const signs = es.map((k) => g.edges[k].sign);
					const polarity = signs.some((x) => !x) ? null : signs.filter((x) => x === '-').length % 2 ? 'B' : 'R';

					const id = [...es].sort((x, y) => x - y).join(',');
					if (seen.has(id)) continue;
					seen.add(id);
					loops.push({ edges: es, nodes: [...path], polarity });
					continue;
				}
				if (onPath.has(to) || order.get(to)! < s) continue;
				onPath.add(to);
				path.push(to);
				used.push(edge);
				dfs(to);
				used.pop();
				path.pop();
				onPath.delete(to);
			}
		};
		dfs(start.key);
		if (loops.length >= max) break;
	}
	return loops;
}

export function renameInLine(content: string, line: number, key: string, text: string): string {
	const e = parseEdgeLine(content);
	if (!e) return keyIn(content, line, 'only') === key ? text : content;
	const next = { ...e };
	if (keyIn(e.source, line, 'source') === key) next.source = text;
	if (keyIn(e.target, line, 'target') === key) next.target = text;
	return formatEdgeLine(next);
}

export function conceptTextIn(content: string, line: number, key: string): string {
	const e = parseEdgeLine(content);
	if (!e) return content.trim();
	if (keyIn(e.source, line, 'source') === key) return e.source;
	return e.target;
}

const WHOLE_LINK_RE = /^\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]$/;

export function linkTarget(raw: string): string | null {
	const m = WHOLE_LINK_RE.exec(raw.trim());
	return m ? m[1].trim() : null;
}

export interface ExternalMap {
	path: string;
	line: number;
	graph: ConceptGraph;
}

export function mergeExternal(
	local: ConceptGraph, path: string, externals: ExternalMap[], resolve: (target: string, from: string) => string,
): ConceptGraph {
	const idOf = (n: ConceptNode, from: string) => {
		const target = linkTarget(n.raw);
		return target ? resolve(target, from) : null;
	};
	const localById = new Map<string, string>();
	for (const n of local.nodes) {
		const id = idOf(n, path);
		if (id && !localById.has(id)) localById.set(id, n.key);
	}
	if (!localById.size) return local;
	const nodes = [...local.nodes];
	const edges = [...local.edges];
	const added = new Map<string, ConceptNode>();
	for (const ext of externals) {
		const keyOf = new Map<string, string>();
		const shared = new Set<string>();
		for (const n of ext.graph.nodes) {
			const id = idOf(n, ext.path);
			if (id && localById.has(id)) {
				keyOf.set(n.key, localById.get(id)!);
				shared.add(n.key);
			} else {
				keyOf.set(n.key, id ? `link:${id}` : `ext:${ext.path}:${ext.line}:${n.key}`);
			}
		}
		const byKey = new Map(ext.graph.nodes.map((n) => [n.key, n]));
		for (const e of ext.graph.edges) {
			if (!shared.has(e.from) && !shared.has(e.to)) continue;
			for (const k of [e.from, e.to]) {
				if (shared.has(k)) continue;
				const key = keyOf.get(k)!;
				if (added.has(key)) continue;
				const n = byKey.get(k)!;
				const node: ConceptNode = {
					key, label: n.label, raw: n.raw, lines: [], isRoot: false,
					external: { path: ext.path, line: n.lines[0] ?? ext.line },
				};
				added.set(key, node);
				nodes.push(node);
			}
			edges.push({
				...e, from: keyOf.get(e.from)!, to: keyOf.get(e.to)!,
				external: { path: ext.path, line: e.line },
			});
		}
	}
	return { nodes, edges, problems: local.problems };
}
