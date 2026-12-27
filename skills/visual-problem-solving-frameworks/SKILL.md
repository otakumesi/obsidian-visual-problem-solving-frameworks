---
name: visual-problem-solving-frameworks
description: Use while writing or revising notes in an Obsidian vault that has the Visual Problem-Solving Frameworks plugin, to add a small diagram where a structure would help the reader think, and whenever the user asks for, or a note already has, one of its diagrams. The plugin draws bullet lists tagged #diagram/<kind> (the prefix can be changed) as an issue tree, 5 whys, argument map, KPI tree, fishbone (Ishikawa), funnel (marketing funnel, AARRR), pyramid (Maslow's hierarchy), concentric circles (circle of control, golden circle), cycle (PDCA, OODA), stages (a row of chevrons), concept map, causal loop diagram, 2×2 matrix (Eisenhower, impact–effort, SWOT, Ansoff), Venn diagram (3C analysis), positioning map (stakeholder map, risk map, growth–share matrix / PPM) or canvas (business model canvas, lean canvas, balance sheet, KPT retrospective). Also use it to read, summarize, critique, fix or extend such a diagram, even if the user doesn't name the plugin.
---

# Visual Problem-Solving Frameworks

The plugin turns an ordinary Markdown bullet list into a diagram. The bullets are the only source: the picture is drawn from them, and every edit made in the diagram is written back to the bullets. So to make or change a diagram, you write bullets, and to read one, you read bullets. You never produce an image or any other file.

A list becomes a diagram when its top item (the **root**) carries a kind tag. Everything indented under the root belongs to the diagram:

```
- Why did sales drop? #diagram/issue-tree
	- Fewer customers
		- Fewer new customers
	- Lower spend per customer
```

## When to draw one

A diagram is a means, not the goal. Most of the time you are writing or revising a note, and a diagram is worth adding only where it makes the note easier to think with. Draw one when the user asks for one, or when a passage you are writing has one of the shapes in the table below, which sentences hide. The diagram then carries the structure, and the text around it says what to conclude from it.

Don't add one when the point is a single line of reasoning that reads well as sentences, when it would hold only two or three items, or to text that isn't the user's own writing (clipped articles, quotes, comments from others). Adding a diagram changes the user's note, so unless they asked, add one only inside the text you are writing for them in this task, and say in your reply that you added it. If you are unsure whether they want it, offer it instead.

Use the plugin's tags only where the plugin is in use: the vault has `.obsidian/plugins/visual-problem-solving-frameworks/`, or its notes already have such tags. Elsewhere the tag draws nothing, so write a plain list.

When you add one to a piece of writing:

- Put it next to the paragraph it supports, not in a separate section at the end.
- Keep the conclusion in the text. Anyone reading the plain Markdown, in another app or as an agent, sees only the bullets.
- Keep it small, about 5 to 15 items. A bigger one is usually two diagrams, or a note of its own.
- Write items as short labels, not sentences. The reasoning belongs in the text.
- Draw one diagram for one point.

## Choosing the kind

| The question | Kind (tag) | Shape | Children of the root | Deeper levels |
|---|---|---|---|---|
| What are the parts of this question? Why did it happen? Should we do it, for and against? | `issue-tree` | tree, left to right | Parts of the question, candidate answers, or reasons and objections | Break each part down further |
| How does this metric break down, and what does it add up to? | `kpi-tree` | tree, left to right, with values computed upward | Drivers of the root metric, each ending in a value or an operator | Drivers of each driver |
| What causes this effect, by kind of cause? | `fishbone` | Ishikawa diagram, the root is the head | Bones (cause categories), alternating above and below the spine | Causes along the bone, then causes of causes |
| Where do we lose people or items between stages? | `funnel` | stages from wide to narrow | Stages, top to bottom | Notes shown beside the stage |
| Which levels build on which, from a broad base to a narrow top? | `pyramid` | stacked levels, narrow at the top | Levels, from the top down to the base | Notes shown beside the level |
| What can I control, what can I influence, what can I only watch? | `circles` | concentric circles | Rings, from the innermost out | Items placed inside the ring |
| What repeats, in what order? | `cycle` | steps around a circle, the root in the middle | Steps, clockwise from the top; the last leads back to the first | Notes outside the step |
| What are the stages, in order, from start to finish? | `stages` | chevrons in a row, left to right | Stages, in order | Items listed under the stage |
| How do these things affect each other? Is there feedback? | `concept-map` | network of concepts | One link (or concept) per line | Optional: a line under a concept links from it |
| How do these options sort on two criteria? | `matrix` | 2×2 grid | Optional axes, then exactly four quadrants | Items inside the quadrant |
| What do these two or three things share, and what is only in one? | `venn` | two or three overlapping circles | Two or three sets, and overlaps written `A && B` | Items in that region |
| Where does each item stand on two measures I can score? | `positioning` | points on two axes | Optional axes, up to four corner names, and points written `name [x, y]` | Not drawn |
| What goes in each part of a fixed template, such as a business model? | `canvas` | blocks on a grid | Blocks, each optionally ending in `[row, column]` | Notes inside the block |

