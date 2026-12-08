// app-shells Figma: 02 base. Paste into use_figma after 01-tokens.js.
// Builds the product-agnostic pieces on the "Components" page: every icon in
// ICONS and UTIL (Icon/<Name>, Style=Outline|Filled), Icon/Tile, Icon button
// (Size=Default|Touch), Button (Kind=Primary|Default), Nav row (State x
// Collapsed), Tab item (State) and Tooltip. 03-components.js builds the shell
// from them with the product's CONTENT.
// Re-running keeps every component that exists (manual fixes survive) and
// builds only the missing ones; name a component in REBUILD to replace it.

const REBUILD = []; // component names to rebuild, or ['*']

// ==== ICONS: [outline, filled, cut]. Inner SVG on a 24 grid, stroke 1.5, fill="#000" for solid
// parts; the cut is stroked and subtracted from the filled glyph. Add a row to add an icon.
const ICONS = {
  Home: ['<path d="M4.5 10.2 12 4.25l7.5 5.95v8.55c0 .69-.56 1.25-1.25 1.25H14.5v-5.25h-5V20H5.75c-.69 0-1.25-.56-1.25-1.25z"/>', '<path fill="#000" d="M4.5 10.2 12 4.25l7.5 5.95v8.55c0 .69-.56 1.25-1.25 1.25H14.5v-5.25h-5V20H5.75c-.69 0-1.25-.56-1.25-1.25z"/>'],
  Inbox: ['<path d="M4.25 13.5 6.4 6.07A1.75 1.75 0 0 1 8.08 4.75h7.84c.78 0 1.46.51 1.68 1.26l2.15 7.49v4.75c0 .97-.78 1.75-1.75 1.75H6c-.97 0-1.75-.78-1.75-1.75z"/><path d="M4.25 13.5h4.1l1.15 2h5l1.15-2h4.1"/>', '<path fill="#000" d="M4.25 13.5 6.4 6.07A1.75 1.75 0 0 1 8.08 4.75h7.84c.78 0 1.46.51 1.68 1.26l2.15 7.49v4.75c0 .97-.78 1.75-1.75 1.75H6c-.97 0-1.75-.78-1.75-1.75z"/>', '<path d="M4.25 13.5h4.1l1.15 2h5l1.15-2h4.1"/>'],
  Projects: ['<rect x="4" y="4" width="6.5" height="6.5" rx="1.75"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.75"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.75"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.75"/>', '<rect fill="#000" x="4" y="4" width="6.5" height="6.5" rx="1.75"/><rect fill="#000" x="13.5" y="4" width="6.5" height="6.5" rx="1.75"/><rect fill="#000" x="4" y="13.5" width="6.5" height="6.5" rx="1.75"/><rect fill="#000" x="13.5" y="13.5" width="6.5" height="6.5" rx="1.75"/>'],
  Docs: ['<path d="M13.25 3.75H7.5A1.75 1.75 0 0 0 5.75 5.5v13a1.75 1.75 0 0 0 1.75 1.75h9a1.75 1.75 0 0 0 1.75-1.75V8.75z"/><path d="M13.25 3.75v3.5c0 .83.67 1.5 1.5 1.5h3.5"/><path d="M9 13h6M9 16.5h3.5"/>', '<path fill="#000" d="M13.25 3.75H7.5A1.75 1.75 0 0 0 5.75 5.5v13a1.75 1.75 0 0 0 1.75 1.75h9a1.75 1.75 0 0 0 1.75-1.75V8.75z"/>', '<path d="M9 13h6M9 16.5h3.5M13.25 3.75v3.5c0 .83.67 1.5 1.5 1.5h3.5"/>'],
  Reports: ['<rect x="4.25" y="12" width="4" height="7.75" rx="1"/><rect x="10" y="4.25" width="4" height="15.5" rx="1"/><rect x="15.75" y="8.5" width="4" height="11.25" rx="1"/>', '<rect fill="#000" x="4.25" y="12" width="4" height="7.75" rx="1"/><rect fill="#000" x="10" y="4.25" width="4" height="15.5" rx="1"/><rect fill="#000" x="15.75" y="8.5" width="4" height="11.25" rx="1"/>'],
  Settings: ['<path d="M18.94 10.48L21.07 10.18L21.07 13.82L18.94 13.52L17.98 15.83L19.7 17.13L17.13 19.7L15.83 17.98L13.52 18.94L13.82 21.07L10.18 21.07L10.48 18.94L8.17 17.98L6.87 19.7L4.3 17.13L6.02 15.83L5.06 13.52L2.93 13.82L2.93 10.18L5.06 10.48L6.02 8.17L4.3 6.87L6.87 4.3L8.17 6.02L10.48 5.06L10.18 2.93L13.82 2.93L13.52 5.06L15.83 6.02L17.13 4.3L19.7 6.87L17.98 8.17Z"/><circle cx="12" cy="12" r="2.75"/>', '<path fill="#000" d="M18.94 10.48L21.07 10.18L21.07 13.82L18.94 13.52L17.98 15.83L19.7 17.13L17.13 19.7L15.83 17.98L13.52 18.94L13.82 21.07L10.18 21.07L10.48 18.94L8.17 17.98L6.87 19.7L4.3 17.13L6.02 15.83L5.06 13.52L2.93 13.82L2.93 10.18L5.06 10.48L6.02 8.17L4.3 6.87L6.87 4.3L8.17 6.02L10.48 5.06L10.18 2.93L13.82 2.93L13.52 5.06L15.83 6.02L17.13 4.3L19.7 6.87L17.98 8.17Z"/>', '<circle fill="#000" stroke="none" cx="12" cy="12" r="2.6"/>'],
  Users: ['<circle cx="9" cy="8.5" r="3.25"/><path d="M3.25 19c.6-2.9 2.9-4.75 5.75-4.75s5.15 1.85 5.75 4.75"/><path d="M15.25 5.5a3.25 3.25 0 0 1 0 6"/><path d="M17 14.5c2 .45 3.35 2.05 3.75 4.5"/>', '<circle fill="#000" cx="9" cy="8.5" r="3.25"/><path fill="#000" d="M3.25 19c.6-2.9 2.9-4.75 5.75-4.75s5.15 1.85 5.75 4.75z"/><path d="M15.25 5.5a3.25 3.25 0 0 1 0 6"/><path d="M17 14.5c2 .45 3.35 2.05 3.75 4.5"/>'],
  User: ['<circle cx="12" cy="8.25" r="3.5"/><path d="M5.25 19.5c.75-3.1 3.5-5.25 6.75-5.25s6 2.15 6.75 5.25"/>', '<circle fill="#000" cx="12" cy="8.25" r="3.5"/><path fill="#000" d="M5.25 19.5c.75-3.1 3.5-5.25 6.75-5.25s6 2.15 6.75 5.25z"/>'],
  Building: ['<path d="M5.25 20V5.5c0-.69.56-1.25 1.25-1.25h7c.69 0 1.25.56 1.25 1.25V20"/><path d="M14.75 10h3c.69 0 1.25.56 1.25 1.25V20"/><path d="M3.5 20h17"/><path d="M8.5 8h3M8.5 11.5h3M8.5 15h3"/>', '<path fill="#000" d="M5.25 20V5.5c0-.69.56-1.25 1.25-1.25h7c.69 0 1.25.56 1.25 1.25V20z"/><path fill="#000" d="M14.75 10h3c.69 0 1.25.56 1.25 1.25V20h-4.25z"/><path d="M3.5 20h17"/>', '<path d="M8.5 8h3M8.5 11.5h3M8.5 15h3"/>'],
  Calendar: ['<rect x="4" y="5.25" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v3.5M15.5 3.5v3.5"/>', '<rect fill="#000" x="4" y="5.25" width="16" height="14.5" rx="2"/><path d="M8.5 3.5v3.5M15.5 3.5v3.5"/>', '<path d="M4 10h16"/>'],
  Card: ['<rect x="3.25" y="5.25" width="17.5" height="13.5" rx="2"/><path d="M3.25 9.75h17.5M7 14.75h3"/>', '<rect fill="#000" x="3.25" y="5.25" width="17.5" height="13.5" rx="2"/>', '<path d="M3.25 9.75h17.5M7 14.75h3"/>'],
  Bell: ['<path d="M6.25 16.25V11a5.75 5.75 0 0 1 11.5 0v5.25l1.5 2H4.75z"/><path d="M10 20.75h4"/>', '<path fill="#000" d="M6.25 16.25V11a5.75 5.75 0 0 1 11.5 0v5.25l1.5 2H4.75z"/><path d="M10 20.75h4"/>'],
};
const UTIL = {
  Search: '<circle cx="11" cy="11" r="6.25"/><path d="m15.75 15.75 4 4"/>',
  Sidebar: '<rect x="3.75" y="4.75" width="16.5" height="14.5" rx="2.5"/><path d="M9.25 4.75v14.5"/>',
  Info: '<circle cx="12" cy="12" r="8.25"/><path d="M12 11.25v4.75M12 8.1v.05"/>',
  Menu: '<path d="M4.75 7.5h14.5M4.75 12h14.5M4.75 16.5h14.5"/>',
  Chevrons: '<path d="M8.5 9.5 12 6l3.5 3.5M8.5 14.5 12 18l3.5-3.5"/>',
  'Chevron down': '<path d="m7.5 10 4.5 4.5 4.5-4.5"/>',
  Close: '<path d="M6.75 6.75l10.5 10.5M17.25 6.75l-10.5 10.5"/>',
  Plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  'Arrow left': '<path d="M19 12H5.5M11 6.5 5.5 12l5.5 5.5"/>',
  More: '<circle fill="#000" cx="6" cy="12" r="1.25"/><circle fill="#000" cx="12" cy="12" r="1.25"/><circle fill="#000" cx="18" cy="12" r="1.25"/>',
  Check: '<path d="m5.5 12.5 4 4 9-9"/>',
  Mark: '<path fill="#000" stroke="none" d="M12 5.5 17 17.5l-5-2.75-5 2.75z"/>',
};

