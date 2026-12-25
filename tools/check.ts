import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
	KINDS, TOOL_KINDS, buildConceptGraph, displayText, findLoops, findTools, getTagBase, isContainerRoot,
	isHidden, setHiddenPrefixes, setTagBase, stageRates, unansweredObjections,
	type OutlineNode, type ParsedLine, type Tool,
} from '../src/core/outline.ts';
import { axisText, matrixModel } from '../src/core/matrix.ts';
import { vennModel } from '../src/core/venn.ts';
import { axisLabel, positioningModel } from '../src/core/positioning.ts';
import { buildProblems } from '../src/core/problems.ts';
import { formatKpi, kpiModel } from '../src/core/kpi.ts';
import { canvasModel } from '../src/core/canvas.ts';
import { setLang, t } from '../src/i18n.ts';

const PLUGIN_ID = 'visual-problem-solving-frameworks';
const say = (s: string) => process.stdout.write(`${s}\n`);
const warn = (s: string) => process.stderr.write(`${s}\n`);
const BROKEN_LINK = /(^|\s)-\s*[（(]|-[(（]/;
const POSITIONS = ['top left', 'top right', 'bottom left', 'bottom right'];

interface Finding {
	line: number;
	level: 'problem' | 'warning';
	message: string;
}

interface Item {
	line: number;
	text: string;
	children: Item[];
}

interface DiagramReport {
	line: number;
	kind: string;
	name: string;
	title: string;
	outline: string[];
	data: Record<string, unknown>;
	findings: Finding[];
}

interface FileReport {
	file: string;
	settings: { tagBase: string; hiddenPrefixes: string[]; from: string | null };
	diagrams: DiagramReport[];
	findings: Finding[];
}

interface Settings {
	tagBase?: string;
	hiddenPrefixes?: string[];
}

const USAGE = `Usage: node check.mjs [options] <note.md>... (use - to read stdin)

Reads Markdown notes the way the Obsidian plugin "Visual Problem-Solving Frameworks"
does and prints each diagram's structure and the lines it cannot draw as intended.

Options:
  --json             print JSON instead of text
  --tag-base <base>  tag prefix (default: from the vault's plugin settings, else "diagram")
  --hide <prefix>    treat items starting with <prefix> as hidden (repeatable)
  --settings <path>  plugin data.json to read settings from
  -h, --help         show this help

Exit code: 0 when nothing to fix, 1 when there are problems or warnings, 2 on usage errors.`;

function configDirs(dir: string): string[] {
	try {
		return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.startsWith('.')).map((e) => e.name).sort();
	} catch {
		return [];
	}
}

function findSettingsFile(file: string): string | null {
	let dir = file === '-' ? process.cwd() : dirname(resolve(file));
	for (;;) {
		const p = configDirs(dir).map((d) => join(dir, d, 'plugins', PLUGIN_ID, 'data.json')).find((f) => existsSync(f));
		if (p) return p;
		const up = dirname(dir);
		if (up === dir) return null;
		dir = up;
	}
}

function readSettings(path: string | null): Settings {
	if (!path) return {};
	try {
		return JSON.parse(readFileSync(path, 'utf8')) as Settings;
	} catch {
		return {};
	}
}

const label = (n: OutlineNode) => displayText(n.content) || '(empty)';
const L = (line: number) => line + 1;

function toItem(n: OutlineNode): Item {
	return { line: L(n.line), text: label(n), children: n.children.map(toItem) };
}

function outlineOf(nodes: OutlineNode[], depth: number, tag: (n: OutlineNode, i: number) => string = () => ''): string[] {
	const out: string[] = [];
	nodes.forEach((n, i) => {
		const extra = depth === 1 ? tag(n, i) : '';
		out.push(`${'  '.repeat(depth)}- ${label(n)}${extra ? `  [${extra}]` : ''}  (line ${L(n.line)})`);
		out.push(...outlineOf(n.children, depth + 1));
	});
	return out;
}

function describeTree(tool: Tool): Pick<DiagramReport, 'outline' | 'data' | 'findings'> {
	const kids = tool.root.children;
	const findings: Finding[] = [];
	const data: Record<string, unknown> = { items: kids.map(toItem) };
	let tag: (n: OutlineNode, i: number) => string = () => '';
	const head: string[] = [];
	if (tool.kind === 'issue-tree' || tool.kind === 'logic-tree') {
		const open = unansweredObjections(tool);
		data.unansweredObjections = open.map((n) => ({ line: L(n.line), text: label(n) }));
		head.push('children break the root down; (+) marks a reason, (-) an objection to its parent');
		if (open.length) head.push(`unanswered objections: ${open.map((n) => `line ${L(n.line)} "${label(n)}"`).join(', ')}`);
	} else if (tool.kind === 'fishbone') {
		head.push('children are bones (alternating above and below the spine); their children are causes');
		tag = (_, i) => `bone ${i + 1}, ${i % 2 ? 'below' : 'above'}`;
	} else if (tool.kind === 'funnel') {
		const rates = stageRates(kids.map((n) => n.content));
		data.stages = kids.map((n, i) => ({ line: L(n.line), text: label(n), keptFromPrevious: rates[i] }));
		head.push('children are stages from top to bottom; their children are notes beside the stage');
		tag = (_, i) => {
			const r = rates[i];
			return `stage ${i + 1}${r != null ? `, keeps ${(r * 100).toFixed(r < 0.1 ? 1 : 0)}% of stage ${i}` : ''}`;
		};
	} else if (tool.kind === 'circles') {
		head.push('children are rings from the inside out; their children are placed inside the ring');
		tag = (_, i) => `ring ${i + 1}${i === 0 ? ', innermost' : i === kids.length - 1 ? ', outermost' : ''}`;
	} else if (tool.kind === 'cycle') {
		head.push('the root sits in the middle; children are steps clockwise from the top, the last leads back to the first; their children are notes');
		tag = (_, i) => `step ${i + 1}`;
	} else if (tool.kind === 'kpi-tree') {
		const m = kpiModel(tool);
		const show = (n: OutlineNode) => {
			const k = m.items.get(n)!;
			const parts = [k.op ? `children combined with ${k.op}` : '', k.written != null ? `written ${formatKpi(k.written, k.percent)}` : '',
				k.op && n.children.length ? `computed ${k.computed != null ? formatKpi(k.computed) : 'unknown'}` : ''].filter(Boolean);
			return parts.join(', ');
		};
		data.values = [...m.items.values()].map((k) => ({
			line: L(k.node.line), text: k.text, op: k.op, written: k.written, computed: k.computed, mismatch: k.mismatch,
		}));
		head.push('an item ends in a value, [number] or [n%]; a parent ending in [×], [+], [−] or [÷] is computed from its children in order (− and ÷ take the first child minus or divided by the rest)');
		head.push(`root: ${show(tool.root) || 'no value'}`);
		for (const n of m.unknown) findings.push({ line: L(n.line), level: 'warning', message: 'cannot compute this item yet: a child has no value' });
		const lines: string[] = [];
		const walk = (ns: OutlineNode[], depth: number) => ns.forEach((n) => {
			const extra = show(n);
			lines.push(`${'  '.repeat(depth)}- ${label(n)}${extra ? `  [${extra}]` : ''}  (line ${L(n.line)})`);
			walk(n.children, depth + 1);
		});
		walk(kids, 1);
		if (!kids.length) findings.push({ line: L(tool.start), level: 'warning', message: 'the diagram has no items under it yet' });
		return { outline: [...head, ...lines], data, findings };
	} else if (tool.kind === 'canvas') {
		const m = canvasModel(tool);
		const where = (sl: { col: number; row: number; colSpan: number; rowSpan: number }) =>
			`column ${sl.col + 1}${sl.colSpan > 1 ? `–${sl.col + sl.colSpan}` : ''}, row ${sl.row + 1}${sl.rowSpan > 1 ? `–${sl.row + sl.rowSpan}` : ''}`;
		head.push(`layout: ${m.layoutName ?? 'none, a plain grid'}${m.known ? '' : ' (unknown, drawn as a plain grid)'}; ${m.layout.cols} columns`);
		head.push(m.free
			? 'children are blocks; a block ending in [row, column] sits there (each a number or a range, such as [1-2, 2-3]), the others fill the next free cell; their children are notes inside the block; a [number] at the end of a note is added to the block total'
			: 'children are blocks placed by the layout in order; their children are notes inside the block; a [number] at the end of a note is added to the block total');
		if (m.balance) head.push(`left total ${formatKpi(m.balance.left)}, right total ${formatKpi(m.balance.right)}${m.unbalanced ? ' (they differ)' : ''}`);
		if (m.empty.length) findings.push({ line: L(tool.start), level: 'warning', message: `the layout has ${m.empty.length} empty block(s)` });
		data.layout = m.layoutName;
		data.blocks = m.blocks.map((b) => ({ line: L(b.node.line), text: label(b.node), slot: b.slot, total: b.total, items: b.node.children.map(toItem) }));
		data.balance = m.balance;
		const byNode = new Map(m.blocks.map((b) => [b.node, b]));
		tag = (n) => {
			const b = byNode.get(n);
			return b ? `${where(b.slot)}${b.total != null ? `, total ${formatKpi(b.total)}` : ''}` : 'layout line';
		};
	} else if (tool.kind === 'pyramid') {
		head.push('children are levels from the narrow top down to the wide base; their children are notes beside the level');
		tag = (_, i) => `level ${i + 1}${i === 0 ? ', top' : i === kids.length - 1 ? ', base' : ''}`;
	} else if (tool.kind === 'stages') {
		head.push('children are stages as chevrons from left to right; their children are listed under the stage');
		tag = (_, i) => `stage ${i + 1}`;
	}
	if (!kids.length) findings.push({ line: L(tool.start), level: 'warning', message: 'the diagram has no items under it yet' });
	return { outline: [...head, ...outlineOf(kids, 1, tag)], data, findings };
}

function describeGraph(tool: Tool): Pick<DiagramReport, 'outline' | 'data' | 'findings'> {
	const g = buildConceptGraph(tool);
	const name = new Map(g.nodes.map((n) => [n.key, n.label || '(empty)']));
	const arrow = (dir: string, lab: string) => {
		if (!lab) return dir === 'both' ? '<->' : dir === 'none' ? '--' : '->';
		if (dir === 'both') return `<- (${lab}) ->`;
		if (dir === 'none') return `- (${lab}) -`;
		return `- (${lab}) ->`;
	};
	const linked = new Set(g.edges.flatMap((e) => [e.from, e.to]));
	const count = { R: 0, B: 0, none: 0 };
	const loops = findLoops(g).map((lp) => {
		const n = lp.polarity ? ++count[lp.polarity] : ++count.none;
		return { name: `${lp.polarity ?? '↻'}${n}`, polarity: lp.polarity, concepts: lp.nodes.map((k) => name.get(k)!) };
	});
	const outline = [
		`${g.nodes.length} concepts, ${g.edges.length} links${isContainerRoot(tool) ? ' (the root has no text, so it is only a container)' : ''}`,
		...g.edges.map((e) => `  ${name.get(e.from)} ${arrow(e.dir, e.label)} ${name.get(e.to)}  (line ${L(e.line)})`),
		...g.nodes.filter((n) => !linked.has(n.key)).map((n) => `  ${n.label || '(empty)'}  [no links]  (line ${n.lines.map(L).join(', ')})`),
		...loops.map((lp) => `loop ${lp.name}: ${[...lp.concepts, lp.concepts[0]].join(' → ')}`),
	];
	return {
		outline,
		data: {
			concepts: g.nodes.map((n) => ({ text: n.label, lines: n.lines.map(L), isRoot: n.isRoot })),
			links: g.edges.map((e) => ({ from: name.get(e.from), to: name.get(e.to), label: e.label, dir: e.dir, sign: e.sign, line: L(e.line) })),
			loops,
		},
		findings: g.nodes.filter((n) => BROKEN_LINK.test(n.label)).map((n) => ({
			line: L(n.lines[0]), level: 'warning' as const,
			message: `"${n.label}" became a concept name; it looks like a link the plugin could not read (write A - (label) -> B, with spaces around the dashes and the arrow)`,
		})),
	};
}

function describeMatrix(tool: Tool): Pick<DiagramReport, 'outline' | 'data' | 'findings'> {
	const m = matrixModel(tool);
	const findings: Finding[] = [];
	const outline: string[] = [];
	if (m.axisX) outline.push(`x axis: ${axisText(displayText(m.axisX.content))}  (line ${L(m.axisX.line)})`);
	if (m.axisY) outline.push(`y axis: ${axisText(displayText(m.axisY.content))}  (line ${L(m.axisY.line)})`);
	m.quadrants.forEach((q, i) => {
		if (!q) {
			findings.push({ line: L(tool.start), level: 'warning', message: `the ${POSITIONS[i]} quadrant is missing, so it is drawn empty` });
			return;
		}
		outline.push(`  - ${label(q)}  [${POSITIONS[i]}]  (line ${L(q.line)})`);
		outline.push(...outlineOf(q.children, 2));
	});
	return {
		outline,
		data: {
			x: m.axisX ? axisText(displayText(m.axisX.content)) : null,
			y: m.axisY ? axisText(displayText(m.axisY.content)) : null,
			quadrants: m.quadrants.map((q, i) => (q ? { position: POSITIONS[i], ...toItem(q) } : null)),
		},
		findings,
	};
}

function describeVenn(tool: Tool): Pick<DiagramReport, 'outline' | 'data' | 'findings'> {
	const m = vennModel(tool);
	const name = (i: number) => label(m.sets[i]);
	const outline = [`${m.sets.length} set${m.sets.length === 1 ? '' : 's'}: ${m.sets.map(label).join(', ')}. Children are sets, or overlaps written "A && B"; their children are the items in that region`];
	for (const r of m.regions) {
		const title = r.sets.length === 1 ? `only ${name(r.sets[0])}` : r.sets.map(name).join(' && ');
		const where = r.nodes.length ? `  (line ${r.nodes.map((n) => L(n.line)).join(', ')})` : '  (no bullet yet)';
		outline.push(`  - [${title}]${r.items.length ? '' : ' empty'}${where}`);
		outline.push(...outlineOf(r.items, 2));
	}
	const findings: Finding[] = [];
	return {
		outline,
		data: {
			sets: m.sets.map((s) => ({ line: L(s.line), text: label(s) })),
			regions: m.regions.map((r) => ({ sets: r.sets.map(name), lines: r.nodes.map((n) => L(n.line)), items: r.items.map(toItem) })),
		},
		findings,
	};
}

function describePositioning(tool: Tool): Pick<DiagramReport, 'outline' | 'data' | 'findings'> {
	const m = positioningModel(tool);
	const findings: Finding[] = [];
	const range = (r: { from: number; to: number }, written: boolean) => `${r.from} to ${r.to}${written ? '' : ', chosen from the points'}`;
	const axis = (n: OutlineNode | null, name: string, r: { from: number; to: number }) => {
		const written = !!n && /[[［][^\]］]*[\]］]\s*$/.test(n.content);
		return `${name} axis: ${n ? axisLabel(displayText(n.content)) : '(no name)'}  [${range(r, written)}]${n ? `  (line ${L(n.line)})` : ''}`;
	};
	const outline = [axis(m.axisX, 'x', m.rangeX), axis(m.axisY, 'y', m.rangeY)];
	m.corners.forEach((c, i) => {
		if (c) outline.push(`  corner ${POSITIONS[i]}: ${label(c)}  (line ${L(c.line)})`);
	});
	for (const p of m.points) {
		outline.push(`  - ${displayText(p.pos.text)}  at x=${p.pos.x}, y=${p.pos.y}${p.pos.size != null ? `, size ${p.pos.size}` : ''}  (line ${L(p.node.line)})`);
		if (p.node.children.length) {
			findings.push({ line: L(p.node.children[0].line), level: 'warning', message: 'items under a point are not drawn on a positioning map' });
		}
	}
	return {
		outline,
		data: {
			x: m.axisX ? axisLabel(displayText(m.axisX.content)) : null,
			y: m.axisY ? axisLabel(displayText(m.axisY.content)) : null,
			rangeX: m.rangeX, rangeY: m.rangeY,
			corners: m.corners.map((c, i) => (c ? { position: POSITIONS[i], line: L(c.line), text: label(c) } : null)),
			points: m.points.map((p) => ({ line: L(p.node.line), text: displayText(p.pos.text), x: p.pos.x, y: p.pos.y, size: p.pos.size })),
		},
		findings,
	};
}

