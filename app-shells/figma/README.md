# Figma build scripts

`use_figma` scripts that build the kit in an empty Figma file, for a Build in Figma without a host design system. Load the `figma-use` skill, then paste each script as the `code` of one `use_figma` call, in order. Pack it first to save output: `node ../scripts/figma-pack.mjs 03-components.js` prints the script without comments and indentation, syntax-checked.

| Script | Builds | Edit |
|---|---|---|
| `01-tokens.js` | `Shell theme` (Light, Dark) and `Shell structure` (Classic, Inset) variables with the kit's names and values, text styles, effect styles | Nothing. Re-running updates the values |
| `02-base.js` | A `Components` page with every icon in `ICONS` and `UTIL`, `Icon/Tile`, `Icon button` (Default, Touch), `Button` (Primary, Default), `Nav row`, `Tab item`, `Tooltip` | `ICONS`: add a row to add an icon |
| `03-components.js` | Workspace mark, Sidebar (App, Settings, Collapsed), Header (Desktop, Phone, Phone back), Detail, Panel (Floating, Docked), List header, List row (State, Last, Layout), Tab bar, Command menu, Workspace menu, Drawer | `CONTENT`: the product's chrome (workspace, nav, groups, user, primary action, columns, panel, settings, menu) |
| `04-screens.js` | A `Classic` or `Inspector` page: 1440 Expanded, Collapsed, Panel or Inspector open, its Dark twin, Menu open, Settings; 1024 Expanded, Panel overlay; 768 Rail, Drawer open; 390 Tab bar, Drawer open, Detail. Prototype, annotations, `unwired` notes | `CONTENT`: archetype, crumbs, page title, rows, selected row, settings page, annotation copy |

Then run `../scripts/figma-audit.js` with `PAGE` set to the screens page. Both test builds (the default content as `classic`, and a CRM content as `inspector`) audit at 51 pass, 0 fail, 0 skipped, with 9 notes for toggles left unwired on purpose.

**A different product** edits only the two `CONTENT` blocks and adds the icons it names to `ICONS` in `02`. Keep your blocks in files and pack with them: `node ../scripts/figma-pack.mjs 03-components.js --content my-chrome.js`.

**Re-running is safe.** `02`, `03` and `04` find what they built by its `built` key and create only what is missing: manual fixes on components and frames survive, a deleted frame comes back in its old place, and interactions are added only where a toggle has none (or one that leads to a deleted frame). To push a CONTENT change into something that exists, name it in `REBUILD` (`['List row']`, `['p1440']`, or `['*']`). Rebuilding a component leaves the old instances on the screens, so rebuild those frames too.

Variable modes need a paid Figma plan. The rules behind every value are in `../references/figma.md`.
