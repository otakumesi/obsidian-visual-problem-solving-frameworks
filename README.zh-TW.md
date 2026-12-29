# Visual Problem-Solving Frameworks（Obsidian 外掛）

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | 繁體中文 | [한국어](README.ko.md)

> 本文由 AI 從英文版翻譯，尚未經過人工校對。如有錯誤，歡迎透過 Issue 或 Pull Request 指正。內容以[英文版](README.md)為準。

這是一個把清單直接在筆記中變成圖的 Obsidian 外掛。在清單項目加上 `#diagram/issue-tree` 這樣的標籤，它就會變成 Issue tree（議題樹）、KPI tree、Fishbone（魚骨圖）、2×2 矩陣、定位圖、文氏圖、Canvas（畫布，例如商業模式圖）、Stages（階段圖）、Funnel（漏斗）、Cycle（循環圖）、Pyramid（金字塔）、Concentric circles（同心圓）或 Concept map（概念圖，也能畫因果迴路圖）。

圖中的項目可以點選並輸入來編輯，每次編輯都會寫回原本的清單。清單始終是唯一的依據：筆記裡不會儲存其他東西，所以即使沒有這個外掛，筆記讀起來也只是一般的清單。

![輸入清單，旁邊就畫出圖；在圖中新增項目，清單也會多一行](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo.gif)

