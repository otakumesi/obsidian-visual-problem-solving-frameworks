import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	findTools, flatten, displayText, buildConceptGraph, findLoops, mergeExternal, linkTarget, stageNumber, stageRates, stageText, splitStance, unansweredObjections, parseEdgeLine, formatEdgeLine, renameInLine, nodeAtLine,
	rootEditable, rootContent, parseLine, setHiddenPrefixes, setTagBase, familyOf,
} from '../src/core/outline.ts';
import { matrixModel, axisText, quadrantOf } from '../src/core/matrix.ts';
import { vennModel, overlapParts, overlapText, overlapLabel, renameInOverlap, topChild, regionOfTop, vennCenters, regionAnchor, setsAt } from '../src/core/venn.ts';
import {
	addChild, addSibling, removeNode, removeNodes, moveNode, setContent, computeChange, toTextChange,
	StaleError, removeLine,
} from '../src/core/edits.ts';
import { buildProblems } from '../src/core/problems.ts';
import { kpiModel, parseKpi, formatKpi, kpiValueText, withComputed } from '../src/core/kpi.ts';
import { canvasModel, blockOf, parseBlock, formatBlock, withSlot } from '../src/core/canvas.ts';
import { exportForAI, exportJSON, skillGuide } from '../src/core/export.ts';
import { readFileSync } from 'node:fs';
import { fitScale } from '../src/core/zoom.ts';
import { positioningModel, parsePosition, formatPosition, axisLabel, autoRange, fraction, valueAt } from '../src/core/positioning.ts';
import { snippetBody, indentSnippet, snippetKind, toolSnippet, snippetFileName } from '../src/core/snippet.ts';
import { layoutTree } from '../src/core/tree.ts';
import { layoutFishbone } from '../src/core/fishbone.ts';
import { funnelWidths, funnelBandBottom } from '../src/core/funnel.ts';

setHiddenPrefixes(['💬']);

const NOTE = [
	'---',
	'id: X',
	'---',
	'- 売上が落ちた理由 #diagram/issue-tree ^root1',
	'\t- 客数が減った',
	'\t\t- 新規が減った',
	'\t\t\t- 💬 コメント',
	'\t\t- 既存が離れた',
	'\t- 客単価が下がった',
	'- 関係ない項目',
	'',
	'- 植物 #diagram/concept-map',
	'\t- (必要とする) -> 水',
	'\t\t- (含む) → [[酸素|O]]',
	'\t- 植物 - (作る) -> 酸素',
	'\t- 日光',
];

test('finds tagged items and their trees, leaving out hidden items', () => {
	const { tools } = findTools(NOTE);
	assert.equal(tools.length, 2);
	const [t, c] = tools;
	assert.equal(t.kind, 'issue-tree');
	assert.equal(t.start, 3);
	assert.equal(t.end, 9);
	assert.deepEqual(flatten(t.root).map((n) => displayText(n.content)),
		['売上が落ちた理由', '客数が減った', '新規が減った', '既存が離れた', '客単価が下がった']);
	assert.equal(c.kind, 'concept-map');
	assert.equal(c.start, 11);
	assert.equal(c.end, 16);
});

test('keeps block IDs out of the text and through edits', () => {
	const p = parseLine(NOTE[3]);
	assert.equal(p.blockId, ' ^root1');
	assert.equal(rootEditable(p.content), '売上が落ちた理由');
	const out = setContent(NOTE, 3, NOTE[3], rootContent('売上が落ちた理由（2026Q4）', 'issue-tree'));
	assert.equal(out[3], '- 売上が落ちた理由（2026Q4） #diagram/issue-tree ^root1');
});

test('finds the deepest item at the cursor line', () => {
	const { tools } = findTools(NOTE);
	assert.equal(nodeAtLine(tools[0].root, 6)!.line, 5);
	assert.equal(nodeAtLine(tools[0].root, 8)!.line, 8);
	assert.equal(nodeAtLine(tools[0].root, 10), null);
});

test('concept map: reads relations and merges concepts with the same name', () => {
	const { tools } = findTools(NOTE);
	const g = buildConceptGraph(tools[1]);
	assert.deepEqual(g.nodes.map((n) => n.label), ['植物', '水', 'O', '日光']);
	const oxygen = g.nodes.find((n) => n.label === 'O')!;
	assert.deepEqual(oxygen.lines, [13, 14]);
	assert.deepEqual(g.edges.map((e) => [e.from, e.to, e.label]), [
		['植物', '水', '必要とする'],
		['水', '酸素', '含む'],
		['植物', '酸素', '作る'],
		['植物', '日光', ''],
	]);
});

test('adds children and siblings; a child goes after hidden items', () => {
	const r = addChild(NOTE, 5, NOTE[5], '');
	assert.equal(r.select, 7);
	assert.equal(r.lines[7], '\t\t\t- ');
	const s = addSibling(NOTE, 4, NOTE[4], '新しい');
	assert.equal(s.select, 8);
	assert.equal(s.lines[8], '\t- 新しい');
	assert.equal(s.lines[9], '\t- 客単価が下がった');
	const c = addChild(NOTE, 4, NOTE[4], 'x');
	assert.equal(c.select, 8);
	assert.equal(c.lines[8], '\t\t- x');
});

test('removing an item removes its children and hidden items', () => {
	const out = removeNode(NOTE, 4, NOTE[4]);
	assert.deepEqual(out.slice(3, 6), ['- 売上が落ちた理由 #diagram/issue-tree ^root1', '\t- 客単価が下がった', '- 関係ない項目']);
	const out2 = removeNodes(NOTE, [{ line: 12, expected: NOTE[12] }, { line: 14, expected: NOTE[14] }]);
	assert.deepEqual(out2.slice(11), ['- 植物 #diagram/concept-map', '\t- 日光']);
});

test('moving an item takes its children and re-indents them as the last child', () => {
	const r = moveNode(NOTE, 5, NOTE[5], 8, NOTE[8]);
	assert.deepEqual(r.lines.slice(3, 10), [
		'- 売上が落ちた理由 #diagram/issue-tree ^root1',
		'\t- 客数が減った',
		'\t\t- 既存が離れた',
		'\t- 客単価が下がった',
		'\t\t- 新規が減った',
		'\t\t\t- 💬 コメント',
		'- 関係ない項目',
	]);
	assert.equal(r.select, 7);
	const up = moveNode(NOTE, 8, NOTE[8], 5, NOTE[5]);
	assert.deepEqual(up.lines.slice(4, 9), [
		'\t- 客数が減った', '\t\t- 新規が減った', '\t\t\t- 💬 コメント', '\t\t\t- 客単価が下がった', '\t\t- 既存が離れた',
	]);
	assert.throws(() => moveNode(NOTE, 4, NOTE[4], 5, NOTE[5]), /自分の中/);
});