// ---- setup
const NS = 'app_shells';
let page = figma.root.children.find((p) => p.name === 'Components');
if (!page) { page = figma.createPage(); page.name = 'Components'; }
await figma.setCurrentPageAsync(page);
const V = {}, TS = {}, ES = {};
for (const v of await figma.variables.getLocalVariablesAsync()) if (v.name.startsWith('shell/')) V[v.name.slice(6)] = v;
for (const s of await figma.getLocalTextStylesAsync()) if (s.name.startsWith('shell/')) TS[s.name.slice(6)] = s;
for (const s of await figma.getLocalEffectStylesAsync()) if (s.name.startsWith('shell/')) ES[s.name.slice(6)] = s;
if (!V['radius-tile'] || !TS.num || !ES['shadow-float']) throw new Error('Run the current 01-tokens.js first');
await Promise.all(['Regular', 'Medium', 'Semi Bold'].map((style) => figma.loadFontAsync({ family: 'Inter', style })));

// ---- helpers. Bound paints are opacity 1: alpha lives in the variable.
const paint = (k) => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', V[k]);
const role = (n, r) => { n.setSharedPluginData(NS, 'role', r); return n; };
const bind = (n, prop, k) => n.setBoundVariable(prop, V[k]);
function ring(n, k = 'focus-ring') { n.strokes = [paint(k)]; n.strokeAlign = 'INSIDE'; n.strokeWeight = 1.5; n.strokesIncludedInLayout = false; }
function radius(n, k) { for (const c of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) bind(n, c, k); }
function al(dir, props = {}) { const f = figma.createAutoLayout(dir); f.fills = []; f.clipsContent = false; f.set(props); return f; }
function comp(name, dir, props = {}) { const c = figma.createComponent(); c.name = name; c.fills = []; c.clipsContent = false; if (dir) c.layoutMode = dir; c.set(props); return c; }
function fixed(n, w, h) { n.resize(w, h); if (n.layoutMode && n.layoutMode !== 'NONE') { n.primaryAxisSizingMode = 'FIXED'; n.counterAxisSizingMode = 'FIXED'; } return n; }
async function txt(chars, style, color, name) {
  const t = figma.createText();
  await t.setTextStyleIdAsync(TS[style].id);
  t.characters = chars; t.fills = [paint(color)]; t.name = name || chars;
  return t;
}
// Every label in a fixed column truncates with an ellipsis instead of running past it.
function trunc(t, max) { t.layoutSizingHorizontal = 'FILL'; t.textTruncation = 'ENDING'; t.maxLines = 1; if (max) t.maxWidth = max; return t; }
const variant = (set, props) => set.children.find((v) => Object.entries(props).every(([k, x]) => v.variantProperties[k] === String(x)));
function tint(inst, color) { const g = inst.findOne((n) => n.name === 'Glyph'); if (g) g.fills = [paint(color)]; return inst; }

