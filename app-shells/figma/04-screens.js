// app-shells Figma: 04 screens. Paste into use_figma after 03-components.js.
// Builds one page per archetype ("Classic" or "Inspector") with a section per
// breakpoint and every state side by side, from the components and CONTENT:
//   1440: Expanded, Collapsed (rail item focused, tooltip), Panel open (or Inspector open),
//         Panel open / Dark, Menu open, Settings (navigation swap)
//   1024: Expanded, Panel overlay      768: Rail, Drawer open
//   390:  Tab bar, Drawer open, Detail (full screen view with Back)
// Root frames carry role "root", a JSON "state", an Accessibility annotation
// and prototype reactions (pointer toggles Smart Animate, keys are instant).
// Re-running keeps every frame that exists (manual fixes survive), builds the
// missing ones, wires only toggles that have no interaction yet and adds
// annotations only where none exist. Name frame keys in REBUILD to replace them.

// ==== CONTENT: everything product specific on the screens. Another product edits only this block.
const CONTENT = {
  archetype: 'classic', // 'classic' (floating panel that pushes) or 'inspector' (workspace with a docked inspector pane)
  crumbs: ['Projects'], // the trail up to the parent (one or two items); the page title is the current item
  title: 'Website relaunch',
  summary: 'Launch the new marketing site by Dec 18',
  // One value per column key of 03's CONTENT.columns.
  rows: [
    { title: 'Hero illustration for the home page', id: 'WEB-101', status: 'In progress', owner: 'SR', due: 'Dec 4' },
    { title: 'Pricing table with annual toggle', id: 'WEB-102', status: 'In review', owner: 'MC', due: 'Dec 5' },
    { title: 'Migrate blog posts to the new CMS', id: 'WEB-103', status: 'Todo', owner: 'JW', due: 'Dec 8' },
    { title: 'Cookie banner copy', id: 'WEB-104', status: 'Done', owner: 'SR', due: 'Dec 1' },
    { title: 'Redirect map for old URLs', id: 'WEB-105', status: 'In progress', owner: 'PN', due: 'Dec 9' },
    { title: 'Open Graph images', id: 'WEB-106', status: 'Todo', owner: 'MC', due: 'Dec 10' },
    { title: 'Lighthouse pass on mobile', id: 'WEB-107', status: 'Todo', owner: 'JW', due: 'Dec 12' },
    { title: 'Launch checklist', id: 'WEB-108', status: 'Todo', owner: 'SR', due: 'Dec 18' },
  ],
  meta: (r) => `${r.status}, due ${r.due}`, // the second line of a stacked row on phones
  selected: 1, // the row whose details the panel, inspector or phone detail shows
  settings: { crumbs: ['Settings'], title: 'Profile', fields: [['Name', 'Sam Rivera'], ['Email', 'sam@acme.example'], ['Language', 'English'], ['Time zone', 'Europe/Berlin']] },
  // Annotation copy. {primary} is the header's primary action, {details} the panel toggle.
  notes: {
    desktop: '**Landmarks:** banner (Header), navigation "Main" (Sidebar), main (Content), complementary (Panel). **Focus order:** skip link, workspace, search, nav rows, header (Toggle sidebar, {details}, {primary}), content, panel. **Keys:** Cmd+B collapses instantly, Cmd+I toggles details instantly, Esc closes the panel or menu and returns focus to its toggle.',
    rail: '**Landmarks:** navigation "Main" (rail), banner, main. **Drawer:** opens from Toggle sidebar, traps focus, closes on scrim, Esc and after choosing a destination, then returns focus to Toggle sidebar.',
    phone: '**Landmarks:** banner (Header), main (Content), navigation "Tabs" (Tab bar). **Drawer:** opens from Open navigation in the header (the tab bar has no Menu tab), traps focus, closes on scrim, swipe, Esc and after choosing a destination. **Touch:** header buttons and tabs are 44px targets or larger. **Safe areas:** status bar 47px, home indicator 34px.',
  },
};
const REBUILD = []; // frame keys to rebuild (e1440, c1440, p1440, pd1440, m1440, s1440, e1024, p1024, r768, d768, t390, d390, v390), or ['*']

