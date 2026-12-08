// app-shells Figma: 01 tokens
// Paste into use_figma. Creates (or updates) the kit tokens as Figma variables,
// text styles and effect styles. Idempotent: run it again to update values.
// Only for files WITHOUT a host design system. With a host library, map the
// host variables onto these names instead (references/figma.md, Tokens).
//
// Naming: kit token --shell-<name> becomes Figma variable "shell/<name>",
// with WEB code syntax var(--shell-<name>), so code-to-Figma and
// Figma-to-code round trips keep the same names.
//
// Collections:
//   "Shell theme"     modes Light, Dark      colors (kit section 1 and the dark set in section 2)
//   "Shell structure" modes Classic, Inset   sizes, radii, line weight, durations
//                                            (inset, rail and two-tier use the Inset mode)

const hex = (h, a = 1) => {
  const n = parseInt(h.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a };
};
const rgba = (r, g, b, a) => ({ r: r / 255, g: g / 255, b: b / 255, a });

const INK = ['TEXT_FILL', 'SHAPE_FILL', 'STROKE_COLOR'];
const BG = ['FRAME_FILL', 'SHAPE_FILL'];
const LINE = ['STROKE_COLOR', 'SHAPE_FILL'];

// name: [light, dark, scopes]
const THEME = {
  'ink': [hex('#1a1a1a'), hex('#ededed'), INK],
  'ink-soft': [hex('#5e5e5e'), hex('#b0b0b0'), INK],
  'ink-muted': [hex('#737373'), hex('#8f8f8f'), INK],
  'ink-faint': [hex('#a3a3a3'), hex('#5c5c5c'), INK],
  'surface': [hex('#ffffff'), hex('#171717'), BG],
  'surface-hover': [hex('#f7f7f7'), hex('#1d1d1d'), BG],
  'surface-2': [hex('#f4f4f4'), hex('#212121'), BG],
  'surface-3': [hex('#efefef'), hex('#262626'), BG],
  'canvas': [hex('#f0f0f0'), hex('#0a0a0a'), BG],
  'accent': [hex('#1a1a1a'), hex('#ededed'), BG],
  'accent-ink': [hex('#ffffff'), hex('#111111'), INK],
  'field-hover': [hex('#fcfcfc'), hex('#1c1c1c'), BG],
  'chrome': [hex('#f9f9f9'), hex('#0f0f0f'), BG],
  'chrome-ink': [hex('#1a1a1a'), hex('#ededed'), [...INK, 'FRAME_FILL']],
  'chrome-ink-soft': [hex('#5e5e5e'), hex('#9a9a9a'), INK],
  'chrome-ink-muted': [hex('#737373'), hex('#858585'), INK],
  'chrome-hover': [rgba(26, 26, 26, 0.05), rgba(255, 255, 255, 0.05), BG],
  'chrome-active': [rgba(26, 26, 26, 0.07), rgba(255, 255, 255, 0.09), BG],
  'chrome-active-ink': [hex('#111111'), hex('#ffffff'), INK],
  'chrome-line': [rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.1), LINE],
  'chrome-field': [hex('#ffffff'), rgba(255, 255, 255, 0.04), BG],
  'chrome-field-hover': [hex('#fcfcfc'), rgba(255, 255, 255, 0.07), BG],
  'chrome-mark': [hex('#141414'), hex('#2a2a2a'), BG],
  'chrome-mark-ink': [hex('#ffffff'), hex('#ffffff'), INK],
  'chrome-kbd': [hex('#ffffff'), rgba(255, 255, 255, 0.1), BG],
  'chrome-kbd-ink': [hex('#737373'), hex('#d4d4d4'), INK],
  'line': [rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.1), [...LINE, 'EFFECT_COLOR']],
  'focus': [hex('#1a1a1a'), hex('#ededed'), ['STROKE_COLOR', 'EFFECT_COLOR']],
  // Derived: the kit mixes these with color-mix(). In Figma the alpha must live
  // in the variable: paint opacity on a bound paint is dropped on instances.
  'focus-ring': [rgba(26, 26, 26, 0.55), rgba(237, 237, 237, 0.55), ['STROKE_COLOR', 'EFFECT_COLOR']],
  'chrome-avatar': [hex('#dedede'), hex('#2a2a2a'), BG],
  'scrim': [rgba(10, 10, 10, 0.18), rgba(0, 0, 0, 0.45), BG],
  'tip-bg': [rgba(29, 29, 29, 0.78), rgba(64, 64, 64, 0.82), BG],
  'tip-ink': [hex('#ffffff'), hex('#ffffff'), INK],
};

