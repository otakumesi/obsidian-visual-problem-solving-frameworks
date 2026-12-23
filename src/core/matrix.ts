import type { OutlineNode, Tool } from './outline.ts';

const AXIS_RE = /^([xyXY])\s*[:：]\s*/;

export function axisOf(content: string): 'x' | 'y' | null {
	const m = AXIS_RE.exec(content.trim());
	return m ? (m[1].toLowerCase() as 'x' | 'y') : null;
}

export function axisText(content: string): string {
	return content.trim().replace(AXIS_RE, '');
}

export interface MatrixModel {
	axisX: OutlineNode | null;
	axisY: OutlineNode | null;

	quadrants: (OutlineNode | null)[];

	extra: OutlineNode[];
}

export function matrixModel(tool: Tool): MatrixModel {
	let axisX: OutlineNode | null = null;
	let axisY: OutlineNode | null = null;
	const quads: OutlineNode[] = [];
	for (const c of tool.root.children) {
		const a = axisOf(c.content);
		if (a === 'x' && !axisX) axisX = c;
		else if (a === 'y' && !axisY) axisY = c;
		else quads.push(c);
	}
	return {
		axisX, axisY,
		quadrants: [0, 1, 2, 3].map((i) => quads[i] ?? null),
		extra: quads.slice(4),
	};
}

export function quadrantOf(tool: Tool, node: OutlineNode): OutlineNode | null {
	let n: OutlineNode | null = node;
	while (n && n.parent && n.parent !== tool.root) n = n.parent;
	if (!n || n === tool.root || axisOf(n.content)) return null;
	return n;
}
