export interface BoxSize { w: number; h: number }
export interface BoxSpot { x: number; y: number }
export interface TreeGaps { pad: number; hgap: number; vgap: number }

export function layoutTree<T extends { children: T[] }>(root: T, size: (n: T) => BoxSize, gaps: TreeGaps): Map<T, BoxSpot> {
	const colW: number[] = [];
	const measureColumns = (n: T, depth: number) => {
		colW[depth] = Math.max(colW[depth] ?? 0, size(n).w);
		n.children.forEach((c) => measureColumns(c, depth + 1));
	};
	measureColumns(root, 0);
	const colX: number[] = [gaps.pad];
	for (let d = 1; d < colW.length; d++) colX[d] = colX[d - 1] + colW[d - 1] + gaps.hgap;

	const spots = new Map<T, BoxSpot>();
	const shiftDown = (n: T, dy: number) => {
		spots.get(n)!.y += dy;
		n.children.forEach((c) => shiftDown(c, dy));
	};
	let cursor = gaps.pad;
	const place = (n: T, depth: number): number => {
		const { h } = size(n);
		const top = cursor;
		let cy = top + h / 2;
		if (n.children.length) {
			const cys = n.children.map((c) => place(c, depth + 1));
			cy = (cys[0] + cys[cys.length - 1]) / 2;
			const overflow = top - (cy - h / 2);
			if (overflow > 0) {
				n.children.forEach((c) => shiftDown(c, overflow));
				cy += overflow;
				cursor += overflow;
			}
		}
		spots.set(n, { x: colX[depth], y: cy - h / 2 });
		cursor = Math.max(cursor, cy + h / 2 + gaps.vgap);
		return cy;
	};
	place(root, 0);
	return spots;
}
