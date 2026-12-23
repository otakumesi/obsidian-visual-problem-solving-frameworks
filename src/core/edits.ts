// 図での操作を、箇条書きの行の書き換えにする。どれも新しい行の配列を返す純粋な関数。
import { parseLine, subtreeEnd, indentWidth, isHidden, type ParsedLine } from './outline.ts';
import { t as words } from '../i18n.ts';

export class StaleError extends Error {
	constructor() {
		super(words().staleError);
	}
}

export interface EditResult {
	lines: string[];
	/** 次に選ぶ行 */
	select?: number | null;
	/** 選んだ項目をすぐ書き換え状態にするか */
	edit?: boolean;
	/** 書き換える部分。'label' は concept map の矢印のことば */
	part?: 'node' | 'label';
	/** いま足したばかりの項目か（空のまま確定したら消す） */
	isNew?: boolean;
}

function check(lines: string[], line: number, expected: string) {
	if (line < 0 || line >= lines.length || lines[line] !== expected) throw new StaleError();
}

/** このノートの字下げの単位。タブが基本で、スペースで字下げしているノートならその幅 */
export function indentUnit(parsed: ParsedLine[]): string {
	for (const p of parsed) {
		if (p.bullet && p.indentStr.length > 0) {
			return p.indentStr.startsWith('\t') ? '\t' : p.indentStr.replace(/\t/g, '');
		}
	}
	return '\t';
}

function childIndent(parsed: ParsedLine[], i: number): string {
	const end = subtreeEnd(parsed, i);
	for (let j = i + 1; j < end; j++) if (parsed[j].bullet) return parsed[j].indentStr;
	return parsed[i].indentStr + indentUnit(parsed);
}

export function setContent(lines: string[], line: number, expected: string, content: string): string[] {
	check(lines, line, expected);
	const p = parseLine(lines[line]);
	const out = lines.slice();
	out[line] = p.prefix + content + p.blockId;
	return out;
}

/** 最後の子として足す */
export function addChild(lines: string[], line: number, expected: string, content: string): EditResult {
	check(lines, line, expected);
	const parsed = lines.map(parseLine);
	const end = subtreeEnd(parsed, line);
	const out = lines.slice();
	out.splice(end, 0, `${childIndent(parsed, line)}- ${content}`);
	return { lines: out, select: end, edit: true, isNew: true };
}

/** すぐ後ろの兄弟として足す */
export function addSibling(lines: string[], line: number, expected: string, content: string): EditResult {
	check(lines, line, expected);
	const parsed = lines.map(parseLine);
	const end = subtreeEnd(parsed, line);
	const out = lines.slice();
	out.splice(end, 0, `${parsed[line].indentStr}- ${content}`);
	return { lines: out, select: end, edit: true, isNew: true };
}

/**
 * 1行だけ消す。下の行は1段浅くして残す（入れ子に意味のない concept map 用）。
 * すぐ下の、図に出さない項目（コメントなど）は、その行についたものなので一緒に消す
 */
export function removeLine(lines: string[], line: number, expected: string): string[] {
	check(lines, line, expected);
	const parsed = lines.map(parseLine);
	const end = subtreeEnd(parsed, line);
	const own = parsed[line].indentStr;
	const child = childIndent(parsed, line);
	const kept: string[] = [];
	for (let j = line + 1; j < end; j++) {
		const p = parsed[j];
		if (p.bullet && p.indentStr === child && isHidden(p.content)) {
			j = subtreeEnd(parsed, j) - 1;
			continue;
		}
		kept.push(lines[j].startsWith(child) ? own + lines[j].slice(child.length) : lines[j]);
	}
	return [...lines.slice(0, line), ...kept, ...lines.slice(end)];
}

/** removeLine を何行かまとめて。下の行から消すので、行番号はずれない */
export function removeLinesOnly(lines: string[], targets: { line: number; expected: string }[]): string[] {
	let out = lines;
	for (const tg of [...targets].sort((a, b) => b.line - a.line)) out = removeLine(out, tg.line, tg.expected);
	return out;
}

/** 項目を、子ごと消す（その下のAIのコメントも一緒に消える） */
export function removeNode(lines: string[], line: number, expected: string): string[] {
	check(lines, line, expected);
	const parsed = lines.map(parseLine);
	const end = subtreeEnd(parsed, line);
	const out = lines.slice();
	out.splice(line, end - line);
	return out;
}

/** いくつもの行を消す。下から消すので、行番号はずれない */
export function removeNodes(lines: string[], targets: { line: number; expected: string }[]): string[] {
	let out = lines;
	const sorted = [...targets].sort((a, b) => b.line - a.line);
	for (const t of sorted) out = removeNode(out, t.line, t.expected);
	return out;
}

/** 項目を子ごと、target の最後の子へ動かす */
export function moveNode(
	lines: string[], line: number, expected: string, target: number, targetExpected: string,
): EditResult {
	check(lines, line, expected);
	check(lines, target, targetExpected);
	const parsed = lines.map(parseLine);
	const end = subtreeEnd(parsed, line);
	if (target >= line && target < end) throw new Error(words().moveIntoSelf);
	const unit = indentUnit(parsed);
	const unitW = indentWidth(unit) || 1;
	const base = parsed[line].width;
	const newBase = childIndent(parsed, target);
	const block = lines.slice(line, end).map((l) => {
		if (l.trim() === '') return '';
		const lead = /^[ \t]*/.exec(l)![0];
		const rel = Math.max(0, indentWidth(lead) - base);
		return newBase + unit.repeat(Math.round(rel / unitW)) + l.slice(lead.length);
	});
	const rest = lines.slice(0, line).concat(lines.slice(end));
	const t = target > line ? target - (end - line) : target;
	const restParsed = rest.map(parseLine);
	const insertAt = subtreeEnd(restParsed, t);
	rest.splice(insertAt, 0, ...block);
	return { lines: rest, select: insertAt };
}

// ── 書き戻しの形 ───────────────────────────────

export interface LineChange {
	from: number;
	to: number;
	lines: string[];
}

/** 変わった行の範囲を1つにまとめる。変わっていなければ null */
export function computeChange(oldLines: string[], newLines: string[]): LineChange | null {
	let p = 0;
	while (p < oldLines.length && p < newLines.length && oldLines[p] === newLines[p]) p++;
	if (p === oldLines.length && p === newLines.length) return null;
	let s = 0;
	while (
		s < oldLines.length - p && s < newLines.length - p &&
		oldLines[oldLines.length - 1 - s] === newLines[newLines.length - 1 - s]
	) s++;
	return { from: p, to: oldLines.length - s, lines: newLines.slice(p, newLines.length - s) };
}

export interface Pos { line: number; ch: number }
export interface TextChange { from: Pos; to: Pos; text: string }

/** 行の置き換えを、エディタの「位置から位置まで」の置き換えにする */
export function toTextChange(oldLines: string[], c: LineChange): TextChange {
	const n = oldLines.length;
	if (c.to < n) {
		return {
			from: { line: c.from, ch: 0 },
			to: { line: c.to, ch: 0 },
			text: c.lines.length ? c.lines.join('\n') + '\n' : '',
		};
	}
	// 末尾まで置き換える
	const last = { line: n - 1, ch: oldLines[n - 1].length };
	if (c.from > 0) {
		return {
			from: { line: c.from - 1, ch: oldLines[c.from - 1].length },
			to: last,
			text: c.lines.length ? '\n' + c.lines.join('\n') : '',
		};
	}
	return { from: { line: 0, ch: 0 }, to: last, text: c.lines.join('\n') };
}
