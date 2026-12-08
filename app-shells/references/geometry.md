# Geometry

Sizes, insets, lines, radii and scroll rules for the frame. Numbers are defaults; a host design system overrides values, never the rules. Motion lives in `motion.md`, nav row details in `navigation.md`.

Contents: icon axis, rows and fields, lines (L2), radii, inset frames, clipping (L3), scrolling (L4), layers, width budget.

## Icon axis (L1)

- Choose one vertical icon axis for the whole sidebar and keep it in every state. Default: icon center at x = 24px from the sidebar's left edge.
- The collapsed rail is twice the axis: 48px. The axis is then the rail's center, so nothing moves when the sidebar collapses; only labels fade and clip.
- On a rail, the gap from an icon to the screen edge is never smaller than the gap from that icon to the content frame. A gutter on the content side of the rail makes the right gap larger. Drop that side of the gutter, or widen the rail until the icon sits in the middle of the two edges. Equal is the aim. More space on the right is a fail.
- Rows keep their left geometry in both states. In the rail only width, right padding and label opacity change. Never change left padding, left margin or `justify-content` on collapse.
- Every icon-led element sits on the axis: workspace mark, search icon, nav icons, group chevrons turned into dividers, footer avatar. Check them all.
- Check the math: `row margin-left + row padding-left + icon width / 2 = axis`. With 8px scroll padding, 8px row padding and a 16px icon: 8 + 8 + 8 = 24.

## Rows and fields

| Element | Default | Rule |
|---|---|---|
| Nav row | 30px tall, padding `0 10px 0 8px`, gap 8px icon to label, 1px between rows | Rows never wrap; labels truncate with an ellipsis, in the sidebar and in the drawer (in the collapsing rail they clip while they fade) |
| Collapsed row | 30 x 30 square | Hover and active backgrounds are perfect squares, equal left and right inset in the rail |
| Workspace switcher, user row | 32px tall, mark or avatar 24px | Equal space around the mark on all four sides (here 4px); the collapsed state is a 32 x 32 square. The name starts on the nav label axis: 4px after the 24px mark (8 + 4 + 24 + 4 = 40 = 8 + 8 + 16 + 8). Names and emails truncate with an ellipsis |
| Search field | Same height as a nav row (30px) | One vertical rhythm in the sidebar. Trailing chips (shortcut hints) are equidistant from the right, top and bottom edges: right inset = (field height - chip height) / 2 |
| Group label | 26px, 12px medium, chevron at the right | In the rail it becomes a centered divider of the same line token, keeping its height so the rows below do not move. A group that is the first item in the list (settings "Account") has no extra top margin and uses the nav row height, so its top edge and its height match the first row of the other navigation ("Home") |
| Group spacing | Search to first group = group to group (about 14px) | One spacing value for one relation |
| Content header | 48px, padding 0 12px, controls 28px | Only the toggle, the breadcrumb and one right cluster. No decorative separators; whitespace does the job. On phones the controls are 44px targets with no gap between them and padding 0 2px, so the 16px icon still sits on the 16px page edge |
| Icons | Line icons 16px; filled marks (logos, colored tiles) 14px centered in a 16px slot | One icon family, one stroke weight. Filled marks look larger at the same size |
| Footer account block | The account row is its own block, separated from the footer's nav rows by a divider | Space above that divider equals space below it, and equals the space between the footer's top divider and its first row (default 7.5px: 8px padding minus the 0.5px line). It is not one more nav row in the same rhythm |

Padding defaults agents pick are usually 2px too loose. Tighten before you add.

## Glyphs in boxes

