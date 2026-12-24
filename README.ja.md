# Visual Problem-Solving Frameworks（Obsidian プラグイン）

[English](README.md) | 日本語

箇条書きに `#diagram/issue-tree` のようなタグを付けると、ノートの中でそのまま図になる Obsidian プラグイン。Issue tree・Fishbone（特性要因図）・Funnel（漏斗）・Concentric circles（同心円）・Cycle（循環図）・Concept map（因果ループ図にもなる）・2×2 matrix・Venn diagram（ベン図）を描ける。

図の項目はクリックやキーで直せて、直すと元の箇条書きが書き換わる。ノートに残るのは箇条書きだけで、図はそれを描いたもの。プラグインを外しても、ノートはふつうの箇条書きとして読める。

パソコンでもスマホでも動く（Obsidian 1.13 以降）。

たとえば、ノートにこう書くと

```
- Launch in Japan? #diagram/issue-tree
  - (+) Strong demand in user surveys
    - (-) The sample was small
      - (-) A larger study agreed
  - (+) A local partner is ready
  - (-) Localization costs are high
  - (-) Strict data rules
    - (-) We already meet them
```

こう描かれる。`(+)` は根拠、`(-)` は反論の印で、まだ誰も答えていない反論は図の上に出る。

![Issue tree](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/issue-tree.png)

## ほかの図

**Concept map**：因果ループ図として。R は強め合うループ、B は釣り合うループ

```
- #diagram/concept-map
  - Customers - (+) -> Word of mouth
  - Word of mouth - (+) -> Customers
  - Customers - (+) -> Support load
  - Support load - (-) -> Service quality
  - Service quality - (+) -> Customers
```

![Concept map](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/concept-map.png)

**Fishbone**

```
- Late deliveries #diagram/fishbone
  - People
    - New drivers
      - Short training
  - Process
    - Manual route planning
  - Equipment
    - Old trucks
  - Environment
    - Traffic at peak hours
```

![Fishbone](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/fishbone.png)

**Funnel**：段ごとに、前の段から残った割合を出す

```
- Signup funnel #diagram/funnel
  - Visited the site 10000
  - Started signing up 1800
  - Finished signing up 900
  - Active after a week 400
```

![Funnel](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/funnel.png)

**2×2 matrix**（Eisenhower）

```
- This week #diagram/matrix
  - x: Urgent → Not urgent
  - y: Important → Not important
  - Do
    - Fix the payment bug
    - Reply to the investor
  - Schedule
    - Plan the Q3 roadmap
    - Write the hiring guide
  - Delegate
    - Book the venue
  - Delete
    - Reformat old slides
```

![2×2 matrix](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/matrix.png)

**Venn diagram**（ベン図）：2つの選択肢を比べる。両方に当てはまる項目は重なりに入れる

```
- Job offers #diagram/venn
  - Company A
    - Higher pay
    - Near home
  - Company B
    - Remote work
    - Four-day week
  - Company A && Company B
    - Great product
    - Good team
```

![Venn diagram](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/venn.png)

画像は英語の設定で撮ったもの。箇条書きの例も、画像に合わせて英語で書いている。

## 書き方

```
- 売上が落ちた理由 #diagram/issue-tree
  - 客数が減った
    - 新規が減った
  - 客単価が下がった

- 売上が落ちた #diagram/fishbone   ← Fishbone（特性要因図）。根が魚の頭
  - 人                         ← 子が大きな骨。上と下に交互に並ぶ
    - 新人が多い             ← 孫が、骨に付く原因
      - 研修が年に1回だけ  ← さらに下は、その原因の下に付く
  - 方法
  - 道具

- 文献の絞り込み #diagram/funnel     ← 漏斗。子が上から下への段
  - 検索で見つかった 1000      ← 段に数を書くと、前の段から残った割合（↓ 12%）を出す
    - データベース: Scopus   ← 孫は、段の横に並ぶ
  - 抄録で残った 120
  - 本文で残った 25

- 自分にできること #diagram/circles  ← 同心円。子が内側から外側への輪
  - 変えられる
    - 自分の行動             ← 孫は、その輪の中に置く
  - 影響できる
  - 変えられない

- PDCA #diagram/cycle               ← 循環図。根が真ん中の題名
  - 計画                       ← 子が12時から時計回りに並び、最後から最初へ戻る
    - 目標を決める           ← 孫は、手順の外側に添える
  - 実行
  - 評価
  - 改善

- #diagram/concept-map              ← 1行に1本の線
  - 光合成 - (作る) -> 酸素
  - 呼吸 - (使う) -> 酸素         ← 同じ名前は同じ概念。酸素には親が2つある
  - 植物 -> 日光                  ← 関係の名前なし
  - 捕食者 <- (食べる) - 獲物     ← 後ろ向き（獲物 → 捕食者）
  - 猫 <- (好き) -> 犬            ← 両向き。A <-> B でもよい
  - 海 - (接する) - 陸            ← 向きなし。A -- B でもよい
  - 植物                          ← まだ線のない概念

- #diagram/concept-map              ← 因果ループ図：関係が + か - なら、符号として描く
  - 人口 - (+) -> 出生数
  - 出生数 - (+) -> 人口
  - 死亡数 - (-) -> 人口

- やること #diagram/matrix
  - x: 緊急 → 緊急でない    ← 軸の名前（なくてもよい）
  - y: 重要 → 重要でない
  - 今すぐやる              ← 残りの子の先頭4つが、左上・右上・左下・右下の枠
    - ポスターの確認      ← 枠の子が、その枠に入る項目
  - 予定に入れる
  - 任せる
  - やめる

- 転職先の比較 #diagram/venn    ← 子が2つか3つの集合と、その重なり
  - A社
    - 給料が高い            ← 集合の下の項目は、その集合だけに入る
  - B社
    - リモート可
  - A社 && B社
    - 裁量が大きい          ← 重なりは、集合の名前を && でつなぐ
```

