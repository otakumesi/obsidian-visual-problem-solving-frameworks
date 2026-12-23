// 画面に出す言葉。日本語と英語を切り替える。
// このファイルは obsidian を読み込まない（core の試験からも使うため）。言語の判定は main.ts で行う。

export type Lang = 'ja' | 'en';
export type LangSetting = 'auto' | Lang;

let current: Lang = 'ja';

export function setLang(lang: Lang) {
	current = lang;
}

export function getLang(): Lang {
	return current;
}

/** Obsidian の表示言語（"ja"、"en"、"zh-TW" など）から、このプラグインの言語を決める */
export function resolveLang(setting: LangSetting, appLanguage: string | null | undefined): Lang {
	if (setting !== 'auto') return setting;
	return (appLanguage ?? '').toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

const ja = {
	// 図のツールバー
	hintTree: 'Tab 子 · Enter 兄弟 · F2 書き換え · Del 消す · ドラッグ 付け替え',
	hintGraph: 'Tab 線を足す · Enter 隣に足す · F2 書き換え · Del 消す · ドラッグ つなぐ',
	hintMatrix: 'Tab・Enter 項目を足す · F2 書き換え · Del 消す · ドラッグ 枠を移る',
	zoomOut: '小さく',
	zoomReset: '元の大きさ',
	zoomIn: '大きく',
	backToBullets: '箇条書きに戻す',
	showBullets: '箇条書きで見る',
	showDiagram: '図で見る',
	// 確かめる・知らせる
	confirmDeleteMany: (name: string, n: number) => `「${name}」は ${n} か所に出てきます。全部消しますか（その下の項目とコメントも消えます）`,
	confirmDeleteOne: (name: string) => `「${name}」を、その下の項目とコメントごと消しますか`,
	confirmDeleteLines: (name: string, n: number) => `「${name}」を書いた行と、つながる線の行（${n} 行）を消しますか。下に書いた行は残ります`,
	delete: '消す',
	cancel: 'やめる',
	stale: 'ノートが変わったので、図を描き直しました。もう一度やってください',
	staleError: 'ノートが図を描いたあとに変わりました',
	moveIntoSelf: '自分の中へは動かせません',
	noToolAtCursor: 'カーソルのある項目に #tool/issue-tree か #tool/concept-map が付いていません',
	// 編集画面のボタン
	makeDiagram: (key: string) => `図にする（${key}）`,
	insertPart: 'パーツを差し込む',
	// ペイン
	viewTitle: '図',
	viewNoNote: 'ノートを開くと、ここに図が出ます。',
	viewNoTool: 'このノートには、#tool/issue-tree か #tool/concept-map の付いた項目がありません。'
		+ 'コマンド「パーツ: Issue tree を差し込む」「パーツ: Concept map を差し込む」で始められます。',
	untitled: '（無題）',
	// パーツ
	matrixName: '2×2 matrix',
	blankMatrixName: 'Blank 2×2 matrix',
	matrixDesc: '名前のない4つの枠から始める。軸の名前は「x: …」「y: …」の子で足せる',
	matrixRoot: 'テーマ',
	matrixChildren: ['', '', '', ''],
	quadrantPlaceholders: ['左上', '右上', '左下', '右下'],
	eisenhowerName: 'Eisenhower matrix',
	eisenhowerDesc: '緊急さと重要さで、やることを分ける',
	eisenhowerRoot: 'やること',
	eisenhowerChildren: ['x: 緊急 → 緊急でない', 'y: 重要 → 重要でない', '今すぐやる', '予定に入れる', '任せる', 'やめる'],
	impactEffortName: 'Impact–effort matrix',
	impactEffortDesc: '効果と手間で、手を付ける順を決める',
	impactEffortRoot: '打ち手',
	impactEffortChildren: ['x: 手間が小さい → 大きい', 'y: 効果が大きい → 小さい', 'すぐやる', '大きな取り組み', '手が空いたら', 'やらない'],
	swotName: 'SWOT analysis',
	swotDesc: '内と外、良いと悪いで、置かれた状況を分ける',
	swotRoot: '対象',
	swotChildren: ['x: 役に立つ → 害になる', 'y: 内部 → 外部', '強み', '弱み', '機会', '脅威'],
	missingQuadrant: '（枠がない）',
	loopKind: { R: '強め合うループ', B: '釣り合うループ', none: 'ループ（符号のない線を含む）' },
	problemsTitle: (n: number) => `書き方の崩れ ${n} 件：`,
	unansweredTitle: (n: number) => `答えていない反論 ${n} 件：`,
	problemLine: (line: number, msg: string) => `${line} 行目 ${msg}`,
	problem: {
		badLabel: '関係は「A - (関係) -> B」の形で書く。図では、行全体を1つの概念にしています',
		noTarget: '矢印の先に概念がない',
		noSource: '矢印の元に概念がない（行の頭に書くか、概念の下に入れる）',
		extraQuadrant: '枠は4つまで。5つ目からは図に出していません',
	},
	issueTreeDesc: '問いを、答えの候補に分けていく木',
	issueTreeRoot: '問い',
	issueTreeChildren: ['論点1', '論点2'],
	fishboneDesc: '結果の原因を、分類ごとの骨に並べる図（特性要因図）',
	fishboneRoot: '結果',
	fishboneChildren: ['人', '- 原因', '方法', '道具', '環境'],
	funnelDesc: '上から下へ段ごとに絞り込む図。段に数を書くと、残った割合を出す',
	funnelRoot: '文献の絞り込み',
	funnelChildren: ['検索で見つかった 1000', '- データベース: Scopus', '抄録で残った 120', '本文で残った 25'],
	circlesDesc: '内側から外側へ輪を重ねる図（自分で変えられること・影響できること・変えられないこと など）',
	circlesRoot: '自分にできること',
	circlesChildren: ['変えられる', '- 自分の行動', '影響できる', '- チームの決め方', '変えられない', '- 天気'],
	cycleDesc: '手順を円の上に並べ、最後から最初へ戻る図（PDCA など）',
	cycleRoot: 'PDCA',
	cycleChildren: ['計画', '実行', '評価', '改善'],
	fiveWhysDesc: '「なぜ？」を5回くり返して、根っこの原因へ降りる',
	fiveWhysRoot: '問題',
	argumentDesc: '主張の下に、(+) 根拠と (-) 反論を並べる。答えていない反論に印が付く',
	argumentRoot: '主張',
	argumentChildren: ['(+) 根拠', '(-) 反論', '- (-) 反論への答え'],
	fiveWhysChildren: ['なぜ？', '- なぜ？', '\t- なぜ？', '\t\t- なぜ？', '\t\t\t- なぜ？'],
	conceptMapDesc: '1行に1本、「概念 - (関係) -> 概念」で線を書く図',
	conceptMapChildren: ['概念A - (関係) -> 概念B', '概念C - (関係) -> 概念B'],
	causalLoopDesc: '原因と結果を、+（同じ向きに動く）か -（逆に動く）でつなぐ図',
	causalLoopChildren: ['人口 - (+) -> 出生数', '出生数 - (+) -> 人口', '人口 - (+) -> 死亡数', '死亡数 - (-) -> 人口'],
	// 設定
	settingHidden: '図に出さない項目',
	settingHiddenDesc: 'この言葉で始まる項目は、下の行ごと図に出さない（箇条書きには残り、項目を動かすと一緒に動く）。1行に1つ。例: コメントの印の「💬」',
	settingTag: 'タグの頭',
	settingParts: 'メニューに出すパーツ',
	settingPartsDesc: '+ のメニュー・/ のコマンド・#tool/ の補完に出すものと、その並び。外しても、すでに書いた図はそのまま描く',
	settingPartsReset: '並びを戻す',
	moveUp: '上へ',
	moveDown: '下へ',
	settingTagDesc: 'パーツの印のタグ。「tool」なら #tool/issue-tree のように書く。英数字・-・_・/ だけ',
	settingLang: '言語',
	settingLangDesc: '図・ボタン・お知らせの言葉。「自動」は Obsidian の表示言語に合わせる。開いている図は、描き直したときに変わる。コマンド名は、/ で呼びやすいように英語のまま',
	langAuto: '自動',
	langJa: '日本語',
	langEn: 'English',
};

type Strings = typeof ja;

const en: Strings = {
	hintTree: 'Tab child · Enter sibling · F2 rename · Del delete · Drag to move',
	hintGraph: 'Tab add a link · Enter add next · F2 rename · Del delete · Drag to connect',
	hintMatrix: 'Tab/Enter add item · F2 rename · Del delete · Drag to another quadrant',
	zoomOut: 'Zoom out',
	zoomReset: 'Actual size',
	zoomIn: 'Zoom in',
	backToBullets: 'Back to bullets',
	showBullets: 'Show as bullets',
	showDiagram: 'Show as diagram',
	confirmDeleteMany: (name, n) => `"${name}" appears in ${n} places. Delete all of them (with the items and comments under them)?`,
	confirmDeleteOne: (name) => `Delete "${name}" with the items and comments under it?`,
	confirmDeleteLines: (name: string, n: number) => `Delete the ${n} lines that name "${name}" or link to it? Lines under them stay.`,
	delete: 'Delete',
	cancel: 'Cancel',
	stale: 'The note changed, so the diagram was redrawn. Please try again.',
	staleError: 'The note changed after the diagram was drawn',
	moveIntoSelf: 'Cannot move an item into itself',
	noToolAtCursor: 'The item at the cursor has no #tool/issue-tree or #tool/concept-map tag',
	makeDiagram: (key) => `Show as diagram (${key})`,
	insertPart: 'Insert a part',
	viewTitle: 'Diagram',
	viewNoNote: 'Open a note to see its diagram here.',
	viewNoTool: 'This note has no item tagged #tool/issue-tree or #tool/concept-map. '
		+ 'Start with the command "Parts: Insert Issue tree" or "Parts: Insert Concept map".',
	untitled: '(untitled)',
	matrixName: '2×2 matrix',
	blankMatrixName: 'Blank 2×2 matrix',
	matrixDesc: 'Start from four unnamed quadrants. Add axis names as "x: …" and "y: …" children',
	matrixRoot: 'Topic',
	matrixChildren: ['', '', '', ''],
	quadrantPlaceholders: ['Top left', 'Top right', 'Bottom left', 'Bottom right'],
	eisenhowerName: 'Eisenhower matrix',
	eisenhowerDesc: 'Sort tasks by urgency and importance',
	eisenhowerRoot: 'Tasks',
	eisenhowerChildren: ['x: Urgent → Not urgent', 'y: Important → Not important', 'Do', 'Schedule', 'Delegate', 'Delete'],
	impactEffortName: 'Impact–effort matrix',
	impactEffortDesc: 'Decide what to do first by impact and effort',
	impactEffortRoot: 'Ideas',
	impactEffortChildren: ['x: Low effort → High effort', 'y: High impact → Low impact', 'Quick wins', 'Major projects', 'Fill-ins', 'Thankless tasks'],
	swotName: 'SWOT analysis',
	swotDesc: 'Sort the situation into internal/external and helpful/harmful',
	swotRoot: 'Subject',
	swotChildren: ['x: Helpful → Harmful', 'y: Internal → External', 'Strengths', 'Weaknesses', 'Opportunities', 'Threats'],
	missingQuadrant: '(no quadrant)',
	loopKind: { R: 'Reinforcing loop', B: 'Balancing loop', none: 'Loop (has unsigned links)' },
	unansweredTitle: (n: number) => `${n} unanswered objection${n === 1 ? '' : 's'}:`,
	problemsTitle: (n: number) => `${n} line${n === 1 ? '' : 's'} to fix:`,
	problemLine: (line: number, msg: string) => `line ${line}: ${msg}`,
	problem: {
		badLabel: 'write a relation as "A - (relation) -> B". The diagram shows the whole line as one concept',
		noTarget: 'the arrow points to no concept',
		noSource: 'the arrow comes from no concept (write one before it, or put the line under a concept)',
		extraQuadrant: 'a matrix has four quadrants. The fifth and later are not shown',
	},
	issueTreeDesc: 'Break a question down into possible answers',
	issueTreeRoot: 'Question',
	issueTreeChildren: ['Issue 1', 'Issue 2'],
	fishboneDesc: 'Sort the causes of an effect onto one bone per category (Ishikawa diagram)',
	fishboneRoot: 'Effect',
	fishboneChildren: ['People', '- Cause', 'Methods', 'Tools', 'Environment'],
	funnelDesc: 'Narrow down stage by stage. Put a number in a stage to see how much is kept',
	funnelRoot: 'Literature screening',
	funnelChildren: ['Found by search 1000', '- Database: Scopus', 'Kept after abstracts 120', 'Kept after full text 25'],
	circlesDesc: 'Rings from the inside out (what you control, what you influence, what you cannot change, …)',
	circlesRoot: 'Circles of control',
	circlesChildren: ['Control', '- My actions', 'Influence', '- How the team decides', 'Concern', '- The weather'],
	cycleDesc: 'Steps around a circle that lead back to the first (PDCA and the like)',
	cycleRoot: 'PDCA',
	cycleChildren: ['Plan', 'Do', 'Check', 'Act'],
	fiveWhysDesc: 'Ask "why?" five times to get down to the root cause',
	fiveWhysRoot: 'Problem',
	argumentDesc: 'List (+) reasons and (-) objections under a claim. Unanswered objections are marked',
	argumentRoot: 'Claim',
	argumentChildren: ['(+) Reason', '(-) Objection', '- (-) Rebuttal'],
	fiveWhysChildren: ['Why?', '- Why?', '\t- Why?', '\t\t- Why?', '\t\t\t- Why?'],
	conceptMapDesc: 'One link per line: "concept - (relation) -> concept"',
	conceptMapChildren: ['Concept A - (relation) -> Concept B', 'Concept C - (relation) -> Concept B'],
	causalLoopDesc: 'Link causes and effects with + (move together) or - (move opposite)',
	causalLoopChildren: ['Population - (+) -> Births', 'Births - (+) -> Population', 'Population - (+) -> Deaths', 'Deaths - (-) -> Population'],
	settingHidden: 'Items to keep out of diagrams',
	settingHiddenDesc: 'Items starting with one of these are not drawn, nor the lines under them (they stay in the bullets and move with their item). One per line. Example: "💬" for comments.',
	settingTag: 'Tag prefix',
	settingParts: 'Parts in menus',
	settingPartsDesc: 'Parts offered by the + menu, the / commands and #tool/ completion, and their order. Turning one off does not change diagrams you have already written.',
	settingPartsReset: 'Reset order',
	moveUp: 'Move up',
	moveDown: 'Move down',
	settingTagDesc: 'The tag that marks a part. With "tool" you write #tool/issue-tree. Letters, digits, -, _ and / only.',
	settingLang: 'Language',
	settingLangDesc: 'Language for diagrams, buttons and notices. "Auto" follows Obsidian\'s display language. Open diagrams change when they are redrawn. Command names stay in English.',
	langAuto: 'Auto',
	langJa: '日本語',
	langEn: 'English',
};

const TABLE: Record<Lang, Strings> = { ja, en };

/** 今の言語の言葉の一覧 */
export function t(): Strings {
	return TABLE[current];
}