Some frameworks are drawn through another kind: 5 whys and argument maps are issue trees, causal loop diagrams are concept maps, Eisenhower, impact–effort and SWOT are 2×2 matrices, a 3C analysis is a Venn diagram of customer, competitor and company, where the customer-and-company overlap is what customers want that competitors don't offer, an OODA loop is a cycle, the marketing funnel and AARRR are funnels, the golden circle is concentric circles, the Ansoff matrix is a 2×2 matrix, stakeholder maps, risk maps and the growth–share matrix (PPM) are positioning maps, and the business model canvas, lean canvas, balance sheet and KPT retrospective are canvases. Use a 2×2 matrix to sort items into four groups by judgment, and a positioning map when each item has a score on both axes.

## How to work

1. **Run the checker on the note first** (see "Check your work"). Its first line gives the tag prefix and the hidden prefixes from the vault's plugin settings, and it lists the diagrams already in the note with each item's role. If you can't run it, read `<vault>/.obsidian/plugins/visual-problem-solving-frameworks/data.json`: `tagBase` is the prefix (`diagram` if unset), and `hiddenPrefixes` are the hidden prefixes. Failing that, copy the prefix from the user's existing diagrams.
2. **Write or change the bullets**, following the rules below.
3. **Run the checker again** and fix what it reports.

## Rules for every kind

- **The tag.** It is `#<prefix>/<kind>`, such as `#diagram/matrix`, or `#map/matrix` if the user changed the prefix to `map`. Put it at the end of the root's text, with nothing after it, not even a period. The rest of the root's text is the diagram's title.
- **The root** is a bullet item (`- `, `* `, `+ `, `1. ` or a checkbox `- [ ] `). A tag on a heading or a plain paragraph draws nothing. The root may sit inside an ordinary list, but not inside another diagram: a tagged item inside a diagram is drawn as an ordinary item.
- **Indentation.** Follow the note's own indentation. In a new note, indent each level by one tab, which is Obsidian's default. Don't mix tabs and spaces within one diagram: levels are worked out from the indentation width, so a tab under a 2-space item lands a level too deep.
- **One item per line.** A line under the root that is not a bullet is skipped, so don't put plain text inside a diagram.
- **Where it ends.** The diagram ends at the first non-blank line indented no deeper than the root. Blank lines don't end it, so put a paragraph or a heading between two diagrams.
- **Brackets.** The plugin reads `(+)`, `(-)` and `(label)` with ASCII or full-width brackets, `（＋）` and `（－）` included, so leave the user's full-width brackets as they are. In new lines, use ASCII brackets: that is what the plugin writes.
- **Hidden items.** The settings may list prefixes (`hiddenPrefixes`) for items kept out of the picture, such as `💬` for comments from people or tools. Such an item and everything under it stays in the note but is not drawn. Don't delete, reword or merge these items: they belong to someone else. When you move their parent, move them with it.
- Keep block IDs at the end of lines (`^abc123`): other notes link to them.
- `[[Links]]` are fine anywhere and are drawn as their text.
- A diagram inside a code block is not drawn in reading view.

## Writing each kind

### Issue tree, 5 whys and argument map

Make the root a question, or a claim for an argument map. Make each level split its parent into parts that don't overlap and that together cover it, so that the tree answers the root. For a 5 whys, nest each "why?" one level under the previous answer.

For an argument map, start an item with `(+)` for a reason or `(-)` for an objection. Each one argues about its direct parent: a `(-)` under an objection is a rebuttal of that objection. An objection that works against the main claim, whether it attacks the claim itself or one of its reasons, is **unanswered** while it has no `(-)` under it, and the plugin lists every such objection in a bar above the diagram. A rebuttal argues for the claim, so it is never listed itself. Keep the `(+)` or `(-)` at the very start of the item when you reword it.