test('refuses to edit when the note has changed', () => {
	assert.throws(() => addChild(NOTE, 4, '\t- 違う行', 'x'), StaleError);
});

test('turning line edits into an editor change gives the same text', () => {
	const apply = (old: string[], next: string[]) => {
		const c = computeChange(old, next);
		if (!c) return old.join('\n');
		const t = toTextChange(old, c);
		const text = old.join('\n');
		const off = (p: { line: number; ch: number }) =>
			old.slice(0, p.line).reduce((a, l) => a + l.length + 1, 0) + p.ch;
		return text.slice(0, off(t.from)) + t.text + text.slice(off(t.to));
	};
	const cases: string[][] = [
		addChild(NOTE, 4, NOTE[4], 'x').lines,
		removeNode(NOTE, 15, NOTE[15]),
		addSibling(NOTE, 15, NOTE[15], '末尾').lines,
		removeNode(NOTE, 3, NOTE[3]),
		moveNode(NOTE, 5, NOTE[5], 8, NOTE[8]).lines,
		setContent(NOTE, 0, NOTE[0], 'x'),
	];
	for (const next of cases) assert.equal(apply(NOTE, next), next.join('\n'));
});

test('language: auto follows Obsidian, and English switches the messages', async () => {
	const { resolveLang, setLang } = await import('../src/i18n.ts');
	assert.equal(resolveLang('auto', 'ja'), 'ja');
	assert.equal(resolveLang('auto', 'en'), 'en');
	assert.equal(resolveLang('auto', 'zh-TW'), 'zh-TW');
	assert.equal(resolveLang('auto', 'zh'), 'zh-CN');
	assert.equal(resolveLang('auto', 'ko'), 'ko');
	assert.equal(resolveLang('auto', 'fr'), 'en');
	assert.equal(resolveLang('ja', 'en'), 'ja');
	setLang('en');
	try {
		assert.throws(() => moveNode(NOTE, 4, NOTE[4], 5, NOTE[5]), /into itself/);
	} finally {
		setLang('ja');
	}
});

test('2×2 matrix: reads axes, four quadrants and items; ignores a fifth quadrant', () => {
	const lines = [
		'- やること #diagram/matrix',
		'\t- x: 緊急 → 緊急でない',
		'\t- 今すぐやる',
		'\t\t- 原稿',
		'\t\t\t- 💬 コメント',
		'\t- 予定に入れる',
		'\t- y: 重要 → 重要でない',
		'\t- 任せる',
		'\t- やめる',
		'\t- 余り',
	];
	const { tools } = findTools(lines);
	assert.equal(tools.length, 1);
	assert.equal(tools[0].kind, 'matrix');
	const m = matrixModel(tools[0]);
	assert.equal(axisText(m.axisX!.content), '緊急 → 緊急でない');
	assert.equal(axisText(m.axisY!.content), '重要 → 重要でない');
	assert.deepEqual(m.quadrants.map((q) => q?.content), ['今すぐやる', '予定に入れる', '任せる', 'やめる']);
	assert.deepEqual(m.extra.map((q) => q.content), ['余り']);
	assert.deepEqual(m.quadrants[0]!.children.map((c) => c.content), ['原稿']);
	const item = m.quadrants[0]!.children[0];
	assert.equal(quadrantOf(tools[0], item), m.quadrants[0]);
	assert.equal(quadrantOf(tools[0], m.axisX!), null);

	const r = moveNode(lines, 3, lines[3], 5, lines[5]);
	assert.deepEqual(r.lines.slice(2, 6), ['\t- 今すぐやる', '\t- 予定に入れる', '\t\t- 原稿', '\t\t\t- 💬 コメント']);
});

test('the tag prefix can be changed, and the old prefix no longer marks parts', () => {
	setTagBase('part');
	try {
		const { tools } = findTools(['- 問い #part/issue-tree', '\t- 論点', '- 別 #diagram/issue-tree']);
		assert.equal(tools.length, 1);
		assert.equal(rootContent('新しい問い', 'issue-tree'), '新しい問い #part/issue-tree');
		assert.equal(displayText('問い #part/issue-tree'), '問い');
	} finally {
		setTagBase('diagram');
	}
});

test('concept map: reads every link syntax', () => {
	const cases: [string, [string, string, string, string] | null][] = [
		['A -> B', ['A', '', 'B', 'forward']],
		['A → B', ['A', '', 'B', 'forward']],
		['A - (作る) -> B', ['A', '作る', 'B', 'forward']],
		['A <- (作る) - B', ['A', '作る', 'B', 'back']],
		['A <- (作る) -> B', ['A', '作る', 'B', 'both']],
		['A - (似ている) - B', ['A', '似ている', 'B', 'none']],
		['A <-> B', ['A', '', 'B', 'both']],
		['A -- B', ['A', '', 'B', 'none']],
		['e-mail -> spam', ['e-mail', '', 'spam', 'forward']],
		['(含む) -> B', ['', '含む', 'B', 'forward']],
		['-> B', ['', '', 'B', 'forward']],
		['A - (+) -> B', ['A', '+', 'B', 'forward']],
		['A - (-) -> B', ['A', '-', 'B', 'forward']],
		['人口 - （＋） -> 出生', ['人口', '＋', '出生', 'forward']],
		['A <- （作る） - B', ['A', '作る', 'B', 'back']],
		['東京（本社）', null],
		['東京（本社） - (拠点) -> 大阪', ['東京（本社）', '拠点', '大阪', 'forward']],
		['東京（本社） -> 大阪', ['東京（本社）', '', '大阪', 'forward']],
		['A - B', null],
		['Foo (bar)', null],
	];
	for (const [line, want] of cases) {
		const e = parseEdgeLine(line);
		assert.deepEqual(e && [e.source, e.label, e.target, e.dir], want, line);
	}

	assert.equal(formatEdgeLine(parseEdgeLine('A ← (作る) — B')!), 'A <- (作る) - B');
	assert.equal(formatEdgeLine({ source: '', label: '', target: 'B', dir: 'forward' }), '-> B');
	assert.equal(formatEdgeLine({ source: '', label: '含む', target: 'B', dir: 'forward' }), '(含む) -> B');
	assert.equal(renameInLine('A - (作る) -> B', 0, 'b', 'C'), 'A - (作る) -> C');
});

