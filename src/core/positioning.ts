import type { OutlineNode, Tool } from './outline.ts';
import { axisOf, axisText } from './matrix.ts';

const NUM = String.raw`[-−－]?[0-9０-９]+(?:[.．][0-9０-９]+)?`;
const SEP = String.raw`\s*[,，、]\s*`;
const POSITION_RE = new RegExp(String.raw`\s*[[［]\s*(${NUM})${SEP}(${NUM})(?:${SEP}(${NUM}))?\s*[\]］]\s*$`);
const RANGE_RE = new RegExp(String.raw`\s*[[［]\s*(${NUM})${SEP}(${NUM})\s*[\]］]\s*$`);

const toNumber = (s: string) => Number(s
	.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
	.replace(/[−－]/g, '-'));

export interface Position {
	text: string;
	x: number;
	y: number;
	size: number | null;
}

export function parsePosition(content: string): Position | null {
	const m = POSITION_RE.exec(content);
	if (!m) return null;
	return {
		text: content.slice(0, m.index).trim(),
		x: toNumber(m[1]), y: toNumber(m[2]), size: m[3] != null ? toNumber(m[3]) : null,
	};
}

export function formatPosition(p: Position): string {
	const nums = [p.x, p.y, ...(p.size != null ? [p.size] : [])].join(', ');
	return p.text ? `${p.text} [${nums}]` : `[${nums}]`;
}

export interface Range {
	from: number;
	to: number;
}

export function axisRange(content: string): Range | null {
	const m = RANGE_RE.exec(axisText(content));
	if (!m) return null;
	const from = toNumber(m[1]), to = toNumber(m[2]);
	return from === to ? null : { from, to };
}

export function axisLabel(content: string): string {
	const text = axisText(content);
	const m = RANGE_RE.exec(text);
	return m ? text.slice(0, m.index).trim() : text;
}

function niceCeil(v: number): number {
	const p = 10 ** Math.floor(Math.log10(v));
	return [1, 2, 5, 10].map((k) => k * p).find((x) => x >= v - 1e-9)!;
}

export function autoRange(values: number[]): Range {
	const lo = Math.min(0, ...values), hi = Math.max(0, ...values);
	if (lo === 0 && hi === 0) return { from: 0, to: 10 };
	return { from: lo < 0 ? -niceCeil(-lo) : 0, to: hi > 0 ? niceCeil(hi) : 0 };
}

export function fraction(v: number, r: Range): number {
	return Math.max(0, Math.min(1, (v - r.from) / (r.to - r.from)));
}

export function valueAt(f: number, r: Range): number {
	const step = niceCeil(Math.abs(r.to - r.from) / 10);
	const digits = Math.max(0, -Math.floor(Math.log10(step)));
	const v = Math.round((r.from + Math.max(0, Math.min(1, f)) * (r.to - r.from)) / step) * step;
	return Number(v.toFixed(digits)) || 0;
}

export interface Point {
	node: OutlineNode;
	pos: Position;
}

export interface PositioningModel {
	axisX: OutlineNode | null;
	axisY: OutlineNode | null;
	rangeX: Range;
	rangeY: Range;
	points: Point[];

	corners: (OutlineNode | null)[];

	extra: OutlineNode[];

	outside: OutlineNode[];
}

const inside = (v: number, r: Range) => v >= Math.min(r.from, r.to) && v <= Math.max(r.from, r.to);

export function positioningModel(tool: Tool): PositioningModel {
	let axisX: OutlineNode | null = null;
	let axisY: OutlineNode | null = null;
	const points: Point[] = [];
	const named: OutlineNode[] = [];
	for (const c of tool.root.children) {
		const a = axisOf(c.content);
		if (a === 'x' && !axisX) axisX = c;
		else if (a === 'y' && !axisY) axisY = c;
		else {
			const pos = parsePosition(c.content);
			if (pos) points.push({ node: c, pos });
			else named.push(c);
		}
	}
	const rangeX = (axisX && axisRange(axisX.content)) || autoRange(points.map((p) => p.pos.x));
	const rangeY = (axisY && axisRange(axisY.content)) || autoRange(points.map((p) => p.pos.y));
	return {
		axisX, axisY, rangeX, rangeY, points,
		corners: [0, 1, 2, 3].map((i) => named[i] ?? null),
		extra: named.slice(4),
		outside: points.filter((p) => !inside(p.pos.x, rangeX) || !inside(p.pos.y, rangeY)).map((p) => p.node),
	};
}

export function pointOf(tool: Tool, node: OutlineNode): Position | null {
	return node.parent === tool.root && !axisOf(node.content) ? parsePosition(node.content) : null;
}