```
- We should move to a four-day week #diagram/issue-tree
	- (+) Productivity went up in trials
		- (-) Only in some industries
	- (-) Customer support gets thinner
		- (-) Shifts can cover it
```

### Fishbone

The root is the effect (the problem). Its children are categories of cause, such as People, Methods, Tools, Materials, Environment and Measurement. Put specific causes under the category, and deeper reasons under those.

### Funnel

Each child of the root is one stage. Write each stage's count in square brackets (`Kept after abstracts [120]`): the plugin shows the share kept from the previous stage, and draws the count without the brackets. Write counts, not percentages. A number without brackets, such as a year, is only part of the stage name and is never read as a count. When an existing funnel still writes bare counts at the end of its stages (versions before 0.4.2 read those), it shows no shares until you put them in brackets.

### Concentric circles and cycle

For circles, the first child is the innermost ring (for example, what you control) and the last the outermost (what you can only watch). For a cycle, the children are the steps in order. Three to eight steps reads well. The OODA preset is Observe, Orient, Decide, Act. Use a cycle only when the last step really leads back to the first; a sequence that ends is drawn as stages.

### KPI tree

Each item ends in its value in square brackets, `[6,000]` or `[2%]`. A parent ends in an operator instead, `[×]`, `[+]`, `[−]` or `[÷]` (`[*]`, `[x]`, `[-]` and `[/]` also work), and the plugin computes it from its children in the order written: `[−]` and `[÷]` take the first child and subtract or divide by the rest, so write the minuend or the numerator first. Put nothing after the brackets on the same line, since the value must end the line.

Leave the parent's own value out unless it is a figure to compare or a target to break down. Write it before the operator in the same brackets, `[18,000,000 ×]` (two brackets, `[18,000,000] [×]`, also work). Until every child has a value, the parent shows the value written, and when only one child lacks a value, that child shows the value it needs to reach it. The needed value passes on down: if that child is a parent with only an operator, and only one of its own children lacks a value, that grandchild shows what it needs. So write the target once, at the top, and leave the parents under it without values. Once all children have values, a written value that differs from the computed one by more than 1% is reported as a problem. A value after `=`, as in `[=1,500,000 ×]`, is only a note of the computed value: the plugin ignores it, so it never causes a problem.

```
- Revenue [×] #diagram/kpi-tree
  - Customers [+]
    - New [120]
    - Returning [380]
  - Average order value [3,000]
```

The checker prints each item's written and computed value, and warns when a parent cannot be computed because a child has no value.

Use a KPI tree when the numbers are known or estimated; for a breakdown without numbers, use an issue tree.

### Pyramid

The first child is the narrow top and the last the wide base, as in Maslow's hierarchy (the template). Use it when each level rests on the ones below; for stages that narrow down by count, use a funnel. Keep level names short, since the top level is the narrowest.

### Stages

Each child of the root is one stage, drawn as a chevron from left to right; its children are listed under it. Keep stage names short (one to three words) and use three to seven stages, so the row fits on a phone.

### Concept map and causal loop diagram

Write one link per line, with a verb or short phrase as the label. The root's text matters: if the root has text, the root is itself a concept, and every top-level line without its own source (a bare concept or `-> X`) links from it. For a map that is just a set of links, leave the root without text (`- #diagram/concept-map`).

```
- #diagram/concept-map
	- Photosynthesis - (makes) -> Oxygen
	- Respiration - (uses) -> Oxygen
	- Plant -> Sunlight
	- Predator <- (eats) - Prey
	- Cat <- (likes) -> Dog
	- Sea - (borders) - Land
	- Water
		- (contains) -> Oxygen
```

- **A labeled link** is `A - (label) -> B`, with spaces around the dashes and the arrow. `->` points forward, `<-` on the left points back, `<- (...) ->` means both ways, and `- (...) -` means no direction.
- **An unlabeled link** is `A -> B`, `A <- B`, `A <-> B` or `A -- B`.
- `→ ← ↔ —` and `-->` also work as arrows. Leave them as they are in existing notes.
- **A concept on its own** is a line with no arrow. A line under a concept may leave out where the link starts, and the link then starts at that concept: `- (contains) -> Oxygen` under `- Water`. A bare `- Oxygen` under `- Water` is an unlabeled link.
- **The same name is the same concept.** Names are compared ignoring case and Unicode width, so `Oxygen` on two lines is one node with two links. To rename a concept, change it on every line where it appears.
- **Concepts shared across notes:** write a concept as a whole link, `[[Oxygen]]`, and it is the same concept in every concept map that links to that note.

