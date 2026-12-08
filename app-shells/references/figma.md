# Figma mode

The same skill, with a Figma file as the target instead of code. Everything this skill does for a web shell works one to one in Figma through the Figma MCP (`use_figma`, `get_screenshot`, `get_metadata`, `search_design_system`, `get_libraries`): the three modes, the laws, the details, the archetypes, the values and the verification.

Contents: when it applies, setup, role contract, tokens, geometry, components, the laws in Figma, file structure, Refine and Extend, verification, code parity, Plugin API facts, starting from the kit, the cheapest workflow.

## When it applies

- The user wants shell designs in Figma, shares a figma.com link to a shell, or asks to bring a coded shell into Figma (or a Figma shell into code).
- Mode first, exactly as on the web: **Refine** an existing Figma shell, **Extend** it with one named capability, or **Build** a new one. The table in `SKILL.md` sets how far you may go.
- **Design system first, unchanged.** Before you create anything, find the host library: `get_libraries`, then `search_design_system` (components, variables, styles, scoped with `includeLibraryKeys`), plus local variables, styles and components in the file. Host variables, text styles, effect styles and components win on every visual value. Map them onto the shell's roles; never fork a second palette. Only when the search comes back empty do the kit tokens apply. `get_libraries` always lists some community kits (UI kits, icon sets): ignore them unless the user names one. They are not the host's design system.
- **All eight laws and the detail checks apply unchanged.** A static frame cannot animate or be tabbed through, so Figma expresses motion and focus as prototype interactions, variants and annotations. The audit checks those.

## Setup

Only `figma-use` is required: load it before the first `use_figma` call. The others are optional and only for their case: `figma-generate-design` when you compose screens from a host library's components, `figma-generate-library` when the deliverable is a reusable, published library. The build scripts in `figma/` need neither. Call `create_session` once the file key is known and pass its id on every call. A new file goes into a team with a paid plan (variable modes and annotations need one; see Tokens).

## Role contract

Figma's version of `data-shell`: every region carries a readable layer name and shared plugin data, so the audit and the next agent find regions without guessing.

```js
node.setSharedPluginData('app_shells', 'role', 'nav');   // several roles: 'toggle-nav anchor'
frame.setSharedPluginData('app_shells', 'state', JSON.stringify({ archetype: 'classic', width: 1440, collapsed: false, panel: 'push', drawer: false, theme: 'light' }));
```

| Role | On | Layer name |
|---|---|---|
| `root` | Each breakpoint and state frame; carries `state` | `Classic: 1440 / Panel open` |
| `nav` | Sidebar, rail, tab bar, settings nav (each navigation) | `Sidebar`, `Tab bar` |
| `header` | Each pane header | `Header`, `Panel header` |
| `content` | The main scroll region | `Content` |
| `title` | The page title text in the content | `Title` |
| `row` | Each list row (its fill and hairlines are checked) | `Row: <primary text>` |
| `panel` | Right panel, inspector, drawer (`kind: drawer` in plugin data) | `Panel`, `Drawer` |
| `divider` | Explicit divider layers | `Divider`, `Line top` |
| `nav-item` | Each nav row and tab item | `Nav row: Inbox` |
| `icon` | The icon inside a nav item | `Icon` |
| `anchor` | Workspace switcher, search field, account row | `Workspace`, `Search`, `User` |
| `toggle-nav`, `toggle-panel` | The toggles | `Toggle sidebar`, `Show details` |
| `layer` | Tooltip, menu, command menu, dialog | `Tooltip` |

More shared plugin data the scripts and the audit use:

| Key | On | Value |
|---|---|---|
| `slot` | Anchors that swap with the navigation | `switcher` on the workspace row and on Back to app, `search` on both searches: L1 compares them across the settings swap |
| `unwired` | A root frame | `{"Toggle sidebar": "reason"}`: toggles left without an interaction on purpose, reported as `NOTE` lines instead of failures |
| `data` | Product data that is not a token (team colors, brand tiles) | What it is; T1 and L7 leave its raw values alone |
| `notes` | A root frame, when annotations are not available | The annotation text |
| `built` | Nodes the scripts made | A stable key: re-runs find and keep them |

