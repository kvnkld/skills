# App Shells

An agent skill for building the frame of a web app: sidebars and rails, headers and breadcrumbs, right panels and inspectors, settings navigation, resizable panes, tab bars, and side-by-side prototypes of several shell directions.

It gives the agent eight laws that can be measured (fixed anchors, one line, nothing clipped, one scroll owner, quiet motion, content owns the width, chrome never leaks, reachable), a workflow with gates, eight archetypes, a runnable reference kit and an audit script that checks the result in a real browser.

## Install

```
npx skills add kvnkld/skills --skill app-shells
```

Or copy this folder into your agent's skills directory (for Claude Code `~/.claude/skills/app-shells`, for Codex `~/.codex/skills/app-shells`).

Then ask for something like:

> Build the app shell. Collapsible sidebar with a workspace switcher and search, breadcrumbs, a details panel for the selected item, and it has to work on phones. Use the areas this product already has.

## What is inside

| Path | What it is |
|---|---|
| `SKILL.md` | The laws, the workflow, archetype choice, repeated faults |
| `references/` | Geometry, archetypes, navigation, panels, collapse, motion, access, tokens, porting, variant lab, verification |
| `kit/` | A plain HTML, CSS and JS reference shell with every archetype, following the `data-shell` contract. Open `kit/index.html` |
| `scripts/audit.mjs` | Measures the eight laws on any running app at several widths |
| `scripts/selftest.mjs` | Proves the audit catches seeded defects and passes a clean shell |
| `scripts/figma-audit.js` | The same laws measured in a Figma file, run through the Figma MCP |
| `figma/` | `use_figma` scripts that build the kit as Figma variables, components and screens, with the product content in one `CONTENT` block per script |
| `scripts/figma-pack.mjs` | Packs a Figma script for pasting into `use_figma` (smaller, syntax-checked, audit checks selectable) |

## Audit

```
npm i -D playwright-core
node scripts/audit.mjs http://localhost:3000 --widths 1440,1024,768,390
```

See `scripts/README.md` for the contract, options and config.

## Figma

Everything works the same when the target is a Figma file through the Figma MCP. `references/figma.md` maps the laws onto variables, auto layout, variants, prototype interactions and annotations, `scripts/figma-audit.js` measures them inside the file (paste it into `use_figma`), and `figma/` holds scripts that build the kit's tokens, components and a classic or workspace-with-inspector shell at every breakpoint in an empty file, for any product through their `CONTENT` blocks.

## Design systems

The skill never overrides a host design system. Colors, lines, radii, shadows, type and motion values come from the host; the laws and the structure come from the skill. Without a design system the skill's defaults in `references/tokens.md` apply.

## License

MIT
