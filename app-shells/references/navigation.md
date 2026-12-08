# Navigation

Sidebar rows, groups, workspace switcher, search, breadcrumbs, settings swap and rail tooltips. Sizes are in `geometry.md`, timings in `motion.md`.

## Nav rows

- States: rest, hover (one fill step), current (a slightly stronger fill, stronger ink, filled icon), focus-visible (ring), pressed. All rows share one style; current is never shown by bold text alone.
- Current row icon switches from outline to filled with a cross-fade (both glyphs stacked in one grid cell, opacity plus 1px blur, about 160ms), never a hard swap.
- `aria-current="page"` on the current row. The current row is also current in the collapsed rail.
- **Exactly one current item per navigation.** A row whose route is a parent of the current route (Settings for Settings: Members) is current only when no row in the same navigation matches more closely. Shortcuts to deep routes (Invite people, a footer link to Members) are routes too: when one of them is the current route, the parent row is not current. Each navigation counts on its own (sidebar list, rail, tab bar, settings list, top tabs); a two-tier shell has one current area in the rail and one current page in the list. Check it in every archetype and at every width, including the drawer and the tab bar, by visiting every row once.
- A shortcut row that leads into another navigation (Invite people opens the settings members page) swaps to that navigation like its parent row would. The navigation that owns a route is the one whose main list contains it, not the one that holds a shortcut to it.
- Press feedback on nav rows is a product decision. If used, scale the whole row by at most 0.99; never on rows inside lists, tables, menus or command palettes.
- Badges and counts sit right-aligned in the row and hide in the rail (show a small indicator on the icon instead if it matters).
- Labels are the product's real words. No "Item 1", no lorem, no placeholder dots in place of logos.

## Groups

- Group label row with a chevron at the right; collapsing animates height with `grid-template-rows` (clip-safe, see `geometry.md`).
- Group open state persists per user.
- In the rail, group labels become a centered line of the line token and keep their height.

## Workspace switcher

- Top of the sidebar, mark plus name plus a quiet chevron; the collapse toggle sits at the right of this row or in the content header, not both.
- Opens a menu from its own edge (origin aware). A second click on the switcher closes the menu: exclude the trigger from the outside-click handler.
- The menu shows each workspace with its own mark, and the current workspace with exactly the switcher's mark (same art and colors, a size smaller). Switching workspace swaps the switcher's mark too.
- Open about 160ms, close about 100ms.

## Search

- Field look identical to the host's inputs, same height as nav rows, shortcut chip inside at the right (equal right, top and bottom inset).
- Clicking opens the command menu; the shortcut opens it instantly.
- Field hover is a fill one step off white, not a darker border.

## Header

- Left: sidebar toggle (only when the sidebar can collapse), then breadcrumbs or the page title. Right: one cluster of global actions, the primary one at the far right. The primary action reads as a button at a glance: filled (the host's primary style), never a ghost button that blends into the header.
- No redundant icons (a panel toggle in the header and in the page), no decorative separators, no prototype labels.
- Header buttons use the host's secondary button or the field look, so the header reads as part of the chrome.
- On navigation only the title or breadcrumb changes, with a short text swap (old text out 4px up with slight blur, new text in from below, about 150ms). The page content itself does not animate.

## Breadcrumbs

- Every crumb except the last is a link. Ancestors are muted, the current crumb is full ink.
- The title appears once. A page that shows its own title (a detail page, a document, a settings form) ends the trail at its parent, so every visible crumb is a link ("Settings" above a page titled "General"). A list page without a page title ends the trail on the current crumb. On phones the current crumb is the header title and the page hides its own title.
- Drilling down appends one crumb at the right with a small enter (fade, 4px, slight blur). Going up removes crumbs from the right. Never cross-fade the whole trail.
- One font weight for all crumbs so a crumb changing color never changes width.
- Leave out group labels that are not navigable.
- Long trails collapse the middle into a menu ("..."), never wrap.

## Settings navigation swap

- Both navigations stay mounted, stacked in the same column. Swap by cross-fade (about 240ms) with the lists sliding 12px in the direction of travel (in from the right when entering settings, from the left when leaving).
- The row where the workspace switcher sat holds "Back to app" with identical geometry; the search field sits at the same y. These anchors must not move (L1).
- The first item of the settings list lines up with the first item of the app list. A group label that opens the settings list ("Account") shares the top edge and the height of the first app row ("Home"). It does not sit lower, and it is not a shorter row.
- The sidebar divider belongs to the column, not to either navigation, so it never dips during the fade.
- Keyboard focus moves to the first item of the new navigation; Esc or "Back to app" returns focus to the Settings row.

## Rail tooltips

- One shared tooltip instance for the whole rail.
- First show after about 400ms of hover. While a tooltip was visible in the last 300ms (warm), moving to another icon glides the same tooltip to the new trigger and swaps its text, instead of hiding and reopening.
- A short leave grace (about 80ms) bridges the gap between rows. Hide on pointer leave of the rail.
- Placement: right of the icon, vertically centered, 8px gap, flips near edges, highest layer.
- Keyboard focus on a rail item shows the tooltip immediately.
- Content updates only on re-hover, not while the pointer stays on a trigger after an action.

## Hover cards in the sidebar

- Rich cards (status, details) are light surfaces with the hairline ring and a soft float shadow, offset 12 to 14px from the row. Simple labels stay tooltips.
- Moving between rows that have cards glides the card like a tooltip.

## Other shell parts

- **Command menu:** centered, about 560 to 640px wide, top offset about 15% of the viewport, the input at the top, grouped results (recent, navigation, actions) with 32px rows, keyboard first (arrows, Enter, Esc), an honest empty result with a suggestion. Opening from the shortcut is instant.
- **Counts and badges:** right aligned in the row, tabular numbers, "99+" past two digits, a small dot on the icon in the rail. A count appearing or changing never shifts the label.
- **Banners** (environment, trial, announcement): a strip above the whole shell that pushes everything down by its height, animated open; the header line keeps its relation to the panes.
- **URL state:** the open panel, the selected item and the settings section live in the URL, so Back closes a full screen panel on phones and links can be shared.
- **Workspaces:** collapsed state, open groups and pane widths are remembered per workspace when users switch between them.
- **Density:** if the product offers compact and comfortable modes, tie them to `--shell-row-h` (28, 30 or 32px) and keep the icon axis.
- **RTL:** use logical properties (`inset-inline-start`, `padding-inline`), mirror the axis, the drawer side and swipe directions.
- **Desktop app wrappers** (Electron, Tauri): leave a drag region in the top row and offset the first row for the window controls, keeping the icon axis.
- **Print:** hide the chrome, print only the content region.
