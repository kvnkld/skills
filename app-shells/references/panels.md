# Panels and layers

Right panels, inspectors, drawers, dialogs, menus and how they stack. Widths and z-index are in `geometry.md`.

## Push or overlay (L6)

| Container width | Classic shell | Inset shell |
|---|---|---|
| Shell at least nav + panel + content minimum wide (default 1100px) | Panel floats as an inset card; content pads right with the same curve | Panel is a second card that pushes the content card |
| Below the threshold | Panel overlays with the float shadow | Panel overlays as a floating card |
| Phone | Full screen view with back button, or a bottom sheet | Same |

- Decide per width, not per page. Write the threshold into the region map.
- Pushing means the panel travels with the content edge. Animate the slot width (or the content's right padding) and keep the panel pinned to the slot's left edge; the part that is not yet visible is clipped by the shell, not by the panel.
- Never shrink the content to reveal a panel that sits still underneath.
- When a panel overlays, the content under it does not jump. Content toolbars (tabs, filters, search) keep their layout when a panel opens or closes; they do not wrap onto a new line. If the content pads to make room, the padding animates with the panel's curve and duration.

## Opening and closing

- Pointer: the panel slides in (about 340ms on a soft drawer curve) and out faster (about 220ms). Keyboard shortcut: instant.
- Close on Esc, on the close button and on a click outside, except clicks on the toggle buttons that opened it, the floating dock, menus and other layers (otherwise the toggle reopens it).
- Focus moves into the panel on open (the heading or first control) and back to the trigger on close.
- A panel can show the next and previous item of the list behind it: buttons in the header plus arrow keys, and a position label ("3 of 69").
- The toggle's icon names what the panel holds: an activity icon for an activity feed, an info icon for details, a comment icon for comments, a clock for history. A generic layout icon (a rectangle with a split) is only right when the panel is a free pane whose content the user chooses. Its tooltip and label name the same thing as the panel title ("Show details" opens "Details"). If one toggle opens panels with different content, every one of them is a kind of the named thing (project details, task details, workspace details), never something else.
- Panel header: same type size as nav rows, same height rule as the main header (see geometry: shared y). Section dividers inside run edge to edge.
- An overlay panel takes one of two forms, chosen once per product:
  - **Full height**, header line on the main header's y. Any header control it covers (panel toggle, primary action) is repeated in the panel header; the close button carries the toggle role.
  - **Below the main header** (top = header bottom + inset), so header controls stay clickable. Its header line is then free; do not fake an alignment.
- An overlay panel always carries the float shadow so its edge reads against the content it covers. Content under it is covered, never reflowed mid-word: if the panel would cut a key column, the table drops lower-priority columns first (`content.md`).

## Use panels less

- Light details expand inline in the row (height animation, nothing else moves).
- Use a panel for heavy, persistent detail (a record, a trace, version history) that the user compares with the list.
- Use a dialog only for confirmations and short forms. Use a sheet for add or edit flows on phones.

## Chrome never leaks (L7)

- Any surface rendered outside the content frame (floating panels in dark chrome shells, menus, popovers, hover cards, tooltips, toasts) sets its own background, ink, muted ink, line and scrollbar colors. Never inherit from the chrome.
- Test every overlay in every theme and variant. Dark themes and dark chrome are where this breaks.
- Namespace shell classes (`shl-panel`, not `panel`) so host styles and shell styles never collide.

## Layer stack

- One z-index scale (`geometry.md`). Only one modal layer at a time.
- Esc closes the topmost layer only: tooltip, then menu, then dialog, then panel.
- Backdrops fade; they do not slide. Clicking a backdrop closes its layer.
- Toasts stack at the bottom right with depth (back toasts peek about 12px, scale down slightly, and hide their content so only their edge shows). Same radius and ring as fields.
- A floating dock or tab bar stays above panels but below menus and tooltips; content and panels get bottom clearance so nothing hides under it.