支援桌面版和行動版（Obsidian 1.13 以上）。可以從[社群外掛目錄](https://community.obsidian.md/plugins/visual-problem-solving-frameworks)安裝，也可以在 Obsidian 的「設定 → 社群外掛 → 瀏覽」中搜尋「Visual Problem-Solving Frameworks」。

## 圖的種類

### 拆解

**Issue tree**：把問題拆解成部分。`(+)` 表示理由，`(-)` 表示反對；還沒有人回應的反對會列在圖的上方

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

**KPI tree**：由子項目計算上層項目，`[×]` 表示相乘，`[+]` 表示相加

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

**Fishbone（魚骨圖）**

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

### 比較與定位

**2×2 矩陣**（艾森豪矩陣）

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

**定位圖**，這裡畫成波士頓矩陣（成長–占有率矩陣，PPM）：每個點寫成 `名稱 [x, y]`，第三個數字決定圓的大小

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

**文氏圖**，比較兩個選項：同時屬於兩個集合的項目放在交集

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

**Canvas**（畫布），以商業模式圖為例：在方框名稱結尾用 `[列, 欄]` 寫出它的位置，寫成 `[1-2, 5-6]` 這樣的範圍就會跨越多個格子。方括號中的金額會依方框加總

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

### 步驟與流程

**Stages（階段圖）**：由左到右依序排列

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

**Funnel（漏斗）**：顯示每個階段有多少能進入下一個階段

```
- Signup funnel #diagram/funnel
  - Visited the site [10000]
  - Started signing up [1800]
  - Finished signing up [900]
  - Active after a week [400]
```

![Funnel](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/funnel.png)

### 層級

**Pyramid（金字塔）**：從窄的頂端到寬的底部分層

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

### 關聯

**Concept map（概念圖）**，這裡畫成因果迴路圖：R 表示增強迴路，B 表示調節迴路

```
- #diagram/concept-map
  - Customers - (+) -> Word of mouth
  - Word of mouth - (+) -> Customers
  - Customers - (+) -> Support load
  - Support load - (-) -> Service quality
  - Service quality - (+) -> Customers
```

![Concept map](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/concept-map.png)

## 寫法

```
- Why did sales drop? #diagram/issue-tree
  - Fewer customers
    - Fewer new customers
  - Lower spend per customer

- Revenue [×] #diagram/kpi-tree
  - Customers [+]
    - New [120]
    - Returning [380]
  - Average order value [3,000]

- Revenue [1,800,000 ×] #diagram/kpi-tree  ← 在運算子前寫目標值
  - Customers [500]
  - Average order value             ← 只有一個子項目沒有值時，顯示達成目標所需的值（3,600）

- Sales dropped #diagram/fishbone  ← 魚骨圖（石川圖）：根項目是魚頭
  - People                     ← 子項目是魚骨，上下交替排列
    - Many new staff         ← 孫項目是沿著魚骨的原因
      - Training once a year  ← 更深的項目掛在原因下面
  - Methods
  - Tools

- Tasks #diagram/matrix
  - x: Urgent → Not urgent ← 座標軸名稱（可省略）
  - y: Important → Not important
  - Do                     ← 其餘子項目的前四個是象限：
    - Finish the poster  ←   左上、右上、左下、右下
  - Schedule
  - Delegate
  - Delete

- Stakeholders #diagram/positioning  ← 座標軸名稱（可省略）可以在結尾寫範圍 [起點, 終點]
  - x: Interest low → high [0, 10]
  - y: Power low → high [0, 10]
  - Keep satisfied         ← 沒有數字的子項目是四個角落的名稱：
  - Manage closely         ←   左上、右上、左下、右下
  - Monitor
  - Keep informed          ← 下面是位於 [x, y] 的點；第三個數字決定圓的大小
  - Sponsor [8, 9]
  - Finance [3, 7, 120]

- Job offers #diagram/venn   ← 子項目是兩個或三個集合，以及它們的交集
  - Company A
    - Higher pay             ← 集合下的項目只屬於這個集合
  - Company B
    - Remote work
  - Company A && Company B
    - Room to decide         ← 交集用 && 連接集合名稱

- Retrospective #diagram/canvas  ← 子項目是排在格線上的方框
  - Keep [1, 1]              ← [列, 欄]：方框所在的位置
    - Short check-ins        ← 孫項目是方框中的項目
  - Problem [2, 1]
  - Try [1-2, 2]             ← 寫成範圍就會跨越多個格子：第 2 欄的第 1–2 列

- Hiring #diagram/stages           ← 階段圖：子項目畫成箭頭形，由左到右
  - Apply
    - Online form            ← 孫項目列在該階段下方
  - Screen
  - Interview
  - Offer

- Literature screening #diagram/funnel  ← 漏斗：子項目是階段，由上到下
  - Found by search [1000]          ← [數量] 會顯示留下的比例（↓ 12%）；年份等其他數字是名稱的一部分
    - Database: Scopus           ← 孫項目列在該階段旁邊
  - Kept after abstracts [120]
  - Kept after full text [25]

- PDCA #diagram/cycle               ← 循環圖：根項目在中央
  - Plan                       ← 子項目從頂端開始順時針排列，最後一個回到第一個
    - Set a goal             ← 孫項目是步驟外側的備註
  - Do
  - Check
  - Act

- Maslow's hierarchy #diagram/pyramid  ← 金字塔：子項目是各層，從窄的頂端到底部
  - Self-actualization
  - Esteem
    - Respect from others        ← 孫項目列在該層旁邊
  - Love and belonging
  - Safety
  - Physiological needs

- Circles of control #diagram/circles  ← 同心圓：子項目是圓環，由內而外
  - Control
    - My actions                 ← 孫項目放在圓環裡面
  - Influence
  - Concern

- #diagram/concept-map              ← 每行一條連線
  - Photosynthesis - (makes) -> Oxygen
  - Respiration - (uses) -> Oxygen    ← 名稱相同就是同一個概念：Oxygen 有兩個來源
  - Plant -> Sunlight             ← 沒有關係名稱
  - Predator <- (eats) - Prey     ← 反向（Prey → Predator）
  - Cat <- (likes) -> Dog         ← 雙向。也可以寫 A <-> B
  - Sea - (borders) - Land        ← 無方向。也可以寫 A -- B
  - Plant                         ← 還沒有連線的概念

- #diagram/concept-map              ← 因果迴路：關係寫成 + 或 - 時畫成符號
  - Population - (+) -> Births
  - Births - (+) -> Population
  - Deaths - (-) -> Population
```

在 KPI tree（也稱為驅動樹，即上面的第二個例子）中，項目結尾寫上它的值，例如 `[6,000]` 或 `[2%]`。結尾寫著 `[×]`、`[+]`、`[−]` 或 `[÷]` 的上層項目，會依子項目的書寫順序由子項目計算：`[−]` 和 `[÷]` 用第一個子項目減去或除以其餘子項目（也可以寫 `[*]`、`[x]`、`[-]` 和 `[/]`）。計算出的值顯示在名稱下方，第二個以後的子項目前面會顯示運算子，所以一個分支讀起來就是一個算式：例子中顯示 Customers = 500，Revenue = 1,500,000。上層項目也可以有自己的值，例如實際數字或目標，寫在運算子前面：`[18,000,000 ×]`（或 `[18,000,000] [×]`）。在所有子項目都有值之前，上層項目顯示這個值；只剩一個子項目沒有值時，該子項目會顯示達成目標所需的值，因此可以從目標出發往下拆解。所有子項目都有值之後，如果上層項目的值與計算值相差超過 1%，它會顯示在計算值旁邊，而且這一行會被列為問題。寫在 `=` 後面的值，例如 `[=1,500,000 ×]`，只是計算值的備註，外掛會忽略它。

在定位圖中，x 越大越靠右，y 越大越靠上。座標軸行結尾的範圍 `[起點, 終點]` 會固定該軸，`起點` 在左端或下端，所以 `[2, 0]` 會把大的值放在左邊。沒有寫範圍時，座標軸從 0 到比最大值大的整數。虛線在每個範圍的中點分割圖。點也可以用全形的 `［ ］` 以及 `，` 或 `、` 來寫。

文氏圖的交集也可以用 `∩` 取代 `&&` 連接名稱，兩側各留一個空格（全形的 `＆＆` 也可以）。集合名稱中可以包含 `&` 或 `＆`，例如 `R&D` 或 `Research ＆ Development`。

畫布的列（橫列）和欄（直欄）從左上角開始，從 1 數起。沒有寫位置的方框會放進下一個空格；如果所有方框都沒有位置，就排成一般的格子。畫布的寬度到最右邊的方框為止，空隙會保持空著。結尾用方括號寫了金額的項目（例如 `Cash [300]`）會計入所在方框的合計。位置也可以用全形的 `［ ］` 和 `，` 或 `、` 來寫。

概念圖的行不一定要縮排，但縮排可以少打一些字：寫在某個概念下面的行可以省略連線的起點，這時連線會從該概念出發。例如在 `- Water` 下面寫 `- (contains) -> Oxygen` 或 `-> Oxygen`，或者只寫 `- Oxygen` 表示沒有名稱的連線。箭頭也可以寫成 `→ ← ↔ —`，括號也可以寫成全形的 `（ ）`。從圖中新增的行使用 `-`、`->` 和 `( )`，在任何鍵盤上都容易輸入。

金字塔的範本是馬斯洛需求層次，KPI tree 的範本把營收拆解為顧客數和客單價。插入選單中還有：5 Whys 範本（每問一次「為什麼？」就往下一層的議題樹）、因果迴路範本、OODA 循環（觀察、判斷、決策、行動的循環）、行銷漏斗（認知、興趣、考慮、購買、忠誠）、AARRR 漏斗、黃金圈（以同心圓表示為什麼、怎麼做、做什麼）、空白 2×2 矩陣（四個未命名的象限），以及預設組合：艾森豪矩陣、效益–投入矩陣、SWOT 分析和安索夫矩陣。文氏圖有兩個範本（兩個集合及其交集，以及三個集合）和一個 3C 分析預設組合：顧客、競爭者和公司，其中 `Customer && Company` 是顧客想要而競爭者沒有提供的東西。定位圖有一個空白範本和三個預設組合：利害關係人地圖（關注度和影響力）、風險地圖（發生可能性和影響程度，1 到 5）和波士頓矩陣（PPM：相對市場占有率和市場成長率，以銷售額為圓的大小，四個角落是明星、問題、金牛和瘦狗）。畫布有一個空白範本和四個預設組合：商業模式圖、精實畫布、資產負債表（資產、負債與權益，含金額）和 KPT 回顧（Keep、Problem、Try）。

- 以你在設定中列出的文字開頭的項目不會畫在圖中。可以用在那些應該留在清單裡、但不想出現在圖中的行，例如他人或工具留下的留言（例如以 `💬` 開頭的項目）。它們仍保留在清單裡，並跟著所屬的項目一起移動
- 行尾的區塊 ID（`^abc123`）在編輯後會保留

## 插入框架

- 把游標放在空的項目上（只有 `- ` 的行），行的右端會出現 `+`。點選它來選擇框架
- 輸入 `/`，再輸入 `framework` 或 `insert` 來尋找指令（使用 Obsidian 的斜線指令；指令名稱一律是英文）
- 在項目中輸入 ` #diagram/`，會出現種類的自動完成建議。如果該項目還沒有子項目，也會一併加入範本的子項目

用 `+` 或指令插入時，框架會立刻顯示為圖，可以直接輸入根項目。

### 自己的片段

把常用的圖儲存下來，像範本一樣再次插入。在圖的複製選單中選擇「儲存為片段…」（也可以執行指令「Save diagram as snippet」），取個名字，圖的清單就會以筆記的形式儲存到 `Diagram snippets` 資料夾。片段依名稱排序，顯示在 `+` 選單和「Insert framework…」的最前面。片段就是一般的筆記，也可以手動撰寫或修改；要刪除時，刪除那篇筆記即可。不以 `#diagram/…` 項目開頭的片段會以一般清單插入，不會變成圖。

## 圖會顯示在哪裡

- **編輯器中**：把游標放在項目上，執行指令「Toggle diagram / bullets」（可以在「設定 → 快速鍵」中指定快速鍵；外掛預設不指定），或點選 `#diagram/…` 行右端的圖示。該項目及其下面的行會在原地變成圖。圖的工具列中的「清單」按鈕（附返回箭頭）會把它變回清單。每篇筆記會記住你變成圖的項目，直到關閉 Obsidian
- **閱讀檢視和滑鼠懸停預覽**：圖在原地繪製。可以用「以清單顯示 / 以圖顯示」切換
- **側邊欄**（指令「Open diagram pane」）：顯示目前開啟的筆記的圖。它會隨著你輸入而跟著清單變化，點選項目會把編輯器的游標移到對應的行。在開啟之前不會顯示

## 設定

- **不在圖中顯示的項目**：以這些文字開頭的項目及其下面的行不會畫在圖中。每行一個。預設為空
- **輸入輔助**：關閉會妨礙你的功能。預設全部開啟
  - **自動完成標籤**：在清單行中輸入 `#diagram/` 時，列出可以插入的框架。關閉後會顯示 Obsidian 原本的標籤自動完成
  - **在空白行顯示 + 按鈕**：在空的清單行右側顯示 `+` 按鈕，用來開啟框架選單。關閉後仍可用 `/` 指令插入框架
  - **在有標籤的行顯示圖示**：在 `#diagram/…` 行的右端顯示圖示，點選即可變成圖。關閉後仍可用指令「Toggle diagram / bullets」變成圖
- **選單中顯示的框架**：在 `+` 選單、`/` 指令和 `#diagram/` 自動完成中開啟或關閉框架，並透過拖曳改變順序（「恢復預設順序」按鈕會恢復預設順序：與上面的「圖的種類」一樣依類別分組、常用的在前，每個種類後面接著它的範本）。關閉某一項不會影響已經寫好的圖
- **標籤前綴**：標記框架的標籤。預設是 `diagram`，寫成 `#diagram/issue-tree`。如果 `#diagram/` 與你已經在用的標籤衝突，可以修改
- **片段資料夾**：讀取和儲存片段的資料夾。預設是 `Diagram snippets`，其子資料夾中的筆記也包含在內
- **語言**：自動（跟隨 Obsidian 的顯示語言）、English、日本語、简体中文、繁體中文或한국어。它會改變圖、按鈕和通知中的文字（已開啟的圖會在重新繪製時切換）。指令名稱保持英文

## 在圖中操作

也可以不寫清單，只在圖上建立：從空清單項目末端的「+」選一個範本，再用選取項目時出現的按鈕新增或修改。清單會隨之寫好。

![只用圖上的按鈕建立一棵 issue tree，最後切回清單](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo-gui.gif)

| 操作 | 樹狀類（議題樹、KPI tree、魚骨圖、階段圖、漏斗、循環圖、金字塔、同心圓） | 概念圖 |
|---|---|---|
| 點選 | 選取（在側邊欄中還會移動編輯器的游標） | 相同 |
| Tab / Enter | 新增子項目 / 新增同層項目 | 從該概念新增連線 / 新增下一行 |
| F2、按兩下 | 重新命名 | 重新命名概念（在它出現的每一行） |
| 按兩下連線標籤 | — | 編輯關係 |
| Del | 連同子項目一起刪除 | 刪除寫有該概念或連到它的行（它們下面的行會保留） |
| 拖到另一個項目上 | 移到它下面 | 連接兩者（新增一行 `source -> target`） |
| 方向鍵 | 依大綱順序在項目之間移動 | 相同 |

在 2×2 矩陣中，在象限上按 Tab 會在其中新增項目，在項目上按 Tab 或 Enter 會新增下一個項目，把項目拖到另一個象限會把它移過去。

在文氏圖中，在集合或交集上按 Tab 會在其中新增項目，在標題上按 Tab 會新增集合（最多三個）。要在還沒有清單項目的交集中新增項目，點選該交集並按「＋項目」；它會加入 `A && B` 清單項目以及該項目。把項目拖到另一個區域，或按「移動」再點選該區域，就會把它移過去。移到還沒有清單項目的交集時，會新增一個，例如 `A && B`。重新命名集合時，交集中的名稱也會一起改變。

在定位圖中，拖曳點就能移動它：清單項目中的數字會跟著改變，四捨五入到座標軸範圍的十分之一。在手機或平板上，點選該點，按「移動」，再點選要放置的位置。在標題上按 Tab，或在點上按 Tab 或 Enter，會在中央新增一個點。重新命名點時，數字保持不變。

在畫布中，在方框上按 Tab，或在項目上按 Enter，會新增一個項目。使用滑鼠時，拖曳方框可以移動它，拖曳它的左、右或下邊緣可以改變大小；把項目拖到另一個方框上，就會移到那個方框。在手機或平板上，點選方框後，在它能擴大的方向上會出現細條：點選細條擴大一格，點選內側的小箭頭縮小一格；按「移動」再點選空格，可以移動方框。空格中的 + 會在那裡新增方框，右側細長的 + 欄會在新的一欄中新增方框；最右邊的一欄再次變空時，畫布會變窄。移動方框或改變大小時，會為所有方框寫上位置，所以其他方框不會移動。

在畫布、2×2 矩陣、文氏圖和定位圖中，可以選取多個項目（畫布中是方框裡的項目，定位圖中是點）一次刪除。使用滑鼠時，從空白處拖曳，或在任何位置按住 Shift 拖曳，可以框選；按住 Shift 點選可以逐一加入或取消。在手機或平板上，點選一個項目，按「選取」，再點選其他項目。然後按 Del 或「刪除」並確認，就會連同其下的項目一起刪除。

點選項目時，旁邊會出現一個小小的操作泡泡：新增子項目或同層項目（在概念圖中是連線或下一行）、編輯、移動（在概念圖中是連接）和刪除。要移動時，按「移動」，再點選新的上層項目、概念或象限。在手機或平板上就用這種方式編輯，滑動則照常捲動圖；使用滑鼠時也可以拖曳。

在手機或平板上，比螢幕寬的圖在開啟時會縮小到符合寬度（最小到一半大小）。工具列中的縮放按鈕會顯示目前的大小；按下它可以選擇大小或重新符合寬度。一旦選擇了大小，圖會維持該大小。

[Outliner](https://github.com/vslinko/obsidian-outliner) 外掛和本外掛很合拍：它可以直接調整清單本身，例如連同子項目一起上下移動項目或改變縮排，以及摺疊分支。圖會跟著清單，所以每次修改後都會重新繪製。

### 理由與反對（論證圖）

在議題樹中，以 `(+)` 開頭表示理由，以 `(-)` 開頭表示反對（全形的 `（＋）` 和 `（－）` 也可以）。理由會有藍色標記，反對會有紅色標記。針對主張的反對，如果下面沒有 `(-)`（還沒有反駁），會顯示為虛線邊框，並且圖上方的列會列出這些尚未回應的反對。反對下面的 `(-)` 是反駁：它支持主張，所以本身不會被列出。在圖中重新命名項目時，標記會保留。插入選單中有「Argument map」範本。

```
- We should move to a four-day week #diagram/issue-tree
  - (+) Productivity went up in trials
    - (-) Only in some industries   ← 尚未回應
  - (-) Customer support gets thinner
    - (-) Shifts can cover it       ← 這是反駁，所以這個反對已被回應
```

### 迴路

圖會找出迴路：沿著箭頭回到出發點的路徑（雙向連線兩個方向都算；無方向的連線不算）。每個迴路的中央會顯示一個標記：

- **R1、R2、…** 增強迴路：每條連線都有符號，而且其中 `-` 的數量是偶數
- **B1、B2、…** 調節迴路：每條連線都有符號，而且其中 `-` 的數量是奇數
- **↻1、↻2、…** 至少有一條連線沒有符號的迴路

把滑鼠停在標記上會醒目顯示它的連線和概念；點選它可以保持醒目顯示。最多顯示 30 個迴路。

### 跨筆記共用的概念

把概念只寫成連結，例如 `[[Oxygen]]` 或 `[[Oxygen|O2]]`，它在所有連結到同一篇筆記的概念圖中就是同一個概念。在概念圖的工具列中按**其他筆記**，還會畫出其他筆記的概念圖連到這些概念的連線。它們是虛線，在這裡不能編輯；點選可以開啟寫有它的筆記。只會畫出與共用概念相接的連線，不會畫出其他圖的其餘部分。

為了找到它們，而且只在**其他筆記**開啟時，外掛會讀取儲存庫（Vault）中帶有概念圖標籤的筆記。沒有任何內容離開你的儲存庫：外掛不會發出任何網路請求。

### 寫錯時

圖會盡量畫出能畫的部分，圖上方的列會列出需要修改的行以及原因。點選其中一項可以跳到該行。它能找出：無法讀取的關係（`A - (makes) B` 會變成一個概念）、少了一端的箭頭、2×2 矩陣中的第五個象限、文氏圖中的第四個集合、沒有指出兩個或三個集合的交集、定位圖中的第五個角落名稱（通常是少了數字的點）、超出座標軸所寫範圍的點、在畫布中佔用同一格的兩個方框，以及與子項目計算值不一致的 KPI tree 的值。

筆記在編輯器中開啟時，對圖的編輯會透過編輯器進行，所以即使焦點在編輯器內的圖中，Cmd+Z 也能復原。

## 系統需求

Obsidian 1.13 以上，桌面版和行動版皆可。從 0.1.3 版起，設定使用 Obsidian 1.13 新增的設定 API，因此也會出現在設定搜尋中。在 Obsidian 1.8.7 到 1.12 上，Obsidian 會安裝可以在那裡運作的 0.1.2 版。

## 給 AI 代理

要向聊天 AI 詢問某張圖，可以按圖的工具列中的「複製」（在手機上是圖示），或把游標放在圖中執行指令「Copy diagram for AI」，然後貼到聊天中。你會得到這張圖的清單（KPI tree 計算出的值會以 `[=1,500,000 ×]` 的形式寫入）、需要修改的行，以及來自下面技能的、外掛如何讀取這類圖的說明，這樣 AI 就可以用能貼回筆記的清單來回覆。「複製為 JSON」（以及指令「Copy diagram as JSON」）則把同一張圖以結構化資料提供。

本 repository 包含一個代理技能 [`skills/visual-problem-solving-frameworks/`](skills/visual-problem-solving-frameworks/SKILL.md)。它教會讀取 `SKILL.md` 技能的 AI 代理（Claude Code、Codex、Gemini CLI、Cursor、GitHub Copilot 等）在幫你寫筆記時使用這些圖：在結構有幫助的地方加一張小圖、在你要求時畫圖，以及讀取和修正你已有的圖。它附帶一個檢查工具，用本外掛自己的解析器讀取筆記，輸出每張圖的結構和需要修改的行。檢查工具只需要 Node.js 18 以上：

```
node skills/visual-problem-solving-frameworks/scripts/check.mjs path/to/note.md
```

要用 [skills](https://github.com/vercel-labs/skills) CLI（Node.js 22.20 以上）安裝這個技能，請在儲存庫的資料夾中執行以下指令，這樣在儲存庫中工作的代理就會使用它：

```
cd path/to/your/vault
npx skills add otakumesi/obsidian-visual-problem-solving-frameworks
```

加上 `-a claude-code`（或 `codex`、`cursor`、…）可以選擇哪些代理取得它，加上 `-g` 則為你所有的資料夾安裝，而不只是這個儲存庫。之後執行 `npx skills update` 可以取得新版本。

要手動安裝，把 `skills/visual-problem-solving-frameworks` 資料夾複製到代理的技能資料夾中：例如 Claude Code 是 `~/.claude/skills/`，讀取共用資料夾的代理則是專案中的 `.agents/skills/`。不同代理尋找的位置不同，請查看你所用代理的文件。對於不支援技能的代理，可以讓它讀取 `SKILL.md`，例如在你的 `AGENTS.md` 中指向它。

## 需求與貢獻

如果你想要某種圖或框架，或發現有東西無法正常運作，請提出 [Issue](https://github.com/otakumesi/obsidian-visual-problem-solving-frameworks/issues)。說明你會在哪裡使用它、想怎麼用清單來寫，會很有幫助。也歡迎 Pull Request。我們建議先讓 AI 程式設計代理（例如 Claude Code 或 Codex）讀過 repository，再由它寫出大部分的修改；`AGENTS.md`（Claude Code 透過 `CLAUDE.md` 讀取）說明了程式碼的結構和需要檢查的項目。提出之前，請確認 `npm test` 和 `npm run typecheck` 能通過（見下面的「建置與測試」）。

也歡迎新增語言和修正翻譯。外掛的所有文字，不論哪種語言，都是由 AI 寫的。英文和日文由我本人檢查；簡體中文、繁體中文和韓文是直接使用的 AI 翻譯，還沒有人檢查過。這份 README 也是 AI 翻譯。要新增或修正某種語言，請提出 Pull Request，新增或修改 `src/lang/` 中的檔案（英文和日文在 `src/i18n.ts` 中），如果願意，也可以附上翻譯的 README。

## 建置與測試

```
npm run dev        # 附 source map 建置到 dist/，並在修改時重新建置
npm run build      # 把 main.js、manifest.json 和 styles.css 的發行版（壓縮）建置到 dist/
npm run build:skill  # 從 tools/check.ts 重新建置技能的檢查工具（skills/…/scripts/check.mjs）；npm run build 也會執行這一步
npm test           # 編輯函式的測試
npm run typecheck
```

發行時，執行 `npm version patch`（或 minor/major）並推送標籤。GitHub Actions 會建置並建立一個發行草稿。

`harness/index.html` 是一個不用 Obsidian 也能試用圖的頁面。用 `npm run harness` 建置，再用 `python3 -m http.server` 開啟。