For a causal loop diagram, name each concept as an amount that can rise or fall ("Coffee intake", "Sleep quality"), not as an event ("drinks coffee"). Label a link `(+)` when the two move in the same direction and `(-)` when they move in opposite directions. A loop with an even number of `-` links is reinforcing (R); an odd number is balancing (B). The plugin finds the loops and badges them R1, B1 and so on, or ↻ when a link in the loop has no sign.

A line the plugin can't read as a link becomes one concept with the whole text as its name.

Read the checker's list of links and make sure each line came out as the link you meant.

### 2×2 matrix (Eisenhower, impact–effort, SWOT)

```
- Tasks #diagram/matrix
	- x: Urgent → Not urgent
	- y: Important → Not important
	- Do
		- Finish the poster
	- Schedule
	- Delegate
	- Delete
```

- Pick two axes that are independent of each other, so all four quadrants can hold something.
- The `x:` and `y:` lines are optional axis names: `x: left → right` and `y: top → bottom`.
- **The other children are the quadrants, in this order: top left, top right, bottom left, bottom right.** The position comes only from the order, so check that each quadrant matches the axes (above, the urgent and important quadrant comes first).
- There are exactly four quadrants. A fifth is not drawn, and a missing one is drawn empty. Give every quadrant a name: a bare `-` with nothing after it is not a bullet, so it is skipped and the later quadrants move up.
- Items go one level under their quadrant.

Presets: Eisenhower (urgent and important), impact–effort (`x: Low effort → High effort`, `y: High impact → Low impact`; Quick wins, Major projects, Fill-ins, Thankless tasks) and SWOT (`x: Helpful → Harmful`, `y: Internal → External`; Strengths, Weaknesses, Opportunities, Threats).

### Venn diagram

```
- Job offers #diagram/venn
	- Company A
		- Higher pay
	- Company B
		- Remote work
	- Company A && Company B
		- Room to decide
```

- **Each child of the root is a region, and items go one level under the region they belong to.** A set's own items are the ones in that set only.
- Write an overlap as the set names joined by ` && `, with spaces around it (`∩` and full-width `＆＆` also work): `A && B`, or `A && B && C` for the middle of three. The names must match the sets exactly, apart from case. A single `&` or `＆`, as in `R&D` or `Research ＆ Development`, is part of the name. A set name that contains ` && ` or ` ∩ ` still works: overlaps are matched against the set names first. Avoid giving two sets the same name; the diagram reports it.
- Use two or three sets. A fourth is not drawn, and an overlap that names something other than two or three of the sets is not drawn either; both are reported as problems.
- Write each item once, in the one region it belongs to, not under every set that contains it.
- An overlap with nothing in it needs no bullet. Renaming a set in the diagram also renames it in the overlaps.

### Positioning map (stakeholder map, risk map, growth–share matrix)

```
- Stakeholders #diagram/positioning
	- x: Interest low → high [0, 10]
	- y: Power low → high [0, 10]
	- Keep satisfied
	- Manage closely
	- Monitor
	- Keep informed
	- Sponsor [8, 9]
	- Finance [3, 7]
	- Team lead [9, 4]
```

- **A point is a child of the root ending in `[x, y]`.** Larger x is further right and larger y is higher. A third number, `[x, y, size]`, draws the point as a circle whose area follows it (sales in a growth–share matrix); give it to every point or to none.
- The `x:` and `y:` lines are optional axis names. A range in square brackets at their end, `[from, to]`, fixes the axis: `from` is the left or bottom end, so `[2, 0]` puts the high values on the left. Without one, the axis runs from 0 (or a round number below the smallest value) to a round number above the largest. The plot is split at the middle of each range.
- **Children without `[x, y]` are corner names, in the order top left, top right, bottom left, bottom right** (as in a 2×2 matrix). A fifth one is reported as a problem: it usually means a point is missing its numbers.
- A point outside a written range is drawn at the edge and reported. Items under a point are not drawn.
- The numbers are your scores: say in the note what they mean (for example, a 0–10 judgment) when it isn't obvious.

