# Collapse and the responsive ladder

How the shell changes shape with width, how the sidebar collapses, and resizable panes.

## The ladder

Write one ladder per shell and implement it with container queries on the shell root when the shell may render at different sizes (embedded previews, split screens), or media queries otherwise.

| Shell width | Navigation | Panels | Header |
|---|---|---|---|
| 1100px and up | Full sidebar (user can collapse to rail) | Push | Full |
| 1000 to 1099px | Full sidebar or rail, user choice remembered | Overlay | Full |
| 720 to 999px | Rail; the full sidebar opens as an overlay drawer | Overlay | Full |
| 560 to 719px | Drawer only, opened from the header | Overlay | Toggle opens drawer |
| below 560px | Bottom tab bar for primary areas, drawer for the rest | Full screen view or sheet | Title, back, one action |

These are the kit's defaults (`kit/shell.css` section 13). The push rule: panels push when the shell is at least nav width + panel width + content minimum + gutters wide (244 + `clamp(320px, 30%, 420px)` + 480 is about 1100px); below that they overlay. The audit widths 1440, 1024, 768 and 390 land on four different steps.

Adjust breakpoints to the product, keep the order. Never squeeze content below its minimum to keep a region visible.

## Crossing a breakpoint

People drag window edges and split screens, so every step of the ladder is crossed continuously and back and forth. A crossing is one motion from the old resting state to the new one; it never passes through another state.

- **Rail to drawer:** the rail leaves as it is (rail geometry, 48px): it slides out to the left while the content edge follows it, or its width collapses to 0. It never widens to the full sidebar on the way out. Coming back, the rail slides in with the content edge. Keep the nav column in the flow with its width animating to 0 and translate the rail by its own width, so the rail's right edge and the content's left edge are the same line on every frame.
- **Drawer state resets closed without animating open.** If a drawer is open when the width crosses a step, it closes instantly into the new resting state. A drawer never opens or closes as a side effect of resizing.
- **The drawer's open geometry is applied while it is off screen.** Opening: switch to the full sidebar geometry instantly while still hidden, then slide in. Closing: slide out, then switch back to the rail geometry once hidden. The drawer never grows or shrinks while visible.
- **Drawer width: the sidebar on tablets, wide on phones.** From 560 to 719px the drawer is the sidebar width (244px). Below 560px it is `min(320px, 100vw - 56px)`: 320px on a 390 phone, 264px on a 320 phone, so labels and the account's email keep room. A 56px strip of the page always stays visible beside it under the scrim, and tapping it closes the drawer. It never collapses toward the icon rail. Long labels, the workspace name and the account's name and email still truncate with an ellipsis, never wrap.
- Changes caused by resizing either animate as one clean move or are instant. A two-step (flash open, then close) is a bug. So is a jump of the content by the rail width.
- Verify by resizing in 1 to 2px steps across each step of the ladder, both directions, and sampling the nav's visible right edge and the content's left edge every frame. Both must move monotonically from the old value to the new one. The audit samples this (L5).

The same applies inside the content: columns that drop out as the content narrows fade while the remaining columns slide (`content.md`).

## Collapsing the sidebar

- Toggle: a button at a stable place (sidebar top row or header left) plus a shortcut (Cmd or Ctrl + B). Pointer toggles animate; the shortcut is instant.
- Width animates (about 260ms, ease-out); labels fade out quickly (about 180ms) and are clipped by the sidebar's own overflow. Icons do not move (L1, `geometry.md` icon axis).
- In the rail: rows become squares, group labels become lines, the search field becomes a search icon on the axis, badges become small indicators, the workspace switcher becomes its mark, tooltips take over labels.
- Content grows with the same curve; nothing inside the content re-flows abruptly. Sticky content headers follow the frame edge.
- Remember the state per user. Restore it before first paint:
  - Client only: a tiny inline script in the document head reads storage and sets `data-collapsed` on the root before the first paint.
  - Server rendering: store the state in a cookie, read it on the server and render the right attribute, so the first HTML is already correct (no flash, no hydration mismatch).
- Transitions are enabled only after the first paint (see `motion.md`, first paint guard), so a restored state never animates.

## Drawer (narrow widths)

- The full sidebar slides over the content from the left with a backdrop; the rail or header toggle stays put. It slides in at its full width; it does not grow while it moves (see Crossing a breakpoint).
- Close on backdrop click, Esc, swipe left and after choosing a destination.
- Focus moves into the drawer and is trapped while it is open; it returns to the toggle on close.

## Resizable panes

- A handle sits on the line between panes: invisible at rest, line darkens on hover, cursor `col-resize`, hit area at least 8px wide while the visible line stays 0.5px.
- Keyboard: the handle is focusable (`role="separator"`, `aria-orientation`, `aria-valuenow`), arrow keys move by 16px (64px with Shift), Home and End jump to the limits.
- Clamp both panes to minimum widths; double click resets to the default width.
- Persist widths per user and restore them before first paint, like the collapsed state.
- While dragging, disable transitions and text selection; re-enable on release.