test('concept map: works without nesting, allows two parents, and nesting supplies a missing source', () => {
	const flat = buildConceptGraph(findTools([
		'- #diagram/concept-map',
		'\t- 光合成 - (作る) -> 酸素',
		'\t- 呼吸 - (使う) -> 酸素',
		'\t- 人口 <- (+) -> 出生数',
		'\t- 死亡数 - (-) -> 人口',
	]).tools[0]);
	assert.deepEqual(flat.nodes.map((n) => n.label), ['光合成', '酸素', '呼吸', '人口', '出生数', '死亡数']);
	assert.deepEqual(flat.edges.map((e) => `${e.from}>${e.to}:${e.dir}:${e.sign}`),
		['光合成>酸素:forward:null', '呼吸>酸素:forward:null', '人口>出生数:both:+', '死亡数>人口:forward:-']);
	assert.deepEqual(flat.problems, []);

	const nested = buildConceptGraph(findTools([
		'- #diagram/concept-map',
		'\t- 概念',
		'\t\t- 概念3',
		'\t- 概念2',
		'\t\t- 概念3',
		'\t\t- (例) -> 概念4',
	]).tools[0]);
	assert.deepEqual(nested.nodes.map((n) => [n.label, !!n.isTop]), [['概念', true], ['概念3', false], ['概念2', true], ['概念4', false]]);
	assert.deepEqual(nested.edges.map((e) => `${e.from}-${e.label}->${e.to}`), ['概念-->概念3', '概念2-->概念3', '概念2-例->概念4']);

	const empty = buildConceptGraph(findTools(['- #diagram/concept-map']).tools[0]);
	assert.equal(empty.nodes.length, 1);
	assert.equal(empty.nodes[0].isRoot, true);
});

test('lists lines that cannot be read', () => {
	const g = findTools([
		'- #diagram/concept-map',
		'\t- A - (作る) B',
		'\t- A ->',
		'\t- -> B',
		'\t- A -> B',
		'- 表 #diagram/matrix',
		'\t- 1',
		'\t- 2',
		'\t- 3',
		'\t- 4',
		'\t- 5',
	]).tools;
	assert.deepEqual(buildProblems(g[0]).map((p) => [p.line, p.kind]), [[1, 'badLabel'], [2, 'noTarget'], [3, 'noSource']]);
	assert.deepEqual(buildProblems(g[1]).map((p) => [p.line, p.kind]), [[10, 'extraQuadrant']]);
});

test('removing one line keeps the lines under it, one level up, and drops its hidden items', () => {
	const lines = ['- #diagram/concept-map', '\t- A', '\t\t- 💬 x', '\t\t- -> B', '\t\t\t- -> C', '\t- D'];
	assert.deepEqual(removeLine(lines, 1, lines[1]), ['- #diagram/concept-map', '\t- -> B', '\t\t- -> C', '\t- D']);
});

test('finds loops and tells reinforcing from balancing', () => {
	const loopsOf = (lines: string[]) => {
		const g = buildConceptGraph(findTools(['- #diagram/concept-map', ...lines.map((l) => '\t- ' + l)]).tools[0]);
		return findLoops(g).map((l) => `${l.polarity}:${l.nodes.map((k) => g.nodes.find((n) => n.key === k)!.label).join('>')}`);
	};
	assert.deepEqual(loopsOf([
		'人口 - (+) -> 出生数', '出生数 - (+) -> 人口', '人口 - (+) -> 死亡数', '死亡数 - (-) -> 人口',
	]), ['R:人口>出生数', 'B:人口>死亡数']);

	assert.deepEqual(loopsOf(['A -> B', 'B - (+) -> C', 'C - (-) -> A', 'C -- D', 'D -> E']), ['null:A>B>C']);

	assert.deepEqual(loopsOf(['A <-> B']), []);
	assert.deepEqual(loopsOf(['A <-> B', 'B <-> C', 'C <-> A']), ['null:A>B>C']);

	assert.deepEqual(loopsOf(['A -> B', 'B -> A', 'B -> C', 'C -> A']), ['null:A>B', 'null:A>B>C']);
});
test('Venn diagram: sets, overlaps written with && or ∩ (full-width ＆＆ too), items per region, and problems for a fourth set or a bad overlap', () => {
	const lines = [
		'- 転職先 #diagram/venn',
		'\t- A社',
		'\t\t- 給料',
		'\t- B社',
		'\t- A社 && B社',
		'\t\t- 裁量',
		'\t- R&D',
		'\t- a社 ∩ R&D',
		'\t\t- 研究',
		'\t- 四つ目',
		'\t- A社 && 不明',
		'\t- B社 ＆＆ B社',
	];
	const { tools } = findTools(lines);
	assert.equal(tools[0].kind, 'venn');
	assert.equal(familyOf('venn'), 'venn');
	const m = vennModel(tools[0]);
	assert.deepEqual(m.sets.map((s) => s.content), ['A社', 'B社', 'R&D']);
	assert.deepEqual(m.extra.map((s) => s.content), ['四つ目']);
	assert.deepEqual(m.bad.map((s) => s.content), ['A社 && 不明', 'B社 ＆＆ B社']);
	assert.deepEqual(m.regions.map((r) => r.sets), [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]]);
	const items = (ids: number[]) => m.regions.find((r) => r.sets.join() === ids.join())!.items.map((n) => n.content);
	assert.deepEqual(items([0]), ['給料']);
	assert.deepEqual(items([0, 1]), ['裁量']);
	assert.deepEqual(items([0, 2]), ['研究']);
	assert.deepEqual(items([0, 1, 2]), []);
	const kid = m.sets[0].children[0];
	assert.equal(regionOfTop(m, topChild(tools[0], kid)!)!.sets.join(), '0');
	assert.deepEqual(buildProblems(tools[0]).map((p) => [p.line, p.kind]), [[9, 'extraSet'], [10, 'badOverlap'], [11, 'badOverlap']]);

	assert.deepEqual(overlapParts('A && B ∩ C'), ['A', 'B', 'C']);
	assert.equal(overlapParts('Tom&&Jerry'), null);
	assert.equal(overlapText([' A ', 'B']), 'A && B');
	assert.equal(renameInOverlap('A社  &&  B社 ∩ C', 'b社', '新B'), 'A社  &&  新B ∩ C');
});

test('Venn diagram: sets with the same name are told apart in overlaps and reported', () => {
	const lines = [
		'- テーマ #diagram/venn',
		'\t- test',
		'\t- test',
		'\t- C',
		'\t- test && test && C',
		'\t\t- 3つすべて',
		'\t- test && C',
	];
	const { tools } = findTools(lines);
	const m = vennModel(tools[0]);
	const items = (ids: number[]) => m.regions.find((r) => r.sets.join() === ids.join())!.items.map((n) => n.content);
	assert.deepEqual(items([0, 1, 2]), ['3つすべて']);
	assert.deepEqual(m.regions.find((r) => r.sets.join() === '0,2')!.nodes.map((n) => n.line), [6]);
	assert.deepEqual(buildProblems(tools[0]).map((p) => [p.line, p.kind]), [[2, 'dupSet']]);
	assert.equal(renameInOverlap('test && test && C', 'test', 'B', 1), 'test && B && C');
	assert.equal(renameInOverlap('test && C', 'test', 'B', 1), 'test && C');
});

