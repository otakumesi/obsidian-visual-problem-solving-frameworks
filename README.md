# Visual Problem-Solving Frameworks (Obsidian plugin)

English | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [한국어](README.ko.md)

An Obsidian plugin that turns a bullet list into a diagram, right in your note. Add a tag such as `#diagram/issue-tree` to a bullet, and it becomes an issue tree, KPI tree, fishbone, 2×2 matrix, positioning map, Venn diagram, canvas (such as a business model canvas), stages, funnel, cycle, pyramid, concentric circles or concept map (which also makes causal loop diagrams).

You can edit a diagram by clicking and typing, and every edit is written back to the bullets. The bullets stay the source of truth: nothing else is saved in your note, so without the plugin it still reads as an ordinary list.

![Typing bullets draws the diagram beside them, and adding items in the diagram adds bullets](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo.gif)

Works on desktop and mobile (Obsidian 1.13 or later). Install it from [the community plugin directory](https://community.obsidian.md/plugins/visual-problem-solving-frameworks), or in Obsidian under Settings → Community plugins → Browse by searching for "Visual Problem-Solving Frameworks".

## Diagrams

### Break things down

**Issue tree** that breaks a question into parts: `(+)` marks a reason and `(-)` an objection, and any objection nobody has answered yet is listed above the diagram

```
- Launch in Japan? #diagram/issue-tree
  - (+) Strong demand in user surveys
    - (-) The sample was small
      - (-) A larger study agreed
  - (+) A local partner is ready
  - (-) Localization costs are high
  - (-) Strict data rules
    - (-) We already meet them
```

![Issue tree](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/issue-tree.png)

**KPI tree** that computes each parent from its children: `[×]` multiplies them and `[+]` adds them up

```
- Revenue [×] #diagram/kpi-tree
  - Customers [+]
    - New [×]
      - Visits [6,000]
      - Conversion rate [2%]
    - Returning [380]
  - Average order value [3,000]
```

![KPI tree](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/kpi-tree.png)

**Fishbone**

```
- Late deliveries #diagram/fishbone
  - People
    - New drivers
      - Short training
  - Process
    - Manual route planning
  - Equipment
    - Old trucks
  - Environment
    - Traffic at peak hours
```

![Fishbone](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/fishbone.png)

### Compare and place

**2×2 matrix** (Eisenhower)

```
- This week #diagram/matrix
  - x: Urgent → Not urgent
  - y: Important → Not important
  - Do
    - Fix the payment bug
    - Reply to the investor
  - Schedule
    - Plan the Q3 roadmap
    - Write the hiring guide
  - Delegate
    - Book the venue
  - Delete
    - Reformat old slides
```

![2×2 matrix](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/matrix.png)

**Positioning map** as a growth–share matrix (PPM): each point is written `name [x, y]`, and a third number sets the size of its circle

```
- Product portfolio #diagram/positioning
  - x: Relative market share high → low [2, 0]
  - y: Market growth % low → high [0, 20]
  - Stars
  - Question marks
  - Cash cows
  - Dogs
  - Product A [1.5, 15, 300]
  - Product B [0.4, 12, 80]
  - Product C [1.2, 4, 500]
  - Product D [0.5, 6, 60]
```

![Positioning map](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/positioning.png)

**Venn diagram** comparing two options: items under both sets go in the overlap

```
- Job offers #diagram/venn
  - Company A
    - Higher pay
    - Near home
  - Company B
    - Remote work
    - Four-day week
  - Company A && Company B
    - Great product
    - Good team
```

![Venn diagram](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/venn.png)

**Canvas** as a business model canvas: each block ends in where it sits, `[row, column]`, and a range such as `[1-2, 5-6]` spans several cells. Amounts in square brackets add up to the block's total

```
- Coffee subscription #diagram/canvas
  - Key partners [1-2, 1-2]
    - Local roasters
    - Delivery service
  - Key activities [1, 3-4]
    - Picking beans
  - Key resources [2, 3-4]
    - Roaster network
  - Value propositions [1-2, 5-6]
    - Fresh beans every month
    - No need to choose
  - Customer relationships [1, 7-8]
    - Taste survey
  - Channels [2, 7-8]
    - Website
    - Social media
  - Customer segments [1-2, 9-10]
    - Home coffee fans
  - Cost structure [3, 1-5]
    - Beans [1,200]
    - Shipping [600]
  - Revenue streams [3, 6-10]
    - Monthly plan [2,400]
    - Gift boxes [300]
```

![Canvas](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/canvas.png)

### Steps and flow

**Stages** in order, from left to right

```
- Hiring #diagram/stages
  - Apply
    - Online form
  - Screen
    - Résumé review
  - Interview
    - Two rounds
  - Offer
```

![Stages](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/stages.png)

**Funnel** showing how many make it from each stage to the next

```
- Signup funnel #diagram/funnel
  - Visited the site [10000]
  - Started signing up [1800]
  - Finished signing up [900]
  - Active after a week [400]
```

![Funnel](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/funnel.png)

### Layers

**Pyramid** with levels from a narrow top to a wide base

```
- Maslow's hierarchy of needs #diagram/pyramid
  - Self-actualization
  - Esteem
    - Respect from others
  - Love and belonging
  - Safety
  - Physiological needs
```

![Pyramid](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/pyramid.png)

### Connections

**Concept map** as a causal loop diagram: R marks a reinforcing loop, B a balancing loop

```
- #diagram/concept-map
  - Customers - (+) -> Word of mouth
  - Word of mouth - (+) -> Customers
  - Customers - (+) -> Support load
  - Support load - (-) -> Service quality
  - Service quality - (+) -> Customers
```

![Concept map](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/concept-map.png)

## Syntax

```
- Why did sales drop? #diagram/issue-tree
  - Fewer customers
    - Fewer new customers
  - Lower spend per customer

- Revenue [×] #diagram/kpi-tree
  - Customers [+]
    - New [120]
    - Returning [380]
  - Average order value [3,000]

- Revenue [1,800,000 ×] #diagram/kpi-tree  ← a target written before the operator
  - Customers [500]
  - Average order value             ← the one child without a value shows what it needs (3,600)

- Sales dropped #diagram/fishbone  ← a fishbone (Ishikawa) diagram: the root is the head
  - People                     ← children are the bones, alternating above and below
    - Many new staff         ← grandchildren are causes along the bone
      - Training once a year  ← deeper items hang under their cause
  - Methods
  - Tools

- Tasks #diagram/matrix
  - x: Urgent → Not urgent ← axis names (optional)
  - y: Important → Not important
  - Do                     ← the first four other children are the quadrants:
    - Finish the poster  ←   top left, top right, bottom left, bottom right
  - Schedule
  - Delegate
  - Delete

- Stakeholders #diagram/positioning  ← axis names (optional) may end in a range [from, to]
  - x: Interest low → high [0, 10]
  - y: Power low → high [0, 10]
  - Keep satisfied         ← children without numbers name the corners:
  - Manage closely         ←   top left, top right, bottom left, bottom right
  - Monitor
  - Keep informed          ← below: points at [x, y]; a third number sets the circle size
  - Sponsor [8, 9]
  - Finance [3, 7, 120]

- Job offers #diagram/venn   ← children are two or three sets, and their overlaps
  - Company A
    - Higher pay             ← items under a set are in that set only
  - Company B
    - Remote work
  - Company A && Company B
    - Room to decide         ← an overlap joins the set names with &&

- Retrospective #diagram/canvas  ← children are blocks on a grid
  - Keep [1, 1]              ← [row, column]: where the block sits
    - Short check-ins        ← grandchildren are notes inside the block
  - Problem [2, 1]
  - Try [1-2, 2]             ← a range spans cells: rows 1–2 of column 2

- Hiring #diagram/stages           ← stages: children are drawn as chevrons, left to right
  - Apply
    - Online form            ← grandchildren are listed under the stage
  - Screen
  - Interview
  - Offer

- Literature screening #diagram/funnel  ← a funnel: children are stages, top to bottom
  - Found by search [1000]          ← a [count] shows the share kept (↓ 12%); other numbers, such as years, are part of the name
    - Database: Scopus           ← grandchildren are listed beside the stage
  - Kept after abstracts [120]
  - Kept after full text [25]

- PDCA #diagram/cycle               ← a cycle: the root sits in the middle
  - Plan                       ← children go clockwise from the top, the last leads back to the first
    - Set a goal             ← grandchildren are notes outside the step
  - Do
  - Check
  - Act

- Maslow's hierarchy #diagram/pyramid  ← a pyramid: children are levels, from the narrow top down to the base
  - Self-actualization
  - Esteem
    - Respect from others        ← grandchildren are listed beside the level
  - Love and belonging
  - Safety
  - Physiological needs

- Circles of control #diagram/circles  ← concentric circles: children are rings, inside out
  - Control
    - My actions                 ← grandchildren are placed inside the ring
  - Influence
  - Concern

- #diagram/concept-map              ← one link per line
  - Photosynthesis - (makes) -> Oxygen
  - Respiration - (uses) -> Oxygen    ← same name, same concept: Oxygen has two parents
  - Plant -> Sunlight             ← no relation name
  - Predator <- (eats) - Prey     ← points back (Prey → Predator)
  - Cat <- (likes) -> Dog         ← both ways. Also: A <-> B
  - Sea - (borders) - Land        ← no direction. Also: A -- B
  - Plant                         ← a concept with no link yet

- #diagram/concept-map              ← a causal loop: a relation of + or - is drawn as a sign
  - Population - (+) -> Births
  - Births - (+) -> Population
  - Deaths - (-) -> Population
```

In a KPI tree (also called a driver tree; the second example above), an item ends in its value, such as `[6,000]` or `[2%]`. A parent that ends in `[×]`, `[+]`, `[−]` or `[÷]` is computed from its children in the order they are written: `[−]` and `[÷]` take the first child and subtract or divide by the rest (`[*]`, `[x]`, `[-]` and `[/]` also work). The computed value shows under the name, and the operator before each child after the first, so a branch reads as a formula: the example shows Customers = 500 and Revenue = 1,500,000. A parent may also have a value of its own, such as an actual figure or a target, written before its operator: `[18,000,000 ×]` (or `[18,000,000] [×]`). Until every child has a value, the parent shows that value, and when only one child lacks a value, that child shows what it needs to reach it, so you can start from a target and break it down. Once all children have values, a parent value that differs from the computed one by more than 1% is shown next to it and the line is listed as a problem. A value after `=`, as in `[=1,500,000 ×]`, only notes the computed value: the plugin ignores it.

In a positioning map, larger x is further right and larger y is higher. A range `[from, to]` at the end of an axis line fixes that axis, with `from` at the left or bottom end, so `[2, 0]` puts high values on the left. Without one, the axis runs from 0 to a round number above the largest value. Dashed lines split the map at the middle of each range. Points may also be written with full-width `［ ］` and `，` or `、`.

A Venn overlap can also join the names with `∩` instead of `&&`, with a space on each side (full-width `＆＆` also works). A set name may contain `&` or `＆`, such as `R&D` or `Research ＆ Development`.

In a canvas, rows and columns count from 1 at the top left. A block without a position takes the next free cell, and when no block has one, the blocks fill a plain grid. The canvas is as wide as its right-most block, and gaps stay empty. A note ending in an amount in square brackets, such as `Cash [300]`, adds to its block's total. Positions may also be written with full-width `［ ］` and `，` or `、`.

Concept map lines don't have to be nested, but nesting saves typing: a line under a concept can leave out the start of its link, which then starts from that concept: `- (contains) -> Oxygen` or `-> Oxygen` under `- Water`, or just `- Oxygen` for an unnamed link. You can also write arrows as `→ ← ↔ —` and brackets as full-width `（ ）`. Lines added from the diagram use `-`, `->` and `( )`, which are easy to type on any keyboard.

The pyramid template is Maslow's hierarchy of needs, and the KPI tree template breaks revenue down into customers and average order value. The insert menu also has a 5 Whys template (an issue tree that goes one level deeper per "why?"), a causal loop template, an OODA loop (a cycle of observe, orient, decide and act), a marketing funnel (awareness, interest, consideration, purchase and loyalty), an AARRR funnel, a golden circle (why, how and what as concentric circles), a blank 2×2 matrix (four unnamed quadrants) and presets: Eisenhower matrix, impact–effort matrix, SWOT analysis and Ansoff matrix. For Venn diagrams there are two templates (two sets with their overlap, and three sets) and a 3C analysis preset: customer, competitor and company, where `Customer && Company` is what customers want that competitors don't offer. For positioning maps there is a blank template and three presets: stakeholder map (interest and power), risk map (likelihood and impact, from 1 to 5) and growth–share matrix (PPM: relative market share and market growth, with sales as the circle size, and Stars, Question marks, Cash cows and Dogs in the corners). For canvases there is a blank canvas and four presets: business model canvas, lean canvas, balance sheet (assets, liabilities and equity, with amounts) and KPT retrospective (keep, problem, try).

- Items starting with a word you list in the settings are not drawn. Use this for lines that belong in the bullets but not in the picture, such as comments from other people or tools (for example, items starting with `💬`). They stay in the bullets and move with the item they belong to
- Block IDs at the end of a line (`^abc123`) survive edits

## Inserting a framework

- Put the cursor on an empty item (a line with only `- `) and a `+` appears at the right edge of the line. Click it to pick a framework
- Type `/` and then `framework` or `insert` to find the commands (uses Obsidian's slash commands; command names are always in English)
- Inside an item, type ` #diagram/` to get suggestions for the kind. If the item has no children yet, template children are added too

When you insert with `+` or a command, the framework appears as a diagram right away, ready for you to type the root item.

### Your own snippets

Save a diagram you use often and insert it again like a template. In a diagram's copy menu, choose "Save as snippet…" (or run the command "Save diagram as snippet") and give it a name: its bullets are saved as a note in the `Diagram snippets` folder. Snippets are listed first in the `+` menu and in "Insert framework…", sorted by name. A snippet is an ordinary note, so you can also write or edit one by hand, and delete the note to remove it. A snippet that doesn't start with a `#diagram/…` item is inserted as plain bullets.

## Where diagrams appear

- **In the editor**: put the cursor on an item and run the command "Toggle diagram / bullets" (assign a hotkey in Settings → Hotkeys; the plugin sets none by default), or click the icon at the right end of a `#diagram/…` line. The item and the lines under it turn into a diagram in place. The "Bullets" button (with a back arrow) in the diagram's toolbar turns it back. Each note remembers which items you turned into diagrams until you close Obsidian
- **Reading view and hover preview**: diagrams are drawn in place. Switch with "Show as bullets / Show as diagram"
- **Side pane** (command "Open diagram pane"): the diagram of the open note. It follows the bullets as you type, and clicking an item moves the editor cursor to its line. Not shown until you open it

## Settings

- **Items to keep out of diagrams**: items starting with one of these words, and the lines under them, are left out of diagrams. One per line. Empty by default
- **Typing aids**: turn off any that get in the way. All are on by default
  - **Complete the tag**: typing `#diagram/` on a bullet lists the frameworks you can insert. Turned off, Obsidian's usual tag completion shows instead
  - **Show the + button on empty bullets**: a `+` button at the right of an empty bullet line opens the framework menu. The `/` commands still insert frameworks without it
  - **Show the diagram icon on tagged lines**: an icon at the right end of a `#diagram/…` line turns it into a diagram. The command "Toggle diagram / bullets" still does this without it
- **Frameworks in menus**: turn frameworks on or off in the `+` menu, the `/` commands and `#diagram/` completion, and change their order by dragging (the "Reset order" button brings back the default: kinds grouped as in "Diagrams" above, most used first, each followed by its templates). Turning one off doesn't affect diagrams you have already written
- **Tag prefix**: the tag that marks a framework. With the default, `diagram`, you write `#diagram/issue-tree`. Change it if `#diagram/` clashes with tags you already use
- **Snippet folder**: where snippets are read from and saved to. `Diagram snippets` by default; notes in its subfolders count too
- **Language**: Auto (follows Obsidian's display language), English, 日本語, 简体中文, 繁體中文 or 한국어. This changes the words in diagrams, buttons and notices (open diagrams change when they are redrawn). Command names stay in English

## Working in a diagram

You can also build a diagram without writing any bullets: pick a template from the + at the end of an empty bullet, then use the buttons that appear on a selected item. The bullets are written as you go.

![Building an issue tree with the buttons in the diagram, then switching back to the bullets](https://raw.githubusercontent.com/otakumesi/obsidian-visual-problem-solving-frameworks/main/docs/images/demo-gui.gif)

| Action | Tree kinds (issue tree, KPI tree, fishbone, stages, funnel, cycle, pyramid, concentric circles) | Concept map |
|---|---|---|
| Click | Select (in the side pane, also moves the editor cursor) | Same |
| Tab / Enter | Add a child / add a sibling | Add a link from the concept / add the next line |
| F2, double-click | Rename | Rename the concept (on every line it appears) |
| Double-click an edge label | — | Edit the relation |
| Del | Delete with its children | Delete the lines that name the concept or link to it (lines under them stay) |
| Drag onto another item | Move under it | Connect them (adds a line `source -> target`) |
| Arrow keys | Move through items in outline order | Same |

In a 2×2 matrix, Tab on a quadrant adds an item to it, Tab or Enter on an item adds the next item, and dragging an item onto another quadrant moves it there.

In a Venn diagram, Tab on a set or an overlap adds an item to it, and Tab on the title adds a set (up to three). To add an item to an overlap that has no bullet yet, tap that overlap and press + Item; it adds the `A && B` bullet with the item. Drag an item into another region, or press Move and tap the region, to move it there. Moving it into an overlap that has no bullet yet adds one, such as `A && B`. Renaming a set also renames it in its overlaps.

In a positioning map, drag a point to move it: the numbers in its bullet change to match, rounded to a tenth of the axis range. On a phone or tablet, tap the point, press Move and tap where it should go. Tab on the title, or Tab or Enter on a point, adds a point in the middle. Renaming a point keeps its numbers.

In a canvas, Tab on a block, or Enter on a note, adds a note. With a mouse, drag a block to move it, or drag its left, right or bottom edge to resize it, and drag a note onto another block to move it there. On a phone or tablet, tap a block and thin bars appear on the sides it can grow toward: tap one to grow the block by a cell, or a small arrow inside to shrink it, and press Move and tap an empty cell to move it. The + in an empty cell adds a block there, and the thin + column on the right adds one in a new column; when the last column is empty again, the canvas narrows. Moving or resizing a block writes a position on every block, so the others stay where they are.

In a canvas, a 2×2 matrix, a Venn diagram and a positioning map, you can select several items (the notes in a canvas, the points in a positioning map) and delete them at once. With a mouse, drag from an empty spot, or Shift+drag anywhere, to draw a selection box, and Shift+click to add or remove one. On a phone or tablet, tap an item, press Select, and tap more. Then press Del or Delete, and confirm, to delete them with the items under them.

Click or tap an item and a small bubble of actions appears next to it: add a child or a sibling (in a concept map, a link or the next line), rename, move (connect, in a concept map) and delete. To move, press Move and then click or tap the new parent, concept or quadrant. This is how you edit on a phone or tablet, where swiping scrolls the diagram as usual; with a mouse you can also drag.

On a phone or tablet, a diagram wider than the screen opens shrunk to fit its width (down to half size). The size button in the toolbar shows the current size; press it to pick a size or to fit the width again. Once you pick a size, the diagram keeps it.

The [Outliner](https://github.com/vslinko/obsidian-outliner) plugin pairs well with this one: it lets you reshape the bullets themselves, for example moving an item up or down or changing its indent together with its children, and folding branches. The diagram follows the bullets, so it is redrawn after each change.

### Reasons and objections (argument map)

In an issue tree, start an item with `(+)` for a reason or `(-)` for an objection (full-width `（＋）` and `（－）` also work). Reasons get a blue mark and objections a red one. An objection to the main claim with no `(-)` under it (no rebuttal yet) gets a dashed border, and a bar above the diagram lists these unanswered objections. A `(-)` under an objection is a rebuttal: it argues for the main claim, so it isn't listed itself. Renaming an item in the diagram keeps its mark. The insert menu has an "Argument map" template.

```
- We should move to a four-day week #diagram/issue-tree
  - (+) Productivity went up in trials
    - (-) Only in some industries   ← unanswered
  - (-) Customer support gets thinner
    - (-) Shifts can cover it       ← a rebuttal, so this objection is answered
```

### Loops

The diagram finds loops: paths that follow the arrows back to where they started (two-way links count both ways; undirected links do not count). Each loop gets a badge in its middle:

- **R1, R2, …** a reinforcing loop: every link has a sign, and an even number of them are `-`
- **B1, B2, …** a balancing loop: every link has a sign, and an odd number of them are `-`
- **↻1, ↻2, …** a loop with at least one unsigned link

Hover a badge to highlight its links and concepts; click it to keep them highlighted. Up to 30 loops are shown.

### Concepts shared across notes

Write a concept as just a link, such as `[[Oxygen]]` or `[[Oxygen|O2]]`, and it becomes the same concept in every concept map that links to the same note. Press **Other notes** in a concept map's toolbar to also draw the links that other notes' concept maps make to these concepts. They are dashed and can't be edited here; click one to open the note where it is written. Only the links that touch a shared concept are drawn, not the rest of the other map.

To find them, and only while **Other notes** is on, the plugin reads the notes in your vault that have the concept map tag. Nothing leaves your vault: the plugin makes no network requests.

### When something is written wrong

The diagram draws what it can, and a bar above it lists the lines to fix, with the reason. Click one to jump to the line. It catches relations it can't read (`A - (makes) B` becomes a single concept), arrows missing one end, a fifth quadrant in a 2×2 matrix, a fourth set in a Venn diagram, an overlap that doesn't name two or three of the sets, a fifth corner name in a positioning map (usually a point missing its numbers), a point outside the range written for its axis, two canvas blocks on the same cell, and a KPI tree value that differs from the one computed from its children.

When the note is open in an editor, diagram edits go through the editor, so Cmd+Z undoes them, even while the focus is in a diagram inside the editor.

## Requirements

Obsidian 1.13 or later, on desktop and mobile. From version 0.1.3 the settings use the settings API added in Obsidian 1.13, so they also appear in the settings search. On Obsidian 1.8.7 to 1.12, Obsidian installs version 0.1.2, which works there.

## For AI agents

To ask a chat AI about a diagram, press Copy in the diagram's toolbar (an icon on a phone), or run the command "Copy diagram for AI" with the cursor in it, and paste into the chat. You get the diagram's bullets, with the values a KPI tree computes written in as `[=1,500,000 ×]`, the lines to fix, and, from the skill below, how the plugin reads that kind of diagram, so the AI can reply with bullets you can paste back into the note. "Copy as JSON" (and the command "Copy diagram as JSON") gives the same diagram as structured data instead.

This repository includes an agent skill, [`skills/visual-problem-solving-frameworks/`](skills/visual-problem-solving-frameworks/SKILL.md). It teaches AI agents that read `SKILL.md` skills (Claude Code, Codex, Gemini CLI, Cursor, GitHub Copilot and others) to use these diagrams while writing your notes: to add a small one where a structure helps, when you ask for one, and to read and fix the ones you have. It comes with a checker that reads a note with this plugin's own parser and prints each diagram's structure and the lines to fix. The checker needs only Node.js 18 or later:

```
node skills/visual-problem-solving-frameworks/scripts/check.mjs path/to/note.md
```

To install the skill with the [skills](https://github.com/vercel-labs/skills) CLI (Node.js 22.20 or later), run this in your vault's folder, so that agents working in the vault pick it up:

```
cd path/to/your/vault
npx skills add otakumesi/obsidian-visual-problem-solving-frameworks
```

Add `-a claude-code` (or `codex`, `cursor`, …) to choose which agents get it, and `-g` to install it for all your folders instead of only this vault. Run `npx skills update` later to get a newer version.

To install it by hand, copy the folder `skills/visual-problem-solving-frameworks` into your agent's skills folder: for example `~/.claude/skills/` for Claude Code, or `.agents/skills/` in a project for agents that read that shared folder. Agents differ in where they look, so check your agent's documentation. For an agent without skills, point it at `SKILL.md`, for example from your `AGENTS.md`.

## Requests and contributions

If there's a diagram or framework you'd like, or something doesn't work, please open an [issue](https://github.com/otakumesi/obsidian-visual-problem-solving-frameworks/issues). It helps to say where you'd use it and how you'd like to write it as bullets. Pull requests are welcome too. We recommend having an AI coding agent (such as Claude Code or Codex) read the repository first and then write most of the change; `AGENTS.md` (loaded by Claude Code through `CLAUDE.md`) tells it how the code is laid out and what to check. Before opening one, please check that `npm test` and `npm run typecheck` pass (see "Build and test" below).

New languages and fixes to translations are welcome as well. All of the plugin's text, in every language, is written by AI. I check the English and Japanese myself; Simplified Chinese, Traditional Chinese and Korean are AI translations used as they are, and nobody has checked them yet. The Chinese and Korean READMEs are AI translations of this one, too. To add a language or fix one, send a pull request that adds or changes a file in `src/lang/` (English and Japanese are in `src/i18n.ts`), and, if you like, a translated README.

## Build and test

```
npm run dev        # build into dist/ with a source map, and rebuild on changes
npm run build      # release build (minified) of main.js, manifest.json and styles.css into dist/
npm run build:skill  # rebuild the skill's checker (skills/…/scripts/check.mjs) from tools/check.ts; npm run build does this too
npm test           # tests for the edit functions
npm run typecheck
```

To release, run `npm version patch` (or minor/major) and push the tag. GitHub Actions builds it and makes a draft release.

`harness/index.html` is a page for trying the diagrams without Obsidian. Build it with `npm run harness` and open it with `python3 -m http.server`.
