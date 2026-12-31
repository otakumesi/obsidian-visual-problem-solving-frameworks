import type { BoxSize, BoxSpot } from './tree.ts';

export interface FishPath { points: [number, number][]; cls?: string }
export interface FishboneLayout<T> { spots: Map<T, BoxSpot>; paths: FishPath[] }

const PAD = 16, SLOPE = 0.45, ITEM_GAP = 4, BOX_GAP = 8, SPINE_GAP = 12, COL_GAP = 28, INDENT = 16, TICK = 8, SIDE_GAP = 16;

interface Placed<T> { node: T; parent: T | null; x: number; y: number; w: number; h: number }

export function layoutFishbone<T extends { children: T[] }>(root: T, size: (n: T) => BoxSize): FishboneLayout<T> {
	const spots = new Map<T, BoxSpot>();
	const paths: FishPath[] = [];
	const bones = root.children;
	const head = size(root);

	const causesOf = (bone: T) => {
		const out: { node: T; parent: T; depth: number }[] = [];
		const walk = (p: T, depth: number) => p.children.forEach((c) => {
			out.push({ node: c, parent: p, depth });
			walk(c, depth + 1);
		});
		walk(bone, 2);
		return out;
	};
	const heightOf = (bone: T) =>
		size(bone).h + BOX_GAP + causesOf(bone).reduce((a, c) => a + size(c.node).h + ITEM_GAP, 0) + SPINE_GAP;
	const topH = Math.max(head.h / 2, ...bones.filter((_, i) => i % 2 === 0).map(heightOf));
	const spineY = PAD + topH;
	const xAt = (y: number) => -Math.abs(spineY - y) * SLOPE;

	const layBone = (bone: T, top: boolean) => {
		const box = size(bone);
		const H = heightOf(bone);
		const boxCy = top ? spineY - H + box.h / 2 : spineY + H - box.h / 2;
		const rel: Placed<T>[] = [{ node: bone, parent: null, x: xAt(boxCy) - box.w / 2, y: boxCy - box.h / 2, w: box.w, h: box.h }];
		let y = top ? spineY - H + box.h + BOX_GAP : spineY + SPINE_GAP;
		const rightOf = new Map<T, number>();
		for (const c of causesOf(bone)) {
			const s = size(c.node);
			let right = xAt(top ? y : y + s.h) - TICK;
			if (c.depth > 2) right = Math.min(right, rightOf.get(c.parent)! - INDENT);
			rightOf.set(c.node, right);
			rel.push({ node: c.node, parent: c.depth > 2 ? c.parent : null, x: right - s.w, y, w: s.w, h: s.h });
			y += s.h + ITEM_GAP;
		}
		return {
			minX: Math.min(...rel.map((r) => r.x)),
			maxRight: Math.max(...rel.map((r) => r.x + r.w)),
			place: (sx: number) => {
				for (const r of rel) spots.set(r.node, { x: sx + r.x, y: r.y });
				const b = rel[0];
				paths.push({ points: [[sx + xAt(boxCy), top ? b.y + b.h : b.y], [sx, spineY]], cls: 'op-fish-line' });
				for (const r of rel.slice(1)) {
					const cy = r.y + r.h / 2;
					const right = sx + r.x + r.w;
					if (!r.parent) {
						paths.push({ points: [[right, cy], [sx + xAt(cy), cy]] });
					} else {
						const p = spots.get(r.parent)!, ps = size(r.parent);
						const px = p.x + ps.w - INDENT / 2;
						paths.push({ points: [[px, p.y + ps.h], [px, cy], [right, cy]] });
					}
				}
			},
		};
	};

	const sideRight = [-Infinity, -Infinity];
	let lastSx: number | null = null;
	for (let i = 0; i < bones.length; i += 2) {
		const pair = [{ lay: layBone(bones[i], true), side: 0 }];
		if (bones[i + 1]) pair.push({ lay: layBone(bones[i + 1], false), side: 1 });
		const leftEdge: number = lastSx === null ? PAD : lastSx + COL_GAP;
		let sx: number = leftEdge - Math.min(...pair.map((p) => p.lay.minX));
		for (const p of pair) sx = Math.max(sx, sideRight[p.side] + SIDE_GAP - p.lay.minX);
		for (const p of pair) {
			p.lay.place(sx);
			sideRight[p.side] = sx + p.lay.maxRight;
		}
		lastSx = sx;
	}

	const headY = spineY - head.h / 2;
	let headX = (lastSx ?? PAD) + COL_GAP;
	for (const [n, s] of spots) {
		const z = size(n);
		if (s.y < headY + head.h && s.y + z.h > headY) headX = Math.max(headX, s.x + z.w + SIDE_GAP);
	}
	spots.set(root, { x: headX, y: headY });
	paths.push({ points: [[PAD, spineY], [headX, spineY]], cls: 'op-fish-spine' });
	return { spots, paths };
}
