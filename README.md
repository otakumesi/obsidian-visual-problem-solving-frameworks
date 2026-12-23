# Outline Parts (Obsidian plugin)

English | [日本語](README.ja.md)

Draws bullets tagged `#tool/issue-tree` or `#tool/concept-map` as diagrams. The bullets stay the source of truth: every edit you make in a diagram is written back as an edit to the bullets.

## Syntax

```
- Why did sales drop? #tool/issue-tree
	- Fewer customers
		- Fewer new customers
	- Lower spend per customer

- Plant #tool/concept-map
	- needs → Water          ← "relation → concept". -> also works
		- contains → Oxygen   ← Water → Oxygen
	- produces → Oxygen      ← concepts with the same name merge into one
	- Sunlight               ← no arrow: an unlabeled edge
```

- Comment bullets (`- 💬 …`) are not drawn. They move together with their item
- Block IDs at the end of a line (`^abc123`) are kept through edits

## Inserting a part

- Put the cursor on an empty item (a line with only `- `) and a `+` appears at the right edge of the line. Click it to pick a part
- Type `/` and then `parts` or `insert` to find the commands (uses Obsidian's slash commands; command names are always in English)
- Inside an item, type ` #tool/` to complete the kind. If the item has no children yet, template children are added too

Inserting with `+` or a command shows the part as a diagram right away, ready for you to type the root text.

## Where diagrams appear

- **In the editor**: put the cursor on an item and press **Cmd+Shift+D** (command "Toggle diagram / bullets"), or click the icon at the right end of a `#tool/…` line. The item and the lines under it turn into a diagram in place. "Back to bullets" in the diagram turns it back. Which parts are shown as diagrams is remembered per note while Obsidian is open
- **Reading view and hover preview**: drawn in place. Switch with "Show as bullets / Show as diagram"
- **Side pane** (command "Open diagram pane"): the diagram of the open note. It follows the bullets as you type, and clicking an item moves the editor cursor to its line. Closed by default

## Language

Settings → Outline Parts → Language: Auto (follows Obsidian's display language), English or 日本語. This changes the words in diagrams, buttons and notices (open diagrams change when they are redrawn). Command names stay in English.

## Working in a diagram

| Action | Issue tree | Concept map |
|---|---|---|
| Click | Select (in the side pane, also moves the editor cursor) | Same |
| Tab / Enter | Add a child / add a sibling | Same (a new concept) |
| F2, double-click | Rename | Rename the concept (on every line it appears) |
| Double-click an edge label | — | Edit the relation |
| Del | Delete with its children | Delete the concept (every line it appears on) |
| Drag onto another item | Move under it | Connect them (adds `→ target`) |
| Arrow keys | Move along the outline order | Same |

When the note is open in an editor, edits go through the editor, so Cmd+Z undoes them (also while focus is in an in-editor diagram).

## Build and test

```
npm run build      # main.js, manifest.json and styles.css into dist/
npm test           # tests for the edit functions
npm run typecheck
```

`harness/index.html` is a page for trying the diagrams without Obsidian. Build it with `npm run harness` and open it with `python3 -m http.server`.