- Every glyph inside a box is centered on its ink, not on its line box: letter avatars and initials, colored team or workspace tiles, count badges, key chips, an icon in a square. A circle with "MC" and a 14px tile with "C" use the same rule as the activity avatars. If the activity letters look centred and the tiles sit high, the tiles are wrong. Measured on the rendered result, the ink's top gap equals its bottom gap within 0.5px (and left equals right for single glyphs).
- Fonts center the line box, and the line box includes ascender and descender space, so capitals sit 0.5 to 1px high in small boxes, especially in colored shapes. Trim the line box to the ink: `line-height: 1; text-box: trim-both cap alphabetic;` with `place-items: center`. Where `text-box` is not supported, nudge with a measured translate, not a guess. Do not add `padding-top` on a text button to push a label down. That is how Previous and Next end up low in a drawer. Icon-only buttons use `place-items: center` and no extra top padding. The label's ink is centred in the button.
- Choose the font size so the cap height and the box differ by an even number of device pixels (Inter: cap height is 0.727em, so 8.25px gives 6px caps in a 14px tile, 11px gives 8px caps in a 24px avatar). Otherwise the baseline snaps half a pixel off center.
- Keep glyph boxes on the pixel grid. Unitless line heights (13px at 1.4 is 18.2px) stack up to fractional row positions, the box lands between device pixels and the text snaps half a pixel off its centre. Rows and lists that hold avatars or badges use whole-pixel line heights.
- Measure it, do not eyeball it: screenshot the box at device scale 2 and compare the first and last ink rows with the box edges. The audit does this (D1).

## Lines (L2)

- One line token for every structural divider: sidebar edge, header bottom, pane splits, panel sections, list separators. Default 0.5px at `rgba(0,0,0,.10)` in light chrome and `rgba(255,255,255,.10)` on dark chrome.
- With a host line width (for example 1px), every divider, ring and hairline uses it; 0.5px appears only if the host uses it. Tell the audit: `--expect line-width=1`.
- The line token equals the ring of inputs, so fields and dividers read as one system.
- **Header dividers of adjacent panes share one y.** Panel header height = main header bottom y minus panel top y (an inset or floating panel is shorter by its inset, plus any gutter difference). Measure it; do not eyeball it. Overlay panels have their own rule (`panels.md`).
- **Adjacent pane headers share the text baseline too.** A floating panel that starts 5px lower than the main header has a 43px header; centred in it, its title sits 2.5px below the main title. Pad the panel header's bottom by the same offset (panel top minus main header top), so its title and buttons sit on the main header's centre line. Every pane header title and the sidebar's workspace name share one baseline (within 0.5px); the audits measure it (L2).
- Section dividers inside panels and sheets run edge to edge: negative margin on the divider, padding on the sections.
- Space on both sides of a divider is equal. The gap from the row above to the line equals the gap from the line to the row below, and both equal the gap between that block's other divider and its first row.
- A hover, pressed, selected or focus fill replaces the hairlines it touches. No hairline may cut through a fill or sit on its edge: the line above and the line below a filled row both fade with the fill, including the line under a group header and the line under the last row. Draw each line as part of one row (its top edge, plus the bottom edge of the last row) so the row that fills can hide both.
- Prefer a hairline ring as `box-shadow: 0 0 0 var(--shell-line-w) var(--shell-line)` on containers, so corners stay crisp. Use `inset` when the line must sit inside.
- A clip container must extend at least 1px past any hairline it contains, or the line disappears.
- 0.5px lines need a check at device pixel ratio 1 as well. If one vanishes, use a scaled pseudo-element rather than going to 1px.

## Radii

- One control radius for buttons, inputs, search, icon buttons, nav rows, menu and command items (default 8px). No pills unless the brand uses pills for every control.
- Outer radius = inner radius + the padding between them. A 4px gutter around 8px controls means a 12px card; an 8px tile around an 8px icon container means 16px.
- An inset content card on chrome: 10px. A panel card in an inset shell uses the same frame radius. A floating panel on a flush shell uses the panel radius (12px).

## Inset frames