const DERIVED = {
  'focus-ring': 'color-mix(in srgb, var(--shell-chrome-ink) 55%, transparent)',
  'chrome-avatar': 'color-mix(in srgb, var(--shell-chrome-ink) 12%, var(--shell-chrome))',
};

const WH = ['WIDTH_HEIGHT'];
const RAD = ['CORNER_RADIUS'];
const GAP = ['GAP'];
// name: [classic, inset, scopes]
const STRUCTURE = {
  'nav-w': [244, 244, WH],
  'rail-w': [48, 48, WH],
  'context-w': [220, 220, WH],
  'row-h': [30, 30, WH],
  'mark-row-h': [32, 32, WH],
  'header-h': [48, 48, WH],
  'tabs-h': [40, 40, WH],
  'panel-w': [420, 420, WH],
  'inspector-w': [360, 360, WH],
  'tabbar-h': [56, 56, WH],
  'gutter': [0, 4, GAP],
  'panel-inset': [5, 4, GAP],
  'page-pad': [40, 40, GAP],
  'radius': [8, 8, RAD],
  'radius-sm': [5, 5, RAD],
  'radius-mark': [6, 6, RAD],
  'radius-tile': [4, 4, RAD],
  'radius-menu': [12, 12, RAD],
  'radius-dialog': [14, 14, RAD],
  'frame-radius': [0, 10, RAD],
  'panel-radius': [12, 10, RAD],
  'touch-target': [44, 44, WH],
  // Phone safe areas (390 x 844 frames): status bar and home indicator.
  'safe-top': [47, 47, GAP],
  'safe-bottom': [34, 34, GAP],
  'line-w': [0.5, 0.5, ['STROKE_FLOAT']],
  'text': [13, 13, ['FONT_SIZE']],
  'text-nav': [13.5, 13.5, ['FONT_SIZE']],
  // Durations in ms. Hidden from pickers; prototype transitions use the same numbers.
  'dur-hover': [150, 150, []],
  'dur-collapse': [260, 260, []],
  'dur-label': [180, 180, []],
  'dur-panel-in': [340, 340, []],
  'dur-panel-out': [220, 220, []],
  'dur-swap': [240, 240, []],
  'dur-menu-in': [160, 160, []],
  'dur-menu-out': [100, 100, []],
};

const ENV = { 'safe-top': 'env(safe-area-inset-top)', 'safe-bottom': 'env(safe-area-inset-bottom)' };

async function collection(name, modeNames) {
  const all = await figma.variables.getLocalVariableCollectionsAsync();
  let c = all.find((x) => x.name === name);
  if (!c) c = figma.variables.createVariableCollection(name);
  modeNames.forEach((m, i) => {
    if (c.modes[i]) c.renameMode(c.modes[i].modeId, m);
    else c.addMode(m);
  });
  return c;
}

const existing = await figma.variables.getLocalVariablesAsync();
function variable(c, name, type) {
  let v = existing.find((x) => x.name === name && x.variableCollectionId === c.id);
  if (!v) v = figma.variables.createVariable(name, c, type);
  return v;
}

const theme = await collection('Shell theme', ['Light', 'Dark']);
const structure = await collection('Shell structure', ['Classic', 'Inset']);
const ids = {};

for (const [k, [light, dark, scopes]] of Object.entries(THEME)) {
  const v = variable(theme, 'shell/' + k, 'COLOR');
  v.setValueForMode(theme.modes[0].modeId, light);
  v.setValueForMode(theme.modes[1].modeId, dark);
  v.scopes = scopes;
  v.setVariableCodeSyntax('WEB', DERIVED[k] || `var(--shell-${k})`);
  ids[k] = v.id;
}
for (const [k, [classic, inset, scopes]] of Object.entries(STRUCTURE)) {
  const v = variable(structure, 'shell/' + k, 'FLOAT');
  v.setValueForMode(structure.modes[0].modeId, classic);
  v.setValueForMode(structure.modes[1].modeId, inset);
  v.scopes = scopes;
  v.setVariableCodeSyntax('WEB', ENV[k] || `var(--shell-${k})`);
  ids[k] = v.id;
}
// The sidebar edge: the line in classic shells, transparent in inset shells
// (kit --shell-side-line). Aliases resolve in the consumer's theme mode.
const side = variable(structure, 'shell/side-line', 'COLOR');
side.setValueForMode(structure.modes[0].modeId, { type: 'VARIABLE_ALIAS', id: ids.line });
side.setValueForMode(structure.modes[1].modeId, { r: 0, g: 0, b: 0, a: 0 });
side.scopes = ['STROKE_COLOR'];
side.setVariableCodeSyntax('WEB', 'var(--shell-side-line)');
ids['side-line'] = side.id;

