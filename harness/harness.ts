import './shim.ts';
import { Diagram } from '../src/diagram.ts';
import { findTools, setHiddenPrefixes } from '../src/core/outline.ts';
setHiddenPrefixes(['💬']);
import { computeChange } from '../src/core/edits.ts';

let text = `- 売上が落ちた理由 #diagram/issue-tree
	- 客数が減った
		- 新規が減った
			- 💬 広告を止めた時期と重なる？
		- 既存が離れた
	- 客単価が下がった
		- 値引きを増やした
		- 高い商品が売れない

- #diagram/concept-map
	- 植物 - (必要とする) -> 水
		- (含む) -> [[酸素|O]]
	- 植物 - (作る) -> 酸素
	- 人口 <- (+) -> 出生数
	- 死亡数 - (-) -> 人口
	- 人口 - (+) -> 死亡数
	- 植物 - (似ている) 動物

- やること #diagram/matrix
	- x: 緊急 → 緊急でない
	- y: 重要 → 重要でない
	- 今すぐやる
		- ポスターの確認
		- 締切が明日の原稿
	- 予定に入れる
		- 英語の練習
	- 任せる
	- やめる
		- SNS を眺める

- 転職先の比較 #diagram/venn
	- A社
		- 給料が高い
		- 都心
	- B社
		- リモート可
	- A社 && B社
		- 裁量が大きい
		- 副業OK

- 学びたいこと #diagram/venn
	- 統計
		- ベイズ
	- 機械学習
		- 深層学習
	- 言語学
		- 統語論
	- 統計 && 機械学習
		- 確率モデル
	- 機械学習 && 言語学
		- 言語モデル
	- 統計 && 機械学習 && 言語学
		- 計量言語学`;

const ta = document.getElementById('src') as HTMLTextAreaElement;
const log = document.getElementById('log')!;
ta.value = text;
const diagrams: Diagram[] = [];
const hosts = [0, 1, 2, 3, 4].map((idx) => {
	const d = new Diagram(document.getElementById('d' + idx)!, {
		apply: (fn) => {
			const old = text.split('\n');
			try {
				const r = fn(old);
				const c = computeChange(old, r.lines);
				log.textContent = 'change: ' + JSON.stringify(c);
				text = r.lines.join('\n');
				ta.value = text;
				renderAll({ idx, select: r.select, edit: r.edit, part: r.part, isNew: r.isNew });
			} catch (e) { log.textContent = 'error: ' + (e as Error).message; }
		},
		onSelectLine: (line) => { log.textContent = 'select line ' + line + ': ' + text.split('\n')[line]; },
		confirm: async (m) => { log.textContent = 'confirm: ' + m; return true; },
	});
	diagrams.push(d);
	return d;
});
function renderAll(p?: any) {
	const lines = text.split('\n');
	const { tools } = findTools(lines);
	tools.forEach((t, i) => diagrams[i]?.render(t, lines, p && p.idx === i ? p : {}));
}
ta.addEventListener('input', () => { text = ta.value; renderAll(); });
renderAll();
(window as any).getText = () => text;