test('Venn diagram: set names may contain & or ＆, also inside an overlap', () => {
	const lines = [
		'- 部署 #diagram/venn',
		'\t- 研究 ＆ 開発',
		'\t- Tom & Jerry',
		'\t- R&D',
		'\t- 研究 ＆ 開発 && Tom & Jerry',
		'\t\t- 共同研究',
		'\t- R&D ∩ 研究 ＆ 開発',
		'\t\t- 試作',
	];
	const { tools } = findTools(lines);
	const m = vennModel(tools[0]);
	assert.deepEqual(m.sets.map((s) => s.content), ['研究 ＆ 開発', 'Tom & Jerry', 'R&D']);
	const items = (ids: number[]) => m.regions.find((r) => r.sets.join() === ids.join())!.items.map((n) => n.content);
	assert.deepEqual(items([0, 1]), ['共同研究']);
	assert.deepEqual(items([0, 2]), ['試作']);
	assert.deepEqual(buildProblems(tools[0]), []);
	assert.equal(overlapLabel('研究 ＆ 開発 && Tom & Jerry', m.keys), '研究 ＆ 開発\n&& Tom & Jerry');
	assert.equal(overlapLabel('A && B ∩ C'), 'A && B ∩ C');
	assert.equal(renameInOverlap('R&D ∩ 研究 ＆ 開発', '研究 ＆ 開発', 'ラボ', null, m.keys), 'R&D ∩ ラボ');
	assert.equal(overlapParts('研究 ＆ 開発'), null);
});

test('logic-tree is no longer a diagram tag', () => {
	const { tools } = findTools(['- 売上が落ちた #diagram/logic-tree', '\t- 客数が減った']);
	assert.equal(tools.length, 0);
});

test('Venn layout: each region\'s anchor lies in exactly its sets', () => {
	for (const n of [2, 3]) {
		const cs = vennCenters(n, 100);
		const combos = n === 2 ? [[0], [1], [0, 1]] : [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]];
		for (const sets of combos) assert.deepEqual(setsAt(regionAnchor(sets, cs, 100), cs, 100), sets);
	}
});

test('fishbone is a tree kind, and 5 Whys is an issue tree template one level deeper per why', async () => {
	const { tools } = findTools(['- 売上が落ちた #diagram/fishbone', '\t- 人', '\t\t- 新人が多い', '\t- 方法']);
	assert.equal(tools[0].kind, 'fishbone');
	assert.equal(familyOf(tools[0].kind), 'tree');
	const { parts, templateLines } = await import('../src/parts.ts');
	const five = parts().find((p) => p.id === 'five-whys')!;
	assert.equal(five.kind, 'issue-tree');
	assert.deepEqual(templateLines(five, '').map((l) => l.match(/^\t*/)![0].length), [0, 1, 2, 3, 4, 5]);
	assert.deepEqual(parts().map((p) => p.id),
		['issue-tree', 'five-whys', 'argument-map', 'kpi-tree', 'fishbone', 'matrix', 'eisenhower', 'impact-effort', 'swot', 'ansoff', 'positioning', 'stakeholder-map', 'risk-map', 'ppm', 'venn', 'venn-3', 'three-cs', 'canvas', 'business-model-canvas', 'lean-canvas', 'balance-sheet', 'kpt', 'stages', 'funnel', 'marketing-funnel', 'aarrr', 'cycle', 'ooda', 'pyramid', 'circles', 'golden-circle', 'concept-map', 'causal-loop']);
});

test('argument map: reads (+) and (-) and lists objections to the claim without a rebuttal, never the rebuttals', () => {
	assert.deepEqual(splitStance('(+) 生産性が上がる'), { stance: '+', prefix: '(+) ', text: '生産性が上がる' });
	assert.deepEqual(splitStance('（-）全角の括弧も読む'), { stance: '-', prefix: '（-）', text: '全角の括弧も読む' });
	assert.equal(splitStance('（＋） 全角の符号').stance, '+');
	assert.equal(splitStance('（注）印ではない').stance, null);
	assert.equal(splitStance('(−)マイナス記号').stance, '-');
	const { tools } = findTools([
		'- 週4日勤務にすべき #diagram/issue-tree',
		'\t- (+) 生産性が上がった例がある',
		'\t\t- (-) 業種が限られている',
		'\t\t\t- (-) 事務職なら当てはまる',
		'\t- (-) 顧客対応が手薄になる',
		'\t\t- (+) 交代で休めば済む',
		'\t- (-) 給与はどうするのか',
		'\t\t- 💬 コメント',
	]);
	assert.deepEqual(unansweredObjections(tools[0]).map((n) => n.line), [4, 6]);
});

test('funnel: only a count in square brackets is read, and the share kept from the stage before', () => {
	assert.equal(stageNumber('2025年の論文 120'), null);
	assert.equal(stageNumber('数のない段'), null);
	assert.deepEqual(stageRates(['見つかった [1000]', '抄録 [120]', '数なし', '本文 [25]']), [null, 0.12, null, null]);
});

test('funnel: numbers without brackets, such as years, raise no problem', () => {
	const t = findTools(['- F #diagram/funnel', '  - Papers from 2023', '  - Papers from 2024']).tools[0];
	assert.deepEqual(buildProblems(t), []);
});

test('funnel: a count in square brackets wins over other numbers and is drawn without them', () => {
	assert.equal(stageNumber('Top 10 sites [1,500]'), 1500);
	assert.equal(stageNumber('2026年の応募 ［840］'), 840);
	assert.equal(stageNumber('[[Leads 2026]] [300]'), 300);
	assert.deepEqual(stageRates(['Visited [1000]', 'Kept 2026 batch [300]', 'Signed up [30]']), [null, 0.3, 0.1]);
	assert.deepEqual(stageRates(['Visited [1000]', 'Since 2024']), [null, null]);
	assert.equal(stageText('Top 10 sites [1,500]'), 'Top 10 sites 1,500');
});

test('parts turned off in settings are left out of menus', async () => {
	const { parts, allParts, setHiddenParts } = await import('../src/parts.ts');
	setHiddenParts(['swot', 'funnel']);
	assert.ok(!parts().some((p) => p.id === 'swot' || p.id === 'funnel'));
	assert.equal(allParts().length - parts().length, 2);
	setHiddenParts([]);
	assert.equal(parts().length, allParts().length);
});

