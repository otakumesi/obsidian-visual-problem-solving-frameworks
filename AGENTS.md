# Agent guide

An Obsidian plugin that draws tagged bullet lists (`- Title #diagram/<kind>`) as diagrams. The bullets are the source of truth: the diagram is read from them, and every edit made in the diagram is written back to them.

Working agreements (how to decide, when to stop and ask, how to report): use your own if your setup has them; otherwise read `AGENTS.base.md`.

## What it should feel like

Weigh every feature and fix against these; they come from how the plugin is used day to day.

- **In place.** The diagram replaces its bullets right where they are, toggled by one command or click, and every edit flows back to the bullets. The side pane is an extra, closed until opened. Tagged bullets fit an outliner workflow (the Outliner plugin pairs well).
- **Little to type.** Inserting or toggling a framework never needs the tag typed in full: completion, the + menu and commands do it. Each thing has one way to write it (plus the full-width forms a Japanese input method produces); prefer removing an alternative to adding one.
- **Quiet.** Help appears when asked for (a tooltip on click, nothing on display), a button is a bare icon at the line's right end, and every typing aid can be switched off.
- **Fits.** Boxes grow with their text and never clip it, a diagram is as small as its content allows, and it works on a phone.
- **Extend before adding.** A framework with the shape of an existing kind becomes a template, preset, feature or alias of that kind (5 Whys, argument map, SWOT, 3C, logic tree); a new kind is for a new shape. Menus list each kind followed by its templates.
- **Anyone's vault.** Defaults and examples assume nothing about one person's notes or setup.
- **Plain English, natural everything else.** English text stays plain, since many readers are not native speakers. Every other language (Japanese now, and any added later) is judged by whether it is natural, not by whether it is hard or soft: use the word a native speaker would write in that place, as software UIs and docs in that language do. A coined or borrowed term reads wrong however formal it is (Japanese 正本 for "source of truth": nobody writes it, in academic writing either), and so does spelling out in soft words what one usual word says (書き換える, 消す, やめる where 編集, 削除, キャンセル are the words). Command names are English only, so nobody switches language to call one.

## Layout

- `src/core/`: pure logic (parsing, the model of each kind, line edits, problems). It imports nothing from `obsidian`, so `npm test` runs it under plain Node. Put new logic here when you can.
- `src/`: the Obsidian side. `diagram.ts` draws and edits diagrams, `live.ts` is the editor (widgets, buttons), `inline.ts` the reading view, `view.ts` the side pane, `suggest.ts` the `#diagram/` completion, `parts.ts` the templates, `i18n.ts` every string, `main.ts` settings and commands.
- `tools/check.ts`: the checker shipped with the agent skill. `npm run build` bundles it into `skills/visual-problem-solving-frameworks/scripts/check.mjs`, which is committed: commit the two together.
- `skills/visual-problem-solving-frameworks/`: the agent skill users install with `npx skills add`; `evals/` holds its test cases.
- `harness/`: a browser page for trying diagrams without Obsidian; `harness/shim.ts` stands in for the Obsidian API.

## Rules

- Diagram edits go through `host.apply((lines) => EditResult)` with the helpers in `src/core/edits.ts`. Each helper checks that the line still reads as expected and throws `StaleError` when the note changed underneath, so the note is only ever written this way.
- Build tags with `getTagBase()` and `toolTag(kind)`: the `diagram` prefix is a user setting. Likewise the config folder is `app.vault.configDir`, whatever it is named.
- Every string a user sees lives in `src/i18n.ts`, in both `ja` and `en`; `type Strings = typeof ja` turns a missing English key into a type error.
- Accept what a Japanese input method types (full-width `（ ）`, `（＋）`, `＆＆`), and write ASCII (`( )`, `->`, `&&`) when the diagram adds lines.
- Code, test names and commit messages are English, and names carry the meaning in place of comments. `README.ja.md` and the `ja` strings are Japanese; other languages' strings are in `src/lang/`, one file each, typed by the `ja` strings so none can be missed.
- The community directory checks every release with `eslint-plugin-obsidianmd`: reach the DOM through `activeDocument` and `createEl`/`createDiv`, and write output in `tools/` with `process.stdout`. Its four current warnings are intentional: the Node imports in `tools/check.ts`, and `keyCode === 229` in `diagram.ts`, which catches the iOS Japanese input method's confirming Enter.
- `minAppVersion` is 1.13.0 and may move forward whenever a newer API helps; settings are declared only through `getSettingDefinitions`, so they show up in Obsidian's settings search.

## Adding a framework

A new kind touches all of these; a template or preset of an existing kind needs only step 4 and the docs.

1. `KINDS` in `src/core/outline.ts`. Its family (tree, graph, matrix, venn) decides which drawing and editing paths it shares.
2. Its model and problems in `src/core/` (`problems.ts` collects them), with tests in `test/core.test.ts`.
3. Drawing and editing in `src/diagram.ts`: the dispatch in `render`, `nextAction`, `canMove`, `drop`.
4. Strings in every language: `src/i18n.ts` (Japanese and English) and each file in `src/lang/`. Translations other than Japanese and English are AI output nobody has checked, so write them as a native UI would, and keep the template syntax (`x:`, `→`, `[ ]`, `&&`, `(+)`) as it is: the templates test checks that every language draws the same diagram; the template in `src/parts.ts` and its `COMMAND_NAMES` entry; the template id list in the parts test.
5. The checker's report in `tools/check.ts`; the kind table and a section in `SKILL.md`; a row in `skills/.../references/checker-json.md`.
6. Both READMEs (opening list, syntax, templates, editing, problems) and a sample in `harness/harness.ts`.

## Before you finish

- `npm run typecheck`, `npm test` and `npm run build` pass.
- The checker reports 0 problems on both READMEs and `SKILL.md`: `node skills/visual-problem-solving-frameworks/scripts/check.mjs README.md`. (`SKILL.md` has one known warning, from a prose mention of `#diagram/concept-map`.)
- UI changes are looked at in the harness: `npm run harness`, serve the repository root (`python3 -m http.server`), open `/harness/index.html`. Serving `harness/` itself loses `../styles.css`.
- `README.md` and `README.ja.md` say the same things. The images in `docs/images/` were taken with the plugin language set to English, and the bullets shown with each image are exactly the ones in it.

## Releasing (maintainer)

A new kind of diagram with a shape of its own (such as a canvas) raises the minor version. Everything else raises the patch: a template, preset or feature of an existing kind, a small variation on one (such as a pyramid from the funnel), and fixes.

1. `npm version minor` (or `patch`) `--no-git-tag-version`; `version-bump.mjs` updates `manifest.json` and `versions.json`.
2. Commit as `Release x.y.z`, then push `main` and the tag `x.y.z` (no leading `v`).
3. `.github/workflows/release.yml` drafts the release with `main.js`, `manifest.json` and `styles.css`.
4. Publish it: `gh release edit x.y.z --draft=false --latest --notes-file <notes>`.