// ---- keep what exists, build what is missing
const OLD = new Map(page.children.filter((n) => n.getSharedPluginData(NS, 'built')).map((n) => [n.getSharedPluginData(NS, 'built'), n]));
const kept = [], made = [];
async function part(key, build) {
  const old = OLD.get(key);
  const redo = REBUILD.includes('*') || REBUILD.includes(key);
  if (old && !redo) { kept.push(key); return old; }
  if (old) old.remove();
  const n = await build();
  n.setSharedPluginData(NS, 'built', key);
  if (n.parent !== page) page.appendChild(n);
  made.push(n);
  return n;
}

// ---- icons: outlined and flattened into one "Glyph" vector, so a swap keeps the color override
const SVG = (inner, sw = 1.5) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
function shapes(inner, size) {
  const fr = figma.createNodeFromSvg(SVG(inner));
  fr.rescale(size / 24); // scales strokes too: 1.5 at 24 is 1 at 16
  const parts = [];
  for (const n of fr.findAll((x) => x.type !== 'FRAME' && x.type !== 'GROUP')) {
    if (n.strokes.length && n.strokeWeight > 0) { const o = n.outlineStroke(); if (o) parts.push(o); }
    if (n.fills.length) { n.strokes = []; parts.push(n); } else n.remove();
  }
  return { fr, shape: parts.length > 1 ? figma.union(parts, fr) : parts[0] };
}
function iconComponent(name, inner, cut, size = 16) {
  const { fr, shape } = shapes(inner, size);
  let g = shape;
  if (cut) { const c = shapes(cut, size); fr.appendChild(c.shape); c.fr.remove(); g = figma.subtract([g, c.shape], fr); }
  g = figma.flatten([g], fr); g.name = 'Glyph';
  const c = fixed(comp(name), size, size);
  const x = g.x, y = g.y; c.appendChild(g); g.x = x; g.y = y;
  g.constraints = { horizontal: 'SCALE', vertical: 'SCALE' }; g.fills = [paint('chrome-ink-soft')]; g.strokes = [];
  fr.remove();
  return c;
}
const ICON = {};
for (const name of Object.keys(ICONS)) {
  const [outline, filled, cut] = ICONS[name];
  const set = await part('Icon/' + name, () => {
    const s = figma.combineAsVariants([iconComponent('Style=Outline', outline), iconComponent('Style=Filled', filled, cut)], page);
    s.set({ layoutMode: 'HORIZONTAL', itemSpacing: 16, paddingLeft: 16, paddingRight: 16, paddingTop: 16, paddingBottom: 16, primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', clipsContent: false });
    return s;
  });
  ICON[name] = { Outline: variant(set, { Style: 'Outline' }), Filled: variant(set, { Style: 'Filled' }) };
}
for (const [name, inner] of Object.entries(UTIL)) {
  const c = await part('Icon/' + name, () => iconComponent('Icon/' + name, inner, null, name === 'Mark' ? 14 : 16));
  ICON[name] = { Outline: c, Filled: c };
}
const icon = (name, filled) => ICON[name][filled ? 'Filled' : 'Outline'];

// Tile: a 14px letter tile in a 16px icon slot (team and project marks), tile radius token.
const tile = await part('Icon/Tile', async () => {
  const c = fixed(comp('Icon/Tile'), 16, 16);
  const b = fixed(al('HORIZONTAL', { name: 'Tile', primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER' }), 14, 14);
  b.fills = [paint('chrome-mark')]; radius(b, 'radius-tile'); role(b, 'glyph-box');
  c.appendChild(b); b.x = 1; b.y = 1;
  const l = await txt('D', 'glyph-tile', 'chrome-mark-ink', 'Letter'); b.appendChild(l);
  l.componentPropertyReferences = { characters: c.addComponentProperty('Letter', 'TEXT', 'D') };
  return c;
});

// ---- icon button (Default 28, Touch 44 for phone headers) and button (Primary, Default)
const iconBtn = await part('Icon button', () => {
  const vs = ['Default', 'Touch'].map((size) => {
    const s = size === 'Touch' ? 44 : 28;
    const c = fixed(comp('Size=' + size, 'HORIZONTAL', { primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER' }), s, s);
    radius(c, 'radius');
    if (size === 'Touch') { bind(c, 'width', 'touch-target'); bind(c, 'height', 'touch-target'); }
    const i = tint(icon('Sidebar').createInstance(), 'ink-muted'); i.name = 'Icon'; c.appendChild(i);
    return c;
  });
  const set = figma.combineAsVariants(vs, page);
  const k = set.addComponentProperty('Icon', 'INSTANCE_SWAP', icon('Sidebar').id);
  for (const v of vs) v.findOne((n) => n.name === 'Icon').componentPropertyReferences = { mainComponent: k };
  set.description = 'Default 28px on desktop. Touch is a 44px target with the same 16px icon: phone headers use it.';
  return set;
});
const button = await part('Button', async () => {
  const vs = [];
  for (const kind of ['Primary', 'Default']) {
    const c = comp('Kind=' + kind, 'HORIZONTAL', { primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER', itemSpacing: 6, paddingLeft: kind === 'Primary' ? 8 : 10, paddingRight: 10 });
    c.resize(80, 28); c.counterAxisSizingMode = 'FIXED'; c.primaryAxisSizingMode = 'AUTO'; radius(c, 'radius');
    if (kind === 'Primary') { c.fills = [paint('accent')]; const p = tint(icon('Plus').createInstance(), 'accent-ink'); p.resize(14, 14); p.name = 'Icon'; c.appendChild(p); }
    else { c.fills = [paint('surface')]; c.effectStyleId = ES['shadow-card'].id; }
    const l = await txt('Action', 'text-medium', kind === 'Primary' ? 'accent-ink' : 'ink', 'Label'); l.leadingTrim = 'CAP_HEIGHT'; c.appendChild(l);
    vs.push(c);
  }
  const set = figma.combineAsVariants(vs, page);
  const k = set.addComponentProperty('Label', 'TEXT', 'Action');
  for (const v of vs) v.findOne((n) => n.name === 'Label').componentPropertyReferences = { characters: k };
  set.description = 'Primary: filled accent, one per view (the main action). Default: surface with the card shadow.';
  return set;
});

// ---- nav row: State x Collapsed
const STATES = ['Rest', 'Hover', 'Current', 'Focus', 'Pressed'];
const navIcon = Object.keys(ICONS)[0];
const rowSet = await part('Nav row', async () => {
  const FILL = { Hover: 'chrome-hover', Current: 'chrome-active', Pressed: 'chrome-active' };
  const INKS = { Rest: 'chrome-ink-soft', Hover: 'chrome-ink', Current: 'chrome-active-ink', Focus: 'chrome-ink-soft', Pressed: 'chrome-ink' };
  const vs = [];
  for (const collapsed of [false, true]) for (const state of STATES) {
    const c = comp(`State=${state}, Collapsed=${collapsed}`, 'HORIZONTAL', { counterAxisAlignItems: 'CENTER', itemSpacing: 8, paddingLeft: collapsed ? 7 : 8, paddingRight: collapsed ? 0 : 10 });
    fixed(c, collapsed ? 30 : 228, 30); bind(c, 'height', 'row-h'); if (collapsed) bind(c, 'width', 'row-h');
    radius(c, 'radius'); c.fills = FILL[state] ? [paint(FILL[state])] : [];
    if (state === 'Focus') ring(c);
    const ic = tint(icon(navIcon, state === 'Current').createInstance(), INKS[state]); ic.name = 'Icon'; c.appendChild(ic); role(ic, 'icon');
    const l = await txt('Label', state === 'Current' ? 'nav-current' : 'nav', INKS[state], 'Label'); c.appendChild(l); trunc(l);
    if (collapsed) l.visible = false;
    role(c, 'nav-item'); vs.push(c);
  }
  const set = figma.combineAsVariants(vs, page);
  set.set({ layoutMode: 'HORIZONTAL', layoutWrap: 'WRAP', itemSpacing: 16, counterAxisSpacing: 16, paddingLeft: 16, paddingRight: 16, paddingTop: 16, paddingBottom: 16 });
  set.resize(5 * 228 + 4 * 16 + 32, 200); set.primaryAxisSizingMode = 'FIXED'; set.counterAxisSizingMode = 'AUTO';
  set.description = 'One sidebar or rail row. Current: filled icon, medium label. Focus: 1.5px inside ring. Collapsed keeps the icon on the 24px axis. Exactly one Current per navigation.';
  const lk = set.addComponentProperty('Label', 'TEXT', 'Label');
  const ik = set.addComponentProperty('Icon', 'INSTANCE_SWAP', icon(navIcon).id);
  for (const v of vs) { v.findOne((n) => n.name === 'Label').componentPropertyReferences = { characters: lk }; v.findOne((n) => n.name === 'Icon').componentPropertyReferences = { mainComponent: ik }; }
  const smooth = { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: 0.22, y1: 1, x2: 0.36, y2: 1 } };
  for (const c of [false, true]) await variant(set, { State: 'Rest', Collapsed: c }).setReactionsAsync([{ trigger: { type: 'ON_HOVER' }, actions: [{ type: 'NODE', destinationId: variant(set, { State: 'Hover', Collapsed: c }).id, navigation: 'CHANGE_TO', transition: { type: 'SMART_ANIMATE', easing: smooth, duration: 0.15 } }] }]);
  return set;
});

// ---- tab item: 56px target, 20px icon, label under it
const tabSet = await part('Tab item', async () => {
  const vs = [];
  for (const state of ['Rest', 'Current', 'Focus']) {
    const t = comp('State=' + state, 'VERTICAL', { primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER', itemSpacing: 3 });
    fixed(t, 76, 56); radius(t, 'radius'); if (state === 'Focus') ring(t);
    const ic = tint(icon(navIcon, state === 'Current').createInstance(), state === 'Current' ? 'ink' : 'ink-muted'); ic.name = 'Icon'; t.appendChild(ic); ic.resize(20, 20); role(ic, 'icon');
    const l = await txt('Label', 'tab', state === 'Current' ? 'ink' : 'ink-muted', 'Label'); t.appendChild(l); trunc(l); l.textAlignHorizontal = 'CENTER';
    role(t, 'nav-item'); vs.push(t);
  }
  const set = figma.combineAsVariants(vs, page);
  set.set({ layoutMode: 'HORIZONTAL', itemSpacing: 16, paddingLeft: 16, paddingRight: 16, paddingTop: 16, paddingBottom: 16, primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO' });
  const lk = set.addComponentProperty('Label', 'TEXT', 'Label');
  const ik = set.addComponentProperty('Icon', 'INSTANCE_SWAP', icon(navIcon).id);
  for (const v of vs) { v.findOne((n) => n.name === 'Label').componentPropertyReferences = { characters: lk }; v.findOne((n) => n.name === 'Icon').componentPropertyReferences = { mainComponent: ik }; }
  return set;
});

// ---- tooltip
const tooltip = await part('Tooltip', async () => {
  const t = comp('Tooltip', 'HORIZONTAL', { counterAxisAlignItems: 'CENTER', itemSpacing: 6, paddingLeft: 8, paddingRight: 8, paddingTop: 5, paddingBottom: 5, primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO' });
  t.fills = [paint('tip-bg')]; radius(t, 'radius-mark'); role(t, 'layer');
  const l = await txt('Label', 'caption', 'tip-ink', 'Label'); t.appendChild(l);
  l.componentPropertyReferences = { characters: t.addComponentProperty('Label', 'TEXT', l.characters) };
  return t;
});

// ---- place new nodes below what exists
let y = Math.max(0, ...page.children.filter((n) => !made.includes(n)).map((n) => n.y + n.height + 64));
for (const n of made) { n.x = 0; n.y = y; y += n.height + 64; }
return { page: page.id, made: made.map((n) => n.getSharedPluginData(NS, 'built')), kept: kept.length, icons: Object.keys(ICON).length };

