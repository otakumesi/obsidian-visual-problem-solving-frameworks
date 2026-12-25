# Checker JSON output

With `--json` the checker prints an array with one object per file. Line numbers count from 1. Hidden items are left out of the items, as they are from the picture.

- `file`, and `settings`: `tagBase`, `hiddenPrefixes`, and `from` (the settings file it read, or `null`).
- `findings`: lines outside any one diagram, such as a misspelled kind or a tag on a heading. Each finding is `{ line, level, message }`, with `level` either `"problem"` or `"warning"`.
- `diagrams`: one object per diagram, with `line` (the root's line), `kind` (such as `"issue-tree"`), `name`, `title` (the root's text without the tag), `outline` (the text report's lines), `findings`, and `data`, which depends on the kind:

| Kind | `data` |
|---|---|
| issue-tree, kpi-tree, fishbone, funnel, pyramid, circles, cycle, stages | `items`: the root's children as `{ line, text, children }`, nested |
| issue-tree | also `unansweredObjections`: `{ line, text }` |
| kpi-tree | also `values`: `{ line, text, op, written, computed, needed, mismatch }` for every item, where `op` is `"×"`, `"+"`, `"−"`, `"÷"` or `null`, `written` is the number in the item (`0.02` for `[2%]`) or `null`, `computed` is the value worked out from the children, or `null`, and `needed` is the value this item needs for its parent to reach the parent's written target, or `null` |
| funnel | also `stages`: `{ line, text, keptFromPrevious }`, where `keptFromPrevious` is a fraction such as `0.21`, or `null` when there is no number to compare |
| concept-map | `concepts`: `{ text, lines, isRoot }`; `links`: `{ from, to, label, dir, sign, line }`, where `dir` is `"forward"`, `"both"` or `"none"` (a `<-` link is turned around to point forward) and `sign` is `"+"`, `"-"` or `null`; `loops`: `{ name, polarity, concepts }`, where `polarity` is `"R"`, `"B"` or `null` |
| matrix | `x` and `y`: the axis text or `null`; `quadrants`: four entries in the order top left, top right, bottom left, bottom right, each `{ position, line, text, children }`, or `null` when that quadrant is missing |
| venn | `sets`: `{ line, text }` for the two or three drawn sets; `regions`: one entry per region, single sets first, each `{ sets, lines, items }`, where `sets` are the set names, `lines` the bullets that hold the region (empty for an overlap with no bullet yet) and `items` the items in it |
| positioning | `x` and `y`: the axis names or `null`; `rangeX` and `rangeY`: `{ from, to }`, the written range or the one chosen from the points; `corners`: four entries in the order top left, top right, bottom left, bottom right, each `{ position, line, text }` or `null`; `points`: `{ line, text, x, y, size }`, where `size` is `null` when not written |
