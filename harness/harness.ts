import './shim.ts';
import { Diagram } from '../src/diagram.ts';
import { findTools, setHiddenPrefixes } from '../src/core/outline.ts';
setHiddenPrefixes(['💬']);
import { computeChange } from '../src/core/edits.ts';
import { setLang, type Lang } from '../src/i18n.ts';
import { allParts, templateLines } from '../src/parts.ts';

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
		- 計量言語学

- マズローの欲求段階 #diagram/pyramid
	- 自己実現
	- 承認
		- 認められたい
	- 社会的欲求
	- 安全
	- 生理的欲求

- Maslow's hierarchy of needs #diagram/pyramid
	- Self-actualization
	- Esteem
	- Love and belonging
	- Safety
	- Physiological needs

- 売上 [×] #diagram/kpi-tree
	- 客数 [+]
		- 新規 [×]
			- 訪問 [6,000]
			- 購入率 [2%]
		- リピーター [380]
	- 客単価 [3,000]

- 利益 [−] [700] #diagram/kpi-tree
	- 売上 [1,000]
	- 費用 [400]

- ビジネスモデル #diagram/canvas
	- キーパートナー [1-2, 1-2]
		- 部品の仕入れ先
	- 主要活動 [1, 3-4]
		- 開発
	- キーリソース [2, 3-4]
		- 技術者
	- 価値提案 [1-2, 5-6]
		- 手作業の時間を減らす
		- 月末の締めが1日で終わる
	- 顧客との関係 [1, 7-8]
		- セルフサービス
	- チャネル [2, 7-8]
		- Web サイト
	- 顧客セグメント [1-2, 9-10]
		- 中小企業
	- コスト構造 [3, 1-5]
		- 人件費
		- サーバー代
	- 収益の流れ [3, 6-10]
		- 月額の利用料

- 貸借対照表 #diagram/canvas
	- 資産 [1-2, 1]
		- 現金 [300]
		- 売掛金 [200]
		- 設備 [500]
	- 負債 [1, 2]
		- 借入金 [400]
		- 買掛金 [100]
	- 純資産 [2, 2]
		- 資本金 [300]
		- 利益剰余金 [200]

- 新しい事業 #diagram/canvas
	- layout: 3 columns
	- 課題 [1, 1-2]
		- 手作業が多い
	- 顧客
		- 経理の担当者
	- 解決策 [2, 1-3]
		- 請求書を自動で読む

- ふりかえり #diagram/canvas
	- Keep [1, 1]
		- 朝の短い打ち合わせ
	- Problem [2, 1]
		- レビューが遅れる
	- Try [1-2, 2]
		- レビューの担当を決める

- 来期の売上 [18,000,000 ×] #diagram/kpi-tree
	- 客数 [+]
		- 新規 [1,000]
		- リピーター
	- 客単価 [3,000]

- 採用の流れ #diagram/stages
	- 応募
		- Web のフォーム
	- 書類選考
	- 面接
		- 2回
		- オンライン可
	- 内定

- 関係者マップ #diagram/positioning
	- x: 関心 低い → 高い
	- y: 影響力 低い → 高い
	- 部長 [8, 9]
	- 経理 [3, 7]
	- 現場のリーダー [9, 4]

- 製品の配分 #diagram/positioning
	- x: 相対シェア 高い → 低い [2, 0]
	- y: 市場成長率 低い → 高い [0, 20]
	- 花形
	- 問題児
	- 金のなる木
	- 負け犬
	- 製品A [1.5, 15, 300]
	- 製品B [0.4, 12, 80]
	- 製品C [1.2, 4, 500]
	- 製品D [0.5, 6, 60]`;
const harnessLang = new URLSearchParams(location.search).get('lang') as Lang | null;
if (harnessLang) {
	setLang(harnessLang);
	text = allParts().map((p) => templateLines(p, '').join('\n')).join('\n\n');
}

const ta = document.getElementById('src') as HTMLTextAreaElement;
const log = document.getElementById('log')!;
ta.value = text;
const diagrams: Diagram[] = [];
const count = findTools(text.split('\n')).tools.length;
const box = document.getElementById('d0')!.parentElement!;
for (let i = box.children.length; i < count; i++) box.createDiv({ attr: { id: 'd' + i } });
const hosts = [...Array(count).keys()].map((idx) => {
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
