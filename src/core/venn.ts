import { displayText, type OutlineNode, type Tool } from './outline.ts';

const SEP = String.raw`\s+(?:&&|＆＆|∩)\s+`;
const SEP_RE = new RegExp(SEP);
const SEP_SPLIT_RE = new RegExp(`(${SEP})`);
export const MAX_SETS = 3;

export const setKey = (content: string) => displayText(content).trim().replace(/\s+/g, ' ').toLowerCase();

export function overlapParts(content: string): string[] | null {
	const parts = content.trim().split(SEP_RE);
	return parts.length >= 2 ? parts.map((p) => p.trim()) : null;
}

export interface OverlapSplit { names: string[]; seps: string[] }

export function splitOverlap(content: string, keys?: Set<string>): OverlapSplit | null {
	const raw = content.trim().split(SEP_SPLIT_RE);
	if (raw.length < 3) return null;
	const parts = raw.filter((_, i) => i % 2 === 0), seps = raw.filter((_, i) => i % 2 === 1);
	if (!keys) return { names: parts.map((p) => p.trim()), seps };
	const join = (i: number, j: number) => parts.slice(i, j + 1).reduce((a, p, k) => (k ? a + seps[i + k - 1] + p : p), '');
	const names: string[] = [], out: string[] = [];
	for (let i = 0; i < parts.length;) {
		let j = parts.length - 1;
		while (j > i && !keys.has(setKey(join(i, j)))) j--;
		names.push(join(i, j).trim());
		if (j + 1 < parts.length) out.push(seps[j]);
		i = j + 1;
	}
	return names.length >= 2 ? { names, seps: out } : null;
}

export function overlapLabel(content: string, keys?: Set<string>): string {
	const s = splitOverlap(content, keys);
	if (!s) return content.trim();
	const one = s.names.map((n, i) => (i ? `${s.seps[i - 1].trim()} ${n}` : n)).join(' ');
	const width = [...one].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e7f ? 2 : 1), 0);
	return width <= 16 ? one : s.names.map((n, i) => (i ? `\n${s.seps[i - 1].trim()} ${n}` : n)).join('');
}

export function overlapText(names: string[]): string {
	return names.map((n) => n.trim()).join(' && ');
}

export function renameInOverlap(
	content: string, oldName: string, newName: string, nth: number | null = null, keys?: Set<string>,
): string {
	const s = splitOverlap(content, keys);
	if (!s) return content;
	const k = setKey(oldName);
	let seen = 0;
	const names = s.names.map((p) => (setKey(p) === k && (nth === null || seen++ === nth) ? newName.trim() : p));
	const lead = content.match(/^\s*/)![0], trail = content.match(/\s*$/)![0];
	return lead + names.reduce((a, p, i) => (i ? a + s.seps[i - 1] + p : p), '') + trail;
}

export interface VennRegion {
	sets: number[];

	nodes: OutlineNode[];
	items: OutlineNode[];
}

export interface VennModel {
	sets: OutlineNode[];

	regions: VennRegion[];
	extra: OutlineNode[];
	bad: OutlineNode[];
	dup: OutlineNode[];
	overlaps: OutlineNode[];
	keys: Set<string>;
}

export const regionId = (sets: number[]) => sets.join('+');

