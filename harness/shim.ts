type Opts = { cls?: string; text?: string; attr?: Record<string, string> };
const P = HTMLElement.prototype as any;
function make(tag: string, o?: Opts | string) {
	const el = document.createElement(tag);
	if (typeof o === 'string') el.className = o;
	else if (o) {
		if (o.cls) el.className = o.cls;
		if (o.text) el.textContent = o.text;
		if (o.attr) for (const [k, v] of Object.entries(o.attr)) el.setAttribute(k, v);
	}
	return el;
}
P.createEl = function (tag: string, o?: Opts) { const e = make(tag, o); this.appendChild(e); return e; };
P.createDiv = function (o?: Opts) { return this.createEl('div', o); };
P.createSpan = function (o?: Opts) { return this.createEl('span', o); };
P.setText = function (t: string) { this.textContent = t; };
P.empty = function () { this.innerHTML = ''; };
P.addClass = function (c: string) { this.classList.add(c); };
P.addClasses = function (cs: string[]) { this.classList.add(...cs); };
P.removeClass = function (c: string) { this.classList.remove(c); };
P.toggleClass = function (c: string, v: boolean) { this.classList.toggle(c, v); };
P.show = function () { this.style.display = ''; };
P.hide = function () { this.style.display = 'none'; };
P.toggle = function (v: boolean) { this.style.display = v ? '' : 'none'; };
(Element.prototype as any).addClass = P.addClass;
(Element.prototype as any).removeClass = P.removeClass;
(window as any).createDiv = (o?: Opts) => make('div', o);
(window as any).createSpan = (o?: Opts) => make('span', o);
(Node.prototype as any).instanceOf = function (t: any) { return this instanceof t; };
(globalThis as any).activeDocument = document;

export const Platform = { isMobile: false };

export class Menu {
	private items: { title: string; checked: boolean; click: () => void }[] = [];
	addItem(cb: (i: any) => void) {
		const it = { title: '', checked: false, click: () => {} };
		const api = {
			setTitle(t: string) { it.title = t; return api; },
			setChecked(c: boolean) { it.checked = c; return api; },
			setIcon() { return api; },
			onClick(f: () => void) { it.click = f; return api; },
		};
		cb(api);
		this.items.push(it);
		return this;
	}
	addSeparator() { return this; }
	showAtMouseEvent(e: MouseEvent) { this.showAtPosition({ x: e.clientX, y: e.clientY }); }
	showAtPosition(p: { x: number; y: number }) {
		document.querySelectorAll('.harness-menu').forEach((m) => m.remove());
		const box = document.createElement('div');
		box.className = 'harness-menu menu';
		box.style.cssText = `position:fixed;left:${p.x}px;top:${p.y}px;background:#fff;border:1px solid #ccc;padding:4px;z-index:9;font-size:13px`;
		for (const it of this.items) {
			const row = document.createElement('div');
			row.className = 'menu-item';
			row.textContent = (it.checked ? '✓ ' : '　') + it.title;
			row.style.cssText = 'padding:3px 8px;cursor:pointer';
			row.addEventListener('click', () => { box.remove(); it.click(); });
			box.appendChild(row);
		}
		document.body.appendChild(box);
	}
}

export class Notice {
	constructor(message: string) { (window as any).lastNotice = message; }
}

export function setIcon(el: HTMLElement, name: string) { el.textContent = '⧉'; el.dataset.icon = name; }
