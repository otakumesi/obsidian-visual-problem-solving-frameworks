// 箇条書きのテキストを読み、#tool/〇〇 の付いた項目の木を取り出す。
// DOM にも Obsidian にも依存しない（node --test で試せるように）。

/**
 * パーツの種類。family は描き方と図での操作の型：
 * tree は木（字下げがそのまま枝。fishbone・funnel・circles・cycle は同じ木を、魚の骨・漏斗・同心円・輪の形に描く）、graph は概念の網（「関係 → 概念」）、matrix は 2×2 の表（子4つが枠）
 */
export const KINDS = {
	'issue-tree': { family: 'tree', name: 'Issue tree' },
	'fishbone': { family: 'tree', name: 'Fishbone' },
	'funnel': { family: 'tree', name: 'Funnel' },
	'circles': { family: 'tree', name: 'Concentric circles' },
	'cycle': { family: 'tree', name: 'Cycle' },
	'concept-map': { family: 'graph', name: 'Concept map' },
	'matrix': { family: 'matrix', name: '2×2 matrix' },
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

// ── 設定で変えられるもの ─────────────────────────

/** パーツの印のタグの頭。既定は「tool」で、#tool/issue-tree のように書く */
let tagBase = 'tool';
let TOOL_TAG_RE = makeTagRe(false);
let TOOL_TAG_RE_G = makeTagRe(true);

function makeTagRe(global: boolean): RegExp {
	const base = tagBase.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
	return new RegExp(`(^|\\s)#${base}\\/([A-Za-z0-9_-]+)(?=\\s|$)`, global ? 'g' : '');
}

export const TAG_BASE_RE = /^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/;

export function setTagBase(base: string) {
	tagBase = TAG_BASE_RE.test(base) ? base : 'tool';
	TOOL_TAG_RE = makeTagRe(false);
	TOOL_TAG_RE_G = makeTagRe(true);
}

export function getTagBase(): string {
	return tagBase;
}

/** パーツの印のタグ（例: #tool/issue-tree） */
export function toolTag(kind: ToolKind): string {
	return `#${tagBase}/${kind}`;
}

/** 図に出さない項目の頭（例: コメントの印の「💬」）。その項目は、下の行ごと図に出さず、書き戻しでは残す */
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
	return `${edited.trim()} ${toolTag(kind)}`;
}

// ── concept map ───────────────────────────────
//
// 1行に1本の線を書く（辺リスト）。入れ子にしなくても書ける。
//   A -> B              向きのある線
//   A - (関係) -> B     関係の名前つき
//   A <- (関係) - B     後ろ向き（B から A へ）
//   A <- (関係) -> B    両向き       A <-> B
//   A - (関係) - B      向きなし     A -- B
//   A - (+) -> B        関係が + か - なら、因果ループ図の符号
//   A                   概念だけの行
// 入れ子は、矢印の元を省く書き方として使える：線の元を書かない行（「-> B」「(関係) -> B」）と、
// 概念だけの行は、親の概念から線を引く。根に文字があれば、根も概念になる。
// 矢印は → ← ↔ — でもよい。

export type EdgeDir = 'forward' | 'back' | 'both' | 'none';

/** 線を書いた1行を分けたもの。source が '' なら、親の概念が元 */
export interface EdgeLine {
	source: string;
	label: string;
	target: string;
	dir: EdgeDir;
}

const LEFT_ARROW = /^(?:<-|←)$/;
const RIGHT_ARROW = /^(?:->|→|-->)$/;
// 関係の名前つき：「A - (関係) -> B」。左の端は - か <- （元を省くときは、端ごと省いてよい）、右の端は -> か -
const LABELED_RE = /^(?:(.*?)\s*(<-|←|-|—)\s+)?\(([^()]*)\)\s*(->|→|-->|-|—)\s+(.*)$/;
// 名前なし：「A -> B」。-- と — は単語の中のハイフンと見分けるため、前後に空白があるときだけ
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

/** 1行を線として読む。線でなければ（概念の名前だけの行なら）null */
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

/** EdgeLine を1行に戻す。書くのは、英語のキーボードでも打ちやすい - と -> だけ */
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

/** 関係の文字が符号（+ か -）なら、その符号 */
export function signOf(label: string): '+' | '-' | null {
	const l = label.trim();
	if (l === '+' || l === '＋') return '+';
	if (l === '-' || l === '−' || l === '－' || l === '–') return '-';
	return null;
}

/** 同じ概念かを決める鍵。[[リンク|別名]] はリンク先で比べる */
export function conceptKey(text: string): string {
	const resolved = text.replace(/\[\[([^\]|]+)\|[^\]]+\]\]/g, '[[$1]]');
	return displayText(resolved).normalize('NFKC').toLowerCase();
}

/** 行の中の概念の鍵。空の概念には、行ごとに別の鍵を付ける */
export function keyIn(text: string, line: number, side: 'source' | 'target' | 'only'): string {
	return conceptKey(text) || `__empty_${side}_${line}`;
}

export interface ConceptNode {
	key: string;
	label: string;
	/** この概念の名前が書いてある行（行の順） */
	lines: number[];
	isRoot: boolean;
	/** 根が空のときの、根の直下に概念だけで書いた行（中心の1つ） */
	isTop?: boolean;
}

export interface ConceptEdge {
	/** 矢印の根元と先。後ろ向きの線は、ここでは入れ替えてある */
	from: string;
	to: string;
	label: string;
	/** この線を書いている行 */
	line: number;
	dir: 'forward' | 'both' | 'none';
	sign: '+' | '-' | null;
}

