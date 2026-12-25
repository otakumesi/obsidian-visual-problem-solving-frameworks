import { displayText, type OutlineNode, type Tool } from './outline.ts';
import { parseKpi } from './kpi.ts';

export interface Slot {
	col: number;
	row: number;
	colSpan: number;
	rowSpan: number;
}

export interface CanvasLayout {
	cols: number;
	rows: number;
	slots: Slot[];
	balance?: [number[], number[]];
}

const s = (col: number, row: number, colSpan: number, rowSpan: number): Slot => ({ col, row, colSpan, rowSpan });

const NINE_BLOCK: CanvasLayout = {
	cols: 10, rows: 3,
	slots: [s(0, 0, 2, 2), s(2, 0, 2, 1), s(2, 1, 2, 1), s(4, 0, 2, 2), s(6, 0, 2, 1), s(6, 1, 2, 1), s(8, 0, 2, 2), s(0, 2, 5, 1), s(5, 2, 5, 1)],
};

export const LAYOUTS: Record<string, CanvasLayout> = {
	'business-model': NINE_BLOCK,
	'lean': NINE_BLOCK,
	'balance-sheet': { cols: 2, rows: 2, slots: [s(0, 0, 1, 2), s(1, 0, 1, 1), s(1, 1, 1, 1)], balance: [[0], [1, 2]] },
	'kpt': { cols: 2, rows: 2, slots: [s(0, 0, 1, 1), s(0, 1, 1, 1), s(1, 0, 1, 2)] },
};

export function gridLayout(n: number, fixed?: number): CanvasLayout {
	const cols = fixed ?? (n <= 3 ? Math.max(n, 1) : n === 4 ? 2 : 3);
	const rows = Math.max(1, Math.ceil(n / cols));
	return { cols, rows, slots: Array.from({ length: n }, (_, i) => s(i % cols, Math.floor(i / cols), 1, 1)) };
}

const LAYOUT_RE = /^layout\s*[:：]\s*(.*)$/i;
const COLUMNS_RE = /^([1-9])\s*(?:columns?|cols?|列)$/;
const TOLERANCE = 0.005;

export function columnsOf(name: string): number | null {
	const m = COLUMNS_RE.exec(name);
	return m ? Number(m[1]) : null;
}

export function layoutName(content: string): string | null {
	const m = LAYOUT_RE.exec(displayText(content));
	return m ? m[1].trim().toLowerCase() : null;
}

export interface CanvasBlock {
	node: OutlineNode;
	slot: Slot;
	total: number | null;
}

export interface CanvasModel {
	layoutLine: OutlineNode | null;
	layoutName: string | null;
	known: boolean;
	layout: CanvasLayout;
	blocks: CanvasBlock[];
	extra: OutlineNode[];
	empty: Slot[];
	balance: { left: number; right: number } | null;
	unbalanced: boolean;
}

function blockTotal(node: OutlineNode): number | null {
	const vs = node.children.map((c) => parseKpi(c.content).written).filter((v): v is number => v != null);
	return vs.length ? vs.reduce((a, b) => a + b, 0) : null;
}

export function canvasModel(tool: Tool): CanvasModel {
	const kids = tool.root.children;
	const layoutLine = kids.find((k) => layoutName(k.content) != null) ?? null;
	const name = layoutLine ? layoutName(layoutLine.content) : null;
	const blocksIn = kids.filter((k) => k !== layoutLine);
	const columns = name ? columnsOf(name) : null;
	const known = name == null || name === '' || name in LAYOUTS || !!columns;
	const base = name && LAYOUTS[name] ? LAYOUTS[name] : gridLayout(blocksIn.length, columns ?? undefined);
	const blocks: CanvasBlock[] = blocksIn.slice(0, base.slots.length).map((node, i) => ({ node, slot: base.slots[i], total: blockTotal(node) }));
	const extra = blocksIn.slice(base.slots.length);
	const extraSlots = extra.map((_, i) => s(0, base.rows + i, base.cols, 1));
	extra.forEach((node, i) => blocks.push({ node, slot: extraSlots[i], total: blockTotal(node) }));
	const layout: CanvasLayout = { ...base, rows: base.rows + extra.length, slots: [...base.slots, ...extraSlots] };
	const empty = base.slots.slice(blocksIn.length);
	let balance: CanvasModel['balance'] = null;
	if (base.balance) {
		const sum = (idx: number[]) => idx.map((i) => blocks[i]?.total).reduce<number | null>((a, t) => (t == null ? a : (a ?? 0) + t), null);
		const left = sum(base.balance[0]), right = sum(base.balance[1]);
		if (left != null && right != null) balance = { left, right };
	}
	const unbalanced = !!balance && Math.abs(balance.left - balance.right) > TOLERANCE * Math.max(Math.abs(balance.left), Math.abs(balance.right));
	return { layoutLine, layoutName: name, known, layout, blocks, extra, empty, balance, unbalanced };
}

export function blockOf(tool: Tool, node: OutlineNode): OutlineNode | null {
	let n: OutlineNode | null = node;
	while (n && n.parent && n.parent !== tool.root) n = n.parent;
	return n && n.parent === tool.root ? n : null;
}