`#diagram/logic-tree` と書いても、Issue tree と同じに描く（ロジックツリーの呼び名に合わせた別名）。

ベン図の重なりは、`&&` の代わりに `∩` でつないでもよい（前後に空白を入れる。全角の `＆＆` でもよい）。集合の名前に `&` や `＆` が入っていてもよい（`R&D`、`研究 ＆ 開発` など）。

入れ子にしなくても書ける。入れ子にすると、下の行では線を出す側の概念を書かずに済む（親の概念から線が出る）：`- 水` の下に `- (含む) -> 酸素` か `-> 酸素`、名前のない線なら `- 酸素` だけ。矢印は `→ ← ↔ —` でもよく、括弧は全角の `（ ）` でもよい。図の側で書き足した行は、どのキーボードでも打ちやすい `-`、`->`、`( )` で書かれる。

差し込みの一覧には、5 Whys のひな形（「なぜ？」ごとに1段深くなる Issue tree）、因果ループ図のひな形、Blank 2×2 matrix（名前のない4つの枠）と、型として Eisenhower matrix・Impact–effort matrix・SWOT analysis もある。ベン図には、2つの集合と重なりのひな形と、3つの集合のひな形、型として 3C analysis（顧客・競合・自社。`顧客 && 自社` が、顧客が求めていて競合にはない強み）がある。

- 設定に書いた言葉で始まる項目は、図に出さない。他の人やツールが付けたコメントなど、箇条書きには残したいが図には要らない行に使う（たとえば `💬` で始まる項目）。箇条書きには残り、項目を動かすと一緒に動く
- 行末の `^abc123`（ブロックID）は、書き換えても残る

## 差し込む

- 空の項目（`- ` だけの行）にカーソルを置くと、行の右端に「+」が出る。押すとフレームワークを選べる
- `/` のあとに `framework` や `insert` と打つと、フレームワークのコマンドが出る（Obsidian の / コマンドを使う。コマンド名は言語の設定によらず英語）
- 項目の中で ` #diagram/` と打つと、種類の候補が出る。子がなければ、ひな形の子も足す

「+」かコマンドで差し込むと、すぐ図になり、いちばん上の項目（根）をそのまま書き始められる。

## 見る場所

- **編集画面の中**：項目にカーソルを置いてコマンド「Toggle diagram / bullets」を実行するか（キーは 設定 → ホットキー で割り当てる。最初は何も割り当てていない）、`#diagram/…` の行の右端のアイコンを押すと、その項目と下の行がその場で図になる。図の「箇条書きに戻す」で戻る。図にした状態は、Obsidian を開いているあいだノートごとに覚える
- **閲覧モード・ホバーのプレビュー**：その場で図になる。「箇条書きで見る／図で見る」で切り替える
- **横のペイン**（コマンド「Open diagram pane」）：開いているノートの図。箇条書きを書くと図が変わり、図の項目を押すとエディタのカーソルがその行へ動く。自分で開くまでは出ない

## 設定

- **図に出さない項目**：この言葉で始まる項目は、下の行ごと図に出さない。1行に1つ。最初は空
- **入力の補助**：邪魔なものは消せる。どれも最初はオン
  - **タグを補完する**：箇条書きの行で `#diagram/` と打つと、差し込めるフレームワークの一覧を出す。消すと、Obsidian のふつうのタグの補完が出る
  - **空の行に + ボタンを出す**：中身のない箇条書きの行の右に、フレームワークのメニューを開く `+` ボタンを出す。消しても、`/` のコマンドで差し込める
  - **タグの行に図のアイコンを出す**：`#diagram/…` の行の右端に、押すと図になるアイコンを出す。消しても、コマンド「Toggle diagram / bullets」で図にできる
