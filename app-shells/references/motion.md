# Motion in the shell

What moves, what never moves, and how fast. Timing values yield to the host's motion tokens; the rules do not.

## Rules (L5)

1. **Nothing animates on load.** Restored collapsed state, saved pane widths, the current nav row, sliding indicators: all render in place on first paint.
2. **Pointer-triggered shell changes animate.** Collapse, panels, drawers, group expansion, nav swap, breadcrumb changes, indicators, badges appearing, status strips, toasts. A shell element that pops in or out is a bug.
3. **Keyboard-triggered changes are instant.** Shortcuts (Cmd or Ctrl + B, K, I, Esc) apply the new state without motion. People who use shortcuts want speed.
4. **Page content does not animate on navigation.** Only the header title or breadcrumb swaps. Content of the new page simply appears.
5. **Exits are faster than entrances.**
6. **Reduced motion:** keep opacity changes, drop movement, scale and blur.
7. **A breakpoint crossing is one motion** from the old resting state to the new one; it never passes through another state. An open drawer resets closed without animating open. Resizing never triggers a flash of an intermediate layout (`collapse.md`).
8. **Structural switches never show an intermediate layout.** Changing archetype, variant or anything that moves regions to different places (a sidebar that becomes a tab bar, a phone preview) is instant for that frame, or one cross-fade of the whole shell. Animating every region from the old layout to the new one shows layouts that never exist (`variant-lab.md`).

## First paint guard

```js
// set data-ready only after two frames, so the restored state paints without transitions
requestAnimationFrame(() => requestAnimationFrame(() => root.dataset.ready = ""));
```

```css
.shl-root:not([data-ready]) *, .shl-root[data-instant] * { transition: none !important; }
```

For keyboard toggles, archetype or variant switches and resets caused by a breakpoint crossing, set `data-instant` on the root, apply the state, and remove the attribute after the next frame. Set it inside the same task that changes the state (a resize observer runs before paint, so a reset there never shows).

## Timings

| Change | Duration | Easing |
|---|---|---|
| Hover and color | 150ms | smooth |
| Sidebar width | 260ms | out |
| Labels fading on collapse | 180ms | smooth |
| Variant or theme morph (prototype switcher) | 320ms | in-out |
| Panel or drawer in / out | 340ms / 220ms | drawer curve |
| Menu open / close | 160ms / 100ms | smooth |
| Dialog in / out | 250ms / 150ms, scale from 0.97 | smooth |
| Settings nav swap | 240ms fade, 12px slide | smooth |
| Header text swap | 150ms, 4px, 2px blur | in-out |
| Icon outline to filled | 160ms with 1px blur | smooth |
| Sliding indicator (tabs, segmented) | 260ms | out |
| Tooltip first delay / glide | 400ms / 160ms | smooth |

Easings, when the host has none: smooth `cubic-bezier(.22,1,.36,1)`, out `cubic-bezier(.23,1,.32,1)`, in-out `cubic-bezier(.77,0,.175,1)`, drawer `cubic-bezier(.32,.72,0,1)`. Never `linear` or the browser defaults for UI.

## Patterns

- **Height changes** (groups, inline row expansion, status strips): `grid-template-rows: 0fr` to `1fr` with a clip-safe inner element. Never `max-height` guesses.
- **Showing a strip or bar**: open the space first, then fade the background in, then the content with a slight blur and scale from 0.96. Exit in reverse and faster.
- **Sliding indicators**: measure the target (`offsetLeft`, `offsetWidth`), animate `transform` and `width`. Re-measure when fonts load and on resize. Indicators never fade out on one item and in on the next.
- **Lists that reorder**: FLIP (measure, invert, play), never a hard refresh.
- **Columns that drop**: keep every grid track and animate the dropped track to 0 (`grid-template-columns` interpolates when both lists have the same number of tracks with matching units), fade the dropped cells. Use cell padding instead of `column-gap`, so a 0 track leaves no gap behind.
- **Interruptions**: every transition starts from the current value. Fast repeated toggles never leave a half state; cancel in-flight timers first.
- **Animate** `transform`, `opacity`, `filter`, `grid-template-rows` and the one width that defines a region. Never `transition: all`.
