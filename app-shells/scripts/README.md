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
| L1 fixed-anchors | Center x and y of every `icon` and `anchor` outside content and panel, before and after collapse, panel toggle and nav swap, in both directions, plus samples at 25, 50 and 75% of the running transitions (animations paused and scrubbed). Tolerance 0.5px. In the collapsed rail, the hovered and the current item are square and have equal left and right insets. |
| L2 one-line | Every divider-like line in the chrome (region borders, single-side borders, 0-blur hairline shadows on regions and single-direction inset shadows, 0.5 to 1px filled boxes, `divider`) has the expected width and one color per surface tone (light or dark). Bottom edges of all pane headers are equal; an overlay panel's header is left out. Hover lines: the first and last row of every repeated list (3 or more siblings, 24 to 72px tall) and the first row after a non-row sibling (under a group header) are hovered with the pointer; where the background changes, the 3px bands around its top and bottom edge must hold no line darker or lighter than both the fill and the surface outside. |
| L3 nothing-clipped | First, last and current item of every nav group, sidebar open and collapsed (or drawer open on narrow widths), each with forced `:hover`, `:focus-visible`, `:active` (CDP) and in its current state. The paint rect (box-shadow offset, spread and half the blur, outline width plus offset, absolute `::before` and `::after` pills) is tested against every clip ancestor (overflow not visible, clip-path, contain paint). A cut over 0.5px is confirmed with a pixel diff after removing the clip. |
| L4 one-scroll-owner | Every element that actually scrolls is content, nav list or panel body. No horizontal page scroll. No page scroll next to a scrolling content region. Content scrolled 500px leaves every header in place. |
| L5 quiet-motion | Recorder from navigation start until 500ms after load with the collapsed state seeded: zero transitions or animations on shell elements. A pointer toggle starts animations; the keyboard shortcut starts none. With reduced motion, toggles run no transform animation. Breakpoint crossing: the viewport is resized in 4px steps from each audit width to the next smaller one and back, sampling every frame; the nav's visible right edge never moves against the resize (no flash of the full sidebar), and the content's left edge never lands in one frame (a step over 24px) while the nav edge is still travelling. |
| L6 content-width | Panel closed and open: content is at least as wide as nav, rail and panel, and at least `min(min-content, viewport)`. At or above the push threshold the open panel does not overlap content; below it, it does. |
| L7 chrome-contrast | Every visible text node in panels and layers against its composited background: 4.5:1 (3:1 for large text), in every theme. |
| L8 reachable | `nav`, `main` and banner landmarks exist. The first Tab lands on a skip link. Esc closes the open panel and focus returns to its toggle. Clicking a toggle twice opens then closes (catches outside-click handlers that close and reopen). |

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

`node scripts/selftest.mjs` (or `--fast` for two widths) runs the audit on `fixtures/broken.html`, a shell with ten seeded defects, and on `fixtures/clean.html`, the same shell with them fixed. It asserts that each defect is reported by the right law and that the clean shell has zero FAIL.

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
- Mobile tab bars, floating docks, safe areas and `100dvh` behavior on real devices are not covered.