Presets: stakeholder map (above), risk map (`x: Likelihood low → high [1, 5]`, `y: Impact low → high [1, 5]`) and growth–share matrix (`x: Relative market share high → low [2, 0]`, `y: Market growth % low → high [0, 20]`; Stars, Question marks, Cash cows, Dogs; points with sales as the size).

### Canvas (business model canvas, lean canvas, balance sheet, KPT)

```
- Retrospective #diagram/canvas
	- Keep [1, 1]
		- Short morning check-in
	- Problem [2, 1]
		- Reviews are slow
	- Try [1-2, 2]
		- Assign a reviewer
```

- **Each child of the root is a block, and its children are the notes inside it**, drawn like sticky notes. Deeper levels are drawn as smaller notes in the same block.
- **A block ending in `[row, column]` sits there**, counting from 1 at the top left. Each part is a number or a range: `[1-2, 3-4]` spans rows 1 and 2 and columns 3 and 4.
- A block without a position takes the next free cell after the block before it, left to right, then the next row. When no block has a position, the grid is as many columns as blocks up to three, two columns for four blocks, and three for more. Give every block a position, or none: a mix is hard to predict.
- The canvas is as wide as its right-most block; there is no column count to set. Gaps are fine and stay empty. Two blocks on the same cell are reported as a problem.
- A note ending in a number in square brackets, `Cash [300]`, adds to its block's total, shown in the block's header. Only the block's direct notes are added.
- When the user moves or resizes a block in the diagram, the plugin writes a position on every block. A `layout:` line from an early test version is no longer read; it is reported, and can be deleted.

Presets: business model canvas (`Key partners [1-2, 1-2]`, `Key activities [1, 3-4]`, `Key resources [2, 3-4]`, `Value propositions [1-2, 5-6]`, `Customer relationships [1, 7-8]`, `Channels [2, 7-8]`, `Customer segments [1-2, 9-10]`, `Cost structure [3, 1-5]`, `Revenue streams [3, 6-10]`), lean canvas (the same grid with Problem, Solution, Key metrics, Unique value proposition, Unfair advantage, Channels, Customer segments, Cost structure, Revenue streams), balance sheet (`Assets [1-2, 1]`, `Liabilities [1, 2]`, `Equity [2, 2]`, with amounts so each block shows its total) and KPT (above).

## Reading and critiquing a diagram

Read the bullets with the shape in mind, not as a plain list: the level of an item and its order carry the meaning (a matrix item's position, a funnel's stage order, a cycle's direction).

The checker prints each item's role, such as `[bone 2, below]`, `[stage 3, keeps 21% of stage 2]`, `[top right]` or `[only Company A]`, the links and loops of a concept map, and the unanswered objections of an argument map.

Useful questions for a critique: in an issue tree, do the children of each item overlap or leave something out? In an argument map, which objections are unanswered? In a causal loop diagram, which loops reinforce and which balance, and is every link signed? In a funnel, where is the biggest drop?

## Editing an existing diagram

Change only the lines you need to. The note may have links to block IDs, hidden comments and the user's own wording. Don't rewrite the whole list to change one item.

## Check your work

The checker parses a note with the plugin's own code, so what it reports is what the plugin draws. It is in the `scripts` folder next to this SKILL.md and needs only Node.js 18 or later:

```
node <folder of this SKILL.md>/scripts/check.mjs path/to/note.md
```

It finds the vault's plugin settings by looking upward from the note. Override them with `--tag-base map`, `--hide 💬` or `--settings <path to data.json>`. To check text before writing it, pass `-` and send the text on standard input; settings are then looked up from the current folder, so run it inside the vault or pass `--settings`. `--json` gives structured output, described in `references/checker-json.md`.

The exit code is 0 when there is nothing to fix and 1 when it found problems or warnings:

- **problem**: lines the plugin itself flags above the diagram (a link it can't read, an arrow with nothing at one end, a fifth quadrant, two canvas blocks on the same cell).
- **warning**: things the plugin accepts silently but that are probably mistakes: an unknown kind such as `#diagram/isue-tree`, a tag on a line that is not a bullet, a tag with something stuck to its end, a tag with the default prefix in a vault that uses another one, a tagged item inside another diagram, a plain-text line inside a diagram, mixed tabs and spaces, a concept whose name looks like a broken link, a missing quadrant, or a tree diagram with nothing under it.

It can't know what you meant, so it doesn't replace reading its output. If Node.js isn't available, check the rules above by hand.
