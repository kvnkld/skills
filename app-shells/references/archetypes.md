# Archetypes

Eight shell shapes. Read only the one you chose. Each section: anatomy, geometry, who scrolls, panels, how it degrades, when to use it, when not to. Values are defaults (see `geometry.md`); `kit/index.html?archetype=<id>` shows each one running.

Contents: classic, inset, rail, two-tier, top-nav, inspector, settings, mobile.

## classic: flush sidebar

```
+----------+-----------------------------------+
| ws    << | [=] Projects / Q3 launch    [Btn] |
| search   |-----------------------------------|
| Home     |                                   |
| Inbox    |  content (scrolls)                |
| Projects |                                   |
| -------- |                                   |
| user     |                                   |
+----------+-----------------------------------+
```

- Sidebar 244px on light chrome (one step off white), full height, a 0.5px line between sidebar and content. Content white and full bleed, header 48px with a bottom line.
- Scroll: nav list and content.
- Panels float over the content as an inset card (inset about 5px, radius 12px, soft float shadow); the content pads right with the same curve so nothing important sits under the panel. The panel header is `48 - inset` tall so its bottom line meets the main header line.
- Degrades: rail at medium widths, drawer below, tab bar on phones.
- Use for: tools people live in, dense lists, maximum content width, conservative brands.
- Not for: products where panels are open most of the time (use inset).

## inset: content card on chrome

```
+----------+-----------------------------------+
| ws    << | +-------------------------------+ |
| search   | | [=] Projects / Q3      [Btn]  | |
| Home     | |-------------------------------| |
| Inbox    | |  content (scrolls)            | |
| Projects | |                               | |
| user     | +-------------------------------+ |
+----------+-----------------------------------+
```

- Same sidebar, no divider. The content is a white card with a gutter on top, right and bottom (4px), radius 10 to 12px, hairline ring (drawn inside the card, so the sidebar next to it cannot paint over it) and card shadow.
- Scroll: inside the card only; the card itself never moves.
- Panels: a second card with the same radius and a gap equal to the gutter. It pushes the content card, and it travels with the content edge: animate the slot width and keep the panel pinned to the slot's left edge.
- Degrades: below the push threshold the panel overlays as a floating card; on phones the gutter goes to 0 and the card loses its radius.
- Use for: premium tools with panes, products that open detail views often.
- Not for: very narrow screens, or hosts whose surfaces already sit on a grey canvas (the card disappears).


## rail: icon-only navigation

- A 48px rail of icons with tooltips, logo at the top, help or user at the bottom; content as an inset card or flush.
- This is the collapsed state of a sidebar promoted to the default. The icon axis rules apply unchanged.
- The icon sits between the screen edge and the content frame with equal gaps, or with more room on the screen side. The content card does not add a gutter on the rail side, because that gutter would push the icon off center toward the screen.
- Tooltips: one shared tooltip that glides between icons (`navigation.md`).
- Use for: few areas (up to about 7), wide canvases (editors, maps, timelines).
- Not for: many areas or nested items; nobody remembers 12 icons.

## two-tier: area rail plus contextual list

```
+----+-----------+------------------------------+
| A  | Area A    | header                       |
| B  | item      |------------------------------|
| C  | item      | content                      |
|    | item      |                              |
+----+-----------+------------------------------+
```

- Rail of areas (48px) plus a second column (220 to 240px) whose content changes per area. The second column can collapse independently.
- Switching area cross-fades the second column's list; its header row stays put.
- Use for: many areas that each have their own deep list (cloud consoles, chat products).
- Not for: products with a flat IA. It adds a click to everything; do not offer it as a purely visual variant.

## top-nav: horizontal navigation

- Header with logo, area tabs and a project or workspace switcher in the breadcrumb; no sidebar.
- The active tab indicator slides between tabs. Tabs overflow into a "More" menu, never wrap.
- Use for: up to about 6 areas, wide content (timelines, tables, canvases), products close to a marketing site.
- Not for: deep or frequently switched navigation.

## inspector: list plus details

```
+----------+---------------+---------------------+
| nav      | list          | inspector           |
|          | row (sel)     | properties          |
|          | row           | activity            |
+----------+---------------+---------------------+
```

- Three panes separated by the line token. The list and inspector split is resizable with a handle (keyboard operable, width persisted, clamped to sensible minimums).
- The selected row is clearly marked; the inspector supports previous and next (buttons and arrow keys, "3 of 69").
- Each pane scrolls on its own; their headers share one y.
- Prefer inline row expansion for light details. Use the inspector for heavy, persistent detail.
- Degrades: inspector becomes an overlay panel, then a full screen view with a back button on phones.

## settings: navigation swap

- Entering settings replaces the app navigation with a settings navigation in the same column: "Back to app" exactly where the workspace switcher was, then search, then grouped sections. The first group label shares the top edge and the height of the first app row.
- Both navigations stay mounted and cross-fade (about 240ms) with a 12px slide in the direction of travel. The header row and search occupy identical geometry in both, so they appear to stay still (L1).
- Content uses a narrow centered column (max about 1024px) for forms, or a wide layout (max 1440px) for tables.
- Use for: settings and admin. Not a modal with tabs.

## mobile: tab bar plus drawer

- Bottom tab bar with 3 to 5 primary areas, labels under icons, active state by color and fill, `env(safe-area-inset-bottom)` padding. The page uses `100dvh`.
- Secondary navigation in a drawer from the header menu button, and only from there: the tab bar holds 3 to 5 primary areas and no Menu tab, so two controls never open the same drawer. The drawer closes on outside tap, swipe and Esc. It starts below the status bar and ends above the home indicator; every label in it truncates.
- Content gets bottom clearance equal to the tab bar height. No hover-only affordances.
- Panels become full screen views with a back button, pushed inside the current tab (the tab bar stays); sheets for quick edits.
- Header controls and tabs are 44px targets; the header starts below the top safe area.
- A floating dock (pill centered about 40px above the bottom) is the desktop cousin: good for prototype switchers or a few global actions, with the same clearance rule.
