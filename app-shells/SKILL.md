---
name: app-shells
description: Build a new app shell, extend an existing one, or polish what is there, for the frame of a web app and the content area inside it. Covers sidebars and nav rails (collapsible, two-tier, icon-only), headers and toolbars, breadcrumbs, workspace switchers, search fields, right panels, inspectors and drawers (push or overlay), settings navigation, resizable split panes, top navigation, mobile tab bars and floating docks, and prototyping several shell directions side by side with a variant switcher. Use whenever someone builds or changes an app's frame (the sidebar, nav rail, header, panels or mobile navigation; files like layout.tsx, AppLayout or AppShell, or the shell frames of a Figma file), or reports that it jumps on collapse, clips active states, covers content, scrolls the header away or breaks on small screens. Not for marketing pages, single components inside the content, charts or native mobile apps. Works with any stack and any design system, in code or as Figma designs through the Figma MCP.
metadata:
  version: 1.0.0
---

# App Shells

The shell is the furniture of an app: sidebar, rail, header, panels, tab bar. People look through it hundreds of times a day, so it must hold still, never hide the work, and make every change visible but quiet. Agents usually get the regions right and the frame wrong: icons that shift on collapse, rings cut off by `overflow: hidden`, dividers that miss each other by a pixel, panels that cover content, transitions that fire on page load. This skill makes those mistakes measurable and avoids them on the first pass.

## Web or Figma

The target decides the medium, never the rules. Building or changing a shell in code: everything below as written. Building, refining or auditing a shell in a Figma file through the Figma MCP (`use_figma`): read `references/figma.md` first. The modes, the design-system-first rule, the eight laws and the detail checks apply unchanged; Figma expresses them as variables, auto layout, variants, prototype interactions and annotations, and `scripts/figma-audit.js` measures them.

## Design system first

Before writing anything, find the host's design system: component library, tokens or theme (CSS variables, Tailwind theme, token files), design docs or agent rules that define the look.

- **If one exists, it wins on every visual value**: colors, line weights, radii, shadows, type, icons, motion values, press and hover styles. Map them into the shell (see `references/porting.md`). Never fork a second palette, never "upgrade" the system with values from this skill.
- **The laws below always apply**, with or without a design system. Where a law names a number (0.5px, 1100px), that number is a default the host may override; the invariant behind it is not.
- **If there is no design system**, use `references/tokens.md`.

## Three modes

Decide the mode first. It sets how far you may go.

| Mode | When | What you do | What you never do |
|---|---|---|---|
| **Refine** | A shell exists and the request is to improve, fix or polish it (or it is touched as part of other UI work) | Keep its structure and features. Bring every existing part up to the laws and details: geometry, lines, clipping, scroll, motion, states, tooltips, drawers, content area, copy | Add features the shell does not have (a collapsible sidebar, a panel, a tab bar) or swap the archetype. Propose those in your summary instead |
| **Extend** | A shell exists and the user asks for a specific new capability ("make the sidebar collapsible", "add a details panel") | Build exactly that capability to this skill's standard, fitted to the existing shell, and fix what it touches | Rebuild unrelated regions or restyle the rest |
| **Build** | No shell exists, or the user asks for a new one or new directions | Full workflow below with this skill's archetypes and defaults (or the host design system's values) | Skip the region map or the verification |

In Refine and Extend, small fixes to neighbouring parts that clearly break a law are welcome; list each one in your summary. Structural changes are proposals, not edits.

To refine, audit first: run `scripts/audit.mjs` against the existing shell (add the `data-shell` contract or a `shell.audit.json` mapping), screenshot it at the widths in `references/verify.md`, and list every law it breaks. That list is your work plan.

## The eight laws

