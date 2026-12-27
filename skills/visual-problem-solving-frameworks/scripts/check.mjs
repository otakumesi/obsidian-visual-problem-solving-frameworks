// tools/check.ts
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

// src/core/outline.ts
var KINDS = {
  "issue-tree": { family: "tree", name: "Issue tree" },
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
var VALUE_RE = /\s*[[［]\s*([=＝])?\s*([-−－]?[\d０-９][\d０-９,，]*(?:[.．][\d０-９]+)?)\s*([%％])?\s*[\]］]\s*$/;
var PAIR_RE = /\s*[[［]\s*([=＝])?\s*([-−－]?[\d０-９][\d０-９,，]*(?:[.．][\d０-９]+)?)\s*([%％])?\s+([×xX*＊+＋\-−－÷/／])\s*[\]］]\s*$/;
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
  let op = null, written = null, percent = false, valued = false;
  const take = (shown, num, pct) => {
    const n = Number(halfWidth(num));
    if (!Number.isFinite(n)) return false;
    valued = true;
    if (!shown) {
      percent = !!pct;
      written = percent ? n / 100 : n;
    }
    return true;
  };
  for (let i = 0; i < 2; i++) {
    const pr = op || valued ? null : PAIR_RE.exec(text);
    if (pr && take(pr[1], pr[2], pr[3])) {
      op = toOp(pr[4]);
      text = text.slice(0, pr.index);
      break;
    }
    const o = op ? null : OP_RE.exec(text);
    if (o) {
      op = toOp(o[1]);
      text = text.slice(0, o.index);
      continue;
    }
    const v = valued ? null : VALUE_RE.exec(text);
    if (v && take(v[1], v[2], v[3])) {
      text = text.slice(0, v.index);
      continue;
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
function solve(op, target, vals, i) {
  const others = vals.filter((_, j) => j !== i);
  const rest = vals.slice(1).filter((_, j) => j + 1 !== i);
  const sum = (vs) => vs.reduce((a, b) => a + b, 0);
  const prod = (vs) => vs.reduce((a, b) => a * b, 1);
  let r;
  if (op === "+") r = target - sum(others);
  else if (op === "\xD7") r = prod(others) === 0 ? NaN : target / prod(others);
  else if (op === "\u2212") r = i === 0 ? target + sum(rest) : vals[0] - target - sum(rest);
  else if (i === 0) r = target * prod(rest);
  else r = target * prod(rest) === 0 ? NaN : vals[0] / (target * prod(rest));
  return Number.isFinite(r) ? r : null;
}
function kpiModel(tool) {
  const items = /* @__PURE__ */ new Map();
  const visit = (n, childOp) => {
    const p = parseKpi(n.content);
    const kids = n.children.map((c, i) => visit(c, p.op && i > 0 ? p.op : null));
    const vals = kids.flatMap((k) => k.value == null ? [] : [k.value]);
    const computed = p.op && kids.length && vals.length === kids.length ? combine(p.op, vals) : null;
    const mismatch = computed != null && p.written != null && Math.abs(computed - p.written) > TOLERANCE * Math.max(Math.abs(p.written), Math.abs(computed));
    const it = { node: n, ...p, childOp, computed, value: computed ?? p.written, mismatch, needed: null };
    items.set(n, it);
    return it;
  };
  const down = (it) => {
    const kids = it.node.children.map((c) => items.get(c));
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
var MAX_COLUMNS = 24;
function gridLayout(n, fixed) {
  const cols = fixed ?? (n <= 3 ? Math.max(n, 1) : n === 4 ? 2 : 3);
  const rows = Math.max(1, Math.ceil(n / cols));
  return { cols, rows, slots: Array.from({ length: n }, (_, i) => s(i % cols, Math.floor(i / cols), 1, 1)) };
}
var LAYOUT_RE = /^layout\s*[:：]\s*(.*)$/i;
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
  const blocksIn = kids.filter((k) => k !== layoutLine);
  const parsed = blocksIn.map((node) => ({ node, ...parseBlock(node.content) }));
  const overlap = [];
  const auto = gridLayout(blocksIn.length).cols;
  const widest = Math.max(0, ...parsed.map((p) => p.spec?.end ?? 0));
  const cols = Math.min(MAX_COLUMNS, Math.max(parsed.every((p) => p.spec) && widest ? 0 : auto, widest, 1));
  const taken = /* @__PURE__ */ new Set();
  const free = (row, col) => !taken.has(`${row}:${col}`);
  let r = 0, c = 0;
  const blocks = parsed.map((p) => {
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
  const holes = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x < cols; x++) if (free(y, x)) holes.push(s(x, y, 1, 1));
  const reach = Math.min(MAX_COLUMNS, cols + 1);
  if (reach > cols) for (let y = 0; y < rows; y++) holes.push(s(cols, y, 1, 1));
  return { layoutLine, layout: { cols, rows, slots: blocks.map((b) => b.slot) }, reach, blocks, overlap, holes };
}

// src/core/problems.ts
function buildProblems(tool) {
  const fam = familyOf(tool.kind);
  if (tool.kind === "canvas") {
    const m = canvasModel(tool);
    return [
      ...m.layoutLine ? [{ line: m.layoutLine.line, kind: "unusedLayout" }] : [],
      ...m.overlap.map((n) => ({ line: n.line, kind: "overlapBlock" }))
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

// src/lang/zh-cn.ts
var zhCN = {
  hintTree: "Tab \u5B50\u9879 \xB7 Enter \u540C\u7EA7 \xB7 F2 \u7F16\u8F91 \xB7 Del \u5220\u9664 \xB7 \u62D6\u52A8 \u79FB\u52A8",
  hintGraph: "Tab \u6DFB\u52A0\u8FDE\u7EBF \xB7 Enter \u6DFB\u52A0\u4E00\u884C \xB7 F2 \u7F16\u8F91 \xB7 Del \u5220\u9664 \xB7 \u62D6\u52A8 \u8FDE\u63A5",
  hintMatrix: "Tab/Enter \u6DFB\u52A0\u9879\u76EE \xB7 F2 \u7F16\u8F91 \xB7 Del \u5220\u9664 \xB7 \u62D6\u52A8 \u79FB\u5230\u5176\u4ED6\u8C61\u9650 \xB7 Shift+\u62D6\u52A8 \u591A\u9009",
  hintVenn: "Tab/Enter \u6DFB\u52A0\u9879\u76EE \xB7 F2 \u7F16\u8F91 \xB7 Del \u5220\u9664 \xB7 \u62D6\u52A8 \u79FB\u5230\u5176\u4ED6\u533A\u57DF \xB7 Shift+\u62D6\u52A8 \u591A\u9009",
  hintPositioning: "Tab/Enter \u6DFB\u52A0\u70B9 \xB7 F2 \u7F16\u8F91 \xB7 Del \u5220\u9664 \xB7 \u62D6\u52A8 \u79FB\u52A8\u70B9 \xB7 Shift+\u62D6\u52A8 \u591A\u9009",
  actChild: "\uFF0B\u5B50\u9879",
  actSibling: "\uFF0B\u540C\u7EA7",
  actLink: "\uFF0B\u8FDE\u7EBF",
  actItem: "\uFF0B\u9879\u76EE",
  actSet: "\uFF0B\u96C6\u5408",
  actRename: "\u7F16\u8F91",
  actMove: "\u79FB\u52A8",
  actConnect: "\u8FDE\u63A5",
  actDelete: "\u5220\u9664",
  actCancel: "\u53D6\u6D88",
  actSelect: "\u9009\u62E9",
  selectedCount: (n) => `\u5DF2\u9009 ${n} \u9879`,
  confirmDeleteSelected: (n) => `\u8981\u5220\u9664\u6240\u9009\u7684 ${n} \u9879\u53CA\u5176\u4E0B\u7684\u9879\u76EE\u5417\uFF1F`,
  pickMove: "\u70B9\u51FB\u65B0\u7684\u4E0A\u7EA7\u9879\u76EE",
  pickConnect: "\u70B9\u51FB\u8981\u8FDE\u63A5\u7684\u6982\u5FF5",
  pickQuadrant: "\u70B9\u51FB\u8981\u79FB\u5165\u7684\u8C61\u9650",
  pickRegion: "\u70B9\u51FB\u8981\u79FB\u5165\u7684\u533A\u57DF",
  pickSpot: "\u70B9\u51FB\u8981\u653E\u7F6E\u7684\u4F4D\u7F6E",
  zoomMenu: "\u7F29\u653E",
  zoomFit: "\u9002\u5E94\u5BBD\u5EA6",
  otherNotes: "\u5176\u4ED6\u7B14\u8BB0",
  otherNotesDesc: "\u5BF9\u4E8E\u5199\u6210 [[\u94FE\u63A5]] \u7684\u6982\u5FF5\uFF0C\u4E5F\u663E\u793A\u5176\u4ED6\u7B14\u8BB0\u7684\u6982\u5FF5\u56FE\u4E2D\u7684\u8FDE\u7EBF",
  addBlock: "\u5728\u6B64\u6DFB\u52A0\u65B9\u6846",
  addColumn: "\u65B0\u589E\u4E00\u5217\u5E76\u6DFB\u52A0\u65B9\u6846",
  growBlock: "\u5411\u8FD9\u4E00\u4FA7\u6269\u5C55\u4E00\u683C",
  shrinkBlock: "\u4ECE\u8FD9\u4E00\u4FA7\u7F29\u5C0F\u4E00\u683C",
  copyLabel: "\u590D\u5236",
  copyMenuDesc: "\u4EE5\u53EF\u4EA4\u7ED9 AI \u7684\u5F62\u5F0F\u590D\u5236\u56FE\u8868",
  copyForAI: "\u590D\u5236\u7ED9 AI\uFF08\u9644\u8BFB\u6CD5\u8BF4\u660E\uFF09",
  copyJSON: "\u590D\u5236\u4E3A JSON",
  copied: "\u5DF2\u590D\u5236",
  saveSnippet: "\u4FDD\u5B58\u4E3A\u7247\u6BB5\u2026",
  saveSnippetTitle: "\u4FDD\u5B58\u4E3A\u7247\u6BB5",
  saveSnippetDesc: (folder) => `\u628A\u8FD9\u5F20\u56FE\u7684\u5217\u8868\u4F5C\u4E3A\u7B14\u8BB0\u4FDD\u5B58\u5230\u201C${folder}\u201D\u6587\u4EF6\u5939\u3002\u4FDD\u5B58\u7684\u7247\u6BB5\u4F1A\u5217\u5728 + \u83DC\u5355\u7684\u6700\u524D\u9762`,
  snippetName: "\u540D\u79F0",
  save: "\u4FDD\u5B58",
  overwrite: "\u8986\u76D6",
  snippetExists: (name) => `\u7247\u6BB5\u201C${name}\u201D\u5DF2\u5B58\u5728\u3002\u8981\u8986\u76D6\u5417\uFF1F`,
  snippetSaved: (name) => `\u5DF2\u4FDD\u5B58\u7247\u6BB5\u201C${name}\u201D`,
  settingSnippetFolder: "\u7247\u6BB5\u6587\u4EF6\u5939",
  settingSnippetFolderDesc: "\u6B64\u6587\u4EF6\u5939\u4E2D\u7684\u7B14\u8BB0\u4F1A\u4F5C\u4E3A\u7247\u6BB5\u5217\u5728 + \u83DC\u5355\u548C\u201CInsert framework\u2026\u201D\u7684\u6700\u524D\u9762\u3002\u5728\u56FE\u7684\u590D\u5236\u83DC\u5355\u4E2D\u9009\u62E9\u201C\u4FDD\u5B58\u4E3A\u7247\u6BB5\u201D\uFF0C\u4F1A\u5728\u8FD9\u91CC\u521B\u5EFA\u7B14\u8BB0",
  kpiNeeded: (v) => `\u9700\u8981 ${v}`,
  fromNote: (path) => `\u6765\u81EA ${path.replace(/\.md$/, "")}\u3002\u70B9\u51FB\u6253\u5F00\u8BE5\u7B14\u8BB0`,
  backToBullets: "\u8FD4\u56DE\u5217\u8868",
  bulletsShort: "\u5217\u8868",
  showBullets: "\u4EE5\u5217\u8868\u663E\u793A",
  showDiagram: "\u4EE5\u56FE\u663E\u793A",
  confirmDeleteMany: (name, n) => `\u201C${name}\u201D\u51FA\u73B0\u5728 ${n} \u5904\u3002\u8981\u5168\u90E8\u5220\u9664\u5417\uFF1F\uFF08\u4E0B\u7EA7\u9879\u76EE\u548C\u8BC4\u8BBA\u4E5F\u4F1A\u4E00\u5E76\u5220\u9664\uFF09`,
  confirmDeleteOne: (name) => `\u8981\u5220\u9664\u201C${name}\u201D\u53CA\u5176\u4E0B\u7EA7\u9879\u76EE\u548C\u8BC4\u8BBA\u5417\uFF1F`,
  confirmDeleteLines: (name, n) => `\u8981\u5220\u9664\u5199\u6709\u201C${name}\u201D\u7684\u884C\uFF0C\u4EE5\u53CA\u4E0E\u5B83\u76F8\u8FDE\u7684\u8FDE\u7EBF\u884C\uFF08\u5171 ${n} \u884C\uFF09\u5417\uFF1F\u4E0B\u7EA7\u7684\u884C\u4F1A\u4FDD\u7559\u3002`,
  delete: "\u5220\u9664",
  cancel: "\u53D6\u6D88",
  stale: "\u7B14\u8BB0\u5DF2\u66F4\u6539\uFF0C\u56FE\u5DF2\u91CD\u65B0\u7ED8\u5236\u3002\u8BF7\u518D\u64CD\u4F5C\u4E00\u6B21\u3002",
  staleError: "\u56FE\u7ED8\u5236\u540E\uFF0C\u7B14\u8BB0\u53D1\u751F\u4E86\u66F4\u6539",
  moveIntoSelf: "\u4E0D\u80FD\u628A\u9879\u76EE\u79FB\u5230\u5B83\u81EA\u5DF1\u91CC\u9762",
  noToolAtCursor: (base) => `\u5149\u6807\u6240\u5728\u7684\u9879\u76EE\u6CA1\u6709\u6846\u67B6\u6807\u7B7E\uFF08\u4F8B\u5982 #${base}/issue-tree\uFF09`,
  makeDiagram: (key) => `\u4EE5\u56FE\u663E\u793A\uFF08${key}\uFF09`,
  insertPart: "\u63D2\u5165\u6846\u67B6",
  viewTitle: "\u56FE",
  viewNoNote: "\u6253\u5F00\u7B14\u8BB0\u540E\uFF0C\u8FD9\u91CC\u4F1A\u663E\u793A\u5B83\u7684\u56FE\u3002",
  viewNoTool: (base) => `\u8FD9\u7BC7\u7B14\u8BB0\u4E2D\u6CA1\u6709\u5E26\u6846\u67B6\u6807\u7B7E\uFF08\u4F8B\u5982 #${base}/issue-tree\uFF09\u7684\u9879\u76EE\u3002\u53EF\u4EE5\u7528\u547D\u4EE4\u201CInsert framework\u2026\u201D\u5F00\u59CB\u3002`,
  untitled: "\uFF08\u65E0\u6807\u9898\uFF09",
  matrixName: "2\xD72 \u77E9\u9635",
  blankMatrixName: "\u7A7A\u767D 2\xD72 \u77E9\u9635",
  matrixDesc: "\u4ECE\u56DB\u4E2A\u672A\u547D\u540D\u7684\u8C61\u9650\u5F00\u59CB\u3002\u53EF\u4EE5\u7528\u201Cx: \u2026\u201D\u201Cy: \u2026\u201D\u5B50\u9879\u6DFB\u52A0\u5750\u6807\u8F74\u540D\u79F0",
  matrixRoot: "\u4E3B\u9898",
  matrixChildren: ["", "", "", ""],
  quadrantPlaceholders: ["\u5DE6\u4E0A", "\u53F3\u4E0A", "\u5DE6\u4E0B", "\u53F3\u4E0B"],
  eisenhowerName: "\u827E\u68EE\u8C6A\u5A01\u5C14\u77E9\u9635",
  eisenhowerDesc: "\u6309\u7D27\u6025\u7A0B\u5EA6\u548C\u91CD\u8981\u7A0B\u5EA6\u7ED9\u4EFB\u52A1\u5206\u7C7B",
  eisenhowerRoot: "\u5F85\u529E\u4E8B\u9879",
  eisenhowerChildren: ["x: \u7D27\u6025 \u2192 \u4E0D\u7D27\u6025", "y: \u91CD\u8981 \u2192 \u4E0D\u91CD\u8981", "\u7ACB\u5373\u505A", "\u5B89\u6392\u65F6\u95F4\u505A", "\u4EA4\u7ED9\u522B\u4EBA", "\u4E0D\u505A"],
  impactEffortName: "\u5F71\u54CD\u2013\u6295\u5165\u77E9\u9635",
  impactEffortDesc: "\u6309\u6548\u679C\u548C\u6295\u5165\u51B3\u5B9A\u5148\u505A\u4EC0\u4E48",
  impactEffortRoot: "\u65B9\u6848",
  impactEffortChildren: ["x: \u6295\u5165\u5C0F \u2192 \u6295\u5165\u5927", "y: \u6548\u679C\u5927 \u2192 \u6548\u679C\u5C0F", "\u9A6C\u4E0A\u505A", "\u91CD\u70B9\u9879\u76EE", "\u6709\u7A7A\u518D\u505A", "\u4E0D\u505A"],
  swotName: "SWOT \u5206\u6790",
  swotDesc: "\u4ECE\u5185\u90E8\u4E0E\u5916\u90E8\u3001\u6709\u5229\u4E0E\u4E0D\u5229\u4E24\u4E2A\u89D2\u5EA6\u5206\u6790\u73B0\u72B6",
  swotRoot: "\u5BF9\u8C61",
  swotChildren: ["x: \u6709\u5229 \u2192 \u4E0D\u5229", "y: \u5185\u90E8 \u2192 \u5916\u90E8", "\u4F18\u52BF", "\u52A3\u52BF", "\u673A\u4F1A", "\u5A01\u80C1"],
  missingQuadrant: "\uFF08\u6CA1\u6709\u8C61\u9650\uFF09",
  vennName: "\u7EF4\u6069\u56FE",
  vennDesc: "\u628A\u9879\u76EE\u5206\u5230\u4E24\u4E2A\u96C6\u5408\u53CA\u5176\u4EA4\u96C6\u4E2D\u3002\u4EA4\u96C6\u5199\u6210\u201CA && B\u201D\u5B50\u9879",
  vennRoot: "\u6BD4\u8F83",
  vennChildren: ["A", "- \u53EA\u5C5E\u4E8E A", "B", "- \u53EA\u5C5E\u4E8E B", "A && B", "- \u4E24\u8005\u90FD\u7B26\u5408"],
  venn3Name: "\u7EF4\u6069\u56FE\uFF083 \u4E2A\u96C6\u5408\uFF09",
  venn3Desc: "\u628A\u9879\u76EE\u5206\u5230\u4E09\u4E2A\u96C6\u5408\u53CA\u5176\u4EA4\u96C6\u4E2D",
  venn3Root: "\u4E3B\u9898",
  venn3Children: ["A", "B", "C", "A && B && C", "- \u4E09\u8005\u90FD\u7B26\u5408"],
  threeCsName: "3C \u5206\u6790",
  threeCsDesc: "\u628A\u987E\u5BA2\u3001\u516C\u53F8\u548C\u7ADE\u4E89\u5BF9\u624B\u91CD\u53E0\u8D77\u6765\uFF0C\u627E\u51FA\u987E\u5BA2\u9700\u8981\u800C\u7ADE\u4E89\u5BF9\u624B\u6CA1\u6709\u7684\u81EA\u8EAB\u4F18\u52BF",
  threeCsRoot: "\u4E1A\u52A1",
  threeCsChildren: ["\u987E\u5BA2", "\u516C\u53F8", "\u7ADE\u4E89\u5BF9\u624B", "\u987E\u5BA2 && \u516C\u53F8", "- \u5236\u80DC\u70B9\uFF1A\u7ADE\u4E89\u5BF9\u624B\u6CA1\u6709\u7684\u4F18\u52BF"],
  positioningName: "\u5B9A\u4F4D\u56FE",
  positioningDesc: "\u5728\u4E24\u6761\u5750\u6807\u8F74\u4E0A\u628A\u9879\u76EE\u653E\u6210\u70B9\u3002\u70B9\u5199\u6210\u201C\u540D\u79F0 [x, y]\u201D",
  positioningRoot: "\u4E3B\u9898",
  positioningChildren: ["x: \u6A2A\u8F74 \u4F4E \u2192 \u9AD8", "y: \u7EB5\u8F74 \u4F4E \u2192 \u9AD8", "A [3, 7]", "B [6, 4]", "C [8, 8]"],
  stakeholderName: "\u5229\u76CA\u76F8\u5173\u8005\u5730\u56FE",
  stakeholderDesc: "\u6309\u5173\u6CE8\u5EA6\u548C\u5F71\u54CD\u529B\u653E\u7F6E\u5229\u76CA\u76F8\u5173\u8005\uFF0C\u51B3\u5B9A\u4E0E\u5404\u65B9\u7684\u76F8\u5904\u65B9\u5F0F",
  stakeholderRoot: "\u5229\u76CA\u76F8\u5173\u8005",
  stakeholderChildren: [
    "x: \u5173\u6CE8\u5EA6 \u4F4E \u2192 \u9AD8 [0, 10]",
    "y: \u5F71\u54CD\u529B \u4F4E \u2192 \u9AD8 [0, 10]",
    "\u4EE4\u5176\u6EE1\u610F",
    "\u91CD\u70B9\u7BA1\u7406",
    "\u6301\u7EED\u5173\u6CE8",
    "\u968F\u65F6\u544A\u77E5",
    "\u53D1\u8D77\u4EBA [8, 9]",
    "\u8D22\u52A1 [3, 7]",
    "\u4E00\u7EBF\u8D1F\u8D23\u4EBA [9, 4]"
  ],
  riskName: "\u98CE\u9669\u5730\u56FE",
  riskDesc: "\u6309\u53D1\u751F\u53EF\u80FD\u6027\u548C\u5F71\u54CD\u7A0B\u5EA6\u653E\u7F6E\u98CE\u9669\uFF0C\u51B3\u5B9A\u5148\u5E94\u5BF9\u54EA\u4E9B",
  riskRoot: "\u98CE\u9669",
  riskChildren: ["x: \u53EF\u80FD\u6027 \u4F4E \u2192 \u9AD8 [1, 5]", "y: \u5F71\u54CD \u5C0F \u2192 \u5927 [1, 5]", "\u6570\u636E\u4E22\u5931 [2, 5]", "\u6838\u5FC3\u6210\u5458\u79BB\u804C [3, 4]", "\u4EA4\u4ED8\u5EF6\u671F [4, 3]"],
  ppmName: "\u6CE2\u58EB\u987F\u77E9\u9635\uFF08\u589E\u957F\u2013\u4EFD\u989D\u77E9\u9635\uFF09",
  ppmDesc: "\u6309\u76F8\u5BF9\u5E02\u573A\u4EFD\u989D\u548C\u5E02\u573A\u589E\u957F\u7387\u653E\u7F6E\u4E1A\u52A1\u6216\u4EA7\u54C1\uFF0C\u51B3\u5B9A\u6295\u8D44\u5206\u914D\u3002\u7B2C\u4E09\u4E2A\u6570\uFF08\u5982\u9500\u552E\u989D\uFF09\u8868\u793A\u5706\u7684\u5927\u5C0F",
  ppmRoot: "\u4E1A\u52A1\u7EC4\u5408",
  ppmChildren: [
    "x: \u76F8\u5BF9\u5E02\u573A\u4EFD\u989D \u9AD8 \u2192 \u4F4E [2, 0]",
    "y: \u5E02\u573A\u589E\u957F\u7387 % \u4F4E \u2192 \u9AD8 [0, 20]",
    "\u660E\u661F",
    "\u95EE\u53F7",
    "\u73B0\u91D1\u725B",
    "\u7626\u72D7",
    "\u4EA7\u54C1A [1.5, 15, 300]",
    "\u4EA7\u54C1B [0.4, 12, 80]",
    "\u4EA7\u54C1C [1.2, 4, 500]",
    "\u4EA7\u54C1D [0.5, 6, 60]"
  ],
  loopKind: { R: "\u589E\u5F3A\u56DE\u8DEF", B: "\u8C03\u8282\u56DE\u8DEF", none: "\u56DE\u8DEF\uFF08\u542B\u65E0\u7B26\u53F7\u7684\u8FDE\u7EBF\uFF09" },
  problemsTitle: (n) => `\u5199\u6CD5\u6709\u8BEF ${n} \u5904\uFF1A`,
  unansweredTitle: (n) => `\u672A\u56DE\u5E94\u7684\u53CD\u9A73 ${n} \u6761\uFF1A`,
  problemLine: (line, msg) => `\u7B2C ${line} \u884C\uFF1A${msg}`,
  problem: {
    badLabel: "\u5173\u7CFB\u5E94\u5199\u6210\u201CA - (\u5173\u7CFB) -> B\u201D\u3002\u56FE\u4E2D\u628A\u6574\u884C\u5F53\u4F5C\u4E00\u4E2A\u6982\u5FF5",
    noTarget: "\u7BAD\u5934\u7684\u7EC8\u70B9\u6CA1\u6709\u6982\u5FF5",
    noSource: "\u7BAD\u5934\u7684\u8D77\u70B9\u6CA1\u6709\u6982\u5FF5\uFF08\u5199\u5728\u884C\u9996\uFF0C\u6216\u653E\u5230\u67D0\u4E2A\u6982\u5FF5\u4E0B\u9762\uFF09",
    extraQuadrant: "\u8C61\u9650\u6700\u591A 4 \u4E2A\u3002\u7B2C 5 \u4E2A\u53CA\u4E4B\u540E\u7684\u4E0D\u4F1A\u663E\u793A\u5728\u56FE\u4E2D",
    extraSet: "\u7EF4\u6069\u56FE\u7684\u96C6\u5408\u6700\u591A 3 \u4E2A\u3002\u7B2C 4 \u4E2A\u53CA\u4E4B\u540E\u7684\u4E0D\u4F1A\u663E\u793A\u5728\u56FE\u4E2D",
    badOverlap: "\u4EA4\u96C6\u5E94\u5199\u6210\u201CA && B\u201D\uFF0C\u5199\u51FA\u672C\u56FE\u4E2D\u7684 2 \u4E2A\u6216 3 \u4E2A\u96C6\u5408\u3002\u5B83\u6CA1\u6709\u663E\u793A\u5728\u56FE\u4E2D",
    dupSet: "\u53E6\u6709\u540C\u540D\u7684\u96C6\u5408\uFF0C\u65E0\u6CD5\u5224\u65AD\u4EA4\u96C6\u6307\u7684\u662F\u54EA\u4E00\u4E2A\u3002\u8BF7\u7ED9\u5176\u4E2D\u4E00\u4E2A\u6539\u540D",
    extraCorner: "\u56DB\u89D2\u7684\u540D\u79F0\u6700\u591A 4 \u4E2A\u3002\u8981\u4F5C\u4E3A\u70B9\uFF0C\u8BF7\u5728\u672B\u5C3E\u52A0\u4E0A [x, y]",
    outOfRange: "\u8D85\u51FA\u4E86\u5750\u6807\u8F74\u7684\u8303\u56F4\u3002\u56FE\u4E2D\u628A\u5B83\u653E\u5728\u8FB9\u7F18",
    kpiMismatch: "\u8FD9\u91CC\u5199\u7684\u6570\u4E0E\u7531\u5B50\u9879\u8BA1\u7B97\u51FA\u7684\u6570\u4E0D\u4E00\u81F4",
    unusedLayout: "\u5217\u6570\u7531\u65B9\u6846\u7684\u4F4D\u7F6E\u51B3\u5B9A\uFF0C\u8FD9\u4E00\u884C\u5DF2\u4E0D\u518D\u4F7F\u7528\uFF0C\u53EF\u4EE5\u5220\u9664",
    overlapBlock: "\u6B64\u65B9\u6846\u4E0E\u524D\u9762\u7684\u65B9\u6846\u4F4D\u7F6E\u91CD\u53E0\u3002\u8BF7\u68C0\u67E5 [\u884C, \u5217]"
  },
  issueTreeDesc: "\u628A\u95EE\u9898\u5206\u89E3\u4E3A\u53EF\u80FD\u7684\u7B54\u6848\uFF08\u903B\u8F91\u6811\uFF09",
  issueTreeRoot: "\u95EE\u9898",
  issueTreeChildren: ["\u8BAE\u98981", "\u8BAE\u98982"],
  fishboneDesc: "\u628A\u7ED3\u679C\u7684\u539F\u56E0\u6309\u7C7B\u522B\u6392\u5728\u5404\u6761\u9C7C\u9AA8\u4E0A\uFF08\u9C7C\u9AA8\u56FE\u3001\u77F3\u5DDD\u56FE\uFF09",
  fishboneRoot: "\u7ED3\u679C",
  fishboneChildren: ["\u4EBA", "- \u539F\u56E0", "\u65B9\u6CD5", "\u5DE5\u5177", "\u73AF\u5883"],
  funnelDesc: "\u81EA\u4E0A\u800C\u4E0B\u9010\u7EA7\u7B5B\u9009\u3002\u5728\u6BCF\u4E00\u7EA7\u5199\u4E0A [\u6570]\uFF0C\u4F1A\u663E\u793A\u901A\u8FC7\u7387",
  funnelRoot: "\u6587\u732E\u7B5B\u9009",
  funnelChildren: ["\u68C0\u7D22\u5230 [1000]", "- \u6570\u636E\u5E93: Scopus", "\u6458\u8981\u7B5B\u9009\u540E [120]", "\u5168\u6587\u7B5B\u9009\u540E [25]"],
  circlesDesc: "\u4ECE\u5185\u5230\u5916\u5C42\u5C42\u53E0\u52A0\u7684\u5706\u73AF\uFF08\u80FD\u6539\u53D8\u7684\u3001\u80FD\u5F71\u54CD\u7684\u3001\u65E0\u6CD5\u6539\u53D8\u7684 \u7B49\uFF09",
  circlesRoot: "\u6211\u80FD\u505A\u7684",
  circlesChildren: ["\u80FD\u6539\u53D8", "- \u81EA\u5DF1\u7684\u884C\u52A8", "\u80FD\u5F71\u54CD", "- \u56E2\u961F\u7684\u51B3\u7B56\u65B9\u5F0F", "\u65E0\u6CD5\u6539\u53D8", "- \u5929\u6C14"],
  cycleDesc: "\u628A\u6B65\u9AA4\u6392\u5728\u5706\u4E0A\uFF0C\u6700\u540E\u56DE\u5230\u7B2C\u4E00\u6B65\uFF08\u5982 PDCA\uFF09",
  cycleRoot: "PDCA",
  cycleChildren: ["\u8BA1\u5212", "\u6267\u884C", "\u68C0\u67E5", "\u6539\u8FDB"],
  oodaName: "OODA \u5FAA\u73AF",
  oodaDesc: "\u89C2\u5BDF\u3001\u5224\u65AD\u3001\u51B3\u7B56\u3001\u884C\u52A8\uFF0C\u5728\u53D8\u5316\u5FEB\u7684\u60C5\u51B5\u4E0B\u4E0D\u65AD\u5FAA\u73AF",
  oodaRoot: "OODA",
  oodaChildren: ["\u89C2\u5BDF", "\u5224\u65AD", "\u51B3\u7B56", "\u884C\u52A8"],
  stagesDesc: "\u7528\u7BAD\u5934\u5F62\u4ECE\u5DE6\u5230\u53F3\u6392\u5217\u5404\u9636\u6BB5\u3002\u5B50\u9879\u662F\u9636\u6BB5\uFF0C\u5B59\u9879\u662F\u8BE5\u9636\u6BB5\u7684\u5185\u5BB9",
  stagesRoot: "\u9879\u76EE\u9636\u6BB5",
  stagesChildren: ["\u89C4\u5212", "- \u786E\u5B9A\u76EE\u6807\u548C\u8303\u56F4", "\u8BBE\u8BA1", "\u5F00\u53D1", "\u6D4B\u8BD5", "\u53D1\u5E03"],
  goldenCircleName: "\u9EC4\u91D1\u5708",
  goldenCircleDesc: "\u4EE5\u201C\u4E3A\u4EC0\u4E48\u201D\uFF08Why\uFF09\u4E3A\u4E2D\u5FC3\uFF0C\u5916\u9762\u4F9D\u6B21\u662F\u201C\u600E\u4E48\u505A\u201D\uFF08How\uFF09\u548C\u201C\u505A\u4EC0\u4E48\u201D\uFF08What\uFF09",
  goldenCircleRoot: "\u9EC4\u91D1\u5708",
  goldenCircleChildren: ["\u4E3A\u4EC0\u4E48\uFF08Why\uFF09", "\u600E\u4E48\u505A\uFF08How\uFF09", "\u505A\u4EC0\u4E48\uFF08What\uFF09"],
  marketingFunnelName: "\u8425\u9500\u6F0F\u6597",
  marketingFunnelDesc: "\u4ECE\u8BA4\u77E5\u5230\u8D2D\u4E70\u548C\u5FE0\u8BDA\uFF0C\u770B\u6F5C\u5728\u5BA2\u6237\u5728\u54EA\u4E00\u6B65\u6D41\u5931",
  marketingFunnelRoot: "\u8425\u9500\u6F0F\u6597",
  marketingFunnelChildren: ["\u8BA4\u77E5 [10,000]", "\u5174\u8DA3 [3,000]", "\u8003\u8651 [800]", "\u8D2D\u4E70 [200]", "\u5FE0\u8BDA [120]"],
  pyramidDesc: "\u8D8A\u5F80\u4E0A\u8D8A\u7A84\u7684\u5C42\u5C42\u5806\u53E0\u3002\u5B50\u9879\u662F\u4ECE\u4E0A\u5F80\u4E0B\u7684\u5404\u5C42\uFF0C\u5B59\u9879\u662F\u8BE5\u5C42\u7684\u6CE8\u91CA",
  pyramidRoot: "\u9A6C\u65AF\u6D1B\u9700\u6C42\u5C42\u6B21",
  pyramidChildren: ["\u81EA\u6211\u5B9E\u73B0", "\u5C0A\u91CD", "\u793E\u4EA4\u9700\u6C42", "\u5B89\u5168", "\u751F\u7406\u9700\u6C42"],
  kpiTreeDesc: "\u5206\u89E3\u6307\u6807\uFF0C\u7531\u5B50\u9879\u7684\u6570\u8BA1\u7B97\u7236\u9879\u7684\u6570\u3002\u672B\u5C3E\u5199 [\u6570] \u6216 [2%]\uFF0C\u7236\u9879\u5199 [\xD7] [+] [\u2212] [\xF7]",
  kpiTreeRoot: "\u9500\u552E\u989D [\xD7]",
  kpiTreeChildren: ["\u5BA2\u6237\u6570 [+]", "- \u65B0\u5BA2\u6237 [\xD7]", "	- \u8BBF\u95EE\u91CF [6,000]", "	- \u8F6C\u5316\u7387 [2%]", "- \u8001\u5BA2\u6237 [380]", "\u5BA2\u5355\u4EF7 [3,000]"],
  canvasName: "\u7A7A\u767D\u753B\u5E03",
  canvasDesc: "\u6392\u5217\u65B9\u6846\u3002\u5728\u65B9\u6846\u540D\u79F0\u672B\u5C3E\u5199\u4E0A [\u884C, \u5217] \u6765\u51B3\u5B9A\u4F4D\u7F6E\uFF08\u4F8B\u5982 [1-2, 2-3] \u8868\u793A\u7B2C 1\u20132 \u884C\u3001\u7B2C 2\u20133 \u5217\uFF09\u3002\u70B9\u51FB\u7A7A\u683C\u4E2D\u7684 + \u6DFB\u52A0\u65B9\u6846",
  canvasRoot: "\u4E3B\u9898",
  canvasChildren: ["A [1, 1]", "B [1, 2]", "C [1, 3]"],
  bmcName: "\u5546\u4E1A\u6A21\u5F0F\u753B\u5E03",
  bmcDesc: "\u7528 9 \u4E2A\u65B9\u6846\u628A\u4E00\u9879\u4E1A\u52A1\u7684\u8FD0\u4F5C\u65B9\u5F0F\u6574\u7406\u5728\u4E00\u9875\u4E0A\u3002\u65B9\u6846\u7684\u5B50\u9879\u50CF\u4FBF\u5229\u8D34\u4E00\u6837\u6392\u5217",
  bmcRoot: "\u5546\u4E1A\u6A21\u5F0F",
  bmcChildren: ["\u91CD\u8981\u4F19\u4F34 [1-2, 1-2]", "- \u96F6\u4EF6\u4F9B\u5E94\u5546", "\u5173\u952E\u4E1A\u52A1 [1, 3-4]", "- \u5F00\u53D1", "\u6838\u5FC3\u8D44\u6E90 [2, 3-4]", "- \u5DE5\u7A0B\u5E08", "\u4EF7\u503C\u4E3B\u5F20 [1-2, 5-6]", "- \u51CF\u5C11\u624B\u5DE5\u4F5C\u4E1A", "\u5BA2\u6237\u5173\u7CFB [1, 7-8]", "- \u81EA\u52A9\u670D\u52A1", "\u6E20\u9053\u901A\u8DEF [2, 7-8]", "- \u7F51\u7AD9", "\u5BA2\u6237\u7EC6\u5206 [1-2, 9-10]", "- \u4E2D\u5C0F\u4F01\u4E1A", "\u6210\u672C\u7ED3\u6784 [3, 1-5]", "- \u4EBA\u5DE5\u6210\u672C", "\u6536\u5165\u6765\u6E90 [3, 6-10]", "- \u6708\u5EA6\u8BA2\u9605\u8D39"],
  leanName: "\u7CBE\u76CA\u753B\u5E03",
  leanDesc: "\u4ECE\u95EE\u9898\u548C\u89E3\u51B3\u65B9\u6848\u51FA\u53D1\uFF0C\u4E3A\u65B0\u4E1A\u52A1\u51C6\u5907\u7684 9 \u4E2A\u65B9\u6846",
  leanRoot: "\u65B0\u4E1A\u52A1",
  leanChildren: ["\u95EE\u9898 [1-2, 1-2]", "\u89E3\u51B3\u65B9\u6848 [1, 3-4]", "\u5173\u952E\u6307\u6807 [2, 3-4]", "\u72EC\u7279\u4EF7\u503C\u4E3B\u5F20 [1-2, 5-6]", "\u7ADE\u4E89\u58C1\u5792 [1, 7-8]", "\u6E20\u9053 [2, 7-8]", "\u5BA2\u6237\u7EC6\u5206 [1-2, 9-10]", "\u6210\u672C\u7ED3\u6784 [3, 1-5]", "\u6536\u5165\u6765\u6E90 [3, 6-10]"],
  balanceSheetName: "\u8D44\u4EA7\u8D1F\u503A\u8868",
  balanceSheetDesc: "\u5DE6\u8FB9\u662F\u8D44\u4EA7\uFF0C\u53F3\u8FB9\u662F\u8D1F\u503A\u548C\u6240\u6709\u8005\u6743\u76CA\u3002\u5728\u9879\u76EE\u4E2D\u5199\u4E0A [\u91D1\u989D]\uFF0C\u5373\u53EF\u663E\u793A\u6BCF\u4E2A\u65B9\u6846\u7684\u5408\u8BA1",
  balanceSheetRoot: "\u8D44\u4EA7\u8D1F\u503A\u8868",
  balanceSheetChildren: ["\u8D44\u4EA7 [1-2, 1]", "- \u73B0\u91D1 [300]", "- \u5E94\u6536\u8D26\u6B3E [200]", "- \u8BBE\u5907 [500]", "\u8D1F\u503A [1, 2]", "- \u501F\u6B3E [400]", "- \u5E94\u4ED8\u8D26\u6B3E [100]", "\u6240\u6709\u8005\u6743\u76CA [2, 2]", "- \u5B9E\u6536\u8D44\u672C [300]", "- \u7559\u5B58\u6536\u76CA [200]"],
  kptName: "KPT",
  kptDesc: "\u590D\u76D8\u65F6\uFF0C\u628A\u8981\u7EE7\u7EED\u7684\u3001\u51FA\u73B0\u7684\u95EE\u9898\u548C\u4E0B\u6B21\u8981\u5C1D\u8BD5\u7684\u5206\u5F00",
  kptRoot: "\u590D\u76D8",
  kptChildren: ["Keep [1, 1]", "- \u65E9\u4E0A\u7684\u7B80\u77ED\u7AD9\u4F1A", "Problem [2, 1]", "- \u4EE3\u7801\u8BC4\u5BA1\u592A\u6162", "Try [1-2, 2]", "- \u6307\u5B9A\u8BC4\u5BA1\u8D1F\u8D23\u4EBA"],
  aarrrName: "AARRR \u6F0F\u6597",
  aarrrDesc: "\u7528\u83B7\u53D6\u3001\u6FC0\u6D3B\u3001\u7559\u5B58\u3001\u63A8\u8350\u3001\u6536\u5165\u4E94\u4E2A\u9636\u6BB5\u8FFD\u8E2A\u7528\u6237",
  aarrrRoot: "AARRR",
  aarrrChildren: ["\u83B7\u53D6 [1000]", "\u6FC0\u6D3B [400]", "\u7559\u5B58 [200]", "\u63A8\u8350 [50]", "\u6536\u5165 [30]"],
  ansoffName: "\u5B89\u7D22\u592B\u77E9\u9635",
  ansoffDesc: "\u6309\u4EA7\u54C1\u548C\u5E02\u573A\u662F\u73B0\u6709\u7684\u8FD8\u662F\u65B0\u7684\uFF0C\u7ED9\u589E\u957F\u7B56\u7565\u5206\u7C7B",
  ansoffRoot: "\u589E\u957F\u7B56\u7565",
  ansoffChildren: ["x: \u73B0\u6709\u4EA7\u54C1 \u2192 \u65B0\u4EA7\u54C1", "y: \u73B0\u6709\u5E02\u573A \u2192 \u65B0\u5E02\u573A", "\u5E02\u573A\u6E17\u900F", "\u4EA7\u54C1\u5F00\u53D1", "\u5E02\u573A\u5F00\u53D1", "\u591A\u5143\u5316"],
  fiveWhysDesc: "\u8FDE\u95EE\u4E94\u6B21\u201C\u4E3A\u4EC0\u4E48\uFF1F\u201D\uFF0C\u8FFD\u67E5\u6839\u672C\u539F\u56E0",
  fiveWhysRoot: "\u95EE\u9898",
  argumentDesc: "\u5728\u4E3B\u5F20\u4E0B\u5217\u51FA (+) \u7406\u7531\u548C (-) \u53CD\u9A73\u3002\u672A\u56DE\u5E94\u7684\u53CD\u9A73\u4F1A\u88AB\u6807\u51FA",
  argumentRoot: "\u4E3B\u5F20",
  argumentChildren: ["(+) \u7406\u7531", "(-) \u53CD\u9A73", "- (-) \u5BF9\u53CD\u9A73\u7684\u56DE\u5E94"],
  fiveWhysChildren: ["\u4E3A\u4EC0\u4E48\uFF1F", "- \u4E3A\u4EC0\u4E48\uFF1F", "	- \u4E3A\u4EC0\u4E48\uFF1F", "		- \u4E3A\u4EC0\u4E48\uFF1F", "			- \u4E3A\u4EC0\u4E48\uFF1F"],
  conceptMapDesc: "\u6BCF\u884C\u4E00\u6761\u8FDE\u7EBF\uFF1A\u201C\u6982\u5FF5 - (\u5173\u7CFB) -> \u6982\u5FF5\u201D",
  conceptMapChildren: ["\u6982\u5FF5A - (\u5173\u7CFB) -> \u6982\u5FF5B", "\u6982\u5FF5C - (\u5173\u7CFB) -> \u6982\u5FF5B"],
  causalLoopDesc: "\u7528 +\uFF08\u540C\u5411\u53D8\u5316\uFF09\u6216 -\uFF08\u53CD\u5411\u53D8\u5316\uFF09\u8FDE\u63A5\u539F\u56E0\u548C\u7ED3\u679C",
  causalLoopChildren: ["\u4EBA\u53E3 - (+) -> \u51FA\u751F\u6570", "\u51FA\u751F\u6570 - (+) -> \u4EBA\u53E3", "\u4EBA\u53E3 - (+) -> \u6B7B\u4EA1\u6570", "\u6B7B\u4EA1\u6570 - (-) -> \u4EBA\u53E3"],
  settingHidden: "\u4E0D\u5728\u56FE\u4E2D\u663E\u793A\u7684\u9879\u76EE",
  settingHiddenDesc: "\u4EE5\u8FD9\u4E9B\u6587\u5B57\u5F00\u5934\u7684\u9879\u76EE\u53CA\u5176\u4E0B\u7EA7\u7684\u884C\u4E0D\u4F1A\u753B\u5728\u56FE\u4E2D\uFF08\u5B83\u4EEC\u4ECD\u4FDD\u7559\u5728\u5217\u8868\u91CC\uFF0C\u5E76\u968F\u9879\u76EE\u4E00\u8D77\u79FB\u52A8\uFF09\u3002\u6BCF\u884C\u4E00\u4E2A\u3002\u4F8B\u5982\uFF1A\u8BC4\u8BBA\u6807\u8BB0\u201C\u{1F4AC}\u201D",
  settingTag: "\u6807\u7B7E\u524D\u7F00",
  settingTagInvalid: "\u53EA\u80FD\u4F7F\u7528\u5B57\u6BCD\u3001\u6570\u5B57\u3001-\u3001_ \u548C /",
  settingAssist: "\u8F93\u5165\u8F85\u52A9",
  settingTagSuggest: "\u8865\u5168\u6807\u7B7E",
  settingTagSuggestDesc: "\u5728\u5217\u8868\u884C\u4E2D\u8F93\u5165 #diagram/ \u65F6\uFF0C\u5217\u51FA\u53EF\u63D2\u5165\u7684\u6846\u67B6\u3002\u5173\u95ED\u540E\u4F1A\u663E\u793A Obsidian \u81EA\u5E26\u7684\u6807\u7B7E\u8865\u5168\u3002",
  settingAddButton: "\u5728\u7A7A\u884C\u663E\u793A + \u6309\u94AE",
  settingAddButtonDesc: "\u5728\u7A7A\u7684\u5217\u8868\u884C\u53F3\u4FA7\u663E\u793A\u7528\u4E8E\u63D2\u5165\u6846\u67B6\u7684 + \u6309\u94AE\u3002\u5173\u95ED\u540E\u4ECD\u53EF\u7528 / \u547D\u4EE4\u63D2\u5165\u3002",
  settingRootButton: "\u5728\u5E26\u6807\u7B7E\u7684\u884C\u663E\u793A\u56FE\u6807",
  settingRootButtonDesc: "\u5728\u5E26\u6709\u6846\u67B6\u6807\u7B7E\u7684\u884C\u7684\u53F3\u7AEF\u663E\u793A\u56FE\u6807\uFF0C\u70B9\u51FB\u5373\u53EF\u53D8\u6210\u56FE\u3002\u5173\u95ED\u540E\u4ECD\u53EF\u7528\u547D\u4EE4\u201CToggle diagram / bullets\u201D\u53D8\u6210\u56FE\u3002",
  settingParts: "\u83DC\u5355\u4E2D\u663E\u793A\u7684\u6846\u67B6",
  settingPartsDesc: "+ \u83DC\u5355\u3001/ \u547D\u4EE4\u548C #diagram/ \u8865\u5168\u4E2D\u663E\u793A\u7684\u6846\u67B6\u53CA\u5176\u987A\u5E8F\u3002\u5173\u95ED\u67D0\u9879\u4E0D\u4F1A\u5F71\u54CD\u5DF2\u7ECF\u5199\u597D\u7684\u56FE\u3002",
  settingPartsReset: "\u6062\u590D\u9ED8\u8BA4\u987A\u5E8F",
  settingTagDesc: "\u6807\u8BB0\u6846\u67B6\u7684\u6807\u7B7E\u3002\u8BBE\u4E3A\u201Cdiagram\u201D\u65F6\u5199\u6210 #diagram/issue-tree\u3002\u53EA\u80FD\u4F7F\u7528\u5B57\u6BCD\u3001\u6570\u5B57\u3001-\u3001_ \u548C /\u3002",
  settingLang: "\u8BED\u8A00",
  settingLangDesc: "\u56FE\u3001\u6309\u94AE\u548C\u901A\u77E5\u7684\u8BED\u8A00\u3002\u201C\u81EA\u52A8\u201D\u8DDF\u968F Obsidian \u7684\u663E\u793A\u8BED\u8A00\u3002\u5DF2\u6253\u5F00\u7684\u56FE\u4F1A\u5728\u91CD\u65B0\u7ED8\u5236\u65F6\u5207\u6362\u3002\u547D\u4EE4\u540D\u79F0\u4FDD\u6301\u82F1\u6587\uFF0C\u4FBF\u4E8E\u7528 / \u8C03\u7528\u3002",
  langAuto: "\u81EA\u52A8",
  langJa: "\u65E5\u672C\u8A9E",
  langEn: "English",
  langZhCN: "\u7B80\u4F53\u4E2D\u6587",
  langZhTW: "\u7E41\u9AD4\u4E2D\u6587",
  langKo: "\uD55C\uAD6D\uC5B4"
};

// src/lang/zh-tw.ts
var zhTW = {
  hintTree: "Tab \u5B50\u9805\u76EE \xB7 Enter \u540C\u5C64 \xB7 F2 \u7DE8\u8F2F \xB7 Del \u522A\u9664 \xB7 \u62D6\u66F3 \u79FB\u52D5",
  hintGraph: "Tab \u65B0\u589E\u9023\u7DDA \xB7 Enter \u65B0\u589E\u4E00\u884C \xB7 F2 \u7DE8\u8F2F \xB7 Del \u522A\u9664 \xB7 \u62D6\u66F3 \u9023\u63A5",
  hintMatrix: "Tab/Enter \u65B0\u589E\u9805\u76EE \xB7 F2 \u7DE8\u8F2F \xB7 Del \u522A\u9664 \xB7 \u62D6\u66F3 \u79FB\u5230\u5176\u4ED6\u8C61\u9650 \xB7 Shift+\u62D6\u66F3 \u591A\u9078",
  hintVenn: "Tab/Enter \u65B0\u589E\u9805\u76EE \xB7 F2 \u7DE8\u8F2F \xB7 Del \u522A\u9664 \xB7 \u62D6\u66F3 \u79FB\u5230\u5176\u4ED6\u5340\u57DF \xB7 Shift+\u62D6\u66F3 \u591A\u9078",
  hintPositioning: "Tab/Enter \u65B0\u589E\u9EDE \xB7 F2 \u7DE8\u8F2F \xB7 Del \u522A\u9664 \xB7 \u62D6\u66F3 \u79FB\u52D5\u9EDE \xB7 Shift+\u62D6\u66F3 \u591A\u9078",
  actChild: "\uFF0B\u5B50\u9805\u76EE",
  actSibling: "\uFF0B\u540C\u5C64",
  actLink: "\uFF0B\u9023\u7DDA",
  actItem: "\uFF0B\u9805\u76EE",
  actSet: "\uFF0B\u96C6\u5408",
  actRename: "\u7DE8\u8F2F",
  actMove: "\u79FB\u52D5",
  actConnect: "\u9023\u63A5",
  actDelete: "\u522A\u9664",
  actCancel: "\u53D6\u6D88",
  actSelect: "\u9078\u53D6",
  selectedCount: (n) => `\u5DF2\u9078 ${n} \u9805`,
  confirmDeleteSelected: (n) => `\u8981\u522A\u9664\u6240\u9078\u7684 ${n} \u9805\u53CA\u5176\u4E0B\u7684\u9805\u76EE\u55CE\uFF1F`,
  pickMove: "\u9EDE\u9078\u65B0\u7684\u4E0A\u5C64\u9805\u76EE",
  pickConnect: "\u9EDE\u9078\u8981\u9023\u63A5\u7684\u6982\u5FF5",
  pickQuadrant: "\u9EDE\u9078\u8981\u79FB\u5165\u7684\u8C61\u9650",
  pickRegion: "\u9EDE\u9078\u8981\u79FB\u5165\u7684\u5340\u57DF",
  pickSpot: "\u9EDE\u9078\u8981\u653E\u7F6E\u7684\u4F4D\u7F6E",
  zoomMenu: "\u7E2E\u653E",
  zoomFit: "\u7B26\u5408\u5BEC\u5EA6",
  otherNotes: "\u5176\u4ED6\u7B46\u8A18",
  otherNotesDesc: "\u5C0D\u65BC\u5BEB\u6210 [[\u9023\u7D50]] \u7684\u6982\u5FF5\uFF0C\u4E5F\u986F\u793A\u5176\u4ED6\u7B46\u8A18\u7684\u6982\u5FF5\u5716\u4E2D\u7684\u9023\u7DDA",
  addBlock: "\u5728\u9019\u88E1\u65B0\u589E\u65B9\u6846",
  addColumn: "\u65B0\u589E\u4E00\u6B04\u4E26\u52A0\u5165\u65B9\u6846",
  growBlock: "\u5F80\u9019\u4E00\u5074\u64F4\u5927\u4E00\u683C",
  shrinkBlock: "\u5F9E\u9019\u4E00\u5074\u7E2E\u5C0F\u4E00\u683C",
  copyLabel: "\u8907\u88FD",
  copyMenuDesc: "\u4EE5\u53EF\u4EA4\u7D66 AI \u7684\u5F62\u5F0F\u8907\u88FD\u5716\u8868",
  copyForAI: "\u8907\u88FD\u7D66 AI\uFF08\u9644\u8B80\u6CD5\u8AAA\u660E\uFF09",
  copyJSON: "\u8907\u88FD\u70BA JSON",
  copied: "\u5DF2\u8907\u88FD",
  saveSnippet: "\u5132\u5B58\u70BA\u7247\u6BB5\u2026",
  saveSnippetTitle: "\u5132\u5B58\u70BA\u7247\u6BB5",
  saveSnippetDesc: (folder) => `\u628A\u9019\u5F35\u5716\u7684\u6E05\u55AE\u4F5C\u70BA\u7B46\u8A18\u5132\u5B58\u5230\u300C${folder}\u300D\u8CC7\u6599\u593E\u3002\u5132\u5B58\u7684\u7247\u6BB5\u6703\u5217\u5728 + \u9078\u55AE\u7684\u6700\u524D\u9762`,
  snippetName: "\u540D\u7A31",
  save: "\u5132\u5B58",
  overwrite: "\u8986\u5BEB",
  snippetExists: (name) => `\u7247\u6BB5\u300C${name}\u300D\u5DF2\u5B58\u5728\u3002\u8981\u8986\u5BEB\u55CE\uFF1F`,
  snippetSaved: (name) => `\u5DF2\u5132\u5B58\u7247\u6BB5\u300C${name}\u300D`,
  settingSnippetFolder: "\u7247\u6BB5\u8CC7\u6599\u593E",
  settingSnippetFolderDesc: "\u6B64\u8CC7\u6599\u593E\u4E2D\u7684\u7B46\u8A18\u6703\u4F5C\u70BA\u7247\u6BB5\u5217\u5728 + \u9078\u55AE\u548C\u300CInsert framework\u2026\u300D\u7684\u6700\u524D\u9762\u3002\u5728\u5716\u7684\u8907\u88FD\u9078\u55AE\u4E2D\u9078\u64C7\u300C\u5132\u5B58\u70BA\u7247\u6BB5\u300D\uFF0C\u6703\u5728\u9019\u88E1\u5EFA\u7ACB\u7B46\u8A18",
  kpiNeeded: (v) => `\u9700\u8981 ${v}`,
  fromNote: (path) => `\u4F86\u81EA ${path.replace(/\.md$/, "")}\u3002\u9EDE\u9078\u5373\u53EF\u958B\u555F\u8A72\u7B46\u8A18`,
  backToBullets: "\u8FD4\u56DE\u6E05\u55AE",
  bulletsShort: "\u6E05\u55AE",
  showBullets: "\u4EE5\u6E05\u55AE\u986F\u793A",
  showDiagram: "\u4EE5\u5716\u986F\u793A",
  confirmDeleteMany: (name, n) => `\u300C${name}\u300D\u51FA\u73FE\u5728 ${n} \u8655\u3002\u8981\u5168\u90E8\u522A\u9664\u55CE\uFF1F\uFF08\u4E0B\u5C64\u9805\u76EE\u548C\u7559\u8A00\u4E5F\u6703\u4E00\u4F75\u522A\u9664\uFF09`,
  confirmDeleteOne: (name) => `\u8981\u522A\u9664\u300C${name}\u300D\u53CA\u5176\u4E0B\u5C64\u9805\u76EE\u548C\u7559\u8A00\u55CE\uFF1F`,
  confirmDeleteLines: (name, n) => `\u8981\u522A\u9664\u5BEB\u6709\u300C${name}\u300D\u7684\u884C\uFF0C\u4EE5\u53CA\u8207\u5B83\u76F8\u9023\u7684\u9023\u7DDA\u884C\uFF08\u5171 ${n} \u884C\uFF09\u55CE\uFF1F\u4E0B\u5C64\u7684\u884C\u6703\u4FDD\u7559\u3002`,
  delete: "\u522A\u9664",
  cancel: "\u53D6\u6D88",
  stale: "\u7B46\u8A18\u5DF2\u8B8A\u66F4\uFF0C\u5716\u5DF2\u91CD\u65B0\u7E6A\u88FD\u3002\u8ACB\u518D\u64CD\u4F5C\u4E00\u6B21\u3002",
  staleError: "\u5716\u7E6A\u88FD\u5F8C\uFF0C\u7B46\u8A18\u6709\u6240\u8B8A\u66F4",
  moveIntoSelf: "\u7121\u6CD5\u628A\u9805\u76EE\u79FB\u5230\u5B83\u81EA\u5DF1\u88E1\u9762",
  noToolAtCursor: (base) => `\u6E38\u6A19\u6240\u5728\u7684\u9805\u76EE\u6C92\u6709\u6846\u67B6\u6A19\u7C64\uFF08\u4F8B\u5982 #${base}/issue-tree\uFF09`,
  makeDiagram: (key) => `\u4EE5\u5716\u986F\u793A\uFF08${key}\uFF09`,
  insertPart: "\u63D2\u5165\u6846\u67B6",
  viewTitle: "\u5716",
  viewNoNote: "\u958B\u555F\u7B46\u8A18\u5F8C\uFF0C\u9019\u88E1\u6703\u986F\u793A\u5B83\u7684\u5716\u3002",
  viewNoTool: (base) => `\u9019\u7BC7\u7B46\u8A18\u4E2D\u6C92\u6709\u5E36\u6846\u67B6\u6A19\u7C64\uFF08\u4F8B\u5982 #${base}/issue-tree\uFF09\u7684\u9805\u76EE\u3002\u53EF\u4EE5\u7528\u6307\u4EE4\u300CInsert framework\u2026\u300D\u958B\u59CB\u3002`,
  untitled: "\uFF08\u672A\u547D\u540D\uFF09",
  matrixName: "2\xD72 \u77E9\u9663",
  blankMatrixName: "\u7A7A\u767D 2\xD72 \u77E9\u9663",
  matrixDesc: "\u5F9E\u56DB\u500B\u672A\u547D\u540D\u7684\u8C61\u9650\u958B\u59CB\u3002\u53EF\u4EE5\u7528\u300Cx: \u2026\u300D\u300Cy: \u2026\u300D\u5B50\u9805\u76EE\u52A0\u4E0A\u5EA7\u6A19\u8EF8\u540D\u7A31",
  matrixRoot: "\u4E3B\u984C",
  matrixChildren: ["", "", "", ""],
  quadrantPlaceholders: ["\u5DE6\u4E0A", "\u53F3\u4E0A", "\u5DE6\u4E0B", "\u53F3\u4E0B"],
  eisenhowerName: "\u827E\u68EE\u8C6A\u77E9\u9663",
  eisenhowerDesc: "\u4F9D\u7DCA\u6025\u7A0B\u5EA6\u548C\u91CD\u8981\u7A0B\u5EA6\u5C07\u5DE5\u4F5C\u5206\u985E",
  eisenhowerRoot: "\u5F85\u8FA6\u4E8B\u9805",
  eisenhowerChildren: ["x: \u7DCA\u6025 \u2192 \u4E0D\u7DCA\u6025", "y: \u91CD\u8981 \u2192 \u4E0D\u91CD\u8981", "\u7ACB\u5373\u505A", "\u6392\u9032\u884C\u7A0B", "\u4EA4\u7D66\u5225\u4EBA", "\u4E0D\u505A"],
  impactEffortName: "\u6548\u76CA\u2013\u6295\u5165\u77E9\u9663",
  impactEffortDesc: "\u4F9D\u6548\u76CA\u548C\u6295\u5165\u6C7A\u5B9A\u5148\u505A\u4EC0\u9EBC",
  impactEffortRoot: "\u65B9\u6848",
  impactEffortChildren: ["x: \u6295\u5165\u5C11 \u2192 \u6295\u5165\u591A", "y: \u6548\u76CA\u5927 \u2192 \u6548\u76CA\u5C0F", "\u99AC\u4E0A\u505A", "\u91CD\u9EDE\u5C08\u6848", "\u6709\u7A7A\u518D\u505A", "\u4E0D\u505A"],
  swotName: "SWOT \u5206\u6790",
  swotDesc: "\u5F9E\u5167\u90E8\u8207\u5916\u90E8\u3001\u6709\u5229\u8207\u4E0D\u5229\u5169\u500B\u89D2\u5EA6\u5206\u6790\u73FE\u6CC1",
  swotRoot: "\u5C0D\u8C61",
  swotChildren: ["x: \u6709\u5229 \u2192 \u4E0D\u5229", "y: \u5167\u90E8 \u2192 \u5916\u90E8", "\u512A\u52E2", "\u52A3\u52E2", "\u6A5F\u6703", "\u5A01\u8105"],
  missingQuadrant: "\uFF08\u6C92\u6709\u8C61\u9650\uFF09",
  vennName: "\u6587\u6C0F\u5716",
  vennDesc: "\u628A\u9805\u76EE\u5206\u5230\u5169\u500B\u96C6\u5408\u53CA\u5176\u4EA4\u96C6\u4E2D\u3002\u4EA4\u96C6\u5BEB\u6210\u300CA && B\u300D\u5B50\u9805\u76EE",
  vennRoot: "\u6BD4\u8F03",
  vennChildren: ["A", "- \u53EA\u5C6C\u65BC A", "B", "- \u53EA\u5C6C\u65BC B", "A && B", "- \u5169\u8005\u90FD\u7B26\u5408"],
  venn3Name: "\u6587\u6C0F\u5716\uFF083 \u500B\u96C6\u5408\uFF09",
  venn3Desc: "\u628A\u9805\u76EE\u5206\u5230\u4E09\u500B\u96C6\u5408\u53CA\u5176\u4EA4\u96C6\u4E2D",
  venn3Root: "\u4E3B\u984C",
  venn3Children: ["A", "B", "C", "A && B && C", "- \u4E09\u8005\u90FD\u7B26\u5408"],
  threeCsName: "3C \u5206\u6790",
  threeCsDesc: "\u628A\u9867\u5BA2\u3001\u516C\u53F8\u548C\u7AF6\u722D\u8005\u91CD\u758A\u8D77\u4F86\uFF0C\u627E\u51FA\u9867\u5BA2\u9700\u8981\u800C\u7AF6\u722D\u8005\u6C92\u6709\u7684\u81EA\u8EAB\u512A\u52E2",
  threeCsRoot: "\u4E8B\u696D",
  threeCsChildren: ["\u9867\u5BA2", "\u516C\u53F8", "\u7AF6\u722D\u8005", "\u9867\u5BA2 && \u516C\u53F8", "- \u81F4\u52DD\u9EDE\uFF1A\u7AF6\u722D\u8005\u6C92\u6709\u7684\u512A\u52E2"],
  positioningName: "\u5B9A\u4F4D\u5716",
  positioningDesc: "\u5728\u5169\u689D\u5EA7\u6A19\u8EF8\u4E0A\u628A\u9805\u76EE\u653E\u6210\u9EDE\u3002\u9EDE\u5BEB\u6210\u300C\u540D\u7A31 [x, y]\u300D",
  positioningRoot: "\u4E3B\u984C",
  positioningChildren: ["x: \u6A6B\u8EF8 \u4F4E \u2192 \u9AD8", "y: \u7E31\u8EF8 \u4F4E \u2192 \u9AD8", "A [3, 7]", "B [6, 4]", "C [8, 8]"],
  stakeholderName: "\u5229\u5BB3\u95DC\u4FC2\u4EBA\u5730\u5716",
  stakeholderDesc: "\u4F9D\u95DC\u6CE8\u5EA6\u548C\u5F71\u97FF\u529B\u653E\u7F6E\u5229\u5BB3\u95DC\u4FC2\u4EBA\uFF0C\u6C7A\u5B9A\u8207\u5404\u65B9\u7684\u4E92\u52D5\u65B9\u5F0F",
  stakeholderRoot: "\u5229\u5BB3\u95DC\u4FC2\u4EBA",
  stakeholderChildren: [
    "x: \u95DC\u6CE8\u5EA6 \u4F4E \u2192 \u9AD8 [0, 10]",
    "y: \u5F71\u97FF\u529B \u4F4E \u2192 \u9AD8 [0, 10]",
    "\u4F7F\u5176\u6EFF\u610F",
    "\u5BC6\u5207\u5408\u4F5C",
    "\u6301\u7E8C\u89C0\u5BDF",
    "\u96A8\u6642\u544A\u77E5",
    "\u8D0A\u52A9\u8005 [8, 9]",
    "\u8CA1\u52D9 [3, 7]",
    "\u7B2C\u4E00\u7DDA\u4E3B\u7BA1 [9, 4]"
  ],
  riskName: "\u98A8\u96AA\u5730\u5716",
  riskDesc: "\u4F9D\u767C\u751F\u53EF\u80FD\u6027\u548C\u5F71\u97FF\u7A0B\u5EA6\u653E\u7F6E\u98A8\u96AA\uFF0C\u6C7A\u5B9A\u5148\u8655\u7406\u54EA\u4E9B",
  riskRoot: "\u98A8\u96AA",
  riskChildren: ["x: \u53EF\u80FD\u6027 \u4F4E \u2192 \u9AD8 [1, 5]", "y: \u5F71\u97FF \u5C0F \u2192 \u5927 [1, 5]", "\u8CC7\u6599\u907A\u5931 [2, 5]", "\u6838\u5FC3\u6210\u54E1\u96E2\u8077 [3, 4]", "\u4EA4\u671F\u5EF6\u8AA4 [4, 3]"],
  ppmName: "\u6CE2\u58EB\u9813\u77E9\u9663\uFF08\u6210\u9577\u2013\u5360\u6709\u7387\u77E9\u9663\uFF09",
  ppmDesc: "\u4F9D\u76F8\u5C0D\u5E02\u5360\u7387\u548C\u5E02\u5834\u6210\u9577\u7387\u653E\u7F6E\u4E8B\u696D\u6216\u7522\u54C1\uFF0C\u6C7A\u5B9A\u6295\u8CC7\u5206\u914D\u3002\u7B2C\u4E09\u500B\u6578\u5B57\uFF08\u5982\u71DF\u6536\uFF09\u4EE3\u8868\u5713\u7684\u5927\u5C0F",
  ppmRoot: "\u4E8B\u696D\u7D44\u5408",
  ppmChildren: [
    "x: \u76F8\u5C0D\u5E02\u5360\u7387 \u9AD8 \u2192 \u4F4E [2, 0]",
    "y: \u5E02\u5834\u6210\u9577\u7387 % \u4F4E \u2192 \u9AD8 [0, 20]",
    "\u660E\u661F",
    "\u554F\u865F",
    "\u91D1\u725B",
    "\u7626\u72D7",
    "\u7522\u54C1A [1.5, 15, 300]",
    "\u7522\u54C1B [0.4, 12, 80]",
    "\u7522\u54C1C [1.2, 4, 500]",
    "\u7522\u54C1D [0.5, 6, 60]"
  ],
  loopKind: { R: "\u589E\u5F37\u8FF4\u8DEF", B: "\u8ABF\u7BC0\u8FF4\u8DEF", none: "\u8FF4\u8DEF\uFF08\u542B\u7121\u6B63\u8CA0\u865F\u7684\u9023\u7DDA\uFF09" },
  problemsTitle: (n) => `\u5BEB\u6CD5\u6709\u8AA4 ${n} \u8655\uFF1A`,
  unansweredTitle: (n) => `\u672A\u56DE\u61C9\u7684\u53CD\u99C1 ${n} \u5247\uFF1A`,
  problemLine: (line, msg) => `\u7B2C ${line} \u884C\uFF1A${msg}`,
  problem: {
    badLabel: "\u95DC\u4FC2\u61C9\u5BEB\u6210\u300CA - (\u95DC\u4FC2) -> B\u300D\u3002\u5716\u4E2D\u628A\u6574\u884C\u7576\u4F5C\u4E00\u500B\u6982\u5FF5",
    noTarget: "\u7BAD\u982D\u7684\u7D42\u9EDE\u6C92\u6709\u6982\u5FF5",
    noSource: "\u7BAD\u982D\u7684\u8D77\u9EDE\u6C92\u6709\u6982\u5FF5\uFF08\u5BEB\u5728\u884C\u9996\uFF0C\u6216\u653E\u5230\u67D0\u500B\u6982\u5FF5\u5E95\u4E0B\uFF09",
    extraQuadrant: "\u8C61\u9650\u6700\u591A 4 \u500B\u3002\u7B2C 5 \u500B\u4EE5\u5F8C\u4E0D\u6703\u986F\u793A\u5728\u5716\u4E2D",
    extraSet: "\u6587\u6C0F\u5716\u7684\u96C6\u5408\u6700\u591A 3 \u500B\u3002\u7B2C 4 \u500B\u4EE5\u5F8C\u4E0D\u6703\u986F\u793A\u5728\u5716\u4E2D",
    badOverlap: "\u4EA4\u96C6\u61C9\u5BEB\u6210\u300CA && B\u300D\uFF0C\u5BEB\u51FA\u672C\u5716\u4E2D\u7684 2 \u500B\u6216 3 \u500B\u96C6\u5408\u3002\u5B83\u6C92\u6709\u986F\u793A\u5728\u5716\u4E2D",
    dupSet: "\u53E6\u6709\u540C\u540D\u7684\u96C6\u5408\uFF0C\u7121\u6CD5\u5224\u65B7\u4EA4\u96C6\u6307\u7684\u662F\u54EA\u4E00\u500B\u3002\u8ACB\u66FF\u5176\u4E2D\u4E00\u500B\u6539\u540D",
    extraCorner: "\u56DB\u89D2\u7684\u540D\u7A31\u6700\u591A 4 \u500B\u3002\u8981\u4F5C\u70BA\u9EDE\uFF0C\u8ACB\u5728\u7D50\u5C3E\u52A0\u4E0A [x, y]",
    outOfRange: "\u8D85\u51FA\u5EA7\u6A19\u8EF8\u7684\u7BC4\u570D\u3002\u5716\u4E2D\u628A\u5B83\u653E\u5728\u908A\u7DE3",
    kpiMismatch: "\u9019\u88E1\u5BEB\u7684\u6578\u5B57\u8207\u7531\u5B50\u9805\u76EE\u7B97\u51FA\u7684\u6578\u5B57\u4E0D\u4E00\u81F4",
    unusedLayout: "\u6B04\u6578\u7531\u65B9\u6846\u7684\u4F4D\u7F6E\u6C7A\u5B9A\uFF0C\u9019\u4E00\u884C\u5DF2\u4E0D\u518D\u4F7F\u7528\uFF0C\u53EF\u4EE5\u522A\u9664",
    overlapBlock: "\u9019\u500B\u65B9\u6846\u8207\u524D\u9762\u7684\u65B9\u6846\u4F4D\u7F6E\u91CD\u758A\u3002\u8ACB\u6AA2\u67E5 [\u5217, \u6B04]"
  },
  issueTreeDesc: "\u628A\u554F\u984C\u62C6\u89E3\u6210\u53EF\u80FD\u7684\u7B54\u6848\uFF08\u908F\u8F2F\u6A39\uFF09",
  issueTreeRoot: "\u554F\u984C",
  issueTreeChildren: ["\u8B70\u984C1", "\u8B70\u984C2"],
  fishboneDesc: "\u628A\u7D50\u679C\u7684\u539F\u56E0\u4F9D\u985E\u5225\u6392\u5728\u5404\u689D\u9B5A\u9AA8\u4E0A\uFF08\u9B5A\u9AA8\u5716\u3001\u77F3\u5DDD\u5716\uFF09",
  fishboneRoot: "\u7D50\u679C",
  fishboneChildren: ["\u4EBA", "- \u539F\u56E0", "\u65B9\u6CD5", "\u5DE5\u5177", "\u74B0\u5883"],
  funnelDesc: "\u7531\u4E0A\u800C\u4E0B\u9010\u5C64\u7BE9\u9078\u3002\u5728\u6BCF\u4E00\u5C64\u5BEB\u4E0A [\u6578\u5B57]\uFF0C\u6703\u986F\u793A\u901A\u904E\u7387",
  funnelRoot: "\u6587\u737B\u7BE9\u9078",
  funnelChildren: ["\u641C\u5C0B\u5230 [1000]", "- \u8CC7\u6599\u5EAB: Scopus", "\u6458\u8981\u7BE9\u9078\u5F8C [120]", "\u5168\u6587\u7BE9\u9078\u5F8C [25]"],
  circlesDesc: "\u7531\u5167\u800C\u5916\u5C64\u5C64\u758A\u52A0\u7684\u5713\u74B0\uFF08\u80FD\u6539\u8B8A\u7684\u3001\u80FD\u5F71\u97FF\u7684\u3001\u7121\u6CD5\u6539\u8B8A\u7684 \u7B49\uFF09",
  circlesRoot: "\u6211\u80FD\u505A\u7684",
  circlesChildren: ["\u80FD\u6539\u8B8A", "- \u81EA\u5DF1\u7684\u884C\u52D5", "\u80FD\u5F71\u97FF", "- \u5718\u968A\u7684\u6C7A\u7B56\u65B9\u5F0F", "\u7121\u6CD5\u6539\u8B8A", "- \u5929\u6C23"],
  cycleDesc: "\u628A\u6B65\u9A5F\u6392\u5728\u5713\u4E0A\uFF0C\u6700\u5F8C\u56DE\u5230\u7B2C\u4E00\u6B65\uFF08\u5982 PDCA\uFF09",
  cycleRoot: "PDCA",
  cycleChildren: ["\u8A08\u756B", "\u57F7\u884C", "\u6AA2\u6838", "\u6539\u5584"],
  oodaName: "OODA \u5FAA\u74B0",
  oodaDesc: "\u89C0\u5BDF\u3001\u5224\u65B7\u3001\u6C7A\u7B56\u3001\u884C\u52D5\uFF0C\u5728\u8B8A\u5316\u5FEB\u7684\u60C5\u6CC1\u4E0B\u4E0D\u65B7\u5FAA\u74B0",
  oodaRoot: "OODA",
  oodaChildren: ["\u89C0\u5BDF", "\u5224\u65B7", "\u6C7A\u7B56", "\u884C\u52D5"],
  stagesDesc: "\u7528\u7BAD\u982D\u5F62\u7531\u5DE6\u5230\u53F3\u6392\u5217\u5404\u968E\u6BB5\u3002\u5B50\u9805\u76EE\u662F\u968E\u6BB5\uFF0C\u518D\u4E0B\u4E00\u5C64\u662F\u8A72\u968E\u6BB5\u7684\u5167\u5BB9",
  stagesRoot: "\u5C08\u6848\u968E\u6BB5",
  stagesChildren: ["\u898F\u5283", "- \u78BA\u5B9A\u76EE\u6A19\u548C\u7BC4\u570D", "\u8A2D\u8A08", "\u958B\u767C", "\u6E2C\u8A66", "\u767C\u5E03"],
  goldenCircleName: "\u9EC3\u91D1\u5708",
  goldenCircleDesc: "\u4EE5\u300C\u70BA\u4EC0\u9EBC\u300D\uFF08Why\uFF09\u70BA\u4E2D\u5FC3\uFF0C\u5916\u9762\u4F9D\u5E8F\u662F\u300C\u600E\u9EBC\u505A\u300D\uFF08How\uFF09\u548C\u300C\u505A\u4EC0\u9EBC\u300D\uFF08What\uFF09",
  goldenCircleRoot: "\u9EC3\u91D1\u5708",
  goldenCircleChildren: ["\u70BA\u4EC0\u9EBC\uFF08Why\uFF09", "\u600E\u9EBC\u505A\uFF08How\uFF09", "\u505A\u4EC0\u9EBC\uFF08What\uFF09"],
  marketingFunnelName: "\u884C\u92B7\u6F0F\u6597",
  marketingFunnelDesc: "\u5F9E\u8A8D\u77E5\u5230\u8CFC\u8CB7\u548C\u5FE0\u8AA0\uFF0C\u770B\u6F5B\u5728\u9867\u5BA2\u5728\u54EA\u4E00\u6B65\u6D41\u5931",
  marketingFunnelRoot: "\u884C\u92B7\u6F0F\u6597",
  marketingFunnelChildren: ["\u8A8D\u77E5 [10,000]", "\u8208\u8DA3 [3,000]", "\u8003\u616E [800]", "\u8CFC\u8CB7 [200]", "\u5FE0\u8AA0 [120]"],
  pyramidDesc: "\u8D8A\u5F80\u4E0A\u8D8A\u7A84\u7684\u5C64\u5C64\u5806\u758A\u3002\u5B50\u9805\u76EE\u662F\u7531\u4E0A\u5F80\u4E0B\u7684\u5404\u5C64\uFF0C\u518D\u4E0B\u4E00\u5C64\u662F\u8A72\u5C64\u7684\u8A3B\u8A18",
  pyramidRoot: "\u99AC\u65AF\u6D1B\u9700\u6C42\u5C64\u6B21",
  pyramidChildren: ["\u81EA\u6211\u5BE6\u73FE", "\u5C0A\u91CD", "\u793E\u4EA4\u9700\u6C42", "\u5B89\u5168", "\u751F\u7406\u9700\u6C42"],
  kpiTreeDesc: "\u62C6\u89E3\u6307\u6A19\uFF0C\u7531\u5B50\u9805\u76EE\u7684\u6578\u5B57\u7B97\u51FA\u4E0A\u5C64\u7684\u6578\u5B57\u3002\u7D50\u5C3E\u5BEB [\u6578\u5B57] \u6216 [2%]\uFF0C\u4E0A\u5C64\u5BEB [\xD7] [+] [\u2212] [\xF7]",
  kpiTreeRoot: "\u71DF\u6536 [\xD7]",
  kpiTreeChildren: ["\u9867\u5BA2\u6578 [+]", "- \u65B0\u9867\u5BA2 [\xD7]", "	- \u9020\u8A2A\u6578 [6,000]", "	- \u8F49\u63DB\u7387 [2%]", "- \u56DE\u8CFC\u9867\u5BA2 [380]", "\u5BA2\u55AE\u50F9 [3,000]"],
  canvasName: "\u7A7A\u767D\u756B\u5E03",
  canvasDesc: "\u6392\u5217\u65B9\u6846\u3002\u5728\u65B9\u6846\u540D\u7A31\u7D50\u5C3E\u5BEB\u4E0A [\u5217, \u6B04] \u4F86\u6C7A\u5B9A\u4F4D\u7F6E\uFF08\u4F8B\u5982 [1-2, 2-3] \u8868\u793A\u7B2C 1\u20132 \u5217\u3001\u7B2C 2\u20133 \u6B04\uFF09\u3002\u9EDE\u9078\u7A7A\u683C\u4E2D\u7684 + \u65B0\u589E\u65B9\u6846",
  canvasRoot: "\u4E3B\u984C",
  canvasChildren: ["A [1, 1]", "B [1, 2]", "C [1, 3]"],
  bmcName: "\u5546\u696D\u6A21\u5F0F\u5716",
  bmcDesc: "\u7528 9 \u500B\u65B9\u6846\u628A\u4E00\u9805\u4E8B\u696D\u7684\u904B\u4F5C\u65B9\u5F0F\u6574\u7406\u5728\u4E00\u9801\u4E0A\u3002\u65B9\u6846\u7684\u5B50\u9805\u76EE\u6703\u50CF\u4FBF\u5229\u8CBC\u4E00\u6A23\u6392\u5217",
  bmcRoot: "\u5546\u696D\u6A21\u5F0F",
  bmcChildren: ["\u95DC\u9375\u5408\u4F5C\u5925\u4F34 [1-2, 1-2]", "- \u96F6\u4EF6\u4F9B\u61C9\u5546", "\u95DC\u9375\u6D3B\u52D5 [1, 3-4]", "- \u958B\u767C", "\u95DC\u9375\u8CC7\u6E90 [2, 3-4]", "- \u5DE5\u7A0B\u5E2B", "\u50F9\u503C\u4E3B\u5F35 [1-2, 5-6]", "- \u6E1B\u5C11\u624B\u52D5\u4F5C\u696D", "\u9867\u5BA2\u95DC\u4FC2 [1, 7-8]", "- \u81EA\u52A9\u670D\u52D9", "\u901A\u8DEF [2, 7-8]", "- \u7DB2\u7AD9", "\u76EE\u6A19\u5BA2\u5C64 [1-2, 9-10]", "- \u4E2D\u5C0F\u4F01\u696D", "\u6210\u672C\u7D50\u69CB [3, 1-5]", "- \u4EBA\u4E8B\u8CBB\u7528", "\u6536\u76CA\u6D41 [3, 6-10]", "- \u6708\u8CBB"],
  leanName: "\u7CBE\u5BE6\u756B\u5E03",
  leanDesc: "\u5F9E\u554F\u984C\u8207\u89E3\u6C7A\u65B9\u6848\u51FA\u767C\uFF0C\u70BA\u65B0\u4E8B\u696D\u6E96\u5099\u7684 9 \u500B\u65B9\u6846",
  leanRoot: "\u65B0\u4E8B\u696D",
  leanChildren: ["\u554F\u984C [1-2, 1-2]", "\u89E3\u6C7A\u65B9\u6848 [1, 3-4]", "\u95DC\u9375\u6307\u6A19 [2, 3-4]", "\u7368\u7279\u50F9\u503C\u4E3B\u5F35 [1-2, 5-6]", "\u7AF6\u722D\u512A\u52E2 [1, 7-8]", "\u901A\u8DEF [2, 7-8]", "\u76EE\u6A19\u5BA2\u5C64 [1-2, 9-10]", "\u6210\u672C\u7D50\u69CB [3, 1-5]", "\u6536\u76CA\u6D41 [3, 6-10]"],
  balanceSheetName: "\u8CC7\u7522\u8CA0\u50B5\u8868",
  balanceSheetDesc: "\u5DE6\u908A\u662F\u8CC7\u7522\uFF0C\u53F3\u908A\u662F\u8CA0\u50B5\u8207\u6B0A\u76CA\u3002\u5728\u9805\u76EE\u4E2D\u5BEB\u4E0A [\u91D1\u984D]\uFF0C\u5C31\u6703\u986F\u793A\u6BCF\u500B\u65B9\u6846\u7684\u5408\u8A08",
  balanceSheetRoot: "\u8CC7\u7522\u8CA0\u50B5\u8868",
  balanceSheetChildren: ["\u8CC7\u7522 [1-2, 1]", "- \u73FE\u91D1 [300]", "- \u61C9\u6536\u5E33\u6B3E [200]", "- \u8A2D\u5099 [500]", "\u8CA0\u50B5 [1, 2]", "- \u501F\u6B3E [400]", "- \u61C9\u4ED8\u5E33\u6B3E [100]", "\u6B0A\u76CA [2, 2]", "- \u80A1\u672C [300]", "- \u4FDD\u7559\u76C8\u9918 [200]"],
  kptName: "KPT",
  kptDesc: "\u56DE\u9867\u6642\uFF0C\u628A\u8981\u7E7C\u7E8C\u7684\u3001\u9047\u5230\u7684\u554F\u984C\u548C\u4E0B\u6B21\u8981\u5617\u8A66\u7684\u5206\u958B",
  kptRoot: "\u56DE\u9867",
  kptChildren: ["Keep [1, 1]", "- \u65E9\u4E0A\u7684\u7C21\u77ED\u7AD9\u6703", "Problem [2, 1]", "- \u7A0B\u5F0F\u78BC\u5BE9\u67E5\u592A\u6162", "Try [1-2, 2]", "- \u6307\u5B9A\u5BE9\u67E5\u8CA0\u8CAC\u4EBA"],
  aarrrName: "AARRR \u6F0F\u6597",
  aarrrDesc: "\u7528\u7372\u53D6\u3001\u555F\u7528\u3001\u7559\u5B58\u3001\u63A8\u85A6\u3001\u71DF\u6536\u4E94\u500B\u968E\u6BB5\u8FFD\u8E64\u4F7F\u7528\u8005",
  aarrrRoot: "AARRR",
  aarrrChildren: ["\u7372\u53D6 [1000]", "\u555F\u7528 [400]", "\u7559\u5B58 [200]", "\u63A8\u85A6 [50]", "\u71DF\u6536 [30]"],
  ansoffName: "\u5B89\u7D22\u592B\u77E9\u9663",
  ansoffDesc: "\u4F9D\u7522\u54C1\u548C\u5E02\u5834\u662F\u65E2\u6709\u7684\u9084\u662F\u65B0\u7684\uFF0C\u5C07\u6210\u9577\u7B56\u7565\u5206\u985E",
  ansoffRoot: "\u6210\u9577\u7B56\u7565",
  ansoffChildren: ["x: \u65E2\u6709\u7522\u54C1 \u2192 \u65B0\u7522\u54C1", "y: \u65E2\u6709\u5E02\u5834 \u2192 \u65B0\u5E02\u5834", "\u5E02\u5834\u6EF2\u900F", "\u7522\u54C1\u958B\u767C", "\u5E02\u5834\u958B\u767C", "\u591A\u89D2\u5316"],
  fiveWhysDesc: "\u9023\u554F\u4E94\u6B21\u300C\u70BA\u4EC0\u9EBC\uFF1F\u300D\uFF0C\u8FFD\u67E5\u6839\u672C\u539F\u56E0",
  fiveWhysRoot: "\u554F\u984C",
  argumentDesc: "\u5728\u4E3B\u5F35\u5E95\u4E0B\u5217\u51FA (+) \u7406\u7531\u548C (-) \u53CD\u99C1\u3002\u672A\u56DE\u61C9\u7684\u53CD\u99C1\u6703\u88AB\u6A19\u51FA",
  argumentRoot: "\u4E3B\u5F35",
  argumentChildren: ["(+) \u7406\u7531", "(-) \u53CD\u99C1", "- (-) \u5C0D\u53CD\u99C1\u7684\u56DE\u61C9"],
  fiveWhysChildren: ["\u70BA\u4EC0\u9EBC\uFF1F", "- \u70BA\u4EC0\u9EBC\uFF1F", "	- \u70BA\u4EC0\u9EBC\uFF1F", "		- \u70BA\u4EC0\u9EBC\uFF1F", "			- \u70BA\u4EC0\u9EBC\uFF1F"],
  conceptMapDesc: "\u6BCF\u884C\u4E00\u689D\u9023\u7DDA\uFF1A\u300C\u6982\u5FF5 - (\u95DC\u4FC2) -> \u6982\u5FF5\u300D",
  conceptMapChildren: ["\u6982\u5FF5A - (\u95DC\u4FC2) -> \u6982\u5FF5B", "\u6982\u5FF5C - (\u95DC\u4FC2) -> \u6982\u5FF5B"],
  causalLoopDesc: "\u7528 +\uFF08\u540C\u5411\u8B8A\u5316\uFF09\u6216 -\uFF08\u53CD\u5411\u8B8A\u5316\uFF09\u9023\u63A5\u539F\u56E0\u548C\u7D50\u679C",
  causalLoopChildren: ["\u4EBA\u53E3 - (+) -> \u51FA\u751F\u6578", "\u51FA\u751F\u6578 - (+) -> \u4EBA\u53E3", "\u4EBA\u53E3 - (+) -> \u6B7B\u4EA1\u6578", "\u6B7B\u4EA1\u6578 - (-) -> \u4EBA\u53E3"],
  settingHidden: "\u4E0D\u5728\u5716\u4E2D\u986F\u793A\u7684\u9805\u76EE",
  settingHiddenDesc: "\u4EE5\u9019\u4E9B\u6587\u5B57\u958B\u982D\u7684\u9805\u76EE\u53CA\u5176\u4E0B\u5C64\u7684\u884C\u4E0D\u6703\u756B\u5728\u5716\u4E2D\uFF08\u5B83\u5011\u4ECD\u4FDD\u7559\u5728\u6E05\u55AE\u88E1\uFF0C\u4E26\u96A8\u9805\u76EE\u4E00\u8D77\u79FB\u52D5\uFF09\u3002\u6BCF\u884C\u4E00\u500B\u3002\u4F8B\u5982\uFF1A\u7559\u8A00\u6A19\u8A18\u300C\u{1F4AC}\u300D",
  settingTag: "\u6A19\u7C64\u524D\u7DB4",
  settingTagInvalid: "\u53EA\u80FD\u4F7F\u7528\u82F1\u6587\u5B57\u6BCD\u3001\u6578\u5B57\u3001-\u3001_ \u548C /",
  settingAssist: "\u8F38\u5165\u8F14\u52A9",
  settingTagSuggest: "\u81EA\u52D5\u5B8C\u6210\u6A19\u7C64",
  settingTagSuggestDesc: "\u5728\u6E05\u55AE\u884C\u4E2D\u8F38\u5165 #diagram/ \u6642\uFF0C\u5217\u51FA\u53EF\u63D2\u5165\u7684\u6846\u67B6\u3002\u95DC\u9589\u5F8C\u6703\u986F\u793A Obsidian \u5167\u5EFA\u7684\u6A19\u7C64\u81EA\u52D5\u5B8C\u6210\u3002",
  settingAddButton: "\u5728\u7A7A\u767D\u884C\u986F\u793A + \u6309\u9215",
  settingAddButtonDesc: "\u5728\u7A7A\u767D\u7684\u6E05\u55AE\u884C\u53F3\u5074\u986F\u793A\u7528\u4F86\u63D2\u5165\u6846\u67B6\u7684 + \u6309\u9215\u3002\u95DC\u9589\u5F8C\u4ECD\u53EF\u7528 / \u6307\u4EE4\u63D2\u5165\u3002",
  settingRootButton: "\u5728\u6709\u6A19\u7C64\u7684\u884C\u986F\u793A\u5716\u793A",
  settingRootButtonDesc: "\u5728\u6709\u6846\u67B6\u6A19\u7C64\u7684\u884C\u7684\u53F3\u7AEF\u986F\u793A\u5716\u793A\uFF0C\u9EDE\u9078\u5373\u53EF\u8B8A\u6210\u5716\u3002\u95DC\u9589\u5F8C\u4ECD\u53EF\u7528\u6307\u4EE4\u300CToggle diagram / bullets\u300D\u8B8A\u6210\u5716\u3002",
  settingParts: "\u9078\u55AE\u4E2D\u986F\u793A\u7684\u6846\u67B6",
  settingPartsDesc: "+ \u9078\u55AE\u3001/ \u6307\u4EE4\u548C #diagram/ \u81EA\u52D5\u5B8C\u6210\u4E2D\u986F\u793A\u7684\u6846\u67B6\u53CA\u5176\u9806\u5E8F\u3002\u95DC\u9589\u67D0\u9805\u4E0D\u6703\u5F71\u97FF\u5DF2\u7D93\u5BEB\u597D\u7684\u5716\u3002",
  settingPartsReset: "\u6062\u5FA9\u9810\u8A2D\u9806\u5E8F",
  settingTagDesc: "\u6A19\u8A18\u6846\u67B6\u7684\u6A19\u7C64\u3002\u8A2D\u70BA\u300Cdiagram\u300D\u6642\u5BEB\u6210 #diagram/issue-tree\u3002\u53EA\u80FD\u4F7F\u7528\u82F1\u6587\u5B57\u6BCD\u3001\u6578\u5B57\u3001-\u3001_ \u548C /\u3002",
  settingLang: "\u8A9E\u8A00",
  settingLangDesc: "\u5716\u3001\u6309\u9215\u548C\u901A\u77E5\u7684\u8A9E\u8A00\u3002\u300C\u81EA\u52D5\u300D\u6703\u8DDF\u96A8 Obsidian \u7684\u986F\u793A\u8A9E\u8A00\u3002\u5DF2\u958B\u555F\u7684\u5716\u6703\u5728\u91CD\u65B0\u7E6A\u88FD\u6642\u5207\u63DB\u3002\u6307\u4EE4\u540D\u7A31\u4FDD\u6301\u82F1\u6587\uFF0C\u65B9\u4FBF\u7528 / \u547C\u53EB\u3002",
  langAuto: "\u81EA\u52D5",
  langJa: "\u65E5\u672C\u8A9E",
  langEn: "English",
  langZhCN: "\u7B80\u4F53\u4E2D\u6587",
  langZhTW: "\u7E41\u9AD4\u4E2D\u6587",
  langKo: "\uD55C\uAD6D\uC5B4"
};

// src/lang/ko.ts
var ko = {
  hintTree: "Tab \uD558\uC704 \uD56D\uBAA9 \xB7 Enter \uAC19\uC740 \uC218\uC900 \xB7 F2 \uD3B8\uC9D1 \xB7 Del \uC0AD\uC81C \xB7 \uB4DC\uB798\uADF8\uB85C \uC774\uB3D9",
  hintGraph: "Tab \uC5F0\uACB0\uC120 \uCD94\uAC00 \xB7 Enter \uC904 \uCD94\uAC00 \xB7 F2 \uD3B8\uC9D1 \xB7 Del \uC0AD\uC81C \xB7 \uB4DC\uB798\uADF8\uB85C \uC5F0\uACB0",
  hintMatrix: "Tab/Enter \uD56D\uBAA9 \uCD94\uAC00 \xB7 F2 \uD3B8\uC9D1 \xB7 Del \uC0AD\uC81C \xB7 \uB4DC\uB798\uADF8\uB85C \uB2E4\uB978 \uC0AC\uBD84\uBA74\uC5D0 \uC774\uB3D9 \xB7 Shift+\uB4DC\uB798\uADF8 \uC5EC\uB7EC \uAC1C \uC120\uD0DD",
  hintVenn: "Tab/Enter \uD56D\uBAA9 \uCD94\uAC00 \xB7 F2 \uD3B8\uC9D1 \xB7 Del \uC0AD\uC81C \xB7 \uB4DC\uB798\uADF8\uB85C \uB2E4\uB978 \uC601\uC5ED\uC5D0 \uC774\uB3D9 \xB7 Shift+\uB4DC\uB798\uADF8 \uC5EC\uB7EC \uAC1C \uC120\uD0DD",
  hintPositioning: "Tab/Enter \uC810 \uCD94\uAC00 \xB7 F2 \uD3B8\uC9D1 \xB7 Del \uC0AD\uC81C \xB7 \uB4DC\uB798\uADF8\uB85C \uC810 \uC774\uB3D9 \xB7 Shift+\uB4DC\uB798\uADF8 \uC5EC\uB7EC \uAC1C \uC120\uD0DD",
  actChild: "\uFF0B\uD558\uC704",
  actSibling: "\uFF0B\uAC19\uC740 \uC218\uC900",
  actLink: "\uFF0B\uC5F0\uACB0\uC120",
  actItem: "\uFF0B\uD56D\uBAA9",
  actSet: "\uFF0B\uC9D1\uD569",
  actRename: "\uD3B8\uC9D1",
  actMove: "\uC774\uB3D9",
  actConnect: "\uC5F0\uACB0",
  actDelete: "\uC0AD\uC81C",
  actCancel: "\uCDE8\uC18C",
  actSelect: "\uC120\uD0DD",
  selectedCount: (n) => `${n}\uAC1C \uC120\uD0DD\uB428`,
  confirmDeleteSelected: (n) => `\uC120\uD0DD\uD55C ${n}\uAC1C\uB97C \uD558\uC704 \uD56D\uBAA9\uACFC \uD568\uAED8 \uC0AD\uC81C\uD560\uAE4C\uC694?`,
  pickMove: "\uC0C8 \uC0C1\uC704 \uD56D\uBAA9\uC744 \uD0ED\uD558\uC138\uC694",
  pickConnect: "\uC5F0\uACB0\uD560 \uAC1C\uB150\uC744 \uD0ED\uD558\uC138\uC694",
  pickQuadrant: "\uC62E\uAE38 \uC0AC\uBD84\uBA74\uC744 \uD0ED\uD558\uC138\uC694",
  pickRegion: "\uC62E\uAE38 \uC601\uC5ED\uC744 \uD0ED\uD558\uC138\uC694",
  pickSpot: "\uB193\uC744 \uC704\uCE58\uB97C \uD0ED\uD558\uC138\uC694",
  zoomMenu: "\uBC30\uC728",
  zoomFit: "\uB108\uBE44\uC5D0 \uB9DE\uCD94\uAE30",
  otherNotes: "\uB2E4\uB978 \uB178\uD2B8",
  otherNotesDesc: "[[\uB9C1\uD06C]]\uB85C \uC4F4 \uAC1C\uB150\uC5D0 \uB300\uD574, \uB2E4\uB978 \uB178\uD2B8\uC758 \uAC1C\uB150\uB3C4\uC5D0 \uC788\uB294 \uC5F0\uACB0\uC120\uB3C4 \uD45C\uC2DC\uD569\uB2C8\uB2E4",
  addBlock: "\uC5EC\uAE30\uC5D0 \uC0C1\uC790 \uCD94\uAC00",
  addColumn: "\uC0C8 \uC5F4\uC5D0 \uC0C1\uC790 \uCD94\uAC00",
  growBlock: "\uC774\uCABD\uC73C\uB85C \uD55C \uCE78 \uB113\uD788\uAE30",
  shrinkBlock: "\uC774\uCABD\uC5D0\uC11C \uD55C \uCE78 \uC904\uC774\uAE30",
  copyLabel: "\uBCF5\uC0AC",
  copyMenuDesc: "\uB3C4\uD45C\uB97C AI\uC5D0 \uB118\uAE38 \uC218 \uC788\uB294 \uD615\uD0DC\uB85C \uBCF5\uC0AC\uD569\uB2C8\uB2E4",
  copyForAI: "AI\uC6A9\uC73C\uB85C \uBCF5\uC0AC (\uC77D\uB294 \uBC95 \uD3EC\uD568)",
  copyJSON: "JSON\uC73C\uB85C \uBCF5\uC0AC",
  copied: "\uBCF5\uC0AC\uD588\uC2B5\uB2C8\uB2E4",
  saveSnippet: "\uC2A4\uB2C8\uD3AB\uC73C\uB85C \uC800\uC7A5\u2026",
  saveSnippetTitle: "\uC2A4\uB2C8\uD3AB\uC73C\uB85C \uC800\uC7A5",
  saveSnippetDesc: (folder) => `\uC774 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC758 \uBAA9\uB85D\uC744 "${folder}" \uD3F4\uB354\uC5D0 \uB178\uD2B8\uB85C \uC800\uC7A5\uD569\uB2C8\uB2E4. \uC800\uC7A5\uD55C \uC2A4\uB2C8\uD3AB\uC740 + \uBA54\uB274\uC758 \uB9E8 \uC704\uC5D0 \uD45C\uC2DC\uB429\uB2C8\uB2E4.`,
  snippetName: "\uC774\uB984",
  save: "\uC800\uC7A5",
  overwrite: "\uB36E\uC5B4\uC4F0\uAE30",
  snippetExists: (name) => `"${name}" \uC2A4\uB2C8\uD3AB\uC774 \uC774\uBBF8 \uC788\uC2B5\uB2C8\uB2E4. \uB36E\uC5B4\uC4F8\uAE4C\uC694?`,
  snippetSaved: (name) => `"${name}" \uC2A4\uB2C8\uD3AB\uC744 \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4`,
  settingSnippetFolder: "\uC2A4\uB2C8\uD3AB \uD3F4\uB354",
  settingSnippetFolderDesc: "\uC774 \uD3F4\uB354\uC758 \uB178\uD2B8\uB97C + \uBA54\uB274\uC640 'Insert framework\u2026'\uC758 \uB9E8 \uC704\uC5D0 \uC2A4\uB2C8\uD3AB\uC73C\uB85C \uD45C\uC2DC\uD569\uB2C8\uB2E4. \uB2E4\uC774\uC5B4\uADF8\uB7A8 \uBCF5\uC0AC \uBA54\uB274\uC758 '\uC2A4\uB2C8\uD3AB\uC73C\uB85C \uC800\uC7A5'\uC73C\uB85C \uC5EC\uAE30\uC5D0 \uB178\uD2B8\uB97C \uB9CC\uB4ED\uB2C8\uB2E4.",
  kpiNeeded: (v) => `\uD544\uC694 ${v}`,
  fromNote: (path) => `\uCD9C\uCC98: ${path.replace(/\.md$/, "")}. \uD074\uB9AD\uD558\uBA74 \uC774 \uB178\uD2B8\uB97C \uC5FD\uB2C8\uB2E4`,
  backToBullets: "\uBAA9\uB85D\uC73C\uB85C \uB3CC\uC544\uAC00\uAE30",
  bulletsShort: "\uBAA9\uB85D",
  showBullets: "\uBAA9\uB85D\uC73C\uB85C \uBCF4\uAE30",
  showDiagram: "\uB2E4\uC774\uC5B4\uADF8\uB7A8\uC73C\uB85C \uBCF4\uAE30",
  confirmDeleteMany: (name, n) => `"${name}" \uD56D\uBAA9\uC774 ${n}\uACF3\uC5D0 \uC788\uC2B5\uB2C8\uB2E4. \uBAA8\uB450 \uC0AD\uC81C\uD560\uAE4C\uC694? (\uD558\uC704 \uD56D\uBAA9\uACFC \uB313\uAE00\uB3C4 \uD568\uAED8 \uC0AD\uC81C\uB429\uB2C8\uB2E4)`,
  confirmDeleteOne: (name) => `"${name}" \uD56D\uBAA9\uC744 \uD558\uC704 \uD56D\uBAA9, \uB313\uAE00\uACFC \uD568\uAED8 \uC0AD\uC81C\uD560\uAE4C\uC694?`,
  confirmDeleteLines: (name, n) => `"${name}" \uD56D\uBAA9\uC774 \uC4F0\uC778 \uC904\uACFC \uAC70\uAE30\uC5D0 \uC774\uC5B4\uC9C4 \uC5F0\uACB0\uC120 \uC904(${n}\uC904)\uC744 \uC0AD\uC81C\uD560\uAE4C\uC694? \uD558\uC704 \uC904\uC740 \uB0A8\uC2B5\uB2C8\uB2E4.`,
  delete: "\uC0AD\uC81C",
  cancel: "\uCDE8\uC18C",
  stale: "\uB178\uD2B8\uAC00 \uBC14\uB00C\uC5B4 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC744 \uB2E4\uC2DC \uADF8\uB838\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.",
  staleError: "\uB2E4\uC774\uC5B4\uADF8\uB7A8\uC744 \uADF8\uB9B0 \uB4A4\uC5D0 \uB178\uD2B8\uAC00 \uBC14\uB00C\uC5C8\uC2B5\uB2C8\uB2E4",
  moveIntoSelf: "\uD56D\uBAA9\uC744 \uC790\uAE30 \uC790\uC2E0 \uC548\uC73C\uB85C \uC62E\uAE38 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4",
  noToolAtCursor: (base) => `\uCEE4\uC11C\uAC00 \uC788\uB294 \uD56D\uBAA9\uC5D0 \uD504\uB808\uC784\uC6CC\uD06C \uD0DC\uADF8(#${base}/issue-tree \uB4F1)\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4`,
  makeDiagram: (key) => `\uB2E4\uC774\uC5B4\uADF8\uB7A8\uC73C\uB85C \uBCF4\uAE30 (${key})`,
  insertPart: "\uD504\uB808\uC784\uC6CC\uD06C \uC0BD\uC785",
  viewTitle: "\uB2E4\uC774\uC5B4\uADF8\uB7A8",
  viewNoNote: "\uB178\uD2B8\uB97C \uC5F4\uBA74 \uC5EC\uAE30\uC5D0 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC774 \uD45C\uC2DC\uB429\uB2C8\uB2E4.",
  viewNoTool: (base) => `\uC774 \uB178\uD2B8\uC5D0\uB294 \uD504\uB808\uC784\uC6CC\uD06C \uD0DC\uADF8(#${base}/issue-tree \uB4F1)\uAC00 \uBD99\uC740 \uD56D\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. "Insert framework\u2026" \uBA85\uB839\uC73C\uB85C \uC2DC\uC791\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.`,
  untitled: "(\uC81C\uBAA9 \uC5C6\uC74C)",
  matrixName: "2\xD72 \uB9E4\uD2B8\uB9AD\uC2A4",
  blankMatrixName: "\uBE48 2\xD72 \uB9E4\uD2B8\uB9AD\uC2A4",
  matrixDesc: '\uC774\uB984 \uC5C6\uB294 \uC0AC\uBD84\uBA74 4\uAC1C\uB85C \uC2DC\uC791\uD569\uB2C8\uB2E4. \uCD95 \uC774\uB984\uC740 "x: \u2026", "y: \u2026" \uD558\uC704 \uD56D\uBAA9\uC73C\uB85C \uCD94\uAC00\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4',
  matrixRoot: "\uC8FC\uC81C",
  matrixChildren: ["", "", "", ""],
  quadrantPlaceholders: ["\uC67C\uCABD \uC704", "\uC624\uB978\uCABD \uC704", "\uC67C\uCABD \uC544\uB798", "\uC624\uB978\uCABD \uC544\uB798"],
  eisenhowerName: "\uC544\uC774\uC820\uD558\uC6CC \uB9E4\uD2B8\uB9AD\uC2A4",
  eisenhowerDesc: "\uAE34\uAE09\uB3C4\uC640 \uC911\uC694\uB3C4\uB85C \uD560 \uC77C\uC744 \uBD84\uB958\uD569\uB2C8\uB2E4",
  eisenhowerRoot: "\uD560 \uC77C",
  eisenhowerChildren: ["x: \uAE34\uAE09 \u2192 \uAE34\uAE09\uD558\uC9C0 \uC54A\uC74C", "y: \uC911\uC694 \u2192 \uC911\uC694\uD558\uC9C0 \uC54A\uC74C", "\uBC14\uB85C \uD558\uAE30", "\uC77C\uC815 \uC7A1\uAE30", "\uB9E1\uAE30\uAE30", "\uD558\uC9C0 \uC54A\uAE30"],
  impactEffortName: "\uD6A8\uACFC\u2013\uB178\uB825 \uB9E4\uD2B8\uB9AD\uC2A4",
  impactEffortDesc: "\uD6A8\uACFC\uC640 \uB178\uB825\uC73C\uB85C \uBB34\uC5C7\uBD80\uD130 \uD560\uC9C0 \uC815\uD569\uB2C8\uB2E4",
  impactEffortRoot: "\uC544\uC774\uB514\uC5B4",
  impactEffortChildren: ["x: \uB178\uB825 \uC801\uC74C \u2192 \uB178\uB825 \uB9CE\uC74C", "y: \uD6A8\uACFC \uD07C \u2192 \uD6A8\uACFC \uC791\uC74C", "\uBC14\uB85C \uD558\uAE30", "\uD070 \uD504\uB85C\uC81D\uD2B8", "\uD2C8\uB0A0 \uB54C \uD558\uAE30", "\uD558\uC9C0 \uC54A\uAE30"],
  swotName: "SWOT \uBD84\uC11D",
  swotDesc: "\uB0B4\uBD80\xB7\uC678\uBD80\uC640 \uC720\uB9AC\xB7\uBD88\uB9AC\uB85C \uD604\uC7AC \uC0C1\uD669\uC744 \uBD84\uC11D\uD569\uB2C8\uB2E4",
  swotRoot: "\uB300\uC0C1",
  swotChildren: ["x: \uC720\uB9AC \u2192 \uBD88\uB9AC", "y: \uB0B4\uBD80 \u2192 \uC678\uBD80", "\uAC15\uC810", "\uC57D\uC810", "\uAE30\uD68C", "\uC704\uD611"],
  missingQuadrant: "(\uC0AC\uBD84\uBA74 \uC5C6\uC74C)",
  vennName: "\uBCA4 \uB2E4\uC774\uC5B4\uADF8\uB7A8",
  vennDesc: '\uD56D\uBAA9\uC744 \uB450 \uC9D1\uD569\uACFC \uADF8 \uAD50\uC9D1\uD569\uC73C\uB85C \uBD84\uB958\uD569\uB2C8\uB2E4. \uAD50\uC9D1\uD569\uC740 "A && B" \uD558\uC704 \uD56D\uBAA9\uC5D0 \uC501\uB2C8\uB2E4',
  vennRoot: "\uBE44\uAD50",
  vennChildren: ["A", "- A\uC5D0\uB9CC \uD574\uB2F9", "B", "- B\uC5D0\uB9CC \uD574\uB2F9", "A && B", "- \uB458 \uB2E4 \uD574\uB2F9"],
  venn3Name: "\uBCA4 \uB2E4\uC774\uC5B4\uADF8\uB7A8 (\uC9D1\uD569 3\uAC1C)",
  venn3Desc: "\uD56D\uBAA9\uC744 \uC138 \uC9D1\uD569\uACFC \uADF8 \uAD50\uC9D1\uD569\uC73C\uB85C \uBD84\uB958\uD569\uB2C8\uB2E4",
  venn3Root: "\uC8FC\uC81C",
  venn3Children: ["A", "B", "C", "A && B && C", "- \uC14B \uBAA8\uB450 \uD574\uB2F9"],
  threeCsName: "3C \uBD84\uC11D",
  threeCsDesc: "\uACE0\uAC1D\xB7\uC790\uC0AC\xB7\uACBD\uC7C1\uC0AC\uB97C \uACB9\uCCD0, \uACE0\uAC1D\uC774 \uC6D0\uD558\uC9C0\uB9CC \uACBD\uC7C1\uC0AC\uC5D0\uB294 \uC5C6\uB294 \uC790\uC0AC\uC758 \uAC15\uC810\uC744 \uCC3E\uC2B5\uB2C8\uB2E4",
  threeCsRoot: "\uC0AC\uC5C5",
  threeCsChildren: ["\uACE0\uAC1D", "\uC790\uC0AC", "\uACBD\uC7C1\uC0AC", "\uACE0\uAC1D && \uC790\uC0AC", "- \uC2B9\uBD80\uCC98: \uACBD\uC7C1\uC0AC\uC5D0 \uC5C6\uB294 \uAC15\uC810"],
  positioningName: "\uD3EC\uC9C0\uC154\uB2DD \uB9F5",
  positioningDesc: '\uB450 \uCD95 \uC704\uC5D0 \uD56D\uBAA9\uC744 \uC810\uC73C\uB85C \uB193\uC2B5\uB2C8\uB2E4. \uC810\uC740 "\uC774\uB984 [x, y]"\uB85C \uC501\uB2C8\uB2E4',
  positioningRoot: "\uC8FC\uC81C",
  positioningChildren: ["x: \uAC00\uB85C\uCD95 \uB0AE\uC74C \u2192 \uB192\uC74C", "y: \uC138\uB85C\uCD95 \uB0AE\uC74C \u2192 \uB192\uC74C", "A [3, 7]", "B [6, 4]", "C [8, 8]"],
  stakeholderName: "\uC774\uD574\uAD00\uACC4\uC790 \uB9F5",
  stakeholderDesc: "\uC774\uD574\uAD00\uACC4\uC790\uB97C \uAD00\uC2EC\uB3C4\uC640 \uC601\uD5A5\uB825\uC5D0 \uB530\uB77C \uB193\uACE0, \uAC01\uC790\uC640 \uC5B4\uB5BB\uAC8C \uC77C\uD560\uC9C0 \uC815\uD569\uB2C8\uB2E4",
  stakeholderRoot: "\uC774\uD574\uAD00\uACC4\uC790",
  stakeholderChildren: [
    "x: \uAD00\uC2EC\uB3C4 \uB0AE\uC74C \u2192 \uB192\uC74C [0, 10]",
    "y: \uC601\uD5A5\uB825 \uB0AE\uC74C \u2192 \uB192\uC74C [0, 10]",
    "\uB9CC\uC871\uC2DC\uD0A4\uAE30",
    "\uAE34\uBC00\uD788 \uAD00\uB9AC\uD558\uAE30",
    "\uC9C0\uCF1C\uBCF4\uAE30",
    "\uC815\uBCF4 \uACF5\uC720\uD558\uAE30",
    "\uC2A4\uD3F0\uC11C [8, 9]",
    "\uC7AC\uBB34 [3, 7]",
    "\uD604\uC7A5 \uB9AC\uB354 [9, 4]"
  ],
  riskName: "\uB9AC\uC2A4\uD06C \uB9F5",
  riskDesc: "\uB9AC\uC2A4\uD06C\uB97C \uBC1C\uC0DD \uAC00\uB2A5\uC131\uACFC \uC601\uD5A5\uB3C4\uC5D0 \uB530\uB77C \uB193\uACE0, \uBA3C\uC800 \uB300\uC751\uD560 \uAC83\uC744 \uC815\uD569\uB2C8\uB2E4",
  riskRoot: "\uB9AC\uC2A4\uD06C",
  riskChildren: ["x: \uBC1C\uC0DD \uAC00\uB2A5\uC131 \uB0AE\uC74C \u2192 \uB192\uC74C [1, 5]", "y: \uC601\uD5A5 \uC791\uC74C \u2192 \uD07C [1, 5]", "\uB370\uC774\uD130 \uC190\uC2E4 [2, 5]", "\uD575\uC2EC \uC778\uB825 \uD1F4\uC0AC [3, 4]", "\uB0A9\uAE30 \uC9C0\uC5F0 [4, 3]"],
  ppmName: "BCG \uB9E4\uD2B8\uB9AD\uC2A4 (\uC131\uC7A5\u2013\uC810\uC720\uC728 \uB9E4\uD2B8\uB9AD\uC2A4)",
  ppmDesc: "\uC0AC\uC5C5\uC774\uB098 \uC81C\uD488\uC744 \uC0C1\uB300 \uC2DC\uC7A5 \uC810\uC720\uC728\uACFC \uC2DC\uC7A5 \uC131\uC7A5\uB960\uC5D0 \uB530\uB77C \uB193\uACE0, \uD22C\uC790 \uBC30\uBD84\uC744 \uC815\uD569\uB2C8\uB2E4. \uC138 \uBC88\uC9F8 \uC22B\uC790(\uB9E4\uCD9C \uB4F1)\uB294 \uC6D0\uC758 \uD06C\uAE30\uAC00 \uB429\uB2C8\uB2E4",
  ppmRoot: "\uC0AC\uC5C5 \uD3EC\uD2B8\uD3F4\uB9AC\uC624",
  ppmChildren: [
    "x: \uC0C1\uB300 \uC810\uC720\uC728 \uB192\uC74C \u2192 \uB0AE\uC74C [2, 0]",
    "y: \uC2DC\uC7A5 \uC131\uC7A5\uB960 % \uB0AE\uC74C \u2192 \uB192\uC74C [0, 20]",
    "\uC2A4\uD0C0",
    "\uBB3C\uC74C\uD45C",
    "\uCE90\uC2DC\uCE74\uC6B0",
    "\uB3C4\uADF8",
    "\uC81C\uD488 A [1.5, 15, 300]",
    "\uC81C\uD488 B [0.4, 12, 80]",
    "\uC81C\uD488 C [1.2, 4, 500]",
    "\uC81C\uD488 D [0.5, 6, 60]"
  ],
  loopKind: { R: "\uAC15\uD654 \uB8E8\uD504", B: "\uADE0\uD615 \uB8E8\uD504", none: "\uB8E8\uD504 (\uBD80\uD638 \uC5C6\uB294 \uC5F0\uACB0\uC120 \uD3EC\uD568)" },
  problemsTitle: (n) => `\uACE0\uCCD0\uC57C \uD560 \uC904 ${n}\uAC1C:`,
  unansweredTitle: (n) => `\uB2F5\uD558\uC9C0 \uC54A\uC740 \uBC18\uB860 ${n}\uAC1C:`,
  problemLine: (line, msg) => `${line}\uBC88\uC9F8 \uC904: ${msg}`,
  problem: {
    badLabel: '\uAD00\uACC4\uB294 "A - (\uAD00\uACC4) -> B" \uD615\uC2DD\uC73C\uB85C \uC501\uB2C8\uB2E4. \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC5D0\uC11C\uB294 \uC904 \uC804\uCCB4\uB97C \uD558\uB098\uC758 \uAC1C\uB150\uC73C\uB85C \uD45C\uC2DC\uD588\uC2B5\uB2C8\uB2E4',
    noTarget: "\uD654\uC0B4\uD45C \uB05D\uC5D0 \uAC1C\uB150\uC774 \uC5C6\uC2B5\uB2C8\uB2E4",
    noSource: "\uD654\uC0B4\uD45C \uC2DC\uC791\uC5D0 \uAC1C\uB150\uC774 \uC5C6\uC2B5\uB2C8\uB2E4 (\uC904 \uC55E\uC5D0 \uC4F0\uAC70\uB098, \uAC1C\uB150 \uC544\uB798\uC5D0 \uB123\uC73C\uC138\uC694)",
    extraQuadrant: "\uC0AC\uBD84\uBA74\uC740 4\uAC1C\uAE4C\uC9C0\uC785\uB2C8\uB2E4. 5\uBC88\uC9F8\uBD80\uD130\uB294 \uD45C\uC2DC\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4",
    extraSet: "\uBCA4 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC758 \uC9D1\uD569\uC740 3\uAC1C\uAE4C\uC9C0\uC785\uB2C8\uB2E4. 4\uBC88\uC9F8\uBD80\uD130\uB294 \uD45C\uC2DC\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4",
    badOverlap: '\uAD50\uC9D1\uD569\uC740 "A && B" \uD615\uC2DD\uC73C\uB85C, \uC774 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC758 \uC9D1\uD569 2\uAC1C\uB098 3\uAC1C\uB97C \uC501\uB2C8\uB2E4. \uD45C\uC2DC\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4',
    dupSet: "\uAC19\uC740 \uC774\uB984\uC758 \uC9D1\uD569\uC774 \uB610 \uC788\uC5B4\uC11C, \uAD50\uC9D1\uD569\uC774 \uC5B4\uB290 \uCABD\uC744 \uAC00\uB9AC\uD0A4\uB294\uC9C0 \uC54C \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uD558\uB098\uC758 \uC774\uB984\uC744 \uBC14\uAFD4 \uC8FC\uC138\uC694",
    extraCorner: "\uB124 \uBAA8\uC11C\uB9AC\uC758 \uC774\uB984\uC740 4\uAC1C\uAE4C\uC9C0\uC785\uB2C8\uB2E4. \uC810\uC73C\uB85C \uB9CC\uB4E4\uB824\uBA74 \uB05D\uC5D0 [x, y]\uB97C \uC4F0\uC138\uC694",
    outOfRange: "\uCD95 \uBC94\uC704\uB97C \uBC97\uC5B4\uB0AC\uC2B5\uB2C8\uB2E4. \uAC00\uC7A5\uC790\uB9AC\uC5D0 \uADF8\uB838\uC2B5\uB2C8\uB2E4",
    kpiMismatch: "\uC5EC\uAE30 \uC4F4 \uC22B\uC790\uAC00 \uD558\uC704 \uD56D\uBAA9\uC73C\uB85C \uACC4\uC0B0\uD55C \uC22B\uC790\uC640 \uB2E4\uB985\uB2C8\uB2E4",
    unusedLayout: "\uC5F4 \uC218\uB294 \uC0C1\uC790\uC758 \uC704\uCE58\uB85C \uC815\uD574\uC9C0\uBBC0\uB85C \uC774 \uC904\uC740 \uB354 \uC774\uC0C1 \uC4F0\uC774\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC9C0\uC6CC\uB3C4 \uB429\uB2C8\uB2E4",
    overlapBlock: "\uC774 \uC0C1\uC790\uAC00 \uC55E\uC758 \uC0C1\uC790\uC640 \uC704\uCE58\uAC00 \uACB9\uCE69\uB2C8\uB2E4. [\uD589, \uC5F4]\uC744 \uD655\uC778\uD558\uC138\uC694"
  },
  issueTreeDesc: "\uC9C8\uBB38\uC744 \uAC00\uB2A5\uD55C \uB2F5\uC73C\uB85C \uCABC\uAC1C \uB098\uAC00\uB294 \uD2B8\uB9AC (\uB85C\uC9C1 \uD2B8\uB9AC)",
  issueTreeRoot: "\uC9C8\uBB38",
  issueTreeChildren: ["\uC7C1\uC810 1", "\uC7C1\uC810 2"],
  fishboneDesc: "\uACB0\uACFC\uC758 \uC6D0\uC778\uC744 \uBD84\uB958\uBCC4 \uBF08\uC5D0 \uB298\uC5B4\uB193\uB294 \uADF8\uB9BC (\uD2B9\uC131\uC694\uC778\uB3C4)",
  fishboneRoot: "\uACB0\uACFC",
  fishboneChildren: ["\uC0AC\uB78C", "- \uC6D0\uC778", "\uBC29\uBC95", "\uB3C4\uAD6C", "\uD658\uACBD"],
  funnelDesc: "\uC704\uC5D0\uC11C \uC544\uB798\uB85C \uB2E8\uACC4\uB9C8\uB2E4 \uAC78\uB7EC \uB0B4\uB294 \uADF8\uB9BC. \uB2E8\uACC4\uC5D0 [\uC22B\uC790]\uB97C \uC4F0\uBA74 \uD1B5\uACFC\uC728\uC744 \uD45C\uC2DC\uD569\uB2C8\uB2E4",
  funnelRoot: "\uBB38\uD5CC \uC120\uBCC4",
  funnelChildren: ["\uAC80\uC0C9\uC73C\uB85C \uCC3E\uC74C [1000]", "- \uB370\uC774\uD130\uBCA0\uC774\uC2A4: Scopus", "\uCD08\uB85D \uAC80\uD1A0 \uD6C4 [120]", "\uBCF8\uBB38 \uAC80\uD1A0 \uD6C4 [25]"],
  circlesDesc: "\uC548\uCABD\uC5D0\uC11C \uBC14\uAE65\uCABD\uC73C\uB85C \uACE0\uB9AC\uB97C \uACB9\uCE5C \uADF8\uB9BC (\uBC14\uAFC0 \uC218 \uC788\uB294 \uAC83\xB7\uC601\uD5A5\uC744 \uC904 \uC218 \uC788\uB294 \uAC83\xB7\uBC14\uAFC0 \uC218 \uC5C6\uB294 \uAC83 \uB4F1)",
  circlesRoot: "\uB0B4\uAC00 \uD560 \uC218 \uC788\uB294 \uAC83",
  circlesChildren: ["\uBC14\uAFC0 \uC218 \uC788\uC74C", "- \uB0B4 \uD589\uB3D9", "\uC601\uD5A5\uC744 \uC904 \uC218 \uC788\uC74C", "- \uD300\uC758 \uACB0\uC815 \uBC29\uC2DD", "\uBC14\uAFC0 \uC218 \uC5C6\uC74C", "- \uB0A0\uC528"],
  cycleDesc: "\uB2E8\uACC4\uB97C \uC6D0 \uC704\uC5D0 \uB298\uC5B4\uB193\uACE0, \uB9C8\uC9C0\uB9C9\uC5D0\uC11C \uCC98\uC74C\uC73C\uB85C \uB3CC\uC544\uAC00\uB294 \uADF8\uB9BC (PDCA \uB4F1)",
  cycleRoot: "PDCA",
  cycleChildren: ["\uACC4\uD68D", "\uC2E4\uD589", "\uD3C9\uAC00", "\uAC1C\uC120"],
  oodaName: "OODA \uB8E8\uD504",
  oodaDesc: "\uAD00\uCC30\uD558\uACE0, \uC0C1\uD669\uC744 \uD310\uB2E8\uD558\uACE0, \uACB0\uC815\uD558\uACE0, \uD589\uB3D9\uD569\uB2C8\uB2E4. \uBCC0\uD654\uAC00 \uBE60\uB978 \uC0C1\uD669\uC5D0\uC11C \uBC18\uBCF5\uD569\uB2C8\uB2E4",
  oodaRoot: "OODA",
  oodaChildren: ["\uAD00\uCC30", "\uC0C1\uD669 \uD310\uB2E8", "\uC758\uC0AC \uACB0\uC815", "\uD589\uB3D9"],
  stagesDesc: "\uB2E8\uACC4\uB97C \uC67C\uCABD\uC5D0\uC11C \uC624\uB978\uCABD\uC73C\uB85C \uD654\uC0B4\uD45C \uBAA8\uC591\uC73C\uB85C \uB298\uC5B4\uB193\uC2B5\uB2C8\uB2E4. \uD558\uC704 \uD56D\uBAA9\uC774 \uB2E8\uACC4, \uADF8 \uC544\uB798\uAC00 \uB2E8\uACC4\uBCC4 \uD56D\uBAA9\uC785\uB2C8\uB2E4",
  stagesRoot: "\uD504\uB85C\uC81D\uD2B8 \uB2E8\uACC4",
  stagesChildren: ["\uAE30\uD68D", "- \uBAA9\uC801\uACFC \uBC94\uC704 \uC815\uD558\uAE30", "\uC124\uACC4", "\uAC1C\uBC1C", "\uD14C\uC2A4\uD2B8", "\uCD9C\uC2DC"],
  goldenCircleName: "\uACE8\uB4E0 \uC11C\uD074",
  goldenCircleDesc: "\uC65C(Why)\uB97C \uAC00\uC6B4\uB370\uC5D0 \uB450\uACE0, \uC5B4\uB5BB\uAC8C(How)\uC640 \uBB34\uC5C7\uC744(What)\uC744 \uBC14\uAE65\uC5D0 \uACB9\uCE69\uB2C8\uB2E4",
  goldenCircleRoot: "\uACE8\uB4E0 \uC11C\uD074",
  goldenCircleChildren: ["\uC65C (Why)", "\uC5B4\uB5BB\uAC8C (How)", "\uBB34\uC5C7\uC744 (What)"],
  marketingFunnelName: "\uB9C8\uCF00\uD305 \uD37C\uB110",
  marketingFunnelDesc: "\uC778\uC9C0\uBD80\uD130 \uAD6C\uB9E4\xB7\uC720\uC9C0\uAE4C\uC9C0, \uC7A0\uC7AC \uACE0\uAC1D\uC774 \uC5B4\uB290 \uB2E8\uACC4\uC5D0\uC11C \uC774\uD0C8\uD558\uB294\uC9C0 \uBD05\uB2C8\uB2E4",
  marketingFunnelRoot: "\uB9C8\uCF00\uD305 \uD37C\uB110",
  marketingFunnelChildren: ["\uC778\uC9C0 [10,000]", "\uAD00\uC2EC [3,000]", "\uACE0\uB824 [800]", "\uAD6C\uB9E4 [200]", "\uC720\uC9C0 [120]"],
  pyramidDesc: "\uC704\uB85C \uAC08\uC218\uB85D \uC881\uC544\uC9C0\uB294 \uB2E8\uC744 \uC313\uC740 \uADF8\uB9BC. \uD558\uC704 \uD56D\uBAA9\uC774 \uC704\uC5D0\uC11C\uBD80\uD130\uC758 \uB2E8, \uADF8 \uC544\uB798\uAC00 \uB2E8\uC758 \uBA54\uBAA8\uC785\uB2C8\uB2E4",
  pyramidRoot: "\uB9E4\uC2AC\uB85C\uC758 \uC695\uAD6C \uB2E8\uACC4",
  pyramidChildren: ["\uC790\uC544\uC2E4\uD604", "\uC874\uC911", "\uC0AC\uD68C\uC801 \uC695\uAD6C", "\uC548\uC804", "\uC0DD\uB9AC\uC801 \uC695\uAD6C"],
  kpiTreeDesc: "\uC9C0\uD45C\uB97C \uBD84\uD574\uD558\uACE0, \uD558\uC704 \uD56D\uBAA9\uC758 \uC22B\uC790\uB85C \uC0C1\uC704 \uD56D\uBAA9\uC758 \uC22B\uC790\uB97C \uACC4\uC0B0\uD569\uB2C8\uB2E4. \uB05D\uC5D0 [\uC22B\uC790]\uB098 [2%]\uB97C, \uC0C1\uC704 \uD56D\uBAA9\uC5D0\uB294 [\xD7] [+] [\u2212] [\xF7]\uB97C \uC501\uB2C8\uB2E4",
  kpiTreeRoot: "\uB9E4\uCD9C [\xD7]",
  kpiTreeChildren: ["\uACE0\uAC1D \uC218 [+]", "- \uC2E0\uADDC [\xD7]", "	- \uBC29\uBB38 [6,000]", "	- \uAD6C\uB9E4 \uC804\uD658\uC728 [2%]", "- \uC7AC\uAD6C\uB9E4 [380]", "\uAC1D\uB2E8\uAC00 [3,000]"],
  canvasName: "\uBE48 \uCE94\uBC84\uC2A4",
  canvasDesc: "\uC0C1\uC790\uB97C \uBC30\uCE58\uD569\uB2C8\uB2E4. \uC0C1\uC790 \uC774\uB984 \uB05D\uC5D0 [\uD589, \uC5F4]\uC744 \uC4F0\uBA74 \uADF8 \uC704\uCE58\uC5D0 \uB193\uC785\uB2C8\uB2E4(\uC608: [1-2, 2-3]\uC740 1\u20132\uD589, 2\u20133\uC5F4). \uBE48\uCE78\uC758 +\uB85C \uC0C1\uC790\uB97C \uCD94\uAC00\uD569\uB2C8\uB2E4",
  canvasRoot: "\uC8FC\uC81C",
  canvasChildren: ["A [1, 1]", "B [1, 2]", "C [1, 3]"],
  bmcName: "\uBE44\uC988\uB2C8\uC2A4 \uBAA8\uB378 \uCE94\uBC84\uC2A4",
  bmcDesc: "9\uAC1C\uC758 \uCE78\uC73C\uB85C \uC0AC\uC5C5\uC774 \uB3CC\uC544\uAC00\uB294 \uBC29\uC2DD\uC744 \uD55C \uC7A5\uC5D0 \uC815\uB9AC\uD569\uB2C8\uB2E4. \uCE78\uC758 \uD558\uC704 \uD56D\uBAA9\uC740 \uD3EC\uC2A4\uD2B8\uC787\uCC98\uB7FC \uB098\uC5F4\uB429\uB2C8\uB2E4",
  bmcRoot: "\uBE44\uC988\uB2C8\uC2A4 \uBAA8\uB378",
  bmcChildren: ["\uD575\uC2EC \uD30C\uD2B8\uB108 [1-2, 1-2]", "- \uBD80\uD488 \uACF5\uAE09\uC5C5\uCCB4", "\uD575\uC2EC \uD65C\uB3D9 [1, 3-4]", "- \uAC1C\uBC1C", "\uD575\uC2EC \uC790\uC6D0 [2, 3-4]", "- \uC5D4\uC9C0\uB2C8\uC5B4", "\uAC00\uCE58 \uC81C\uC548 [1-2, 5-6]", "- \uC218\uC791\uC5C5 \uC904\uC774\uAE30", "\uACE0\uAC1D \uAD00\uACC4 [1, 7-8]", "- \uC140\uD504\uC11C\uBE44\uC2A4", "\uCC44\uB110 [2, 7-8]", "- \uC6F9\uC0AC\uC774\uD2B8", "\uACE0\uAC1D \uC138\uADF8\uBA3C\uD2B8 [1-2, 9-10]", "- \uC911\uC18C\uAE30\uC5C5", "\uBE44\uC6A9 \uAD6C\uC870 [3, 1-5]", "- \uC778\uAC74\uBE44", "\uC218\uC775\uC6D0 [3, 6-10]", "- \uC6D4 \uAD6C\uB3C5\uB8CC"],
  leanName: "\uB9B0 \uCE94\uBC84\uC2A4",
  leanDesc: "\uBB38\uC81C\uC640 \uD574\uACB0\uCC45\uC5D0\uC11C \uCD9C\uBC1C\uD558\uB294, \uC0C8 \uC0AC\uC5C5\uC744 \uC704\uD55C 9\uAC1C\uC758 \uCE78",
  leanRoot: "\uC0C8 \uC0AC\uC5C5",
  leanChildren: ["\uBB38\uC81C [1-2, 1-2]", "\uD574\uACB0\uCC45 [1, 3-4]", "\uD575\uC2EC \uC9C0\uD45C [2, 3-4]", "\uACE0\uC720 \uAC00\uCE58 \uC81C\uC548 [1-2, 5-6]", "\uC555\uB3C4\uC801 \uC6B0\uC704 [1, 7-8]", "\uCC44\uB110 [2, 7-8]", "\uACE0\uAC1D \uC138\uADF8\uBA3C\uD2B8 [1-2, 9-10]", "\uBE44\uC6A9 \uAD6C\uC870 [3, 1-5]", "\uC218\uC775\uC6D0 [3, 6-10]"],
  balanceSheetName: "\uC7AC\uBB34\uC0C1\uD0DC\uD45C",
  balanceSheetDesc: "\uC67C\uCABD\uC5D0 \uC790\uC0B0, \uC624\uB978\uCABD\uC5D0 \uBD80\uCC44\uC640 \uC790\uBCF8. \uD56D\uBAA9\uC5D0 [\uAE08\uC561]\uC744 \uC4F0\uBA74 \uCE78\uB9C8\uB2E4 \uD569\uACC4\uB97C \uD45C\uC2DC\uD569\uB2C8\uB2E4",
  balanceSheetRoot: "\uC7AC\uBB34\uC0C1\uD0DC\uD45C",
  balanceSheetChildren: ["\uC790\uC0B0 [1-2, 1]", "- \uD604\uAE08 [300]", "- \uB9E4\uCD9C\uCC44\uAD8C [200]", "- \uC124\uBE44 [500]", "\uBD80\uCC44 [1, 2]", "- \uCC28\uC785\uAE08 [400]", "- \uB9E4\uC785\uCC44\uBB34 [100]", "\uC790\uBCF8 [2, 2]", "- \uC790\uBCF8\uAE08 [300]", "- \uC774\uC775\uC789\uC5EC\uAE08 [200]"],
  kptName: "KPT",
  kptDesc: "\uD68C\uACE0\uC5D0\uC11C \uACC4\uC18D\uD560 \uAC83, \uBB38\uC81C, \uB2E4\uC74C\uC5D0 \uC2DC\uB3C4\uD560 \uAC83\uC744 \uB098\uB215\uB2C8\uB2E4",
  kptRoot: "\uD68C\uACE0",
  kptChildren: ["Keep [1, 1]", "- \uC544\uCE68\uC758 \uC9E7\uC740 \uC2A4\uD0E0\uB4DC\uC5C5", "Problem [2, 1]", "- \uB9AC\uBDF0\uAC00 \uB2A6\uC5B4\uC9D0", "Try [1-2, 2]", "- \uB9AC\uBDF0 \uB2F4\uB2F9\uC790 \uC815\uD558\uAE30"],
  aarrrName: "AARRR \uD37C\uB110",
  aarrrDesc: "\uD68D\uB4DD\xB7\uD65C\uC131\uD654\xB7\uC720\uC9C0\xB7\uCD94\uCC9C\xB7\uC218\uC775\uC758 5\uB2E8\uACC4\uB85C \uC11C\uBE44\uC2A4 \uC0AC\uC6A9\uC790\uB97C \uCD94\uC801\uD569\uB2C8\uB2E4",
  aarrrRoot: "AARRR",
  aarrrChildren: ["\uD68D\uB4DD [1000]", "\uD65C\uC131\uD654 [400]", "\uC720\uC9C0 [200]", "\uCD94\uCC9C [50]", "\uC218\uC775 [30]"],
  ansoffName: "\uC564\uC18C\uD504 \uB9E4\uD2B8\uB9AD\uC2A4",
  ansoffDesc: "\uC81C\uD488\uACFC \uC2DC\uC7A5\uC774 \uAE30\uC874\uC778\uC9C0 \uC0C8\uB85C\uC6B4\uC9C0\uC5D0 \uB530\uB77C \uC131\uC7A5 \uC804\uB7B5\uC744 \uBD84\uB958\uD569\uB2C8\uB2E4",
  ansoffRoot: "\uC131\uC7A5 \uC804\uB7B5",
  ansoffChildren: ["x: \uAE30\uC874 \uC81C\uD488 \u2192 \uC2E0\uC81C\uD488", "y: \uAE30\uC874 \uC2DC\uC7A5 \u2192 \uC2E0\uC2DC\uC7A5", "\uC2DC\uC7A5 \uCE68\uD22C", "\uC81C\uD488 \uAC1C\uBC1C", "\uC2DC\uC7A5 \uAC1C\uBC1C", "\uB2E4\uAC01\uD654"],
  fiveWhysDesc: '"\uC65C?"\uB97C \uB2E4\uC12F \uBC88 \uBC18\uBCF5\uD574 \uADFC\uBCF8 \uC6D0\uC778\uC744 \uD30C\uACE0\uB4ED\uB2C8\uB2E4',
  fiveWhysRoot: "\uBB38\uC81C",
  argumentDesc: "\uC8FC\uC7A5 \uC544\uB798\uC5D0 (+) \uADFC\uAC70\uC640 (-) \uBC18\uB860\uC744 \uB298\uC5B4\uB193\uC2B5\uB2C8\uB2E4. \uB2F5\uD558\uC9C0 \uC54A\uC740 \uBC18\uB860\uC5D0\uB294 \uD45C\uC2DC\uAC00 \uBD99\uC2B5\uB2C8\uB2E4",
  argumentRoot: "\uC8FC\uC7A5",
  argumentChildren: ["(+) \uADFC\uAC70", "(-) \uBC18\uB860", "- (-) \uBC18\uB860\uC5D0 \uB300\uD55C \uB2F5"],
  fiveWhysChildren: ["\uC65C?", "- \uC65C?", "	- \uC65C?", "		- \uC65C?", "			- \uC65C?"],
  conceptMapDesc: '\uD55C \uC904\uC5D0 \uD558\uB098\uC529 "\uAC1C\uB150 - (\uAD00\uACC4) -> \uAC1C\uB150"\uC73C\uB85C \uC5F0\uACB0\uC120\uC744 \uC501\uB2C8\uB2E4',
  conceptMapChildren: ["\uAC1C\uB150 A - (\uAD00\uACC4) -> \uAC1C\uB150 B", "\uAC1C\uB150 C - (\uAD00\uACC4) -> \uAC1C\uB150 B"],
  causalLoopDesc: "\uC6D0\uC778\uACFC \uACB0\uACFC\uB97C +(\uAC19\uC740 \uBC29\uD5A5\uC73C\uB85C \uC6C0\uC9C1\uC784)\uB098 -(\uBC18\uB300\uB85C \uC6C0\uC9C1\uC784)\uB85C \uC787\uB294 \uADF8\uB9BC",
  causalLoopChildren: ["\uC778\uAD6C - (+) -> \uCD9C\uC0DD \uC218", "\uCD9C\uC0DD \uC218 - (+) -> \uC778\uAD6C", "\uC778\uAD6C - (+) -> \uC0AC\uB9DD \uC218", "\uC0AC\uB9DD \uC218 - (-) -> \uC778\uAD6C"],
  settingHidden: "\uB2E4\uC774\uC5B4\uADF8\uB7A8\uC5D0 \uD45C\uC2DC\uD558\uC9C0 \uC54A\uC744 \uD56D\uBAA9",
  settingHiddenDesc: '\uC774 \uBB38\uC790\uB85C \uC2DC\uC791\uD558\uB294 \uD56D\uBAA9\uC740 \uADF8 \uC544\uB798 \uC904\uAE4C\uC9C0 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC5D0 \uD45C\uC2DC\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4 (\uBAA9\uB85D\uC5D0\uB294 \uB0A8\uACE0, \uD56D\uBAA9\uC744 \uC62E\uAE30\uBA74 \uD568\uAED8 \uC62E\uACA8\uC9D1\uB2C8\uB2E4). \uD55C \uC904\uC5D0 \uD558\uB098\uC529. \uC608: \uB313\uAE00 \uD45C\uC2DC "\u{1F4AC}"',
  settingTag: "\uD0DC\uADF8 \uC811\uB450\uC0AC",
  settingTagInvalid: "\uC601\uBB38\uC790, \uC22B\uC790, -, _, /\uB9CC \uC4F8 \uC218 \uC788\uC2B5\uB2C8\uB2E4",
  settingAssist: "\uC785\uB825 \uBCF4\uC870",
  settingTagSuggest: "\uD0DC\uADF8 \uC790\uB3D9 \uC644\uC131",
  settingTagSuggestDesc: "\uBAA9\uB85D \uC904\uC5D0\uC11C #diagram/\uC744 \uC785\uB825\uD558\uBA74 \uC0BD\uC785\uD560 \uC218 \uC788\uB294 \uD504\uB808\uC784\uC6CC\uD06C \uBAA9\uB85D\uC744 \uBCF4\uC5EC \uC90D\uB2C8\uB2E4. \uB044\uBA74 Obsidian \uAE30\uBCF8 \uD0DC\uADF8 \uC790\uB3D9 \uC644\uC131\uC774 \uD45C\uC2DC\uB429\uB2C8\uB2E4.",
  settingAddButton: "\uBE48 \uC904\uC5D0 + \uBC84\uD2BC \uD45C\uC2DC",
  settingAddButtonDesc: "\uBE48 \uBAA9\uB85D \uC904\uC758 \uC624\uB978\uCABD \uB05D\uC5D0 \uD504\uB808\uC784\uC6CC\uD06C\uB97C \uC0BD\uC785\uD558\uB294 + \uBC84\uD2BC\uC744 \uD45C\uC2DC\uD569\uB2C8\uB2E4. \uAEBC\uB3C4 / \uBA85\uB839\uC73C\uB85C \uC0BD\uC785\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
  settingRootButton: "\uD0DC\uADF8\uAC00 \uC788\uB294 \uC904\uC5D0 \uB2E4\uC774\uC5B4\uADF8\uB7A8 \uC544\uC774\uCF58 \uD45C\uC2DC",
  settingRootButtonDesc: '\uD504\uB808\uC784\uC6CC\uD06C \uD0DC\uADF8\uAC00 \uBD99\uC740 \uC904\uC758 \uC624\uB978\uCABD \uB05D\uC5D0, \uB204\uB974\uBA74 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC774 \uB418\uB294 \uC544\uC774\uCF58\uC744 \uD45C\uC2DC\uD569\uB2C8\uB2E4. \uAEBC\uB3C4 "Toggle diagram / bullets" \uBA85\uB839\uC73C\uB85C \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC744 \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4.',
  settingParts: "\uBA54\uB274\uC5D0 \uD45C\uC2DC\uD560 \uD504\uB808\uC784\uC6CC\uD06C",
  settingPartsDesc: "+ \uBA54\uB274, / \uBA85\uB839, #diagram/ \uC790\uB3D9 \uC644\uC131\uC5D0 \uD45C\uC2DC\uD560 \uD504\uB808\uC784\uC6CC\uD06C\uC640 \uADF8 \uC21C\uC11C. \uAEBC\uB3C4 \uC774\uBBF8 \uC4F4 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC740 \uADF8\uB300\uB85C \uADF8\uB824\uC9D1\uB2C8\uB2E4.",
  settingPartsReset: "\uC21C\uC11C \uCD08\uAE30\uD654",
  settingTagDesc: '\uD504\uB808\uC784\uC6CC\uD06C\uB97C \uB098\uD0C0\uB0B4\uB294 \uD0DC\uADF8. "diagram"\uC774\uBA74 #diagram/issue-tree\uCC98\uB7FC \uC501\uB2C8\uB2E4. \uC601\uBB38\uC790, \uC22B\uC790, -, _, /\uB9CC \uC4F8 \uC218 \uC788\uC2B5\uB2C8\uB2E4.',
  settingLang: "\uC5B8\uC5B4",
  settingLangDesc: '\uB2E4\uC774\uC5B4\uADF8\uB7A8, \uBC84\uD2BC, \uC54C\uB9BC\uC758 \uC5B8\uC5B4. "\uC790\uB3D9"\uC740 Obsidian\uC758 \uD45C\uC2DC \uC5B8\uC5B4\uB97C \uB530\uB985\uB2C8\uB2E4. \uC5F4\uB824 \uC788\uB294 \uB2E4\uC774\uC5B4\uADF8\uB7A8\uC740 \uB2E4\uC2DC \uADF8\uB9B4 \uB54C \uBC14\uB01D\uB2C8\uB2E4. \uBA85\uB839 \uC774\uB984\uC740 /\uB85C \uBD80\uB974\uAE30 \uC27D\uB3C4\uB85D \uC601\uC5B4\uB85C \uB461\uB2C8\uB2E4.',
  langAuto: "\uC790\uB3D9",
  langJa: "\u65E5\u672C\u8A9E",
  langEn: "English",
  langZhCN: "\u7B80\u4F53\u4E2D\u6587",
  langZhTW: "\u7E41\u9AD4\u4E2D\u6587",
  langKo: "\uD55C\uAD6D\uC5B4"
};

// src/i18n.ts
var current = "ja";
function setLang(lang) {
  current = lang;
}
var ja = {
  hintTree: "Tab \u5B50 \xB7 Enter \u5144\u5F1F \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u79FB\u52D5",
  hintGraph: "Tab \u7DDA\u3092\u8FFD\u52A0 \xB7 Enter \u884C\u3092\u8FFD\u52A0 \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u63A5\u7D9A",
  hintMatrix: "Tab\u30FBEnter \u9805\u76EE\u3092\u8FFD\u52A0 \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u8C61\u9650\u3092\u79FB\u52D5 \xB7 Shift+\u30C9\u30E9\u30C3\u30B0 \u8907\u6570\u9078\u629E",
  hintVenn: "Tab\u30FBEnter \u9805\u76EE\u3092\u8FFD\u52A0 \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u9818\u57DF\u3092\u79FB\u52D5 \xB7 Shift+\u30C9\u30E9\u30C3\u30B0 \u8907\u6570\u9078\u629E",
  hintPositioning: "Tab\u30FBEnter \u70B9\u3092\u8FFD\u52A0 \xB7 F2 \u7DE8\u96C6 \xB7 Del \u524A\u9664 \xB7 \u30C9\u30E9\u30C3\u30B0 \u70B9\u3092\u52D5\u304B\u3059 \xB7 Shift+\u30C9\u30E9\u30C3\u30B0 \u8907\u6570\u9078\u629E",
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
  actSelect: "\u9078\u629E",
  selectedCount: (n) => `${n} \u4EF6\u3092\u9078\u629E\u4E2D`,
  confirmDeleteSelected: (n) => `\u9078\u3093\u3060 ${n} \u4EF6\u3092\u3001\u914D\u4E0B\u306E\u9805\u76EE\u3054\u3068\u524A\u9664\u3057\u307E\u3059\u304B`,
  pickMove: "\u79FB\u52D5\u5148\u3092\u30BF\u30C3\u30D7",
  pickConnect: "\u63A5\u7D9A\u5148\u3092\u30BF\u30C3\u30D7",
  pickQuadrant: "\u79FB\u52D5\u5148\u306E\u8C61\u9650\u3092\u30BF\u30C3\u30D7",
  pickRegion: "\u79FB\u52D5\u5148\u306E\u9818\u57DF\u3092\u30BF\u30C3\u30D7",
  pickSpot: "\u7F6E\u304F\u5834\u6240\u3092\u30BF\u30C3\u30D7",
  zoomMenu: "\u8868\u793A\u306E\u5927\u304D\u3055",
  zoomFit: "\u5E45\u306B\u5408\u308F\u305B\u308B",
  otherNotes: "\u4ED6\u306E\u30CE\u30FC\u30C8",
  addBlock: "\u3053\u3053\u306B\u7BB1\u3092\u8DB3\u3059",
  addColumn: "\u5217\u3092\u8DB3\u3057\u3066\u7BB1\u3092\u8FFD\u52A0",
  growBlock: "\u3053\u306E\u5411\u304D\u306B1\u30DE\u30B9\u5E83\u3052\u308B",
  shrinkBlock: "\u3053\u306E\u5411\u304D\u304B\u30891\u30DE\u30B9\u72ED\u3081\u308B",
  otherNotesDesc: "[[\u30EA\u30F3\u30AF]] \u3067\u66F8\u3044\u305F\u6982\u5FF5\u306B\u3064\u3044\u3066\u3001\u4ED6\u306E\u30CE\u30FC\u30C8\u306E concept map \u306B\u3042\u308B\u7DDA\u3082\u8868\u793A\u3059\u308B",
  copyLabel: "\u30B3\u30D4\u30FC",
  copyMenuDesc: "\u56F3\u3092\u3001AI \u306B\u6E21\u3059\u5F62\u3067\u30B3\u30D4\u30FC\u3059\u308B",
  copyForAI: "AI \u7528\u306B\u30B3\u30D4\u30FC\uFF08\u8AAD\u307F\u65B9\u306E\u8AAC\u660E\u3064\u304D\uFF09",
  copyJSON: "JSON \u3067\u30B3\u30D4\u30FC",
  copied: "\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F",
  saveSnippet: "\u30B9\u30CB\u30DA\u30C3\u30C8\u3068\u3057\u3066\u4FDD\u5B58\u2026",
  saveSnippetTitle: "\u30B9\u30CB\u30DA\u30C3\u30C8\u3068\u3057\u3066\u4FDD\u5B58",
  saveSnippetDesc: (folder) => `\u3053\u306E\u56F3\u306E\u7B87\u6761\u66F8\u304D\u3092\u300C${folder}\u300D\u30D5\u30A9\u30EB\u30C0\u306B\u30CE\u30FC\u30C8\u3068\u3057\u3066\u4FDD\u5B58\u3059\u308B\u3002\u4FDD\u5B58\u3057\u305F\u30B9\u30CB\u30DA\u30C3\u30C8\u306F + \u306E\u30E1\u30CB\u30E5\u30FC\u306E\u5148\u982D\u306B\u8868\u793A\u3055\u308C\u308B`,
  snippetName: "\u540D\u524D",
  save: "\u4FDD\u5B58",
  overwrite: "\u4E0A\u66F8\u304D",
  snippetExists: (name) => `\u30B9\u30CB\u30DA\u30C3\u30C8\u300C${name}\u300D\u306F\u3059\u3067\u306B\u3042\u308A\u307E\u3059\u3002\u4E0A\u66F8\u304D\u3057\u307E\u3059\u304B`,
  snippetSaved: (name) => `\u30B9\u30CB\u30DA\u30C3\u30C8\u300C${name}\u300D\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F`,
  settingSnippetFolder: "\u30B9\u30CB\u30DA\u30C3\u30C8\u306E\u30D5\u30A9\u30EB\u30C0",
  settingSnippetFolderDesc: "\u3053\u306E\u30D5\u30A9\u30EB\u30C0\u306E\u30CE\u30FC\u30C8\u3092\u3001+ \u306E\u30E1\u30CB\u30E5\u30FC\u3068\u300CInsert framework\u2026\u300D\u306E\u5148\u982D\u306B\u30B9\u30CB\u30DA\u30C3\u30C8\u3068\u3057\u3066\u8868\u793A\u3059\u308B\u3002\u56F3\u306E\u30B3\u30D4\u30FC\u306E\u30E1\u30CB\u30E5\u30FC\u306E\u300C\u30B9\u30CB\u30DA\u30C3\u30C8\u3068\u3057\u3066\u4FDD\u5B58\u300D\u3067\u3001\u3053\u3053\u306B\u30CE\u30FC\u30C8\u3092\u4F5C\u308B",
  kpiNeeded: (v) => `\u5FC5\u8981 ${v}`,
  fromNote: (path) => `${path.replace(/\.md$/, "")} \u304B\u3089\u3002\u62BC\u3059\u3068\u305D\u306E\u30CE\u30FC\u30C8\u3092\u958B\u304F`,
  backToBullets: "\u7B87\u6761\u66F8\u304D\u306B\u623B\u3059",
  bulletsShort: "\u7B87\u6761\u66F8\u304D",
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
    unusedLayout: "\u5217\u306E\u6570\u306F\u7BB1\u306E\u4F4D\u7F6E\u3067\u6C7A\u307E\u308B\u306E\u3067\u3001\u3053\u306E\u884C\u306F\u3082\u3046\u4F7F\u3063\u3066\u3044\u306A\u3044\u3002\u6D88\u3057\u3066\u3088\u3044",
    overlapBlock: "\u524D\u306E\u67A0\u3068\u5834\u6240\u304C\u91CD\u306A\u3063\u3066\u3044\u308B\u3002[\u884C, \u5217] \u3092\u78BA\u304B\u3081\u308B"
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
  canvasName: "Blank canvas",
  canvasDesc: "\u7BB1\u3092\u4E26\u3079\u308B\u3002\u7BB1\u306E\u540D\u524D\u306E\u672B\u5C3E\u306E [\u884C, \u5217] \u3067\u5834\u6240\u3092\u6C7A\u3081\u308B\uFF08\u4F8B\uFF1A[1-2, 2-3] \u306F1\u301C2\u884C\u76EE\u306E2\u301C3\u5217\u76EE\uFF09\u3002\u7A7A\u3044\u305F\u30DE\u30B9\u306E + \u3067\u7BB1\u3092\u8DB3\u3059",
  canvasRoot: "\u30C6\u30FC\u30DE",
  canvasChildren: ["A [1, 1]", "B [1, 2]", "C [1, 3]"],
  bmcName: "Business model canvas",
  bmcDesc: "9\u3064\u306E\u67A0\u3067\u3001\u4E8B\u696D\u306E\u4ED5\u7D44\u307F\u30921\u679A\u306B\u307E\u3068\u3081\u308B\u3002\u67A0\u306B\u5B50\u3092\u66F8\u304F\u3068\u3001\u4ED8\u7B8B\u306E\u3088\u3046\u306B\u4E26\u3076",
  bmcRoot: "\u30D3\u30B8\u30CD\u30B9\u30E2\u30C7\u30EB",
  bmcChildren: ["\u30AD\u30FC\u30D1\u30FC\u30C8\u30CA\u30FC [1-2, 1-2]", "- \u90E8\u54C1\u306E\u4ED5\u5165\u308C\u5148", "\u4E3B\u8981\u6D3B\u52D5 [1, 3-4]", "- \u958B\u767A", "\u30AD\u30FC\u30EA\u30BD\u30FC\u30B9 [2, 3-4]", "- \u6280\u8853\u8005", "\u4FA1\u5024\u63D0\u6848 [1-2, 5-6]", "- \u624B\u4F5C\u696D\u306E\u6642\u9593\u3092\u6E1B\u3089\u3059", "\u9867\u5BA2\u3068\u306E\u95A2\u4FC2 [1, 7-8]", "- \u30BB\u30EB\u30D5\u30B5\u30FC\u30D3\u30B9", "\u30C1\u30E3\u30CD\u30EB [2, 7-8]", "- Web \u30B5\u30A4\u30C8", "\u9867\u5BA2\u30BB\u30B0\u30E1\u30F3\u30C8 [1-2, 9-10]", "- \u4E2D\u5C0F\u4F01\u696D", "\u30B3\u30B9\u30C8\u69CB\u9020 [3, 1-5]", "- \u4EBA\u4EF6\u8CBB", "\u53CE\u76CA\u306E\u6D41\u308C [3, 6-10]", "- \u6708\u984D\u306E\u5229\u7528\u6599"],
  leanName: "Lean canvas",
  leanDesc: "\u8AB2\u984C\u3068\u89E3\u6C7A\u7B56\u304B\u3089\u59CB\u3081\u308B\u3001\u65B0\u3057\u3044\u4E8B\u696D\u306E\u305F\u3081\u306E9\u3064\u306E\u67A0",
  leanRoot: "\u65B0\u3057\u3044\u4E8B\u696D",
  leanChildren: ["\u8AB2\u984C [1-2, 1-2]", "\u30BD\u30EA\u30E5\u30FC\u30B7\u30E7\u30F3 [1, 3-4]", "\u4E3B\u8981\u6307\u6A19 [2, 3-4]", "\u72EC\u81EA\u306E\u4FA1\u5024\u63D0\u6848 [1-2, 5-6]", "\u5727\u5012\u7684\u306A\u512A\u4F4D\u6027 [1, 7-8]", "\u30C1\u30E3\u30CD\u30EB [2, 7-8]", "\u9867\u5BA2\u30BB\u30B0\u30E1\u30F3\u30C8 [1-2, 9-10]", "\u30B3\u30B9\u30C8\u69CB\u9020 [3, 1-5]", "\u53CE\u76CA\u306E\u6D41\u308C [3, 6-10]"],
  balanceSheetName: "Balance sheet",
  balanceSheetDesc: "\u5DE6\u306B\u8CC7\u7523\u3001\u53F3\u306B\u8CA0\u50B5\u3068\u7D14\u8CC7\u7523\u3002\u9805\u76EE\u306B [\u91D1\u984D] \u3092\u66F8\u304F\u3068\u3001\u67A0\u3054\u3068\u306E\u5408\u8A08\u3092\u51FA\u3059",
  balanceSheetRoot: "\u8CB8\u501F\u5BFE\u7167\u8868",
  balanceSheetChildren: ["\u8CC7\u7523 [1-2, 1]", "- \u73FE\u91D1 [300]", "- \u58F2\u639B\u91D1 [200]", "- \u8A2D\u5099 [500]", "\u8CA0\u50B5 [1, 2]", "- \u501F\u5165\u91D1 [400]", "- \u8CB7\u639B\u91D1 [100]", "\u7D14\u8CC7\u7523 [2, 2]", "- \u8CC7\u672C\u91D1 [300]", "- \u5229\u76CA\u5270\u4F59\u91D1 [200]"],
  kptName: "KPT",
  kptDesc: "\u3075\u308A\u304B\u3048\u308A\u3067\u3001\u7D9A\u3051\u308B\u3053\u3068\u30FB\u554F\u984C\u30FB\u6B21\u306B\u8A66\u3059\u3053\u3068\u3092\u5206\u3051\u308B",
  kptRoot: "\u3075\u308A\u304B\u3048\u308A",
  kptChildren: ["Keep [1, 1]", "- \u671D\u306E\u77ED\u3044\u6253\u3061\u5408\u308F\u305B", "Problem [2, 1]", "- \u30EC\u30D3\u30E5\u30FC\u304C\u9045\u308C\u308B", "Try [1-2, 2]", "- \u30EC\u30D3\u30E5\u30FC\u306E\u62C5\u5F53\u3092\u6C7A\u3081\u308B"],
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
  langEn: "English",
  langZhCN: "\u7B80\u4F53\u4E2D\u6587",
  langZhTW: "\u7E41\u9AD4\u4E2D\u6587",
  langKo: "\uD55C\uAD6D\uC5B4"
};
var en = {
  hintTree: "Tab child \xB7 Enter sibling \xB7 F2 rename \xB7 Del delete \xB7 Drag to move",
  hintGraph: "Tab add a link \xB7 Enter add next \xB7 F2 rename \xB7 Del delete \xB7 Drag to connect",
  hintMatrix: "Tab/Enter add item \xB7 F2 rename \xB7 Del delete \xB7 Drag to another quadrant \xB7 Shift+drag select several",
  hintVenn: "Tab/Enter add item \xB7 F2 rename \xB7 Del delete \xB7 Drag to another region \xB7 Shift+drag select several",
  hintPositioning: "Tab/Enter add point \xB7 F2 rename \xB7 Del delete \xB7 Drag to move a point \xB7 Shift+drag select several",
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
  actSelect: "Select",
  selectedCount: (n) => `${n} selected`,
  confirmDeleteSelected: (n) => `Delete the ${n} selected items with the items under them?`,
  pickMove: "Tap the new parent",
  pickConnect: "Tap the concept to connect to",
  pickQuadrant: "Tap the quadrant to move to",
  pickRegion: "Tap the region to move to",
  pickSpot: "Tap where to put it",
  zoomMenu: "Zoom",
  zoomFit: "Fit to width",
  otherNotes: "Other notes",
  addBlock: "Add a block here",
  addColumn: "Add a box in a new column",
  growBlock: "Grow one cell this way",
  shrinkBlock: "Shrink one cell from this side",
  otherNotesDesc: "Also show links from concept maps in other notes for concepts written as [[links]]",
  copyLabel: "Copy",
  copyMenuDesc: "Copy the diagram in a form to give to an AI",
  copyForAI: "Copy for AI (with how to read it)",
  copyJSON: "Copy as JSON",
  copied: "Copied",
  saveSnippet: "Save as snippet\u2026",
  saveSnippetTitle: "Save as snippet",
  saveSnippetDesc: (folder) => `Saves this diagram's bullets as a note in the "${folder}" folder. Saved snippets are listed first in the + menu.`,
  snippetName: "Name",
  save: "Save",
  overwrite: "Overwrite",
  snippetExists: (name) => `A snippet named "${name}" already exists. Overwrite it?`,
  snippetSaved: (name) => `Saved the snippet "${name}"`,
  settingSnippetFolder: "Snippet folder",
  settingSnippetFolderDesc: `Notes in this folder are listed as snippets at the top of the + menu and "Insert framework\u2026". "Save as snippet" in a diagram's copy menu creates a note here.`,
  kpiNeeded: (v) => `needs ${v}`,
  fromNote: (path) => `From ${path.replace(/\.md$/, "")}. Click to open it`,
  backToBullets: "Back to bullets",
  bulletsShort: "Bullets",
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
    unusedLayout: "this line is no longer used: the number of columns follows where the boxes sit. You can delete it",
    overlapBlock: "this block overlaps an earlier one. Check its [row, column]"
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
  canvasName: "Blank canvas",
  canvasDesc: "Lay out blocks. A block ending in [row, column] sits there ([1-2, 2-3] is rows 1\u20132, columns 2\u20133). Add a block with the + in an empty cell",
  canvasRoot: "Topic",
  canvasChildren: ["A [1, 1]", "B [1, 2]", "C [1, 3]"],
  bmcName: "Business model canvas",
  bmcDesc: "Lay out how a business works in nine blocks. Children of a block are shown like sticky notes",
  bmcRoot: "Business model",
  bmcChildren: ["Key partners [1-2, 1-2]", "- Parts suppliers", "Key activities [1, 3-4]", "- Development", "Key resources [2, 3-4]", "- Engineers", "Value propositions [1-2, 5-6]", "- Less manual work", "Customer relationships [1, 7-8]", "- Self-service", "Channels [2, 7-8]", "- Website", "Customer segments [1-2, 9-10]", "- Small businesses", "Cost structure [3, 1-5]", "- Salaries", "Revenue streams [3, 6-10]", "- Monthly subscription"],
  leanName: "Lean canvas",
  leanDesc: "Nine blocks for a new business, starting from the problem and the solution",
  leanRoot: "New business",
  leanChildren: ["Problem [1-2, 1-2]", "Solution [1, 3-4]", "Key metrics [2, 3-4]", "Unique value proposition [1-2, 5-6]", "Unfair advantage [1, 7-8]", "Channels [2, 7-8]", "Customer segments [1-2, 9-10]", "Cost structure [3, 1-5]", "Revenue streams [3, 6-10]"],
  balanceSheetName: "Balance sheet",
  balanceSheetDesc: "Assets on the left, liabilities and equity on the right. Put an [amount] in items to see each block's total",
  balanceSheetRoot: "Balance sheet",
  balanceSheetChildren: ["Assets [1-2, 1]", "- Cash [300]", "- Accounts receivable [200]", "- Equipment [500]", "Liabilities [1, 2]", "- Loans [400]", "- Accounts payable [100]", "Equity [2, 2]", "- Share capital [300]", "- Retained earnings [200]"],
  kptName: "KPT",
  kptDesc: "Sort a retrospective into what to keep, what went wrong and what to try next",
  kptRoot: "Retrospective",
  kptChildren: ["Keep [1, 1]", "- Short morning check-in", "Problem [2, 1]", "- Reviews are slow", "Try [1-2, 2]", "- Assign a reviewer"],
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
  langEn: "English",
  langZhCN: "\u7B80\u4F53\u4E2D\u6587",
  langZhTW: "\u7E41\u9AD4\u4E2D\u6587",
  langKo: "\uD55C\uAD6D\uC5B4"
};
var TABLE = { ja, en, "zh-CN": zhCN, "zh-TW": zhTW, ko };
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
  if (tool.kind === "issue-tree") {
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
        k.op && n.children.length ? `computed ${k.computed != null ? formatKpi(k.computed) : "unknown"}` : "",
        k.value == null && k.needed != null ? `needs ${formatKpi(k.needed)} to reach its parent's target` : ""
      ].filter(Boolean);
      return parts.join(", ");
    };
    data.values = [...m.items.values()].map((k) => ({
      line: L(k.node.line),
      text: k.text,
      op: k.op,
      written: k.written,
      computed: k.computed,
      needed: k.needed,
      mismatch: k.mismatch
    }));
    head.push("an item ends in a value, [number] or [n%]; a parent ending in [\xD7], [+], [\u2212] or [\xF7] is computed from its children in order (\u2212 and \xF7 take the first child minus or divided by the rest)");
    head.push(`root: ${show(tool.root) || "no value"}`);
    for (const n of m.unknown.filter((u) => m.items.get(u)?.written == null)) findings.push({ line: L(n.line), level: "warning", message: "cannot compute this item yet: a child has no value" });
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
    const where = (sl) => `row ${sl.row + 1}${sl.rowSpan > 1 ? `\u2013${sl.row + sl.rowSpan}` : ""}, column ${sl.col + 1}${sl.colSpan > 1 ? `\u2013${sl.col + sl.colSpan}` : ""}`;
    head.push(`${m.layout.cols} columns (the widest position written, or a plain grid)`);
    head.push("children are blocks; a block ending in [row, column] sits there (each a number or a range, such as [1-2, 2-3]), the others fill the next free cell; their children are notes inside the block; a [number] at the end of a note is added to the block total");
    data.blocks = m.blocks.map((b) => ({ line: L(b.node.line), text: label(b.node), slot: b.slot, total: b.total, items: b.node.children.map(toItem) }));
    const byNode = new Map(m.blocks.map((b) => [b.node, b]));
    tag = (n) => {
      const b = byNode.get(n);
      return b ? `${where(b.slot)}${b.total != null ? `, total ${formatKpi(b.total)}` : ""}` : "unused layout line";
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
