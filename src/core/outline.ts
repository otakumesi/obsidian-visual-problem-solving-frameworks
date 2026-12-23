// 箇条書きのテキストを読み、#tool/〇〇 の付いた項目の木を取り出す。
// DOM にも Obsidian にも依存しない（node --test で試せるように）。

export type ToolKind = 'issue-tree' | 'concept-map';
export const TOOL_KINDS: readonly ToolKind[] = ['issue-tree', 'concept-map'];
export const TAB_WIDTH = 4;

export interface ParsedLine {
	raw: string;
	indentStr: string;
	width: number;
	bullet: boolean;
	/** 字下げ + 記号 + 空白 + チェックボックス。書き戻すときにそのまま残す部分 */
	prefix: string;
	/** 本文。行末のブロックID（^abc123）は含まない */
	content: string;
	/** 行末のブロックID。前の空白を含む（例: " ^f44bf0"）。なければ '' */
	blockId: string;
	blank: boolean;
}

export interface OutlineNode {
	line: number;
	/** この項目の木が終わる行（含まない） */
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
const TOOL_TAG_RE = /(^|\s)#tool\/([A-Za-z0-9_-]+)(?=\s|$)/;
const TOOL_TAG_RE_G = /(^|\s)#tool\/[A-Za-z0-9_-]+(?=\s|$)/g;
/** コメント（💬 で始まる項目）。図には出さず、書き戻しでは残す */
const AI_COMMENT_RE = /^💬\s*/;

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

export function isAiComment(content: string): boolean {
	return AI_COMMENT_RE.test(content.trim());
}

/** i 行目の項目の木が終わる行（含まない）。末尾の空行は含めない */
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
		if (isAiComment(p.content)) {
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
		i = end - 1; // 道具の中の道具は、今は外側だけを見る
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

/** line を含むいちばん深い項目 */
export function nodeAtLine(root: OutlineNode, line: number): OutlineNode | null {
	if (line < root.line || line >= root.end) return null;
	for (const c of root.children) {
		const hit = nodeAtLine(c, line);
		if (hit) return hit;
	}
	return root;
}

/** 図に出す文字。#tool/〇〇 を外し、[[リンク]] を表示名にする */
export function displayText(content: string): string {
	return content
		.replace(TOOL_TAG_RE_G, ' ')
		.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
		.replace(/\[\[([^\]]+)\]\]/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();
}

/** 根の項目を書き換えるときに見せる文字（#tool/〇〇 だけ外す） */
export function rootEditable(content: string): string {
	return content.replace(TOOL_TAG_RE_G, ' ').replace(/\s+/g, ' ').trim();
}

export function rootContent(edited: string, kind: ToolKind): string {
	return `${edited.trim()} #tool/${kind}`;
}

// ── concept map ───────────────────────────────

export interface ArrowParts {
	label: string;
	concept: string;
	/** 書かれていた矢印（'→' か '->'）。矢印がなければ '' */
	arrow: string;
}

export function splitArrow(content: string): ArrowParts {
	const m = /^(.*?)\s*(→|->)\s*(.*)$/.exec(content);
	if (!m) return { label: '', concept: content.trim(), arrow: '' };
	return { label: m[1].trim(), concept: m[3].trim(), arrow: m[2] };
}

export function joinArrow(label: string, concept: string, arrow: string): string {
	const a = arrow || '→';
	if (label) return `${label} ${a} ${concept}`;
	return arrow ? `${a} ${concept}` : concept;
}

/** 同じ概念かを決める鍵。[[リンク|別名]] はリンク先で比べる */
export function conceptKey(text: string): string {
	const resolved = text.replace(/\[\[([^\]|]+)\|[^\]]+\]\]/g, '[[$1]]');
	return displayText(resolved).normalize('NFKC').toLowerCase();
}

export interface ConceptNode {
	key: string;
	label: string;
	/** この概念が出てくる行。先頭が、子を足すときに使う行 */
	lines: number[];
	isRoot: boolean;
}

export interface ConceptEdge {
	from: string;
	to: string;
	label: string;
	/** この矢印を書いている行（子の側の行） */
	line: number;
}

export interface ConceptGraph {
	nodes: ConceptNode[];
	edges: ConceptEdge[];
	keyByLine: Map<number, string>;
}

export function buildConceptGraph(tool: Tool): ConceptGraph {
	const nodes = new Map<string, ConceptNode>();
	const edges: ConceptEdge[] = [];
	const keyByLine = new Map<number, string>();

	const visit = (n: OutlineNode, parentKey: string | null) => {
		let key: string;
		let label: string;
		let edgeLabel = '';
		if (!parentKey) {
			label = displayText(rootEditable(n.content));
			key = conceptKey(rootEditable(n.content)) || `__root_${n.line}`;
		} else {
			const parts = splitArrow(n.content);
			edgeLabel = displayText(parts.label);
			label = displayText(parts.concept);
			key = conceptKey(parts.concept) || `__empty_${n.line}`;
		}
		let node = nodes.get(key);
		if (!node) {
			node = { key, label, lines: [], isRoot: !parentKey };
			nodes.set(key, node);
		}
		if (!parentKey) node.isRoot = true;
		node.lines.push(n.line);
		keyByLine.set(n.line, key);
		if (parentKey && parentKey !== key) {
			edges.push({ from: parentKey, to: key, label: edgeLabel, line: n.line });
		}
		n.children.forEach((c) => visit(c, key));
	};
	visit(tool.root, null);
	return { nodes: [...nodes.values()], edges, keyByLine };
}
