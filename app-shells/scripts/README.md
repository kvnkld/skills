# Audit

`audit.mjs` loads a running shell in headless Chromium and measures the eight frame laws at several widths. Every line it prints is a number you can check, not a matter of taste.

## Usage

```
node scripts/audit.mjs <url|file> [--widths 1440,1024,768,390]
  [--expect line-width=0.5,push-threshold=1100,min-content=480,contrast=4.5]
  [--config shell.audit.json] [--json] [--shots <dir>]
```

- `<url|file>`: a dev server URL or a local HTML file (query strings are kept, so `kit/index.html?archetype=inset` works).
- `--widths`: viewport widths, each checked separately. Heights are 900px, or 844px at 480px and below.
- `--expect`: host values that differ from the defaults. A host design system with 1px lines passes `line-width=1`.
- `--config`: role mapping and drivers for hosts without the contract. `shell.audit.json` in the working directory is read automatically.
- `--json`: machine readable report (results, findings, summary).
- `--shots <dir>`: saves `<width>-expanded.png`, `<width>-collapsed.png`, `<width>-panel.png`.
- Exit code 0 means no FAIL, 1 means at least one FAIL, 2 means setup error (no Playwright, no browser, page did not load).

Requirements: Node 18+, `playwright-core` or `playwright` in the host project or in this skill folder (`npm i -D playwright-core`), and a Chromium that Playwright can find (`npx playwright install chromium`, or any cached one in `~/Library/Caches/ms-playwright`, `~/.cache/ms-playwright` or `PLAYWRIGHT_BROWSERS_PATH`). The browser runs with a real device scale factor of 2. With device-scale emulation alone, Chromium snaps borders and thin boxes to whole CSS pixels, so a 0.5px hairline would read and paint as 1px.

From the skill folder: `npm run audit -- <url>` and `npm run selftest`.

## Contract

The audit finds regions through `data-shell` attributes. One element can carry several roles separated by spaces (`data-shell="toggle-nav anchor"`).

| Role | On |
|---|---|
| `root` | Shell root, carries `data-collapsed`, `data-panel`, `data-ready`, `data-instant` |
| `nav`, `rail` | Navigation column, separate rail if any |
| `header` | Each pane header (nav, main, panel) |
| `content` | Main scroll region |
| `panel` | Right panel, inspector, drawer |
| `divider` | Explicit divider elements |
| `nav-item`, `icon` | Nav rows and the icon inside each |
| `anchor` | Elements that must never move (workspace switcher, search, header controls) |
| `toggle-nav`, `toggle-panel` | The toggles |
| `layer` | Menus, popovers, tooltips, dialogs |

Optional, add `data-shell-scroll` to a scroller inside content that is meant to scroll vertically (a chat log, a board column).

State is driven in this order:
1. `window.__shellAudit.set({ collapsed, panel, nav, theme })` with `get()` returning `{ collapsed, panel, nav, navs?, themes? }`. `navs` enables the nav swap check, `themes` the per-theme contrast check.
2. A pointer click on the first visible, unobscured `toggle-nav` or `toggle-panel`.
3. Keys from the config.

State is read from the hook, else from `data-collapsed` and `data-panel` on the root (`false`, `0`, `closed`, `off`, `none` count as off), else from the config selectors, else from the nav width and panel visibility.

## Config: shell.audit.json

Only needed when the host cannot carry the attributes or uses other drivers. Every key is optional.

