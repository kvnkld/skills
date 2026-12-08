# Access: landmarks, focus, shortcuts (L8)

A shell is the part of the app a keyboard or screen reader user meets first and most often.

## Landmarks

- One `header` (banner), one `nav` per navigation with an `aria-label` ("Main", "Settings"), one `main` for content, `aside` (complementary) for panels and inspectors.
- A skip link ("Skip to content") is the first focusable element and becomes visible on focus.
- The current nav row has `aria-current="page"`. Collapsible groups use a button with `aria-expanded` and `aria-controls`.
- Icon-only controls (rail items, toggles, header icons) have an accessible name; the tooltip text is not enough on its own.

## Focus order

- Tab order follows the visual order: skip link, workspace switcher, search, nav, header, content, panel.
- Focus rings are visible on every interactive element (`:focus-visible`), never clipped (L3), and use the host's focus style.
- Opening a panel, drawer, menu or dialog moves focus into it; closing returns focus to the element that opened it.
- Drawers and dialogs trap focus while open. Panels that push content do not trap; Tab moves on to the content.
- Optional: F6 (and Shift + F6) cycles focus between regions (nav, header, content, panel), as desktop apps do.

## Shortcuts

| Keys | Action |
|---|---|
| Cmd or Ctrl + K | Command menu or search |
| Cmd or Ctrl + B | Collapse or expand the sidebar |
| Cmd or Ctrl + I | Toggle the details panel (if the product has one) |
| Esc | Close the topmost layer |
| Up / Down inside a panel | Previous or next item |

- Shell shortcuts apply only while focus is inside the app. Ctrl + B and Ctrl + I collide with browser bookmarks and page info in some browsers (Firefox on Windows and Linux); prefer the Cmd variants on macOS, keep a visible button for every shortcut, and offer a remap when shortcuts matter.
- Never override shortcuts the browser or OS owns. Ignore single-key shortcuts while typing in a field.
- Show shortcuts in tooltips and menus as small chips, and keep them consistent everywhere.
- Shortcut-triggered changes are instant (`motion.md`).

## Outside click

- Outside-click handlers ignore the toggle that opened the layer, so a second click on the toggle closes instead of reopening.
- Use `pointerdown` for outside detection and check `event.composedPath()` against the layer and its triggers.

## Touch and reduced motion

- Hit areas at least 40px on touch; rail items and tab bar items included.
- No hover-only affordances on touch; anything revealed on hover has a visible alternative.
- `prefers-reduced-motion: reduce` drops movement and keeps fades (`motion.md`).