// Text styles. Static Inter has no 425 weight: Regular stands in for
// --shell-weight (425), Medium for 500, Semi Bold for 600. Whole-pixel line
// heights; glyph styles (tiles, avatars, key chips) trim to cap height.
await Promise.all(['Regular', 'Medium', 'Semi Bold'].map((style) => figma.loadFontAsync({ family: 'Inter', style })));
const TEXT = {
  'text': ['Regular', 13, 18],
  'text-medium': ['Medium', 13, 18],
  'nav': ['Regular', 13.5, 18],
  'nav-current': ['Medium', 13.5, 18],
  'group': ['Medium', 12, 16],
  'title': ['Semi Bold', 14, 18],
  'caption': ['Regular', 11.5, 14],
  'tab': ['Medium', 10.5, 12],
  'page-title': ['Semi Bold', 20, 26],
  // Figures in lists and tables. Inter's default figures are proportional and the
  // Plugin API cannot set OpenType features: set Numbers: Tabular on this style
  // once by hand, or use a family whose figures are tabular by default.
  'num': ['Regular', 13, 18],
  'glyph-avatar': ['Semi Bold', 11, null],
  'glyph-tile': ['Semi Bold', 8.25, null],
  'glyph-kbd': ['Medium', 11, null],
};
const textStyles = await figma.getLocalTextStylesAsync();
const styleIds = {};
for (const [k, [style, size, lh]] of Object.entries(TEXT)) {
  let s = textStyles.find((x) => x.name === 'shell/' + k);
  if (!s) s = figma.createTextStyle();
  s.name = 'shell/' + k;
  s.fontName = { family: 'Inter', style };
  s.fontSize = size;
  if (lh) s.lineHeight = { unit: 'PIXELS', value: lh };
  else {
    s.lineHeight = { unit: 'PERCENT', value: 100 };
    s.leadingTrim = 'CAP_HEIGHT';
  }
  if (k === 'glyph-avatar') s.letterSpacing = { unit: 'PERCENT', value: 1 };
  styleIds[k] = s.id;
}

// Effect styles. The 0.5px ring layer is a 0-blur drop shadow with spread
// 0.5, its color bound to shell/line so it follows the theme mode.
const lineVar = await figma.variables.getVariableByIdAsync(ids.line);
const shadow = (x, y, blur, spread, a) => ({
  type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a }, offset: { x, y }, radius: blur, spread,
  visible: true, blendMode: 'NORMAL', showShadowBehindNode: false,
});
const ring = () => figma.variables.setBoundVariableForEffect(shadow(0, 0, 0, 0.5, 0.1), 'color', lineVar);
const EFFECTS = {
  'shadow-card': [shadow(0, 1, 2, 0, 0.05), shadow(0, 2, 4, 0, 0.02), ring()],
  'shadow-float': [ring(), shadow(0, 1, 2, 0, 0.04), shadow(0, 4, 12, -4, 0.06), shadow(0, 12, 28, -12, 0.08)],
  'shadow-menu': [shadow(0, 0, 0, 0.5, 0.08), shadow(0, 1, 1, 0, 0.04), shadow(0, 2, 4, 0, 0.04), shadow(0, 10, 20, 0, 0.05), shadow(0, 20, 60, 0, 0.04)],
};
const effectStyles = await figma.getLocalEffectStylesAsync();
for (const [k, effects] of Object.entries(EFFECTS)) {
  let s = effectStyles.find((x) => x.name === 'shell/' + k);
  if (!s) s = figma.createEffectStyle();
  s.name = 'shell/' + k;
  s.effects = effects;
  styleIds[k] = s.id;
}

return {
  theme: { id: theme.id, modes: theme.modes },
  structure: { id: structure.id, modes: structure.modes },
  variables: Object.keys(ids).length,
  styles: Object.keys(styleIds).length,
};