```json
{
  "roles": {
    "root": "#app-shell",
    "nav": "aside.sidebar",
    "header": ".sidebar-header, .page-header, .inspector-header",
    "content": "main",
    "panel": ".inspector",
    "nav-item": ".sidebar a",
    "icon": ".sidebar a svg",
    "anchor": ".workspace-switcher, .search-trigger",
    "toggle-nav": "[aria-label='Toggle sidebar']",
    "toggle-panel": "[aria-label='Toggle inspector']",
    "layer": "[role='menu'], [role='dialog']"
  },
  "state": { "collapsed": ".sidebar.is-collapsed", "panel": ".inspector.is-open" },
  "keys": { "toggle-nav": "Meta+b", "toggle-panel": "Meta+i" },
  "shortcut": "Meta+b",
  "seed": { "query": "collapsed=1", "storage": { "key": "sidebar", "value": "collapsed" } },
  "themes": [
    { "name": "light", "colorScheme": "light" },
    { "name": "dark", "colorScheme": "dark" },
    { "name": "dim", "query": "theme=dim" },
    { "name": "contrast", "attribute": { "data-theme": "contrast" } },
    { "name": "brand", "className": "theme-brand" },
    { "name": "night", "hook": { "theme": "night" } }
  ],
  "navSwap": { "nav": "settings" },
  "expect": { "line-width": 1, "push-threshold": 1200, "min-content": 560 },
  "widths": [1440, 1280, 1024, 768, 390],
  "settleMs": 400
}
```

- `seed` is how the load check restores the collapsed state before first paint. The default is the query `collapsed=1`. Set `"seed": false` to test a plain load.
- `shortcut` defaults to trying `Meta+b`, then `Control+b`.
- Without `themes` (and no `themes` from the hook), contrast is checked with the light and dark color scheme.

## What each law checks

