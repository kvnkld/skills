# Default tokens

Use these only when the host has no design system. With a design system, map its values onto these names instead (`porting.md`). Names and values are exactly the ones in `kit/shell.css`, section 1 (token map); section 2 holds the archetype and theme overrides. Grep there for anything not listed here.

## Structure (keep the names even with a design system; derive values from host spacing)

| Token | Default | Note |
|---|---|---|
| `--shell-nav-w` | 244px | Expanded sidebar |
| `--shell-rail-w` | 48px | Two times the icon axis (icons centered at x = 24) |
| `--shell-drawer-phone-w` / `--shell-drawer-gap` | 320px / 56px | Phone drawer (below 560px): `min(320px, 100vw - 56px)`; from 560 to 719px the drawer is `--shell-nav-w` |
| `--shell-context-w` | 220px | Second column in two-tier |
| `--shell-row-h` | 30px | Nav rows and the search field |
| `--shell-mark-row-h` | 32px | Workspace switcher and user row |
| `--shell-header-h` | 48px | Every pane header |
| `--shell-gutter` | 0px; 4px in inset archetypes | Gap around an inset content card |
| `--shell-panel-w` | 420px | Rendered as `clamp(320px, 30%, 420px)` of the shell width |
| `--shell-panel-inset` | 5px | Floating panel on a flush shell |
| `--shell-inspector-w` | 360px | Inspector pane, resizable |
| `--shell-tabbar-h` | 56px | Phone tab bar, plus safe area |
| `--shell-touch-target` | 44px | Phone header buttons and tabs: the hit area, the icon stays 16px |
| `--shell-page-pad` | 40px | Page padding inside content |
| `--shell-settings-narrow` / `-wide` | 1024px / 1440px | Page widths |

Push threshold 1100px, rail below 1000px, drawer below 720px, tab bar below 560px (container queries in section 13; breakpoints cannot read custom properties, so the numbers live there).

## Light content and chrome

| Token | Default |
|---|---|
| `--shell-surface` | #FFFFFF |
| `--shell-ink` / `-soft` / `-muted` / `-faint` | #1A1A1A / #5E5E5E / #737373 / #A3A3A3 |
| `--shell-surface-hover` / `-2` / `-3` | #F7F7F7 / #F4F4F4 / #EFEFEF |
| `--shell-chrome` | #F9F9F9 |
| `--shell-chrome-hover` / `-active` | ink at 5% / 7% |
| `--shell-line` | rgba(0,0,0,.10) |
| `--shell-line-w` | 0.5px |
| `--shell-thumb` / `-hover`, `--shell-scrollbar` | #DCDCDC / #C6C6C6, 7px track (5px thumb + 2px clear edge) |
| `--shell-field-hover` | #FCFCFC (one step off white) |

## Dark chrome (dark theme, section 2)

Chrome about #0F0F0F, chrome ink near white, inactive ink about #9A9A9A, dim ink about #858585, hover white at 5%, active white at 9%, lines white at 10%, a light scrollbar thumb on chrome. Every surface outside the content frame sets its own background, ink and scrollbar colors (L7).

## Radius

| Token | Default |
|---|---|
| `--shell-radius` | 8px: rows, inputs, buttons, menu items |
| `--shell-radius-sm` / `-mark` | 5px chips / 6px workspace mark |
| `--shell-radius-tile` | 4px: 14px letter tiles and the small key chips in tooltips |
| `--shell-radius-menu` | 12px (8 item radius + 4 padding) |
| `--shell-radius-dialog` | 14px |
| `--shell-frame-radius` | 0 flush; 10px inset card |
| `--shell-panel-radius` | 12px floating panel on a flush shell; a panel card in an inset shell uses the frame radius |

Outer = inner + padding, always.

## Shadows

```css
--shell-shadow-card:  0 1px 2px rgba(0,0,0,.05), 0 2px 4px rgba(0,0,0,.02), 0 0 0 0.5px rgba(0,0,0,.10);
--shell-shadow-float: 0 0 0 .5px rgba(0,0,0,.10), 0 1px 2px rgba(0,0,0,.04), 0 4px 12px -4px rgba(0,0,0,.06), 0 12px 28px -12px rgba(0,0,0,.08);
```

One float shadow for every floating surface (overlay panels, hover cards); menus use `--shell-shadow-menu`. An overlay panel always carries the float shadow so its edge reads against the content it covers.

## Motion

`--shell-ease` (.22,1,.36,1), `--shell-ease-out` (.23,1,.32,1), `--shell-ease-in-out` (.77,0,.175,1), `--shell-ease-drawer` (.32,.72,0,1). Durations `--shell-dur-*`: hover 150, collapse 260, label 180, panel in 340 / out 220, swap 240, slide 320, morph 320, menu in 160 / out 100 (ms). Press scale `--shell-press: 0.99`, buttons only by default.

## Type

Inter, 13px base (`--shell-text`), nav rows 13.5px, regular weight 425, medium 500, strong 600 (never heavier). Tabular numbers for counts.

## Color rules

- Neutral greys only; strip blue tints from library palettes.
- Semantic colors carry meaning (green healthy, red failing); never decorative status dots.
