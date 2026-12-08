// app-shells Figma: 03 components. Paste into use_figma after 02-base.js.
// Builds the shell on the "Components" page from the base pieces and CONTENT:
// Workspace mark, Sidebar (View=App|Settings x Collapsed), Header (Device),
// Detail, Panel (Kind=Floating|Docked), List header, List row (State x Last x
// Layout), Tab bar, Command menu, Workspace menu, Drawer. Every region carries
// the role contract (shared plugin data "app_shells" / "role").
// Re-running keeps every component that exists (manual fixes survive) and
// builds only the missing ones. To apply a CONTENT change to a component that
// exists, name it in REBUILD (or ['*']), then re-run 04 with REBUILD too.

// ==== CONTENT: everything product specific. Another product edits only this block.
const CONTENT = {
  // mark: a name from ICONS or UTIL below, or one letter. others: [name, letter] in the workspace menu.
  workspace: { name: 'Acme', mark: 'Mark', others: [['Field Lab', 'F']] },
  // [label, icon, current]: exactly one current item. Labels one or two words.
  nav: [['Home', 'Home'], ['Inbox', 'Inbox'], ['Projects', 'Projects', true], ['Docs', 'Docs'], ['Reports', 'Reports']],
  // Group rows are letter tiles: [label, letter, tile color (product data)].
  groups: [{ label: 'Teams', items: [['Design', 'D', '#1a1a1a'], ['Engineering', 'E', '#4d4d4d'], ['Marketing', 'M', '#8a8a8a']] }],
  footer: [['Settings', 'Settings'], ['Invite people', 'Users']],
  user: { name: 'Sam Rivera', email: 'sam@acme.example', initials: 'SR' },
  primary: 'New issue',
  tabs: 5, // the phone tab bar shows the first 3 to 5 nav items; the drawer opens from the header menu button only
  // List columns, human-readable text first. fill: shares the free width up to max (04 caps the
  // table at what its columns need, so free width never sits between two columns). w: fixed width.
  // avatar: initials, with a short heading that fits the column. right, num: right aligned figures.
  columns: [
    { key: 'title', label: 'Issue', fill: true, max: 520 },
    { key: 'id', label: 'ID', w: 72, muted: true },
    { key: 'status', label: 'Status', fill: true, max: 200 },
    { key: 'owner', label: 'Owner', avatar: true, w: 48 },
    { key: 'due', label: 'Due', w: 56, right: true, num: true },
  ],
  panel: {
    title: 'Details',
    fields: [['Status', 'In progress'], ['Lead', 'Sam Rivera'], ['Team', 'Design'], ['Due date', 'Dec 18'], ['Priority', 'High']],
    activity: ['Activity', 'Sam Rivera moved this to In progress', 'Design review scheduled for Thursday', 'Sam Rivera created the issue'],
  },
  settings: { back: 'Back to app', groups: [{ label: 'Account', items: [['Profile', 'User', true], ['Notifications', 'Bell']] }, { label: 'Workspace', items: [['General', 'Building'], ['Members', 'Users'], ['Billing', 'Card']] }] },
  menu: [['Workspace settings', 'Settings'], ['Invite and manage members', 'Users']],
};
const REBUILD = []; // component names to rebuild in place of the old ones, or ['*']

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
const hexPaint = (h) => { const n = parseInt(h.slice(1), 16); return { type: 'SOLID', color: { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 } }; };
const role = (n, r) => { n.setSharedPluginData(NS, 'role', r); return n; };
const bind = (n, prop, k) => n.setBoundVariable(prop, V[k]);
// Hairline on sides 't r b l', inside, bound to shell/line-w: set every side, then bind.
function hair(n, sides, color = 'line') {
  n.strokes = [paint(color)]; n.strokeAlign = 'INSIDE';
  if ('strokesIncludedInLayout' in n) n.strokesIncludedInLayout = false;
  const S = [['Top', 't'], ['Right', 'r'], ['Bottom', 'b'], ['Left', 'l']];
  for (const [s, c] of S) n['stroke' + s + 'Weight'] = sides.includes(c) ? 0.5 : 0;
  for (const [s, c] of S) if (sides.includes(c)) bind(n, 'stroke' + s + 'Weight', 'line-w');
}
function ring(n, k = 'focus-ring') { n.strokes = [paint(k)]; n.strokeAlign = 'INSIDE'; n.strokeWeight = 1.5; n.strokesIncludedInLayout = false; }
function radius(n, k) { for (const c of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) bind(n, c, k); }
function al(dir, props = {}) { const f = figma.createAutoLayout(dir); f.fills = []; f.clipsContent = false; f.set(props); return f; }
function comp(name, dir, props = {}) { const c = figma.createComponent(); c.name = name; c.fills = []; c.clipsContent = false; if (dir) c.layoutMode = dir; c.set(props); return c; }
function fixed(n, w, h) { n.resize(w, h); if (n.layoutMode && n.layoutMode !== 'NONE') { n.primaryAxisSizingMode = 'FIXED'; n.counterAxisSizingMode = 'FIXED'; } return n; }
function add(parent, child, h, v) { parent.appendChild(child); if (h) child.layoutSizingHorizontal = h; if (v) child.layoutSizingVertical = v; return child; }
async function txt(chars, style, color, name) {
  const t = figma.createText();
  await t.setTextStyleIdAsync(TS[style].id);
  t.characters = chars; t.fills = [paint(color)]; t.name = name || chars;
  return t;
}
// Every label in a fixed column truncates with an ellipsis instead of running past it.
function trunc(t, max) { t.layoutSizingHorizontal = 'FILL'; t.textTruncation = 'ENDING'; t.maxLines = 1; if (max) t.maxWidth = max; return t; }
const variant = (set, props) => set.children.find((v) => Object.entries(props).every(([k, x]) => v.variantProperties[k] === String(x)));
const propKey = (n, name) => Object.keys(n.componentPropertyDefinitions).find((k) => k.split('#')[0] === name);
function setLetter(inst, letter) { const k = Object.keys(inst.componentProperties).find((x) => x.startsWith('Letter')); if (k) inst.setProperties({ [k]: letter }); }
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

