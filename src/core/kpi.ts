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
}

export interface KpiModel {
	items: Map<OutlineNode, KpiItem>;
	mismatch: OutlineNode[];
	unknown: OutlineNode[];
}

const OP_RE = /\s*[[［]\s*([×xX*＊+＋\-−－÷/／])\s*[\]］]\s*$/;
const VALUE_RE = /\s*[[［]\s*([-−－]?[\d０-９][\d０-９,，]*(?:[.．][\d０-９]+)?)\s*([%％])?\s*[\]］]\s*$/;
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
	let op: KpiOp | null = null, written: number | null = null, percent = false;
	for (let i = 0; i < 2; i++) {
		const o: RegExpExecArray | null = op ? null : OP_RE.exec(text);
		if (o) {
			op = toOp(o[1]);
			text = text.slice(0, o.index);
			continue;
		}
		const v: RegExpExecArray | null = written != null ? null : VALUE_RE.exec(text);
		if (v) {
			const n: number = Number(halfWidth(v[1]));
			if (Number.isFinite(n)) {
				percent = !!v[2];
				written = percent ? n / 100 : n;
				text = text.slice(0, v.index);
				continue;
			}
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

export function kpiModel(tool: Tool): KpiModel {
	const items = new Map<OutlineNode, KpiItem>();
	const visit = (n: OutlineNode, childOp: KpiOp | null): KpiItem => {
		const p = parseKpi(n.content);
		const kids = n.children.map((c, i) => visit(c, p.op && i > 0 ? p.op : null));
		const vals = kids.flatMap((k) => (k.value == null ? [] : [k.value]));
		const computed = p.op && kids.length && vals.length === kids.length ? combine(p.op, vals) : null;
		const mismatch = computed != null && p.written != null
			&& Math.abs(computed - p.written) > TOLERANCE * Math.max(Math.abs(p.written), Math.abs(computed));
		const it: KpiItem = { node: n, ...p, childOp, computed, value: computed ?? p.written, mismatch };
		items.set(n, it);
		return it;
	};
	visit(tool.root, null);
	const all = flatten(tool.root);
	return {
		items,
		mismatch: all.filter((n) => items.get(n)!.mismatch),
		unknown: all.filter((n) => { const k = items.get(n)!; return k.op && n.children.length && k.computed == null; }),
	};
}

export function formatKpi(v: number, percent = false): string {
	if (percent) return `${Number((v * 100).toFixed(2))}%`;
	const digits = Math.abs(v) >= 1 || v === 0 ? 2 : 4;
	return v.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function kpiValueText(k: KpiItem): string {
	if (k.mismatch) return `${formatKpi(k.written!, k.percent)} ≠ ${formatKpi(k.computed!)}`;
	if (k.op && k.node.children.length) return `= ${k.computed != null ? formatKpi(k.computed) : '?'}`;
	return k.written != null ? formatKpi(k.written, k.percent) : '';
}
