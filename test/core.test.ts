import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	findTools, flatten, displayText, buildConceptGraph, splitArrow, joinArrow, nodeAtLine,
	rootEditable, rootContent, parseLine,
} from '../src/core/outline.ts';
import {
	addChild, addSibling, removeNode, removeNodes, moveNode, setContent, computeChange, toTextChange,
	StaleError,
} from '../src/core/edits.ts';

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
	'\t- 必要とする → 水',
	'\t\t- 含む -> [[酸素|O]]',
	'\t- 作る → 酸素',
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
	assert.deepEqual(splitArrow('含む -> X'), { label: '含む', concept: 'X', arrow: '->' });
	assert.equal(joinArrow('', 'X', '→'), '→ X');
	assert.equal(joinArrow('', 'X', ''), 'X');
	assert.equal(joinArrow('作る', 'Y', '->'), '作る -> Y');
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