// ---- setup
const NS = 'app_shells';
const cp = figma.root.children.find((p) => p.name === 'Components');
if (!cp) throw new Error('Run 02-base.js and 03-components.js first');
await cp.loadAsync();
const C = {};
for (const n of cp.children) { const k = n.getSharedPluginData(NS, 'built'); if (k) C[k] = n; }
for (const k of ['Sidebar', 'Header', 'Panel', 'Detail', 'List header', 'List row', 'Tab bar', 'Tooltip', 'Drawer', 'Workspace menu']) if (!C[k]) throw new Error('Missing component ' + k + ': run 03-components.js');
const variant = (set, props) => set.children.find((v) => Object.entries(props).every(([k, x]) => v.variantProperties[k] === String(x)));
const propKey = (n, name) => Object.keys(n.componentPropertyDefinitions).find((k) => k.split('#')[0] === name);
const COLS = JSON.parse(C['List row'].getSharedPluginData(NS, 'columns') || '[]');
for (const [key] of COLS) if (!(key in CONTENT.rows[0])) throw new Error(`rows have no "${key}" value (03 CONTENT.columns)`);

const ARCH = CONTENT.archetype === 'inspector' ? 'Inspector' : 'Classic';
let page = figma.root.children.find((p) => p.name === ARCH);
if (!page) { page = figma.createPage(); page.name = ARCH; }
await figma.setCurrentPageAsync(page);
const V = {};
for (const v of await figma.variables.getLocalVariablesAsync()) if (v.name.startsWith('shell/')) V[v.name.slice(6)] = v;
const theme = (await figma.variables.getLocalVariableCollectionsAsync()).find((c) => c.name === 'Shell theme');
await Promise.all(['Regular', 'Medium', 'Semi Bold'].map((style) => figma.loadFontAsync({ family: 'Inter', style })));
const TS = {};
for (const s of await figma.getLocalTextStylesAsync()) if (s.name.startsWith('shell/')) TS[s.name.slice(6)] = s;

const paint = (k) => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', V[k]);
const role = (n, r) => { n.setSharedPluginData(NS, 'role', r); return n; };
const bind = (n, prop, k) => n.setBoundVariable(prop, V[k]);
function hair(n, sides) {
  n.strokes = [paint('line')]; n.strokeAlign = 'INSIDE'; n.strokesIncludedInLayout = false;
  const S = [['Top', 't'], ['Right', 'r'], ['Bottom', 'b'], ['Left', 'l']];
  for (const [s, c] of S) n['stroke' + s + 'Weight'] = sides.includes(c) ? 0.5 : 0;
  for (const [s, c] of S) if (sides.includes(c)) bind(n, 'stroke' + s + 'Weight', 'line-w');
}
function al(dir, props = {}) { const f = figma.createAutoLayout(dir); f.fills = []; f.clipsContent = false; f.set(props); return f; }
function add(parent, child, h, v) { parent.appendChild(child); if (h) child.layoutSizingHorizontal = h; if (v) child.layoutSizingVertical = v; return child; }
async function txt(chars, style, color, name) { const t = figma.createText(); await t.setTextStyleIdAsync(TS[style].id); t.characters = chars; t.fills = [paint(color)]; t.name = name || chars; return t; }
function absolute(parent, n, x, y, w, h) { parent.appendChild(n); n.layoutPositioning = 'ABSOLUTE'; if (w) n.resize(w, h); n.x = x; n.y = y; return n; }
const inst = (key, props) => (props ? variant(C[key], props) : C[key]).createInstance();
// A sublayer hidden on an instance drops out of findOne: look it up before hiding, and guard.
const find = (n, name) => n.findOne((x) => x.name === name);
function setText(n, name, chars) { const t = find(n, name); if (t && t.type === 'TEXT') t.characters = chars; return t; }
function hide(n, ...names) { for (const name of names) { const x = find(n, name); if (x) x.visible = false; } }