// ---- base pieces from 02-base.js
const base = (key) => { const n = OLD.get(key); if (!n) throw new Error(`Missing "${key}": run 02-base.js first (add the icon to its ICONS table)`); return n; };
const icon = (name, filled) => { const n = base('Icon/' + name); return n.type === 'COMPONENT_SET' ? variant(n, { Style: filled ? 'Filled' : 'Outline' }) : n; };
const ICON = new Proxy({}, { get: (_, k) => OLD.has('Icon/' + k) });
for (const k of [...CONTENT.nav, ...CONTENT.footer, ...CONTENT.menu, ...CONTENT.settings.groups.flatMap((g) => g.items)].map((x) => x[1])) icon(k);
const tile = base('Icon/Tile'), iconBtn = base('Icon button'), button = base('Button'), rowSet = base('Nav row'), tabSet = base('Tab item');
function iconButton(name, ic, size = 'Default', r) {
  const b = variant(iconBtn, { Size: size }).createInstance();
  b.setProperties({ [propKey(iconBtn, 'Icon')]: icon(ic).id }); b.name = name;
  if (r) role(b, r);
  return b;
}
function navRow(state, collapsed, label, ic) {
  const r = variant(rowSet, { State: state, Collapsed: collapsed }).createInstance();
  r.setProperties({ [propKey(rowSet, 'Label')]: label, [propKey(rowSet, 'Icon')]: ic.id });
  r.name = 'Nav row: ' + label;
  return r;
}