test('part order can be set, and parts missing from it follow in default order', async () => {
	const { allParts, setPartOrder, defaultPartIds } = await import('../src/parts.ts');
	setPartOrder(['swot', 'issue-tree']);
	const ids = allParts().map((p) => p.id);
	assert.deepEqual(ids.slice(0, 3), ['swot', 'issue-tree', 'five-whys']);
	assert.equal(ids.length, defaultPartIds().length);
	setPartOrder([]);
	assert.deepEqual(allParts().map((p) => p.id), defaultPartIds());
});

test('concept map: links from other notes join on concepts written as whole links', () => {
	const graphOf = (lines: string[]) => buildConceptGraph(findTools(lines).tools[0]);
	assert.equal(linkTarget('[[Oxygen|O2]]'), 'Oxygen');
	assert.equal(linkTarget('[[Notes/Oxygen#Uses]]'), 'Notes/Oxygen');
	assert.equal(linkTarget('about [[Oxygen]]'), null);
	const local = graphOf(['- #diagram/concept-map', '\t- Plant - (makes) -> [[Oxygen]]', '\t- Water']);
	const a = graphOf(['- #diagram/concept-map', '\t- [[Oxygen|O2]] - (feeds) -> Fire', '\t- Fire -> Smoke', '\t- Water -> Ice']);
	const b = graphOf(['- #diagram/concept-map', '\t- Animal - (breathes) -> [[Notes/Oxygen]]', '\t- Animal -> [[Food]]']);
	const resolve = (target: string) => target.split('/').pop()!.toLowerCase();
	const g = mergeExternal(local, 'Here.md', [{ path: 'A.md', line: 0, graph: a }, { path: 'B.md', line: 0, graph: b }], resolve);
	const label = (k: string) => g.nodes.find((n) => n.key === k)!.label;
	assert.deepEqual(g.edges.filter((e) => e.external).map((e) => `${label(e.from)}>${label(e.to)}@${e.external!.path}`),
		['Oxygen>Fire@A.md', 'Animal>Oxygen@B.md']);
	assert.deepEqual(g.nodes.filter((n) => n.external).map((n) => n.label), ['Fire', 'Animal']);
	assert.equal(g.nodes.filter((n) => n.label === 'Water').length, 1);
	assert.equal(mergeExternal(graphOf(['- #diagram/concept-map', '\t- A -> B']), 'Here.md', [{ path: 'A.md', line: 0, graph: a }], resolve).edges.length, 1);
});

test('fitScale shrinks a diagram wider than its box, but not below half size', () => {
	assert.equal(fitScale(300, 400), 1);
	assert.equal(fitScale(512, 402), 0.78);
	assert.equal(fitScale(2000, 400), 0.5);
	assert.equal(fitScale(500, 0), 1);
});

test('positioning map: reads axes with an optional range, points with [x, y] or [x, y, size], and up to four corner names', () => {
	const { tools } = findTools([
		'- Products #diagram/positioning',
		'\t- x: Share high → low [2, 0]',
		'\t- y: Growth low → high',
		'\t- Stars',
		'\t- A [1.5, 15, 300]',
		'\t- B ［０．４，１２］',
		'\t- Question marks',
		'\t- Cash cows',
		'\t- Dogs',
		'\t- Forgot the numbers',
		'\t- C [3, 5]',
	]);
	const tool = tools[0];
	assert.equal(familyOf(tool.kind), 'positioning');
	const m = positioningModel(tool);
	assert.equal(axisLabel(m.axisX!.content), 'Share high → low');
	assert.deepEqual(m.rangeX, { from: 2, to: 0 });
	assert.deepEqual(m.rangeY, { from: 0, to: 20 });
	assert.deepEqual(m.points.map((p) => [p.pos.text, p.pos.x, p.pos.y, p.pos.size]),
		[['A', 1.5, 15, 300], ['B', 0.4, 12, null], ['C', 3, 5, null]]);
	assert.deepEqual(m.corners.map((n) => n?.content), ['Stars', 'Question marks', 'Cash cows', 'Dogs']);
	assert.deepEqual(buildProblems(tool).map((p) => [p.line, p.kind]), [[9, 'extraCorner'], [10, 'outOfRange']]);
});

test('positioning map: positions are written back with the text kept, and dragged values snap to a tenth of the range', () => {
	assert.equal(formatPosition({ ...parsePosition('Sponsor [8, 9]')!, x: 6.5 }), 'Sponsor [6.5, 9]');
	assert.equal(formatPosition({ text: '', x: 5, y: 5, size: 120 }), '[5, 5, 120]');
	assert.equal(parsePosition('In 2024 we grew'), null);
	assert.deepEqual(autoRange([3, 9]), { from: 0, to: 10 });
	assert.deepEqual(autoRange([0.3]), { from: 0, to: 0.5 });
	assert.deepEqual(autoRange([-4, 30]), { from: -5, to: 50 });
	assert.equal(fraction(1.5, { from: 2, to: 0 }), 0.25);
	assert.equal(valueAt(0.73, { from: 0, to: 10 }), 7);
	assert.equal(valueAt(0.25, { from: 1, to: 5 }), 2);
	assert.equal(valueAt(0.33, { from: 2, to: 0 }), 1.4);
});

test('stages is a tree kind: children are stages and grandchildren their items', async () => {
	const { tools } = findTools(['- Hiring #diagram/stages', '\t- Interview', '\t\t- Two rounds', '\t- Offer']);
	assert.equal(familyOf(tools[0].kind), 'tree');
	assert.deepEqual(tools[0].root.children.map((c) => [c.content, c.children.length]), [['Interview', 1], ['Offer', 0]]);
	const { parts } = await import('../src/parts.ts');
	assert.deepEqual(parts().filter((p) => p.kind === 'stages').map((p) => p.id), ['stages']);
});

test('KPI items read a value or an operator at the end', () => {
	assert.deepEqual(parseKpi('Revenue [×] #diagram/kpi-tree'), { text: 'Revenue', op: '×', written: null, percent: false });
	assert.deepEqual(parseKpi('Visits [6,000]'), { text: 'Visits', op: null, written: 6000, percent: false });
	assert.deepEqual(parseKpi('購入率 ［２％］'), { text: '購入率', op: null, written: 0.02, percent: true });
	assert.deepEqual(parseKpi('Profit [-] [1,200]'), { text: 'Profit', op: '−', written: 1200, percent: false });
	assert.deepEqual(parseKpi('Rate [/]'), { text: 'Rate', op: '÷', written: null, percent: false });
	assert.deepEqual(parseKpi('Plan for 2024'), { text: 'Plan for 2024', op: null, written: null, percent: false });
	assert.equal(formatKpi(1500000), '1,500,000');
	assert.equal(formatKpi(0.02, true), '2%');
	assert.equal(formatKpi(0.0234), '0.0234');
});

