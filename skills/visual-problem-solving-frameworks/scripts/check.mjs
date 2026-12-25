// tools/check.ts
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

// src/core/outline.ts
var KINDS = {
  "issue-tree": { family: "tree", name: "Issue tree" },
  "logic-tree": { family: "tree", name: "Logic tree" },
  "kpi-tree": { family: "tree", name: "KPI tree" },
  "fishbone": { family: "tree", name: "Fishbone" },
  "funnel": { family: "tree", name: "Funnel" },
  "circles": { family: "tree", name: "Concentric circles" },
  "cycle": { family: "tree", name: "Cycle" },
  "stages": { family: "tree", name: "Stages" },
  "pyramid": { family: "tree", name: "Pyramid" },
  "canvas": { family: "tree", name: "Canvas" },
  "concept-map": { family: "graph", name: "Concept map" },
  "matrix": { family: "matrix", name: "2\xD72 matrix" },
  "venn": { family: "venn", name: "Venn diagram" },
  "positioning": { family: "positioning", name: "Positioning map" }
};
var TOOL_KINDS = Object.keys(KINDS);
var familyOf = (kind) => KINDS[kind].family;
var TAB_WIDTH = 4;
var BULLET_RE = /^([ \t]*)((?:[-*+]|\d+[.)])[ \t]+(?:\[.\][ \t]+)?)(.*)$/;
var BLOCK_ID_RE = /(\s+\^[A-Za-z0-9-]+)\s*$/;
var tagBase = "diagram";
var TOOL_TAG_RE = makeTagRe(false);
var TOOL_TAG_RE_G = makeTagRe(true);
function makeTagRe(global) {
  const base = tagBase.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  return new RegExp(`(^|\\s)#${base}\\/([A-Za-z0-9_-]+)(?=\\s|$)`, global ? "g" : "");
}
var TAG_BASE_RE = /^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/;
function setTagBase(base) {
  tagBase = TAG_BASE_RE.test(base) ? base : "diagram";
  TOOL_TAG_RE = makeTagRe(false);
  TOOL_TAG_RE_G = makeTagRe(true);
}
function getTagBase() {
  return tagBase;
}
var hiddenPrefixes = [];
function setHiddenPrefixes(list) {
  hiddenPrefixes = list.map((x) => x.trim()).filter((x) => x.length > 0);
}
function indentWidth(s2) {
  let w = 0;
  for (const c of s2) w += c === "	" ? TAB_WIDTH - w % TAB_WIDTH : 1;
  return w;
}
function parseLine(raw) {
  const m = BULLET_RE.exec(raw);
  if (!m) {
    const ind = /^[ \t]*/.exec(raw)[0];
    return {
      raw,
      indentStr: ind,
      width: indentWidth(ind),
      bullet: false,
      prefix: ind,
      content: raw.slice(ind.length),
      blockId: "",
      blank: raw.trim() === ""
    };
  }
  let content = m[3];
  let blockId = "";
  const b = BLOCK_ID_RE.exec(content);
  if (b) {
    blockId = b[1];
    content = content.slice(0, b.index);
  }
  return {
    raw,
    indentStr: m[1],
    width: indentWidth(m[1]),
    bullet: true,
    prefix: m[1] + m[2],
    content,
    blockId,
    blank: false
  };
}
function isHidden(content) {
  const c = content.trim();
  return hiddenPrefixes.some((p) => c.startsWith(p));
}
function subtreeEnd(parsed, i) {
  const w = parsed[i].width;
  let end = i + 1;
  for (let j = i + 1; j < parsed.length; j++) {
    const p = parsed[j];
    if (p.blank) continue;
    if (p.width <= w) break;
    end = j + 1;
  }
  return end;
}
function toolKindOf(content) {
  const m = TOOL_TAG_RE.exec(content);
  if (!m) return null;
  return TOOL_KINDS.includes(m[2]) ? m[2] : null;
}
function buildTree(parsed, start, end) {
  const root = {
    line: start,
    end,
    content: parsed[start].content,
    depth: 0,
    parent: null,
    children: []
  };
  const stack = [{ node: root, width: parsed[start].width }];
  for (let j = start + 1; j < end; j++) {
    const p = parsed[j];
    if (!p.bullet) continue;
    if (isHidden(p.content)) {
      j = subtreeEnd(parsed, j) - 1;
      continue;
    }
    while (stack.length > 1 && stack[stack.length - 1].width >= p.width) stack.pop();
    const parent = stack[stack.length - 1].node;
    const node = {
      line: j,
      end: subtreeEnd(parsed, j),
      content: p.content,
      depth: parent.depth + 1,
      parent,
      children: []
    };
    parent.children.push(node);
    stack.push({ node, width: p.width });
  }
  return root;
}
function findTools(lines) {
  const parsed = lines.map(parseLine);
  const tools = [];
  for (let i = 0; i < parsed.length; i++) {
    const p = parsed[i];
    if (!p.bullet) continue;
    const kind = toolKindOf(p.content);
    if (!kind) continue;
    const end = subtreeEnd(parsed, i);
    tools.push({ kind, start: i, end, root: buildTree(parsed, i, end) });
    i = end - 1;
  }
  return { parsed, tools };
}
function flatten(root) {
  const out = [];
  const walk = (n) => {
    out.push(n);
    n.children.forEach(walk);
  };
  walk(root);
  return out;
}
function displayText(content) {
  return content.replace(TOOL_TAG_RE_G, " ").replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1").replace(/\s+/g, " ").trim();
}
function rootEditable(content) {
  return content.replace(TOOL_TAG_RE_G, " ").replace(/\s+/g, " ").trim();
}
var LEFT_ARROW = /^(?:<-|←)$/;
var RIGHT_ARROW = /^(?:->|→|-->)$/;
var LABELED_RE = /^(?:(.*?)\s*(<-|←|-|—)\s+)?[(（]([^()（）]*)[)）]\s*(->|→|-->|-|—)\s+(.*)$/;
var PLAIN_RE = /^(.*?)\s*(<->|↔|-->|->|→|<-|←)\s*(.*)$|^(.*?)\s+(--|—)\s+(.*)$|^(--|—)\s+(.*)$/;
function dirFromEnds(left, right) {
  const l = LEFT_ARROW.test(left), r = RIGHT_ARROW.test(right);
  if (l && r) return "both";
  if (l) return "back";
  if (r) return "forward";
  return "none";
}
function dirOfToken(token) {
  if (token === "<->" || token === "\u2194") return "both";
  if (token === "<-" || token === "\u2190") return "back";
  if (token === "--" || token === "\u2014") return "none";
  return "forward";
}
function parseEdgeLine(content) {
  const c = content.trim();
  const m = LABELED_RE.exec(c);
  if (m) {
    return { source: (m[1] ?? "").trim(), label: m[3].trim(), target: m[5].trim(), dir: dirFromEnds(m[2] ?? "-", m[4]) };
  }
  const p = PLAIN_RE.exec(c);
  if (p) {
    const [source, token, target] = p[2] ? [p[1], p[2], p[3]] : p[5] ? [p[4], p[5], p[6]] : ["", p[7], p[8]];
    return { source: source.trim(), label: "", target: target.trim(), dir: dirOfToken(token) };
  }
  return null;
}
function signOf(label2) {
  const l = label2.trim();
  if (l === "+" || l === "\uFF0B") return "+";
  if (l === "-" || l === "\u2212" || l === "\uFF0D" || l === "\u2013") return "-";
  return null;
}
function conceptKey(text) {
  const resolved = text.replace(/\[\[([^\]|]+)\|[^\]]+\]\]/g, "[[$1]]");
  return displayText(resolved).normalize("NFKC").toLowerCase();
}
function keyIn(text, line, side) {
  return conceptKey(text) || `__empty_${side}_${line}`;
}
function isContainerRoot(tool) {
  return rootEditable(tool.root.content) === "" && tool.root.children.length > 0;
}
function looksLikeBrokenLabel(content) {
  return /[(（][^()（）]*[)）]/.test(content) && /(^|\s)(<-|←|-|—|->|→)(\s|$)|[)）]\s*(->|→|-)|(-|<-)\s*[(（]/.test(content);
}
function buildConceptGraph(tool) {
  const nodes = /* @__PURE__ */ new Map();
  const edges = [];
  const problems = [];
  const ensure = (text, line, side) => {
    const key = keyIn(text, line, side);
    let node = nodes.get(key);
    if (!node) {
      node = { key, label: displayText(text), raw: text.trim(), lines: [], isRoot: false };
      nodes.set(key, node);
    }
    if (!node.lines.includes(line)) node.lines.push(line);
    return key;
  };
  const addEdge = (a, b, label2, line, dir) => {
    if (a === b) return;
    const [from, to] = dir === "back" ? [b, a] : [a, b];
    edges.push({ from, to, label: displayText(label2), line, dir: dir === "back" ? "forward" : dir, sign: signOf(label2) });
  };
  const visit = (n, parentKey) => {
    let key;
    const e = parseEdgeLine(n.content);
    if (!e) {
      if (looksLikeBrokenLabel(n.content)) problems.push({ line: n.line, kind: "badLabel" });
      key = ensure(n.content, n.line, "only");
      if (parentKey) addEdge(parentKey, key, "", n.line, "forward");
      else if (n.parent === tool.root) nodes.get(key).isTop = true;
    } else {
      if (!e.target) problems.push({ line: n.line, kind: "noTarget" });
      let src;
      if (e.source) src = ensure(e.source, n.line, "source");
      else {
        src = parentKey;
        if (!src) problems.push({ line: n.line, kind: "noSource" });
      }
      key = ensure(e.target, n.line, "target");
      if (src) addEdge(src, key, e.label, n.line, e.dir);
    }
    n.children.forEach((c) => visit(c, key));
  };
  const rootText = rootEditable(tool.root.content);
  let rootKey = null;
  if (rootText || tool.root.children.length === 0) {
    rootKey = ensure(rootText, tool.root.line, "only");
    nodes.get(rootKey).isRoot = true;
  }
  tool.root.children.forEach((c) => visit(c, rootKey));
  return { nodes: [...nodes.values()], edges, problems };
}
var COUNT_RE_G = /[[［]\s*(\d[\d,]*(?:\.\d+)?)\s*[\]］]/g;
function toNumber(s2) {
  const n = Number(s2.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}
function stageNumber(text) {
  const counts = [...displayText(text).matchAll(COUNT_RE_G)];
  return counts.length ? toNumber(counts[counts.length - 1][1]) : null;
}
function stageRates(stages) {
  const ns = stages.map(stageNumber);
  return ns.map((n, i) => i === 0 || n == null || ns[i - 1] == null || ns[i - 1] === 0 ? null : n / ns[i - 1]);
}
var STANCE_RE = /^[(（]\s*([+＋\-−－–])\s*[)）]\s*/;
function splitStance(content) {
  const m = STANCE_RE.exec(content);
  if (!m) return { stance: null, prefix: "", text: content };
  return { stance: signOf(m[1]), prefix: m[0], text: content.slice(m[0].length) };
}
function unansweredObjections(tool) {
  const against = (n) => {
    let odd = false;
    for (let p = n; p && p !== tool.root; p = p.parent) if (splitStance(p.content).stance === "-") odd = !odd;
    return odd;
  };
  return flatten(tool.root).filter((n) => n !== tool.root && splitStance(n.content).stance === "-" && against(n) && !n.children.some((c) => splitStance(c.content).stance === "-"));
}
function findLoops(g, max = 30) {
  const order = new Map(g.nodes.map((n, i) => [n.key, i]));
  const out = /* @__PURE__ */ new Map();
  const add = (from, to, edge) => {
    const xs = out.get(from) ?? [];
    xs.push({ edge, to });
    out.set(from, xs);
  };
  g.edges.forEach((e, i) => {
    if (e.dir === "none") return;
    add(e.from, e.to, i);
    if (e.dir === "both") add(e.to, e.from, i);
  });
  const loops = [];
  const seen = /* @__PURE__ */ new Set();
  for (const start of g.nodes) {
    const s2 = order.get(start.key);
    const path = [start.key];
    const used = [];
    const onPath = /* @__PURE__ */ new Set([start.key]);
    const dfs = (at) => {
      for (const { edge, to } of out.get(at) ?? []) {
        if (loops.length >= max) return;
        if (used.length && used[used.length - 1] === edge) continue;
        if (to === start.key) {
          const es = [...used, edge];
          const signs = es.map((k) => g.edges[k].sign);
          const polarity = signs.some((x) => !x) ? null : signs.filter((x) => x === "-").length % 2 ? "B" : "R";
          const id = [...es].sort((x, y) => x - y).join(",");
          if (seen.has(id)) continue;
          seen.add(id);
          loops.push({ edges: es, nodes: [...path], polarity });
          continue;
        }
        if (onPath.has(to) || order.get(to) < s2) continue;
        onPath.add(to);
        path.push(to);
        used.push(edge);
        dfs(to);
        used.pop();
        path.pop();
        onPath.delete(to);
      }
    };
    dfs(start.key);
    if (loops.length >= max) break;
  }
  return loops;
}

// src/core/matrix.ts
var AXIS_RE = /^([xyXY])\s*[:：]\s*/;
function axisOf(content) {
  const m = AXIS_RE.exec(content.trim());
  return m ? m[1].toLowerCase() : null;
}
function axisText(content) {
  return content.trim().replace(AXIS_RE, "");
}
function matrixModel(tool) {
  let axisX = null;
  let axisY = null;
  const quads = [];
  for (const c of tool.root.children) {
    const a = axisOf(c.content);
    if (a === "x" && !axisX) axisX = c;
    else if (a === "y" && !axisY) axisY = c;
    else quads.push(c);
  }
  return {
    axisX,
    axisY,
    quadrants: [0, 1, 2, 3].map((i) => quads[i] ?? null),
    extra: quads.slice(4)
  };
}

// src/core/venn.ts
var SEP = String.raw`\s+(?:&&|＆＆|∩)\s+`;
var SEP_RE = new RegExp(SEP);
var SEP_SPLIT_RE = new RegExp(`(${SEP})`);
var MAX_SETS = 3;
var setKey = (content) => displayText(content).trim().replace(/\s+/g, " ").toLowerCase();
function splitOverlap(content, keys) {
  const raw = content.trim().split(SEP_SPLIT_RE);
  if (raw.length < 3) return null;
  const parts = raw.filter((_, i) => i % 2 === 0), seps = raw.filter((_, i) => i % 2 === 1);
  if (!keys) return { names: parts.map((p) => p.trim()), seps };
  const join2 = (i, j) => parts.slice(i, j + 1).reduce((a, p, k) => k ? a + seps[i + k - 1] + p : p, "");
  const names = [], out = [];
  for (let i = 0; i < parts.length; ) {
    let j = parts.length - 1;
    while (j > i && !keys.has(setKey(join2(i, j)))) j--;
    names.push(join2(i, j).trim());
    if (j + 1 < parts.length) out.push(seps[j]);
    i = j + 1;
  }
  return names.length >= 2 ? { names, seps: out } : null;
}
var regionId = (sets) => sets.join("+");
function vennModel(tool) {
  const sets = [];
  const extra = [];
  const bad = [];
  const overlaps = [];
  const kids = tool.root.children;
  const setsUnder = (known) => (c) => {
    const k = new Set(known);
    k.delete(setKey(c.content));
    return !splitOverlap(c.content, k)?.names.some((p) => k.has(setKey(p)));
  };
  const keysOf = (f) => new Set(kids.filter(f).map((c) => setKey(c.content)));
  const isSet = setsUnder(keysOf(setsUnder(keysOf((c) => !splitOverlap(c.content)))));
  const keys = keysOf(isSet);
  for (const c of kids) {
    if (!isSet(c)) overlaps.push({ node: c, parts: splitOverlap(c.content, keys)?.names ?? [c.content] });
    else if (sets.length < MAX_SETS) sets.push(c);
    else extra.push(c);
  }
  const index = /* @__PURE__ */ new Map();
  const dup = [];
  sets.forEach((s2, i) => {
    const k = setKey(s2.content);
    if (!k) return;
    const list = index.get(k);
    if (list) {
      list.push(i);
      dup.push(s2);
    } else index.set(k, [i]);
  });
  const n = sets.length;
  const regions = [];
  for (let mask = 1; mask < 1 << n; mask++) {
    const ids = [...Array(n).keys()].filter((i) => mask & 1 << i);
    regions.push({ sets: ids, nodes: ids.length === 1 ? [sets[ids[0]]] : [], items: [] });
  }
  regions.sort((a, b) => a.sets.length - b.sets.length || regionId(a.sets).localeCompare(regionId(b.sets)));
  const byId = new Map(regions.map((r) => [regionId(r.sets), r]));
  for (const o of overlaps) {
    const used = /* @__PURE__ */ new Map();
    const ids = [...new Set(o.parts.map((p) => {
      const k = setKey(p), list = index.get(k);
      if (!list) return -1;
      const u = used.get(k) ?? 0;
      used.set(k, u + 1);
      return list[Math.min(u, list.length - 1)];
    }))].sort((a, b) => a - b);
    const r = ids.length >= 2 && !ids.includes(-1) ? byId.get(regionId(ids)) : void 0;
    if (r) r.nodes.push(o.node);
    else bad.push(o.node);
  }
  for (const r of regions) r.items = r.nodes.flatMap((x) => x.children);
  return { sets, regions, extra, bad, dup, overlaps: overlaps.map((o) => o.node), keys };
}

// src/core/positioning.ts
var NUM = String.raw`[-−－]?[0-9０-９]+(?:[.．][0-9０-９]+)?`;
var SEP2 = String.raw`\s*[,，、]\s*`;
var POSITION_RE = new RegExp(String.raw`\s*[[［]\s*(${NUM})${SEP2}(${NUM})(?:${SEP2}(${NUM}))?\s*[\]］]\s*$`);
var RANGE_RE = new RegExp(String.raw`\s*[[［]\s*(${NUM})${SEP2}(${NUM})\s*[\]］]\s*$`);
var toNumber2 = (s2) => Number(s2.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[−－]/g, "-"));
function parsePosition(content) {
  const m = POSITION_RE.exec(content);
  if (!m) return null;
  return {
    text: content.slice(0, m.index).trim(),
    x: toNumber2(m[1]),
    y: toNumber2(m[2]),
    size: m[3] != null ? toNumber2(m[3]) : null
  };
}
function axisRange(content) {
  const m = RANGE_RE.exec(axisText(content));
  if (!m) return null;
  const from = toNumber2(m[1]), to = toNumber2(m[2]);
  return from === to ? null : { from, to };
}
function axisLabel(content) {
  const text = axisText(content);
  const m = RANGE_RE.exec(text);
  return m ? text.slice(0, m.index).trim() : text;
}
function niceCeil(v) {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((k) => k * p).find((x) => x >= v - 1e-9);
}
function autoRange(values) {
  const lo = Math.min(0, ...values), hi = Math.max(0, ...values);
  if (lo === 0 && hi === 0) return { from: 0, to: 10 };
  return { from: lo < 0 ? -niceCeil(-lo) : 0, to: hi > 0 ? niceCeil(hi) : 0 };
}
var inside = (v, r) => v >= Math.min(r.from, r.to) && v <= Math.max(r.from, r.to);
function positioningModel(tool) {
  let axisX = null;
  let axisY = null;
  const points = [];
  const named = [];
  for (const c of tool.root.children) {
    const a = axisOf(c.content);
    if (a === "x" && !axisX) axisX = c;
    else if (a === "y" && !axisY) axisY = c;
    else {
      const pos = parsePosition(c.content);
      if (pos) points.push({ node: c, pos });
      else named.push(c);
    }
  }
  const rangeX = axisX && axisRange(axisX.content) || autoRange(points.map((p) => p.pos.x));
  const rangeY = axisY && axisRange(axisY.content) || autoRange(points.map((p) => p.pos.y));
  return {
    axisX,
    axisY,
    rangeX,
    rangeY,
    points,
    corners: [0, 1, 2, 3].map((i) => named[i] ?? null),
    extra: named.slice(4),
    outside: points.filter((p) => !inside(p.pos.x, rangeX) || !inside(p.pos.y, rangeY)).map((p) => p.node)
  };
}