export function vennModel(tool: Tool): VennModel {
	const sets: OutlineNode[] = [];
	const extra: OutlineNode[] = [];
	const bad: OutlineNode[] = [];
	const overlaps: { node: OutlineNode; parts: string[] }[] = [];
	const kids = tool.root.children;
	const setsUnder = (known: Set<string>) => (c: OutlineNode) => {
		const k = new Set(known);
		k.delete(setKey(c.content));
		return !splitOverlap(c.content, k)?.names.some((p) => k.has(setKey(p)));
	};
	const keysOf = (f: (c: OutlineNode) => boolean) => new Set(kids.filter(f).map((c) => setKey(c.content)));
	const isSet = setsUnder(keysOf(setsUnder(keysOf((c) => !splitOverlap(c.content)))));
	const keys = keysOf(isSet);
	for (const c of kids) {
		if (!isSet(c)) overlaps.push({ node: c, parts: splitOverlap(c.content, keys)?.names ?? [c.content] });
		else if (sets.length < MAX_SETS) sets.push(c);
		else extra.push(c);
	}
	const index = new Map<string, number[]>();
	const dup: OutlineNode[] = [];
	sets.forEach((s, i) => {
		const k = setKey(s.content);
		if (!k) return;
		const list = index.get(k);
		if (list) {
			list.push(i);
			dup.push(s);
		} else index.set(k, [i]);
	});
	const n = sets.length;
	const regions: VennRegion[] = [];
	for (let mask = 1; mask < 1 << n; mask++) {
		const ids = [...Array(n).keys()].filter((i) => mask & (1 << i));
		regions.push({ sets: ids, nodes: ids.length === 1 ? [sets[ids[0]]] : [], items: [] });
	}
	regions.sort((a, b) => a.sets.length - b.sets.length || regionId(a.sets).localeCompare(regionId(b.sets)));
	const byId = new Map(regions.map((r) => [regionId(r.sets), r]));
	for (const o of overlaps) {
		const used = new Map<string, number>();
		const ids = [...new Set(o.parts.map((p) => {
			const k = setKey(p), list = index.get(k);
			if (!list) return -1;
			const u = used.get(k) ?? 0;
			used.set(k, u + 1);
			return list[Math.min(u, list.length - 1)];
		}))].sort((a, b) => a - b);
		const r = ids.length >= 2 && !ids.includes(-1) ? byId.get(regionId(ids)) : undefined;
		if (r) r.nodes.push(o.node);
		else bad.push(o.node);
	}
	for (const r of regions) r.items = r.nodes.flatMap((x) => x.children);
	return { sets, regions, extra, bad, dup, overlaps: overlaps.map((o) => o.node), keys };
}

export function topChild(tool: Tool, node: OutlineNode): OutlineNode | null {
	let n: OutlineNode | null = node;
	while (n && n.parent && n.parent !== tool.root) n = n.parent;
	return n && n !== tool.root ? n : null;
}

export function regionOfTop(m: VennModel, top: OutlineNode): VennRegion | null {
	return m.regions.find((r) => r.nodes.includes(top)) ?? null;
}

export interface Point { x: number; y: number }

export function vennCenters(n: number, r: number): Point[] {
	if (n <= 1) return [{ x: 0, y: 0 }];
	if (n === 2) return [{ x: -r / 2, y: 0 }, { x: r / 2, y: 0 }];
	const d = r * 0.9, h = (d * Math.sqrt(3)) / 6;
	return [{ x: -d / 2, y: -h }, { x: d / 2, y: -h }, { x: 0, y: 2 * h }];
}

export function regionAnchor(sets: number[], centers: Point[], r: number): Point {
	const n = centers.length;
	if (sets.length === n) return { x: 0, y: 0 };
	const sum = sets.reduce((a, i) => ({ x: a.x + centers[i].x, y: a.y + centers[i].y }), { x: 0, y: 0 });
	const len = Math.hypot(sum.x, sum.y) || 1;
	const dist = sets.length === 1 ? Math.hypot(centers[sets[0]].x, centers[sets[0]].y) + 0.48 * r : 0.79 * r;
	return { x: (sum.x / len) * dist, y: (sum.y / len) * dist };
}

export function setsAt(p: Point, centers: Point[], r: number): number[] {
	return centers.flatMap((c, i) => (Math.hypot(p.x - c.x, p.y - c.y) <= r ? [i] : []));
}

export function rectFits(
	rect: { x: number; y: number; w: number; h: number }, sets: number[], centers: Point[], r: number, margin: number,
): boolean {
	const pts = [
		{ x: rect.x, y: rect.y }, { x: rect.x + rect.w, y: rect.y },
		{ x: rect.x, y: rect.y + rect.h }, { x: rect.x + rect.w, y: rect.y + rect.h },
	];
	return pts.every((p) => centers.every((c, i) => {
		const d = Math.hypot(p.x - c.x, p.y - c.y);
		return sets.includes(i) ? d <= r - margin : d >= r + margin;
	}));
}