test('a KPI tree computes each parent from its children in order', () => {
	const { tools } = findTools([
		'- Revenue [×] #diagram/kpi-tree',
		'\t- Customers [+]',
		'\t\t- New [×]',
		'\t\t\t- Visits [6,000]',
		'\t\t\t- Conversion rate [2%]',
		'\t\t- Returning [380]',
		'\t- Average order value [3,000]',
		'- Profit [−] [500] #diagram/kpi-tree',
		'\t- Sales [1,000]',
		'\t- Cost [400]',
		'- Rate [÷] #diagram/kpi-tree',
		'\t- Orders [10]',
		'\t- Visits',
	]);
	const m = kpiModel(tools[0]);
	const v = (line: number) => m.items.get(nodeAtLine(tools[0].root, line)!)!;
	assert.equal(v(2).computed, 120);
	assert.equal(v(1).computed, 500);
	assert.equal(v(0).computed, 1500000);
	assert.equal(kpiValueText(v(0)), '= 1,500,000');
	assert.equal(v(5).childOp, '+');
	assert.equal(v(1).childOp, null);
	assert.equal(v(6).childOp, '×');
	assert.deepEqual(m.mismatch, []);
	const p = kpiModel(tools[1]);
	assert.equal(p.items.get(tools[1].root)!.computed, 600);
	assert.deepEqual(buildProblems(tools[1]), [{ line: 7, kind: 'kpiMismatch' }]);
	assert.equal(kpiValueText(p.items.get(tools[1].root)!), '500 ≠ 600');
	const r = kpiModel(tools[2]);
	assert.equal(r.items.get(tools[2].root)!.computed, null);
	assert.equal(kpiValueText(r.items.get(tools[2].root)!), '= ?');
	assert.deepEqual(r.unknown.map((n) => n.line), [10]);
});

test('a KPI parent can hold a target and its operator in one pair of brackets, and = marks a value only shown', () => {
	assert.deepEqual(parseKpi('Revenue #diagram/kpi-tree [18,000,000 ×]'), { text: 'Revenue', op: '×', written: 18000000, percent: false });
	assert.deepEqual(parseKpi('Rate ［２％ x］'), { text: 'Rate', op: '×', written: 0.02, percent: true });
	assert.deepEqual(parseKpi('Profit [500 -]'), { text: 'Profit', op: '−', written: 500, percent: false });
	assert.deepEqual(parseKpi('Revenue [=1,500,000 ×] #diagram/kpi-tree'), { text: 'Revenue', op: '×', written: null, percent: false });
	assert.deepEqual(parseKpi('Revenue [=1,500,000] [×]'), { text: 'Revenue', op: '×', written: null, percent: false });
});

test('a KPI target shows until its children add up, and the one missing child shows what it needs', () => {
	const { tools } = findTools([
		'- Revenue #diagram/kpi-tree [18,000,000 ×]',
		'\t- Customers [+]',
		'\t\t- New [1,000]',
		'\t\t- Returning',
		'\t- Average order value [3,000]',
		'- Profit [500 −] #diagram/kpi-tree',
		'\t- Sales',
		'\t- Cost [400]',
		'- Rate [0.1 ÷] #diagram/kpi-tree',
		'\t- Orders [10]',
		'\t- Visits',
		'- Plan [+] #diagram/kpi-tree',
		'\t- A',
		'\t- B [1]',
	]);
	const at = (i: number, line: number) => kpiModel(tools[i]).items.get(nodeAtLine(tools[i].root, line)!)!;
	assert.equal(kpiValueText(at(0, 0)), '18,000,000');
	assert.equal(at(0, 1).needed, 6000);
	assert.equal(kpiValueText(at(0, 1)), '');
	assert.equal(at(0, 3).needed, 5000);
	assert.equal(at(0, 4).needed, null);
	assert.deepEqual(buildProblems(tools[0]), []);
	assert.equal(at(1, 6).needed, 900);
	assert.equal(at(2, 10).needed, 100);
	assert.equal(at(3, 12).needed, null);
});

