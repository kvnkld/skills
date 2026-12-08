# Porting the kit into a real stack

The kit is plain HTML, CSS and JS so it can be read by any agent and ported to any stack. Port its **geometry and behavior**. Never paste its CSS into a host that has a design system.

## The token map

Write this block once, at the shell's root, before any component code. Left side: shell tokens the shell code uses. Right side: the host's tokens.

```css
.shl-root {
  /* color and lines: always from the host */
  --shell-chrome: var(--color-bg-subtle);
  --shell-chrome-hover: var(--color-bg-hover);
  --shell-surface: var(--color-bg);
  --shell-ink: var(--color-fg);
  --shell-ink-muted: var(--color-fg-muted);
  --shell-line: var(--color-border);
  --shell-chrome-line: var(--color-border);
  --shell-line-w: var(--border-width, 1px);
  --shell-radius: var(--radius-md);
  --shell-shadow-float: var(--shadow-lg);

  /* structure: the host rarely has these; derive from its spacing scale */
  --shell-rail-w: calc(var(--space-6) * 2);   /* icons centered at half the rail */
  --shell-nav-w: 244px;
}
```

- Every color, line weight, radius, shadow and font comes from the host. If the host has no equivalent, ask or pick the nearest host value; do not introduce a new hex value.
- New tokens are allowed only for structural values (rail width, nav width, gutter, panel width). Use the kit's names (`references/tokens.md`) so code, docs and audit speak the same language. Namespace them (`--shell-*`) and derive them from host spacing where possible.
- Use the host's components for buttons, inputs, menus, tooltips and dialogs. The shell positions them; it does not restyle them.

## Tailwind

- Reference CSS variables in arbitrary values (`w-[var(--shell-nav-w)]`) or extend the theme with the structural tokens only.
- Do not add colors to the theme for the shell. Use the existing semantic colors.
- Container queries: `@container` on the root plus `@[768px]:` variants (or the plugin) for the ladder.

## React and other component frameworks

- One `Shell` component owns the root, the state attributes and the contract; regions are children (`Shell.Nav`, `Shell.Header`, `Shell.Content`, `Shell.Panel`) or slots.
- State lives in one place (context or store): `collapsed`, `panel`, `nav` (app or settings), `archetype`, `theme`. The root renders them as `data-*` attributes; CSS does the rest.
- First paint guard as a hook:

```tsx
function useShellReady(ref: React.RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => ref.current?.setAttribute("data-ready", "")));
    return () => cancelAnimationFrame(id);
  }, []);
}

function useInstant(ref: React.RefObject<HTMLElement>) {
  return (apply: () => void) => {
    const el = ref.current; if (!el) return apply();
    el.setAttribute("data-instant", "");
    apply();
    requestAnimationFrame(() => requestAnimationFrame(() => el.removeAttribute("data-instant")));
  };
}
```

- Restore persisted state without a flash: in Next.js read a cookie in the layout (server) and render `data-collapsed`; or put an inline script in `<head>` that sets it before hydration and suppress the hydration warning on that attribute only.
- Portal menus, tooltips and popovers to the top layer, but keep them inside an element that carries the shell tokens (or copy the tokens onto the portal root) so they do not lose their colors (L7).
- Keep the contract attributes in production; they are harmless and make the audit and tests work.

## Vue, Svelte, server-rendered templates

Same split: one root that owns state as attributes, regions as slots, CSS driven by attributes, a small script for the first paint guard and shortcuts.
