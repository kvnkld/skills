# Variant lab: prototyping shell directions

When someone wants to compare several shell directions, build them in one running prototype instead of separate pages.

## Setup

- **One markup, variants as token sets.** Every variant is a set of custom properties on the root (`data-archetype` for structure, `data-theme` for color, as in the kit; a token-only direction can use its own `data-variant`). Switching variants morphs geometry and colors (about 320ms) instead of remounting a different layout. If a direction needs different markup (two-tier, top navigation), it is a different archetype; mount it separately and say so.
- **A switcher outside the product.** A dark floating dock, centered about 40px above the bottom, with one tab per variant (keys 1 to 9), a sliding indicator, and buttons that trigger shell actions: collapse, panel, settings, command menu, a dialog, a toast. It is the only place variant names appear.
- **Real content.** Use the product's real areas and plausible data, so the shell is judged with its real density. An empty canvas can host a small launcher of shell actions, but never prototype labels in the product UI.
- **Switching never shows an intermediate layout.** A switch of archetype or variant that moves regions (sidebar to tab bar, a phone preview, a rail that appears) is instant for the switch frame, or one cross-fade of the whole shell. Never animate each region from the old layout to the new one: the old sidebar sliding away on the way into the mobile layout is a layout that never exists. Check every pair of variants, in both directions, especially into and out of the mobile one, and every way the switch arrives (dock, keyboard, URL or query change, a message from a host page). Token-only morphs (colors, radius) may keep their 320ms morph.
- **Start on the default variant**, do not persist the chosen variant across reloads (people forget they switched), but do persist collapsed state.
- **No real data, no backend.** Prototype state is local.

## Rules while iterating

- A change named for one variant applies to that variant only. If it clearly belongs to all, say so and ask, or apply and list it.
- Interaction states (hover, current, focus) are identical across variants unless the variant's idea requires otherwise.
- Every overlay (panel, menu, tooltip, dialog, toast) is checked in every variant, especially dark themes.
- A variant that changes the information architecture (for example a two-tier rail) is a different question from a visual variant. Propose it before building it.
- Keep variants that were rejected out of the code; dead variants confuse the next round.

## Showing the result

- Screenshot each variant in the same state (same page, same selection, panel open and closed) so differences are about the shell, not the content.
- Give each variant one sentence: what it optimizes and what it costs.
