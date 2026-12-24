import { bareCountStages, buildConceptGraph, familyOf, type Problem, type Tool } from './outline.ts';
import { matrixModel } from './matrix.ts';
import { vennModel } from './venn.ts';

export function buildProblems(tool: Tool): Problem[] {
	const fam = familyOf(tool.kind);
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
	if (tool.kind === 'funnel') return bareCountStages(tool).map((n) => ({ line: n.line, kind: 'bareCount' as const }));
	return [];
}
