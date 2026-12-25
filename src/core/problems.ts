import { buildConceptGraph, familyOf, type Problem, type Tool } from './outline.ts';
import { matrixModel } from './matrix.ts';
import { vennModel } from './venn.ts';
import { positioningModel } from './positioning.ts';
import { kpiModel } from './kpi.ts';
import { canvasModel } from './canvas.ts';

export function buildProblems(tool: Tool): Problem[] {
	const fam = familyOf(tool.kind);
	if (tool.kind === 'canvas') {
		const m = canvasModel(tool);
		return [
			...(m.layoutLine && !m.known ? [{ line: m.layoutLine.line, kind: 'unknownLayout' as const }] : []),
			...m.extra.map((n) => ({ line: n.line, kind: 'extraBlock' as const })),
			...m.overlap.map((n) => ({ line: n.line, kind: 'overlapBlock' as const })),
			...(m.unbalanced ? [{ line: tool.root.line, kind: 'unbalanced' as const }] : []),
		].sort((a, b) => a.line - b.line);
	}
	if (tool.kind === 'kpi-tree') return kpiModel(tool).mismatch.map((n) => ({ line: n.line, kind: 'kpiMismatch' as const }));
	if (fam === 'graph') return buildConceptGraph(tool).problems;
	if (fam === 'matrix') return matrixModel(tool).extra.map((n) => ({ line: n.line, kind: 'extraQuadrant' as const }));
	if (fam === 'venn') {
		const m = vennModel(tool);
		return [
			...m.extra.map((n) => ({ line: n.line, kind: 'extraSet' as const })),
			...m.bad.map((n) => ({ line: n.line, kind: 'badOverlap' as const })),
			...m.dup.map((n) => ({ line: n.line, kind: 'dupSet' as const })),
		].sort((a, b) => a.line - b.line);
	}
	if (fam === 'positioning') {
		const m = positioningModel(tool);
		return [
			...m.extra.map((n) => ({ line: n.line, kind: 'extraCorner' as const })),
			...m.outside.map((n) => ({ line: n.line, kind: 'outOfRange' as const })),
		].sort((a, b) => a.line - b.line);
	}
	return [];
}