// Workspace mark: the same mark in the switcher (24) and in the workspace menu (20).
const wsMark = await part('Workspace mark', async () => {
  const vs = [];
  for (const [size, box, r, ic] of [['Default', 24, 'radius-mark', 14], ['Small', 20, 'radius-sm', 12]]) {
    const c = fixed(comp('Size=' + size, 'HORIZONTAL', { primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER' }), box, box);
    c.fills = [paint('chrome-mark')]; radius(c, r); role(c, 'glyph-box');
    const m = CONTENT.workspace.mark;
    if (ICON[m]) { const i = tint(icon(m).createInstance(), 'chrome-mark-ink'); c.appendChild(i); i.resize(ic, ic); i.name = 'Icon'; }
    else c.appendChild(await txt(m, 'glyph-avatar', 'chrome-mark-ink', 'Letter'));
    vs.push(c);
  }
  return figma.combineAsVariants(vs, page);
});

// ---- sidebar: View App | Settings, Collapsed false | true. Icon axis x = 24 everywhere.
async function sidebar(view, collapsed) {
  const s = comp(`View=${view}, Collapsed=${collapsed}`, 'VERTICAL');
  fixed(s, collapsed ? 48 : 244, 900); bind(s, 'width', collapsed ? 'rail-w' : 'nav-w');
  s.fills = [paint('chrome')]; hair(s, 'r', 'side-line'); role(s, 'nav');
  const head = add(s, al('VERTICAL', { name: 'Head', paddingLeft: 8, paddingRight: 8, paddingTop: 8, paddingBottom: 8 }), 'FILL');
  if (view === 'Settings') {
    // Back to app sits exactly where the workspace switcher was (slot "switcher").
    const b = add(head, navRow('Rest', false, CONTENT.settings.back, icon('Arrow left')), 'FILL');
    b.name = 'Back to app'; b.resize(b.width, 32); bind(b, 'height', 'mark-row-h');
    role(b, 'anchor toggle-nav'); b.setSharedPluginData(NS, 'slot', 'switcher');
  } else {
    // gap 4: the name starts on the nav label axis (8 + 4 + 24 + 4 = 40 = 8 + 8 + 16 + 8).
    const ws = al('HORIZONTAL', { name: 'Workspace', counterAxisAlignItems: 'CENTER', itemSpacing: 4, paddingLeft: 4, paddingRight: 6 });
    head.appendChild(ws); fixed(ws, 32, 32); bind(ws, 'height', 'mark-row-h'); radius(ws, 'radius');
    if (!collapsed) ws.layoutSizingHorizontal = 'FILL';
    role(ws, 'anchor'); ws.setSharedPluginData(NS, 'slot', 'switcher');
    const m = variant(wsMark, { Size: 'Default' }).createInstance(); m.name = 'Mark'; ws.appendChild(m);
    const n = await txt(CONTENT.workspace.name, 'title', 'chrome-ink', 'Name'); ws.appendChild(n); trunc(n);
    const ch = tint(icon('Chevrons').createInstance(), 'chrome-ink-muted'); ch.resize(14, 14); ch.name = 'Chevron'; ws.appendChild(ch);
    if (collapsed) { n.visible = false; ch.visible = false; }
  }
  const sw = add(s, al('VERTICAL', { name: 'Search wrap', paddingLeft: 8, paddingRight: 8, paddingBottom: collapsed ? 4 : 6 }), 'FILL');
  const search = al('HORIZONTAL', { name: 'Search', counterAxisAlignItems: 'CENTER', itemSpacing: 8, paddingLeft: 8, paddingRight: 6 });
  sw.appendChild(search); fixed(search, 32, collapsed ? 32 : 30); bind(search, 'height', collapsed ? 'mark-row-h' : 'row-h');
  if (!collapsed) search.layoutSizingHorizontal = 'FILL';
  radius(search, 'radius'); search.fills = [paint('chrome-field')]; search.effectStyleId = ES['shadow-card'].id;
  role(search, 'anchor'); search.setSharedPluginData(NS, 'slot', 'search');
  const si = tint(icon('Search').createInstance(), 'chrome-ink-soft'); si.name = 'Glyph'; search.appendChild(si);
  const sl = await txt('Search', 'text', 'chrome-ink-soft', 'Label'); search.appendChild(sl); trunc(sl);
  const kbd = al('HORIZONTAL', { name: 'Kbd', primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER', paddingLeft: 4, paddingRight: 4 });
  search.appendChild(kbd); kbd.resize(18, 18); kbd.counterAxisSizingMode = 'FIXED'; kbd.primaryAxisSizingMode = 'AUTO'; kbd.minWidth = 18;
  kbd.fills = [paint('chrome-kbd')]; radius(kbd, 'radius-sm'); hair(kbd, 'trbl'); role(kbd, 'glyph-box');
  kbd.appendChild(await txt('⌘K', 'glyph-kbd', 'chrome-kbd-ink', 'Keys'));
  if (collapsed) { sl.visible = false; kbd.visible = false; }
  const list = add(s, al('VERTICAL', { name: 'Nav list', itemSpacing: 1, paddingTop: 4, paddingBottom: 8, paddingLeft: collapsed ? 9 : 8, paddingRight: collapsed ? 9 : 8, clipsContent: true, overflowDirection: 'VERTICAL' }), 'FILL', 'FILL');
  const row = (state, label, ic, parent = list) => add(parent, navRow(state, collapsed, label, ic), collapsed ? null : 'FILL');
  async function groupLabel(parent, label, first) {
    // A group that opens the list (settings) is one nav row tall, so it shares the top edge and height of the first app row.
    const gl = al('HORIZONTAL', { name: 'Group label', counterAxisAlignItems: 'CENTER', itemSpacing: 4, paddingLeft: 8, paddingRight: 10 });
    parent.appendChild(gl); fixed(gl, collapsed ? 30 : 228, first ? 30 : 26); radius(gl, 'radius');
    if (!collapsed) gl.layoutSizingHorizontal = 'FILL';
    if (collapsed) {
      gl.set({ paddingRight: 8, primaryAxisAlignItems: 'CENTER' });
      const d = figma.createRectangle(); d.name = 'Divider'; gl.appendChild(d); d.resize(14, 0.5); d.fills = [paint('chrome-line')]; bind(d, 'height', 'line-w'); role(d, 'divider');
    } else {
      const t = await txt(label, 'group', 'chrome-ink-muted', 'Label'); gl.appendChild(t); t.textTruncation = 'ENDING'; t.maxLines = 1; t.layoutSizingHorizontal = 'HUG'; t.maxWidth = 180;
      if (!first) { const c = tint(icon('Chevron down').createInstance(), 'chrome-ink-muted'); c.resize(12, 12); c.name = 'Chevron'; gl.appendChild(c); }
    }
  }
  if (view === 'Settings') {
    for (const [gi, g] of CONTENT.settings.groups.entries()) {
      const grp = add(list, al('VERTICAL', { name: 'Group: ' + g.label, itemSpacing: 1, paddingTop: gi ? 13 : 0 }), 'FILL');
      await groupLabel(grp, g.label, gi === 0);
      for (const [label, ic, cur] of g.items) row(cur ? 'Current' : 'Rest', label, icon(ic, cur), grp);
    }
    return s;
  }
  for (const [label, ic, cur] of CONTENT.nav) row(cur ? 'Current' : 'Rest', label, icon(ic, cur));
  for (const g of CONTENT.groups) {
    const grp = add(list, al('VERTICAL', { name: 'Group: ' + g.label, itemSpacing: 1, paddingTop: 13 }), collapsed ? null : 'FILL');
    await groupLabel(grp, g.label);
    for (const [label, letter, color] of g.items) {
      const r = row('Rest', label, tile, grp);
      const t = r.findOne((n) => n.name === 'Tile'); t.fills = [hexPaint(color)]; t.setSharedPluginData(NS, 'data', 'team color');
      setLetter(r.findOne((n) => n.name === 'Icon'), letter);
    }
  }
  const foot = add(s, al('VERTICAL', { name: 'Foot' }), 'FILL'); hair(foot, 't', 'chrome-line');
  const fn = add(foot, al('VERTICAL', { name: 'Foot nav', itemSpacing: 1, paddingTop: 8, paddingBottom: 7.5, paddingLeft: collapsed ? 9 : 8, paddingRight: collapsed ? 9 : 8 }), 'FILL');
  for (const [label, ic] of CONTENT.footer) row('Rest', label, icon(ic), fn);
  const acc = add(foot, al('VERTICAL', { name: 'Account', paddingTop: 8, paddingBottom: 8, paddingLeft: 8, paddingRight: 8 }), 'FILL'); hair(acc, 't', 'chrome-line');
  const user = al('HORIZONTAL', { name: 'User', counterAxisAlignItems: 'CENTER', itemSpacing: 4, paddingLeft: 4, paddingRight: 4 });
  acc.appendChild(user); fixed(user, 32, 32); bind(user, 'height', 'mark-row-h'); radius(user, 'radius');
  if (!collapsed) user.layoutSizingHorizontal = 'FILL';
  role(user, 'anchor');
  const av = fixed(al('HORIZONTAL', { name: 'Avatar', primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER' }), 24, 24);
  user.appendChild(av); av.cornerRadius = 12; av.fills = [paint('chrome-avatar')]; role(av, 'glyph-box');
  av.appendChild(await txt(CONTENT.user.initials, 'glyph-avatar', 'chrome-ink', 'Initials'));
  const lines = al('VERTICAL', { name: 'Lines', itemSpacing: 1 }); user.appendChild(lines); lines.layoutSizingHorizontal = 'FILL';
  const un = await txt(CONTENT.user.name, 'text-medium', 'chrome-ink', 'Name'); lines.appendChild(un); trunc(un);
  const ue = await txt(CONTENT.user.email, 'caption', 'chrome-ink-muted', 'Email'); lines.appendChild(ue); trunc(ue);
  if (collapsed) lines.visible = false;
  return s;
}
const sbSet = await part('Sidebar', async () => {
  const set = figma.combineAsVariants([await sidebar('App', false), await sidebar('App', true), await sidebar('Settings', false)], page);
  set.set({ layoutMode: 'HORIZONTAL', itemSpacing: 40, paddingLeft: 40, paddingRight: 40, paddingTop: 40, paddingBottom: 40, primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO' });
  set.description = 'App sidebar. Collapsed=true is the 48px rail; View=Settings swaps the navigation in place (Back to app on the switcher slot, search at the same y). Every icon-led element sits on x = 24 (L1). Labels truncate.';
  return set;
});

// ---- header: Desktop | Phone | Phone back
const header = await part('Header', async () => {
  const vs = [];
  for (const device of ['Desktop', 'Phone', 'Phone back']) {
    const phone = device !== 'Desktop';
    const h = comp('Device=' + device, 'HORIZONTAL', { counterAxisAlignItems: 'CENTER', itemSpacing: phone ? 2 : 6, paddingLeft: phone ? 2 : 12, paddingRight: phone ? 2 : 12 });
    fixed(h, phone ? 390 : 960, 48); bind(h, 'height', 'header-h');
    h.fills = [paint('surface')]; hair(h, 'b'); role(h, 'header');
    if (device === 'Phone back') h.appendChild(iconButton('Back', 'Arrow left', 'Touch', 'toggle-panel'));
    else h.appendChild(iconButton(phone ? 'Open navigation' : 'Toggle sidebar', phone ? 'Menu' : 'Sidebar', phone ? 'Touch' : 'Default', 'toggle-nav'));
    if (phone) { const t = await txt('Title', 'title', 'ink', 'Title'); h.appendChild(t); trunc(t); }
    else {
      // The breadcrumb ends at the parent; the page title carries the current item (content.md).
      const cr = al('HORIZONTAL', { name: 'Breadcrumbs', itemSpacing: 6, counterAxisAlignItems: 'CENTER', paddingLeft: 2 });
      h.appendChild(cr); cr.layoutSizingHorizontal = 'FILL';
      cr.appendChild(await txt('Parent', 'text', 'ink-muted', 'Crumb 1'));
      cr.appendChild(await txt('/', 'text', 'ink-faint', 'Separator'));
      cr.appendChild(await txt('Section', 'text', 'ink', 'Crumb 2'));
    }
    const act = al('HORIZONTAL', { name: 'Actions', itemSpacing: phone ? 0 : 8, counterAxisAlignItems: 'CENTER' }); h.appendChild(act);
    if (device === 'Phone back') act.appendChild(iconButton('More actions', 'More', 'Touch'));
    else act.appendChild(iconButton('Show details', 'Info', phone ? 'Touch' : 'Default', 'toggle-panel'));
    if (!phone) { const b = variant(button, { Kind: 'Primary' }).createInstance(); b.setProperties({ [propKey(button, 'Label')]: CONTENT.primary }); b.name = CONTENT.primary; act.appendChild(b); }
    vs.push(h);
  }
  const set = figma.combineAsVariants(vs, page);
  set.set({ layoutMode: 'VERTICAL', itemSpacing: 24, paddingLeft: 24, paddingRight: 24, paddingTop: 24, paddingBottom: 24, primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO' });
  set.description = 'Pane header, 48px. Desktop: nav toggle, breadcrumb up to the parent, one cluster (panel toggle named for its content, the primary action). Phone: 44px targets, menu, title, one action. Phone back: back, title, one action.';
  return set;
});

// ---- detail (panel body, and the full screen view on phones), panel (Floating | Docked)
const detail = await part('Detail', async () => {
  const d = comp('Detail', 'VERTICAL'); d.resize(420, 100); d.primaryAxisSizingMode = 'AUTO';
  const props = add(d, al('VERTICAL', { name: 'Properties', itemSpacing: 10, paddingLeft: 16, paddingRight: 16, paddingTop: 16, paddingBottom: 16 }), 'FILL'); hair(props, 'b');
  for (const [k, v] of CONTENT.panel.fields) {
    const r = add(props, al('HORIZONTAL', { name: 'Property: ' + k, itemSpacing: 12 }), 'FILL');
    const kt = await txt(k, 'text', 'ink-muted', 'Key'); r.appendChild(kt); kt.resize(96, kt.height); kt.textAutoResize = 'HEIGHT';
    const vt = await txt(v, 'text', 'ink', 'Value'); r.appendChild(vt); trunc(vt);
  }
  const act = add(d, al('VERTICAL', { name: 'Activity', itemSpacing: 10, paddingLeft: 16, paddingRight: 16, paddingTop: 16, paddingBottom: 20 }), 'FILL');
  const [heading, ...entries] = CONTENT.panel.activity;
  act.appendChild(await txt(heading, 'text-medium', 'ink', 'Heading'));
  for (const e of entries) { const t = await txt(e, 'text', 'ink-soft', 'Entry'); add(act, t, 'FILL'); t.textAutoResize = 'HEIGHT'; }
  return d;
});
const panel = await part('Panel', async () => {
  const vs = [];
  for (const kind of ['Floating', 'Docked']) {
    const docked = kind === 'Docked';
    const p = comp('Kind=' + kind, 'VERTICAL', { clipsContent: true });
    fixed(p, docked ? 360 : 420, 890); bind(p, 'width', docked ? 'inspector-w' : 'panel-w');
    p.fills = [paint('surface')]; role(p, 'panel');
    if (docked) hair(p, 'l'); else { radius(p, 'panel-radius'); p.effectStyleId = ES['shadow-float'].id; }
    // Floating: 43 tall (48 minus the 5px inset) and 5 at the bottom, so the title sits on the main header's centre line and baseline.
    const ph = add(p, al('HORIZONTAL', { name: 'Panel header', counterAxisAlignItems: 'CENTER', itemSpacing: 4, paddingLeft: 16, paddingRight: 10, paddingBottom: docked ? 0 : 5 }), 'FILL');
    ph.resize(ph.width, docked ? 48 : 43); ph.counterAxisSizingMode = 'FIXED'; ph.layoutSizingHorizontal = 'FILL'; hair(ph, 'b'); role(ph, 'header');
    const t = await txt(CONTENT.panel.title, 'nav-current', 'ink', 'Title'); ph.appendChild(t); trunc(t);
    ph.appendChild(iconButton('Close details', 'Close', 'Default', 'toggle-panel'));
    const body = add(p, al('VERTICAL', { name: 'Panel body', clipsContent: true, overflowDirection: 'VERTICAL' }), 'FILL', 'FILL');
    add(body, detail.createInstance(), 'FILL');
    vs.push(p);
  }
  const set = figma.combineAsVariants(vs, page);
  set.set({ layoutMode: 'HORIZONTAL', itemSpacing: 40, paddingLeft: 40, paddingRight: 40, paddingTop: 40, paddingBottom: 40, primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO' });
  set.description = 'Floating: inset card that pushes (1100px and up) or overlays. Docked: the inspector pane of the workspace-with-inspector archetype, 48px header on the main header line.';
  return set;
});

// ---- list header and list row (State x Last x Layout) from CONTENT.columns
async function cells(row, head) {
  for (const col of CONTENT.columns) {
    let n;
    if (col.avatar && !head) {
      n = fixed(al('HORIZONTAL', { primaryAxisAlignItems: col.right ? 'MAX' : 'MIN', counterAxisAlignItems: 'CENTER' }), col.w, 24);
      const a = fixed(al('HORIZONTAL', { name: 'Avatar', primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER' }), 24, 24);
      a.cornerRadius = 12; a.fills = [paint('chrome-avatar')]; role(a, 'glyph-box'); n.appendChild(a);
      a.appendChild(await txt('SR', 'glyph-avatar', 'chrome-ink', col.key));
    } else {
      n = await txt(col.label, head ? 'group' : col.num ? 'num' : 'text', head ? 'ink-muted' : col.muted ? 'ink-muted' : col.key === CONTENT.columns[0].key ? 'ink' : 'ink-soft', col.key);
      if (col.right) n.textAlignHorizontal = 'RIGHT';
    }
    n.name = col.key; row.appendChild(n);
    if (col.fill) { n.layoutSizingHorizontal = 'FILL'; if (col.max) n.maxWidth = col.max; }
    else { n.layoutSizingHorizontal = 'FIXED'; n.resize(col.w, n.height); if (n.type === 'TEXT') n.textAutoResize = 'HEIGHT'; }
    if (n.type === 'TEXT') { n.textTruncation = 'ENDING'; n.maxLines = 1; }
  }
}
function line(row, top) {
  const r = figma.createRectangle(); r.name = top ? 'Line top' : 'Line bottom'; row.appendChild(r);
  r.layoutPositioning = 'ABSOLUTE'; r.resize(row.width, 0.5); r.x = 0; r.y = top ? 0 : row.height - 0.5;
  r.constraints = { horizontal: 'STRETCH', vertical: top ? 'MIN' : 'MAX' }; r.fills = [paint('line')]; bind(r, 'height', 'line-w'); role(r, 'divider');
  return r;
}
const listHeader = await part('List header', async () => {
  const h = comp('List header', 'HORIZONTAL', { counterAxisAlignItems: 'CENTER', itemSpacing: 16, paddingLeft: 8, paddingRight: 8 });
  fixed(h, 960, 32); await cells(h, true);
  h.description = 'Column labels on the row geometry. A narrow avatar column keeps a short heading that fits its width.';
  return h;
});
const listRow = await part('List row', async () => {
  const vs = [];
  const FILL = { Hover: 'surface-hover', Selected: 'surface-2' };
  for (const layout of ['Table', 'Stacked']) for (const last of [false, true]) for (const state of ['Rest', 'Hover', 'Selected']) {
    const stacked = layout === 'Stacked';
    const r = comp(`State=${state}, Last=${last}, Layout=${layout}`, stacked ? 'VERTICAL' : 'HORIZONTAL', stacked ? { itemSpacing: 2, paddingTop: 10, paddingBottom: 10, paddingLeft: 8, paddingRight: 8 } : { counterAxisAlignItems: 'CENTER', itemSpacing: 16, paddingLeft: 8, paddingRight: 8 });
    r.resize(stacked ? 358 : 960, stacked ? 56 : 36); r.counterAxisSizingMode = 'FIXED'; r.primaryAxisSizingMode = stacked ? 'AUTO' : 'FIXED';
    radius(r, 'radius'); role(r, 'row');
    if (FILL[state]) r.fills = [paint(FILL[state])];
    if (stacked) {
      const t = await txt(CONTENT.columns[0].label, 'text-medium', 'ink', CONTENT.columns[0].key); r.appendChild(t); trunc(t);
      const m = await txt('Meta', 'text', 'ink-muted', 'Meta'); r.appendChild(m); trunc(m);
    } else await cells(r);
    // A filled row hides its own lines; the row below it turns its "Top line" off (03 does this).
    if (state === 'Rest') { line(r, true); if (last) line(r, false); }
    vs.push(r);
  }
  const set = figma.combineAsVariants(vs, page);
  set.set({ layoutMode: 'VERTICAL', itemSpacing: 16, paddingLeft: 24, paddingRight: 24, paddingTop: 24, paddingBottom: 24, primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO' });
  for (const col of CONTENT.columns) {
    const k = set.addComponentProperty(col.label, 'TEXT', col.avatar ? 'SR' : col.label);
    for (const v of vs) { const n = v.findOne((x) => x.name === col.key && x.type === 'TEXT'); if (n) n.componentPropertyReferences = { characters: k }; }
  }
  const mk = set.addComponentProperty('Meta', 'TEXT', 'Meta');
  const tk = set.addComponentProperty('Top line', 'BOOLEAN', true);
  for (const v of vs) { const m = v.findOne((x) => x.name === 'Meta'); if (m) m.componentPropertyReferences = { characters: mk }; const l = v.findOne((x) => x.name === 'Line top'); if (l) l.componentPropertyReferences = { visible: tk }; }
  set.description = 'List row. A Hover or Selected fill replaces both hairlines: it drops its own and the next row sets Top line off. Last draws the bottom line. Stacked is the phone layout (title, then meta). Figures use shell/num; set Numbers: Tabular on that style by hand (the Plugin API cannot).';
  set.setSharedPluginData(NS, 'columns', JSON.stringify(CONTENT.columns.map((c) => [c.key, c.label, !!c.avatar])));
  return set;
});

// ---- tab bar: the first 3 to 5 nav items, 56px items, bottom safe area. No Menu tab: the drawer opens from the header button.
const tabbar = await part('Tab bar', () => {
  const tb = comp('Tab bar', 'HORIZONTAL', { paddingLeft: 4, paddingRight: 4 });
  tb.resize(390, 90); tb.primaryAxisSizingMode = 'FIXED'; tb.counterAxisSizingMode = 'AUTO';
  tb.paddingBottom = 34; bind(tb, 'paddingBottom', 'safe-bottom');
  tb.fills = [paint('surface')]; hair(tb, 't'); role(tb, 'nav');
  for (const [label, ic, cur] of CONTENT.nav.slice(0, Math.min(5, Math.max(3, CONTENT.tabs)))) {
    const it = variant(tabSet, { State: cur ? 'Current' : 'Rest' }).createInstance();
    it.setProperties({ [propKey(tabSet, 'Label')]: label, [propKey(tabSet, 'Icon')]: icon(ic, cur).id });
    it.name = 'Tab: ' + label; add(tb, it, 'FILL');
  }
  tb.description = 'Tab bar: the first nav items, labels under icons, 56px targets, bottom padding bound to shell/safe-bottom (home indicator).';
  return tb;
});

// ---- layers: command menu, workspace menu; drawer
async function menuItem(parent, label, lead, opts = {}) {
  const it = add(parent, al('HORIZONTAL', { name: 'Item: ' + label, counterAxisAlignItems: 'CENTER', itemSpacing: 8, paddingLeft: 8, paddingRight: 8 }), 'FILL');
  it.resize(it.width, opts.h || 32); it.counterAxisSizingMode = 'FIXED'; it.layoutSizingHorizontal = 'FILL'; radius(it, 'radius');
  if (opts.on) it.fills = [paint('surface-2')];
  if (lead) it.appendChild(lead);
  const t = await txt(label, 'text', 'ink', 'Label'); it.appendChild(t); trunc(t);
  if (opts.check) { const c = tint(icon('Check').createInstance(), 'ink'); c.name = 'Check'; it.appendChild(c); }
  return it;
}
const command = await part('Command menu', async () => {
  const c = comp('Command menu', 'VERTICAL', { clipsContent: true }); c.resize(600, 300); c.primaryAxisSizingMode = 'AUTO';
  c.fills = [paint('surface')]; radius(c, 'radius-dialog'); c.effectStyleId = ES['shadow-menu'].id; role(c, 'layer');
  const inp = add(c, al('HORIZONTAL', { name: 'Input', counterAxisAlignItems: 'CENTER', itemSpacing: 10, paddingLeft: 16, paddingRight: 16 }), 'FILL');
  inp.resize(600, 48); inp.counterAxisSizingMode = 'FIXED'; inp.layoutSizingHorizontal = 'FILL'; hair(inp, 'b');
  inp.appendChild(tint(icon('Search').createInstance(), 'ink-muted')); inp.appendChild(await txt('Search or jump to', 'text', 'ink-muted', 'Placeholder'));
  const res = add(c, al('VERTICAL', { name: 'Results', paddingLeft: 6, paddingRight: 6, paddingTop: 6, paddingBottom: 6 }), 'FILL');
  for (const [group, items] of [['Navigation', CONTENT.nav.slice(0, 3).map((n) => [n[0], n[1]])], ['Actions', [[CONTENT.primary, 'Plus']]]]) {
    const g = add(res, al('HORIZONTAL', { name: 'Group: ' + group, paddingLeft: 10, paddingTop: 8, paddingBottom: 4 }), 'FILL');
    g.appendChild(await txt(group, 'group', 'ink-muted', 'Label'));
    for (const [i, [label, ic]] of items.entries()) await menuItem(res, label, tint(icon(ic).createInstance(), 'ink-soft'), { on: group === 'Navigation' && i === 0 });
  }
  return c;
});
const wsMenu = await part('Workspace menu', async () => {
  const m = comp('Workspace menu', 'VERTICAL', { paddingLeft: 4, paddingRight: 4, paddingTop: 4, paddingBottom: 4, itemSpacing: 1 });
  m.resize(240, 100); m.primaryAxisSizingMode = 'AUTO';
  m.fills = [paint('surface')]; radius(m, 'radius-menu'); m.effectStyleId = ES['shadow-menu'].id; role(m, 'layer');
  const lab = add(m, al('HORIZONTAL', { name: 'Label', paddingLeft: 8, paddingTop: 6, paddingBottom: 4 }), 'FILL');
  lab.appendChild(await txt('Workspaces', 'group', 'ink-muted', 'Label'));
  // The current workspace shows the switcher's mark (the same component, Small).
  await menuItem(m, CONTENT.workspace.name, variant(wsMark, { Size: 'Small' }).createInstance(), { check: true });
  for (const [name, letter] of CONTENT.workspace.others) {
    const mk = fixed(al('HORIZONTAL', { name: 'Mark', primaryAxisAlignItems: 'CENTER', counterAxisAlignItems: 'CENTER' }), 20, 20);
    mk.fills = [paint('chrome-mark')]; radius(mk, 'radius-sm'); role(mk, 'glyph-box');
    mk.appendChild(await txt(letter, 'glyph-avatar', 'chrome-mark-ink', 'Letter'));
    await menuItem(m, name, mk);
  }
  const sep = add(m, al('VERTICAL', { name: 'Separator', paddingTop: 4, paddingBottom: 4 }), 'FILL');
  const d = figma.createRectangle(); d.name = 'Divider'; sep.appendChild(d); d.resize(232, 0.5); d.layoutSizingHorizontal = 'FILL'; d.fills = [paint('line')]; bind(d, 'height', 'line-w'); role(d, 'divider');
  for (const [label, ic] of CONTENT.menu) await menuItem(m, label, tint(icon(ic).createInstance(), 'ink-soft'));
  return m;
});
const drawer = await part('Drawer', () => {
  const d = comp('Drawer', 'VERTICAL'); fixed(d, 244, 900);
  d.effectStyleId = ES['shadow-float'].id; role(d, 'panel'); d.setSharedPluginData(NS, 'kind', 'drawer');
  add(d, variant(sbSet, { View: 'App', Collapsed: 'false' }).createInstance(), 'FILL', 'FILL');
  d.description = 'The expanded sidebar as an overlay layer. 244 from 560 to 719, min(320, width - 56) on phones: long labels truncate.';
  return d;
});

// ---- place new nodes below what exists
let y = Math.max(0, ...page.children.filter((n) => !made.includes(n)).map((n) => n.y + n.height + 64));
for (const n of made) { n.x = 0; n.y = y; y += n.height + 64; }
return { page: page.id, made: made.map((n) => n.getSharedPluginData(NS, 'built')), kept };

