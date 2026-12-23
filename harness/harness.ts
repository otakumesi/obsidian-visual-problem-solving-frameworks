import './shim.ts';
import { Diagram } from '../src/diagram.ts';
import { findTools } from '../src/core/outline.ts';
import { computeChange } from '../src/core/edits.ts';

let text = `- 売上が落ちた理由 #tool/issue-tree
	- 客数が減った
		- 新規が減った
			- 💬 広告を止めた時期と重なる？
		- 既存が離れた
	- 客単価が下がった
		- 値引きを増やした
		- 高い商品が売れない

- 植物 #tool/concept-map
	- 必要とする → 水
		- 含む -> [[酸素|O]]
	- 作る → 酸素
	- 日光
	- 必要とする → 日光`;

const ta = document.getElementById('src') as HTMLTextAreaElement;
const log = document.getElementById('log')!;
ta.value = text;
const diagrams: Diagram[] = [];
const hosts = [0, 1].map((idx) => {
	const d = new Diagram(document.getElementById('d' + idx)!, {
		apply: (fn) => {
			const old = text.split('\n');
			try {
				const r = fn(old);
				const c = computeChange(old, r.lines);
				log.textContent = 'change: ' + JSON.stringify(c);
				text = r.lines.join('\n');
				ta.value = text;
				renderAll({ idx, select: r.select, edit: r.edit, part: r.part, isNew: r.isNew });
			} catch (e) { log.textContent = 'error: ' + (e as Error).message; }
		},
		onSelectLine: (line) => { log.textContent = 'select line ' + line + ': ' + text.split('\n')[line]; },
		confirm: async (m) => { log.textContent = 'confirm: ' + m; return true; },
	});
	diagrams.push(d);
	return d;
});
function renderAll(p?: any) {
	const lines = text.split('\n');
	const { tools } = findTools(lines);
	tools.forEach((t, i) => diagrams[i]?.render(t, lines, p && p.idx === i ? p : {}));
}
ta.addEventListener('input', () => { text = ta.value; renderAll(); });
renderAll();
(window as any).getText = () => text;
