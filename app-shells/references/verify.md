# Verify

How to prove the shell is right: the contract, the audit, the screenshot matrix, the handover file and the reviewer brief.

## The contract

Mark regions with `data-shell` so the audit (and tests) can find them. Keep the attributes in production.

| Value | On |
|---|---|
| `root` | The shell root; carries state attributes |
| `nav` | Each navigation column (`nav` element) |
| `rail` | The collapsed rail or icon rail, if separate |
| `header` | Each pane header (main, panel, inspector) |
| `content` | The main scroll region |
| `panel` | Right panels, inspectors, drawers |
| `divider` | Explicit divider elements |
| `nav-item` | Each nav row and rail item |
| `icon` | The icon inside a nav item |
| `anchor` | Elements that must never move: workspace switcher, search, header controls |
| `toggle-nav` | The collapse or drawer toggle |
| `toggle-panel` | The panel toggle |
| `layer` | Menus, popovers, tooltips, hover cards, dialogs |

State on the root: `data-collapsed`, `data-panel`, `data-ready`, `data-instant`. One element may carry several roles (`data-shell="toggle-nav anchor"`). A scroller inside content that is meant to scroll gets `data-shell-scroll`.

Optional hook for reliable state driving: `window.__shellAudit = { set({ collapsed, panel, nav, theme }), get() }`, where `get()` returns `{ collapsed, panel, nav, navs?, themes? }` (`navs` enables the nav swap check, `themes` the per-theme contrast check).

Hosts that cannot add attributes can map roles to selectors in `shell.audit.json` (format in `scripts/README.md`).

## The audit

```
node <skill-dir>/scripts/audit.mjs http://localhost:3000/app --widths 1440,1024,768,390
```

- Needs `playwright-core` or `playwright` in the host or the skill folder (`npm i -D playwright-core` and a cached Chromium).
- Prints one line per law and width: `PASS L1 fixed-anchors @1440` or `FAIL L3 nothing-clipped @1024: <what, where, by how much>`, then a summary; exits 1 on any FAIL.
- If the host overrides defaults, say so: `--expect line-width=1,push-threshold=1200`.
- `--shots <dir>` saves the screenshots it took.
- Fix every FAIL. A SKIP usually means the contract is incomplete: add the missing role rather than ignoring it. Exception: L1 and rail SKIPs at widths where the nav is a drawer or tab bar are expected; note them in SHELL-CHECK.md. Never make a FAIL pass by hiding the element.
- The audit does not cover tab bars, docks, safe areas or the kit's `mobile` archetype at desktop widths (it renders as a phone preview); verify those from the 390 screenshots.
- Besides the eight laws it runs two detail checks: D1 (letters in boxes centred on their ink) and D2 (one current item per navigation, after clicking every nav item). L2 also hovers list rows and checks that no hairline stays on a fill's edge; L5 also resizes across the ladder in small steps and checks that each crossing is one move.
- The audit measures invariants. It cannot judge taste, copy or hierarchy; the screenshots and the reviewer do that.

## Screenshot matrix

For each variant you built:

| Width | States |
|---|---|
| 1440 | expanded, collapsed, panel open, menu open, focus on a rail item |
| 1024 | expanded, panel open |
| 768 | rail, drawer open |
| 390 | tab bar, drawer open, panel as full screen |

Plus every theme for the panel-open state. Look at each screenshot at 100% and zoom into the sidebar top, the rail, the header line, the panel edge and every edge of an inset card.

Motion that a still cannot show: resize across every step of the ladder in 1 to 2px steps, both directions, and sample the nav's right edge, the content's left edge and any table columns every frame (see `collapse.md`). Switch between every pair of variants and sample the same values; any frame that matches neither the old nor the new layout is a flash.

Take screenshots at a real device scale factor of 2 (Chromium flag `--force-device-scale-factor=2`). With emulated scale alone, Chromium paints 0.5px lines as 1px and you will judge the wrong thing.

## SHELL-CHECK.md

Write this next to the shell code (or into the PR description) at the end:

```md
# Shell check

Archetype: <id> (ladder: <wide> / <medium> / <narrow> / <phone>)
Token source: <host token file or "skill defaults">
Overrides passed to the audit: <none | line-width=1, ...>

## Audit
<paste the summary line and any remaining non-PASS lines with a reason>

## Screens reviewed
<list of width x state x theme>

## Not checked
<everything you did not verify: devices, browsers, RTL, real data volumes, screen readers, ...>
```

## Reviewer brief (large builds)

Give a fresh subagent the screenshots, the audit output, the original request and this brief. Do not give it your reasoning.

> You review an app shell. Judge only what you see in the screenshots and the audit output. For each of the eight laws (fixed anchors, one line, nothing clipped, one scroll owner, quiet motion, content owns the width, chrome never leaks, reachable), say pass or fail with the evidence. Then look for: rows or icons off the axis, unequal insets around marks and chips, non-concentric radii, dividers that miss each other, labels that wrap or are not real product words, variant names in the UI, panels covering content where there is room, empty or cramped states, anything that looks like a template. Return findings as blocker, should fix or nice to have, each with the screenshot, the location and the fix. Do not edit code.

Implement the findings, re-run the audit, update SHELL-CHECK.md.