- The namespace is `app_shells`: plugin data namespaces accept only letters, digits, `_` and `.`, so `app-shells` throws.
- Set roles on the main component's layers. Instances and their sublayers read the same data, so one set of roles covers every screen. An instance can carry its own role (Back to app is `anchor toggle-nav`, not `nav-item`).
- State lives in variant properties (`State=Current`, `Collapsed=true`), never only in a layer name.
- Do not use `setPluginData` (unsupported in `use_figma`); shared plugin data is the contract.

## Tokens

With a host library: bind to its variables and styles. Map each shell role to the nearest host variable and write the map down (the Figma version of the token map in `porting.md`). Without one: build the kit's tokens with `figma/01-tokens.js`.

- **Names:** kit token `--shell-<name>` becomes variable `shell/<name>` with WEB code syntax `var(--shell-<name>)`. The same names in code and Figma keep `figma-design-to-code` and code-to-Figma round trips exact. The phone safe areas are `shell/safe-top` (47) and `shell/safe-bottom` (34) with code syntax `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
- **Collections:** `Shell theme` (modes Light, Dark: every color) and `Shell structure` (modes Classic, Inset: sizes, radii, gutter, panel inset, line weight, touch target, safe areas, durations). Archetypes and themes are variable modes set on a root frame (`setExplicitVariableModeForCollection`), never redrawn frames. A dark screen is the light frame's build with the theme mode switched.
- **Scopes on every variable:** inks `TEXT_FILL, SHAPE_FILL, STROKE_COLOR`, surfaces `FRAME_FILL, SHAPE_FILL`, lines `STROKE_COLOR`, sizes `WIDTH_HEIGHT`, radii `CORNER_RADIUS`, spacing `GAP`, `shell/line-w` `STROKE_FLOAT`, durations `[]` (hidden).
- **Alpha lives in the variable.** A paint opacity next to a bound variable is dropped (on assignment and on every instance). Hover and active fills are variables with alpha (`shell/chrome-hover` is ink at 5%). Kit values built with `color-mix()` become their own variables with the expression as code syntax: `shell/focus-ring` (chrome ink at 55%), `shell/chrome-avatar` (chrome ink 12% on chrome).
- **Cross-collection alias** for structural colors: `shell/side-line` is an alias of `shell/line` in Classic and transparent in Inset.
- **Every radius is a token**, the 4px of the 14px letter tiles too (`shell/radius-tile`). T1 fails any raw radius below a full pill.
- **Styles:** text styles `shell/nav`, `shell/nav-current`, `shell/text`, `shell/group`, `shell/title`, `shell/caption`, `shell/tab`, `shell/page-title`, `shell/num` (figures) with whole-pixel line heights; glyph styles `shell/glyph-avatar`, `shell/glyph-tile`, `shell/glyph-kbd` with `leadingTrim: 'CAP_HEIGHT'` (D1). Effect styles `shell/shadow-card`, `shell/shadow-float`, `shell/shadow-menu`; their 0.5px ring layer is a 0-blur drop shadow with spread 0.5 whose color is bound to `shell/line`, so it follows the theme.
- **Tabular figures:** see Plugin API facts. Set Numbers: Tabular on `shell/num` once by hand in the Figma UI, or use a family whose default figures are tabular.
- Static Inter has no 425 weight: Regular stands in for `--shell-weight`. Use the host's variable font when it has one.
- Variable modes need a paid plan: a Starter team allows one mode per collection (`addMode` throws "Limited to 1 modes only"). Then make one collection per theme and say so.

## Geometry in auto layout

Every value is the kit's (`geometry.md`), built with auto layout and bound to variables.

- **Icon axis x = 24.** Sidebar head and lists pad 8; expanded rows pad `0 10 0 8` with a 16px icon: 8 + 8 + 8 = 24. The collapsed list pads 9 and the collapsed row is a 30 x 30 square with left padding 7: 9 + 7 + 8 = 24. Workspace mark and avatar: 8 + 4 + 12 = 24, and the name 4px after the mark sits on the nav label axis (x = 40). The rail is `shell/rail-w` (48), twice the axis.
- **Rows:** 30 tall (`shell/row-h`), gap 8, 1px between rows. Every sidebar and drawer label is `FILL` with `textTruncation: 'ENDING'` and `maxLines: 1`: nav labels, the workspace name, the user's name and email. Workspace and user rows 32 (`shell/mark-row-h`).
- **Lines:** inside strokes on chosen sides only, every side weight bound to `shell/line-w` (0.5), color `shell/line` or `shell/chrome-line`. Set all four side weights first, then bind: writing a side weight after another side was bound drops that binding. Set `strokesIncludedInLayout = false` on every auto layout frame with a stroke, or a 1.5px focus ring pushes the icon 1.5px off the axis.
- **Header heights and baselines:** pane headers 48 (`shell/header-h`). A floating panel inset 5 has a 43px header, so its bottom line lands on y = 48 with the main header's, and 5 of bottom padding, so its title sits on the main header's centre line and baseline. A docked inspector is 48 with no extra padding. Overlay panels below the header are exempt.
- **Phone header:** padding `0 2`, gap 2, 44px icon buttons (`Icon button` Size=Touch, bound to `shell/touch-target`): the icon stays 16px and lands on the 16px page edge. Phone root frames pad the top by `shell/safe-top`; the tab bar and the phone drawer pad the bottom by `shell/safe-bottom`.
- **Concentric radii:** row 8, menu 12 (8 + 4), command menu 14 (8 + 6), kbd chip 5, mark 6, tile 4. Bind each corner (`topLeftRadius` and the other three) to the radius variable.
- **Equal space on both sides of a divider:** the foot's top line is the foot frame's inside top stroke, the foot nav pads 8 top and 7.5 bottom, the account block has its own inside top stroke and 8 padding. Every line has 7.5 visible above and below. The account row is its own block, not one more nav row.
- **Search:** 30 tall, padding `0 6 0 8` so the 18px kbd chip sits 6 from the right, top and bottom. In the rail it is a 32 square at x = 8 and the wrap's bottom padding drops from 6 to 4, so nothing below moves.
- **Group label:** 26 tall; in the rail a centered 14 x 0.5 divider rectangle of the line color keeps the height. A group that opens a list (settings "Account") is 30 tall with no top padding, the height and top edge of the first app row.
- **Content:** page padding 40 (16 on phones). The page header pads 8 on the left, the same inset as the rows' text, so the title starts on the rows' text edge (D3). The list is capped at what its columns need (fill columns at their max), so free width sits to its right.

## Components

Build each as a component or variant set, with the role contract on its layers. `figma/02-base.js` and `figma/03-components.js` build all of these with the kit's values.

| Component | Properties | Notes |
|---|---|---|
| `Icon/<Name>` | `Style`: Outline, Filled | One flattened `Glyph` vector per icon, so a swap keeps the color override. Utilities (`Icon/Search`, `Icon/Menu`, ...) have one style |
| `Icon/Tile` | `Letter` | 14px letter tile in a 16px slot, radius `shell/radius-tile` |
| `Icon button` | `Size`: Default (28), Touch (44); `Icon` swap | Touch on phones |
| `Button` | `Kind`: Primary (filled accent), Default; `Label` | One Primary per view |
| `Nav row` | `State`: Rest, Hover, Current, Focus, Pressed; `Collapsed`: false, true; `Label`; `Icon` swap | Current: `chrome-active` fill, `nav-current` style, filled icon. Focus: 1.5px inside ring in `shell/focus-ring`. Rest to Hover is a prototype interaction (Smart Animate 150ms) |
| `Tab item` | `State`: Rest, Current, Focus; `Label`; `Icon` swap | 56 tall, 20px icon, label under it |
| `Tooltip` | `Label` | Role `layer`; its own background and ink |
| `Workspace mark` | `Size`: Default (24), Small (20) | One mark for the switcher and the workspace menu |
| `Sidebar` | `View`: App, Settings; `Collapsed`: false, true | 244 and 48 wide; every icon and anchor at x = 24. View=Settings puts Back to app on the switcher slot and keeps search at the same y |
| `Header` | `Device`: Desktop, Phone, Phone back | Desktop: toggle, breadcrumb up to the parent, one cluster (panel toggle, primary). Phone: menu, title, one action, 44px targets. Phone back: back, title, one action |
| `Detail` | | The panel body; also the content of the phone detail view |
| `Panel` | `Kind`: Floating, Docked | Floating: card with `shadow-float`, header 43 with 5 bottom padding. Docked: the inspector pane, 360 wide, left hairline, header 48 |
| `List header`, `List row` | Row: `State`: Rest, Hover, Selected; `Last`: false, true; `Layout`: Table, Stacked; one text property per column; `Meta`; `Top line` | The columns come from CONTENT. A filled row (Hover, Selected) has no lines; the row after it sets `Top line` off, so the fill replaces both hairlines. `Last` draws the bottom line. Stacked is the phone layout. Figures use `shell/num` |
| `Tab bar` | | The first 3 to 5 nav items; no Menu tab; bottom padding `shell/safe-bottom` |
| `Command menu`, `Workspace menu` | | Role `layer`. The workspace menu shows the switcher's mark (Small) on the current workspace |
| `Drawer` | | The expanded sidebar instance with the float shadow, role `panel`, kind `drawer` |

- A Current row shows the filled icon. After an instance swap, set the nested icon's `Style` to Filled on the Current row; the audit checks it (D2).
- Header buttons are toggles, not anchors: they travel with the content edge. Do not tag their icons as `icon`.

## The laws in Figma

| Law | Build in Figma | The audit checks |
|---|---|---|
| L1 Fixed anchors | Sidebar set with Collapsed variants whose icons and anchors share x = 24; rows keep left geometry, only width, right padding and label visibility change; `slot` data on anchors that swap | Icon and anchor positions between every pair of states at one width (anchors with a `slot` are matched by slot, so Back to app must sit where the switcher was), between the Sidebar variants, rail icons on the rail centre, filled rail items square with equal insets |
| L2 One line | One line weight variable, line colors from one token per tone, inside strokes, header heights computed, panel header bottom padding for the baseline, list rows that drop their lines when filled | Every stroke, divider rectangle and hairline ring is 0.5 and bound, one line color per frame, pane header bottoms on one y, pane header text baselines on one y, no visible line on the edge of a filled row |
| L3 Nothing clipped | `clipsContent` only on scroll regions, the panel and the screen. Focus rings as inside strokes. Leave bleed (padding) inside every clipping frame for shadows. Labels truncate | Every stroke outside the box and every drop shadow against each clipping ancestor; nav rows cut sideways; texts in navigations, drawers and panels that run past their row or wrap |
| L4 One scroll owner | `overflowDirection: 'VERTICAL'` only on Content, the nav list and the panel body; headers outside every scrolling frame; root frame does not scroll | Scrollers are content, nav list or panel body; content clips and scrolls; no header inside a scroller; nothing runs past the frame edge |
| L5 Quiet motion | Prototype: pointer toggles Smart Animate with the kit's durations and curves (collapse 260ms `.23,1,.32,1`, panel and drawer in 340ms `.32,.72,0,1`, out 220ms), key triggers (`ON_KEY_DOWN`, Cmd+B `[91, 66]`, Cmd+I `[91, 73]`, Esc `[27]`) with `transition: null`, no After delay on screens. Keep the panel and drawer in every state frame, parked off canvas while closed, so Smart Animate slides them. A toggle whose destination frame you did not build goes in the root's `unwired` data with the reason | No After delay, keys instant, pointer transitions present, not linear, 100 to 400ms, exits faster than entrances. A toggle without an interaction fails, unless `unwired` lists it: then a `NOTE` line names it and its reason |
| L6 Content owns the width | Breakpoint frames 1440, 1024, 768, 390. At 1100 and up the panel pushes (Main pads right by panel width plus inset) or the inspector docks; below it overlays below the header with the float shadow; phones use a full screen view or the drawer. Drawer 244 from 560 to 719, `min(320, width - 56)` below 560 (320 at 390) | All four widths exist; content is the widest region; push or overlay per width; drawer width per width |
| L7 Chrome never leaks | Panels, drawers, tooltips and menus set their own fill and text variables; dark frames switch the theme mode | Every text on a panel or layer: bound color, contrast 4.5:1 against its composited background, in each theme frame |
| L8 Reachable | Focus variants on every nav item and tab item; an Accessibility annotation on each root frame naming landmarks, focus order, shortcuts and Esc; Esc key triggers on frames with an open layer; toggles named for what they do; on phones 44px targets and safe areas | Landmarks present, notes present, Esc wired where a layer is open, toggle names, a Focus variant with a visible ring; on phone frames, header controls and tabs at least 44 x 44, headers below `safeTop`, tabs, drawer rows and anchors above `safeBottom` |
| D1 Glyphs centred | Glyph text styles with `leadingTrim: 'CAP_HEIGHT'`, line height 100%, centred in an auto layout box | Ink (`absoluteRenderBounds`) top gap equals bottom gap within 0.5px in every 10 to 40px box |
| D2 One current | Exactly one `State=Current` per navigation (sidebar, rail, tab bar, drawer, settings nav), with the filled icon | Current count per navigation; filled icons only on current items |
| D3 Page frame | The breadcrumb ends at the parent; the page title (role `title`) is the current item and starts on the rows' text edge; on phones the header title replaces it | The last crumb (or phone title) differs from the page title; the title's x equals the first row's text x |

Annotations need permission to edit annotations in the file (a view seat on a Starter team was refused). Without it, write the same text to `('app_shells', 'notes')` on the root frame; the audit accepts either. Keep the annotation truthful: "44px targets" only when the frames have them.

## File structure

- One page per archetype (`Classic`, `Inspector`) or one variant lab page, plus a `Components` page. One section per breakpoint (`Classic: 1440`), states side by side in the same content state.
- Frame names say archetype, width and state with a colon: `Classic: 1024 / Panel overlay`. Variant names never appear inside the product UI.
- Real product words and plausible data, as on the web.
- Set a flow starting point per device (`page.flowStartingPoints`) so the prototype opens on the default state.

Which frames a shell needs:

| | Frames | Why |
|---|---|---|
| Required | 1440 Expanded, Collapsed, Panel open (or Inspector open); 1024 Expanded, Panel overlay; 768 Rail, Drawer open; 390 Tab bar, Drawer open | L1 compares states per width, L6 needs all four widths, L5 and L8 need each layer open once |
| Built by default, optional | 1440 Panel open / Dark, Menu open, Settings; 390 Detail | Theme check (L7), the workspace menu, the settings swap (L1 by slot), the phone panel as a full screen view |
| Optional, noted as unwired | 1440 Collapsed with the panel open, Settings collapsed; 1024 Collapsed; 768 Panel overlay | Toggles that would lead there carry an `unwired` reason until you build the frame and wire it |

The inspector archetype (workspace with inspector) is a config flag, not a separate script: set `archetype: 'inspector'` in `figma/04-screens.js`. It builds an `Inspector` page with the same frames; at 1440 the `Panel` Kind=Docked pane sits next to the list (no push padding, header 48 on the main header line), the selected row is filled, and at 1024 the same content opens as an overlay. Pick it with the rule in `SKILL.md` (Choosing an archetype).

## Refine and Extend in Figma

- Audit first: add the role contract to the existing frames (or rely on layer names), run `scripts/figma-audit.js`, screenshot every frame. That list is the work plan.
- Keep the structure, components and variants that exist. Fix what breaks a law: rebind raw values, move strokes inside, turn off clipping that cuts a ring, align header heights and baselines, fix the icon axis in the collapsed variant, add the missing Focus variant.
- Propose features (a collapsible sidebar, a panel, a tab bar) in the summary instead of drawing them. Extend builds exactly the named capability, fitted to the file's components and variables.
- Never detach instances to fix a value; change the main component or the variable.

## Verification

1. Run `scripts/figma-audit.js` through `use_figma` (set `PAGE` to the page with the root frames). Fix every FAIL. The output uses the same `PASS / FAIL / SKIP` lines as `scripts/audit.mjs`, plus `NOTE` lines for toggles left unwired on purpose.
2. Screenshot every root frame and look at each one. `node.screenshot()` inside `use_figma` returns the image inline; **one call returns at most 5 images and drops the rest without a warning**, so batch frames five at a time. `get_screenshot` renders at most 1x (a larger `maxDimension` does not upscale). For 2x detail, crop a region with a temporary slice and remove it after:

   ```js
   async function crop(frameId, x, y, w, h, scale = 2) {
     const f = await figma.getNodeByIdAsync(frameId), b = f.absoluteBoundingBox;
     const s = figma.createSlice(); s.x = b.x + x; s.y = b.y + y; s.resize(w, h);
     await s.screenshot({ scale }); // the slice captures everything inside its area
     s.remove();
   }
   await crop('12:34', 820, 0, 420, 60); // the header line where it meets the panel
   ```

   Crop the sidebar top, the rail, the header line where it meets the panel (divider and baseline), the drawer footer at 390, glyph boxes and every overlay.
3. Write the `SHELL-CHECK.md` equivalent (template in `verify.md`) with the audit summary, the frames reviewed and what a static file cannot show (real resize between breakpoints, focus traversal, screen readers).
4. Large builds: the reviewer brief in `verify.md` applies with the Figma screenshots.

## Code parity

- A Figma shell built from code, or meant to become code, uses the kit's values and names one to one: the same `shell/*` variables with `var(--shell-*)` code syntax, the same component names and properties (`State`, `Collapsed`), the same geometry. A design-to-code pass then maps variables to CSS custom properties without translation.
- From code to Figma: read the host's token map first and bind to the variables it names; do not create `shell/*` variables beside a host library.
- From Figma to code: load `figma-design-to-code`, then port with `porting.md`. Motion values come from the skill (`motion.md`), not from Smart Animate presets.

## Plugin API facts

Verified with `use_figma`. Each one cost a failed build once.

- `setSharedPluginData` namespace: letters, digits, `_`, `.` only.
- A paint opacity next to a bound color variable is dropped; alpha belongs in the variable.
- Writing a side stroke weight after binding another side unbinds it: set all, then bind.
- Auto layout includes strokes in layout unless `strokesIncludedInLayout = false`.
- `absoluteRenderBounds` is clipped by ancestors (`null` when fully clipped), so it cannot show a cut ring; compute the paint extent from strokes and effects.
- `leadingTrim = 'CAP_HEIGHT'` is Figma's `text-box: trim-both cap alphabetic`: an 11px "MC" in a 24px box measured 7.89 / 7.89px of ink clearance, against 8.39 / 7.39px untrimmed. Text styles can carry it.
- **A failed `use_figma` call rolls back every change it made**, pages included: fix the error and run the whole script again; there is no half-built state to clean up.
- **A sublayer hidden on an instance is missing from `children` and `findOne`.** After `hide(header, 'Crumb 2')` a later `findOne(n => n.name === 'Crumb 2')` returns `null`. Look nodes up before you hide them, and guard every lookup on an instance (`const t = find(...); if (t) ...`).
- **A fresh clone of a frame full of instances has its nested instance layers unloaded:** `findOne` on the clone misses most of them in the same call. Build a second frame instead of cloning it (the dark frame in `04-screens.js` is built, then its theme mode is switched).
- **`appendChild` returns nothing**, so `role(parent.appendChild(node))` throws; append, then use the node.
- **A nested instance's size bound to a variable cannot be overridden** (`resize` and `swapComponent` on a button inside a header instance left it at 44px). Change the variant or the main component.
- **`openTypeFeatures` is read only** on text nodes (assigning it throws "read-only property"), text styles have no OpenType field, and an SVG import with `font-feature-settings` or `font-variant-numeric` does not carry it either. Tabular figures therefore come from (a) a family whose default figures are tabular, or (b) setting Numbers: Tabular on the `shell/num` text style once by hand in the Figma UI (the Plugin API can neither set nor confirm it, so check a column of figures by eye). Measured widths of "1111", "0000", "7777" at 13px: Inter 25 / 33 / 31 (proportional); Roboto, Roboto Flex, Open Sans, Noto Sans, Lato, IBM Plex Sans and Source Sans 3 equal widths (tabular by default).
- Reactions can be set on instance sublayers; `ON_KEY_DOWN` takes `device: 'KEYBOARD'` and `keyCodes`; `transition: null` is instant; `CUSTOM_CUBIC_BEZIER` takes the kit's curves. Deleting a frame drops the interactions that led to it; a re-run of `04-screens.js` wires them again.
- `use_figma` starts every call on the first page: switch once with `setCurrentPageAsync`, load other pages with `page.loadAsync()` before reading them.
- `createNodeFromSvg` then `rescale(16 / 24)` scales strokes too (1.5 becomes 1); `outlineStroke`, `union`, `subtract` and `flatten` turn an icon (with mask cut-outs) into one fill-only vector.
- `get_screenshot` caps at 1x; `node.screenshot({ scale })` renders 2x and more, at most 5 images per call; a `createSlice()` crops a region and has `screenshot()` too.

## Starting from the kit

`figma/` holds `use_figma` scripts that build the kit in an empty file, in order:

| Script | Builds | Product content |
|---|---|---|
| `01-tokens.js` | Variables (`Shell theme`, `Shell structure`), text and effect styles | None |
| `02-base.js` | Every icon in its `ICONS` and `UTIL` tables, `Icon/Tile`, `Icon button`, `Button`, `Nav row`, `Tab item`, `Tooltip` | None; add an icon by adding a row to `ICONS` (outline, filled, optional cut, SVG on a 24 grid) |
| `03-components.js` | Workspace mark, Sidebar, Header, Detail, Panel, List header and row, Tab bar, Command menu, Workspace menu, Drawer | The `CONTENT` block: workspace and mark, nav items with icon names, groups, footer, user, primary action, tab count, list columns, panel title and fields, settings navigation, menu items |
| `04-screens.js` | One page per archetype with every frame in the table above, prototype, annotations | The `CONTENT` block: archetype, crumbs, page title, summary, rows, selected row, settings page, annotation copy |

- **Another product edits only the `CONTENT` blocks** (and adds icons to `ICONS`). Keep a copy of your blocks in a file and pack the script with them: `node scripts/figma-pack.mjs figma/03-components.js --content my-components-content.js`.
- **Re-runs keep what exists.** Each script finds its nodes by their `built` key and creates only what is missing, so manual fixes on components and frames survive a re-run. A deleted frame is rebuilt in its old place. To apply a CONTENT change to something that exists, name it in `REBUILD` (`['Sidebar']`, `['p1440']`, or `['*']`); `03` and `04` rebuild those in place and wire only toggles that have no working interaction. Rebuilt components leave old instances pointing at the removed ones, so rebuild the frames that use them too.
- They are for files without a design system; with a host library, use them as the geometry reference and bind to the host instead.

## The cheapest workflow

Every script is pasted as the `code` of a `use_figma` call, so its size is output you pay for. `node scripts/figma-pack.mjs <script>` strips comments and indentation (strings untouched), checks that the result parses and stays under the 50,000 character limit, and prints it.

| Script | Raw | Packed |
|---|---|---|
| `01-tokens.js` | 10 KB | 8 KB |
| `02-base.js` | 20 KB | 18 KB |
| `03-components.js` | 33 KB | 29 KB (about 21 KB of headroom for a larger CONTENT) |
| `04-screens.js` | 25 KB | 21 KB |
| `scripts/figma-audit.js` | 43 KB | 38 KB full; 10 to 17 KB for one to three checks |

1. Build once: 01, 02, 03, 04, each packed.
2. While iterating, re-run only the script you changed, with `REBUILD` naming only the nodes you changed, and audit only the checks you touched: `node scripts/figma-pack.mjs scripts/figma-audit.js --page Classic --only L2,D3` (or set `ONLY` in the script).
3. At the end run the full audit once and screenshot every frame.