// ---- content: page header aligned with the rows' text (both 8px in), then the list or a form
const rows = CONTENT.rows, sel = CONTENT.selected;
async function content(o) {
  const phone = o.w < 560;
  const c = al('VERTICAL', { name: 'Content', itemSpacing: phone ? 12 : 24, clipsContent: true, overflowDirection: 'VERTICAL' });
  c.fills = [paint('surface')]; role(c, 'content');
  for (const p of ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom']) { c[p] = o.detail ? 0 : phone ? 16 : 40; if (!phone && !o.detail) bind(c, p, 'page-pad'); }
  if (o.detail) { add(c, inst('Detail'), 'FILL'); return c; }
  if (o.settings) c.counterAxisAlignItems = 'CENTER';
  const col = o.settings ? add(c, al('VERTICAL', { name: 'Column', itemSpacing: 24, maxWidth: 640 }), 'FILL') : c;
  const head = add(col, al('VERTICAL', { name: 'Page header', itemSpacing: 4, paddingLeft: 8 }), 'FILL');
  // On phones the header title replaces the page title; it never repeats a crumb.
  if (!phone) head.appendChild(role(await txt(o.settings ? CONTENT.settings.title : CONTENT.title, 'page-title', 'ink', 'Title'), 'title'));
  if (!o.settings) head.appendChild(await txt(CONTENT.summary, 'text', 'ink-muted', 'Summary'));
  const list = add(col, al('VERTICAL', { name: o.settings ? 'Fields' : 'List' }), 'FILL');
  // A table is as wide as its columns need (fill columns at their max), so free width sits
  // to its right, never between two columns.
  const H = C['List header'];
  if (!phone && !o.settings) list.maxWidth = H.paddingLeft + H.paddingRight + H.itemSpacing * (H.children.length - 1) + H.children.reduce((a, c) => a + (c.layoutGrow ? c.maxWidth || 240 : c.width), 0);
  if (o.settings) {
    for (const [i, [k, v]] of CONTENT.settings.fields.entries()) {
      const r = add(list, al('HORIZONTAL', { name: 'Field: ' + k, itemSpacing: 16, paddingLeft: 8, paddingRight: 8, paddingTop: 12, paddingBottom: 12 }), 'FILL');
      hair(r, i === CONTENT.settings.fields.length - 1 ? 'tb' : 't');
      const kt = await txt(k, 'text', 'ink-muted', 'Key'); r.appendChild(kt); kt.resize(160, kt.height); kt.textAutoResize = 'HEIGHT';
      const vt = await txt(v, 'text', 'ink', 'Value'); add(r, vt, 'FILL'); vt.textTruncation = 'ENDING'; vt.maxLines = 1;
    }
    return c;
  }
  if (!phone) add(list, inst('List header'), 'FILL');
  const showSel = o.panel !== 'closed';
  for (const [i, r] of rows.entries()) {
    const state = showSel && i === sel ? 'Selected' : 'Rest';
    const row = inst('List row', { State: state, Last: i === rows.length - 1, Layout: phone ? 'Stacked' : 'Table' });
    row.name = 'Row: ' + r[COLS[0][0]];
    const props = {};
    for (const [key, label] of COLS) props[propKey(C['List row'], label)] = String(r[key]);
    props[propKey(C['List row'], 'Meta')] = CONTENT.meta(r);
    // The row below a filled row drops its top line: the fill replaces both hairlines.
    if (state === 'Rest' && showSel && i === sel + 1) props[propKey(C['List row'], 'Top line')] = false;
    row.setProperties(props);
    add(list, row, 'FILL');
  }
  return c;
}

function rootFrame(name, w, h, dir, state) {
  const r = figma.createFrame(); r.name = name; r.layoutMode = dir; r.resize(w, h);
  r.primaryAxisSizingMode = 'FIXED'; r.counterAxisSizingMode = 'FIXED'; r.clipsContent = true; r.fills = [paint('chrome')];
  role(r, 'root');
  r.setSharedPluginData(NS, 'state', JSON.stringify({ archetype: CONTENT.archetype, width: w, theme: 'light', collapsed: false, panel: 'closed', drawer: false, ...state }));
  return r;
}
const panelWidth = (w) => (ARCH === 'Inspector' ? 360 : Math.min(420, Math.max(320, Math.round(w * 0.3))));
const drawerWidth = (w) => (w < 560 ? Math.min(320, w - 56) : 244);

// Desktop. panel: closed | push | overlay | docked. rail: the collapsed sidebar as the medium rail.
async function desktop(name, o) {
  const w = o.w, h = 900, inset = 5, pw = panelWidth(w);
  const r = rootFrame(name, w, h, 'HORIZONTAL', { collapsed: !!o.collapsed, panel: o.panel, drawer: !!o.drawer, menu: !!o.menu, nav: o.settings ? 'settings' : 'app' });
  const sb = inst('Sidebar', { View: o.settings ? 'Settings' : 'App', Collapsed: !!o.collapsed }); sb.name = 'Sidebar';
  add(r, sb, null, 'FILL');
  const main = al('VERTICAL', { name: 'Main' }); main.fills = [paint('surface')];
  add(r, main, 'FILL', 'FILL');
  if (o.panel === 'push') main.paddingRight = pw + inset;
  const hd = inst('Header', { Device: 'Desktop' }); hd.name = 'Header'; add(main, hd, 'FILL');
  const crumbs = o.settings ? CONTENT.settings.crumbs : CONTENT.crumbs;
  setText(hd, 'Crumb 1', crumbs[0]);
  if (crumbs[1]) setText(hd, 'Crumb 2', crumbs[1]); else hide(hd, 'Separator', 'Crumb 2');
  if (o.settings) hide(hd, 'Show details', find(hd, 'Actions') && find(hd, 'Actions').children.slice(-1)[0].name);
  add(main, await content(o), 'FILL', 'FILL');
  if (o.panel === 'docked') { const p = inst('Panel', { Kind: 'Docked' }); p.name = 'Panel'; add(r, p, null, 'FILL'); }
  else if (!o.settings) {
    // The floating panel exists in every desktop frame so Smart Animate can slide it: parked off screen while closed.
    const p = inst('Panel', { Kind: 'Floating' }); p.name = 'Panel';
    if (o.panel === 'overlay') absolute(r, p, w - inset - pw, 48 + inset, pw, h - 48 - 2 * inset);
    else absolute(r, p, o.panel === 'push' ? w - inset - pw : w + 24, inset, pw, h - 2 * inset);
    p.constraints = { horizontal: 'MAX', vertical: 'STRETCH' };
  }
  if (o.rail) {
    const s = figma.createRectangle(); s.name = 'Scrim'; absolute(r, s, 0, 0, w, h); s.fills = [paint('scrim')]; s.opacity = o.drawer ? 1 : 0;
    const d = inst('Drawer'); d.name = 'Drawer'; absolute(r, d, o.drawer ? 0 : -268, 0, 244, h);
  }
  if (o.menu) { const m = inst('Workspace menu'); m.name = 'Workspace menu'; absolute(r, m, 8, 44); }
  return r;
}
async function phone(name, o) {
  const w = 390, h = 844, dw = drawerWidth(w);
  const r = rootFrame(name, w, h, 'VERTICAL', { panel: o.detail ? 'full' : 'closed', drawer: !!o.drawer });
  r.fills = [paint('surface')];
  r.paddingTop = 47; bind(r, 'paddingTop', 'safe-top');
  const hd = inst('Header', { Device: o.detail ? 'Phone back' : 'Phone' }); hd.name = 'Header'; add(r, hd, 'FILL');
  setText(hd, 'Title', o.detail ? rows[sel][COLS[0][0]] : CONTENT.title);
  add(r, await content({ ...o, w, panel: o.detail ? 'full' : 'closed' }), 'FILL', 'FILL');
  // The detail view is pushed inside the current tab: the tab bar stays.
  const tb = inst('Tab bar'); tb.name = 'Tab bar'; add(r, tb, 'FILL');
  if (o.detail) return r;
  const s = figma.createRectangle(); s.name = 'Scrim'; absolute(r, s, 0, 0, w, h); s.fills = [paint('scrim')]; s.opacity = o.drawer ? 1 : 0;
  const d = inst('Drawer'); d.name = 'Drawer'; absolute(r, d, o.drawer ? 0 : -dw - 24, 0, dw, h);
  d.paddingTop = 47; d.paddingBottom = 34; bind(d, 'paddingTop', 'safe-top'); bind(d, 'paddingBottom', 'safe-bottom'); d.fills = [paint('chrome')];
  return r;
}

// ---- frames: keep what exists, build what is missing
const P = ARCH + ': ';
const SPEC = [
  ['1440', [
    ['e1440', 'Expanded', { w: 1440, panel: 'closed' }],
    ['c1440', 'Collapsed', { w: 1440, collapsed: true, panel: 'closed' }],
    ['p1440', ARCH === 'Inspector' ? 'Inspector open' : 'Panel open', { w: 1440, panel: ARCH === 'Inspector' ? 'docked' : 'push' }],
    ['pd1440', (ARCH === 'Inspector' ? 'Inspector open' : 'Panel open') + ' / Dark', { w: 1440, panel: ARCH === 'Inspector' ? 'docked' : 'push', dark: true }],
    ['m1440', 'Menu open', { w: 1440, panel: 'closed', menu: true }],
    ['s1440', 'Settings', { w: 1440, panel: 'closed', settings: true }],
  ]],
  ['1024', [['e1024', 'Expanded', { w: 1024, panel: 'closed' }], ['p1024', ARCH === 'Inspector' ? 'Inspector overlay' : 'Panel overlay', { w: 1024, panel: 'overlay' }]]],
  ['768', [['r768', 'Rail', { w: 768, collapsed: true, rail: true, panel: 'closed' }], ['d768', 'Drawer open', { w: 768, collapsed: true, rail: true, drawer: true, panel: 'closed' }]]],
  ['390', [['t390', 'Tab bar', { w: 390, phone: true }], ['d390', 'Drawer open', { w: 390, phone: true, drawer: true }], ['v390', 'Detail', { w: 390, phone: true, detail: true }]]],
];
const OLD = new Map();
for (const n of page.findAll((x) => x.getSharedPluginData(NS, 'built'))) OLD.set(n.getSharedPluginData(NS, 'built'), n);
const F = {}, made = [], kept = [];
for (const [bp, frames] of SPEC) {
  let sec = OLD.get('section:' + bp);
  if (!sec) { sec = figma.createSection(); sec.name = P + bp; sec.setSharedPluginData(NS, 'built', 'section:' + bp); }
  for (const [key, label, o] of frames) {
    const old = OLD.get(key);
    if (old && !(REBUILD.includes('*') || REBUILD.includes(key))) { F[key] = old; kept.push(key); continue; }
    const at = old && [old.x, old.y]; // a rebuilt frame takes the old one's place
    if (old) old.remove();
    const f = o.phone ? await phone(P + bp + ' / ' + label, o) : await desktop(P + bp + ' / ' + label, o);
    if (o.dark) {
      // Dark: the same frame with the theme collection set to Dark. Built, not cloned: a fresh
      // clone's nested instance layers are not loaded yet, so findOne misses them.
      f.setExplicitVariableModeForCollection(theme, theme.modes.find((m) => m.name === 'Dark').modeId);
      f.setSharedPluginData(NS, 'state', JSON.stringify({ ...JSON.parse(f.getSharedPluginData(NS, 'state')), theme: 'dark' }));
    }
    f.name = P + bp + ' / ' + label;
    f.setSharedPluginData(NS, 'built', key);
    const right = Math.max(0, ...sec.children.map((x) => x.x + x.width));
    sec.appendChild(f); f.x = at ? at[0] : right + 80; f.y = at ? at[1] : 80;
    F[key] = f; made.push(key);
  }
  sec.resizeWithoutConstraints(Math.max(...sec.children.map((x) => x.x + x.width)) + 80, Math.max(...sec.children.map((x) => x.y + x.height)) + 80);
}
let y = 0;
for (const [bp] of SPEC) { const s = OLD.get('section:' + bp) || page.children.find((x) => x.getSharedPluginData(NS, 'built') === 'section:' + bp); if (!OLD.has('section:' + bp)) { s.x = 0; s.y = y; } y = Math.max(y, s.y + s.height + 120); }

// Keyboard focus on a rail item shows its tooltip at once (right of the item, 8px gap, centred).
if (made.includes('c1440')) {
  const rowName = find(F.c1440, 'Nav list').children.find((x) => x.type === 'INSTANCE' && x.componentProperties && Object.entries(x.componentProperties).some(([k, v]) => k.startsWith('State') && v.value === 'Rest'));
  rowName.setProperties({ State: 'Focus' });
  const tip = inst('Tooltip'); tip.name = 'Tooltip';
  tip.setProperties({ [propKey(C.Tooltip, 'Label')]: rowName.name.replace('Nav row: ', '') });
  const ib = rowName.absoluteBoundingBox, rb = F.c1440.absoluteBoundingBox;
  absolute(F.c1440, tip, ib.x - rb.x + ib.width + 8, 0);
  tip.y = Math.round(ib.y - rb.y + (ib.height - tip.height) / 2);
}

// ---- prototype: pointer animates, keys are instant, nothing on load. Only nodes without an interaction are wired.
const CURVE = { out: { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: 0.23, y1: 1, x2: 0.32, y2: 1 } }, in: { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: 0.32, y1: 0.72, x2: 0, y2: 1 } } };
const go = (dest, dur, curve) => ({ type: 'NODE', destinationId: dest.id, navigation: 'NAVIGATE', transition: dur ? { type: 'SMART_ANIMATE', easing: CURVE[curve], duration: dur } : null, resetScrollPosition: false });
const KEY = { cmdB: [91, 66], cmdI: [91, 73], esc: [27] };
let wired = 0;
// An interaction that leads to a frame that no longer exists counts as missing and is rewired.
async function live(rs) { for (const r of rs) for (const a of r.actions || []) if (a.destinationId && !(await figma.getNodeByIdAsync(a.destinationId))) return false; return true; }
async function click(k, layer, dest, dur, curve = 'out') {
  const n = F[k] && F[dest] && find(F[k], layer);
  if (!n || ((n.reactions || []).length && (await live(n.reactions)))) return;
  await n.setReactionsAsync([{ trigger: { type: 'ON_CLICK' }, actions: [go(F[dest], dur, curve)] }]); wired++;
}
async function keys(k, list) {
  const own = F[k] && (F[k].reactions || []).filter((x) => x.trigger && x.trigger.type === 'ON_KEY_DOWN');
  if (!F[k] || (own.length && (await live(own)))) return;
  const other = (F[k].reactions || []).filter((x) => !(x.trigger && x.trigger.type === 'ON_KEY_DOWN'));
  await F[k].setReactionsAsync([...other, ...list.filter(([, d]) => F[d]).map(([key, d]) => ({ trigger: { type: 'ON_KEY_DOWN', device: 'KEYBOARD', keyCodes: KEY[key] }, actions: [go(F[d], 0)] }))]);
}
// Toggles left unwired on purpose: the audit lists these as notes, not failures.
function unwired(k, map) { if (F[k]) F[k].setSharedPluginData(NS, 'unwired', JSON.stringify(map)); }
const dd = ARCH === 'Inspector' ? 'inspector' : 'panel';
await click('e1440', 'Toggle sidebar', 'c1440', 0.26); await click('c1440', 'Toggle sidebar', 'e1440', 0.26);
await click('e1440', 'Show details', 'p1440', 0.34, 'in'); await click('p1440', 'Show details', 'e1440', 0.22); await click('p1440', 'Close details', 'e1440', 0.22);
await click('e1440', 'Workspace', 'm1440', 0.16, 'in'); await click('m1440', 'Workspace', 'e1440', 0.1);
await click('m1440', 'Toggle sidebar', 'c1440', 0.26); await click('m1440', 'Show details', 'p1440', 0.34, 'in');
await click('e1440', 'Nav row: ' + CONTENT_FOOT(), 's1440', 0.24); await click('s1440', 'Back to app', 'e1440', 0.24);
await keys('e1440', [['cmdB', 'c1440'], ['cmdI', 'p1440']]); await keys('c1440', [['cmdB', 'e1440']]);
await keys('p1440', [['cmdI', 'e1440'], ['esc', 'e1440']]); await keys('m1440', [['esc', 'e1440']]); await keys('s1440', [['esc', 'e1440']]);
// The dark frame is a theme check of the panel state: its toggles lead back like the light one.
await click('pd1440', 'Show details', 'e1440', 0.22); await click('pd1440', 'Close details', 'e1440', 0.22); await keys('pd1440', [['cmdI', 'e1440'], ['esc', 'e1440']]);
unwired('c1440', { 'Show details': `opens the ${dd} with the rail; that frame is optional` });
unwired('p1440', { 'Toggle sidebar': `collapses with the ${dd} open; that frame is optional` });
unwired('s1440', { 'Toggle sidebar': 'collapses the settings navigation; that frame is optional' });
await click('e1024', 'Show details', 'p1024', 0.34, 'in'); await click('p1024', 'Close details', 'e1024', 0.22); await click('p1024', 'Show details', 'e1024', 0.22);
await keys('e1024', [['cmdI', 'p1024']]); await keys('p1024', [['cmdI', 'e1024'], ['esc', 'e1024']]);
unwired('e1024', { 'Toggle sidebar': 'collapses as at 1440; a 1024 collapsed frame is optional' });
unwired('p1024', { 'Toggle sidebar': 'collapses as at 1440; a 1024 collapsed frame is optional' });
await click('r768', 'Toggle sidebar', 'd768', 0.34, 'in'); await click('d768', 'Scrim', 'r768', 0.22); await click('d768', 'Toggle sidebar', 'r768', 0.22);
await keys('d768', [['esc', 'r768']]);
unwired('r768', { 'Show details': `overlays as in the 1024 ${dd} overlay frame; a 768 frame is optional` });
unwired('d768', { 'Show details': 'sits under the scrim while the drawer is open' });
await click('t390', 'Open navigation', 'd390', 0.34, 'in'); await click('t390', 'Show details', 'v390', 0.34, 'in');
await click('d390', 'Scrim', 't390', 0.22); await click('d390', 'Open navigation', 't390', 0.22); await click('v390', 'Back', 't390', 0.22);
await keys('d390', [['esc', 't390']]); await keys('v390', [['esc', 't390']]);
unwired('d390', { 'Show details': 'sits under the scrim while the drawer is open' });
function CONTENT_FOOT() { const s = find(F.e1440 || F.c1440, 'Foot nav'); return s && s.children[0] ? s.children[0].name.replace('Nav row: ', '') : 'Settings'; }
unwired('pd1440', { 'Toggle sidebar': `collapses with the ${dd} open; that frame is optional` });

