import { findTools, toolTag, type ToolKind } from './core/outline.ts';
import { canvasModel } from './core/canvas.ts';
import { t } from './i18n.ts';

export interface Part {
	id: string;
	kind: ToolKind;
	name: string;
	desc: string;
	icon: string;
	root: string;
	keywords?: string[];

	children: string[];
}

let hiddenParts = new Set<string>();
export function setHiddenParts(ids: string[]) {
	hiddenParts = new Set(ids);
}
export function isPartShown(id: string): boolean {
	return !hiddenParts.has(id);
}

export function parts(): Part[] {
	return allParts().filter((p) => isPartShown(p.id));
}

function defaultParts(): Part[] {
	const s = t();
	return [
		{ id: 'issue-tree', kind: 'issue-tree', name: 'Issue tree', desc: s.issueTreeDesc, icon: 'git-fork',
			root: s.issueTreeRoot, children: s.issueTreeChildren, keywords: ['logic-tree'] },
		{ id: 'five-whys', kind: 'issue-tree', name: '5 Whys', desc: s.fiveWhysDesc, icon: 'git-commit-vertical',
			root: s.fiveWhysRoot, children: s.fiveWhysChildren },
		{ id: 'argument-map', kind: 'issue-tree', name: 'Argument map', desc: s.argumentDesc, icon: 'scale',
			root: s.argumentRoot, children: s.argumentChildren },
		{ id: 'kpi-tree', kind: 'kpi-tree', name: 'KPI tree', desc: s.kpiTreeDesc, icon: 'calculator',
			root: s.kpiTreeRoot, children: s.kpiTreeChildren, keywords: ['metric-tree', 'driver-tree', 'logic-tree'] },
		{ id: 'concept-map', kind: 'concept-map', name: 'Concept map', desc: s.conceptMapDesc, icon: 'share-2',
			root: '', children: s.conceptMapChildren },
		{ id: 'causal-loop', kind: 'concept-map', name: 'Causal loop', desc: s.causalLoopDesc, icon: 'repeat',
			root: '', children: s.causalLoopChildren },
		{ id: 'fishbone', kind: 'fishbone', name: 'Fishbone', desc: s.fishboneDesc, icon: 'fish',
			root: s.fishboneRoot, children: s.fishboneChildren },
		{ id: 'funnel', kind: 'funnel', name: 'Funnel', desc: s.funnelDesc, icon: 'filter',
			root: s.funnelRoot, children: s.funnelChildren },
		{ id: 'marketing-funnel', kind: 'funnel', name: s.marketingFunnelName, desc: s.marketingFunnelDesc, icon: 'filter',
			root: s.marketingFunnelRoot, children: s.marketingFunnelChildren, keywords: ['sales-funnel', 'aida', 'aidma'] },
		{ id: 'aarrr', kind: 'funnel', name: s.aarrrName, desc: s.aarrrDesc, icon: 'filter',
			root: s.aarrrRoot, children: s.aarrrChildren, keywords: ['pirate-metrics'] },
		{ id: 'pyramid', kind: 'pyramid', name: 'Pyramid', desc: s.pyramidDesc, icon: 'triangle',
			root: s.pyramidRoot, children: s.pyramidChildren, keywords: ['maslow', 'hierarchy'] },
		{ id: 'circles', kind: 'circles', name: 'Concentric circles', desc: s.circlesDesc, icon: 'target',
			root: s.circlesRoot, children: s.circlesChildren },
		{ id: 'golden-circle', kind: 'circles', name: s.goldenCircleName, desc: s.goldenCircleDesc, icon: 'target',
			root: s.goldenCircleRoot, children: s.goldenCircleChildren },
		{ id: 'cycle', kind: 'cycle', name: 'Cycle', desc: s.cycleDesc, icon: 'refresh-cw',
			root: s.cycleRoot, children: s.cycleChildren },
		{ id: 'ooda', kind: 'cycle', name: s.oodaName, desc: s.oodaDesc, icon: 'refresh-cw',
			root: s.oodaRoot, children: s.oodaChildren },
		{ id: 'stages', kind: 'stages', name: 'Stages', desc: s.stagesDesc, icon: 'chevrons-right',
			root: s.stagesRoot, children: s.stagesChildren, keywords: ['chevron', 'process', 'steps'] },
		{ id: 'matrix', kind: 'matrix', name: s.blankMatrixName, desc: s.matrixDesc, icon: 'layout-grid',
			root: s.matrixRoot, children: s.matrixChildren },
		{ id: 'eisenhower', kind: 'matrix', name: s.eisenhowerName, desc: s.eisenhowerDesc, icon: 'layout-grid',
			root: s.eisenhowerRoot, children: s.eisenhowerChildren },
		{ id: 'impact-effort', kind: 'matrix', name: s.impactEffortName, desc: s.impactEffortDesc, icon: 'layout-grid',
			root: s.impactEffortRoot, children: s.impactEffortChildren },
		{ id: 'swot', kind: 'matrix', name: s.swotName, desc: s.swotDesc, icon: 'layout-grid',
			root: s.swotRoot, children: s.swotChildren },
		{ id: 'ansoff', kind: 'matrix', name: s.ansoffName, desc: s.ansoffDesc, icon: 'layout-grid',
			root: s.ansoffRoot, children: s.ansoffChildren },
		{ id: 'venn', kind: 'venn', name: s.vennName, desc: s.vennDesc, icon: 'blend',
			root: s.vennRoot, children: s.vennChildren },
		{ id: 'venn-3', kind: 'venn', name: s.venn3Name, desc: s.venn3Desc, icon: 'blend',
			root: s.venn3Root, children: s.venn3Children },
		{ id: 'three-cs', kind: 'venn', name: s.threeCsName, desc: s.threeCsDesc, icon: 'blend',
			root: s.threeCsRoot, children: s.threeCsChildren },
		{ id: 'canvas', kind: 'canvas', name: s.canvasName, desc: s.canvasDesc, icon: 'layout-template',
			root: s.canvasRoot, children: s.canvasChildren, keywords: ['grid', 'board'] },
		{ id: 'business-model-canvas', kind: 'canvas', name: s.bmcName, desc: s.bmcDesc, icon: 'layout-dashboard',
			root: s.bmcRoot, children: s.bmcChildren, keywords: ['bmc', 'canvas'] },
		{ id: 'lean-canvas', kind: 'canvas', name: s.leanName, desc: s.leanDesc, icon: 'layout-dashboard',
			root: s.leanRoot, children: s.leanChildren, keywords: ['canvas'] },
		{ id: 'balance-sheet', kind: 'canvas', name: s.balanceSheetName, desc: s.balanceSheetDesc, icon: 'columns-2',
			root: s.balanceSheetRoot, children: s.balanceSheetChildren, keywords: ['accounting'] },
		{ id: 'kpt', kind: 'canvas', name: s.kptName, desc: s.kptDesc, icon: 'columns-2',
			root: s.kptRoot, children: s.kptChildren, keywords: ['retrospective'] },
		{ id: 'positioning', kind: 'positioning', name: s.positioningName, desc: s.positioningDesc, icon: 'chart-scatter',
			root: s.positioningRoot, children: s.positioningChildren, keywords: ['scatter', 'perceptual-map'] },
		{ id: 'stakeholder-map', kind: 'positioning', name: s.stakeholderName, desc: s.stakeholderDesc, icon: 'chart-scatter',
			root: s.stakeholderRoot, children: s.stakeholderChildren },
		{ id: 'risk-map', kind: 'positioning', name: s.riskName, desc: s.riskDesc, icon: 'chart-scatter',
			root: s.riskRoot, children: s.riskChildren },
		{ id: 'ppm', kind: 'positioning', name: s.ppmName, desc: s.ppmDesc, icon: 'chart-scatter',
			root: s.ppmRoot, children: s.ppmChildren, keywords: ['bcg', 'portfolio'] },
	];
}

