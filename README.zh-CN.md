# Visual Problem-Solving Frameworks（Obsidian 插件）

[English](README.md) | [日本語](README.ja.md) | 简体中文 | [繁體中文](README.zh-TW.md) | [한국어](README.ko.md)

> 本文由 AI 从英文版翻译，尚未经人工校对。如有错误，欢迎通过 Issue 或 Pull Request 指正。内容以[英文版](README.md)为准。

这是一个把列表直接在笔记中变成图的 Obsidian 插件。给列表项加上 `#diagram/issue-tree` 这样的标签，它就会变成 Issue tree（议题树）、KPI tree、Fishbone（鱼骨图）、2×2 矩阵、定位图、维恩图、Canvas（画布，例如商业模式画布）、Stages（阶段图）、Funnel（漏斗）、Cycle（循环图）、Pyramid（金字塔）、Concentric circles（同心圆）或 Concept map（概念图，也可以画因果回路图）。

图中的项目可以点击并输入来编辑，每次编辑都会写回原来的列表。列表始终是唯一的依据：笔记中不会保存别的东西，所以即使没有这个插件，笔记读起来也只是普通的列表。

![输入列表，旁边就画出图；在图中添加项目，列表也会多出一行](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo.gif)

支持桌面端和移动端（Obsidian 1.13 或更高版本）。可以从[社区插件目录](https://community.obsidian.md/plugins/visual-problem-solving-frameworks)安装，也可以在 Obsidian 的“设置 → 第三方插件 → 浏览”中搜索“Visual Problem-Solving Frameworks”。

## 图的种类

### 分解

**Issue tree**：把问题拆解成部分。`(+)` 表示理由，`(-)` 表示反对；还没有人回应的反对会列在图的上方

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

**KPI tree**：由子项计算父项，`[×]` 表示相乘，`[+]` 表示相加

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

**Fishbone（鱼骨图）**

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

### 比较与定位

**2×2 矩阵**（艾森豪威尔矩阵）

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

**定位图**，这里画成波士顿矩阵（增长–份额矩阵，PPM）：每个点写成 `名称 [x, y]`，第三个数决定圆的大小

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

**维恩图**，比较两个选项：同时属于两个集合的项目放在交集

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

**Canvas**（画布），以商业模式画布为例：在方框名称末尾用 `[行, 列]` 写出它的位置，写成 `[1-2, 5-6]` 这样的范围就会跨越多个格子。方括号中的金额会按方框求和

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

### 步骤与流程

**Stages（阶段图）**：从左到右按顺序排列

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

**Funnel（漏斗）**：显示每个阶段有多少能进入下一阶段

```
- Signup funnel #diagram/funnel
  - Visited the site [10000]
  - Started signing up [1800]
  - Finished signing up [900]
  - Active after a week [400]
```

![Funnel](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/funnel.png)

### 层级

**Pyramid（金字塔）**：从窄的顶部到宽的底部分层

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

### 关联

**Concept map（概念图）**，这里画成因果回路图：R 表示增强回路，B 表示调节回路

```
- #diagram/concept-map
  - Customers - (+) -> Word of mouth
  - Word of mouth - (+) -> Customers
  - Customers - (+) -> Support load
  - Support load - (-) -> Service quality
  - Service quality - (+) -> Customers
```

![Concept map](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/concept-map.png)

## 写法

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

- Revenue [1,800,000 ×] #diagram/kpi-tree  ← 在运算符前写目标值
  - Customers [500]
  - Average order value             ← 只有一个子项没有值时，显示达到目标所需的值（3,600）

- Sales dropped #diagram/fishbone  ← 鱼骨图（石川图）：根项目是鱼头
  - People                     ← 子项是鱼骨，上下交替排列
    - Many new staff         ← 孙项是沿着鱼骨的原因
      - Training once a year  ← 更深的项目挂在原因下面
  - Methods
  - Tools

- Tasks #diagram/matrix
  - x: Urgent → Not urgent ← 坐标轴名称（可选）
  - y: Important → Not important
  - Do                     ← 其余子项的前四个是象限：
    - Finish the poster  ←   左上、右上、左下、右下
  - Schedule
  - Delegate
  - Delete

- Stakeholders #diagram/positioning  ← 坐标轴名称（可选）可以在末尾写范围 [起点, 终点]
  - x: Interest low → high [0, 10]
  - y: Power low → high [0, 10]
  - Keep satisfied         ← 不带数字的子项是四个角的名称：
  - Manage closely         ←   左上、右上、左下、右下
  - Monitor
  - Keep informed          ← 下面是 [x, y] 位置的点；第三个数决定圆的大小
  - Sponsor [8, 9]
  - Finance [3, 7, 120]

- Job offers #diagram/venn   ← 子项是两个或三个集合，以及它们的交集
  - Company A
    - Higher pay             ← 集合下的项目只属于这个集合
  - Company B
    - Remote work
  - Company A && Company B
    - Room to decide         ← 交集用 && 连接集合名称

- Retrospective #diagram/canvas  ← 子项是排在网格上的方框
  - Keep [1, 1]              ← [行, 列]：方框所在的位置
    - Short check-ins        ← 孙项是方框中的项目
  - Problem [2, 1]
  - Try [1-2, 2]             ← 写成范围就会跨越多个格子：第 2 列的第 1–2 行

- Hiring #diagram/stages           ← 阶段图：子项画成箭头形，从左到右
  - Apply
    - Online form            ← 孙项列在该阶段下面
  - Screen
  - Interview
  - Offer

- Literature screening #diagram/funnel  ← 漏斗：子项是阶段，从上到下
  - Found by search [1000]          ← [数量] 会显示保留的比例（↓ 12%）；年份等其他数字是名称的一部分
    - Database: Scopus           ← 孙项列在该阶段旁边
  - Kept after abstracts [120]
  - Kept after full text [25]

- PDCA #diagram/cycle               ← 循环图：根项目在中间
  - Plan                       ← 子项从顶部开始顺时针排列，最后一个回到第一个
    - Set a goal             ← 孙项是步骤外侧的备注
  - Do
  - Check
  - Act

- Maslow's hierarchy #diagram/pyramid  ← 金字塔：子项是各层，从窄的顶部到底部
  - Self-actualization
  - Esteem
    - Respect from others        ← 孙项列在该层旁边
  - Love and belonging
  - Safety
  - Physiological needs

- Circles of control #diagram/circles  ← 同心圆：子项是圆环，从内到外
  - Control
    - My actions                 ← 孙项放在圆环里面
  - Influence
  - Concern

- #diagram/concept-map              ← 每行一条连线
  - Photosynthesis - (makes) -> Oxygen
  - Respiration - (uses) -> Oxygen    ← 名称相同就是同一个概念：Oxygen 有两个来源
  - Plant -> Sunlight             ← 没有关系名称
  - Predator <- (eats) - Prey     ← 反向（Prey → Predator）
  - Cat <- (likes) -> Dog         ← 双向。也可以写 A <-> B
  - Sea - (borders) - Land        ← 无方向。也可以写 A -- B
  - Plant                         ← 还没有连线的概念

- #diagram/concept-map              ← 因果回路：关系写成 + 或 - 时画成符号
  - Population - (+) -> Births
  - Births - (+) -> Population
  - Deaths - (-) -> Population
```

在 KPI tree（也叫驱动树，即上面的第二个例子）中，项目末尾写上它的值，例如 `[6,000]` 或 `[2%]`。末尾写着 `[×]`、`[+]`、`[−]` 或 `[÷]` 的父项，会按子项的书写顺序由子项计算：`[−]` 和 `[÷]` 用第一个子项减去或除以其余子项（也可以写 `[*]`、`[x]`、`[-]` 和 `[/]`）。计算出的值显示在名称下面，第二个及之后的子项前面显示运算符，所以一个分支读起来就是一个算式：例子中显示 Customers = 500，Revenue = 1,500,000。父项也可以有自己的值，例如实际数字或目标，写在运算符前面：`[18,000,000 ×]`（或 `[18,000,000] [×]`）。在所有子项都有值之前，父项显示这个值；只剩一个子项没有值时，该子项会显示达到目标所需的值，因此可以从目标出发进行分解。所有子项都有值后，如果父项的值与计算值相差超过 1%，它会显示在计算值旁边，并且这一行会被列为问题。写在 `=` 后面的值，例如 `[=1,500,000 ×]`，只是计算值的备注，插件会忽略它。

在定位图中，x 越大越靠右，y 越大越靠上。坐标轴行末尾的范围 `[起点, 终点]` 会固定该轴，`起点` 在左端或下端，所以 `[2, 0]` 会把大的值放在左边。不写范围时，坐标轴从 0 到比最大值大的整数。虚线在每个范围的中点分割图。点也可以用全角的 `［ ］` 以及 `，` 或 `、` 来写。

维恩图的交集也可以用 `∩` 代替 `&&` 连接名称，两侧各留一个空格（全角的 `＆＆` 也可以）。集合名称中可以包含 `&` 或 `＆`，例如 `R&D` 或 `Research ＆ Development`。

画布的行和列从左上角开始，从 1 数起。没有写位置的方框会放进下一个空格；如果所有方框都没有位置，就排成普通的网格。画布的宽度到最右边的方框为止，空隙会保持空着。末尾用方括号写了金额的项目（例如 `Cash [300]`）会计入所在方框的合计。位置也可以用全角的 `［ ］` 和 `，` 或 `、` 来写。

概念图的行不一定要缩进，但缩进可以少打字：写在某个概念下面的行可以省略连线的起点，此时连线从该概念出发。例如在 `- Water` 下面写 `- (contains) -> Oxygen` 或 `-> Oxygen`，或者只写 `- Oxygen` 表示没有名称的连线。箭头也可以写成 `→ ← ↔ —`，括号也可以写成全角的 `（ ）`。从图中添加的行使用 `-`、`->` 和 `( )`，在任何键盘上都容易输入。

金字塔的模板是马斯洛需求层次，KPI tree 的模板把收入分解为客户数和客单价。插入菜单中还有：5 Whys 模板（每问一次“为什么？”就往下一层的议题树）、因果回路模板、OODA 循环（观察、判断、决策、行动的循环）、营销漏斗（认知、兴趣、考虑、购买、忠诚）、AARRR 漏斗、黄金圈（用同心圆表示为什么、怎么做、做什么）、空白 2×2 矩阵（四个未命名的象限），以及预设：艾森豪威尔矩阵、影响–投入矩阵、SWOT 分析和安索夫矩阵。维恩图有两个模板（两个集合及其交集，以及三个集合）和一个 3C 分析预设：顾客、竞争对手和公司，其中 `Customer && Company` 是顾客想要而竞争对手没有提供的东西。定位图有一个空白模板和三个预设：利益相关者地图（关注度和影响力）、风险地图（可能性和影响，1 到 5）和波士顿矩阵（PPM：相对市场份额和市场增长率，以销售额为圆的大小，四个角是明星、问题、现金牛和瘦狗）。画布有一个空白模板和四个预设：商业模式画布、精益画布、资产负债表（资产、负债和所有者权益，带金额）和 KPT 复盘（Keep、Problem、Try）。

- 以你在设置中列出的文字开头的项目不会画在图中。可以用于那些应该留在列表里但不想出现在图中的行，例如他人或工具留下的评论（例如以 `💬` 开头的项目）。它们仍保留在列表里，并随所属的项目一起移动
- 行末的块 ID（`^abc123`）在编辑后会保留

## 插入框架

- 把光标放在空的项目上（只有 `- ` 的行），行的右端会出现 `+`。点击它选择框架
- 输入 `/`，再输入 `framework` 或 `insert` 来查找命令（使用 Obsidian 的斜杠命令；命令名称始终是英文）
- 在项目中输入 ` #diagram/`，会出现种类的补全建议。如果该项目还没有子项，也会一并添加模板的子项

用 `+` 或命令插入时，框架会立即显示为图，可以直接输入根项目。

### 自己的片段

把常用的图保存下来，像模板一样再次插入。在图的复制菜单中选择"保存为片段…"（也可以运行命令"Save diagram as snippet"），起个名字，图的列表就会作为笔记保存到 `Diagram snippets` 文件夹。片段按名称排序，显示在 `+` 菜单和"Insert framework…"的最前面。片段就是普通的笔记，也可以手动编写或修改；要删除时，删除那篇笔记即可。不以 `#diagram/…` 项目开头的片段会作为普通列表插入，不会变成图。

## 图在哪里显示

- **编辑器中**：把光标放在项目上，运行命令“Toggle diagram / bullets”（可以在“设置 → 快捷键”中分配快捷键；插件默认不设置），或者点击 `#diagram/…` 行右端的图标。该项目及其下面的行会在原地变成图。图的工具栏中的“列表”按钮（带返回箭头）会把它变回列表。每篇笔记会记住你变成图的项目，直到关闭 Obsidian
- **阅读视图和悬停预览**：图在原地绘制。可以用“以列表显示 / 以图显示”切换
- **侧边栏**（命令“Open diagram pane”）：显示当前打开的笔记的图。它会随着你输入而跟随列表变化，点击项目会把编辑器的光标移到对应的行。在打开之前不会显示

## 设置

- **不在图中显示的项目**：以这些文字开头的项目及其下面的行不会画在图中。每行一个。默认为空
- **输入辅助**：关闭会妨碍你的功能。默认全部开启
  - **补全标签**：在列表行中输入 `#diagram/` 时，列出可插入的框架。关闭后会显示 Obsidian 自带的标签补全
  - **在空行显示 + 按钮**：在空的列表行右侧显示 `+` 按钮，用于打开框架菜单。关闭后仍可用 `/` 命令插入框架
  - **在带标签的行显示图标**：在 `#diagram/…` 行的右端显示图标，点击即可变成图。关闭后仍可用命令“Toggle diagram / bullets”变成图
- **菜单中显示的框架**：在 `+` 菜单、`/` 命令和 `#diagram/` 补全中开启或关闭框架，并通过拖动改变顺序（“恢复默认顺序”按钮会恢复默认顺序：与上面的“图的种类”一样按类别分组、常用的在前，每个种类后面跟着它的模板）。关闭某项不会影响已经写好的图
- **标签前缀**：标记框架的标签。默认是 `diagram`，写成 `#diagram/issue-tree`。如果 `#diagram/` 与你已经在用的标签冲突，可以修改
- **片段文件夹**：读取和保存片段的文件夹。默认是 `Diagram snippets`，其子文件夹中的笔记也包括在内
- **语言**：自动（跟随 Obsidian 的显示语言）、English、日本語、简体中文、繁體中文或한국어。它会改变图、按钮和通知中的文字（已打开的图会在重新绘制时切换）。命令名称保持英文

## 在图中操作

也可以不写列表，只在图上搭建：在空列表项末尾的“+”中选一个模板，再用选中项目时出现的按钮添加或修改。列表会随之写好。

![只用图上的按钮搭建一棵 issue tree，最后切回列表](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo-gui.gif)

| 操作 | 树类图（议题树、KPI tree、鱼骨图、阶段图、漏斗、循环图、金字塔、同心圆） | 概念图 |
|---|---|---|
| 点击 | 选中（在侧边栏中还会移动编辑器的光标） | 相同 |
| Tab / Enter | 添加子项 / 添加同级 | 从该概念添加连线 / 添加下一行 |
| F2、双击 | 重命名 | 重命名概念（在它出现的每一行） |
| 双击连线标签 | — | 编辑关系 |
| Del | 连同子项一起删除 | 删除写有该概念或连到它的行（它们下面的行会保留） |
| 拖到另一个项目上 | 移到它下面 | 连接两者（添加一行 `source -> target`） |
| 方向键 | 按大纲顺序在项目之间移动 | 相同 |

在 2×2 矩阵中，在象限上按 Tab 会向其中添加项目，在项目上按 Tab 或 Enter 会添加下一个项目，把项目拖到另一个象限会把它移过去。

在维恩图中，在集合或交集上按 Tab 会向其中添加项目，在标题上按 Tab 会添加集合（最多三个）。要向还没有列表项的交集添加项目，点击该交集并按“＋项目”；它会添加 `A && B` 列表项以及该项目。把项目拖到另一个区域，或者按“移动”再点击该区域，就会把它移过去。移到还没有列表项的交集时，会添加一个，例如 `A && B`。重命名集合时，交集中的名称也会一起改变。

在定位图中，拖动点即可移动它：列表项中的数字会随之改变，四舍五入到坐标轴范围的十分之一。在手机或平板上，点击该点，按“移动”，再点击要放置的位置。在标题上按 Tab，或在点上按 Tab 或 Enter，会在中间添加一个点。重命名点时，数字保持不变。

在画布中，在方框上按 Tab，或在项目上按 Enter，会添加一个项目。使用鼠标时，拖动方框可以移动它，拖动它的左、右或下边缘可以改变大小；把项目拖到另一个方框上，就会移到那个方框。在手机或平板上，点击方框后，在它能扩展的方向上会出现细条：点击细条扩展一格，点击内侧的小箭头缩小一格；按“移动”再点击空格，可以移动方框。空格中的 + 会在那里添加方框，右侧细长的 + 列会在新的一列中添加方框；最右边的一列再次变空时，画布会变窄。移动方框或改变大小时，会给所有方框写上位置，所以其他方框不会移动。

在画布、2×2 矩阵、维恩图和定位图中，可以选中多个项目（画布中是方框里的项目，定位图中是点）一次删除。使用鼠标时，从空白处拖动，或在任意位置按住 Shift 拖动，可以框选；按住 Shift 点击可以逐个添加或取消。在手机或平板上，点击一个项目，按“选择”，再点击其他项目。然后按 Del 或“删除”并确认，就会连同其下的项目一起删除。

点击项目时，旁边会出现一个小的操作气泡：添加子项或同级（在概念图中是连线或下一行）、编辑、移动（在概念图中是连接）和删除。要移动时，按“移动”，再点击新的上级项目、概念或象限。在手机或平板上就用这种方式编辑，滑动则照常滚动图；使用鼠标时也可以拖动。

在手机或平板上，比屏幕宽的图在打开时会缩小到适应宽度（最小到一半大小）。工具栏中的缩放按钮显示当前大小；按下它可以选择大小或重新适应宽度。一旦选择了大小，图会保持该大小。

[Outliner](https://github.com/vslinko/obsidian-outliner) 插件和本插件很搭：它可以直接调整列表本身，例如连同子项一起上下移动项目或改变缩进，以及折叠分支。图跟随列表，所以每次修改后都会重新绘制。

### 理由与反对（论证图）

在议题树中，用 `(+)` 开头表示理由，用 `(-)` 开头表示反对（全角的 `（＋）` 和 `（－）` 也可以）。理由带蓝色标记，反对带红色标记。针对主张的反对，如果下面没有 `(-)`（还没有反驳），会显示为虚线边框，并且图上方的栏会列出这些尚未回应的反对。反对下面的 `(-)` 是反驳：它支持主张，所以本身不会被列出。在图中重命名项目时，标记会保留。插入菜单中有“Argument map”模板。

```
- We should move to a four-day week #diagram/issue-tree
  - (+) Productivity went up in trials
    - (-) Only in some industries   ← 尚未回应
  - (-) Customer support gets thinner
    - (-) Shifts can cover it       ← 这是反驳，所以这个反对已被回应
```

### 回路

图会找出回路：沿着箭头回到出发点的路径（双向连线两个方向都算；无方向的连线不算）。每个回路的中间会显示一个标记：

- **R1、R2、…** 增强回路：每条连线都有符号，并且其中 `-` 的数量是偶数
- **B1、B2、…** 调节回路：每条连线都有符号，并且其中 `-` 的数量是奇数
- **↻1、↻2、…** 至少有一条连线没有符号的回路

把鼠标悬停在标记上会突出显示它的连线和概念；点击它可以保持突出显示。最多显示 30 个回路。

### 跨笔记共享的概念

把概念只写成链接，例如 `[[Oxygen]]` 或 `[[Oxygen|O2]]`，它在所有链接到同一笔记的概念图中就是同一个概念。在概念图的工具栏中按**其他笔记**，还会画出其他笔记的概念图连到这些概念的连线。它们是虚线，在这里不能编辑；点击可以打开写有它的笔记。只画出与共享概念相接的连线，不画其他图的其余部分。

为了找到它们，并且只在**其他笔记**开启时，插件会读取库中带有概念图标签的笔记。没有任何内容离开你的库：插件不发出任何网络请求。

### 写错时

图会尽量画出能画的部分，图上方的栏会列出需要修改的行以及原因。点击其中一项可以跳到该行。它能发现：无法读取的关系（`A - (makes) B` 会变成一个概念）、缺少一端的箭头、2×2 矩阵中的第五个象限、维恩图中的第四个集合、没有指明两个或三个集合的交集、定位图中的第五个角名称（通常是缺少数字的点）、超出坐标轴所写范围的点、在画布中占用同一格的两个方框，以及与子项计算值不一致的 KPI tree 的值。

笔记在编辑器中打开时，对图的编辑会通过编辑器进行，所以即使焦点在编辑器内的图中，Cmd+Z 也能撤销它们。

## 运行要求

Obsidian 1.13 或更高版本，桌面端和移动端均可。从 0.1.3 版起，设置使用 Obsidian 1.13 新增的设置 API，因此也会出现在设置搜索中。在 Obsidian 1.8.7 到 1.12 上，Obsidian 会安装可以在那里运行的 0.1.2 版。

## 给 AI 智能体

要向聊天 AI 询问某张图，可以按图的工具栏中的“复制”（在手机上是图标），或者把光标放在图中运行命令“Copy diagram for AI”，然后粘贴到聊天中。你会得到这张图的列表（KPI tree 计算出的值会以 `[=1,500,000 ×]` 的形式写入）、需要修改的行，以及来自下面技能的、插件如何读取这类图的说明，这样 AI 就可以用能粘贴回笔记的列表来回复。“复制为 JSON”（以及命令“Copy diagram as JSON”）则把同一张图作为结构化数据给出。

本仓库包含一个智能体技能 [`skills/visual-problem-solving-frameworks/`](skills/visual-problem-solving-frameworks/SKILL.md)。它教会读取 `SKILL.md` 技能的 AI 智能体（Claude Code、Codex、Gemini CLI、Cursor、GitHub Copilot 等）在帮你写笔记时使用这些图：在结构有帮助的地方加一张小图、在你要求时画图，以及读取和修正你已有的图。它附带一个检查工具，用本插件自己的解析器读取笔记，输出每张图的结构和需要修改的行。检查工具只需要 Node.js 18 或更高版本：

```
node skills/visual-problem-solving-frameworks/scripts/check.mjs path/to/note.md
```

要用 [skills](https://github.com/vercel-labs/skills) CLI（Node.js 22.20 或更高版本）安装这个技能，请在库的文件夹中运行以下命令，这样在库中工作的智能体就会使用它：

```
cd path/to/your/vault
npx skills add otakumesi/obsidian-visual-problem-solving-frameworks
```

加上 `-a claude-code`（或 `codex`、`cursor`、…）可以选择哪些智能体获得它，加上 `-g` 则为你所有的文件夹安装，而不只是这个库。之后运行 `npx skills update` 可以获取新版本。

要手动安装，把 `skills/visual-problem-solving-frameworks` 文件夹复制到智能体的技能文件夹中：例如 Claude Code 是 `~/.claude/skills/`，读取共享文件夹的智能体则是项目中的 `.agents/skills/`。不同智能体查找的位置不同，请查看你所用智能体的文档。对于不支持技能的智能体，可以让它读取 `SKILL.md`，例如在你的 `AGENTS.md` 中指向它。

## 需求与贡献

如果你想要某种图或框架，或者发现有东西不能正常工作，请提交 [Issue](https://github.com/otakumesi/obsidian-visual-problem-solving-frameworks/issues)。说明你会在哪里使用它、想怎样用列表来写，会很有帮助。也欢迎 Pull Request。我们建议先让 AI 编程智能体（例如 Claude Code 或 Codex）读一遍仓库，再由它写出大部分修改；`AGENTS.md`（Claude Code 通过 `CLAUDE.md` 读取）说明了代码的结构和需要检查的内容。提交之前，请确认 `npm test` 和 `npm run typecheck` 能通过（见下面的“构建与测试”）。

也欢迎新增语言和修正翻译。插件的所有文字，无论哪种语言，都是由 AI 写的。英文和日文由我本人检查；简体中文、繁体中文和韩文是直接使用的 AI 翻译，还没有人检查过。这份 README 也是 AI 翻译。要新增或修正某种语言，请提交 Pull Request，添加或修改 `src/lang/` 中的文件（英文和日文在 `src/i18n.ts` 中），如果愿意，也可以附上翻译的 README。

## 构建与测试

```
npm run dev        # 带 source map 构建到 dist/，并在修改时重新构建
npm run build      # 把 main.js、manifest.json 和 styles.css 的发布版（压缩）构建到 dist/
npm run build:skill  # 从 tools/check.ts 重新构建技能的检查工具（skills/…/scripts/check.mjs）；npm run build 也会执行这一步
npm test           # 编辑函数的测试
npm run typecheck
```

发布时，运行 `npm version patch`（或 minor/major）并推送标签。GitHub Actions 会构建并创建一个发布草稿。

`harness/index.html` 是一个不用 Obsidian 也能试用图的页面。用 `npm run harness` 构建，再用 `python3 -m http.server` 打开。
