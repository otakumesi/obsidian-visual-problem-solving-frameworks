# Visual Problem-Solving Frameworks（Obsidian プラグイン）

[English](README.md) | 日本語 | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [한국어](README.ko.md)

箇条書きに `#diagram/issue-tree` のようなタグを付けると、ノートの中でそのまま図になる Obsidian プラグイン。Issue tree・KPI tree・Fishbone（特性要因図）・2×2 matrix・Positioning map（ポジショニングマップ）・Venn diagram（ベン図）・Canvas（ビジネスモデルキャンバスなど）・Stages（段階の図）・Funnel（漏斗）・Cycle（循環図）・Pyramid（ピラミッド）・Concentric circles（同心円）・Concept map（因果ループ図にもなる）を描ける。

図の項目はクリックやキー操作で編集でき、編集すると元の箇条書きが書き換わる。ノートに保存されるのは箇条書きだけで、図はそれを描画したもの。プラグインを外しても、ノートはふつうの箇条書きとして読める。

![箇条書きを書くと横に図ができ、図の上で項目を足すと箇条書きにも行が増える](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo-ja.gif)

パソコンでもスマホでも動く（Obsidian 1.13 以降）。[コミュニティプラグインのページ](https://community.obsidian.md/plugins/visual-problem-solving-frameworks)か、Obsidian の 設定 → コミュニティプラグイン → 閲覧 で「Visual Problem-Solving Frameworks」を検索してインストールする。

## 図の種類

### 分解する

**Issue tree**：問いを分解する。`(+)` は根拠、`(-)` は反論の印で、未回答の反論は図の上部に表示される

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

![Issue tree](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/issue-tree.png)

**KPI tree**：子の数から親の数を計算する。`[×]` は子を掛け、`[+]` は子を足す

```
- Revenue [×] #diagram/kpi-tree
  - Customers [+]
    - New [×]
      - Visits [6,000]
      - Conversion rate [2%]
    - Returning [380]
  - Average order value [3,000]
```

![KPI tree](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/kpi-tree.png)

画像は英語の表示設定で撮影したもの。箇条書きの例も、画像に合わせて英語で書いている。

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

### 比べる・位置づける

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

**Positioning map**（ポジショニングマップ）：成長率とシェアで製品を置く（PPM）。点は「名前 [x, y]」と書き、3つ目の数は円の大きさになる

```
- Product portfolio #diagram/positioning
  - x: Relative market share high → low [2, 0]
  - y: Market growth % low → high [0, 20]
  - Stars
  - Question marks
  - Cash cows
  - Dogs
  - Product A [1.5, 15, 300]
  - Product B [0.4, 12, 80]
  - Product C [1.2, 4, 500]
  - Product D [0.5, 6, 60]
```

![Positioning map](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/positioning.png)

**Venn diagram**（ベン図）：2つの選択肢を比較する。両方に当てはまる項目は重なりに置く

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

**Canvas**（キャンバス）：ビジネスモデルキャンバスの例。箱の名前の末尾に、置く場所を `[行, 列]` で書く。`[1-2, 5-6]` のように範囲で書くと、複数のマスにまたがる。角括弧で書いた金額は、箱ごとに合計する

```
- Coffee subscription #diagram/canvas
  - Key partners [1-2, 1-2]
    - Local roasters
    - Delivery service
  - Key activities [1, 3-4]
    - Picking beans
  - Key resources [2, 3-4]
    - Roaster network
  - Value propositions [1-2, 5-6]
    - Fresh beans every month
    - No need to choose
  - Customer relationships [1, 7-8]
    - Taste survey
  - Channels [2, 7-8]
    - Website
    - Social media
  - Customer segments [1-2, 9-10]
    - Home coffee fans
  - Cost structure [3, 1-5]
    - Beans [1,200]
    - Shipping [600]
  - Revenue streams [3, 6-10]
    - Monthly plan [2,400]
    - Gift boxes [300]
```

![Canvas](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/canvas.png)

### 順番と流れ

**Stages**（段階の図）：段階を左から右へ順に並べる

```
- Hiring #diagram/stages
  - Apply
    - Online form
  - Screen
    - Résumé review
  - Interview
    - Two rounds
  - Offer
```

![Stages](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/stages.png)

**Funnel**：各段に、前の段からの通過率を表示する

```
- Signup funnel #diagram/funnel
  - Visited the site [10000]
  - Started signing up [1800]
  - Finished signing up [900]
  - Active after a week [400]
```

![Funnel](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/funnel.png)

### 層

**Pyramid**（ピラミッド）：狭い頂上から広い底辺へ段を積む

```
- Maslow's hierarchy of needs #diagram/pyramid
  - Self-actualization
  - Esteem
    - Respect from others
  - Love and belonging
  - Safety
  - Physiological needs
```

![Pyramid](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/pyramid.png)

### つながり

**Concept map**：因果ループ図として。R は強化ループ、B はバランスループ

```
- #diagram/concept-map
  - Customers - (+) -> Word of mouth
  - Word of mouth - (+) -> Customers
  - Customers - (+) -> Support load
  - Support load - (-) -> Service quality
  - Service quality - (+) -> Customers
```

![Concept map](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/concept-map.png)

## 書き方

```
- 売上が落ちた理由 #diagram/issue-tree
  - 客数が減った
    - 新規が減った
  - 客単価が下がった

- 売上 [×] #diagram/kpi-tree
  - 客数 [+]
    - 新規 [120]
    - リピーター [380]
  - 客単価 [3,000]

- 売上 [1,800,000 ×] #diagram/kpi-tree   ← 演算子の前に目標の数を書く
  - 客数 [500]
  - 客単価                      ← 値のない子が1つだけなら、目標に要る数（3,600）を出す

- 売上が落ちた #diagram/fishbone   ← Fishbone（特性要因図）。根が魚の頭
  - 人                         ← 子が大骨。上と下に交互に並ぶ
    - 新人が多い             ← 孫が、大骨に付く原因（中骨）
      - 研修が年に1回だけ  ← さらに下は、その原因に付く（小骨）
  - 方法
  - 道具

- やること #diagram/matrix
  - x: 緊急 → 緊急でない    ← 軸のラベル（省略可）
  - y: 重要 → 重要でない
  - 今すぐやる              ← 残りの子の先頭4つが、左上・右上・左下・右下の象限
    - ポスターの確認      ← 象限の子が、その象限の項目
  - 予定に入れる
  - 任せる
  - やめる

- 関係者 #diagram/positioning    ← 軸のラベル（省略可）の末尾に、範囲 [始め, 終わり] も書ける
  - x: 関心 低い → 高い [0, 10]
  - y: 影響力 低い → 高い [0, 10]
  - 満足を保つ              ← 数のない子が、左上・右上・左下・右下の四隅の名前
  - 密に連携する
  - 様子を見る
  - 情報を伝える            ← この下が点。[x, y] の位置に置き、3つ目の数は円の大きさ
  - スポンサー [8, 9]
  - 経理 [3, 7, 120]

- 転職先の比較 #diagram/venn    ← 子が2つか3つの集合と、その重なり
  - A社
    - 給料が高い            ← 集合の下の項目は、その集合だけに入る
  - B社
    - リモート可
  - A社 && B社
    - 裁量が大きい          ← 重なりは、集合の名前を && でつなぐ

- ふりかえり #diagram/canvas    ← キャンバス。子がマス目に並ぶ箱
  - Keep [1, 1]              ← [行, 列]：箱を置く場所
    - 朝の短い打ち合わせ    ← 孫は、箱の中の項目
  - Problem [2, 1]
  - Try [1-2, 2]             ← 範囲で書くと、複数のマスにまたがる（2列目の1〜2行目）

- 採用の流れ #diagram/stages         ← 段階の図。子が段階で、矢羽根の形で左から右へ並ぶ
  - 応募
    - Web のフォーム         ← 孫は、段階の下に並べる
  - 書類選考
  - 面接
  - 内定

- 文献の絞り込み #diagram/funnel     ← 漏斗。子が上から下への段
  - 検索で見つかった [1000]    ← 段に [数] を書くと、前の段からの通過率（↓ 12%）を表示する。括弧のない数（年など）は名前の一部
    - データベース: Scopus   ← 孫は、段の横に並ぶ
  - 抄録で残った [120]
  - 本文で残った [25]

- PDCA #diagram/cycle               ← 循環図。根が中央のタイトル
  - 計画                       ← 子が12時から時計回りに並び、最後から最初へ戻る
    - 目標を決める           ← 孫は、手順の外側に添える
  - 実行
  - 評価
  - 改善

- マズローの欲求段階 #diagram/pyramid  ← ピラミッド。子が、狭い頂上から底辺への段
  - 自己実現
  - 承認
    - 他人から認められる     ← 孫は、段の横に並ぶ
  - 社会的欲求
  - 安全
  - 生理的欲求

- 自分にできること #diagram/circles  ← 同心円。子が内側から外側への輪
  - 変えられる
    - 自分の行動             ← 孫は、その輪の中に置く
  - 影響できる
  - 変えられない

- #diagram/concept-map              ← 1行に1本の線
  - 光合成 - (作る) -> 酸素
  - 呼吸 - (使う) -> 酸素         ← 同じ名前は同じ概念。酸素には親が2つある
  - 植物 -> 日光                  ← 関係のラベルなし
  - 捕食者 <- (食べる) - 獲物     ← 逆向き（獲物 → 捕食者）
  - 猫 <- (好き) -> 犬            ← 双方向。A <-> B でもよい
  - 海 - (接する) - 陸            ← 向きなし。A -- B でもよい
  - 植物                          ← まだ線のない概念

- #diagram/concept-map              ← 因果ループ図：関係が + か - なら、符号として描く
  - 人口 - (+) -> 出生数
  - 出生数 - (+) -> 人口
  - 死亡数 - (-) -> 人口
```

KPI tree（ドライバーツリーとも呼ぶ。上の2つ目の例）では、項目の末尾に `[6,000]` や `[2%]` のように数を書く。末尾が `[×]`・`[+]`・`[−]`・`[÷]` の親は、子から書いた順に計算する。`[−]` と `[÷]` は、最初の子から残りの子を引く、または割る（`[*]`・`[x]`・`[-]`・`[/]` とも書ける）。計算した数は名前の下に、演算子は2つ目以降の子の前に出るので、枝が式として読める。上の例では、客数 = 500、売上 = 1,500,000 と出る。親にも、実績や目標の数を、演算子の前に書いてよい：`[18,000,000 ×]`（`[18,000,000] [×]` とも書ける）。子の数がそろうまでは、書いた数を表示する。数のない子が1つだけなら、その子に、目標に届くのに要る数を表示する。なので、目標の数から始めて分解していける。子の数がそろったあと、計算した数と1%より大きくずれると、両方を表示し、その行を記法の誤りとして挙げる。`[=1,500,000 ×]` のように `=` を付けた数は、計算した数のメモで、プラグインは読み飛ばす。

ポジショニングマップでは、x が大きいほど右、y が大きいほど上に置く。軸の行の末尾に `[始め, 終わり]` と書くと、その軸の範囲を決められる。始めが左端か下端になるので、`[2, 0]` と書くと大きい値が左に来る。範囲を書かなければ、0 から、いちばん大きい値より上のきりのよい数までになる。範囲の真ん中に破線を引いて、四つに分ける。点は全角の `［ ］` と `，` や `、` で書いてもよい。

ベン図の重なりは、`&&` の代わりに `∩` でつないでもよい（前後に空白を入れる。全角の `＆＆` でもよい）。集合の名前に `&` や `＆` が含まれていてもよい（`R&D`、`研究 ＆ 開発` など）。

キャンバスの行と列は、左上を1として数える。場所を書いていない箱は、次に空いているマスに入る。どの箱にも場所がなければ、ふつうのマス目に並べる。キャンバスの幅は、いちばん右の箱までで、すき間は空いたまま残る。`現金 [300]` のように末尾に角括弧で金額を書いた項目は、その箱の合計に入る。場所は全角の `［ ］` と `，` や `、` で書いてもよい。

入れ子にしなくても書ける。入れ子にすると、下の行では線の始点の概念を省略できる（親の概念が始点になる）：`- 水` の下に `- (含む) -> 酸素` か `-> 酸素`、ラベルなしの線なら `- 酸素` だけ。矢印は `→ ← ↔ —` でもよく、括弧は全角の `（ ）` でもよい。図の側で追加した行は、どのキーボードでも打ちやすい `-`、`->`、`( )` で書かれる。

Pyramid のテンプレートはマズローの欲求段階、KPI tree のテンプレートは売上を客数と客単価に分けたもの。挿入メニューには、5 Whys のテンプレート（「なぜ？」ごとに1段深くなる Issue tree）、因果ループ図のテンプレート、OODA loop（観察・状況判断・意思決定・行動の循環図）、Marketing funnel（認知・興味・検討・購入・継続）、AARRR funnel、Golden circle（なぜ・どうやって・何を の同心円）、Blank 2×2 matrix（名前のない4つの象限）、Eisenhower matrix・Impact–effort matrix・SWOT analysis・Ansoff matrix もある。ベン図には、2つの集合と重なりのテンプレート、3つの集合のテンプレート、3C analysis（顧客・競合・自社。`顧客 && 自社` が、顧客が求めていて競合にはない強み）がある。ポジショニングマップには、空のテンプレートと、Stakeholder map（関心と影響力）・Risk map（起こりやすさと影響。1〜5）・Growth–share matrix（PPM。相対シェアと市場成長率で置き、売上を円の大きさにする。四隅は花形・問題児・金のなる木・負け犬）がある。キャンバスには、空のキャンバスのテンプレートと、Business model canvas・Lean canvas・Balance sheet（資産・負債・純資産。金額つき）・KPT（ふりかえりの Keep・Problem・Try）がある。

- 設定に書いた言葉で始まる項目は、図に表示しない。他の人やツールが付けたコメントなど、箇条書きには残したいが図には不要な行に使う（たとえば `💬` で始まる項目）。箇条書きには残り、項目を移動すると一緒に移動する
- 行末の `^abc123`（ブロックID）は、編集しても保持される

## 挿入

- 空の項目（`- ` だけの行）にカーソルを置くと、行の右端に「+」が表示される。押すとフレームワークを選択できる
- `/` のあとに `framework` や `insert` と打つと、フレームワークのコマンドが表示される（Obsidian の / コマンドを使う。コマンド名は言語の設定によらず英語）
- 項目の中で ` #diagram/` と打つと、種類の候補が表示される。子がなければ、テンプレートの子も追加する

「+」かコマンドで挿入すると、すぐ図に切り替わり、最上位の項目（根）をそのまま入力できる。

### 自分のスニペット

よく使う図を保存して、テンプレートのように挿入し直せる。図のコピーのメニューで「スニペットとして保存…」を選び（コマンド「Save diagram as snippet」でもよい）、名前を付けると、図の箇条書きが `Diagram snippets` フォルダにノートとして保存される。スニペットは、`+` のメニューと「Insert framework…」の先頭に、名前の順で表示される。スニペットは普通のノートなので、手で書いたり直したりしてもよい。消すときは、そのノートを削除する。`#diagram/…` の項目で始まらないスニペットは、図にせず箇条書きのまま挿入する。

## 表示場所

- **編集画面の中**：項目にカーソルを置いてコマンド「Toggle diagram / bullets」を実行するか（キーは 設定 → ホットキー で割り当てる。初期状態では未割り当て）、`#diagram/…` の行の右端のアイコンを押すと、その項目と配下の行がその場で図になる。図のツールバーの「箇条書き」（戻る矢印つき）で戻る。図にした状態は、Obsidian を開いているあいだノートごとに記憶する
- **閲覧モード・ホバーのプレビュー**：その場で図になる。「箇条書きで表示／図で表示」で切り替える
- **サイドペイン**（コマンド「Open diagram pane」）：開いているノートの図。箇条書きを編集すると図が更新され、図の項目を押すとエディタのカーソルがその行へ移動する。自分で開くまでは表示されない

## 設定

- **図に表示しない項目**：この言葉で始まる項目は、配下の行ごと図に表示しない。1行に1つ。初期値は空
- **入力補助**：不要なものはオフにできる。初期値はすべてオン
  - **タグを補完する**：箇条書きの行で `#diagram/` と打つと、挿入できるフレームワークの一覧を表示する。オフにすると、Obsidian 標準のタグ補完が表示される
  - **空の行に + ボタンを表示する**：空の箇条書きの行の右端に、フレームワークのメニューを開く `+` ボタンを表示する。オフにしても、`/` のコマンドで挿入できる
  - **タグの行に図のアイコンを表示する**：`#diagram/…` の行の右端に、押すと図になるアイコンを表示する。オフにしても、コマンド「Toggle diagram / bullets」で図にできる
- **メニューに表示するフレームワーク**：`+` のメニュー・`/` のコマンド・`#diagram/` の補完に表示するフレームワークを、オン・オフで選択する。ドラッグで並び順も変更できる（「並び順を戻す」ボタンで初期の並び順に戻る。初期の並び順は上の「図の種類」と同じく系統ごと・よく使う順で、各種類の直後にそのテンプレートが続く）。外しても、既存の図はそのまま描画する
- **タグの接頭辞**：フレームワークを示すタグ。初期値の `diagram` なら `#diagram/issue-tree` のように書く。既存のタグと重なるときは変更する
- **スニペットのフォルダ**：スニペットを読み込み、保存するフォルダ。初期値は `Diagram snippets`。中のフォルダのノートも含む
- **言語**：自動（Obsidian の表示言語に合わせる）・English・日本語・简体中文・繁體中文・한국어。図・ボタン・通知の言語が切り替わる（開いている図は、再描画したときに切り替わる）。コマンド名は英語のまま

## 図での操作

箇条書きを書かずに、図の上だけで作ることもできる。空の箇条書きの右端の「+」からテンプレートを選び、項目を選ぶと出るボタンで足したり直したりする。箇条書きはその場で書き換わる。

![図の上のボタンだけでロジックツリーを作り、最後に箇条書きに戻したところ](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo-gui-ja.gif)

| 操作 | ツリー型の図（Issue tree・KPI tree・Fishbone・Stages・Funnel・Cycle・Pyramid・Concentric circles） | Concept map |
|---|---|---|
| クリック | 選択（サイドペインでは、エディタのカーソルも移動する） | 同じ |
| Tab / Enter | 子を追加 / 兄弟を追加 | その概念から線を追加 / 次の行を追加 |
| F2・ダブルクリック | 編集 | 概念を編集（同じ概念のすべての行） |
| 関係のラベルをダブルクリック | — | 関係のラベルを編集 |
| Del | 子ごと削除 | その概念を書いた行と、つながる線の行を削除（配下の行は残る） |
| ドラッグして別の項目へ | その下へ移動 | 線で接続（`元 -> 先` の1行を追加） |
| 矢印キー | 箇条書きの順に移動 | 同じ |

2×2 matrix では、象限で Tab を押すとその象限に項目を追加し、項目で Tab か Enter を押すと次の項目を追加する。項目を別の象限へドラッグすると、その象限へ移動する。

ベン図では、集合か重なりで Tab を押すとそこに項目を追加し、タイトルで Tab を押すと集合を追加する（3つまで）。まだ行のない重なりに項目を追加するときは、その重なりをタップして「＋項目」を押す。「A && B」の行と項目が一緒に追加される。項目を別の領域へドラッグするか、「移動」を押してから領域をタップすると、その領域へ移動する。まだ行のない重なりへ移動すると、「A && B」の行を追加する。集合の名前を編集すると、重なりの中の名前も書き換わる。

ポジショニングマップでは、点をドラッグすると動かせる。行の数も合わせて書き換わる（軸の範囲の10分の1の刻みに丸める）。スマホやタブレットでは、点をタップして「移動」を押し、置く場所をタップする。タイトルで Tab、点で Tab か Enter を押すと、真ん中に点を追加する。点の名前を編集しても、数はそのまま残る。

キャンバスでは、箱で Tab か、項目で Enter を押すと、項目を追加する。マウスなら、箱をドラッグすると動かせて、左・右・下の縁をドラッグすると大きさを変えられる。項目を別の箱へドラッグすると、その箱へ移動する。スマホやタブレットでは、箱をタップすると、広げられる向きにだけ細い線が出る。線をタップすると1マス広がり、内側の小さな矢印をタップすると1マス狭まる。「移動」を押してから空いたマスをタップすると、箱を動かせる。空いたマスの + でそこに箱を足し、右端の細い + の列で新しい列に箱を足す。いちばん右の列が空になると、キャンバスは狭まる。箱を動かしたり大きさを変えたりすると、すべての箱に場所を書き込むので、ほかの箱は動かない。

キャンバス・2×2 matrix・ベン図・ポジショニングマップでは、複数の項目（キャンバスでは箱の中の項目、ポジショニングマップでは点）を選んで、まとめて削除できる。マウスなら、空いたところからドラッグするか、どこでも Shift+ドラッグすると、範囲で選べる。Shift+クリックで1つずつ足したり外したりできる。スマホやタブレットでは、項目をタップして「選択」を押し、続けてほかの項目をタップする。Del か「削除」を押して確かめると、配下の項目ごと削除する。

項目をクリックかタップすると、横に小さな操作メニューが表示される。子や次の項目の追加（Concept map では線や次の行の追加）・編集・移動（Concept map では接続）・削除を選べる。移動するときは「移動」を押してから、移動先の親・概念・象限をクリックかタップする。スマホやタブレットでは、これで編集する（スワイプは、通常どおり図をスクロールする）。マウスなら、ドラッグでも移動できる。

スマホやタブレットでは、画面より横に広い図は、幅に合わせて縮めて表示する（半分の大きさまで）。ツールバーの大きさのボタンには今の大きさが出る。押すと、大きさを選んだり、幅に合わせ直したりできる。大きさを選ぶと、その後はその大きさのままになる。

[Outliner](https://github.com/vslinko/obsidian-outliner) プラグインとの併用がおすすめ。箇条書きの側で、項目を子ごと上下に移動する・インデントを変える・枝を折りたたむ操作が楽になる。図は箇条書きから描画するので、編集のたびに再描画される。

### 根拠と反論（Argument map）

Issue tree で、項目の先頭に `(+)` と書くと根拠、`(-)` と書くと反論になる（全角の `（＋）` `（－）` でもよい）。根拠には青、反論には赤の印が付く。主張への反論のうち、下に `(-)`（反論への反論）がないものは、未回答の反論として点線で囲み、図の上部の帯に一覧表示する。反論への反論は主張を支持するので、それ自体は一覧に表示しない。図で名前を編集しても、印は保持される。挿入メニューに「Argument map」のテンプレートがある。

```
- 週4日勤務にすべき #diagram/issue-tree
  - (+) 生産性が上がった例がある
    - (-) 業種が限られている        ← 未回答の反論
  - (-) 顧客対応が手薄になる
    - (-) 交代制で補える          ← 反論への反論なので、上の反論は回答済み
```

### ループ

図は、矢印をたどって元の概念に戻る経路（ループ）を検出する。双方向の線はどちら向きにもたどり、向きなしの線はたどらない。ループの中央に印を置く：

- **R1・R2…** 強化ループ。すべての線に符号があり、`-` が偶数本
- **B1・B2…** バランスループ。すべての線に符号があり、`-` が奇数本
- **↻1・↻2…** 符号のない線を含むループ

印にマウスを乗せると、そのループの線と概念が強調される。押すと、強調したままになる。印は30個まで。

### ノートをまたいだ概念

概念を `[[酸素]]` や `[[酸素|O2]]` のようにリンクだけで書くと、同じノートへリンクしている concept map 同士で、同じ概念として扱う。concept map の上部の **他のノート** を押すと、他のノートの concept map がその概念に引いている線も描画する。その線と箱は点線で、ここでは編集できない。押すと、記述元のノートの該当行を開く。描画するのは、共通の概念に接する線だけで、他の図の残りは描画しない。

そのため、**他のノート** がオンのあいだだけ、Vault 内の concept map のタグが付いたノートを読み込む。読み込んだ内容は Vault の外に送らない（このプラグインは、ネットワークに接続しない）。

### 記法の誤り

図は描画できる範囲まで描画し、図の上部の帯に、修正が必要な行と理由を一覧表示する。押すと、その行へ移動する。検出するのは、解釈できない関係の記法（`A - (作る) B`。行全体が1つの概念になる）、始点か終点のない矢印、2×2 matrix の5つ目以降の象限、ベン図の4つ目以降の集合、この図の集合を2つか3つ指していない重なり、ポジショニングマップの5つ目以降の四隅の名前（たいていは、点の数の書き忘れ）、軸に書いた範囲の外にある点、同じマスに重なったキャンバスの箱、KPI tree で子から計算した数と合わない数。

図での編集は、エディタが開いていればエディタの変更として記録されるので、Cmd+Z で元に戻せる（編集画面の中の図にフォーカスがあるときも有効）。

## 動作環境

Obsidian 1.13 以降の、パソコンとスマホで動作する。バージョン 0.1.3 からは、Obsidian 1.13 で導入された仕組みで設定を作っているので、設定の検索にも表示される。Obsidian 1.8.7〜1.12 では、そこで動作するバージョン 0.1.2 が自動でインストールされる。

## AI エージェント向け

チャットの AI に図について聞くときは、図のツールバーの「コピー」（スマホではアイコンだけ）を押すか、カーソルを図に置いてコマンド「Copy diagram for AI」を実行し、チャットに貼る。図のバレット（KPI tree なら、計算した数を `[=1,500,000 ×]` の形で書き込んだもの）、記法の誤り、下のスキルから取った、その種類の図の読み方の説明が入る。なので AI は、そのままノートに貼り戻せるバレットで答えられる。「JSON でコピー」（コマンド「Copy diagram as JSON」）では、同じ図を構造のデータとしてコピーする。

このリポジトリには、エージェントのスキル [`skills/visual-problem-solving-frameworks/`](skills/visual-problem-solving-frameworks/SKILL.md) が入っている。`SKILL.md` の形のスキルを読む AI エージェント（Claude Code・Codex・Gemini CLI・Cursor・GitHub Copilot など）に入れると、エージェントがノートを書くときにこの図を使えるようになる。構造を示すと分かりやすい箇所や、指示があったときに小さな図を追加したり、ノートにある図を読んで修正したりする。このプラグインと同じパーサーでノートを読み、図の構造と修正すべき行を出力する検査スクリプトも同梱している。スクリプトに必要なのは Node.js 18 以降だけ:

```
node skills/visual-problem-solving-frameworks/scripts/check.mjs path/to/note.md
```

[skills](https://github.com/vercel-labs/skills) の CLI（Node.js 22.20 以降）でインストールするなら、Vault のフォルダで次を実行する。Vault の中で作業するエージェントが、このスキルを使うようになる:

```
cd path/to/your/vault
npx skills add otakumesi/obsidian-visual-problem-solving-frameworks
```

インストール先のエージェントは `-a claude-code`（や `codex`・`cursor` など）で指定できる。`-g` を付けると、この Vault に限らず、どのフォルダでも使えるようにインストールされる。更新するときは `npx skills update`。

手動でインストールするときは、`skills/visual-problem-solving-frameworks` のフォルダを、エージェントのスキルのフォルダにコピーする。たとえば Claude Code なら `~/.claude/skills/`、共通の `.agents/skills/` を読むエージェントならプロジェクトの `.agents/skills/`。置き場所はエージェントごとに異なるので、各エージェントのドキュメントを確認する。スキルを読まないエージェントには、`AGENTS.md` などに `SKILL.md` の場所を書いておく。

## 要望と貢献

欲しい図やフレームワーク、不具合があれば、[Issue](https://github.com/otakumesi/obsidian-visual-problem-solving-frameworks/issues) で気軽に知らせてほしい。使いたい場面と、箇条書きでどう書きたいかを添えてもらえると助かる。Pull request も歓迎。作成するときは、AI エージェント（Claude Code や Codex など）にまずリポジトリを読ませて、実装は基本的にエージェントに任せるのがおすすめ。コードの構成と確認事項は `AGENTS.md` にまとめてある（Claude Code は `CLAUDE.md` から読む）。提出する前に、下の「ビルドとテスト」にある `npm test` と `npm run typecheck` が通ることを確認してほしい。

言語の追加や、訳の直しも歓迎。プラグインの文言は、どの言語もすべて AI が書いている。英語と日本語は作者が確認しているが、簡体字中国語・繁体字中国語・韓国語は AI の訳をそのまま使っていて、まだ誰も確認していない。中国語と韓国語の README も、英語の README を AI が訳したもの。言語の追加や直しは、`src/lang/` のファイルを足すか直す Pull request（英語と日本語は `src/i18n.ts`。あれば README の翻訳も）で送ってもらえるとうれしい。

## ビルドとテスト

```
npm run dev        # dist/ にソースマップ付きでビルドし、変更のたびに再ビルドする
npm run build      # 公開用（圧縮）の main.js・manifest.json・styles.css を dist/ にビルドする
npm run build:skill  # スキルのチェック用スクリプト（skills/…/scripts/check.mjs）を tools/check.ts から再ビルドする。npm run build でもビルドされる
npm test           # 解析と編集のロジックのテスト
npm run typecheck
```

リリースするときは `npm version patch`（か minor・major）を実行してタグを push する。GitHub Actions がビルドし、Release の下書きを作成する。

`harness/index.html` は、Obsidian なしで図だけを試せるページ。`npm run harness` でビルドし、リポジトリの直下で `python3 -m http.server` を起動して `/harness/index.html` を開く。