// ---- annotations (only where none exist; plugin data "notes" without annotation access)
const primaryLabel = (() => { const b = F.e1440 && find(F.e1440, 'Actions'); const t = b && b.findOne((x) => x.type === 'TEXT'); return t ? t.characters : 'the primary action'; })();
let a11y = null;
try { a11y = (await figma.annotations.getAnnotationCategoriesAsync()).find((c) => c.label === 'Accessibility'); } catch (e) { a11y = null; }
const notes = new Set();
function annotate(f, md) {
  md = md.replace('{primary}', primaryLabel).replace('{details}', 'Show details');
  let has = !!f.getSharedPluginData(NS, 'notes');
  try { has = has || (f.annotations || []).length > 0; } catch (e) { /* no annotation access */ }
  if (has) return;
  try { f.annotations = [{ labelMarkdown: md, ...(a11y ? { categoryId: a11y.id } : {}) }]; notes.add('annotation'); }
  catch (e) { f.setSharedPluginData(NS, 'notes', md); notes.add('plugin-data'); }
}
for (const k of ['e1440', 'c1440', 'p1440', 'pd1440', 'm1440', 's1440', 'e1024', 'p1024']) if (F[k]) annotate(F[k], CONTENT.notes.desktop);
for (const k of ['r768', 'd768']) if (F[k]) annotate(F[k], CONTENT.notes.rail);
for (const k of ['t390', 'd390', 'v390']) if (F[k]) annotate(F[k], CONTENT.notes.phone);
page.flowStartingPoints = [{ nodeId: F.e1440.id, name: ARCH + ': desktop' }, { nodeId: F.t390.id, name: ARCH + ': phone' }];

return { page: page.id, made, kept, wired, notes: [...notes], frames: Object.fromEntries(Object.entries(F).map(([k, f]) => [k, f.id])) };