- **メニューに出すフレームワーク**：`+` のメニュー・`/` のコマンド・`#diagram/` の補完に出すフレームワークを、オンとオフで選ぶ。ドラッグで並びも変えられる（「並びを戻す」のボタンで、種類のすぐ後ろにそのひな形が続く最初の並びに戻る）。外しても、すでに書いた図はそのまま描く
- **タグの頭**：フレームワークの印のタグ。最初の `diagram` なら `#diagram/issue-tree` のように書く。すでに使っているタグとぶつかるときは変える
- **言語**：自動（Obsidian の表示言語に合わせる）・English・日本語。図・ボタン・お知らせの言葉が変わる（開いている図は、描き直したときに変わる）。コマンド名は英語のまま

## 図での操作

| 操作 | 木の形の図（Issue tree・Fishbone・Funnel・Concentric circles・Cycle） | Concept map |
|---|---|---|
| クリック | 選ぶ（横のペインでは、エディタのカーソルも動く） | 同じ |
| Tab / Enter | 子を足す / 兄弟を足す | その概念から線を足す / 次の行を足す |
| F2・ダブルクリック | 書き換える | 概念を書き換える（同じ概念の全部の行） |
| 関係の名前をダブルクリック | — | 関係の名前を書き換える |
| Del | 子ごと消す | その概念を書いた行と、つながる線の行を消す（下の行は残る） |
| ドラッグして別の項目へ | その下へ動かす | 線でつなぐ（`元 -> 先` の1行を足す） |
| 矢印キー | 箇条書きの並びでたどる | 同じ |

2×2 matrix では、枠で Tab を押すとその枠に項目を足し、項目で Tab か Enter を押すと次の項目を足す。項目を別の枠へドラッグすると、その枠へ移る。

ベン図では、集合か重なりで Tab を押すとそこに項目を足し、題名で Tab を押すと集合を足す（3つまで）。まだ行のない重なりに項目を足すときは、その重なりをタップして「＋項目」を押す。「A && B」の行と項目を一緒に足す。項目を別の領域へドラッグするか、「移す」を押してから領域をタップすると、その領域へ移る。まだ行のない重なりへ移すと、「A && B」の行を足す。集合の名前を書き換えると、重なりの中の名前も書き換わる。

項目をクリックかタップすると、横に小さな操作の吹き出しが出る。子や次の項目を足す（Concept map では線や次の行を足す）・書き換える・移す（Concept map ではつなぐ）・消す、から選べる。移すときは「移す」を押してから、移す先の親・概念・枠をクリックかタップする。スマホやタブレットでは、これで書き換える（スワイプは、いつもどおり図を動かす）。マウスなら、ドラッグでも動かせる。