- An inset content card has the same gutter on all four sides (default 4px), so the radius is visible on the left as well as the top. A card that rounds the top and stays square against the sidebar is wrong. The frame radius and the sidebar's corner radius are the same curve.
- A column header, and the selected row under it, keep at least 8px of the content surface on every side. They do not sit on the frame edge. The inspector uses the same inset.
- Draw the card's hairline inside the card (an inset ring on a pseudo-element above the card's content), not as an outer ring. An outer 0.5px ring on the side without a gutter falls inside the sidebar's box and the sidebar paints over it, so the card looks cut on that side. Check every edge of the card at device scale 2.
- In inset shells a right panel is a second card with the same radius, shadow and gap as the gutter. It pushes the content card; it never overlaps it.
- Light chrome and content are one step apart (about `#F9F9F9` against white). The difference is meant to be small.
- Dark chrome (a dark theme, or a host whose chrome is dark) needs its own ink scale (inactive about 55% white, dim about 40%, active white) and white-alpha lines. Surfaces that leave the frame reset their colors (L7).

## Clipping (L3)

- Every `overflow: hidden`, `overflow: clip`, `clip-path` or `contain: paint` is a suspect. List them before you finish.
- Collapsible groups animate with `grid-template-rows: 0fr` to `1fr` and need `overflow: hidden` on the inner element. Give that element an inner bleed so rings and shadows survive: `margin: 0 -4px -4px; padding: 2px 4px 4px`.
- Check the first and last item of every group in hover, focus-visible and active, expanded and collapsed. Those are the ones that get cut.
- Scroll containers clip too: add padding so focus rings of the first and last row stay inside.
- Decorative layers (glows, gradients, environment stripes) sit below the header content: give them a lower `z-index` and lift the content.

## Scrolling (L4)

- The page body does not scroll. The shell is `height: 100dvh` with `overflow: hidden` at the root; content, the nav list and panel bodies are the only scroll containers.
- The header, sidebar header and footer never scroll with content.
- Nested scrollers inside content exist only on purpose (a table with sticky header inside a page is fine; a page inside a page is not).
- Custom scrollbar in every scroll container: about 5px thumb, fully rounded, light neutral, 2px from the edge, track margin at least the frame radius so the bar stays inside the curve and does not flatten a corner. `scrollbar-gutter: stable` so content never jumps when a scrollbar appears. A bar that ignores the radius, or a radius on the top with none on the left, is a fail.
- No horizontal scroll at any width. Check 390px.
- Scroll edges fade with a background-colored mask instead of a hard cut where content scrolls under a sticky element.

## Layers

One z-index scale for the whole shell, defined once (the kit's `--shell-z-*` tokens, plus app-level layers above):

| Layer | z-index |
|---|---|
| Header content above decorative backgrounds | 1 |
| Floating or overlay panel | 20 |
| Tab bar or floating dock | 25 |
| Sidebar while it overlays (drawer column) | 30 |
| Drawer backdrop | 35 |
| Drawer | 40 |
| Dialog and its backdrop | 60 |
| Toasts | 70 |
| Menus, popovers, tooltips | 90 and up (tooltips highest) |

The tab bar sits below drawers and dialogs; content and panels get bottom clearance equal to its height.

Menus opened inside dialogs or panels portal to the top layer instead of being clipped.

## Width budget (L6)

- Content is always the widest region. Below that, the shell must change shape (collapse, overlay), not squeeze content.
- Default sidebar 244px expanded, 48px collapsed. Right panel `clamp(320px, 30%, 420px)` of the shell width. Content minimum about 480px. Panels push only when all three fit (about 1100px); otherwise they overlay.
- Drawer width: from 560 to 719px the drawer is the sidebar width (244px). Below 560px it is `min(320px, 100vw - 56px)`: 320px on a 390 phone, 264px on a 320 phone. The 56px strip of the page beside it stays visible under the scrim and closes the drawer on tap. The drawer overlays, so the content keeps its full width underneath. It never shrinks toward the icon rail.
- Page layouts inside content: wide pages up to 1440px then centered; narrow pages (settings, forms) a centered 1024px or smaller column. Page padding 40px desktop, 16 to 24px on phones, plus bottom clearance when a floating dock or tab bar overlaps content.
