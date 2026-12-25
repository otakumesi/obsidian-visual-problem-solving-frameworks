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