function describe(tool: Tool, parsed: ParsedLine[]): DiagramReport {
	const fam = KINDS[tool.kind].family;
	const part = fam === 'graph' ? describeGraph(tool) : fam === 'matrix' ? describeMatrix(tool) : fam === 'venn' ? describeVenn(tool) : fam === 'positioning' ? describePositioning(tool) : describeTree(tool);
	const w = t();
	const findings: Finding[] = [
		...buildProblems(tool).map((p) => ({ line: L(p.line), level: 'problem' as const, message: w.problem[p.kind] })),
		...part.findings,
	];
	const problemLines = new Set(findings.filter((f) => f.level === 'problem').map((f) => f.line));
	findings.splice(0, findings.length, ...findings.filter((f) => f.level === 'problem' || !problemLines.has(f.line) || !f.message.includes('became a concept name')));
	const rootIndent = parsed[tool.start].indentStr;
	let indentKind: string | null = null;
	for (let j = tool.start + 1; j < tool.end; j++) {
		const p = parsed[j];
		if (!p.bullet) continue;
		const rel = p.indentStr.startsWith(rootIndent) ? p.indentStr.slice(rootIndent.length) : p.indentStr;
		const k = rel.includes('\t') ? (rel.includes(' ') ? 'mixed' : 'tab') : 'space';
		if (k === 'mixed' || (indentKind && k !== indentKind)) {
			findings.push({ line: L(j), level: 'warning', message: 'this diagram mixes tabs and spaces in its indentation, so items may land on the wrong level; use one or the other' });
			break;
		}
		indentKind = k;
	}
	let hidden = 0;
	for (let j = tool.start + 1; j < tool.end; j++) {
		const p = parsed[j];
		if (p.blank) continue;
		if (!p.bullet) findings.push({ line: L(j), level: 'warning', message: 'this line is not a bullet item, so the diagram skips it' });
		else if (isHidden(p.content)) hidden++;
	}
	if (hidden) part.outline.push(`${hidden} hidden item${hidden === 1 ? '' : 's'} (and the lines under them) are not drawn`);
	findings.sort((a, b) => a.line - b.line);
	return {
		line: L(tool.start), kind: tool.kind, name: KINDS[tool.kind].name, title: label(tool.root),
		outline: part.outline, data: part.data, findings,
	};
}

