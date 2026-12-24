// tools/check.ts
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

// src/core/outline.ts
var KINDS = {
  "issue-tree": { family: "tree", name: "Issue tree" },
  "logic-tree": { family: "tree", name: "Logic tree" },
  "fishbone": { family: "tree", name: "Fishbone" },
  "funnel": { family: "tree", name: "Funnel" },
  "circles": { family: "tree", name: "Concentric circles" },
  "cycle": { family: "tree", name: "Cycle" },
  "concept-map": { family: "graph", name: "Concept map" },
  "matrix": { family: "matrix", name: "2\xD72 matrix" },
  "venn": { family: "venn", name: "Venn diagram" }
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
function indentWidth(s) {
  let w = 0;
  for (const c of s) w += c === "	" ? TAB_WIDTH - w % TAB_WIDTH : 1;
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
function toNumber(s) {
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}
function stageNumber(text) {
  const counts = [...displayText(text).matchAll(COUNT_RE_G)];
  return counts.length ? toNumber(counts[counts.length - 1][1]) : null;
}
function bareCountStages(tool) {
  const stages = tool.root.children;
  if (stages.some((s) => stageNumber(s.content) != null)) return [];
  const bare = stages.filter((s) => /\d$/.test(displayText(s.content)));
  return bare.length >= 2 ? bare : [];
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
    const s = order.get(start.key);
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
        if (onPath.has(to) || order.get(to) < s) continue;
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
  sets.forEach((s, i) => {
    const k = setKey(s.content);
    if (!k) return;
    const list = index.get(k);
    if (list) {
      list.push(i);
      dup.push(s);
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

// src/core/problems.ts
function buildProblems(tool) {
  const fam = familyOf(tool.kind);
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
  if (tool.kind === "funnel") return bareCountStages(tool).map((n) => ({ line: n.line, kind: "bareCount" }));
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
  zoomOut: "\u7E2E\u5C0F",
  zoomReset: "\u5143\u306E\u30B5\u30A4\u30BA",
  zoomIn: "\u62E1\u5927",
  otherNotes: "\u4ED6\u306E\u30CE\u30FC\u30C8",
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
    bareCount: "\u6BB5\u306E\u6570\u306F [1000] \u306E\u3088\u3046\u306B\u89D2\u62EC\u5F27\u3067\u56F2\u3080\u3002\u62EC\u5F27\u306E\u306A\u3044\u6570\u306F\u540D\u524D\u306E\u4E00\u90E8\u3068\u3057\u3066\u6271\u3044\u3001\u901A\u904E\u7387\u3092\u51FA\u3057\u3066\u3044\u307E\u305B\u3093"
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
  zoomOut: "Zoom out",
  zoomReset: "Actual size",
  zoomIn: "Zoom in",
  otherNotes: "Other notes",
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
    bareCount: "write a stage's count in square brackets, like [1000]. A number without brackets is part of the name, so no share is shown"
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
var say = (s) => process.stdout.write(`${s}
`);
var warn = (s) => process.stderr.write(`${s}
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
      sets: m.sets.map((s) => ({ line: L(s.line), text: label(s) })),
      regions: m.regions.map((r) => ({ sets: r.sets.map(name), lines: r.nodes.map((n) => L(n.line)), items: r.items.map(toItem) }))
    },
    findings
  };
}
function describe(tool, parsed) {
  const fam = KINDS[tool.kind].family;
  const part = fam === "graph" ? describeGraph(tool) : fam === "matrix" ? describeMatrix(tool) : fam === "venn" ? describeVenn(tool) : describeTree(tool);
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
  const s = readSettings(from);
  setTagBase(opts.tagBase ?? s.tagBase ?? "diagram");
  setHiddenPrefixes([...s.hiddenPrefixes ?? [], ...opts.hide]);
  const text = readFileSync(file === "-" ? 0 : file, "utf8");
  const lines = text.split(/\r?\n/);
  const { parsed, tools } = findTools(lines);
  return {
    file: file === "-" ? "(stdin)" : file,
    settings: { tagBase: getTagBase(), hiddenPrefixes: [...s.hiddenPrefixes ?? [], ...opts.hide], from },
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