| Law | Measures |
|---|---|
| D1 glyph-centering | Detail check. Every element with 1 to 3 characters of text in a box of 10 to 40px with its own fill, ring or border (initials, tiles, count badges, key chips), up to 3 per class: a device-scale screenshot of the box, then the first and last ink rows (pixels more than 35% of the way from the fill to the text color, outer 12% ignored). The gap above the ink equals the gap below within 0.5px. |
| D2 one-current | Detail check. Clicks every visible `nav-item` once (up to 24, reloading when a click swaps the navigation away) and after each click counts visible `aria-current` items per navigation (`rail`, each `nav` or `role=navigation`, tablists; breadcrumbs excluded). More than one per navigation fails. |
| D3 page-frame | Detail check. The first `h1`, `h2` or `role=heading` near the top of the content is the page title. It must not equal the header's current crumb (`aria-current` in the main header, else its last crumb), and its text must start on the left edge of the first text or icon of the block below it. Skipped when the content has no title. |
| L1 fixed-anchors | Center x and y of every `icon` and `anchor` outside content and panel, before and after collapse, panel toggle and nav swap, in both directions, plus samples at 25, 50 and 75% of the running transitions (animations paused and scrubbed). Tolerance 0.5px. In the collapsed rail, the hovered and the current item are square and have equal left and right insets. |
| L2 one-line | Every divider-like line in the chrome (region borders, single-side borders, 0-blur hairline shadows on regions and single-direction inset shadows, 0.5 to 1px filled boxes, `divider`) has the expected width and one color per surface tone (light or dark). Bottom edges of all pane headers are equal, and so are the baselines of their first visible text (from the font's ascent box); an overlay panel's header is left out. Hover lines: the first and last row of every repeated list (3 or more siblings, 24 to 72px tall) and the first row after a non-row sibling (under a group header) are hovered with the pointer; where the background changes, the 3px bands around its top and bottom edge must hold no line darker or lighter than both the fill and the surface outside. |
| L3 nothing-clipped | First, last and current item of every nav group, sidebar open and collapsed (or drawer open on narrow widths), each with forced `:hover`, `:focus-visible`, `:active` (CDP) and in its current state. The paint rect (box-shadow offset, spread and half the blur, outline width plus offset, absolute `::before` and `::after` pills) is tested against every clip ancestor (overflow not visible, clip-path, contain paint). A cut over 0.5px is confirmed with a pixel diff after removing the clip. In every state it visits, a text in a `nav` or `panel` that runs past its clipping box (or the region) without `text-overflow: ellipsis` on that box fails. |
| L4 one-scroll-owner | Every element that actually scrolls is content, nav list or panel body. No horizontal page scroll. No page scroll next to a scrolling content region. Content scrolled 500px leaves every header in place. |
| L5 quiet-motion | Recorder from navigation start until 500ms after load with the collapsed state seeded: zero transitions or animations on shell elements. A pointer toggle starts animations; the keyboard shortcut starts none. With reduced motion, toggles run no transform animation. Breakpoint crossing: the viewport is resized in 4px steps from each audit width to the next smaller one and back, sampling every frame; the nav's visible right edge never moves against the resize (no flash of the full sidebar), and the content's left edge never lands in one frame (a step over 24px) while the nav edge is still travelling. |
| L6 content-width | Panel closed and open: content is at least as wide as nav, rail and panel, and at least `min(min-content, viewport)`. At or above the push threshold the open panel does not overlap content; below it, it does. |
| L7 chrome-contrast | Every visible text node in panels and layers against its composited background: 4.5:1 (3:1 for large text), in every theme. |
| L8 reachable | `nav`, `main` and banner landmarks exist. The first Tab lands on a skip link. Esc closes the open panel and focus returns to its toggle. Clicking a toggle twice opens then closes (catches outside-click handlers that close and reopen). Below 560px, every link and button in a header or in a bottom navigation must own a 44px square around its centre (`elementFromPoint` at the four edges; padding or a pseudo-element may provide it). |

## Reading findings

```
PASS L1 fixed-anchors @1440
FAIL L3 nothing-clipped @1024: a.nav-item "Projects" (last in group 1) pill shadow cut by div.group-body (overflow hidden) by 2.5px (current, hover, pressed; sidebar open, collapsed)
SKIP L1 fixed-anchors @390: collapse: no anchor visible in both states at this width
app-shells audit: 29 pass, 2 fail, 1 skipped
```

- Each FAIL names the element (tag, first class, visible label), the state, the measurement and the culprit. Fix the cause, not the symptom: give the clipping container an inner bleed, keep the icon on one axis, restore state before first paint.
- A PASS can carry `(skipped: ...)` for parts it could not run.
- A SKIP means the audit could not measure: usually a missing role, a state it could not reach or nothing visible at that width. Add the role or the hook instead of ignoring it. Skips at phone widths for the rail and collapse are normal when the nav becomes a drawer.
- Never make a FAIL pass by hiding the element, removing the role or loosening `--expect` beyond the host's real tokens.

## Self-test

`node scripts/selftest.mjs` (or `--fast` for two widths) runs the audit on `fixtures/broken.html`, a shell with fourteen seeded defects, and on `fixtures/clean.html`, the same shell with them fixed. It asserts that each defect is reported by the right law and that the clean shell has zero FAIL.

| Defect in broken.html | Caught by |
|---|---|
| (a) active pill and focus ring clipped by an overflow hidden group | L3 |
| (b) icons drift 2px on collapse | L1 |
| (c) 1px dividers in two colors, header bottoms 4px apart | L2 |
| (d) sidebar transitions run on load when the collapsed state is restored | L5 |
| (e) panel toggle closes and reopens through the outside-click handler | L8 |
| (f) horizontal page scroll at 390px | L4 |
| (g) hairlines stay on the edges of a hovered row | L2 |
| (h) avatar initials 1.5px above their ink centre | D1 |
| (i) parent and child nav items current together (prefix match) | D2 |
| (j) content jumps 240px while the sidebar slides out at the drawer breakpoint | L5 |
| (k) the panel title 2px below the main header's baseline, divider lines aligned | L2 |
| (l) a long nav label clipped by its row without an ellipsis | L3 |
| (m) a page title that repeats the current crumb and starts 8px left of the rows' text | D3 |
| (n) 32px header buttons on a phone | L8 |

## Limits

The audit measures invariants on what it can see and drive. It does not judge taste, copy, hierarchy or whether a layout suits the product; screenshots and a reviewer do that. Known blind spots:

- Only elements with roles are measured. An unmarked anchor can move, an unmarked popover can leak ink.
- Hover and focus are forced with CSS pseudo states. Hover indicators driven by JavaScript (a sliding highlight, a shared tooltip) are not triggered.
- Paint rects ignore filters, `drop-shadow()`, transforms on the ring and pseudo elements that are not absolutely positioned. Items that escape a clip ancestor through fixed or absolute positioning can be reported as cut. Blur counts at half its radius, so very faint shadow tails are not reported.
- Divider detection skips lines drawn with gradients, SVG, images, or pseudo elements, and lines inside the content region. The hover line check does see those, because it reads pixels.
- D1 measures text only; an icon in a square is not checked. Mixed-case text with descenders is centred on its full ink, which may not be what the design wants.
- D2 clicks real nav items. On a multi-page app it follows real links; run it against a test environment.
- The crossing check only resizes between the widths you pass, so a breakpoint between two widths is crossed, one outside them is not. Pass widths on both sides of every step of your ladder.
- Contrast uses background colors only. Background images, gradients, backdrop filters and content painted under a positioned panel are not composited.
- The load check sees CSS transitions, CSS animations and Web Animations that start within 500ms after load. Motion driven frame by frame from JavaScript (requestAnimationFrame style updates) is not detected.
- Keyboard checks cover the collapse shortcut, the first Tab and Esc on the panel. Focus order beyond the skip link, F6 region cycling, focus traps in dialogs and screen reader output are not checked.
- Layers (menus, popovers) are only checked when they are open at load; the audit does not open them.
- Floating docks, safe areas and `100dvh` behavior on real devices are not covered; tab bars only for their 44px targets.

## Figma audit

`figma-audit.js` measures the same laws inside a Figma file. It is a Plugin API script for the Figma MCP: paste it as the `code` of one `use_figma` call (load the `figma-use` skill first). It only reads; it changes nothing.

```
node scripts/figma-pack.mjs scripts/figma-audit.js --page Classic            # the whole audit, packed (38 KB)
node scripts/figma-pack.mjs scripts/figma-audit.js --page Classic --only L2,D3 # only the checks you touched (10 to 17 KB)
```

1. Set `PAGE` to the page that holds the root frames (`use_figma` starts every call on the first page), and `ONLY` to a list of checks while you iterate. Adjust `EXPECT` when the host differs (`lineWidth: 1` for a 1px system, `pushThreshold`, `widths`, `touch`, `safeTop`, `safeBottom`). The packer's `--only` drops the other checks from the paste; `ONLY` alone only skips running them.
2. Roles come from shared plugin data `("app_shells", "role")`, state from `("app_shells", "state")` on each root frame (contract in `references/figma.md`). A file without any role data falls back to layer names (`Sidebar`, `Header`, `Content`, `Panel`, `Nav row`, `Icon`, `Workspace`, `Search`, `User`) and says so in the summary line.
3. It returns the same lines as `audit.mjs`, tagged by frame width, `@components` for component sets and `@file` for the whole page, plus `NOTE` lines for toggles a root frame lists as unwired on purpose:

```
PASS L2 one-line @1440
FAIL L2 one-line @1440: header text baselines differ in "Classic: 1440 / Panel open": "Projects" 28.73px, "Details" 31.41px
FAIL L3 nothing-clipped @390: "Classic: 390 / Drawer open": "samantha.rivera-castella" runs 65.5px past "Lines" (truncate it)
NOTE L5 quiet-motion @1024: "Classic: 1024 / Expanded": Toggle sidebar unwired on purpose: collapses as at 1440; a 1024 collapsed frame is optional
app-shells figma audit: 49 pass, 2 fail, 0 skipped, 9 notes (13 root frames on "Classic")
```

| Check | Measures in the file |
|---|---|
| D1 glyph-centering | Text of 1 to 3 characters in a 10 to 40px box with a fill or stroke: ink (`absoluteRenderBounds`) top gap equals bottom gap within 0.5px, left equals right within 1px for single glyphs |
| D2 one-current | Per navigation (`nav` role: sidebar, rail, tab bar, drawer): exactly one item with `State=Current` (or plugin data `current`), filled icons only on current items |
| D3 page-frame | The main header's last own text (a crumb, or the phone title; button labels inside instances are ignored) differs from the page title (role `title`, else the largest text near the top of the content); the title's x equals the x of the first `row`'s first text. A phone frame without a page title passes when its header has a title |
| L1 fixed-anchors | Centres of icons and anchors outside content, panels and layers, between every pair of root frames of one width and theme (an anchor that changes size holds if its centre or an edge holds; anchors with a `slot` are matched by slot); the same across the variants of any component set with a `Collapsed` property; in collapsed frames, rail icons on the rail centre and filled rail items square with equal insets |
| L2 one-line | Every stroke side, divider rectangle and 0-blur ring outside content: weight equals `lineWidth`, weight bound to a variable, one line color per frame (focus rings excluded); pane header bottoms on one y and their first texts on one baseline (overlay panels and drawers excluded; baseline from the line box, Inter metrics); no visible `Line top` or `Line bottom` on a filled `row`, and no visible `Line top` on the row after it |
| L3 nothing-clipped | For every visible layer inside a `clipsContent` frame (the root frame excluded): strokes outside the box and drop shadows (half the blur, plus spread and offset) against the clipping frame; nav rows cut sideways; in every `nav` and `panel`, texts that run past their parent's padding box or the region, and nav or anchor texts that wrap without truncation |
| L4 one-scroll-owner | The root frame does not scroll; `content` scrolls vertically and clips; every scrolling frame is content, inside a nav or inside a panel; no header inside a scrolling frame; no child runs past the content or the frame edge |
| L5 quiet-motion | No After delay interaction; key triggers have no transition; pointer triggers to another state have a transition, not linear, 100 to 400ms; closing a panel or drawer is faster than opening it. A toggle without an interaction fails, unless the root's `unwired` plugin data lists it with a reason: then it is a `NOTE` |
| L6 content-width | A root frame at each of `widths`; content at least as wide as every nav and panel and at least `minContent`; at or above `pushThreshold` an open panel does not cover content, below it the content does not shrink; drawer width 244 from 560 to 719 and `min(320, width - 56)` below 560 |
| L7 chrome-contrast | Every text on a panel or layer: color bound to a variable, contrast against the composited fills behind it at least `contrast` (3:1 from 24px), per theme frame; the surface sets its own bound background |
| L8 reachable | `nav`, `header` and `content` present; an annotation (or plugin data `notes`) on the root frame; an Esc key trigger where a panel or drawer is open; toggles named; the nav item component set has a Focus variant with a visible ring. On frames under 560px: toggles and `Actions` buttons in the header and the bottom navigation's items at least `touch` square; the header starts at least `safeTop` from the top; the lowest nav item or anchor outside the content (tab bar, drawer foot) ends at least `safeBottom` above the bottom |
| T1 tokens-bound | Solid fills and strokes bound to variables or styles, radii below a full pill bound, effects from an effect style; layers marked as product data (`data`) are skipped |

Limits: it measures one page per run and only frames with the `root` role (or, without any roles, top-level frames that contain a `Content` layer). It cannot see motion between breakpoints, focus traversal, real scrolling or screen readers; the prototype and annotations describe those and the screenshots show them. Contrast uses solid fills only. The baseline uses Inter's metrics, exact when the compared texts share a family. Annotations are not readable without permission to view them; then the audit relies on plugin data `notes`.

Verified on two builds by `figma/` (13 root frames each at 1440, 1024, 768 and 390): the default content as `classic` and a CRM content as `inspector`, each 51 pass, 0 fail, 0 skipped, 9 notes. Seeded defects reported: a crumb that repeats the page title (D3), a panel header without its bottom padding (L2, 2.68px baseline difference), a drawer email that no longer truncates (L3); earlier, an icon 2px off in the collapsed Sidebar variant (L1), a 1px unbound header stroke (L2), an outside focus ring cut by a clipping group (L3), two current rows (D2) and avatar initials without cap trim (D1).

## Packing Figma scripts

`figma-pack.mjs` prints a Figma script ready to paste: comments, indentation and blank lines removed outside strings and template literals, the result parsed as an async function and refused over 50,000 characters. Options: `--content <file>` swaps in your own `const CONTENT = {...};` block, `--page <name>` sets the audit's `PAGE`, `--only <ids>` keeps only those audit checks (`// @part` markers), `--stats` prints sizes to stderr.
