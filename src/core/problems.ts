import { buildConceptGraph, familyOf, type Problem, type Tool } from './outline.ts';
import { matrixModel } from './matrix.ts';

export function buildProblems(tool: Tool): Problem[] {
	const fam = familyOf(tool.kind);
	if (fam === 'graph') return buildConceptGraph(tool).problems;
	if (fam === 'matrix') return matrixModel(tool).extra.map((n) => ({ line: n.line, kind: 'extraQuadrant' as const }));
	return [];
}
