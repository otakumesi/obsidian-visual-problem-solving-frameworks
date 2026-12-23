import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	findTools, flatten, displayText, buildConceptGraph, findLoops, stageNumber, stageRates, splitStance, unansweredObjections, parseEdgeLine, formatEdgeLine, renameInLine, nodeAtLine,
	rootEditable, rootContent, parseLine, setHiddenPrefixes, setTagBase, familyOf,
} from '../src/core/outline.ts';
import { matrixModel, axisText, quadrantOf } from '../src/core/matrix.ts';
import {
	addChild, addSibling, removeNode, removeNodes, moveNode, setContent, computeChange, toTextChange,
	StaleError, removeLine,
} from '../src/core/edits.ts';
import { buildProblems } from '../src/core/problems.ts';

// 「💬」で始まる項目（コメント）を図に出さない設定で試す
setHiddenPrefixes(['💬']);

const NOTE = [
	'---',
	'id: X',
	'---',
	'- 売上が落ちた理由 #tool/issue-tree ^root1',
	'\t- 客数が減った',
	'\t\t- 新規が減った',
	'\t\t\t- 💬 コメント',
	'\t\t- 既存が離れた',
	'\t- 客単価が下がった',
	'- 関係ない項目',
	'',
	'- 植物 #tool/concept-map',
	'\t- (必要とする) -> 水',
	'\t\t- (含む) → [[酸素|O]]',
	'\t- 植物 - (作る) -> 酸素',
	'\t- 日光',
];