[Outliner](https://github.com/vslinko/obsidian-outliner) プラグインと合わせると便利。箇条書きの側で、項目を子ごと上下に動かす・字下げを変える・枝を折りたたむ、が楽になる。図は箇条書きから描くので、直すたびに描き直される。

### 根拠と反論（Argument map）

Issue tree で、項目の頭に `(+)` と書くと根拠、`(-)` と書くと反論になる（全角の `（＋）` `（－）` でもよい）。根拠には青、反論には赤の印が付く。主張への反論のうち、下に `(-)`（反論への反論）がないものは、まだ答えていない反論として点線で囲み、図の上の帯に一覧で出す。反論への反論は主張の味方なので、それ自体は一覧に出ない。図で名前を書き換えても、印は残る。差し込みの一覧に「Argument map」のひな形がある。

```
- 週4日勤務にすべき #diagram/issue-tree
  - (+) 生産性が上がった例がある
    - (-) 業種が限られている        ← 答えていない反論
  - (-) 顧客対応が手薄になる
    - (-) 交代制で補える          ← 反論への反論なので、上の反論は答えてある
```

### ループ

図は、矢印をたどって元の概念に戻る道（ループ）を見つける。両向きの線はどちら向きにもたどり、向きなしの線はたどらない。ループの真ん中に印を置く：

- **R1・R2…** 強め合うループ。全部の線に符号があり、`-` が偶数本
- **B1・B2…** 釣り合うループ。全部の線に符号があり、`-` が奇数本
- **↻1・↻2…** 符号のない線を含むループ

印にマウスを乗せると、そのループの線と概念が目立つ。押すと、目立たせたままになる。印は30個まで。

### ノートをまたいだ概念

概念を `[[酸素]]` や `[[酸素|O2]]` のようにリンクだけで書くと、同じノートへリンクしている concept map のあいだで、同じ概念になる。concept map の上の **他のノート** を押すと、他のノートの concept map がその概念に引いている線も描く。その線と箱は点線で、ここでは書き換えられない。押すと、書いてあるノートのその行を開く。描くのは、共通の概念に触れている線だけで、他の図の残りは描かない。

そのため、**他のノート** がオンのあいだだけ、Vault の中で concept map のタグが付いたノートを読む。読んだものは Vault の外に出さない（このプラグインは、ネットにつながない）。

### 書き方が崩れているとき

図は描けるところまで描き、図の上の帯に、直す行と理由を一覧で出す。押すと、その行へ移る。見つけるのは、読めない関係の書き方（`A - (作る) B`。行全体が1つの概念になる）、元か先のない矢印、2×2 matrix の5つ目からの枠、ベン図の4つ目からの集合、この図の集合を2つか3つ指していない重なり。

エディタが開いていれば、エディタの書き換えとして入るので Cmd+Z で戻せる（編集画面の中の図にフォーカスがあるときも効く）。

## 動く環境

Obsidian 1.13 以降の、パソコンとスマホで動く。バージョン 0.1.3 からは、設定を Obsidian 1.13 で入った仕組みで作っているので、設定の検索にも出る。Obsidian 1.8.7〜1.12 では、そこで動くバージョン 0.1.2 が自動で入る。

## AI エージェント向け

このリポジトリには、エージェントのスキル [`skills/visual-problem-solving-frameworks/`](skills/visual-problem-solving-frameworks/SKILL.md) が入っている。`SKILL.md` の形のスキルを読む AI エージェント（Claude Code・Codex・Gemini CLI・Cursor・GitHub Copilot など）に入れると、エージェントがノートを書くときにこの図を使えるようになる。構造があるとわかりやすい箇所や頼まれたときに小さな図を足したり、ノートにある図を読んで直したりする。ノートをこのプラグインと同じ仕組みで読んで、図の組み立てと直すべき行を出すチェック用のスクリプトも付いている。スクリプトに要るのは Node.js 18 以降だけ:

```
node skills/visual-problem-solving-frameworks/scripts/check.mjs path/to/note.md
```

[skills](https://github.com/vercel-labs/skills) の CLI（Node.js 22.20 以降）で入れるなら、Vault のフォルダで次を実行する。Vault の中で作業するエージェントが、このスキルを使うようになる:

```
cd path/to/your/vault
npx skills add otakumesi/obsidian-visual-problem-solving-frameworks
```

入れるエージェントは `-a claude-code`（や `codex`・`cursor` など）で選べる。`-g` を付けると、この Vault だけでなく、どのフォルダでも使えるように入る。新しい版にするときは `npx skills update`。

手で入れるときは、`skills/visual-problem-solving-frameworks` のフォルダを、エージェントのスキルのフォルダにコピーする。たとえば Claude Code なら `~/.claude/skills/`、共通の `.agents/skills/` を読むエージェントならプロジェクトの `.agents/skills/`。置き場所はエージェントごとに違うので、それぞれの説明を確かめる。スキルを読まないエージェントには、`AGENTS.md` などに `SKILL.md` の場所を書いておく。

## 要望と貢献

欲しい図やフレームワーク、うまく動かないところがあれば、[Issue](https://github.com/otakumesi/obsidian-visual-problem-solving-frameworks/issues) で気軽に知らせてほしい。どんな場面で使いたいか、箇条書きでどう書けるとうれしいかが添えてあると助かる。Pull request も歓迎。作るときは、AI エージェント（Claude Code や Codex など）にまずリポジトリを読ませて、基本的にはエージェントに書かせるのをおすすめする。コードの配置と確かめることは `AGENTS.md` にまとめてある（Claude Code は `CLAUDE.md` から読む）。出す前に、下の「ビルドとテスト」にある `npm test` と `npm run typecheck` が通ることを確かめてほしい。

## ビルドとテスト

```
npm run dev        # dist/ にソースマップ付きでビルドし、変更があるたびにビルドし直す
npm run build      # 公開用（圧縮）の main.js・manifest.json・styles.css を dist/ にビルドする
npm run build:skill  # スキルのチェック用スクリプト（skills/…/scripts/check.mjs）を tools/check.ts からビルドし直す。npm run build でもビルドされる
npm test           # 書き換えの関数のテスト
npm run typecheck
```

公開するときは `npm version patch`（か minor・major）を実行してタグを push する。GitHub Actions がビルドして、Release の下書きを作る。

`harness/index.html` は、Obsidian なしで図だけを試せるページ。`npm run harness` で作り、`python3 -m http.server` で開く。