Every law is an invariant you can measure. `scripts/audit.mjs` checks all eight, plus three detail checks (D1 glyphs centred on their ink, D2 one current item per navigation, D3 the page title is not a crumb and starts on the content's left edge); the reviewer uses the same names.

| # | Law | Invariant | Details |
|---|---|---|---|
| L1 | Fixed anchors | Nav icons, search, workspace switcher and header controls keep their position (within 0.5px) through collapse, nav swap and panel open, including mid-transition | `geometry.md`, `collapse.md` |
| L2 | One line | One divider token everywhere; adjacent pane headers share the divider y and the text baseline; no hairline on the edge of a filled row | `geometry.md` |
| L3 | Nothing clipped | No clipping ancestor cuts a ring, shadow, outline or active pill, in any state, on the first or last item; labels that do not fit end in an ellipsis | `geometry.md` |
| L4 | One scroll owner | Only content, the nav list and panel bodies scroll; the header never moves with content; no horizontal page scroll | `geometry.md` |
| L5 | Quiet motion | Nothing animates on load or restore; pointer-triggered shell changes animate; keyboard-triggered ones are instant; page content does not animate on navigation | `motion.md` |
| L6 | Content owns the width | Content is always the widest region; panels push when there is room and overlay when there is not | `panels.md`, `collapse.md` |
| L7 | Chrome never leaks | Every surface outside the content frame sets its own ink, background and scrollbar colors, readable in every theme | `panels.md`, `tokens.md` |
| L8 | Reachable | Landmarks, skip link, logical focus order; Esc closes the topmost layer and returns focus; toggles never fight outside-click handlers; 44px touch targets and safe areas on phones | `access.md` |

## Workflow

Each step has a gate. Do not start the next step before the gate holds.

1. **Read the host.** Stack, routing, existing layout, design system, product areas and real domain words. Open the running app if there is one. Decide the mode.
   *Done when* you can name the mode, the token source, the existing shell components and five real nav labels. In Refine mode, also the audit's list of broken laws.
2. **Choose the archetype and the ladder** (Build mode; in Refine and Extend the existing archetype stays). Pick from the table below; read that archetype in `references/archetypes.md`. Decide how it degrades by width (sidebar, rail, drawer, tab bar) using `references/collapse.md`.
   *Done when* you have one archetype per breakpoint range and a reason for each.
3. **Write the region map before code.** Regions, widths, which region scrolls, layer order (z-index scale), push or overlay per width, and the token map from host tokens to shell tokens. Keep it in the PR description or a short comment block.
   *Done when* every region has a width rule, a scroll rule and a layer.
4. **Build one markup.** Archetypes and themes are token sets on the root (`data-archetype`, `data-theme`), never parallel component trees. Add the `data-shell` contract (`references/verify.md`) so the audit can find regions. Start from `kit/` and port it; do not paste kit CSS into a host that has its own system.
   *Done when* switching variants changes only tokens.
5. **States and motion.** Hover, focus-visible, active and current for every interactive element; first-paint guard; instant keyboard toggles; collapse, panel, nav swap and breadcrumb motion per `references/motion.md` and `references/navigation.md`.
   *Done when* nothing appears, disappears or changes size without a transition, and nothing transitions on load.
6. **Narrow widths and keyboard.** Walk the ladder; tab through the whole shell; open and close every layer with the keyboard.
   *Done when* 390px has no horizontal scroll and every layer is reachable and dismissible without a pointer.
7. **Verify on the rendered result.** Run `node <skill-dir>/scripts/audit.mjs <url>` from the host project and fix every FAIL. Screenshot each variant at 1440, 1024, 768 and 390, collapsed and expanded, panel open, each theme. Look at them. Write `SHELL-CHECK.md` (template in `references/verify.md`), including what you did not check.
   In Figma: run `scripts/figma-audit.js` through `use_figma` instead (no URL, no PR: `PAGE` names the page), screenshot every root frame and the 2x crops in the Figma matrix of `references/verify.md`, and put the `SHELL-CHECK.md` text in your reply or a note frame next to the screens.
   *Done when* the audit prints zero FAIL lines and the screenshots show nothing you would correct.
8. **Large builds: fresh eyes.** For a new shell or a redesign, hand the screenshots and the brief in `references/verify.md` to a reviewer subagent that has not seen your reasoning, then fix its findings.

## Choosing an archetype

| The product is mostly | Start from | Avoid |
|---|---|---|
| A tool people live in all day, many areas, dense lists | Classic flush sidebar | Top navigation |
| A premium tool with panes and detail views | Inset content card | Classic, if panels push often |
| Few areas, wide canvases (editors, maps, timelines) | Icon rail | Full sidebar eating canvas width |
| Many areas, each with its own deep list | Two-tier navigation | Two-tier when areas have fewer than about 5 items |
| Few top-level areas, wide content, marketing-adjacent | Top navigation | Top navigation with more than about 6 areas |
| Lists with a selected item and its details | Workspace with inspector | Modal detail views |

A product can match two rows (a CRM is a tool people live in all day, and a list of deals with a selected deal). Decide by the main screen: if people mostly work through one record at a time from a list (triage, review, sales pipelines), choose workspace with inspector; if the main screens are dashboards, boards or many different page types, choose classic and add a panel for details. The inspector is a pane of the layout, not a layer: it docks next to the list at full width and overlays below the push threshold.
| Settings and admin | Settings navigation swap | Settings as a modal with tabs |
| Phones | Tab bar plus drawer | A shrunken desktop sidebar |

Exploring directions? Build several archetypes on one markup with a switcher: `references/variant-lab.md`.

## Faults agents repeat

Check these before you call anything done. Each one came back more than once in real projects.

1. Icons move sideways when the sidebar collapses (L1). Put all icons on one axis and size the rail around it.
2. Active pills, focus rings and shadows cut off by a collapsible group's `overflow: hidden` (L3).
3. Collapsed hover and active states are rectangles, or not centered in the rail.
4. Dividers in different weights or colors, or pane headers whose bottom lines miss each other (L2).
5. Radii that are not concentric, or pills mixed with rounded rectangles.
6. A panel that covers the content when there is room to push, or content that shrinks to reveal a static panel instead of the panel travelling with the edge (L6).
7. A panel inside dark chrome or a dark theme inheriting the chrome's ink and becoming unreadable (L7).
8. Toggle buttons that reopen what they just closed, because the outside-click handler fires first (L8).
9. Shell UI that pops in or out with no transition, or transitions that replay on every page load (L5).
10. Animating the whole page content on navigation instead of only the header title.
11. Prototype labels or variant names printed inside the product UI.
12. A change requested for one variant applied to all of them.
13. Refining an existing shell by adding features nobody asked for, or swapping its archetype.
14. Content area left at defaults: page headers that do not line up with the frame, a column header or selected row sitting on the content frame (keep 8px of surface on every side, inspector included), empty states with nothing in them.
15. A hairline that survives a hover: the divider under a group header, or the one under the last row, stays visible on the edge of the hover fill. Every line that touches a filled row fades with the fill (L2).
16. Letters in boxes (initials, colored tiles, count badges, key chips) centred on the line box instead of the ink, so "MC", a favorites "C" or a project tile sits high while the activity avatars look right. One rule for all of them: `text-box: trim-both cap alphabetic`. Measure the ink.
17. Crossing a breakpoint in two steps: the sidebar flashes open before the drawer takes over, or the content jumps 48px. A crossing is one move from the old resting state to the new one, or instant (L5).
18. Table columns that disappear with a hard cut as the content narrows. Dropped columns fade, remaining columns slide.
19. Two items current at once ("Settings" and "Invite people"), because a parent route matches by prefix. Exactly one current item per navigation.
20. Switching archetype or variant shows the old layout's sidebar for a moment. Structural switches are instant (or one cross-fade), never an animated walk through intermediate layouts.
21. A panel toggle with a generic layout icon when the panel has a clear purpose (activity, details, comments). The icon names the content.
22. An inset card's hairline painted over by the sidebar next to it, so the card looks cut on one side. Draw the ring inside the card, and give the sidebar side the same gutter as the others so the left radius is actually there.
23. A text button padded on top to "optically centre" an icon, so Previous and Next sit low in the drawer. Centre the label on its ink. Icon buttons use `place-items: center` with no extra top padding.
24. A nav icon that does not paint, or paints as a broken mark, because the sprite closed early or the strokes collide. Every icon in the sidebar is checked in a screenshot, including My issues.
25. A content frame with a radius on the top and a square left edge, or a scrollbar that runs through the corner. The radius is the same on every visible corner and matches the sidebar. The scrollbar's track margin is at least that radius.
26. A screenshot frame whose corner radius does not match the shell corner it clips. The clip and the drawer are one curve. An 8px frame is the reference when the shell corner is 8px.
27. A rail with more space between the icon and the content frame than between the icon and the screen edge. Center the icon between those two edges (L1).
28. A settings group label that starts lower, or shorter, than the first row of the app navigation. "Account" shares the top edge and the height of "Home".
29. A phone drawer squeezed to a fixed narrow width, or one that covers the whole screen. Below 560px it is `min(320px, 100vw - 56px)`, leaving a 56px strip of the page to tap; from 560 to 719px it is the sidebar width (L6).
30. Figma: hover fills, focus rings or avatar tints that render solid on every instance, because a paint opacity next to a bound variable is dropped. Put the alpha in the variable.
31. Figma: a focus ring or hairline that moves the icon off the axis, because the auto layout frame includes strokes in layout. Set `strokesIncludedInLayout` to false.
32. Figma: hairline weights that lose their variable after one side is edited. Set every side weight, then bind them.
33. A page title that repeats the current crumb ("Website relaunch" in the breadcrumb and as the page title), or that starts 8px left of the row text below it. The breadcrumb ends at the parent; the title shares the rows' text edge (D3).
34. A panel title that sits lower than the main header title because the panel header is shorter. Adjacent pane headers share the text baseline, not only the divider (L2).
35. Footer and drawer labels (the user's name and email, "Invite teammates") that run past a narrow drawer. Every sidebar and drawer label truncates with an ellipsis (L3).
36. A phone header with 28px icon buttons and an annotation that promises 44px targets, or a tab bar that sits on the home indicator. Phone targets are 44px; tab bars and drawers end above the bottom safe area, headers start below the top one (L8).

## Scope

- Change the element and the variant that were named; if the same fix clearly helps elsewhere, do it and list it in your summary.
- Copy in the shell is real product copy: labels must be true to what the product does.
- References and screenshots are inspiration. Never rebuild another product's shell one to one.

## References

Load only what the current step needs.

| File | Load when |
|---|---|
| `references/archetypes.md` | Step 2, for the chosen archetype only (one section) |
| `references/geometry.md` | Step 4, before setting any size, inset, radius or line |
| `references/navigation.md` | Building sidebar rows, groups, workspace switcher, search, breadcrumbs, settings nav, rail tooltips |
| `references/panels.md` | Any right panel, inspector, drawer, modal or layer stack |
| `references/collapse.md` | Collapse, rail, resizable panes, the responsive ladder |
| `references/content.md` | The content area: page headers, page widths, lists and tables inside the shell, empty and loading states, shell copy |
| `references/motion.md` | Step 5, before writing any transition |
| `references/access.md` | Step 6, landmarks, focus and shortcuts |
| `references/tokens.md` | Only when the host has no design system |
| `references/porting.md` | Step 4, whenever the host is not plain HTML or has a design system |
| `references/variant-lab.md` | When asked to explore or compare shell directions |
| `references/verify.md` | Step 7 and 8: contract, audit, screenshot matrix, SHELL-CHECK.md, reviewer brief |
| `references/figma.md` | The target is a Figma file: role contract, tokens as variables, components, the laws in Figma, the Figma audit, the build scripts in `figma/` |

`kit/index.html` is a runnable reference of every archetype that follows all eight laws; open it in a browser (`?archetype=inset&panel=1`, see the comment at the top of `shell.css`) to see the target behavior. Do not read the kit in full, it is large. `kit/shell.css` has numbered sections (1 token map, 2 archetype token sets, 3 first-paint guard, 4 scroll regions, 5 dividers, 6 side and rail, 7 nav rows, 8 anchors, 9 header, 11 right panel, 12 tab bar and layers, 13 ladder, 14 reduced motion); `kit/shell.js` has `/* ---- name` markers (collapse, drawer, panel; tooltip; menus; breadcrumbs; inspector resize; events; init). Grep the section you need. Never read `index.html` as text.