test('道具の項目と木を見つける。AIのコメントは図に出さない', () => {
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

test('ブロックIDは本文に入らず、書き換えても残る', () => {
	const p = parseLine(NOTE[3]);
	assert.equal(p.blockId, ' ^root1');
	assert.equal(rootEditable(p.content), '売上が落ちた理由');
	const out = setContent(NOTE, 3, NOTE[3], rootContent('売上が落ちた理由（2026Q4）', 'issue-tree'));
	assert.equal(out[3], '- 売上が落ちた理由（2026Q4） #tool/issue-tree ^root1');
});

test('カーソルの行から、いちばん深い項目を見つける', () => {
	const { tools } = findTools(NOTE);
	assert.equal(nodeAtLine(tools[0].root, 6)!.line, 5); // コメントの行 → その親
	assert.equal(nodeAtLine(tools[0].root, 8)!.line, 8);
	assert.equal(nodeAtLine(tools[0].root, 10), null);
});

test('concept map：矢印のことばと、同じ名前の概念をまとめる', () => {
	const { tools } = findTools(NOTE);
	const g = buildConceptGraph(tools[1]);
	assert.deepEqual(g.nodes.map((n) => n.label), ['植物', '水', 'O', '日光']);
	const oxygen = g.nodes.find((n) => n.label === 'O')!;
	assert.deepEqual(oxygen.lines, [13, 14]); // [[酸素|O]] と 酸素 は同じ概念
	assert.deepEqual(g.edges.map((e) => [e.from, e.to, e.label]), [
		['植物', '水', '必要とする'],
		['水', '酸素', '含む'],
		['植物', '酸素', '作る'],
		['植物', '日光', ''],
	]);
});

test('子と兄弟を足す。子は、コメントも含めた木の最後に入る', () => {
	const r = addChild(NOTE, 5, NOTE[5], '');
	assert.equal(r.select, 7); // コメント（6行目）の後ろ
	assert.equal(r.lines[7], '\t\t\t- ');
	const s = addSibling(NOTE, 4, NOTE[4], '新しい');
	assert.equal(s.select, 8);
	assert.equal(s.lines[8], '\t- 新しい');
	assert.equal(s.lines[9], '\t- 客単価が下がった');
	const c = addChild(NOTE, 4, NOTE[4], 'x');
	assert.equal(c.select, 8);
	assert.equal(c.lines[8], '\t\t- x'); // 既存の子の字下げに合わせる
});

test('消すと、子とコメントも一緒に消える', () => {
	const out = removeNode(NOTE, 4, NOTE[4]);
	assert.deepEqual(out.slice(3, 6), ['- 売上が落ちた理由 #tool/issue-tree ^root1', '\t- 客単価が下がった', '- 関係ない項目']);
	const out2 = removeNodes(NOTE, [{ line: 12, expected: NOTE[12] }, { line: 14, expected: NOTE[14] }]);
	assert.deepEqual(out2.slice(11), ['- 植物 #tool/concept-map', '\t- 日光']);
});

test('動かす：子ごと、字下げを付け直して、相手の最後の子へ', () => {
	const r = moveNode(NOTE, 5, NOTE[5], 8, NOTE[8]);
	assert.deepEqual(r.lines.slice(3, 10), [
		'- 売上が落ちた理由 #tool/issue-tree ^root1',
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

test('ノートが変わっていたら、書き換えない', () => {
	assert.throws(() => addChild(NOTE, 4, '\t- 違う行', 'x'), StaleError);
});

test('行の置き換えをエディタの置き換えにしても、同じ結果になる', () => {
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
		removeNode(NOTE, 15, NOTE[15]),          // 末尾の行を消す
		addSibling(NOTE, 15, NOTE[15], '末尾').lines, // 末尾に足す
		removeNode(NOTE, 3, NOTE[3]),
		moveNode(NOTE, 5, NOTE[5], 8, NOTE[8]).lines,
		setContent(NOTE, 0, NOTE[0], 'x'),
	];
	for (const next of cases) assert.equal(apply(NOTE, next), next.join('\n'));
});

test('言語: 自動は Obsidian の表示言語に合わせ、英語にするとメッセージも英語になる', async () => {
	const { resolveLang, setLang } = await import('../src/i18n.ts');
	assert.equal(resolveLang('auto', 'ja'), 'ja');
	assert.equal(resolveLang('auto', 'en'), 'en');
	assert.equal(resolveLang('auto', 'zh-TW'), 'en');
	assert.equal(resolveLang('ja', 'en'), 'ja');
	setLang('en');
	try {
		assert.throws(() => moveNode(NOTE, 4, NOTE[4], 5, NOTE[5]), /into itself/);
	} finally {
		setLang('ja');
	}
});

test('2×2 の表: 軸と4つの枠と項目を読み分ける。5つ目からの枠は図に出さない', () => {
	const lines = [
		'- やること #tool/matrix',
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
	// 枠へ移すと、その枠の最後の子になる（コメントも一緒に動く）
	const r = moveNode(lines, 3, lines[3], 5, lines[5]);
	assert.deepEqual(r.lines.slice(2, 6), ['\t- 今すぐやる', '\t- 予定に入れる', '\t\t- 原稿', '\t\t\t- 💬 コメント']);
});

test('タグの頭を変えられる。変えると、元の #tool/ は印にならない', () => {
	setTagBase('part');
	try {
		const { tools } = findTools(['- 問い #part/issue-tree', '\t- 論点', '- 別 #tool/issue-tree']);
		assert.equal(tools.length, 1);
		assert.equal(rootContent('新しい問い', 'issue-tree'), '新しい問い #part/issue-tree');
		assert.equal(displayText('問い #part/issue-tree'), '問い');
	} finally {
		setTagBase('tool');
	}
});

test('concept map: 線の書き方を読み分ける', () => {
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
		['A - B', null],
		['Foo (bar)', null],
	];
	for (const [line, want] of cases) {
		const e = parseEdgeLine(line);
		assert.deepEqual(e && [e.source, e.label, e.target, e.dir], want, line);
	}
	// 書き戻すと、- と -> だけで書く
	assert.equal(formatEdgeLine(parseEdgeLine('A ← (作る) — B')!), 'A <- (作る) - B');
	assert.equal(formatEdgeLine({ source: '', label: '', target: 'B', dir: 'forward' }), '-> B');
	assert.equal(formatEdgeLine({ source: '', label: '含む', target: 'B', dir: 'forward' }), '(含む) -> B');
	assert.equal(renameInLine('A - (作る) -> B', 0, 'b', 'C'), 'A - (作る) -> C');
});

test('concept map: 入れ子なしで書けて、親が2つの概念も書ける。入れ子は、線の元を省く書き方になる', () => {
	const flat = buildConceptGraph(findTools([
		'- #tool/concept-map',
		'\t- 光合成 - (作る) -> 酸素',
		'\t- 呼吸 - (使う) -> 酸素',
		'\t- 人口 <- (+) -> 出生数',
		'\t- 死亡数 - (-) -> 人口',
	]).tools[0]);
	assert.deepEqual(flat.nodes.map((n) => n.label), ['光合成', '酸素', '呼吸', '人口', '出生数', '死亡数']);
	assert.deepEqual(flat.edges.map((e) => `${e.from}>${e.to}:${e.dir}:${e.sign}`),
		['光合成>酸素:forward:null', '呼吸>酸素:forward:null', '人口>出生数:both:+', '死亡数>人口:forward:-']);
	assert.deepEqual(flat.problems, []);
	// 概念だけを入れ子にした書き方は、親から子への名前なしの線
	const nested = buildConceptGraph(findTools([
		'- #tool/concept-map',
		'\t- 概念',
		'\t\t- 概念3',
		'\t- 概念2',
		'\t\t- 概念3',
		'\t\t- (例) -> 概念4',
	]).tools[0]);
	assert.deepEqual(nested.nodes.map((n) => [n.label, !!n.isTop]), [['概念', true], ['概念3', false], ['概念2', true], ['概念4', false]]);
	assert.deepEqual(nested.edges.map((e) => `${e.from}-${e.label}->${e.to}`), ['概念-->概念3', '概念2-->概念3', '概念2-例->概念4']);
	// 子のない空の根は、根として描く
	const empty = buildConceptGraph(findTools(['- #tool/concept-map']).tools[0]);
	assert.equal(empty.nodes.length, 1);
	assert.equal(empty.nodes[0].isRoot, true);
});

test('書き方の崩れを挙げる（図は描けるところまで描く）', () => {
	const g = findTools([
		'- #tool/concept-map',
		'\t- A - (作る) B',
		'\t- A ->',
		'\t- -> B',
		'\t- A -> B',
		'- 表 #tool/matrix',
		'\t- 1',
		'\t- 2',
		'\t- 3',
		'\t- 4',
		'\t- 5',
	]).tools;
	assert.deepEqual(buildProblems(g[0]).map((p) => [p.line, p.kind]), [[1, 'badLabel'], [2, 'noTarget'], [3, 'noSource']]);
	assert.deepEqual(buildProblems(g[1]).map((p) => [p.line, p.kind]), [[10, 'extraQuadrant']]);
});

test('1行だけ消すと、下の行は1段浅くなって残る。その行へのコメントは一緒に消える', () => {
	const lines = ['- #tool/concept-map', '\t- A', '\t\t- 💬 x', '\t\t- -> B', '\t\t\t- -> C', '\t- D'];
	assert.deepEqual(removeLine(lines, 1, lines[1]), ['- #tool/concept-map', '\t- -> B', '\t\t- -> C', '\t- D']);
});

test('ループを見つけ、強め合う（R）か釣り合う（B）かを決める', () => {
	const loopsOf = (lines: string[]) => {
		const g = buildConceptGraph(findTools(['- #tool/concept-map', ...lines.map((l) => '\t- ' + l)]).tools[0]);
		return findLoops(g).map((l) => `${l.polarity}:${l.nodes.map((k) => g.nodes.find((n) => n.key === k)!.label).join('>')}`);
	};
	assert.deepEqual(loopsOf([
		'人口 - (+) -> 出生数', '出生数 - (+) -> 人口', '人口 - (+) -> 死亡数', '死亡数 - (-) -> 人口',
	]), ['R:人口>出生数', 'B:人口>死亡数']);
	// 符号のない線があれば、種類は決めない。向きなしの線はたどらない。行き止まりはループではない
	assert.deepEqual(loopsOf(['A -> B', 'B - (+) -> C', 'C - (-) -> A', 'C -- D', 'D -> E']), ['null:A>B>C']);
	// 両向きの線1本は、行って戻るだけなのでループにしない。両向きの線3本の輪は1回だけ数える
	assert.deepEqual(loopsOf(['A <-> B']), []);
	assert.deepEqual(loopsOf(['A <-> B', 'B <-> C', 'C <-> A']), ['null:A>B>C']);
	// 3つの輪が重なっていても、それぞれ数える
	assert.deepEqual(loopsOf(['A -> B', 'B -> A', 'B -> C', 'C -> A']), ['null:A>B', 'null:A>B>C']);
});

test('Fishbone は木の1つ。5 Whys は Issue tree のひな形で、1段ずつ深くなる', async () => {
	const { tools } = findTools(['- 売上が落ちた #tool/fishbone', '\t- 人', '\t\t- 新人が多い', '\t- 方法']);
	assert.equal(tools[0].kind, 'fishbone');
	assert.equal(familyOf(tools[0].kind), 'tree');
	const { parts, templateLines } = await import('../src/parts.ts');
	const five = parts().find((p) => p.id === 'five-whys')!;
	assert.equal(five.kind, 'issue-tree');
	assert.deepEqual(templateLines(five, '').map((l) => l.match(/^\t*/)![0].length), [0, 1, 2, 3, 4, 5]);
	assert.deepEqual(parts().map((p) => p.id),
		['issue-tree', 'five-whys', 'argument-map', 'concept-map', 'causal-loop', 'fishbone', 'funnel', 'circles', 'cycle', 'matrix', 'eisenhower', 'impact-effort', 'swot']);
});

test('Argument map: (+) と (-) を読み、反論への反論がない反論を、答えていない反論として挙げる', () => {
	assert.deepEqual(splitStance('(+) 生産性が上がる'), { stance: '+', prefix: '(+) ', text: '生産性が上がる' });
	assert.deepEqual(splitStance('（+）全角は印にしない').stance, null);
	assert.equal(splitStance('(−)マイナス記号').stance, '-');
	const { tools } = findTools([
		'- 週4日勤務にすべき #tool/issue-tree',
		'\t- (+) 生産性が上がった例がある',
		'\t\t- (-) 業種が限られている',
		'\t\t\t- (-) 事務職なら当てはまる',
		'\t- (-) 顧客対応が手薄になる',
		'\t\t- (+) 交代で休めば済む',
		'\t- (-) 給与はどうするのか',
		'\t\t- 💬 コメント',
	]);
	assert.deepEqual(unansweredObjections(tools[0]).map((n) => n.line), [3, 4, 6]);
});

test('漏斗: 段の最後の数を読み、前の段から残った割合を出す', () => {
	assert.equal(stageNumber('検索で見つかった 1,000 件'), 1000);
	assert.equal(stageNumber('2025年の論文 120'), 120);
	assert.equal(stageNumber('数のない段'), null);
	assert.deepEqual(stageRates(['見つかった 1000', '抄録 120', '数なし', '本文 25']), [null, 0.12, null, null]);
});

test('設定で外したパーツは、メニューに出さない', async () => {
	const { parts, allParts, setHiddenParts } = await import('../src/parts.ts');
	setHiddenParts(['swot', 'funnel']);
	assert.ok(!parts().some((p) => p.id === 'swot' || p.id === 'funnel'));
	assert.equal(allParts().length - parts().length, 2);
	setHiddenParts([]);
	assert.equal(parts().length, allParts().length);
});

test('パーツの並びを設定で変えられる。設定にない（新しく足した）パーツは後ろに既定の順で', async () => {
	const { allParts, setPartOrder, defaultPartIds } = await import('../src/parts.ts');
	setPartOrder(['swot', 'issue-tree']);
	const ids = allParts().map((p) => p.id);
	assert.deepEqual(ids.slice(0, 3), ['swot', 'issue-tree', 'five-whys']);
	assert.equal(ids.length, defaultPartIds().length);
	setPartOrder([]);
	assert.deepEqual(allParts().map((p) => p.id), defaultPartIds());
});
