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
	hint: 'Tab 子 · Enter 兄弟 · F2 書き換え · Del 消す · ドラッグ 付け替え',
	zoomOut: '小さく',
	zoomReset: '元の大きさ',
	zoomIn: '大きく',
	backToBullets: '箇条書きに戻す',
	showBullets: '箇条書きで見る',
	showDiagram: '図で見る',
	// 確かめる・知らせる
	confirmDeleteMany: (name: string, n: number) => `「${name}」は ${n} か所に出てきます。全部消しますか（その下の項目とコメントも消えます）`,
	confirmDeleteOne: (name: string) => `「${name}」を、その下の項目とコメントごと消しますか`,
	confirmDeleteEdgeTarget: 'この矢印の先の概念には、下に項目があります。一緒に消しますか',
	delete: '消す',
	cancel: 'やめる',
	stale: 'ノートが変わったので、図を描き直しました。もう一度やってください',
	staleError: 'ノートが図を描いたあとに変わりました',
	moveIntoSelf: '自分の中へは動かせません',
	noToolAtCursor: 'カーソルのある項目に #tool/issue-tree か #tool/concept-map が付いていません',
	// 編集画面のボタン
	makeDiagram: (key: string) => `図にする（${key}）`,
	insertPart: 'パーツを差し込む',
	// コマンド
	cmdToggle: 'パーツ: 図と箇条書きを切り替える',
	cmdInsertMenu: 'パーツ: 差し込む（一覧から選ぶ）',
	cmdInsert: (name: string) => `パーツ: ${name} を差し込む`,
	cmdOpenView: 'パーツ: 図のペインを開く',
	// ペイン
	viewTitle: '図',
	viewNoNote: 'ノートを開くと、ここに図が出ます。',
	viewNoTool: 'このノートには、#tool/issue-tree か #tool/concept-map の付いた項目がありません。'
		+ 'コマンド「パーツ: Issue tree を差し込む」「パーツ: Concept map を差し込む」で始められます。',
	untitled: '（無題）',
	// パーツ
	issueTreeDesc: '問いを、答えの候補に分けていく木',
	issueTreeRoot: '問い',
	issueTreeChildren: ['論点1', '論点2'],
	conceptMapDesc: '概念どうしを「関係 → 概念」でつなぐ図',
	conceptMapRoot: '中心の概念',
	conceptMapChildren: ['関係 → 概念'],
	// 設定
	settingLang: '言語',
	settingLangDesc: '図やコマンドの言葉。「自動」は Obsidian の表示言語に合わせる。コマンド名は切り替えるとすぐ変わり、開いている図は描き直したときに変わる',
	langAuto: '自動',
	langJa: '日本語',
	langEn: 'English',
};

type Strings = typeof ja;

const en: Strings = {
	hint: 'Tab child · Enter sibling · F2 rename · Del delete · Drag to move',
	zoomOut: 'Zoom out',
	zoomReset: 'Actual size',
	zoomIn: 'Zoom in',
	backToBullets: 'Back to bullets',
	showBullets: 'Show as bullets',
	showDiagram: 'Show as diagram',
	confirmDeleteMany: (name, n) => `"${name}" appears in ${n} places. Delete all of them (with the items and comments under them)?`,
	confirmDeleteOne: (name) => `Delete "${name}" with the items and comments under it?`,
	confirmDeleteEdgeTarget: 'The concept this arrow points to has items under it. Delete them too?',
	delete: 'Delete',
	cancel: 'Cancel',
	stale: 'The note changed, so the diagram was redrawn. Please try again.',
	staleError: 'The note changed after the diagram was drawn',
	moveIntoSelf: 'Cannot move an item into itself',
	noToolAtCursor: 'The item at the cursor has no #tool/issue-tree or #tool/concept-map tag',
	makeDiagram: (key) => `Show as diagram (${key})`,
	insertPart: 'Insert a part',
	cmdToggle: 'Parts: Toggle diagram / bullets',
	cmdInsertMenu: 'Parts: Insert (choose from list)',
	cmdInsert: (name) => `Parts: Insert ${name}`,
	cmdOpenView: 'Parts: Open diagram pane',
	viewTitle: 'Diagram',
	viewNoNote: 'Open a note to see its diagram here.',
	viewNoTool: 'This note has no item tagged #tool/issue-tree or #tool/concept-map. '
		+ 'Start with the command "Parts: Insert Issue tree" or "Parts: Insert Concept map".',
	untitled: '(untitled)',
	issueTreeDesc: 'Break a question down into possible answers',
	issueTreeRoot: 'Question',
	issueTreeChildren: ['Issue 1', 'Issue 2'],
	conceptMapDesc: 'Link concepts with "relation → concept"',
	conceptMapRoot: 'Central concept',
	conceptMapChildren: ['relation → concept'],
	settingLang: 'Language',
	settingLangDesc: 'Language for diagrams and commands. "Auto" follows Obsidian\'s display language. Command names change at once; open diagrams change when they are redrawn.',
	langAuto: 'Auto',
	langJa: '日本語',
	langEn: 'English',
};

const TABLE: Record<Lang, Strings> = { ja, en };

/** 今の言語の言葉の一覧 */
export function t(): Strings {
	return TABLE[current];
}