/** 書き方の崩れ。図は描けるところまで描き、崩れた行はここに挙げる */
export interface Problem {
	line: number;
	kind: 'badLabel' | 'noTarget' | 'noSource' | 'extraQuadrant';
}

export interface ConceptGraph {
	nodes: ConceptNode[];
	edges: ConceptEdge[];
	problems: Problem[];
}

/** 根に文字がなく（タグだけ）、子がある */
export function isContainerRoot(tool: Tool): boolean {
	return rootEditable(tool.root.content) === '' && tool.root.children.length > 0;
}

/** 関係を書こうとして崩れた行か（「A - (関係) B」のように、括弧と線があるのに読めない） */
function looksLikeBrokenLabel(content: string): boolean {
	return /\([^()]*\)/.test(content) && /(^|\s)(<-|←|-|—|->|→)(\s|$)|\)\s*(->|→|-)|(-|<-)\s*\(/.test(content);
}

export function buildConceptGraph(tool: Tool): ConceptGraph {
	const nodes = new Map<string, ConceptNode>();
	const edges: ConceptEdge[] = [];
	const problems: Problem[] = [];
	const ensure = (text: string, line: number, side: 'source' | 'target' | 'only'): string => {
		const key = keyIn(text, line, side);
		let node = nodes.get(key);
		if (!node) {
			node = { key, label: displayText(text), lines: [], isRoot: false };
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

	/** parentKey: 親の行が表す概念（省いた元に使う）。null なら、親に概念がない */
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

// ── 漏斗 ───────────────────────────────────

/** 段の文字の中の、最後の数（1,000 や 12.5 も読む）。なければ null */
export function stageNumber(text: string): number | null {
	const ms = displayText(text).match(/\d[\d,]*(?:\.\d+)?/g);
	if (!ms) return null;
	const n = Number(ms[ms.length - 1].replace(/,/g, ''));
	return Number.isFinite(n) ? n : null;
}

/** 前の段から残った割合（0〜1 とは限らない）。どちらかの段に数がなければ null */
export function stageRates(stages: string[]): (number | null)[] {
	const ns = stages.map(stageNumber);
	return ns.map((n, i) => (i === 0 || n == null || ns[i - 1] == null || ns[i - 1] === 0 ? null : n / ns[i - 1]!));
}

// ── 根拠と反論（Issue tree の Argument map の使い方） ─────────

export interface Stance {
	/** (+) は根拠、(-) は反論。印がなければ null */
	stance: '+' | '-' | null;
	/** 行の頭の印（後ろの空白も含む）。書き換えるときに、そのまま残す */
	prefix: string;
	text: string;
}

const STANCE_RE = /^\(\s*([+＋\-−－–])\s*\)\s*/;

export function splitStance(content: string): Stance {
	const m = STANCE_RE.exec(content);
	if (!m) return { stance: null, prefix: '', text: content };
	return { stance: signOf(m[1]), prefix: m[0], text: content.slice(m[0].length) };
}

/** 答えていない反論：(-) の項目で、その下に (-)（反論への反論）がないもの */
export function unansweredObjections(tool: Tool): OutlineNode[] {
	return flatten(tool.root).filter((n) => n !== tool.root
		&& splitStance(n.content).stance === '-'
		&& !n.children.some((c) => splitStance(c.content).stance === '-'));
}

// ── ループ ─────────────────────────────────

export interface Loop {
	/** ループをつくる線（ConceptGraph.edges の番号）。たどる順 */
	edges: number[];
	/** たどる順の概念。先頭に戻って閉じる */
	nodes: string[];
	/**
	 * 'R' は強め合うループ（- の線が偶数本）、'B' は釣り合うループ（奇数本）。
	 * 符号のない線が1本でもあれば null
	 */
	polarity: 'R' | 'B' | null;
}

/**
 * 向きのある線でたどって、元に戻るループを見つける。両向きの線はどちら向きにもたどり、向きなしの線はたどらない。
 * 同じループは1回だけ数える（たどり始めを、ループの中でいちばん先に出てくる概念にそろえる）。多すぎるときは max で打ち切る
 */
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
				// 両向きの線を、来た線でそのまま戻るのはループにしない
				if (used.length && used[used.length - 1] === edge) continue;
				if (to === start.key) {
					const es = [...used, edge];
					const signs = es.map((k) => g.edges[k].sign);
					const polarity = signs.some((x) => !x) ? null : signs.filter((x) => x === '-').length % 2 ? 'B' : 'R';
					// 両向きの線だけでできたループは、逆回りでも見つかるので、線の組で1回に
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

/** 行の中の、key の概念を text に書き換える（両端とも当たれば両方） */
export function renameInLine(content: string, line: number, key: string, text: string): string {
	const e = parseEdgeLine(content);
	if (!e) return keyIn(content, line, 'only') === key ? text : content;
	const next = { ...e };
	if (keyIn(e.source, line, 'source') === key) next.source = text;
	if (keyIn(e.target, line, 'target') === key) next.target = text;
	return formatEdgeLine(next);
}

/** 行の中の、key の概念の書かれ方 */
export function conceptTextIn(content: string, line: number, key: string): string {
	const e = parseEdgeLine(content);
	if (!e) return content.trim();
	if (keyIn(e.source, line, 'source') === key) return e.source;
	return e.target;
}
