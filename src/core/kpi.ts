import { displayText, flatten, type OutlineNode, type Tool } from './outline.ts';

export type KpiOp = '×' | '+' | '−' | '÷';

export interface KpiItem {
	node: OutlineNode;
	text: string;
	op: KpiOp | null;
	childOp: KpiOp | null;
	written: number | null;
	percent: boolean;
	computed: number | null;
	value: number | null;
	mismatch: boolean;
	needed: number | null;
}

export interface KpiModel {
	items: Map<OutlineNode, KpiItem>;
	mismatch: OutlineNode[];
	unknown: OutlineNode[];
}

const OP_RE = /\s*[[［]\s*([×xX*＊+＋\-−－÷/／])\s*[\]］]\s*$/;
const VALUE_RE = /\s*[[［]\s*([=＝])?\s*([-−－]?[\d０-９][\d０-９,，]*(?:[.．][\d０-９]+)?)\s*([%％])?\s*[\]］]\s*$/;
const PAIR_RE = /\s*[[［]\s*([=＝])?\s*([-−－]?[\d０-９][\d０-９,，]*(?:[.．][\d０-９]+)?)\s*([%％])?\s+([×xX*＊+＋\-−－÷/／])\s*[\]］]\s*$/;
const OP_ANY_RE = /[[［]\s*(?:[=＝]?\s*[-−－]?[\d０-９][\d０-９,，]*(?:[.．][\d０-９]+)?\s*[%％]?\s+)?([×xX*＊+＋\-−－÷/／])\s*[\]］]/g;
const TOLERANCE = 0.01;

function toOp(c: string): KpiOp {
	if ('×xX*＊'.includes(c)) return '×';
	if ('+＋'.includes(c)) return '+';
	if ('÷/／'.includes(c)) return '÷';
	return '−';
}

function halfWidth(s: string): string {
	return s.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
		.replace(/[，,]/g, '').replace(/．/g, '.').replace(/[−－]/g, '-');
}

export function parseKpi(content: string): { text: string; op: KpiOp | null; written: number | null; percent: boolean } {
	let text = displayText(content);
	let op: KpiOp | null = null, written: number | null = null, percent = false, valued = false;
	const take = (shown: string | undefined, num: string, pct: string | undefined): boolean => {
		const n: number = Number(halfWidth(num));
		if (!Number.isFinite(n)) return false;
		valued = true;
		if (!shown) {
			percent = !!pct;
			written = percent ? n / 100 : n;
		}
		return true;
	};
	for (let i = 0; i < 2; i++) {
		const pr: RegExpExecArray | null = op || valued ? null : PAIR_RE.exec(text);
		if (pr && take(pr[1], pr[2], pr[3])) {
			op = toOp(pr[4]);
			text = text.slice(0, pr.index);
			break;
		}
		const o: RegExpExecArray | null = op ? null : OP_RE.exec(text);
		if (o) {
			op = toOp(o[1]);
			text = text.slice(0, o.index);
			continue;
		}
		const v: RegExpExecArray | null = valued ? null : VALUE_RE.exec(text);
		if (v && take(v[1], v[2], v[3])) {
			text = text.slice(0, v.index);
			continue;
		}
		break;
	}
	return { text: text.trim(), op, written, percent };
}

function combine(op: KpiOp, vs: number[]): number | null {
	if (op === '+') return vs.reduce((a, b) => a + b, 0);
	if (op === '×') return vs.reduce((a, b) => a * b, 1);
	if (op === '−') return vs.slice(1).reduce((a, b) => a - b, vs[0]);
	if (vs.slice(1).some((v) => v === 0)) return null;
	return vs.slice(1).reduce((a, b) => a / b, vs[0]);
}

function solve(op: KpiOp, target: number, vals: (number | null)[], i: number): number | null {
	const others = vals.filter((_, j) => j !== i) as number[];
	const rest = vals.slice(1).filter((_, j) => j + 1 !== i) as number[];
	const sum = (vs: number[]) => vs.reduce((a, b) => a + b, 0);
	const prod = (vs: number[]) => vs.reduce((a, b) => a * b, 1);
	let r: number;
	if (op === '+') r = target - sum(others);
	else if (op === '×') r = prod(others) === 0 ? NaN : target / prod(others);
	else if (op === '−') r = i === 0 ? target + sum(rest) : vals[0]! - target - sum(rest);
	else if (i === 0) r = target * prod(rest);
	else r = target * prod(rest) === 0 ? NaN : vals[0]! / (target * prod(rest));
	return Number.isFinite(r) ? r : null;
}

export function kpiModel(tool: Tool): KpiModel {
	const items = new Map<OutlineNode, KpiItem>();
	const visit = (n: OutlineNode, childOp: KpiOp | null): KpiItem => {
		const p = parseKpi(n.content);
		const kids = n.children.map((c, i) => visit(c, p.op && i > 0 ? p.op : null));
		const vals = kids.flatMap((k) => (k.value == null ? [] : [k.value]));
		const computed = p.op && kids.length && vals.length === kids.length ? combine(p.op, vals) : null;
		const mismatch = computed != null && p.written != null
			&& Math.abs(computed - p.written) > TOLERANCE * Math.max(Math.abs(p.written), Math.abs(computed));
		const it: KpiItem = { node: n, ...p, childOp, computed, value: computed ?? p.written, mismatch, needed: null };
		items.set(n, it);
		return it;
	};
	const down = (it: KpiItem) => {
		const kids = it.node.children.map((c) => items.get(c)!);
		const target = it.computed == null ? it.written ?? it.needed : null;
		const missing = kids.filter((k) => k.value == null);
		if (it.op && target != null && missing.length === 1) {
			missing[0].needed = solve(it.op, target, kids.map((k) => k.value), kids.indexOf(missing[0]));
		}
		kids.forEach(down);
	};
	down(visit(tool.root, null));
	const all = flatten(tool.root);
	return {
		items,
		mismatch: all.filter((n) => items.get(n)!.mismatch),
		unknown: all.filter((n) => { const k = items.get(n)!; return k.op && n.children.length && k.computed == null; }),
	};
}

export function withComputed(content: string, k: KpiItem): string {
	if (!k.op || k.computed == null || k.written != null) return content;
	const all = [...content.matchAll(OP_ANY_RE)];
	const last = all[all.length - 1];
	if (!last || last.index == null) return content;
	return content.slice(0, last.index) + `[=${formatKpi(k.computed)} ${k.op}]` + content.slice(last.index + last[0].length);
}

export function formatKpi(v: number, percent = false): string {
	if (percent) return `${Number((v * 100).toFixed(2))}%`;
	const digits = Math.abs(v) >= 1 || v === 0 ? 2 : 4;
	return v.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function kpiValueText(k: KpiItem): string {
	if (k.mismatch) return `${formatKpi(k.written!, k.percent)} ≠ ${formatKpi(k.computed!)}`;
	if (k.value == null && k.needed != null) return '';
	if (k.op && k.node.children.length) {
		if (k.computed != null) return `= ${formatKpi(k.computed)}`;
		return k.written != null ? formatKpi(k.written, k.percent) : '= ?';
	}
	return k.written != null ? formatKpi(k.written, k.percent) : '';
}
