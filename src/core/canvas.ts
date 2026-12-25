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
	text: string;
	slot: Slot;
	total: number | null;
}

export interface BlockSpec {
	row: number;
	rowEnd: number;
	start: number;
	end: number;
}

const RANGE = '(\\d{1,2})(?:\\s*[-–〜~]\\s*(\\d{1,2}))?';
const SPEC_RE = new RegExp(`\\s*[[［]\\s*${RANGE}\\s*[,，、]\\s*${RANGE}\\s*[\\]］]\\s*$`);

export function parseBlock(content: string): { text: string; spec: BlockSpec | null } {
	const text = displayText(content);
	const m = SPEC_RE.exec(text);
	if (!m) return { text, spec: null };
	const r1 = Number(m[1]), r2 = m[2] ? Number(m[2]) : r1, c1 = Number(m[3]), c2 = m[4] ? Number(m[4]) : c1;
	if (Math.min(r1, r2, c1, c2) < 1) return { text, spec: null };
	return {
		text: text.slice(0, m.index).trim(),
		spec: { row: Math.min(r1, r2), rowEnd: Math.max(r1, r2), start: Math.min(c1, c2), end: Math.max(c1, c2) },
	};
}

export function withSlot(content: string, slot: Slot): string {
	const m = SPEC_RE.exec(content);
	const base = (m ? content.slice(0, m.index) : content).trimEnd();
	return formatBlock(base, slot);
}

const range = (a: number, b: number) => (a === b ? `${a}` : `${a}-${b}`);

export function formatBlock(text: string, slot: Slot): string {
	return `${text} [${range(slot.row + 1, slot.row + slot.rowSpan)}, ${range(slot.col + 1, slot.col + slot.colSpan)}]`;
}

export interface CanvasModel {
	layoutLine: OutlineNode | null;
	layoutName: string | null;
	known: boolean;
	layout: CanvasLayout;
	free: boolean;
	blocks: CanvasBlock[];
	overlap: OutlineNode[];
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
	const preset = name ? LAYOUTS[name] : undefined;
	const parsed = blocksIn.map((node) => ({ node, ...parseBlock(node.content) }));
	let blocks: CanvasBlock[], extra: OutlineNode[] = [], empty: Slot[] = [], layout: CanvasLayout;
	const overlap: OutlineNode[] = [];
	if (preset) {
		blocks = parsed.slice(0, preset.slots.length).map((p, i) => ({ node: p.node, text: p.text, slot: preset.slots[i], total: blockTotal(p.node) }));
		extra = blocksIn.slice(preset.slots.length);
		const extraSlots = extra.map((_, i) => s(0, preset.rows + i, preset.cols, 1));
		parsed.slice(preset.slots.length).forEach((p, i) => blocks.push({ node: p.node, text: p.text, slot: extraSlots[i], total: blockTotal(p.node) }));
		layout = { ...preset, rows: preset.rows + extra.length, slots: [...preset.slots, ...extraSlots] };
		empty = preset.slots.slice(blocksIn.length);
	} else {
		const auto = gridLayout(blocksIn.length).cols;
		const cols = columns ?? Math.max(auto, ...parsed.map((p) => p.spec?.end ?? 0));
		const taken = new Set<string>();
		const free = (row: number, col: number) => !taken.has(`${row}:${col}`);
		let r = 0, c = 0;
		blocks = parsed.map((p) => {
			let slot: Slot;
			if (p.spec) {
				const start = Math.min(p.spec.start, cols) - 1;
				const end = Math.max(start, Math.min(p.spec.end, cols) - 1);
				slot = s(start, p.spec.row - 1, end - start + 1, p.spec.rowEnd - p.spec.row + 1);
			} else {
				while (!free(r, c)) {
					c++;
					if (c >= cols) {
						r++;
						c = 0;
					}
				}
				slot = s(c, r, 1, 1);
			}
			let clash = false;
			for (let y = slot.row; y < slot.row + slot.rowSpan; y++) {
				for (let x = slot.col; x < slot.col + slot.colSpan; x++) {
					if (!free(y, x)) clash = true;
					taken.add(`${y}:${x}`);
				}
			}
			if (clash) overlap.push(p.node);
			r = slot.row;
			c = slot.col + slot.colSpan;
			if (c >= cols) {
				r++;
				c = 0;
			}
			return { node: p.node, text: p.text, slot, total: blockTotal(p.node) };
		});
		const rows = Math.max(1, ...blocks.map((b) => b.slot.row + b.slot.rowSpan));
		layout = { cols, rows, slots: blocks.map((b) => b.slot) };
	}
	let balance: CanvasModel['balance'] = null;
	if (preset?.balance) {
		const sum = (idx: number[]) => idx.map((i) => blocks[i]?.total).reduce<number | null>((a, t) => (t == null ? a : (a ?? 0) + t), null);
		const left = sum(preset.balance[0]), right = sum(preset.balance[1]);
		if (left != null && right != null) balance = { left, right };
	}
	const unbalanced = !!balance && Math.abs(balance.left - balance.right) > TOLERANCE * Math.max(Math.abs(balance.left), Math.abs(balance.right));
	return { layoutLine, layoutName: name, known, layout, free: !preset, blocks, overlap, extra, empty, balance, unbalanced };
}

export function blockOf(tool: Tool, node: OutlineNode): OutlineNode | null {
	let n: OutlineNode | null = node;
	while (n && n.parent && n.parent !== tool.root) n = n.parent;
	return n && n.parent === tool.root ? n : null;
}
