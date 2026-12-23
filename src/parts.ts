// 差し込めるパーツの一覧。1つの種類（kind）に、ひな形の違う型（preset）がいくつかあってよい。
// 新しいパーツを足すときは、core/outline.ts の KINDS と、ここと、i18n.ts の言葉を足す。
import { toolTag, type ToolKind } from './core/outline.ts';
import { t } from './i18n.ts';

export interface Part {
	/** コマンドの id と、補完で使う */
	id: string;
	kind: ToolKind;
	name: string;
	desc: string;
	icon: string;
	root: string;
	/** 根の下の行。字下げはタブで書く（'\t' で1段深く） */
	children: string[];
}

/** メニューに出さないパーツの id（設定で選ぶ）。消しても、すでに書いた図はそのまま描く */
let hiddenParts = new Set<string>();
export function setHiddenParts(ids: string[]) {
	hiddenParts = new Set(ids);
}
export function isPartShown(id: string): boolean {
	return !hiddenParts.has(id);
}

/** メニュー・コマンド・補完に出すパーツ */
export function parts(): Part[] {
	return allParts().filter((p) => isPartShown(p.id));
}

/** 全部のパーツ（設定の画面と、コマンドの登録で使う） */
/** 既定の並び：種類（ベース）の直後に、その派生形（ひな形の入った型）を置く */
function defaultParts(): Part[] {
	const s = t();
	return [
		{ id: 'issue-tree', kind: 'issue-tree', name: 'Issue tree', desc: s.issueTreeDesc, icon: 'git-fork',
			root: s.issueTreeRoot, children: s.issueTreeChildren },
		{ id: 'five-whys', kind: 'issue-tree', name: '5 Whys', desc: s.fiveWhysDesc, icon: 'git-commit-vertical',
			root: s.fiveWhysRoot, children: s.fiveWhysChildren },
		{ id: 'argument-map', kind: 'issue-tree', name: 'Argument map', desc: s.argumentDesc, icon: 'scale',
			root: s.argumentRoot, children: s.argumentChildren },
		{ id: 'concept-map', kind: 'concept-map', name: 'Concept map', desc: s.conceptMapDesc, icon: 'share-2',
			root: '', children: s.conceptMapChildren },
		{ id: 'causal-loop', kind: 'concept-map', name: 'Causal loop', desc: s.causalLoopDesc, icon: 'repeat',
			root: '', children: s.causalLoopChildren },
		{ id: 'fishbone', kind: 'fishbone', name: 'Fishbone', desc: s.fishboneDesc, icon: 'fish',
			root: s.fishboneRoot, children: s.fishboneChildren },
		{ id: 'funnel', kind: 'funnel', name: 'Funnel', desc: s.funnelDesc, icon: 'filter',
			root: s.funnelRoot, children: s.funnelChildren },
		{ id: 'circles', kind: 'circles', name: 'Concentric circles', desc: s.circlesDesc, icon: 'target',
			root: s.circlesRoot, children: s.circlesChildren },
		{ id: 'cycle', kind: 'cycle', name: 'Cycle', desc: s.cycleDesc, icon: 'refresh-cw',
			root: s.cycleRoot, children: s.cycleChildren },
		{ id: 'matrix', kind: 'matrix', name: s.blankMatrixName, desc: s.matrixDesc, icon: 'layout-grid',
			root: s.matrixRoot, children: s.matrixChildren },
		{ id: 'eisenhower', kind: 'matrix', name: s.eisenhowerName, desc: s.eisenhowerDesc, icon: 'layout-grid',
			root: s.eisenhowerRoot, children: s.eisenhowerChildren },
		{ id: 'impact-effort', kind: 'matrix', name: s.impactEffortName, desc: s.impactEffortDesc, icon: 'layout-grid',
			root: s.impactEffortRoot, children: s.impactEffortChildren },
		{ id: 'swot', kind: 'matrix', name: s.swotName, desc: s.swotDesc, icon: 'layout-grid',
			root: s.swotRoot, children: s.swotChildren },
	];
}

/** 全部のパーツ。設定の並びがあればその順に、設定にないもの（新しく足したパーツ）は既定の順で後ろに */
export function allParts(): Part[] {
	const ps = defaultParts();
	if (!partOrder.length) return ps;
	const rank = new Map(partOrder.map((id, i) => [id, i]));
	const at = (p: Part, i: number) => rank.get(p.id) ?? partOrder.length + i;
	return ps.map((p, i) => ({ p, k: at(p, i) })).sort((a, b) => a.k - b.k).map((x) => x.p);
}

/** 設定で決めた並び（パーツの id）。空なら既定の並び */
let partOrder: string[] = [];
export function setPartOrder(ids: string[]) {
	partOrder = ids;
}

/** 既定の並びの id（設定の「並びを戻す」と、試験で使う） */
export function defaultPartIds(): string[] {
	return defaultParts().map((p) => p.id);
}

/** パーツのひな形の行。ind は根の字下げ */
export function templateLines(part: Part, ind: string): string[] {
	const root = part.root ? `${part.root} ${toolTag(part.kind)}` : toolTag(part.kind);
	// 子の字下げ：'\t- 関係 → 概念' のように書いた子は、もう1段深くする
	return [`${ind}- ${root}`, ...part.children.map((c) => {
		const m = /^(\t*)- (.*)$/.exec(c);
		return m ? `${ind}\t${m[1]}\t- ${m[2]}` : `${ind}\t- ${c}`;
	})];
}

/** コマンドの名前（英語。/ で呼びやすいように言語の設定によらない） */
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
};