test('copying a diagram for an AI gives the skill\'s reading guide, the bullets with computed values and the problems', () => {
	const skill = readFileSync(new URL('../skills/visual-problem-solving-frameworks/SKILL.md', import.meta.url), 'utf8');
	for (const kind of ['issue-tree', 'kpi-tree', 'fishbone', 'funnel', 'circles', 'cycle', 'stages', 'pyramid', 'concept-map', 'matrix', 'venn', 'positioning'] as const) {
		const g = skillGuide(skill, kind);
		assert.match(g, /## Rules for every kind/);
		assert.match(g, /## Reading and critiquing/);
		assert.match(g, /\n### /, kind);
		assert.doesNotMatch(g, /checker/i, kind);
	}
	const lines = [
		'Intro',
		'\t- Revenue [×] #diagram/kpi-tree',
		'\t\t- Customers [+]',
		'\t\t\t- New [120]',
		'\t\t\t- Returning [380]',
		'\t\t- Average order value [3,000]',
		'\t\t- Margin',
		'',
		'- Profit [−] [500] #diagram/kpi-tree',
		'\t- Sales [1,000]',
		'\t- Cost [400]',
	];
	const { tools } = findTools(lines);
	const k = kpiModel(tools[0]);
	assert.equal(withComputed(lines[2], k.items.get(nodeAtLine(tools[0].root, 2)!)!), '\t\t- Customers [=500 +]');
	const text = exportForAI(tools[0], lines, skill, () => 'msg');
	assert.match(text, /### KPI tree/);
	assert.doesNotMatch(text, /### Fishbone/);
	assert.match(text, /<diagram>\n- Revenue \[×\] #diagram\/kpi-tree\n\t- Customers \[=500 \+\]\n\t\t- New \[120\]/);
	assert.doesNotMatch(text, /problems:/);
	const p = exportForAI(tools[1], lines, skill, () => 'differs');
	assert.match(p, /- Line 1 \(- Profit \[−\] \[500\] #diagram\/kpi-tree\): differs/);
	const j = JSON.parse(exportJSON(tools[0], lines, () => 'msg'));
	assert.equal(j.kind, 'kpi-tree');
	assert.equal(j.title, 'Revenue');
	assert.equal(j.items[0].computed, 500);
	assert.equal(j.items[0].children[1].value, 380);
	assert.equal(j.items[2].needed, null);
	assert.deepEqual(j.problems, []);
});

test('pyramid is a tree kind with one template, and the new funnel and KPI templates are in place', async () => {
	const { tools } = findTools(['- Needs #diagram/pyramid', '\t- Esteem', '\t\t- Respect', '\t- Safety']);
	assert.equal(familyOf(tools[0].kind), 'tree');
	const { parts } = await import('../src/parts.ts');
	assert.deepEqual(parts().filter((p) => p.kind === 'pyramid').map((p) => p.id), ['pyramid']);
	assert.deepEqual(parts().filter((p) => p.kind === 'funnel').map((p) => p.id), ['funnel', 'marketing-funnel', 'aarrr']);
	assert.deepEqual(parts().filter((p) => p.kind === 'kpi-tree').map((p) => p.id), ['kpi-tree']);
});

test('a canvas totals values, flows blocks without a position, and flags an old layout line as unused', () => {
	const { tools } = findTools([
		'- BS #diagram/canvas',
		'\t- Assets [1-2, 1]',
		'\t\t- Cash [300]',
		'\t\t- Equipment [700]',
		'\t- Liabilities [1, 2]',
		'\t\t- Loans [400]',
		'\t- Equity [2, 2]',
		'- Board #diagram/canvas',
		'\t- A',
		'\t- B',
		'\t- C',
		'\t- D',
		'- Y #diagram/canvas',
		'\t- layout: lean',
		'\t- One',
		'- Z #diagram/canvas',
		'\t- layout: 2 columns',
		'\t- A',
		'\t- B',
		'\t- C',
	]);
	const bs = canvasModel(tools[0]);
	assert.deepEqual(bs.blocks.map((b) => [b.text, b.slot.col, b.slot.row, b.slot.rowSpan, b.total]),
		[['Assets', 0, 0, 2, 1000], ['Liabilities', 1, 0, 1, 400], ['Equity', 1, 1, 1, null]]);
	assert.deepEqual(bs.holes.map((h) => [h.row, h.col]), [[2, 0], [2, 1], [0, 2], [1, 2]]);
	assert.deepEqual(buildProblems(tools[0]), []);
	const grid = canvasModel(tools[1]);
	assert.equal(grid.layout.cols, 2);
	assert.deepEqual(grid.blocks.map((b) => [b.slot.col, b.slot.row]), [[0, 0], [1, 0], [0, 1], [1, 1]]);
	assert.deepEqual(buildProblems(tools[2]), [{ line: 13, kind: 'unusedLayout' }]);
	assert.equal(blockOf(tools[0], nodeAtLine(tools[0].root, 3)!)!.content, 'Assets [1-2, 1]');
	const two = canvasModel(tools[3]);
	assert.deepEqual(two.blocks.map((b) => [b.text, b.slot.col, b.slot.row]), [['A', 0, 0], ['B', 1, 0], ['C', 2, 0]]);
	assert.deepEqual(two.holes.map((h) => [h.row, h.col]), [[1, 0], [1, 1], [1, 2], [0, 3]]);
	assert.deepEqual(buildProblems(tools[3]), [{ line: 16, kind: 'unusedLayout' }]);
});

test('setFirstChild adds, changes or removes a canvas layout line, and moveSibling reorders blocks', async () => {
	const { setFirstChild, moveSibling } = await import('../src/core/edits.ts');
	const L = ['- C #diagram/canvas', '\t- A', '\t\t- a1', '\t- B', '\t- D'];
	const added = setFirstChild(L, 0, L[0], null, '', 'layout: 2 columns').lines;
	assert.deepEqual(added.slice(0, 3), ['- C #diagram/canvas', '\t- layout: 2 columns', '\t- A']);
	assert.equal(setFirstChild(added, 0, added[0], 1, added[1], 'layout: kpt').lines[1], '\t- layout: kpt');
	assert.deepEqual(setFirstChild(added, 0, added[0], 1, added[1], null).lines, L);
	assert.deepEqual(moveSibling(L, 1, L[1], 3, L[3], true).lines, ['- C #diagram/canvas', '\t- B', '\t- A', '\t\t- a1', '\t- D']);
	assert.deepEqual(moveSibling(L, 4, L[4], 1, L[1], false).lines, ['- C #diagram/canvas', '\t- D', '\t- A', '\t\t- a1', '\t- B']);
});

test('canvas blocks can be placed by [row, column], with ranges, and the rest flow after them', () => {
	assert.deepEqual(parseBlock('Problem [1-2, 1]'), { text: 'Problem', spec: { row: 1, rowEnd: 2, start: 1, end: 1 } });
	assert.deepEqual(parseBlock('課題 ［２, 1〜3］').spec, null);
	assert.deepEqual(parseBlock('Plan [2, 2-3]').spec, { row: 2, rowEnd: 2, start: 2, end: 3 });
	assert.equal(parseBlock('Budget [300]').spec, null);
	assert.equal(formatBlock('A', { row: 0, col: 1, rowSpan: 2, colSpan: 2 }), 'A [1-2, 2-3]');
	assert.equal(formatBlock('B', { row: 2, col: 0, rowSpan: 1, colSpan: 1 }), 'B [3, 1]');
	assert.equal(withSlot('See [[Plan|the plan]] [1, 1]', { row: 1, col: 1, rowSpan: 1, colSpan: 2 }), 'See [[Plan|the plan]] [2, 2-3]');
	const { tools } = findTools([
		'- C #diagram/canvas',
		'\t- Tall [1-2, 1]',
		'\t- Next',
		'\t- Wide [1, 3]',
		'\t- Flow',
		'\t- Clash [2, 1-2]',
	]);
	const m = canvasModel(tools[0]);
	assert.deepEqual(m.blocks.map((b) => [b.text, b.slot.row, b.slot.col, b.slot.rowSpan, b.slot.colSpan]),
		[['Tall', 0, 0, 2, 1], ['Next', 0, 1, 1, 1], ['Wide', 0, 2, 1, 1], ['Flow', 1, 1, 1, 1], ['Clash', 1, 0, 1, 2]]);
	assert.deepEqual(buildProblems(tools[0]), [{ line: 5, kind: 'overlapBlock' }]);
});

test('every language\'s templates draw the same diagram as the English ones, with no problems', async () => {
	const { setLang, LANGS } = await import('../src/i18n.ts');
	const { allParts, templateLines } = await import('../src/parts.ts');
	const shape = (lang: (typeof LANGS)[number]) => {
		setLang(lang);
		return allParts().map((p) => {
			const { tools } = findTools(templateLines(p, ''));
			assert.equal(tools.length, 1, `${lang} ${p.id}`);
			assert.equal(tools[0].kind, p.kind, `${lang} ${p.id}`);
			assert.deepEqual(buildProblems(tools[0]), [], `${lang} ${p.id}`);
			const kpi = p.kind === 'kpi-tree' ? kpiModel(tools[0]).items.get(tools[0].root)?.computed : null;
			const walk = (n: { children: { children: unknown[] }[] }): unknown => n.children.map((c) => walk(c as never));
			return { id: p.id, tree: walk(tools[0].root as never), kpi };
		});
	};
	try {
		const en = shape('en');
		for (const lang of LANGS) assert.deepEqual(shape(lang), en, lang);
	} finally {
		setLang('ja');
	}
});

test('a canvas grows to its widest box and offers a + column to its right', () => {
	const m = (src: string[]) => canvasModel(findTools(src).tools[0]);
	const a = m(['- T #diagram/canvas', '\t- A [1, 1]', '\t- B [1, 2]']);
	assert.equal(a.layout.cols, 2);
	assert.equal(a.reach, 3);
	assert.deepEqual(a.holes.filter((h) => h.col === 2).map((h) => h.row), [0]);
	const b = m(['- T #diagram/canvas', '\t- A [1, 1]', '\t- B [1, 3]']);
	assert.equal(b.layout.cols, 3);
	const c = m(['- T #diagram/canvas', '\t- A [1, 1]', '\t- B [1, 6]']);
	assert.equal(c.layout.cols, 6);
	assert.equal(c.blocks[1].slot.col, 5);
	const old = m(['- T #diagram/canvas', '\t- layout: 4 columns', '\t- A [1, 1]', '\t- B [1, 2]']);
	assert.equal(old.layout.cols, 2);
	assert.deepEqual(old.blocks.map((b) => b.text), ['A', 'B']);
	const d = m(['- T #diagram/canvas', '\t- A', '\t- B', '\t- C', '\t- D']);
	assert.equal(d.layout.cols, 2);
});

test('snippet: reads a note body without its frontmatter and re-indents it at the cursor', () => {
	const text = '---\ntags: x\n---\n\n\t- Weekly review #diagram/canvas\n\t\t- Keep [1, 1]\n\n\t\t- Problem [1, 2]\n\n';
	const body = snippetBody(text);
	assert.deepEqual(body, ['- Weekly review #diagram/canvas', '\t- Keep [1, 1]', '', '\t- Problem [1, 2]']);
	assert.equal(snippetKind(body), 'canvas');
	assert.deepEqual(indentSnippet(body, '\t'), ['\t- Weekly review #diagram/canvas', '\t\t- Keep [1, 1]', '', '\t\t- Problem [1, 2]']);
	assert.equal(snippetKind(snippetBody('Some text\n- a')), null);
	assert.deepEqual(snippetBody(''), []);
});

test('snippet: takes a diagram out of a note, dedented, and names its file from the root', () => {
	const lines = ['- Notes', '\t- Launch? #diagram/issue-tree', '\t\t- (+) Demand', '\t\t- (-) Cost', '\t- After'];
	const tool = findTools(lines).tools[0];
	assert.deepEqual(toolSnippet(tool, lines), ['- Launch? #diagram/issue-tree', '\t- (+) Demand', '\t- (-) Cost']);
	assert.equal(snippetFileName('Launch? #diagram/issue-tree'), 'Launch');
	assert.equal(snippetFileName('Revenue [1,800,000 ×] #diagram/kpi-tree'), 'Revenue');
	assert.equal(snippetFileName('a/b: c'), 'a b c');
});

test('lays out a tree so no box overlaps another, even when a parent is taller than its children', () => {
	type Box = { name: string; w: number; h: number; children: Box[] };
	const box = (name: string, h: number, children: Box[] = []): Box => ({ name, w: 100, h, children });
	const tallParent = box('tall parent', 90, [box('only child', 20)]);
	const root = box('root', 20, [box('above', 20), tallParent, box('below', 20)]);
	const spots = layoutTree(root, (n) => n, { pad: 16, hgap: 48, vgap: 10 });

	const all: Box[] = [];
	const walk = (n: Box) => { all.push(n); n.children.forEach(walk); };
	walk(root);
	for (const a of all) for (const b of all) {
		if (a === b) continue;
		const pa = spots.get(a)!, pb = spots.get(b)!;
		const sideBySide = pa.x + a.w <= pb.x || pb.x + b.w <= pa.x;
		const stacked = pa.y + a.h <= pb.y || pb.y + b.h <= pa.y;
		assert.ok(sideBySide || stacked, `${a.name} overlaps ${b.name}`);
	}
	const centerY = (n: Box) => spots.get(n)!.y + n.h / 2;
	assert.equal(centerY(tallParent.children[0]), centerY(tallParent));
	assert.ok(Math.min(...all.map((n) => spots.get(n)!.y)) >= 16);
});

test('lays out a fishbone so wide bone boxes and the head never overlap', () => {
	type Box = { name: string; w: number; h: number; children: Box[] };
	const box = (name: string, w: number, h: number, children: Box[] = []): Box => ({ name, w, h, children });
	const head = box('head', 220, 44, [
		box('wide top', 220, 44, [box('two-line cause', 220, 44)]),
		box('wide bottom', 220, 44),
		box('short top', 50, 24),
		box('wide bottom 2', 220, 44),
	]);
	const { spots } = layoutFishbone(head, (n) => n);
	const all: Box[] = [];
	const walk = (n: Box) => { all.push(n); n.children.forEach(walk); };
	walk(head);
	for (const a of all) for (const b of all) {
		if (a === b) continue;
		const pa = spots.get(a)!, pb = spots.get(b)!;
		const apart = pa.x + a.w <= pb.x || pb.x + b.w <= pa.x || pa.y + a.h <= pb.y || pb.y + b.h <= pa.y;
		assert.ok(apart, `${a.name} overlaps ${b.name}`);
	}
	assert.ok(all.every((n) => spots.get(n)!.x >= 16 && spots.get(n)!.y >= 16));
});

test('keeps a funnel narrow while every label gets a readable width inside its band', () => {
	const labels = [220, 220, 220, 220, 60];
	const { width, labelMax } = funnelWidths(labels);
	labels.forEach((w, i) => {
		assert.ok(labelMax[i] <= funnelBandBottom(width, i, labels.length) + 1e-9, `stage ${i} spills out`);
		assert.ok(Math.min(w, labelMax[i]) >= Math.min(w, 120), `stage ${i} is squeezed below a readable width`);
	});
	assert.ok(funnelWidths([900, 900, 900]).width < 400, 'a long label widens the funnel');
	assert.equal(funnelWidths([100, 80]).width, 260);
});