function tagFindings(lines: string[], parsed: ParsedLine[], tools: Tool[]): Finding[] {
	const base = getTagBase().replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
	const re = new RegExp(`(^|\\s)#${base}\\/([A-Za-z0-9_-]+)(?=\\s|$)`, 'g');
	const out: Finding[] = [];
	const owner = (i: number) => tools.find((tl) => i > tl.start && i < tl.end);
	const kinds = TOOL_KINDS.join('|');
	const glued = new RegExp(`(^|\\s)#${base}\\/(${kinds})([^\\sA-Za-z0-9_\\-/]\\S*)`, 'g');
	const fallback = getTagBase() === 'diagram' ? null : new RegExp(`(^|\\s)#diagram\\/(${kinds})(?=\\s|$)`, 'g');
	lines.forEach((raw, i) => {
		for (const m of raw.matchAll(glued)) out.push({ line: L(i), level: 'warning', message: `#${getTagBase()}/${m[2]} is followed by "${m[3]}", so nothing is drawn; put the tag last, with a space or the end of the line after it` });
		if (fallback) for (const m of raw.matchAll(fallback)) out.push({ line: L(i), level: 'warning', message: `#diagram/${m[2]} uses the default prefix, but this vault's prefix is #${getTagBase()}/, so nothing is drawn` });
	});
	lines.forEach((raw, i) => {
		for (const m of raw.matchAll(re)) {
			const kind = m[2];
			if (!(TOOL_KINDS as readonly string[]).includes(kind)) {
				out.push({ line: L(i), level: 'warning', message: `#${getTagBase()}/${kind} is not a kind the plugin knows (${TOOL_KINDS.join(', ')}), so nothing is drawn` });
				continue;
			}
			if (!parsed[i].bullet) {
				out.push({ line: L(i), level: 'warning', message: `#${getTagBase()}/${kind} is on a line that is not a bullet item, so nothing is drawn` });
				continue;
			}
			const o = owner(i);
			if (o) out.push({ line: L(i), level: 'warning', message: `this item is inside the diagram at line ${L(o.start)}, so it is drawn as an item there, not as a diagram of its own` });
		}
	});
	return out;
}

