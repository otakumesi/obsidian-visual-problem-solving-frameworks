// 2×2 の表（#tool/matrix）を、箇条書きの木から読む。
// 根の子のうち「x: …」「y: …」で始まるものは軸の名前、残りの先頭4つが 左上・右上・左下・右下 の枠、
// 枠の子がその枠に入る項目。5つ目からの子は図に出さない（箇条書きには残る）。
import type { OutlineNode, Tool } from './outline.ts';

const AXIS_RE = /^([xyXY])\s*[:：]\s*/;

export function axisOf(content: string): 'x' | 'y' | null {
	const m = AXIS_RE.exec(content.trim());
	return m ? (m[1].toLowerCase() as 'x' | 'y') : null;
}

/** 軸の名前から「x:」「y:」を外したもの */
export function axisText(content: string): string {
	return content.trim().replace(AXIS_RE, '');
}

export interface MatrixModel {
	axisX: OutlineNode | null;
	axisY: OutlineNode | null;
	/** 左上・右上・左下・右下。足りなければ null */
	quadrants: (OutlineNode | null)[];
	/** 5つ目からの枠。図には出さない */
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

/** 項目が入っている枠（根の子）。根や軸なら null */
export function quadrantOf(tool: Tool, node: OutlineNode): OutlineNode | null {
	let n: OutlineNode | null = node;
	while (n && n.parent && n.parent !== tool.root) n = n.parent;
	if (!n || n === tool.root || axisOf(n.content)) return null;
	return n;
}