// src/core/kpi.ts
var OP_RE = /\s*[[［]\s*([×xX*＊+＋\-−－÷/／])\s*[\]］]\s*$/;
var VALUE_RE = /\s*[[［]\s*([-−－]?[\d０-９][\d０-９,，]*(?:[.．][\d０-９]+)?)\s*([%％])?\s*[\]］]\s*$/;
var TOLERANCE = 0.01;
function toOp(c) {
  if ("\xD7xX*\uFF0A".includes(c)) return "\xD7";
  if ("+\uFF0B".includes(c)) return "+";
  if ("\xF7/\uFF0F".includes(c)) return "\xF7";
  return "\u2212";
}
function halfWidth(s2) {
  return s2.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 65248)).replace(/[，,]/g, "").replace(/．/g, ".").replace(/[−－]/g, "-");
}
function parseKpi(content) {
  let text = displayText(content);
  let op = null, written = null, percent = false;
  for (let i = 0; i < 2; i++) {
    const o = op ? null : OP_RE.exec(text);
    if (o) {
      op = toOp(o[1]);
      text = text.slice(0, o.index);
      continue;
    }
    const v = written != null ? null : VALUE_RE.exec(text);
    if (v) {
      const n = Number(halfWidth(v[1]));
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
function combine(op, vs) {
  if (op === "+") return vs.reduce((a, b) => a + b, 0);
  if (op === "\xD7") return vs.reduce((a, b) => a * b, 1);
  if (op === "\u2212") return vs.slice(1).reduce((a, b) => a - b, vs[0]);
  if (vs.slice(1).some((v) => v === 0)) return null;
  return vs.slice(1).reduce((a, b) => a / b, vs[0]);
}
function kpiModel(tool) {
  const items = /* @__PURE__ */ new Map();
  const visit = (n, childOp) => {
    const p = parseKpi(n.content);
    const kids = n.children.map((c, i) => visit(c, p.op && i > 0 ? p.op : null));
    const vals = kids.flatMap((k) => k.value == null ? [] : [k.value]);
    const computed = p.op && kids.length && vals.length === kids.length ? combine(p.op, vals) : null;
    const mismatch = computed != null && p.written != null && Math.abs(computed - p.written) > TOLERANCE * Math.max(Math.abs(p.written), Math.abs(computed));
    const it = { node: n, ...p, childOp, computed, value: computed ?? p.written, mismatch };
    items.set(n, it);
    return it;
  };
  visit(tool.root, null);
  const all = flatten(tool.root);
  return {
    items,
    mismatch: all.filter((n) => items.get(n).mismatch),
    unknown: all.filter((n) => {
      const k = items.get(n);
      return k.op && n.children.length && k.computed == null;
    })
  };
}
function formatKpi(v, percent = false) {
  if (percent) return `${Number((v * 100).toFixed(2))}%`;
  const digits = Math.abs(v) >= 1 || v === 0 ? 2 : 4;
  return v.toLocaleString("en-US", { maximumFractionDigits: digits });
}

// src/core/canvas.ts
var s = (col, row, colSpan, rowSpan) => ({ col, row, colSpan, rowSpan });
var NINE_BLOCK = {
  cols: 10,
  rows: 3,
  slots: [s(0, 0, 2, 2), s(2, 0, 2, 1), s(2, 1, 2, 1), s(4, 0, 2, 2), s(6, 0, 2, 1), s(6, 1, 2, 1), s(8, 0, 2, 2), s(0, 2, 5, 1), s(5, 2, 5, 1)]
};
var LAYOUTS = {
  "business-model": NINE_BLOCK,
  "lean": NINE_BLOCK,
  "balance-sheet": { cols: 2, rows: 2, slots: [s(0, 0, 1, 2), s(1, 0, 1, 1), s(1, 1, 1, 1)], balance: [[0], [1, 2]] },
  "kpt": { cols: 2, rows: 2, slots: [s(0, 0, 1, 1), s(0, 1, 1, 1), s(1, 0, 1, 2)] }
};
function gridLayout(n, fixed) {
  const cols = fixed ?? (n <= 3 ? Math.max(n, 1) : n === 4 ? 2 : 3);
  const rows = Math.max(1, Math.ceil(n / cols));
  return { cols, rows, slots: Array.from({ length: n }, (_, i) => s(i % cols, Math.floor(i / cols), 1, 1)) };
}
var LAYOUT_RE = /^layout\s*[:：]\s*(.*)$/i;
var COLUMNS_RE = /^([1-9])\s*(?:columns?|cols?|列)$/;
var TOLERANCE2 = 5e-3;
function columnsOf(name) {
  const m = COLUMNS_RE.exec(name);
  return m ? Number(m[1]) : null;
}
function layoutName(content) {
  const m = LAYOUT_RE.exec(displayText(content));
  return m ? m[1].trim().toLowerCase() : null;
}
var RANGE = "(\\d{1,2})(?:\\s*[-\u2013\u301C~]\\s*(\\d{1,2}))?";
var SPEC_RE = new RegExp(`\\s*[[\uFF3B]\\s*${RANGE}\\s*[,\uFF0C\u3001]\\s*${RANGE}\\s*[\\]\uFF3D]\\s*$`);
function parseBlock(content) {
  const text = displayText(content);
  const m = SPEC_RE.exec(text);
  if (!m) return { text, spec: null };
  const r1 = Number(m[1]), r2 = m[2] ? Number(m[2]) : r1, c1 = Number(m[3]), c2 = m[4] ? Number(m[4]) : c1;
  if (Math.min(r1, r2, c1, c2) < 1) return { text, spec: null };
  return {
    text: text.slice(0, m.index).trim(),
    spec: { row: Math.min(r1, r2), rowEnd: Math.max(r1, r2), start: Math.min(c1, c2), end: Math.max(c1, c2) }
  };
}
function blockTotal(node) {
  const vs = node.children.map((c) => parseKpi(c.content).written).filter((v) => v != null);
  return vs.length ? vs.reduce((a, b) => a + b, 0) : null;
}
function canvasModel(tool) {
  const kids = tool.root.children;
  const layoutLine = kids.find((k) => layoutName(k.content) != null) ?? null;
  const name = layoutLine ? layoutName(layoutLine.content) : null;
  const blocksIn = kids.filter((k) => k !== layoutLine);
  const columns = name ? columnsOf(name) : null;
  const known = name == null || name === "" || name in LAYOUTS || !!columns;
  const preset = name ? LAYOUTS[name] : void 0;
  const parsed = blocksIn.map((node) => ({ node, ...parseBlock(node.content) }));
  let blocks, extra = [], empty = [], layout;
  const overlap = [];
  if (preset) {
    blocks = parsed.slice(0, preset.slots.length).map((p, i) => ({ node: p.node, text: p.text, slot: preset.slots[i], total: blockTotal(p.node) }));
    extra = blocksIn.slice(preset.slots.length);
    const extraSlots = extra.map((_, i) => s(0, preset.rows + i, preset.cols, 1));
    parsed.slice(preset.slots.length).forEach((p, i) => blocks.push({ node: p.node, text: p.text, slot: extraSlots[i], total: blockTotal(p.node) }));
    layout = { ...preset, rows: preset.rows + extra.length, slots: [...preset.slots, ...extraSlots] };
    empty = preset.slots.slice(blocksIn.length);
  } else {
    const auto = gridLayout(blocksIn.length).cols;
    const cols = columns ?? Math.max(auto, ...parsed.map((p) => p.spec?.end ?? 0));
    const taken = /* @__PURE__ */ new Set();
    const free = (row, col) => !taken.has(`${row}:${col}`);
    let r = 0, c = 0;
    blocks = parsed.map((p) => {
      let slot;
      if (p.spec) {
        const start = Math.min(p.spec.start, cols) - 1;
        const end = Math.max(start, Math.min(p.spec.end, cols) - 1);
        slot = s(start, p.spec.row - 1, end - start + 1, p.spec.rowEnd - p.spec.row + 1);
      } else {
        while (!free(r, c)) {
          c++;
          if (c >= cols) {
            r++;
            c = 0;
          }
        }
        slot = s(c, r, 1, 1);
      }
      let clash = false;
      for (let y = slot.row; y < slot.row + slot.rowSpan; y++) {
        for (let x = slot.col; x < slot.col + slot.colSpan; x++) {
          if (!free(y, x)) clash = true;
          taken.add(`${y}:${x}`);
        }
      }
      if (clash) overlap.push(p.node);
      r = slot.row;
      c = slot.col + slot.colSpan;
      if (c >= cols) {
        r++;
        c = 0;
      }
      return { node: p.node, text: p.text, slot, total: blockTotal(p.node) };
    });
    const rows = Math.max(1, ...blocks.map((b) => b.slot.row + b.slot.rowSpan));
    layout = { cols, rows, slots: blocks.map((b) => b.slot) };
  }
  let balance = null;
  if (preset?.balance) {
    const sum = (idx) => idx.map((i) => blocks[i]?.total).reduce((a, t2) => t2 == null ? a : (a ?? 0) + t2, null);
    const left = sum(preset.balance[0]), right = sum(preset.balance[1]);
    if (left != null && right != null) balance = { left, right };
  }
  const unbalanced = !!balance && Math.abs(balance.left - balance.right) > TOLERANCE2 * Math.max(Math.abs(balance.left), Math.abs(balance.right));
  return { layoutLine, layoutName: name, known, layout, free: !preset, blocks, overlap, extra, empty, balance, unbalanced };
}

// src/core/problems.ts
function buildProblems(tool) {
  const fam = familyOf(tool.kind);
  if (tool.kind === "canvas") {
    const m = canvasModel(tool);
    return [
      ...m.layoutLine && !m.known ? [{ line: m.layoutLine.line, kind: "unknownLayout" }] : [],
      ...m.extra.map((n) => ({ line: n.line, kind: "extraBlock" })),
      ...m.overlap.map((n) => ({ line: n.line, kind: "overlapBlock" })),
      ...m.unbalanced ? [{ line: tool.root.line, kind: "unbalanced" }] : []
    ].sort((a, b) => a.line - b.line);
  }
  if (tool.kind === "kpi-tree") return kpiModel(tool).mismatch.map((n) => ({ line: n.line, kind: "kpiMismatch" }));
  if (fam === "graph") return buildConceptGraph(tool).problems;
  if (fam === "matrix") return matrixModel(tool).extra.map((n) => ({ line: n.line, kind: "extraQuadrant" }));
  if (fam === "venn") {
    const m = vennModel(tool);
    return [
      ...m.extra.map((n) => ({ line: n.line, kind: "extraSet" })),
      ...m.bad.map((n) => ({ line: n.line, kind: "badOverlap" })),
      ...m.dup.map((n) => ({ line: n.line, kind: "dupSet" }))
    ].sort((a, b) => a.line - b.line);
  }
  if (fam === "positioning") {
    const m = positioningModel(tool);
    return [
      ...m.extra.map((n) => ({ line: n.line, kind: "extraCorner" })),
      ...m.outside.map((n) => ({ line: n.line, kind: "outOfRange" }))
    ].sort((a, b) => a.line - b.line);
  }
  return [];
}

// src/i18n.ts
var current = "ja";
function setLang(lang) {
  current = lang;
}
var ja = {
  hintTree: "Tab \u5B50 \xB7 Enter \u5144\u5F1F \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u79FB\u52D5",
  hintGraph: "Tab \u7DDA\u3092\u8FFD\u52A0 \xB7 Enter \u884C\u3092\u8FFD\u52A0 \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u63A5\u7D9A",
  hintMatrix: "Tab\u30FBEnter \u9805\u76EE\u3092\u8FFD\u52A0 \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u8C61\u9650\u3092\u79FB\u52D5",
  hintVenn: "Tab\u30FBEnter \u9805\u76EE\u3092\u8FFD\u52A0 \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u9818\u57DF\u3092\u79FB\u52D5",
  hintPositioning: "Tab\u30FBEnter \u70B9\u3092\u8FFD\u52A0 \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u70B9\u3092\u52D5\u304B\u3059",
  actChild: "\uFF0B\u5B50",
  actSibling: "\uFF0B\u96A3",
  actLink: "\uFF0B\u7DDA",
  actItem: "\uFF0B\u9805\u76EE",
  actSet: "\uFF0B\u96C6\u5408",
  actRename: "\u7DE8\u96C6",
  actMove: "\u79FB\u52D5",
  actConnect: "\u63A5\u7D9A",
  actDelete: "\u524A\u9664",
  actCancel: "\u30AD\u30E3\u30F3\u30BB\u30EB",
  pickMove: "\u79FB\u52D5\u5148\u3092\u30BF\u30C3\u30D7",
  pickConnect: "\u63A5\u7D9A\u5148\u3092\u30BF\u30C3\u30D7",
  pickQuadrant: "\u79FB\u52D5\u5148\u306E\u8C61\u9650\u3092\u30BF\u30C3\u30D7",
  pickRegion: "\u79FB\u52D5\u5148\u306E\u9818\u57DF\u3092\u30BF\u30C3\u30D7",
  pickSpot: "\u7F6E\u304F\u5834\u6240\u3092\u30BF\u30C3\u30D7",
  zoomOut: "\u7E2E\u5C0F",
  zoomReset: "\u5143\u306E\u30B5\u30A4\u30BA",
  zoomIn: "\u62E1\u5927",
  otherNotes: "\u4ED6\u306E\u30CE\u30FC\u30C8",
  layoutMenu: "\u30EC\u30A4\u30A2\u30A6\u30C8",
  layoutAuto: "\u81EA\u52D5",
  layoutColumns: (n) => `${n}\u5217`,
  otherNotesDesc: "[[\u30EA\u30F3\u30AF]] \u3067\u66F8\u3044\u305F\u6982\u5FF5\u306B\u3064\u3044\u3066\u3001\u4ED6\u306E\u30CE\u30FC\u30C8\u306E concept map \u306B\u3042\u308B\u7DDA\u3082\u8868\u793A\u3059\u308B",
  fromNote: (path) => `${path.replace(/\.md$/, "")} \u304B\u3089\u3002\u62BC\u3059\u3068\u305D\u306E\u30CE\u30FC\u30C8\u3092\u958B\u304F`,
  backToBullets: "\u7B87\u6761\u66F8\u304D\u306B\u623B\u3059",
  showBullets: "\u7B87\u6761\u66F8\u304D\u3067\u8868\u793A",
  showDiagram: "\u56F3\u3067\u8868\u793A",
  confirmDeleteMany: (name, n) => `\u300C${name}\u300D\u306F ${n} \u304B\u6240\u306B\u3042\u308A\u307E\u3059\u3002\u3059\u3079\u3066\u524A\u9664\u3057\u307E\u3059\u304B\uFF08\u914D\u4E0B\u306E\u9805\u76EE\u3068\u30B3\u30E1\u30F3\u30C8\u3082\u524A\u9664\u3055\u308C\u307E\u3059\uFF09`,
  confirmDeleteOne: (name) => `\u300C${name}\u300D\u3092\u3001\u914D\u4E0B\u306E\u9805\u76EE\u3068\u30B3\u30E1\u30F3\u30C8\u3054\u3068\u524A\u9664\u3057\u307E\u3059\u304B`,
  confirmDeleteLines: (name, n) => `\u300C${name}\u300D\u3092\u66F8\u3044\u305F\u884C\u3068\u3001\u3064\u306A\u304C\u308B\u7DDA\u306E\u884C\uFF08${n} \u884C\uFF09\u3092\u524A\u9664\u3057\u307E\u3059\u304B\u3002\u914D\u4E0B\u306E\u884C\u306F\u6B8B\u308A\u307E\u3059`,
  delete: "\u524A\u9664",
  cancel: "\u30AD\u30E3\u30F3\u30BB\u30EB",
  stale: "\u30CE\u30FC\u30C8\u304C\u5909\u66F4\u3055\u308C\u305F\u305F\u3081\u3001\u56F3\u3092\u518D\u63CF\u753B\u3057\u307E\u3057\u305F\u3002\u3082\u3046\u4E00\u5EA6\u64CD\u4F5C\u3057\u3066\u304F\u3060\u3055\u3044",
  staleError: "\u56F3\u306E\u63CF\u753B\u5F8C\u306B\u30CE\u30FC\u30C8\u304C\u5909\u66F4\u3055\u308C\u307E\u3057\u305F",
  moveIntoSelf: "\u81EA\u5206\u306E\u4E2D\u3078\u306F\u79FB\u52D5\u3067\u304D\u307E\u305B\u3093",
  noToolAtCursor: (base) => `\u30AB\u30FC\u30BD\u30EB\u306E\u3042\u308B\u9805\u76EE\u306B\u3001\u30D5\u30EC\u30FC\u30E0\u30EF\u30FC\u30AF\u306E\u30BF\u30B0\uFF08#${base}/issue-tree \u306A\u3069\uFF09\u304C\u4ED8\u3044\u3066\u3044\u307E\u305B\u3093`,
  makeDiagram: (key) => `\u56F3\u306B\u3059\u308B\uFF08${key}\uFF09`,
  insertPart: "\u30D5\u30EC\u30FC\u30E0\u30EF\u30FC\u30AF\u3092\u633F\u5165",
  viewTitle: "\u56F3",
  viewNoNote: "\u30CE\u30FC\u30C8\u3092\u958B\u304F\u3068\u3001\u3053\u3053\u306B\u56F3\u304C\u8868\u793A\u3055\u308C\u307E\u3059\u3002",
  viewNoTool: (base) => `\u3053\u306E\u30CE\u30FC\u30C8\u306B\u306F\u3001\u30D5\u30EC\u30FC\u30E0\u30EF\u30FC\u30AF\u306E\u30BF\u30B0\uFF08#${base}/issue-tree \u306A\u3069\uFF09\u306E\u4ED8\u3044\u305F\u9805\u76EE\u304C\u3042\u308A\u307E\u305B\u3093\u3002\u30B3\u30DE\u30F3\u30C9\u300CInsert framework\u2026\u300D\u3067\u59CB\u3081\u3089\u308C\u307E\u3059\u3002`,
  untitled: "\uFF08\u7121\u984C\uFF09",
  matrixName: "2\xD72 matrix",
  blankMatrixName: "Blank 2\xD72 matrix",
  matrixDesc: "\u540D\u524D\u306E\u306A\u30444\u3064\u306E\u8C61\u9650\u304B\u3089\u59CB\u3081\u308B\u3002\u8EF8\u306E\u30E9\u30D9\u30EB\u306F\u300Cx: \u2026\u300D\u300Cy: \u2026\u300D\u306E\u5B50\u3067\u8FFD\u52A0\u3067\u304D\u308B",
  matrixRoot: "\u30C6\u30FC\u30DE",
  matrixChildren: ["", "", "", ""],
  quadrantPlaceholders: ["\u5DE6\u4E0A", "\u53F3\u4E0A", "\u5DE6\u4E0B", "\u53F3\u4E0B"],
  eisenhowerName: "Eisenhower matrix",
  eisenhowerDesc: "\u7DCA\u6025\u5EA6\u3068\u91CD\u8981\u5EA6\u3067\u3001\u30BF\u30B9\u30AF\u3092\u5206\u985E\u3059\u308B",
  eisenhowerRoot: "\u3084\u308B\u3053\u3068",
  eisenhowerChildren: ["x: \u7DCA\u6025 \u2192 \u7DCA\u6025\u3067\u306A\u3044", "y: \u91CD\u8981 \u2192 \u91CD\u8981\u3067\u306A\u3044", "\u4ECA\u3059\u3050\u3084\u308B", "\u4E88\u5B9A\u306B\u5165\u308C\u308B", "\u4EFB\u305B\u308B", "\u3084\u3081\u308B"],
  impactEffortName: "Impact\u2013effort matrix",
  impactEffortDesc: "\u52B9\u679C\u3068\u624B\u9593\u3067\u3001\u7740\u624B\u306E\u512A\u5148\u9806\u4F4D\u3092\u6C7A\u3081\u308B",
  impactEffortRoot: "\u6253\u3061\u624B",
  impactEffortChildren: ["x: \u624B\u9593\u304C\u5C0F\u3055\u3044 \u2192 \u5927\u304D\u3044", "y: \u52B9\u679C\u304C\u5927\u304D\u3044 \u2192 \u5C0F\u3055\u3044", "\u3059\u3050\u3084\u308B", "\u5927\u304D\u306A\u53D6\u308A\u7D44\u307F", "\u624B\u304C\u7A7A\u3044\u305F\u3089", "\u3084\u3089\u306A\u3044"],
  swotName: "SWOT analysis",
  swotDesc: "\u5185\u90E8\u3068\u5916\u90E8\u3001\u30D7\u30E9\u30B9\u3068\u30DE\u30A4\u30CA\u30B9\u3067\u3001\u73FE\u72B6\u3092\u5206\u6790\u3059\u308B",
  swotRoot: "\u5BFE\u8C61",
  swotChildren: ["x: \u5F79\u306B\u7ACB\u3064 \u2192 \u5BB3\u306B\u306A\u308B", "y: \u5185\u90E8 \u2192 \u5916\u90E8", "\u5F37\u307F", "\u5F31\u307F", "\u6A5F\u4F1A", "\u8105\u5A01"],
  missingQuadrant: "\uFF08\u8C61\u9650\u304C\u306A\u3044\uFF09",
  vennName: "Venn diagram",
  vennDesc: "2\u3064\u306E\u96C6\u5408\u3068\u3001\u305D\u306E\u91CD\u306A\u308A\u306B\u9805\u76EE\u3092\u5206\u985E\u3059\u308B\u3002\u91CD\u306A\u308A\u306F\u300CA && B\u300D\u306E\u5B50\u306B\u66F8\u304F",
  vennRoot: "\u6BD4\u8F03",
  vennChildren: ["A", "- A \u3060\u3051\u306E\u3053\u3068", "B", "- B \u3060\u3051\u306E\u3053\u3068", "A && B", "- \u4E21\u65B9\u306B\u5F53\u3066\u306F\u307E\u308B\u3053\u3068"],
  venn3Name: "Venn diagram (3 sets)",
  venn3Desc: "3\u3064\u306E\u96C6\u5408\u3068\u3001\u305D\u306E\u91CD\u306A\u308A\u306B\u9805\u76EE\u3092\u5206\u985E\u3059\u308B",
  venn3Root: "\u30C6\u30FC\u30DE",
  venn3Children: ["A", "B", "C", "A && B && C", "- 3\u3064\u3059\u3079\u3066\u306B\u5F53\u3066\u306F\u307E\u308B\u3053\u3068"],
  threeCsName: "3C analysis",
  threeCsDesc: "\u9867\u5BA2\u30FB\u81EA\u793E\u30FB\u7AF6\u5408\u3092\u91CD\u306D\u3001\u9867\u5BA2\u304C\u6C42\u3081\u3066\u3044\u3066\u7AF6\u5408\u306B\u306F\u306A\u3044\u81EA\u793E\u306E\u5F37\u307F\u3092\u63A2\u3059",
  threeCsRoot: "\u4E8B\u696D",
  threeCsChildren: ["\u9867\u5BA2", "\u81EA\u793E", "\u7AF6\u5408", "\u9867\u5BA2 && \u81EA\u793E", "- \u52DD\u3061\u7B4B\uFF1A\u7AF6\u5408\u306B\u306A\u3044\u5F37\u307F"],
  positioningName: "Positioning map",
  positioningDesc: "2\u672C\u306E\u8EF8\u306B\u3001\u9805\u76EE\u3092\u70B9\u3067\u7F6E\u304F\u3002\u70B9\u306F\u300C\u540D\u524D [x, y]\u300D\u3068\u66F8\u304F",
  positioningRoot: "\u30C6\u30FC\u30DE",
  positioningChildren: ["x: \u6A2A\u8EF8 \u4F4E\u3044 \u2192 \u9AD8\u3044", "y: \u7E26\u8EF8 \u4F4E\u3044 \u2192 \u9AD8\u3044", "A [3, 7]", "B [6, 4]", "C [8, 8]"],
  stakeholderName: "Stakeholder map",
  stakeholderDesc: "\u95A2\u4FC2\u8005\u3092\u3001\u95A2\u5FC3\u3068\u5F71\u97FF\u529B\u306E\u9AD8\u3055\u3067\u7F6E\u304D\u3001\u4ED8\u304D\u5408\u3044\u65B9\u3092\u6C7A\u3081\u308B",
  stakeholderRoot: "\u95A2\u4FC2\u8005",
  stakeholderChildren: [
    "x: \u95A2\u5FC3 \u4F4E\u3044 \u2192 \u9AD8\u3044 [0, 10]",
    "y: \u5F71\u97FF\u529B \u4F4E\u3044 \u2192 \u9AD8\u3044 [0, 10]",
    "\u6E80\u8DB3\u3092\u4FDD\u3064",
    "\u5BC6\u306B\u9023\u643A\u3059\u308B",
    "\u69D8\u5B50\u3092\u898B\u308B",
    "\u60C5\u5831\u3092\u4F1D\u3048\u308B",
    "\u30B9\u30DD\u30F3\u30B5\u30FC [8, 9]",
    "\u7D4C\u7406 [3, 7]",
    "\u73FE\u5834\u306E\u30EA\u30FC\u30C0\u30FC [9, 4]"
  ],
  riskName: "Risk map",
  riskDesc: "\u30EA\u30B9\u30AF\u3092\u3001\u8D77\u3053\u308A\u3084\u3059\u3055\u3068\u5F71\u97FF\u306E\u5927\u304D\u3055\u3067\u7F6E\u304D\u3001\u5148\u306B\u624B\u3092\u6253\u3064\u3082\u306E\u3092\u6C7A\u3081\u308B",
  riskRoot: "\u30EA\u30B9\u30AF",
  riskChildren: ["x: \u8D77\u3053\u308A\u3084\u3059\u3055 \u4F4E\u3044 \u2192 \u9AD8\u3044 [1, 5]", "y: \u5F71\u97FF \u5C0F\u3055\u3044 \u2192 \u5927\u304D\u3044 [1, 5]", "\u30C7\u30FC\u30BF\u306E\u6D88\u5931 [2, 5]", "\u4E3B\u8981\u30E1\u30F3\u30D0\u30FC\u306E\u9000\u8077 [3, 4]", "\u7D0D\u671F\u306E\u9045\u308C [4, 3]"],
  ppmName: "Growth\u2013share matrix (PPM)",
  ppmDesc: "\u4E8B\u696D\u3084\u88FD\u54C1\u3092\u3001\u76F8\u5BFE\u30B7\u30A7\u30A2\u3068\u5E02\u5834\u6210\u9577\u7387\u3067\u7F6E\u304D\u3001\u6295\u8CC7\u306E\u914D\u5206\u3092\u6C7A\u3081\u308B\u30023\u3064\u76EE\u306E\u6570\uFF08\u58F2\u4E0A\u306A\u3069\uFF09\u306F\u5186\u306E\u5927\u304D\u3055\u306B\u306A\u308B",
  ppmRoot: "\u4E8B\u696D",
  ppmChildren: [
    "x: \u76F8\u5BFE\u30B7\u30A7\u30A2 \u9AD8\u3044 \u2192 \u4F4E\u3044 [2, 0]",
    "y: \u5E02\u5834\u6210\u9577\u7387 \u4F4E\u3044 \u2192 \u9AD8\u3044 [0, 20]",
    "\u82B1\u5F62",
    "\u554F\u984C\u5150",
    "\u91D1\u306E\u306A\u308B\u6728",
    "\u8CA0\u3051\u72AC",
    "\u88FD\u54C1A [1.5, 15, 300]",
    "\u88FD\u54C1B [0.4, 12, 80]",
    "\u88FD\u54C1C [1.2, 4, 500]",
    "\u88FD\u54C1D [0.5, 6, 60]"
  ],
  loopKind: { R: "\u5F37\u5316\u30EB\u30FC\u30D7", B: "\u30D0\u30E9\u30F3\u30B9\u30EB\u30FC\u30D7", none: "\u30EB\u30FC\u30D7\uFF08\u7B26\u53F7\u306E\u306A\u3044\u7DDA\u3092\u542B\u3080\uFF09" },
  problemsTitle: (n) => `\u8A18\u6CD5\u306E\u8AA4\u308A ${n} \u4EF6\uFF1A`,
  unansweredTitle: (n) => `\u672A\u56DE\u7B54\u306E\u53CD\u8AD6 ${n} \u4EF6\uFF1A`,
  problemLine: (line, msg) => `${line} \u884C\u76EE ${msg}`,
  problem: {
    badLabel: "\u95A2\u4FC2\u306F\u300CA - (\u95A2\u4FC2) -> B\u300D\u306E\u5F62\u3067\u66F8\u304F\u3002\u56F3\u3067\u306F\u3001\u884C\u5168\u4F53\u30921\u3064\u306E\u6982\u5FF5\u3068\u3057\u3066\u6271\u3063\u3066\u3044\u307E\u3059",
    noTarget: "\u77E2\u5370\u306E\u7D42\u70B9\u306B\u6982\u5FF5\u304C\u306A\u3044",
    noSource: "\u77E2\u5370\u306E\u59CB\u70B9\u306B\u6982\u5FF5\u304C\u306A\u3044\uFF08\u884C\u982D\u306B\u66F8\u304F\u304B\u3001\u6982\u5FF5\u306E\u4E0B\u306B\u5165\u308C\u308B\uFF09",
    extraQuadrant: "\u8C61\u9650\u306F4\u3064\u307E\u3067\u30025\u3064\u76EE\u4EE5\u964D\u306F\u56F3\u306B\u8868\u793A\u3057\u3066\u3044\u307E\u305B\u3093",
    extraSet: "\u30D9\u30F3\u56F3\u306E\u96C6\u5408\u306F3\u3064\u307E\u3067\u30024\u3064\u76EE\u4EE5\u964D\u306F\u56F3\u306B\u8868\u793A\u3057\u3066\u3044\u307E\u305B\u3093",
    badOverlap: "\u91CD\u306A\u308A\u306F\u300CA && B\u300D\u306E\u5F62\u3067\u3001\u3053\u306E\u56F3\u306E\u96C6\u5408\u30922\u3064\u304B3\u3064\u66F8\u304F\u3002\u56F3\u306B\u306F\u8868\u793A\u3057\u3066\u3044\u307E\u305B\u3093",
    dupSet: "\u540C\u3058\u540D\u524D\u306E\u96C6\u5408\u304C\u307B\u304B\u306B\u3082\u3042\u308B\u3002\u91CD\u306A\u308A\u304C\u3069\u3061\u3089\u3092\u6307\u3059\u304B\u66D6\u6627\u306A\u306E\u3067\u3001\u540D\u524D\u3092\u5909\u3048\u3066\u304F\u3060\u3055\u3044",
    extraCorner: "\u56DB\u9685\u306E\u540D\u524D\u306F4\u3064\u307E\u3067\u3002\u70B9\u306B\u3059\u308B\u306A\u3089\u3001\u672B\u5C3E\u306B [x, y] \u3092\u66F8\u304F",
    outOfRange: "\u8EF8\u306E\u7BC4\u56F2\u306E\u5916\u306B\u3042\u308B\u3002\u56F3\u3067\u306F\u7AEF\u306B\u7F6E\u3044\u3066\u3044\u307E\u3059",
    kpiMismatch: "\u66F8\u3044\u305F\u6570\u304C\u3001\u5B50\u304B\u3089\u8A08\u7B97\u3057\u305F\u6570\u3068\u5408\u308F\u306A\u3044",
    unknownLayout: "\u77E5\u3089\u306A\u3044\u30EC\u30A4\u30A2\u30A6\u30C8\u3002business-model\u30FBlean\u30FBbalance-sheet\u30FBkpt \u304B\u30012 columns \u306E\u3088\u3046\u306A\u5217\u306E\u6570\u3092\u66F8\u304F\u3002\u4ECA\u306F\u67A0\u3092\u9806\u306B\u4E26\u3079\u3066\u3044\u307E\u3059",
    extraBlock: "\u3053\u306E\u30EC\u30A4\u30A2\u30A6\u30C8\u306E\u67A0\u3088\u308A\u591A\u3044\u3002\u4E0B\u306B\u4E26\u3079\u3066\u3044\u307E\u3059",
    overlapBlock: "\u524D\u306E\u67A0\u3068\u5834\u6240\u304C\u91CD\u306A\u3063\u3066\u3044\u308B\u3002[\u884C, \u5217] \u3092\u78BA\u304B\u3081\u308B",
    unbalanced: "\u5DE6\u53F3\u306E\u5408\u8A08\u304C\u5408\u308F\u306A\u3044\uFF08\u8CB8\u501F\u5BFE\u7167\u8868\u306A\u3089\u3001\u8CC7\u7523\u3068\u3001\u8CA0\u50B5\uFF0B\u7D14\u8CC7\u7523\uFF09"
  },
  issueTreeDesc: "\u554F\u3044\u3092\u3001\u7B54\u3048\u306E\u5019\u88DC\u306B\u5206\u89E3\u3057\u3066\u3044\u304F\u6728\uFF08\u30ED\u30B8\u30C3\u30AF\u30C4\u30EA\u30FC\uFF09",
  issueTreeRoot: "\u554F\u3044",
  issueTreeChildren: ["\u8AD6\u70B91", "\u8AD6\u70B92"],
  fishboneDesc: "\u7D50\u679C\u306E\u539F\u56E0\u3092\u3001\u5206\u985E\u3054\u3068\u306E\u9AA8\u306B\u4E26\u3079\u308B\u56F3\uFF08\u7279\u6027\u8981\u56E0\u56F3\uFF09",
  fishboneRoot: "\u7D50\u679C",
  fishboneChildren: ["\u4EBA", "- \u539F\u56E0", "\u65B9\u6CD5", "\u9053\u5177", "\u74B0\u5883"],
  funnelDesc: "\u4E0A\u304B\u3089\u4E0B\u3078\u6BB5\u3054\u3068\u306B\u7D5E\u308A\u8FBC\u3080\u56F3\u3002\u6BB5\u306B [\u6570] \u3092\u66F8\u304F\u3068\u3001\u901A\u904E\u7387\u3092\u8868\u793A\u3059\u308B",
  funnelRoot: "\u6587\u732E\u306E\u7D5E\u308A\u8FBC\u307F",
  funnelChildren: ["\u691C\u7D22\u3067\u898B\u3064\u304B\u3063\u305F [1000]", "- \u30C7\u30FC\u30BF\u30D9\u30FC\u30B9: Scopus", "\u6284\u9332\u3067\u6B8B\u3063\u305F [120]", "\u672C\u6587\u3067\u6B8B\u3063\u305F [25]"],
  circlesDesc: "\u5185\u5074\u304B\u3089\u5916\u5074\u3078\u8F2A\u3092\u91CD\u306D\u308B\u56F3\uFF08\u81EA\u5206\u3067\u5909\u3048\u3089\u308C\u308B\u3053\u3068\u30FB\u5F71\u97FF\u3067\u304D\u308B\u3053\u3068\u30FB\u5909\u3048\u3089\u308C\u306A\u3044\u3053\u3068 \u306A\u3069\uFF09",
  circlesRoot: "\u81EA\u5206\u306B\u3067\u304D\u308B\u3053\u3068",
  circlesChildren: ["\u5909\u3048\u3089\u308C\u308B", "- \u81EA\u5206\u306E\u884C\u52D5", "\u5F71\u97FF\u3067\u304D\u308B", "- \u30C1\u30FC\u30E0\u306E\u6C7A\u3081\u65B9", "\u5909\u3048\u3089\u308C\u306A\u3044", "- \u5929\u6C17"],
  cycleDesc: "\u624B\u9806\u3092\u5186\u306E\u4E0A\u306B\u4E26\u3079\u3001\u6700\u5F8C\u304B\u3089\u6700\u521D\u3078\u623B\u308B\u56F3\uFF08PDCA \u306A\u3069\uFF09",
  cycleRoot: "PDCA",
  cycleChildren: ["\u8A08\u753B", "\u5B9F\u884C", "\u8A55\u4FA1", "\u6539\u5584"],
  oodaName: "OODA loop",
  oodaDesc: "\u89B3\u5BDF\u3057\u3001\u72B6\u6CC1\u3092\u5224\u65AD\u3057\u3001\u6C7A\u3081\u3066\u3001\u52D5\u304F\u3002\u5909\u5316\u306E\u901F\u3044\u5834\u9762\u3067\u56DE\u3059",
  oodaRoot: "OODA",
  oodaChildren: ["\u89B3\u5BDF", "\u72B6\u6CC1\u5224\u65AD", "\u610F\u601D\u6C7A\u5B9A", "\u884C\u52D5"],
  stagesDesc: "\u6BB5\u968E\u3092\u3001\u5DE6\u304B\u3089\u53F3\u3078\u77E2\u7FBD\u6839\u3067\u4E26\u3079\u308B\u3002\u5B50\u304C\u6BB5\u968E\u3001\u5B6B\u304C\u305D\u306E\u6BB5\u968E\u306E\u9805\u76EE",
  stagesRoot: "\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u6BB5\u968E",
  stagesChildren: ["\u4F01\u753B", "- \u76EE\u7684\u3068\u7BC4\u56F2\u3092\u6C7A\u3081\u308B", "\u8A2D\u8A08", "\u958B\u767A", "\u30C6\u30B9\u30C8", "\u30EA\u30EA\u30FC\u30B9"],
  goldenCircleName: "Golden circle",
  goldenCircleDesc: "\u306A\u305C\uFF08Why\uFF09\u3092\u4E2D\u5FC3\u306B\u3001\u3069\u3046\u3084\u3063\u3066\uFF08How\uFF09\u3001\u4F55\u3092\uFF08What\uFF09\u3092\u5916\u5074\u306B\u91CD\u306D\u308B",
  goldenCircleRoot: "\u30B4\u30FC\u30EB\u30C7\u30F3\u30B5\u30FC\u30AF\u30EB",
  goldenCircleChildren: ["\u306A\u305C\uFF08Why\uFF09", "\u3069\u3046\u3084\u3063\u3066\uFF08How\uFF09", "\u4F55\u3092\uFF08What\uFF09"],
  bmcName: "Business model canvas",
  bmcDesc: "9\u3064\u306E\u67A0\u3067\u3001\u4E8B\u696D\u306E\u4ED5\u7D44\u307F\u30921\u679A\u306B\u307E\u3068\u3081\u308B\u3002\u67A0\u306B\u5B50\u3092\u66F8\u304F\u3068\u3001\u4ED8\u7B8B\u306E\u3088\u3046\u306B\u4E26\u3076",
  bmcRoot: "\u30D3\u30B8\u30CD\u30B9\u30E2\u30C7\u30EB",
  bmcChildren: ["layout: business-model", "\u30AD\u30FC\u30D1\u30FC\u30C8\u30CA\u30FC", "- \u90E8\u54C1\u306E\u4ED5\u5165\u308C\u5148", "\u4E3B\u8981\u6D3B\u52D5", "- \u958B\u767A", "\u30AD\u30FC\u30EA\u30BD\u30FC\u30B9", "- \u6280\u8853\u8005", "\u4FA1\u5024\u63D0\u6848", "- \u624B\u4F5C\u696D\u306E\u6642\u9593\u3092\u6E1B\u3089\u3059", "\u9867\u5BA2\u3068\u306E\u95A2\u4FC2", "- \u30BB\u30EB\u30D5\u30B5\u30FC\u30D3\u30B9", "\u30C1\u30E3\u30CD\u30EB", "- Web \u30B5\u30A4\u30C8", "\u9867\u5BA2\u30BB\u30B0\u30E1\u30F3\u30C8", "- \u4E2D\u5C0F\u4F01\u696D", "\u30B3\u30B9\u30C8\u69CB\u9020", "- \u4EBA\u4EF6\u8CBB", "\u53CE\u76CA\u306E\u6D41\u308C", "- \u6708\u984D\u306E\u5229\u7528\u6599"],
  leanName: "Lean canvas",
  leanDesc: "\u8AB2\u984C\u3068\u89E3\u6C7A\u7B56\u304B\u3089\u59CB\u3081\u308B\u3001\u65B0\u3057\u3044\u4E8B\u696D\u306E\u305F\u3081\u306E9\u3064\u306E\u67A0",
  leanRoot: "\u65B0\u3057\u3044\u4E8B\u696D",
  leanChildren: ["layout: lean", "\u8AB2\u984C", "\u30BD\u30EA\u30E5\u30FC\u30B7\u30E7\u30F3", "\u4E3B\u8981\u6307\u6A19", "\u72EC\u81EA\u306E\u4FA1\u5024\u63D0\u6848", "\u5727\u5012\u7684\u306A\u512A\u4F4D\u6027", "\u30C1\u30E3\u30CD\u30EB", "\u9867\u5BA2\u30BB\u30B0\u30E1\u30F3\u30C8", "\u30B3\u30B9\u30C8\u69CB\u9020", "\u53CE\u76CA\u306E\u6D41\u308C"],
  balanceSheetName: "Balance sheet",
  balanceSheetDesc: "\u5DE6\u306B\u8CC7\u7523\u3001\u53F3\u306B\u8CA0\u50B5\u3068\u7D14\u8CC7\u7523\u3002\u9805\u76EE\u306B [\u91D1\u984D] \u3092\u66F8\u304F\u3068\u3001\u67A0\u306E\u5408\u8A08\u3068\u5DE6\u53F3\u306E\u4E00\u81F4\u3092\u78BA\u304B\u3081\u308B",
  balanceSheetRoot: "\u8CB8\u501F\u5BFE\u7167\u8868",
  balanceSheetChildren: ["layout: balance-sheet", "\u8CC7\u7523", "- \u73FE\u91D1 [300]", "- \u58F2\u639B\u91D1 [200]", "- \u8A2D\u5099 [500]", "\u8CA0\u50B5", "- \u501F\u5165\u91D1 [400]", "- \u8CB7\u639B\u91D1 [100]", "\u7D14\u8CC7\u7523", "- \u8CC7\u672C\u91D1 [300]", "- \u5229\u76CA\u5270\u4F59\u91D1 [200]"],
  kptName: "KPT",
  kptDesc: "\u3075\u308A\u304B\u3048\u308A\u3067\u3001\u7D9A\u3051\u308B\u3053\u3068\u30FB\u554F\u984C\u30FB\u6B21\u306B\u8A66\u3059\u3053\u3068\u3092\u5206\u3051\u308B",
  kptRoot: "\u3075\u308A\u304B\u3048\u308A",
  kptChildren: ["layout: kpt", "Keep", "- \u671D\u306E\u77ED\u3044\u6253\u3061\u5408\u308F\u305B", "Problem", "- \u30EC\u30D3\u30E5\u30FC\u304C\u9045\u308C\u308B", "Try", "- \u30EC\u30D3\u30E5\u30FC\u306E\u62C5\u5F53\u3092\u6C7A\u3081\u308B"],
  marketingFunnelName: "Marketing funnel",
  marketingFunnelDesc: "\u8A8D\u77E5\u304B\u3089\u8CFC\u5165\u30FB\u7D99\u7D9A\u307E\u3067\u3001\u898B\u8FBC\u307F\u5BA2\u304C\u3069\u306E\u6BB5\u3067\u96E2\u308C\u308B\u304B\u3092\u898B\u308B",
  marketingFunnelRoot: "\u30DE\u30FC\u30B1\u30C6\u30A3\u30F3\u30B0\u30D5\u30A1\u30CD\u30EB",
  marketingFunnelChildren: ["\u8A8D\u77E5 [10,000]", "\u8208\u5473 [3,000]", "\u691C\u8A0E [800]", "\u8CFC\u5165 [200]", "\u7D99\u7D9A [120]"],
  pyramidDesc: "\u4E0A\u307B\u3069\u72ED\u3044\u6BB5\u3092\u7A4D\u307F\u4E0A\u3052\u308B\u56F3\u3002\u5B50\u304C\u4E0A\u304B\u3089\u306E\u6BB5\u3001\u5B6B\u304C\u305D\u306E\u6BB5\u306E\u6CE8\u8A18",
  pyramidRoot: "\u30DE\u30BA\u30ED\u30FC\u306E\u6B32\u6C42\u6BB5\u968E",
  pyramidChildren: ["\u81EA\u5DF1\u5B9F\u73FE", "\u627F\u8A8D", "\u793E\u4F1A\u7684\u6B32\u6C42", "\u5B89\u5168", "\u751F\u7406\u7684\u6B32\u6C42"],
  kpiTreeDesc: "\u6307\u6A19\u3092\u5206\u89E3\u3057\u3001\u5B50\u306E\u6570\u304B\u3089\u89AA\u306E\u6570\u3092\u8A08\u7B97\u3059\u308B\u3002\u672B\u5C3E\u306B [\u6570] \u304B [2%]\u3001\u89AA\u306B\u306F [\xD7] [+] [\u2212] [\xF7] \u3092\u66F8\u304F",
  kpiTreeRoot: "\u58F2\u4E0A [\xD7]",
  kpiTreeChildren: ["\u5BA2\u6570 [+]", "- \u65B0\u898F [\xD7]", "	- \u8A2A\u554F [6,000]", "	- \u8CFC\u5165\u7387 [2%]", "- \u30EA\u30D4\u30FC\u30BF\u30FC [380]", "\u5BA2\u5358\u4FA1 [3,000]"],
  aarrrName: "AARRR funnel",
  aarrrDesc: "\u7372\u5F97\u30FB\u6D3B\u6027\u5316\u30FB\u7D99\u7D9A\u30FB\u7D39\u4ECB\u30FB\u53CE\u76CA\u306E5\u6BB5\u3067\u3001\u30B5\u30FC\u30D3\u30B9\u306E\u5229\u7528\u8005\u3092\u8FFD\u3046",
  aarrrRoot: "AARRR",
  aarrrChildren: ["\u7372\u5F97 [1000]", "\u6D3B\u6027\u5316 [400]", "\u7D99\u7D9A [200]", "\u7D39\u4ECB [50]", "\u53CE\u76CA [30]"],
  ansoffName: "Ansoff matrix",
  ansoffDesc: "\u88FD\u54C1\u3068\u5E02\u5834\u304C\u65E2\u5B58\u304B\u65B0\u898F\u304B\u3067\u3001\u6210\u9577\u306E\u6253\u3061\u624B\u3092\u5206\u985E\u3059\u308B",
  ansoffRoot: "\u6210\u9577\u306E\u6253\u3061\u624B",
  ansoffChildren: ["x: \u65E2\u5B58\u306E\u88FD\u54C1 \u2192 \u65B0\u3057\u3044\u88FD\u54C1", "y: \u65E2\u5B58\u306E\u5E02\u5834 \u2192 \u65B0\u3057\u3044\u5E02\u5834", "\u5E02\u5834\u6D78\u900F", "\u65B0\u88FD\u54C1\u958B\u767A", "\u65B0\u5E02\u5834\u958B\u62D3", "\u591A\u89D2\u5316"],
  fiveWhysDesc: "\u300C\u306A\u305C\uFF1F\u300D\u30925\u56DE\u304F\u308A\u8FD4\u3057\u3066\u3001\u6839\u672C\u539F\u56E0\u3092\u6398\u308A\u4E0B\u3052\u308B",
  fiveWhysRoot: "\u554F\u984C",
  argumentDesc: "\u4E3B\u5F35\u306E\u4E0B\u306B\u3001(+) \u6839\u62E0\u3068 (-) \u53CD\u8AD6\u3092\u4E26\u3079\u308B\u3002\u672A\u56DE\u7B54\u306E\u53CD\u8AD6\u306B\u5370\u304C\u4ED8\u304F",
  argumentRoot: "\u4E3B\u5F35",
  argumentChildren: ["(+) \u6839\u62E0", "(-) \u53CD\u8AD6", "- (-) \u53CD\u8AD6\u3078\u306E\u7B54\u3048"],
  fiveWhysChildren: ["\u306A\u305C\uFF1F", "- \u306A\u305C\uFF1F", "	- \u306A\u305C\uFF1F", "		- \u306A\u305C\uFF1F", "			- \u306A\u305C\uFF1F"],
  conceptMapDesc: "1\u884C\u306B1\u672C\u3001\u300C\u6982\u5FF5 - (\u95A2\u4FC2) -> \u6982\u5FF5\u300D\u3067\u7DDA\u3092\u66F8\u304F\u56F3",
  conceptMapChildren: ["\u6982\u5FF5A - (\u95A2\u4FC2) -> \u6982\u5FF5B", "\u6982\u5FF5C - (\u95A2\u4FC2) -> \u6982\u5FF5B"],
  causalLoopDesc: "\u539F\u56E0\u3068\u7D50\u679C\u3092\u3001+\uFF08\u540C\u3058\u5411\u304D\u306B\u52D5\u304F\uFF09\u304B -\uFF08\u9006\u306B\u52D5\u304F\uFF09\u3067\u3064\u306A\u3050\u56F3",
  causalLoopChildren: ["\u4EBA\u53E3 - (+) -> \u51FA\u751F\u6570", "\u51FA\u751F\u6570 - (+) -> \u4EBA\u53E3", "\u4EBA\u53E3 - (+) -> \u6B7B\u4EA1\u6570", "\u6B7B\u4EA1\u6570 - (-) -> \u4EBA\u53E3"],
  settingHidden: "\u56F3\u306B\u8868\u793A\u3057\u306A\u3044\u9805\u76EE",
  settingHiddenDesc: "\u3053\u306E\u8A00\u8449\u3067\u59CB\u307E\u308B\u9805\u76EE\u306F\u3001\u914D\u4E0B\u306E\u884C\u3054\u3068\u56F3\u306B\u8868\u793A\u3057\u306A\u3044\uFF08\u7B87\u6761\u66F8\u304D\u306B\u306F\u6B8B\u308A\u3001\u9805\u76EE\u3092\u79FB\u52D5\u3059\u308B\u3068\u4E00\u7DD2\u306B\u79FB\u52D5\u3059\u308B\uFF09\u30021\u884C\u306B1\u3064\u3002\u4F8B: \u30B3\u30E1\u30F3\u30C8\u306E\u5370\u306E\u300C\u{1F4AC}\u300D",
  settingTag: "\u30BF\u30B0\u306E\u63A5\u982D\u8F9E",
  settingTagInvalid: "\u82F1\u6570\u5B57\u30FB-\u30FB_\u30FB/ \u3060\u3051\u3067\u66F8\u304F",
  settingAssist: "\u5165\u529B\u88DC\u52A9",
  settingTagSuggest: "\u30BF\u30B0\u3092\u88DC\u5B8C\u3059\u308B",
  settingTagSuggestDesc: "\u7B87\u6761\u66F8\u304D\u306E\u884C\u3067 #diagram/ \u3068\u6253\u3064\u3068\u3001\u633F\u5165\u3067\u304D\u308B\u30D5\u30EC\u30FC\u30E0\u30EF\u30FC\u30AF\u306E\u4E00\u89A7\u3092\u8868\u793A\u3059\u308B\u3002\u30AA\u30D5\u306B\u3059\u308B\u3068\u3001Obsidian \u6A19\u6E96\u306E\u30BF\u30B0\u88DC\u5B8C\u304C\u8868\u793A\u3055\u308C\u308B",
  settingAddButton: "\u7A7A\u306E\u884C\u306B + \u30DC\u30BF\u30F3\u3092\u8868\u793A\u3059\u308B",
  settingAddButtonDesc: "\u7A7A\u306E\u7B87\u6761\u66F8\u304D\u306E\u884C\u306E\u53F3\u7AEF\u306B\u3001\u30D5\u30EC\u30FC\u30E0\u30EF\u30FC\u30AF\u3092\u633F\u5165\u3059\u308B + \u30DC\u30BF\u30F3\u3092\u8868\u793A\u3059\u308B\u3002\u30AA\u30D5\u306B\u3057\u3066\u3082\u3001/ \u306E\u30B3\u30DE\u30F3\u30C9\u3067\u633F\u5165\u3067\u304D\u308B",
  settingRootButton: "\u30BF\u30B0\u306E\u884C\u306B\u56F3\u306E\u30A2\u30A4\u30B3\u30F3\u3092\u8868\u793A\u3059\u308B",
  settingRootButtonDesc: "\u30D5\u30EC\u30FC\u30E0\u30EF\u30FC\u30AF\u306E\u30BF\u30B0\u304C\u4ED8\u3044\u305F\u884C\u306E\u53F3\u7AEF\u306B\u3001\u62BC\u3059\u3068\u56F3\u306B\u306A\u308B\u30A2\u30A4\u30B3\u30F3\u3092\u8868\u793A\u3059\u308B\u3002\u30AA\u30D5\u306B\u3057\u3066\u3082\u3001\u30B3\u30DE\u30F3\u30C9\u300CToggle diagram / bullets\u300D\u3067\u56F3\u306B\u3067\u304D\u308B",
  settingParts: "\u30E1\u30CB\u30E5\u30FC\u306B\u8868\u793A\u3059\u308B\u30D5\u30EC\u30FC\u30E0\u30EF\u30FC\u30AF",
  settingPartsDesc: "+ \u306E\u30E1\u30CB\u30E5\u30FC\u30FB/ \u306E\u30B3\u30DE\u30F3\u30C9\u30FB#diagram/ \u306E\u88DC\u5B8C\u306B\u8868\u793A\u3059\u308B\u3082\u306E\u3068\u3001\u305D\u306E\u4E26\u3073\u9806\u3002\u5916\u3057\u3066\u3082\u3001\u65E2\u5B58\u306E\u56F3\u306F\u305D\u306E\u307E\u307E\u63CF\u753B\u3059\u308B",
  settingPartsReset: "\u4E26\u3073\u9806\u3092\u623B\u3059",
  settingTagDesc: "\u30D5\u30EC\u30FC\u30E0\u30EF\u30FC\u30AF\u3092\u793A\u3059\u30BF\u30B0\u3002\u300Cdiagram\u300D\u306A\u3089 #diagram/issue-tree \u306E\u3088\u3046\u306B\u66F8\u304F\u3002\u82F1\u6570\u5B57\u30FB-\u30FB_\u30FB/ \u3060\u3051",
  settingLang: "\u8A00\u8A9E",
  settingLangDesc: "\u56F3\u30FB\u30DC\u30BF\u30F3\u30FB\u901A\u77E5\u306E\u8A00\u8A9E\u3002\u300C\u81EA\u52D5\u300D\u306F Obsidian \u306E\u8868\u793A\u8A00\u8A9E\u306B\u5408\u308F\u305B\u308B\u3002\u958B\u3044\u3066\u3044\u308B\u56F3\u306F\u3001\u518D\u63CF\u753B\u3057\u305F\u3068\u304D\u306B\u5207\u308A\u66FF\u308F\u308B\u3002\u30B3\u30DE\u30F3\u30C9\u540D\u306F\u3001/ \u3067\u547C\u3073\u3084\u3059\u3044\u3088\u3046\u306B\u82F1\u8A9E\u306E\u307E\u307E",
  langAuto: "\u81EA\u52D5",
  langJa: "\u65E5\u672C\u8A9E",
  langEn: "English"
};
var en = {
  hintTree: "Tab child \xB7 Enter sibling \xB7 F2 rename \xB7 Del delete \xB7 Drag to move",
  hintGraph: "Tab add a link \xB7 Enter add next \xB7 F2 rename \xB7 Del delete \xB7 Drag to connect",
  hintMatrix: "Tab/Enter add item \xB7 F2 rename \xB7 Del delete \xB7 Drag to another quadrant",
  hintVenn: "Tab/Enter add item \xB7 F2 rename \xB7 Del delete \xB7 Drag to another region",
  hintPositioning: "Tab/Enter add point \xB7 F2 rename \xB7 Del delete \xB7 Drag to move a point",
  actChild: "+ Child",
  actSibling: "+ Sibling",
  actLink: "+ Link",
  actItem: "+ Item",
  actSet: "+ Set",
  actRename: "Rename",
  actMove: "Move",
  actConnect: "Connect",
  actDelete: "Delete",
  actCancel: "Cancel",
  pickMove: "Tap the new parent",
  pickConnect: "Tap the concept to connect to",
  pickQuadrant: "Tap the quadrant to move to",
  pickRegion: "Tap the region to move to",
  pickSpot: "Tap where to put it",
  zoomOut: "Zoom out",
  zoomReset: "Actual size",
  zoomIn: "Zoom in",
  otherNotes: "Other notes",
  layoutMenu: "Layout",
  layoutAuto: "Automatic",
  layoutColumns: (n) => `${n} column${n === 1 ? "" : "s"}`,
  otherNotesDesc: "Also show links from concept maps in other notes for concepts written as [[links]]",
  fromNote: (path) => `From ${path.replace(/\.md$/, "")}. Click to open it`,
  backToBullets: "Back to bullets",
  showBullets: "Show as bullets",
  showDiagram: "Show as diagram",
  confirmDeleteMany: (name, n) => `"${name}" appears in ${n} places. Delete all of them (with the items and comments under them)?`,
  confirmDeleteOne: (name) => `Delete "${name}" with the items and comments under it?`,
  confirmDeleteLines: (name, n) => `Delete the ${n} lines that name "${name}" or link to it? Lines under them stay.`,
  delete: "Delete",
  cancel: "Cancel",
  stale: "The note changed, so the diagram was redrawn. Please try again.",
  staleError: "The note changed after the diagram was drawn",
  moveIntoSelf: "Cannot move an item into itself",
  noToolAtCursor: (base) => `The item at the cursor has no framework tag (such as #${base}/issue-tree)`,
  makeDiagram: (key) => `Show as diagram (${key})`,
  insertPart: "Insert a framework",
  viewTitle: "Diagram",
  viewNoNote: "Open a note to see its diagram here.",
  viewNoTool: (base) => `This note has no item with a framework tag (such as #${base}/issue-tree). Start with the command "Insert framework\u2026".`,
  untitled: "(untitled)",
  matrixName: "2\xD72 matrix",
  blankMatrixName: "Blank 2\xD72 matrix",
  matrixDesc: 'Start from four unnamed quadrants. Add axis names as "x: \u2026" and "y: \u2026" children',
  matrixRoot: "Topic",
  matrixChildren: ["", "", "", ""],
  quadrantPlaceholders: ["Top left", "Top right", "Bottom left", "Bottom right"],
  eisenhowerName: "Eisenhower matrix",
  eisenhowerDesc: "Sort tasks by urgency and importance",
  eisenhowerRoot: "Tasks",
  eisenhowerChildren: ["x: Urgent \u2192 Not urgent", "y: Important \u2192 Not important", "Do", "Schedule", "Delegate", "Delete"],
  impactEffortName: "Impact\u2013effort matrix",
  impactEffortDesc: "Decide what to do first by impact and effort",
  impactEffortRoot: "Ideas",
  impactEffortChildren: ["x: Low effort \u2192 High effort", "y: High impact \u2192 Low impact", "Quick wins", "Major projects", "Fill-ins", "Thankless tasks"],
  swotName: "SWOT analysis",
  swotDesc: "Sort the situation into internal/external and helpful/harmful",
  swotRoot: "Subject",
  swotChildren: ["x: Helpful \u2192 Harmful", "y: Internal \u2192 External", "Strengths", "Weaknesses", "Opportunities", "Threats"],
  missingQuadrant: "(no quadrant)",
  vennName: "Venn diagram",
  vennDesc: 'Sort items into two sets and their overlap. Write the overlap as an "A && B" child',
  vennRoot: "Comparison",
  vennChildren: ["A", "- Only in A", "B", "- Only in B", "A && B", "- In both"],
  venn3Name: "Venn diagram (3 sets)",
  venn3Desc: "Sort items into three sets and their overlaps",
  venn3Root: "Topic",
  venn3Children: ["A", "B", "C", "A && B && C", "- In all three"],
  threeCsName: "3C analysis",
  threeCsDesc: "Overlap customers, your company and competitors to find what customers want that only you offer",
  threeCsRoot: "Business",
  threeCsChildren: ["Customer", "Company", "Competitor", "Customer && Company", "- Where you win"],
  positioningName: "Positioning map",
  positioningDesc: 'Place items as points on two axes. Write a point as "name [x, y]"',
  positioningRoot: "Topic",
  positioningChildren: ["x: X axis low \u2192 high", "y: Y axis low \u2192 high", "A [3, 7]", "B [6, 4]", "C [8, 8]"],
  stakeholderName: "Stakeholder map",
  stakeholderDesc: "Place stakeholders by interest and power to decide how to work with each",
  stakeholderRoot: "Stakeholders",
  stakeholderChildren: [
    "x: Interest low \u2192 high [0, 10]",
    "y: Power low \u2192 high [0, 10]",
    "Keep satisfied",
    "Manage closely",
    "Monitor",
    "Keep informed",
    "Sponsor [8, 9]",
    "Finance [3, 7]",
    "Team lead [9, 4]"
  ],
  riskName: "Risk map",
  riskDesc: "Place risks by likelihood and impact to decide which to act on first",
  riskRoot: "Risks",
  riskChildren: ["x: Likelihood low \u2192 high [1, 5]", "y: Impact low \u2192 high [1, 5]", "Data loss [2, 5]", "Key person leaves [3, 4]", "Late delivery [4, 3]"],
  ppmName: "Growth\u2013share matrix (PPM)",
  ppmDesc: "Place products by relative market share and market growth to decide where to invest. A third number (such as sales) sets the circle size",
  ppmRoot: "Portfolio",
  ppmChildren: [
    "x: Relative market share high \u2192 low [2, 0]",
    "y: Market growth % low \u2192 high [0, 20]",
    "Stars",
    "Question marks",
    "Cash cows",
    "Dogs",
    "Product A [1.5, 15, 300]",
    "Product B [0.4, 12, 80]",
    "Product C [1.2, 4, 500]",
    "Product D [0.5, 6, 60]"
  ],
  loopKind: { R: "Reinforcing loop", B: "Balancing loop", none: "Loop (has unsigned links)" },
  unansweredTitle: (n) => `${n} unanswered objection${n === 1 ? "" : "s"}:`,
  problemsTitle: (n) => `${n} line${n === 1 ? "" : "s"} to fix:`,
  problemLine: (line, msg) => `line ${line}: ${msg}`,
  problem: {
    badLabel: 'write a relation as "A - (relation) -> B". The diagram shows the whole line as one concept',
    noTarget: "the arrow points to no concept",
    noSource: "the arrow comes from no concept (write one before it, or put the line under a concept)",
    extraQuadrant: "a matrix has four quadrants. The fifth and later are not shown",
    extraSet: "a Venn diagram has up to three sets. The fourth and later are not shown",
    badOverlap: `write an overlap as "A && B", naming two or three of this diagram's sets. It is not shown`,
    dupSet: "another set has the same name, so it is hard to tell which one an overlap means. Rename one of them",
    extraCorner: "a positioning map has up to four corner names. To make this a point, add [x, y] at the end",
    outOfRange: "this point is outside the axis range. It is drawn at the edge",
    kpiMismatch: "the number written here differs from the one computed from its children",
    unknownLayout: "unknown layout. Write business-model, lean, balance-sheet, kpt, or a number of columns such as 2 columns. The blocks are drawn in a plain grid for now",
    extraBlock: "more blocks than this layout has. It is drawn below",
    overlapBlock: "this block overlaps an earlier one. Check its [row, column]",
    unbalanced: "the two sides do not add up to the same total (on a balance sheet, assets and liabilities plus net assets)"
  },
  issueTreeDesc: "Break a question down into possible answers (a logic tree)",
  issueTreeRoot: "Question",
  issueTreeChildren: ["Issue 1", "Issue 2"],
  fishboneDesc: "Sort the causes of an effect onto one bone per category (Ishikawa diagram)",
  fishboneRoot: "Effect",
  fishboneChildren: ["People", "- Cause", "Methods", "Tools", "Environment"],
  funnelDesc: "Narrow down stage by stage. Put a [count] in a stage to see how much is kept",
  funnelRoot: "Literature screening",
  funnelChildren: ["Found by search [1000]", "- Database: Scopus", "Kept after abstracts [120]", "Kept after full text [25]"],
  circlesDesc: "Rings from the inside out (what you control, what you influence, what you cannot change, \u2026)",
  circlesRoot: "Circles of control",
  circlesChildren: ["Control", "- My actions", "Influence", "- How the team decides", "Concern", "- The weather"],
  cycleDesc: "Steps around a circle that lead back to the first (PDCA and the like)",
  cycleRoot: "PDCA",
  cycleChildren: ["Plan", "Do", "Check", "Act"],
  oodaName: "OODA loop",
  oodaDesc: "Observe, orient, decide and act, over and over, when things change fast",
  oodaRoot: "OODA",
  oodaChildren: ["Observe", "Orient", "Decide", "Act"],
  stagesDesc: "Stages as chevrons from left to right. Children are the stages, grandchildren the items in each",
  stagesRoot: "Project stages",
  stagesChildren: ["Plan", "- Set goals and scope", "Design", "Build", "Test", "Release"],
  goldenCircleName: "Golden circle",
  goldenCircleDesc: "Why in the middle, then how and what around it",
  goldenCircleRoot: "Golden circle",
  goldenCircleChildren: ["Why", "How", "What"],
  bmcName: "Business model canvas",
  bmcDesc: "Lay out how a business works in nine blocks. Children of a block are shown like sticky notes",
  bmcRoot: "Business model",
  bmcChildren: ["layout: business-model", "Key partners", "- Parts suppliers", "Key activities", "- Development", "Key resources", "- Engineers", "Value propositions", "- Less manual work", "Customer relationships", "- Self-service", "Channels", "- Website", "Customer segments", "- Small businesses", "Cost structure", "- Salaries", "Revenue streams", "- Monthly subscription"],
  leanName: "Lean canvas",
  leanDesc: "Nine blocks for a new business, starting from the problem and the solution",
  leanRoot: "New business",
  leanChildren: ["layout: lean", "Problem", "Solution", "Key metrics", "Unique value proposition", "Unfair advantage", "Channels", "Customer segments", "Cost structure", "Revenue streams"],
  balanceSheetName: "Balance sheet",
  balanceSheetDesc: "Assets on the left, liabilities and equity on the right. Put an [amount] in items to see block totals and whether the sides balance",
  balanceSheetRoot: "Balance sheet",
  balanceSheetChildren: ["layout: balance-sheet", "Assets", "- Cash [300]", "- Accounts receivable [200]", "- Equipment [500]", "Liabilities", "- Loans [400]", "- Accounts payable [100]", "Equity", "- Share capital [300]", "- Retained earnings [200]"],
  kptName: "KPT",
  kptDesc: "Sort a retrospective into what to keep, what went wrong and what to try next",
  kptRoot: "Retrospective",
  kptChildren: ["layout: kpt", "Keep", "- Short morning check-in", "Problem", "- Reviews are slow", "Try", "- Assign a reviewer"],
  marketingFunnelName: "Marketing funnel",
  marketingFunnelDesc: "See at which stage prospects drop off, from awareness to purchase and loyalty",
  marketingFunnelRoot: "Marketing funnel",
  marketingFunnelChildren: ["Awareness [10,000]", "Interest [3,000]", "Consideration [800]", "Purchase [200]", "Loyalty [120]"],
  pyramidDesc: "Levels stacked from a narrow top to a wide base. Children are the levels from the top, grandchildren notes beside each",
  pyramidRoot: "Maslow's hierarchy of needs",
  pyramidChildren: ["Self-actualization", "Esteem", "Love and belonging", "Safety", "Physiological needs"],
  kpiTreeDesc: "Break a metric down and compute each parent from its children. End an item with [number] or [2%], and a parent with [\xD7], [+], [\u2212] or [\xF7]",
  kpiTreeRoot: "Revenue [\xD7]",
  kpiTreeChildren: ["Customers [+]", "- New [\xD7]", "	- Visits [6,000]", "	- Conversion rate [2%]", "- Returning [380]", "Average order value [3,000]"],
  aarrrName: "AARRR funnel",
  aarrrDesc: "Follow users through acquisition, activation, retention, referral and revenue",
  aarrrRoot: "AARRR",
  aarrrChildren: ["Acquisition [1000]", "Activation [400]", "Retention [200]", "Referral [50]", "Revenue [30]"],
  ansoffName: "Ansoff matrix",
  ansoffDesc: "Sort ways to grow by whether the product and the market are existing or new",
  ansoffRoot: "Ways to grow",
  ansoffChildren: ["x: Existing products \u2192 New products", "y: Existing markets \u2192 New markets", "Market penetration", "Product development", "Market development", "Diversification"],
  fiveWhysDesc: 'Ask "why?" five times to get down to the root cause',
  fiveWhysRoot: "Problem",
  argumentDesc: "List (+) reasons and (-) objections under a claim. Unanswered objections are marked",
  argumentRoot: "Claim",
  argumentChildren: ["(+) Reason", "(-) Objection", "- (-) Rebuttal"],
  fiveWhysChildren: ["Why?", "- Why?", "	- Why?", "		- Why?", "			- Why?"],
  conceptMapDesc: 'One link per line: "concept - (relation) -> concept"',
  conceptMapChildren: ["Concept A - (relation) -> Concept B", "Concept C - (relation) -> Concept B"],
  causalLoopDesc: "Link causes and effects with + (move together) or - (move opposite)",
  causalLoopChildren: ["Population - (+) -> Births", "Births - (+) -> Population", "Population - (+) -> Deaths", "Deaths - (-) -> Population"],
  settingHidden: "Items to keep out of diagrams",
  settingHiddenDesc: 'Items starting with one of these are not drawn, nor the lines under them (they stay in the bullets and move with their item). One per line. Example: "\u{1F4AC}" for comments.',
  settingTag: "Tag prefix",
  settingTagInvalid: "Use only letters, digits, -, _ and /",
  settingAssist: "Typing aids",
  settingTagSuggest: "Complete the tag",
  settingTagSuggestDesc: "When you type #diagram/ on a bullet, list the frameworks you can insert. Turned off, Obsidian's usual tag completion shows instead.",
  settingAddButton: "Show the + button on empty bullets",
  settingAddButtonDesc: "Show a + button at the right of an empty bullet, for inserting a framework. Without it you can still insert one with the / commands.",
  settingRootButton: "Show the diagram icon on tagged lines",
  settingRootButtonDesc: 'Show an icon at the right end of a line with a framework tag; click it to turn the bullets into a diagram. Without it, the command "Toggle diagram / bullets" still does this.',
  settingParts: "Frameworks in menus",
  settingPartsDesc: "Frameworks offered by the + menu, the / commands and #diagram/ completion, and their order. Turning one off does not change diagrams you have already written.",
  settingPartsReset: "Reset order",
  settingTagDesc: 'The tag that marks a framework. With "diagram" you write #diagram/issue-tree. Letters, digits, -, _ and / only.',
  settingLang: "Language",
  settingLangDesc: `Language for diagrams, buttons and notices. "Auto" follows Obsidian's display language. Open diagrams change when they are redrawn. Command names stay in English.`,
  langAuto: "Auto",
  langJa: "\u65E5\u672C\u8A9E",
  langEn: "English"
};
var TABLE = { ja, en };
function t() {
  return TABLE[current];
}

// tools/check.ts
var PLUGIN_ID = "visual-problem-solving-frameworks";
var say = (s2) => process.stdout.write(`${s2}
`);
var warn = (s2) => process.stderr.write(`${s2}
`);
var BROKEN_LINK = /(^|\s)-\s*[（(]|-[(（]/;
var POSITIONS = ["top left", "top right", "bottom left", "bottom right"];
var USAGE = `Usage: node check.mjs [options] <note.md>... (use - to read stdin)

Reads Markdown notes the way the Obsidian plugin "Visual Problem-Solving Frameworks"
does and prints each diagram's structure and the lines it cannot draw as intended.

Options:
  --json             print JSON instead of text
  --tag-base <base>  tag prefix (default: from the vault's plugin settings, else "diagram")
  --hide <prefix>    treat items starting with <prefix> as hidden (repeatable)
  --settings <path>  plugin data.json to read settings from
  -h, --help         show this help

Exit code: 0 when nothing to fix, 1 when there are problems or warnings, 2 on usage errors.`;
function configDirs(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.startsWith(".")).map((e) => e.name).sort();
  } catch {
    return [];
  }
}
function findSettingsFile(file) {
  let dir = file === "-" ? process.cwd() : dirname(resolve(file));
  for (; ; ) {
    const p = configDirs(dir).map((d) => join(dir, d, "plugins", PLUGIN_ID, "data.json")).find((f) => existsSync(f));
    if (p) return p;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}
function readSettings(path) {
  if (!path) return {};
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return {};
  }
}
var label = (n) => displayText(n.content) || "(empty)";
var L = (line) => line + 1;
function toItem(n) {
  return { line: L(n.line), text: label(n), children: n.children.map(toItem) };
}
function outlineOf(nodes, depth, tag = () => "") {
  const out = [];
  nodes.forEach((n, i) => {
    const extra = depth === 1 ? tag(n, i) : "";
    out.push(`${"  ".repeat(depth)}- ${label(n)}${extra ? `  [${extra}]` : ""}  (line ${L(n.line)})`);
    out.push(...outlineOf(n.children, depth + 1));
  });
  return out;
}
function describeTree(tool) {
  const kids = tool.root.children;
  const findings = [];
  const data = { items: kids.map(toItem) };
  let tag = () => "";
  const head = [];
  if (tool.kind === "issue-tree" || tool.kind === "logic-tree") {
    const open = unansweredObjections(tool);
    data.unansweredObjections = open.map((n) => ({ line: L(n.line), text: label(n) }));
    head.push("children break the root down; (+) marks a reason, (-) an objection to its parent");
    if (open.length) head.push(`unanswered objections: ${open.map((n) => `line ${L(n.line)} "${label(n)}"`).join(", ")}`);
  } else if (tool.kind === "fishbone") {
    head.push("children are bones (alternating above and below the spine); their children are causes");
    tag = (_, i) => `bone ${i + 1}, ${i % 2 ? "below" : "above"}`;
  } else if (tool.kind === "funnel") {
    const rates = stageRates(kids.map((n) => n.content));
    data.stages = kids.map((n, i) => ({ line: L(n.line), text: label(n), keptFromPrevious: rates[i] }));
    head.push("children are stages from top to bottom; their children are notes beside the stage");
    tag = (_, i) => {
      const r = rates[i];
      return `stage ${i + 1}${r != null ? `, keeps ${(r * 100).toFixed(r < 0.1 ? 1 : 0)}% of stage ${i}` : ""}`;
    };
  } else if (tool.kind === "circles") {
    head.push("children are rings from the inside out; their children are placed inside the ring");
    tag = (_, i) => `ring ${i + 1}${i === 0 ? ", innermost" : i === kids.length - 1 ? ", outermost" : ""}`;
  } else if (tool.kind === "cycle") {
    head.push("the root sits in the middle; children are steps clockwise from the top, the last leads back to the first; their children are notes");
    tag = (_, i) => `step ${i + 1}`;
  } else if (tool.kind === "kpi-tree") {
    const m = kpiModel(tool);
    const show = (n) => {
      const k = m.items.get(n);
      const parts = [
        k.op ? `children combined with ${k.op}` : "",
        k.written != null ? `written ${formatKpi(k.written, k.percent)}` : "",
        k.op && n.children.length ? `computed ${k.computed != null ? formatKpi(k.computed) : "unknown"}` : ""
      ].filter(Boolean);
      return parts.join(", ");
    };
    data.values = [...m.items.values()].map((k) => ({
      line: L(k.node.line),
      text: k.text,
      op: k.op,
      written: k.written,
      computed: k.computed,
      mismatch: k.mismatch
    }));
    head.push("an item ends in a value, [number] or [n%]; a parent ending in [\xD7], [+], [\u2212] or [\xF7] is computed from its children in order (\u2212 and \xF7 take the first child minus or divided by the rest)");
    head.push(`root: ${show(tool.root) || "no value"}`);
    for (const n of m.unknown) findings.push({ line: L(n.line), level: "warning", message: "cannot compute this item yet: a child has no value" });
    const lines = [];
    const walk = (ns, depth) => ns.forEach((n) => {
      const extra = show(n);
      lines.push(`${"  ".repeat(depth)}- ${label(n)}${extra ? `  [${extra}]` : ""}  (line ${L(n.line)})`);
      walk(n.children, depth + 1);
    });
    walk(kids, 1);
    if (!kids.length) findings.push({ line: L(tool.start), level: "warning", message: "the diagram has no items under it yet" });
    return { outline: [...head, ...lines], data, findings };
  } else if (tool.kind === "canvas") {
    const m = canvasModel(tool);
    const where = (sl) => `column ${sl.col + 1}${sl.colSpan > 1 ? `\u2013${sl.col + sl.colSpan}` : ""}, row ${sl.row + 1}${sl.rowSpan > 1 ? `\u2013${sl.row + sl.rowSpan}` : ""}`;
    head.push(`layout: ${m.layoutName ?? "none, a plain grid"}${m.known ? "" : " (unknown, drawn as a plain grid)"}; ${m.layout.cols} columns`);
    head.push(m.free ? "children are blocks; a block ending in [row, column] sits there (each a number or a range, such as [1-2, 2-3]), the others fill the next free cell; their children are notes inside the block; a [number] at the end of a note is added to the block total" : "children are blocks placed by the layout in order; their children are notes inside the block; a [number] at the end of a note is added to the block total");
    if (m.balance) head.push(`left total ${formatKpi(m.balance.left)}, right total ${formatKpi(m.balance.right)}${m.unbalanced ? " (they differ)" : ""}`);
    if (m.empty.length) findings.push({ line: L(tool.start), level: "warning", message: `the layout has ${m.empty.length} empty block(s)` });
    data.layout = m.layoutName;
    data.blocks = m.blocks.map((b) => ({ line: L(b.node.line), text: label(b.node), slot: b.slot, total: b.total, items: b.node.children.map(toItem) }));
    data.balance = m.balance;
    const byNode = new Map(m.blocks.map((b) => [b.node, b]));
    tag = (n) => {
      const b = byNode.get(n);
      return b ? `${where(b.slot)}${b.total != null ? `, total ${formatKpi(b.total)}` : ""}` : "layout line";
    };
  } else if (tool.kind === "pyramid") {
    head.push("children are levels from the narrow top down to the wide base; their children are notes beside the level");
    tag = (_, i) => `level ${i + 1}${i === 0 ? ", top" : i === kids.length - 1 ? ", base" : ""}`;
  } else if (tool.kind === "stages") {
    head.push("children are stages as chevrons from left to right; their children are listed under the stage");
    tag = (_, i) => `stage ${i + 1}`;
  }
  if (!kids.length) findings.push({ line: L(tool.start), level: "warning", message: "the diagram has no items under it yet" });
  return { outline: [...head, ...outlineOf(kids, 1, tag)], data, findings };
}
function describeGraph(tool) {
  const g = buildConceptGraph(tool);
  const name = new Map(g.nodes.map((n) => [n.key, n.label || "(empty)"]));
  const arrow = (dir, lab) => {
    if (!lab) return dir === "both" ? "<->" : dir === "none" ? "--" : "->";
    if (dir === "both") return `<- (${lab}) ->`;
    if (dir === "none") return `- (${lab}) -`;
    return `- (${lab}) ->`;
  };
  const linked = new Set(g.edges.flatMap((e) => [e.from, e.to]));
  const count = { R: 0, B: 0, none: 0 };
  const loops = findLoops(g).map((lp) => {
    const n = lp.polarity ? ++count[lp.polarity] : ++count.none;
    return { name: `${lp.polarity ?? "\u21BB"}${n}`, polarity: lp.polarity, concepts: lp.nodes.map((k) => name.get(k)) };
  });
  const outline = [
    `${g.nodes.length} concepts, ${g.edges.length} links${isContainerRoot(tool) ? " (the root has no text, so it is only a container)" : ""}`,
    ...g.edges.map((e) => `  ${name.get(e.from)} ${arrow(e.dir, e.label)} ${name.get(e.to)}  (line ${L(e.line)})`),
    ...g.nodes.filter((n) => !linked.has(n.key)).map((n) => `  ${n.label || "(empty)"}  [no links]  (line ${n.lines.map(L).join(", ")})`),
    ...loops.map((lp) => `loop ${lp.name}: ${[...lp.concepts, lp.concepts[0]].join(" \u2192 ")}`)
  ];
  return {
    outline,
    data: {
      concepts: g.nodes.map((n) => ({ text: n.label, lines: n.lines.map(L), isRoot: n.isRoot })),
      links: g.edges.map((e) => ({ from: name.get(e.from), to: name.get(e.to), label: e.label, dir: e.dir, sign: e.sign, line: L(e.line) })),
      loops
    },
    findings: g.nodes.filter((n) => BROKEN_LINK.test(n.label)).map((n) => ({
      line: L(n.lines[0]),
      level: "warning",
      message: `"${n.label}" became a concept name; it looks like a link the plugin could not read (write A - (label) -> B, with spaces around the dashes and the arrow)`
    }))
  };
}
function describeMatrix(tool) {
  const m = matrixModel(tool);
  const findings = [];
  const outline = [];
  if (m.axisX) outline.push(`x axis: ${axisText(displayText(m.axisX.content))}  (line ${L(m.axisX.line)})`);
  if (m.axisY) outline.push(`y axis: ${axisText(displayText(m.axisY.content))}  (line ${L(m.axisY.line)})`);
  m.quadrants.forEach((q, i) => {
    if (!q) {
      findings.push({ line: L(tool.start), level: "warning", message: `the ${POSITIONS[i]} quadrant is missing, so it is drawn empty` });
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
      quadrants: m.quadrants.map((q, i) => q ? { position: POSITIONS[i], ...toItem(q) } : null)
    },
    findings
  };
}
function describeVenn(tool) {
  const m = vennModel(tool);
  const name = (i) => label(m.sets[i]);
  const outline = [`${m.sets.length} set${m.sets.length === 1 ? "" : "s"}: ${m.sets.map(label).join(", ")}. Children are sets, or overlaps written "A && B"; their children are the items in that region`];
  for (const r of m.regions) {
    const title = r.sets.length === 1 ? `only ${name(r.sets[0])}` : r.sets.map(name).join(" && ");
    const where = r.nodes.length ? `  (line ${r.nodes.map((n) => L(n.line)).join(", ")})` : "  (no bullet yet)";
    outline.push(`  - [${title}]${r.items.length ? "" : " empty"}${where}`);
    outline.push(...outlineOf(r.items, 2));
  }
  const findings = [];
  return {
    outline,
    data: {
      sets: m.sets.map((s2) => ({ line: L(s2.line), text: label(s2) })),
      regions: m.regions.map((r) => ({ sets: r.sets.map(name), lines: r.nodes.map((n) => L(n.line)), items: r.items.map(toItem) }))
    },
    findings
  };
}
function describePositioning(tool) {
  const m = positioningModel(tool);
  const findings = [];
  const range = (r, written) => `${r.from} to ${r.to}${written ? "" : ", chosen from the points"}`;
  const axis = (n, name, r) => {
    const written = !!n && /[[［][^\]］]*[\]］]\s*$/.test(n.content);
    return `${name} axis: ${n ? axisLabel(displayText(n.content)) : "(no name)"}  [${range(r, written)}]${n ? `  (line ${L(n.line)})` : ""}`;
  };
  const outline = [axis(m.axisX, "x", m.rangeX), axis(m.axisY, "y", m.rangeY)];
  m.corners.forEach((c, i) => {
    if (c) outline.push(`  corner ${POSITIONS[i]}: ${label(c)}  (line ${L(c.line)})`);
  });
  for (const p of m.points) {
    outline.push(`  - ${displayText(p.pos.text)}  at x=${p.pos.x}, y=${p.pos.y}${p.pos.size != null ? `, size ${p.pos.size}` : ""}  (line ${L(p.node.line)})`);
    if (p.node.children.length) {
      findings.push({ line: L(p.node.children[0].line), level: "warning", message: "items under a point are not drawn on a positioning map" });
    }
  }
  return {
    outline,
    data: {
      x: m.axisX ? axisLabel(displayText(m.axisX.content)) : null,
      y: m.axisY ? axisLabel(displayText(m.axisY.content)) : null,
      rangeX: m.rangeX,
      rangeY: m.rangeY,
      corners: m.corners.map((c, i) => c ? { position: POSITIONS[i], line: L(c.line), text: label(c) } : null),
      points: m.points.map((p) => ({ line: L(p.node.line), text: displayText(p.pos.text), x: p.pos.x, y: p.pos.y, size: p.pos.size }))
    },
    findings
  };
}
function describe(tool, parsed) {
  const fam = KINDS[tool.kind].family;
  const part = fam === "graph" ? describeGraph(tool) : fam === "matrix" ? describeMatrix(tool) : fam === "venn" ? describeVenn(tool) : fam === "positioning" ? describePositioning(tool) : describeTree(tool);
  const w = t();
  const findings = [
    ...buildProblems(tool).map((p) => ({ line: L(p.line), level: "problem", message: w.problem[p.kind] })),
    ...part.findings
  ];
  const problemLines = new Set(findings.filter((f) => f.level === "problem").map((f) => f.line));
  findings.splice(0, findings.length, ...findings.filter((f) => f.level === "problem" || !problemLines.has(f.line) || !f.message.includes("became a concept name")));
  const rootIndent = parsed[tool.start].indentStr;
  let indentKind = null;
  for (let j = tool.start + 1; j < tool.end; j++) {
    const p = parsed[j];
    if (!p.bullet) continue;
    const rel = p.indentStr.startsWith(rootIndent) ? p.indentStr.slice(rootIndent.length) : p.indentStr;
    const k = rel.includes("	") ? rel.includes(" ") ? "mixed" : "tab" : "space";
    if (k === "mixed" || indentKind && k !== indentKind) {
      findings.push({ line: L(j), level: "warning", message: "this diagram mixes tabs and spaces in its indentation, so items may land on the wrong level; use one or the other" });
      break;
    }
    indentKind = k;
  }
  let hidden = 0;
  for (let j = tool.start + 1; j < tool.end; j++) {
    const p = parsed[j];
    if (p.blank) continue;
    if (!p.bullet) findings.push({ line: L(j), level: "warning", message: "this line is not a bullet item, so the diagram skips it" });
    else if (isHidden(p.content)) hidden++;
  }
  if (hidden) part.outline.push(`${hidden} hidden item${hidden === 1 ? "" : "s"} (and the lines under them) are not drawn`);
  findings.sort((a, b) => a.line - b.line);
  return {
    line: L(tool.start),
    kind: tool.kind,
    name: KINDS[tool.kind].name,
    title: label(tool.root),
    outline: part.outline,
    data: part.data,
    findings
  };
}
function tagFindings(lines, parsed, tools) {
  const base = getTagBase().replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const re = new RegExp(`(^|\\s)#${base}\\/([A-Za-z0-9_-]+)(?=\\s|$)`, "g");
  const out = [];
  const owner = (i) => tools.find((tl) => i > tl.start && i < tl.end);
  const kinds = TOOL_KINDS.join("|");
  const glued = new RegExp(`(^|\\s)#${base}\\/(${kinds})([^\\sA-Za-z0-9_\\-/]\\S*)`, "g");
  const fallback = getTagBase() === "diagram" ? null : new RegExp(`(^|\\s)#diagram\\/(${kinds})(?=\\s|$)`, "g");
  lines.forEach((raw, i) => {
    for (const m of raw.matchAll(glued)) out.push({ line: L(i), level: "warning", message: `#${getTagBase()}/${m[2]} is followed by "${m[3]}", so nothing is drawn; put the tag last, with a space or the end of the line after it` });
    if (fallback) for (const m of raw.matchAll(fallback)) out.push({ line: L(i), level: "warning", message: `#diagram/${m[2]} uses the default prefix, but this vault's prefix is #${getTagBase()}/, so nothing is drawn` });
  });
  lines.forEach((raw, i) => {
    for (const m of raw.matchAll(re)) {
      const kind = m[2];
      if (!TOOL_KINDS.includes(kind)) {
        out.push({ line: L(i), level: "warning", message: `#${getTagBase()}/${kind} is not a kind the plugin knows (${TOOL_KINDS.join(", ")}), so nothing is drawn` });
        continue;
      }
      if (!parsed[i].bullet) {
        out.push({ line: L(i), level: "warning", message: `#${getTagBase()}/${kind} is on a line that is not a bullet item, so nothing is drawn` });
        continue;
      }
      const o = owner(i);
      if (o) out.push({ line: L(i), level: "warning", message: `this item is inside the diagram at line ${L(o.start)}, so it is drawn as an item there, not as a diagram of its own` });
    }
  });
  return out;
}
function checkFile(file, opts) {
  const from = opts.settings ?? findSettingsFile(file);
  const s2 = readSettings(from);
  setTagBase(opts.tagBase ?? s2.tagBase ?? "diagram");
  setHiddenPrefixes([...s2.hiddenPrefixes ?? [], ...opts.hide]);
  const text = readFileSync(file === "-" ? 0 : file, "utf8");
  const lines = text.split(/\r?\n/);
  const { parsed, tools } = findTools(lines);
  return {
    file: file === "-" ? "(stdin)" : file,
    settings: { tagBase: getTagBase(), hiddenPrefixes: [...s2.hiddenPrefixes ?? [], ...opts.hide], from },
    diagrams: tools.map((tl) => describe(tl, parsed)),
    findings: tagFindings(lines, parsed, tools)
  };
}
function printText(r) {
  const hide = r.settings.hiddenPrefixes.length ? `, hidden prefixes: ${r.settings.hiddenPrefixes.join(" ")}` : "";
  say(`${r.file}  (tag #${r.settings.tagBase}/\u2026${hide}${r.settings.from ? `; settings from ${r.settings.from}` : ""})`);
  if (!r.diagrams.length) say("  no diagrams");
  for (const d of r.diagrams) {
    say(`
line ${d.line}: ${d.name} \u2014 ${d.title}`);
    for (const o of d.outline) say(`  ${o}`);
    for (const f of d.findings) say(`  ${f.level} at line ${f.line}: ${f.message}`);
  }
  for (const f of r.findings) say(`
${f.level} at line ${f.line}: ${f.message}`);
  const all = [...r.diagrams.flatMap((d) => d.findings), ...r.findings];
  const n = (lv) => all.filter((f) => f.level === lv).length;
  say(`
${r.diagrams.length} diagram${r.diagrams.length === 1 ? "" : "s"}, ${n("problem")} problem${n("problem") === 1 ? "" : "s"}, ${n("warning")} warning${n("warning") === 1 ? "" : "s"}
`);
}
function main() {
  let args;
  try {
    args = parseArgs({
      allowPositionals: true,
      options: {
        "json": { type: "boolean", default: false },
        "tag-base": { type: "string" },
        "hide": { type: "string", multiple: true, default: [] },
        "settings": { type: "string" },
        "help": { type: "boolean", short: "h", default: false }
      }
    });
  } catch (e) {
    warn(String(e.message));
    warn(USAGE);
    return 2;
  }
  const { values, positionals } = args;
  if (values.help || !positionals.length) {
    (values.help ? say : warn)(USAGE);
    return values.help ? 0 : 2;
  }
  setLang("en");
  const reports = [];
  for (const file of positionals) {
    try {
      reports.push(checkFile(file, { tagBase: values["tag-base"], hide: values.hide ?? [], settings: values.settings }));
    } catch (e) {
      warn(`${file}: ${e.message}`);
      return 2;
    }
  }
  if (values.json) say(JSON.stringify(reports, null, 2));
  else reports.forEach(printText);
  const dirty = reports.some((r) => r.findings.length || r.diagrams.some((d) => d.findings.length));
  return dirty ? 1 : 0;
}
process.exitCode = main();