function checkFile(file: string, opts: { tagBase?: string; hide: string[]; settings?: string }): FileReport {
	const from = opts.settings ?? findSettingsFile(file);
	const s = readSettings(from);
	setTagBase(opts.tagBase ?? s.tagBase ?? 'diagram');
	setHiddenPrefixes([...(s.hiddenPrefixes ?? []), ...opts.hide]);
	const text = readFileSync(file === '-' ? 0 : file, 'utf8');
	const lines = text.split(/\r?\n/);
	const { parsed, tools } = findTools(lines);
	return {
		file: file === '-' ? '(stdin)' : file,
		settings: { tagBase: getTagBase(), hiddenPrefixes: [...(s.hiddenPrefixes ?? []), ...opts.hide], from },
		diagrams: tools.map((tl) => describe(tl, parsed)),
		findings: tagFindings(lines, parsed, tools),
	};
}

function printText(r: FileReport) {
	const hide = r.settings.hiddenPrefixes.length ? `, hidden prefixes: ${r.settings.hiddenPrefixes.join(' ')}` : '';
	say(`${r.file}  (tag #${r.settings.tagBase}/…${hide}${r.settings.from ? `; settings from ${r.settings.from}` : ''})`);
	if (!r.diagrams.length) say('  no diagrams');
	for (const d of r.diagrams) {
		say(`\nline ${d.line}: ${d.name} — ${d.title}`);
		for (const o of d.outline) say(`  ${o}`);
		for (const f of d.findings) say(`  ${f.level} at line ${f.line}: ${f.message}`);
	}
	for (const f of r.findings) say(`\n${f.level} at line ${f.line}: ${f.message}`);
	const all = [...r.diagrams.flatMap((d) => d.findings), ...r.findings];
	const n = (lv: string) => all.filter((f) => f.level === lv).length;
	say(`\n${r.diagrams.length} diagram${r.diagrams.length === 1 ? '' : 's'}, ${n('problem')} problem${n('problem') === 1 ? '' : 's'}, ${n('warning')} warning${n('warning') === 1 ? '' : 's'}\n`);
}

function main(): number {
	let args;
	try {
		args = parseArgs({
			allowPositionals: true,
			options: {
				'json': { type: 'boolean', default: false },
				'tag-base': { type: 'string' },
				'hide': { type: 'string', multiple: true, default: [] },
				'settings': { type: 'string' },
				'help': { type: 'boolean', short: 'h', default: false },
			},
		});
	} catch (e) {
		warn(String((e as Error).message));
		warn(USAGE);
		return 2;
	}
	const { values, positionals } = args;
	if (values.help || !positionals.length) {
		(values.help ? say : warn)(USAGE);
		return values.help ? 0 : 2;
	}
	setLang('en');
	const reports: FileReport[] = [];
	for (const file of positionals) {
		try {
			reports.push(checkFile(file, { tagBase: values['tag-base'], hide: values.hide ?? [], settings: values.settings }));
		} catch (e) {
			warn(`${file}: ${(e as Error).message}`);
			return 2;
		}
	}
	if (values.json) say(JSON.stringify(reports, null, 2));
	else reports.forEach(printText);
	const dirty = reports.some((r) => r.findings.length || r.diagrams.some((d) => d.findings.length));
	return dirty ? 1 : 0;
}

process.exitCode = main();