export function allParts(): Part[] {
	const ps = defaultParts();
	if (!partOrder.length) return ps;
	const rank = new Map(partOrder.map((id, i) => [id, i]));
	const at = (p: Part, i: number) => rank.get(p.id) ?? partOrder.length + i;
	return ps.map((p, i) => ({ p, k: at(p, i) })).sort((a, b) => a.k - b.k).map((x) => x.p);
}

let partOrder: string[] = [];
export function setPartOrder(ids: string[]) {
	partOrder = ids;
}

export function defaultPartIds(): string[] {
	return defaultParts().map((p) => p.id);
}

export function templateLines(part: Part, ind: string): string[] {
	const root = part.root ? `${part.root} ${toolTag(part.kind)}` : toolTag(part.kind);

	const lines = [`${ind}- ${root}`, ...part.children.map((c) => {
		const m = /^(\t*)- (.*)$/.exec(c);
		return m ? `${ind}\t${m[1]}\t- ${m[2]}` : `${ind}\t- ${c}`;
	})];
	if (part.kind !== 'canvas') return lines;
	const tool = findTools(lines).tools[0];
	if (!tool || canvasModel(tool).layoutLine) return lines;
	return [lines[0], `${ind}\t- layout: ${canvasModel(tool).layout.cols} columns`, ...lines.slice(1)];
}

export const COMMAND_NAMES: Record<string, string> = {
	'issue-tree': 'Insert issue tree',
	'concept-map': 'Insert concept map',
	'fishbone': 'Insert fishbone diagram',
	'funnel': 'Insert funnel',
	'circles': 'Insert concentric circles',
	'cycle': 'Insert cycle diagram',
	'matrix': 'Insert blank 2×2 matrix',
	'five-whys': 'Insert 5 whys',
	'argument-map': 'Insert argument map',
	'causal-loop': 'Insert causal loop diagram',
	'eisenhower': 'Insert Eisenhower matrix',
	'impact-effort': 'Insert impact–effort matrix',
	'swot': 'Insert SWOT analysis',
	'venn': 'Insert Venn diagram',
	'venn-3': 'Insert Venn diagram with three sets',
	'three-cs': 'Insert 3C analysis',
	'ooda': 'Insert OODA loop',
	'aarrr': 'Insert AARRR funnel',
	'marketing-funnel': 'Insert marketing funnel',
	'pyramid': 'Insert pyramid',
	'kpi-tree': 'Insert KPI tree',
	'golden-circle': 'Insert golden circle',
	'stages': 'Insert stages',
	'ansoff': 'Insert Ansoff matrix',
	'canvas': 'Insert blank canvas',
	'business-model-canvas': 'Insert business model canvas',
	'lean-canvas': 'Insert lean canvas',
	'balance-sheet': 'Insert balance sheet',
	'kpt': 'Insert KPT retrospective',
	'positioning': 'Insert positioning map',
	'stakeholder-map': 'Insert stakeholder map',
	'risk-map': 'Insert risk map',
	'ppm': 'Insert growth–share matrix (PPM)',
};
