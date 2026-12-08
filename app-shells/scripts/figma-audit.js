// app-shells Figma audit. Paste into use_figma (Figma MCP) and run.
// Measures the shell laws that a static Figma file can show, on every root
// frame of one page, and returns PASS / FAIL / SKIP lines in the same format
// as scripts/audit.mjs. Read only: it changes nothing in the file.
//
// Contract: frames and layers carry shared plugin data ("app_shells", "role"),
// see references/figma.md. Without any role data the audit falls back to
// layer names (Sidebar, Header, Content, Panel, Nav row, Icon, ...).
// Root state comes from ("app_shells", "state") JSON or from the frame name
// (Collapsed, Rail, Panel open, Overlay, Drawer open, Dark).

const PAGE = '';  // page name to audit; '' = the first page
const ONLY = [];  // checks to run while iterating, e.g. ['L2', 'L8']; [] runs all (always run all at the end)
const EXPECT = { lineWidth: 0.5, pushThreshold: 1100, minContent: 480, contrast: 4.5, widths: [1440, 1024, 768, 390], tol: 0.5, touch: 44, safeTop: 47, safeBottom: 34 };

const NS = 'app_shells';
const LAWS = { D1: 'glyph-centering', D2: 'one-current', D3: 'page-frame', L1: 'fixed-anchors', L2: 'one-line', L3: 'nothing-clipped', L4: 'one-scroll-owner', L5: 'quiet-motion', L6: 'content-width', L7: 'chrome-contrast', L8: 'reachable', T1: 'tokens-bound' };
const TOL = EXPECT.tol;
const out = [];
const R = (law, tag, status, msg) => out.push({ law, tag, status, msg });
const run = (law) => !ONLY.length || ONLY.includes(law);

let page = figma.currentPage;
if (PAGE) {
  page = figma.root.children.find((p) => p.name === PAGE);
  if (!page) return `SKIP setup: no page named "${PAGE}"`;
  await figma.setCurrentPageAsync(page);
}

// ---- roles
const NAME_ROLES = [
  [/^(Sidebar|Rail|Tab bar)\b/i, 'nav'], [/^(Header|Panel header)\b/i, 'header'], [/^Content$/i, 'content'],
  [/^(Panel|Inspector|Drawer)$/i, 'panel'], [/^Divider\b/i, 'divider'], [/^(Nav row|Tab)\b/i, 'nav-item'],
  [/^Icon$/i, 'icon'], [/^(Workspace|Search|User)$/i, 'anchor'], [/^(Tooltip|Menu|Command menu|Dialog|Popover)\b/i, 'layer'],
  [/^(Toggle sidebar|Open navigation)$/i, 'toggle-nav'], [/^(Show details|Close details)$/i, 'toggle-panel'],
];
const tops = [];
for (const c of page.children) {
  if (c.type === 'SECTION') tops.push(...c.children); else tops.push(c);
}
const contract = tops.some((n) => n.getSharedPluginData(NS, 'role'));
const roleCache = new Map();
function rolesOf(n) {
  if (roleCache.has(n.id)) return roleCache.get(n.id);
  let r = n.getSharedPluginData(NS, 'role');
  if (!r && !contract) for (const [re, role] of NAME_ROLES) if (re.test(n.name)) { r = role; break; }
  const list = r ? r.split(/\s+/) : [];
  roleCache.set(n.id, list);
  return list;
}
const has = (n, r) => rolesOf(n).includes(r);
const roots = tops.filter((n) => ['FRAME', 'COMPONENT', 'INSTANCE'].includes(n.type) && (has(n, 'root') || (!contract && n.findOne((x) => x.name === 'Content'))));
if (!roots.length) return 'SKIP setup: no root frames (role "root") on this page\napp-shells figma audit: 0 pass, 0 fail, 1 skipped';

function stateOf(r) {
  let s = {};
  try { s = JSON.parse(r.getSharedPluginData(NS, 'state') || '{}'); } catch (e) { s = {}; }
  const nm = r.name.toLowerCase();
  if (s.collapsed === undefined) s.collapsed = /collapsed|rail/.test(nm);
  if (!s.panel) s.panel = /overlay/.test(nm) ? 'overlay' : /panel (open|push)/.test(nm) ? 'push' : 'closed';
  if (s.drawer === undefined) s.drawer = /drawer open/.test(nm);
  if (!s.theme) s.theme = /dark/.test(nm) ? 'dark' : 'light';
  s.archetype = s.archetype || 'default';
  s.width = Math.round(r.width);
  return s;
}
const ST = new Map(roots.map((r) => [r.id, stateOf(r)]));
const NODES = new Map(roots.map((r) => [r.id, r.findAll(() => true)]));
const tagOf = (r) => '@' + ST.get(r.id).width;

// ---- geometry
const box = (n) => n.absoluteBoundingBox;
const px = (v) => (Math.round(v * 100) / 100) + 'px';
function rel(n, r) { const b = box(n), rb = box(r); return { x: b.x - rb.x, y: b.y - rb.y, w: b.width, h: b.height }; }
const hit = (a, b) => a && b && a.x < b.x + b.width - TOL && b.x < a.x + a.width - TOL && a.y < b.y + b.height - TOL && b.y < a.y + a.height - TOL;
const onScreen = (n, r) => hit(box(n), box(r));
function chain(n, stop) { const a = []; for (let p = n.parent; p && p !== stop; p = p.parent) a.push(p); return a; }
function shown(n, root) { for (let p = n; p && p !== root.parent; p = p.parent) { if (p.visible === false) return false; if ('opacity' in p && p.opacity < 0.01) return false; } return true; }
const within = (n, root, role) => has(n, role) || chain(n, root).some((p) => has(p, role));
const pathOf = (n, root) => { const p = []; for (let x = n; x && x !== root; x = x.parent) p.unshift(x.name); return p.join('/'); };
const desc = (n) => `"${n.name}"`;
const list = (a, max = 6) => a.slice(0, max).join('; ') + (a.length > max ? `; and ${a.length - max} more` : '');

// ---- colors
const varCache = new Map();
async function getVar(id) { if (!varCache.has(id)) varCache.set(id, await figma.variables.getVariableByIdAsync(id)); return varCache.get(id); }
async function rgba(p, node) {
  if (!p || p.type !== 'SOLID' || p.visible === false) return null;
  let c = { ...p.color, a: 1 };
  if (p.boundVariables && p.boundVariables.color) {
    const v = await getVar(p.boundVariables.color.id);
    if (v) { const val = v.resolveForConsumer(node).value; if (val && 'r' in val) c = { r: val.r, g: val.g, b: val.b, a: val.a === undefined ? 1 : val.a }; }
  }
  c.a *= p.opacity === undefined ? 1 : p.opacity;
  return c;
}
const key4 = (c) => [c.r, c.g, c.b, c.a].map((x) => Math.round(x * 1000) / 1000).join(',');
const over = (top, bottom) => { const a = top.a + bottom.a * (1 - top.a); if (!a) return { r: 0, g: 0, b: 0, a: 0 }; return { r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a, g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a, b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a, a }; };
const lum = (c) => { const f = (x) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mainCache = new Map();
async function mainOf(n) { if (n.type !== 'INSTANCE') return null; if (!mainCache.has(n.id)) mainCache.set(n.id, await n.getMainComponentAsync()); return mainCache.get(n.id); }
function prop(n, name) { if (n.type !== 'INSTANCE') return undefined; for (const [k, v] of Object.entries(n.componentProperties || {})) if (k.split('#')[0] === name) return v.value; return undefined; }
const isCurrent = (n) => prop(n, 'State') === 'Current' || n.getSharedPluginData(NS, 'current') === '1';
const layered = (s) => (s.panel && s.panel !== 'closed') || s.drawer || s.menu;
const reactionCount = roots.reduce((a, r) => a + [r, ...NODES.get(r.id)].reduce((b, n) => b + (n.reactions || []).length, 0), 0);
const texts = (n, root) => n.findAll((x) => x.type === 'TEXT' && shown(x, root) && x.characters.trim());
// Baseline of a single-line text from its box: the font's content area (Inter: ascent
// 0.969em, descent 0.242em) is centred in the line height. Exact for one family.
function baseline(t) {
  const s = typeof t.fontSize === 'number' ? t.fontSize : 13;
  const lh = t.lineHeight && t.lineHeight.unit === 'PIXELS' ? t.lineHeight.value : t.lineHeight && t.lineHeight.unit === 'PERCENT' ? (s * t.lineHeight.value) / 100 : s * 1.21;
  return box(t).y + (lh - 1.211 * s) / 2 + 0.969 * s;
}
const phoneFrame = (r) => ST.get(r.id).width < 560;

// @part L1
// ---- L1 fixed anchors: icons and anchors outside content and panels, between states of one width
if (run('L1')) {
// An anchor that changes size (a full-width workspace row that becomes a rail
// square) holds if its centre or one of its edges holds, as in audit.mjs.
function shift(a, b) {
  const pick = (c) => c.reduce((m, v) => (Math.abs(v) < Math.abs(m) ? v : m));
  const dx = Math.abs(a.w - b.w) > TOL ? pick([b.cx - a.cx, b.l - a.l, b.r - a.r]) : b.cx - a.cx;
  const dy = Math.abs(a.h - b.h) > TOL ? pick([b.cy - a.cy, b.t - a.t, b.b - a.b]) : b.cy - a.cy;
  return { dx, dy };
}
function tracked(root, frame) {
  const m = new Map();
  const nodes = frame ? frame.findAll(() => true) : NODES.get(root.id);
  for (const n of nodes) {
    if (!has(n, 'icon') && !has(n, 'anchor')) continue;
    if (!shown(n, frame || root) || within(n, frame || root, 'content') || within(n, frame || root, 'panel') || within(n, frame || root, 'layer')) continue;
    if (!frame && !onScreen(n, root)) continue;
    const b = rel(n, frame || root);
    const slot = n.getSharedPluginData(NS, 'slot');
    m.set(slot ? 'slot:' + slot : pathOf(n, frame || root), { cx: b.x + b.w / 2, cy: b.y + b.h / 2, l: b.x, r: b.x + b.w, t: b.y, b: b.y + b.h, w: b.w, h: b.h });
  }
  return m;
}
const groups = new Map();
for (const r of roots) { const s = ST.get(r.id); const k = s.archetype + '@' + s.width + '@' + s.theme; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
for (const [, rs] of groups) {
  const tag = tagOf(rs[0]);
  if (rs.length < 2) { R('L1', tag, 'skip', `only one state of "${rs[0].name}" at this width`); continue; }
  const maps = rs.map((r) => tracked(r));
  const bad = [];
  let held = 0;
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    for (const [k, a] of maps[i]) {
      const b = maps[j].get(k);
      if (!b) continue;
      held++;
      const { dx, dy } = shift(a, b);
      if (Math.abs(dx) > TOL || Math.abs(dy) > TOL) bad.push(`${k.split('/').slice(-2).join('/')} moves ${Math.abs(dx) > TOL ? px(dx) + ' x' : ''}${Math.abs(dx) > TOL && Math.abs(dy) > TOL ? ', ' : ''}${Math.abs(dy) > TOL ? px(dy) + ' y' : ''} between "${rs[i].name}" and "${rs[j].name}"`);
    }
  }
  if (bad.length) R('L1', tag, 'fail', list([...new Set(bad)]));
  else if (!held) R('L1', tag, 'skip', 'no icon or anchor present in two states');
  else R('L1', tag, 'pass', `${held} anchor positions held across ${rs.length} states`);
}
// rail: icons centred in a collapsed nav, filled rail items square with equal insets
for (const r of roots) {
  if (!ST.get(r.id).collapsed) continue;
  const bad = [];
  for (const nav of NODES.get(r.id).filter((n) => has(n, 'nav') && shown(n, r) && onScreen(n, r) && n.width <= 120 && !within(n.parent, r, 'panel'))) {
    const nb = box(nav);
    for (const n of nav.findAll((x) => (has(x, 'icon') || has(x, 'anchor')) && shown(x, r))) {
      const b = box(n), cx = b.x + b.width / 2 - nb.x;
      if (Math.abs(cx - nb.width / 2) > TOL) bad.push(`${desc(n.parent && has(n, 'icon') ? n.parent : n)} centre ${px(cx)}, rail centre ${px(nb.width / 2)}`);
    }
    for (const it of nav.findAll((x) => has(x, 'nav-item') && shown(x, r))) {
      const filled = (it.fills || []).some((f) => f.visible !== false) || (it.strokes || []).some((f) => f.visible !== false);
      if (!filled) continue;
      const b = box(it), l = b.x - nb.x, rt = nb.x + nb.width - (b.x + b.width);
      if (Math.abs(b.width - b.height) > TOL) bad.push(`${desc(it)} is ${px(b.width)} x ${px(b.height)}, not square`);
      if (Math.abs(l - rt) > TOL) bad.push(`${desc(it)} insets ${px(l)} left vs ${px(rt)} right`);
    }
  }
  if (bad.length) R('L1', tagOf(r), 'fail', `rail in "${r.name}": ` + list([...new Set(bad)]));
}
// component sets with a Collapsed property: every variant pair keeps icon positions
const sets = new Map();
for (const r of roots) for (const n of NODES.get(r.id)) {
  if (n.type !== 'INSTANCE' || !has(n, 'nav')) continue;
  const m = await mainOf(n);
  if (m && m.parent && m.parent.type === 'COMPONENT_SET' && Object.keys(m.variantProperties || {}).some((k) => /collapsed/i.test(k))) sets.set(m.parent.id, m.parent);
}
for (const set of sets.values()) {
  const vs = set.children.filter((c) => c.type === 'COMPONENT');
  const maps = vs.map((v) => tracked(null, v));
  const bad = []; let held = 0;
  for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) for (const [k, a] of maps[i]) {
    const b = maps[j].get(k); if (!b) continue; held++;
    const { dx, dy } = shift(a, b);
    if (Math.abs(dx) > TOL || Math.abs(dy) > TOL) bad.push(`${k.split('/').slice(-2).join('/')} moves ${px(dx)} x, ${px(dy)} y between ${vs[i].name} and ${vs[j].name}`);
  }
  R('L1', '@components', bad.length ? 'fail' : 'pass', bad.length ? `${set.name}: ${list(bad)}` : `${set.name}: ${held} positions identical across variants`);
}
}
// @end

// @part L2
// ---- L2 one line
if (run('L2')) {
for (const r of roots) {
  const tag = tagOf(r), bad = [], unbound = [], colors = new Map();
  for (const n of NODES.get(r.id)) {
    if (!shown(n, r) || within(n.parent || n, r, 'content') && !has(n, 'content')) continue;
    if (['TEXT', 'VECTOR', 'BOOLEAN_OPERATION', 'ELLIPSE', 'STAR', 'POLYGON'].includes(n.type)) continue;
    const strokes = 'strokes' in n ? n.strokes.filter((s) => s.visible !== false) : [];
    if (strokes.length) {
      let focus = /focus/i.test(prop(n, 'State') || '');
      const sb = strokes[0].boundVariables && strokes[0].boundVariables.color;
      if (sb) { const v = await getVar(sb.id); if (v && /focus/i.test(v.name)) focus = true; }
      if (!focus) {
        const sides = 'strokeTopWeight' in n ? [['Top', n.strokeTopWeight], ['Right', n.strokeRightWeight], ['Bottom', n.strokeBottomWeight], ['Left', n.strokeLeftWeight]] : [['', n.strokeWeight]];
        for (const [side, w] of sides) {
          if (!(w > 0)) continue;
          if (Math.abs(w - EXPECT.lineWidth) > 0.01) bad.push(`${desc(n)} ${side ? side.toLowerCase() + ' ' : ''}stroke ${px(w)}`);
          const bv = n.boundVariables || {};
          if (!bv['stroke' + side + 'Weight'] && !bv.strokeWeight) unbound.push(`${desc(n)} ${side.toLowerCase() || 'stroke'} weight`);
        }
        const c = await rgba(strokes[0], n);
        if (c && c.a > 0) colors.set(key4(c), (colors.get(key4(c)) || []).concat(n.name));
      }
    }
    if ((n.type === 'RECTANGLE' || n.type === 'LINE' || has(n, 'divider')) && 'fills' in n && n.fills.some((f) => f.visible !== false)) {
      const t = Math.min(n.width, n.height);
      if (t <= 1.5 && Math.max(n.width, n.height) > 4) {
        if (Math.abs(t - EXPECT.lineWidth) > 0.01) bad.push(`${desc(n)} divider ${px(t)} thick`);
        const c = await rgba(n.fills[0], n);
        if (c && c.a > 0) colors.set(key4(c), (colors.get(key4(c)) || []).concat(n.name));
      }
    }
    for (const e of ('effects' in n ? n.effects : [])) {
      if (e.visible === false || e.type !== 'DROP_SHADOW' || e.radius !== 0 || e.offset.x !== 0 || e.offset.y !== 0 || !(e.spread > 0)) continue;
      if (Math.abs(e.spread - EXPECT.lineWidth) > 0.01) bad.push(`${desc(n)} hairline ring ${px(e.spread)}`);
    }
  }
  if (bad.length) R('L2', tag, 'fail', `${bad.length} line${bad.length > 1 ? 's' : ''} not ${px(EXPECT.lineWidth)} in "${r.name}": ${list([...new Set(bad)])}`);
  if (unbound.length) R('L2', tag, 'fail', `line weights not bound to the line-width variable in "${r.name}": ${list([...new Set(unbound)])}`);
  if (colors.size > 1) R('L2', tag, 'fail', `${colors.size} line colors in "${r.name}": ${[...colors].map(([k, v]) => `rgba(${k}) on ${list([...new Set(v)], 3)}`).join(' | ')}`);
  // pane header bottoms share one y (overlay panels and drawers are free)
  const st = ST.get(r.id);
  const hs = NODES.get(r.id).filter((n) => has(n, 'header') && shown(n, r) && onScreen(n, r) && !within(n.parent, r, 'layer') && !(within(n.parent, r, 'panel') && (st.panel === 'overlay' || st.drawer)) && !chain(n, r).some((p) => has(p, 'header')));
  const bottoms = hs.map((h) => { const b = rel(h, r); return [h.name, b.y + b.h]; });
  const ys = [...new Set(bottoms.map((b) => Math.round(b[1] * 2) / 2))];
  const splitB = ys.length > 1 && Math.max(...ys) - Math.min(...ys) > TOL;
  if (splitB) R('L2', tag, 'fail', `header bottoms differ in "${r.name}": ${bottoms.map(([n, y]) => `${n} ${px(y)}`).join(', ')}`);
  // Adjacent pane headers share the text baseline too, not only the divider.
  const bl = hs.map((h) => { const t = texts(h, r).filter((x) => !chain(x, h).some((p) => has(p, 'toggle-nav') || has(p, 'toggle-panel')))[0]; return t && [t.characters.trim().slice(0, 20), baseline(t) - box(r).y]; }).filter(Boolean);
  const splitT = bl.length > 1 && Math.max(...bl.map((b) => b[1])) - Math.min(...bl.map((b) => b[1])) > TOL;
  if (splitT) R('L2', tag, 'fail', `header text baselines differ in "${r.name}": ${bl.map(([t, y]) => `"${t}" ${px(y)}`).join(', ')}`);
  // A filled list row replaces both hairlines: its own and the next row's top line.
  const lineOn = (row, name) => { const l = row.findOne((x) => x.name === name); return !!(l && l.visible !== false); };
  const rowBad = [];
  for (const row of NODES.get(r.id).filter((n) => has(n, 'row') && shown(n, r))) {
    if (!(row.fills || []).some((f) => f.visible !== false && f.opacity !== 0)) continue;
    const next = row.parent.children[row.parent.children.indexOf(row) + 1];
    if (lineOn(row, 'Line top') || lineOn(row, 'Line bottom') || (next && has(next, 'row') && lineOn(next, 'Line top'))) rowBad.push(desc(row));
  }
  if (rowBad.length) R('L2', tag, 'fail', `a hairline stays on the edge of a filled row in "${r.name}": ${list(rowBad)}`);
  if (!bad.length && !unbound.length && colors.size <= 1 && !splitB && !splitT && !rowBad.length) R('L2', tag, 'pass', `"${r.name}": one line (${colors.size} color), ${hs.length} header bottom${hs.length === 1 ? '' : 's'} and baselines aligned`);
}
}
// @end

// @part L3
// ---- L3 nothing clipped: rings, strokes and shadows inside a clipping frame
if (run('L3')) {
function paintRect(n) {
  const b = box(n); if (!b) return null;
  let l = 0, t = 0, rr = 0, bt = 0, any = false;
  const strokes = 'strokes' in n ? n.strokes.filter((s) => s.visible !== false) : [];
  if (strokes.length && n.strokeAlign !== 'INSIDE') {
    const k = n.strokeAlign === 'CENTER' ? 0.5 : 1;
    const w = (s) => (typeof s === 'number' ? s : n.strokeWeight) * k;
    if ('strokeTopWeight' in n) { t = Math.max(t, w(n.strokeTopWeight)); rr = Math.max(rr, w(n.strokeRightWeight)); bt = Math.max(bt, w(n.strokeBottomWeight)); l = Math.max(l, w(n.strokeLeftWeight)); }
    else { const x = w(n.strokeWeight); l = t = rr = bt = x; }
    any = true;
  }
  for (const e of ('effects' in n ? n.effects : [])) {
    if (e.visible === false || e.type !== 'DROP_SHADOW' || (e.color && e.color.a < 0.02)) continue;
    const g = (e.spread || 0) + e.radius / 2;
    l = Math.max(l, g - e.offset.x); rr = Math.max(rr, g + e.offset.x); t = Math.max(t, g - e.offset.y); bt = Math.max(bt, g + e.offset.y);
    any = true;
  }
  if (!any || (l <= 0 && t <= 0 && rr <= 0 && bt <= 0)) return null;
  return { x: b.x - l, y: b.y - t, w: b.width + l + rr, h: b.height + t + bt };
}
for (const r of roots) {
  const bad = [];
  let checked = 0;
  for (const n of NODES.get(r.id)) {
    if (!shown(n, r) || !onScreen(n, r)) continue;
    const b = box(n);
    const clips = chain(n, r).filter((a) => a.clipsContent && !has(a, 'root'));
    if (!clips.length) continue;
    const pr = paintRect(n);
    for (const a of clips) {
      const ab = box(a);
      const inside = b.x >= ab.x - TOL && b.x + b.width <= ab.x + ab.width + TOL && b.y >= ab.y - TOL && b.y + b.height <= ab.y + ab.height + TOL;
      if (!inside) {
        if (has(n, 'nav-item') && (b.x < ab.x - TOL || b.x + b.width > ab.x + ab.width + TOL)) bad.push(`${desc(n)} box cut sideways by ${desc(a)}`);
        continue;
      }
      if (!pr) continue;
      checked++;
      const cut = Math.max(ab.x - pr.x, pr.x + pr.w - (ab.x + ab.width), ab.y - pr.y, pr.y + pr.h - (ab.y + ab.height));
      if (cut > TOL) bad.push(`${desc(n)}${prop(n, 'State') ? ' (' + prop(n, 'State') + ')' : ''} ring or shadow cut by ${desc(a)} (clip content) by ${px(cut)}`);
    }
  }
  // Labels in navigations, drawers and panels truncate: none runs past its row or wraps.
  for (const reg of NODES.get(r.id).filter((n) => (has(n, 'nav') || has(n, 'panel')) && shown(n, r) && onScreen(n, r))) {
    const rb = box(reg);
    for (const t of texts(reg, r)) {
      if (chain(t, reg).some((p) => has(p, 'layer'))) continue;
      const tb = box(t), p = t.parent;
      const edge = Math.min(rb.x + rb.width, p.layoutMode && p.layoutMode !== 'NONE' ? box(p).x + p.width - (p.paddingRight || 0) : Infinity);
      const lh = t.lineHeight && t.lineHeight.unit === 'PIXELS' ? t.lineHeight.value : (t.fontSize || 13) * 1.3;
      if (tb.x + tb.width > edge + TOL) bad.push(`"${t.characters.trim().slice(0, 24)}" runs ${px(tb.x + tb.width - edge)} past ${desc(p)} (truncate it)`);
      else if (t.textTruncation !== 'ENDING' && t.height > lh * 1.5 && chain(t, reg).some((x) => has(x, 'nav-item') || has(x, 'anchor'))) bad.push(`"${t.characters.trim().slice(0, 24)}" wraps in ${desc(p)}`);
    }
  }
  R('L3', tagOf(r), bad.length ? 'fail' : 'pass', bad.length ? `"${r.name}": ${list([...new Set(bad)])}` : `"${r.name}": ${checked} rings and shadows inside their clip frames, labels truncate`);
}
}
// @end

// @part L4
// ---- L4 one scroll owner
if (run('L4')) {
for (const r of roots) {
  const bad = [];
  if (r.overflowDirection && r.overflowDirection !== 'NONE') bad.push(`root scrolls (${r.overflowDirection})`);
  const nodes = NODES.get(r.id).filter((n) => shown(n, r));
  const contents = nodes.filter((n) => has(n, 'content'));
  if (!contents.length) bad.push('no content region (role "content")');
  for (const c of contents) {
    if (!['VERTICAL', 'BOTH'].includes(c.overflowDirection)) bad.push(`${desc(c)} does not scroll vertically (overflow ${c.overflowDirection})`);
    if (!c.clipsContent) bad.push(`${desc(c)} does not clip its content`);
    if (c.layoutMode && c.layoutMode !== 'NONE') {
      const right = box(c).x + c.width - (c.paddingRight || 0);
      for (const k of c.children) if (k.visible !== false && k.layoutPositioning !== 'ABSOLUTE' && box(k) && box(k).x + box(k).width > right + TOL) bad.push(`${desc(k)} overflows ${desc(c)} sideways by ${px(box(k).x + box(k).width - right)}`);
    }
  }
  for (const n of nodes) {
    if (!('overflowDirection' in n) || n.overflowDirection === 'NONE' || n === r) continue;
    const ok = has(n, 'content') || within(n.parent, r, 'nav') || within(n.parent, r, 'panel') || n.getSharedPluginData(NS, 'scroll');
    if (!ok) bad.push(`${desc(n)} scrolls but is not content, a nav list or a panel body`);
    if (/HORIZONTAL|BOTH/.test(n.overflowDirection) && n.getSharedPluginData(NS, 'scroll') !== 'x') bad.push(`${desc(n)} scrolls sideways`);
  }
  for (const h of nodes.filter((n) => has(n, 'header'))) {
    const s = chain(h, r).find((a) => a.overflowDirection && a.overflowDirection !== 'NONE');
    if (s) bad.push(`header ${desc(h)} scrolls with ${desc(s)}`);
  }
  const rb = box(r);
  for (const k of r.children) if (k.visible !== false && k.layoutPositioning !== 'ABSOLUTE' && box(k) && box(k).x + box(k).width > rb.x + rb.width + TOL) bad.push(`${desc(k)} runs past the frame edge`);
  R('L4', tagOf(r), bad.length ? 'fail' : 'pass', bad.length ? `"${r.name}": ${list(bad)}` : `"${r.name}": content, nav list and panel body are the only scrollers`);
}
}
// @end

// @part L5
// ---- L5 quiet motion: prototype reactions
if (run('L5')) {
const byId = new Map(roots.map((r) => [r.id, r]));
const pointer = new Set(['ON_CLICK', 'ON_PRESS', 'ON_HOVER', 'ON_DRAG', 'MOUSE_ENTER', 'MOUSE_LEAVE', 'MOUSE_UP', 'MOUSE_DOWN']);
const moves = [];
for (const r of roots) {
  const bad = [];
  for (const n of [r, ...NODES.get(r.id)]) {
    for (const re of n.reactions || []) {
      const tr = re.trigger || {};
      if (tr.type === 'AFTER_TIMEOUT') bad.push(`${desc(n)} runs an After delay interaction: shell motion would play on load`);
      for (const a of re.actions || (re.action ? [re.action] : [])) {
        if (!a || a.type !== 'NODE' || !a.destinationId) continue;
        const dest = byId.get(a.destinationId);
        const t = a.transition;
        if (tr.type === 'ON_KEY_DOWN' && t) bad.push(`${desc(n)} key ${(tr.keyCodes || []).join('+')} animates (${t.type} ${Math.round(t.duration * 1000)}ms): keyboard changes are instant`);
        if (pointer.has(tr.type) && dest) {
          if (!t) bad.push(`${desc(n)} ${tr.type} to "${dest.name}" has no transition: pointer changes animate`);
          else {
            if (t.easing && t.easing.type === 'LINEAR') bad.push(`${desc(n)} to "${dest.name}" uses linear easing`);
            if (t.duration < 0.1 || t.duration > 0.4) bad.push(`${desc(n)} to "${dest.name}" lasts ${Math.round(t.duration * 1000)}ms (shell motion is 100 to 400ms)`);
            moves.push({ from: r, to: dest, dur: t.duration, node: n });
          }
        }
      }
    }
  }
  const idle = NODES.get(r.id).filter((x) => (has(x, 'toggle-nav') || has(x, 'toggle-panel')) && shown(x, r) && onScreen(x, r) && !(x.reactions || []).length && !chain(x, r).some((p) => (p.reactions || []).length));
  // A toggle without an interaction fails unless the root lists it as unwired on purpose
  // (plugin data "unwired": {"<layer name>": "reason"}); those are reported as notes.
  let why = {};
  try { why = JSON.parse(r.getSharedPluginData(NS, 'unwired') || '{}'); } catch (e) { why = {}; }
  const loose = reactionCount ? idle.filter((x) => !why[x.name]) : [];
  if (loose.length) bad.push(`toggles without an interaction: ${[...new Set(loose.map((x) => x.name))].join(', ')} (wire them, or list them with a reason in the root's "unwired" plugin data)`);
  R('L5', tagOf(r), bad.length ? 'fail' : 'pass', bad.length ? `"${r.name}": ${list([...new Set(bad)])}` : `"${r.name}": no load motion, keys instant, pointer transitions in range`);
  for (const x of [...new Set(idle.filter((t) => why[t.name]).map((t) => t.name))]) R('L5', tagOf(r), 'note', `"${r.name}": ${x} unwired on purpose: ${why[x]}`);
}
for (const m of moves) {
  const a = ST.get(m.from.id), b = ST.get(m.to.id);
  if (layered(a) || !layered(b)) continue;
  const back = moves.find((x) => x.from === m.to && x.to === m.from);
  if (back && back.dur >= m.dur) R('L5', tagOf(m.from), 'fail', `closing "${m.to.name}" takes ${Math.round(back.dur * 1000)}ms, opening ${Math.round(m.dur * 1000)}ms: exits are faster than entrances`);
}
if (!reactionCount) for (const r of roots) R('L5', tagOf(r), 'skip', 'no prototype interactions on this page');
}
// @end

// @part L6
// ---- L6 content owns the width
if (run('L6')) {
const widths = [...new Set(roots.map((r) => ST.get(r.id).width))];
const missing = EXPECT.widths.filter((w) => !widths.includes(w));
R('L6', '@file', missing.length ? 'fail' : 'pass', missing.length ? `no root frame at ${missing.join(', ')}px (have ${widths.join(', ')})` : `breakpoint frames at ${widths.join(', ')}px`);
for (const r of roots) {
  const st = ST.get(r.id), bad = [];
  const nodes = NODES.get(r.id).filter((n) => shown(n, r) && onScreen(n, r));
  const content = nodes.find((n) => has(n, 'content'));
  if (!content) { R('L6', tagOf(r), 'skip', `"${r.name}": no content region`); continue; }
  const cb = box(content), rb = box(r);
  const top = (role) => nodes.filter((n) => has(n, role) && !chain(n, r).some((p) => has(p, role)));
  const panels = top('panel'), navs = top('nav').filter((n) => !within(n.parent, r, 'panel'));
  for (const n of [...navs, ...panels]) if (n.width > cb.width + TOL) bad.push(`${desc(n)} ${px(n.width)} is wider than the content ${px(cb.width)}`);
  const minC = Math.min(EXPECT.minContent, st.width);
  if (cb.width < minC - TOL) bad.push(`content ${px(cb.width)} is below ${px(minC)}`);
  for (const p of panels) {
    const drawer = p.getSharedPluginData(NS, 'kind') === 'drawer' || /drawer/i.test(p.name);
    const pb = box(p);
    const ov = Math.max(0, Math.min(pb.x + pb.width, cb.x + cb.width) - Math.max(pb.x, cb.x));
    if (drawer) {
      if (st.width < 720) { const want = st.width < 560 ? Math.min(320, st.width - 56) : 244; if (Math.abs(p.width - want) > 4) bad.push(`drawer ${px(p.width)}, expected about ${px(want)} at this width`); }
      continue;
    }
    if (st.width >= EXPECT.pushThreshold && ov > TOL) bad.push(`panel ${desc(p)} covers ${px(ov)} of content at ${st.width}px: push when there is room`);
    if (st.width < EXPECT.pushThreshold && st.width >= 560 && cb.x + cb.width < rb.x + rb.width - TOL && ov <= TOL) bad.push(`content shrinks for the panel at ${st.width}px: overlay below ${EXPECT.pushThreshold}px`);
  }
  R('L6', tagOf(r), bad.length ? 'fail' : 'pass', bad.length ? `"${r.name}": ${list(bad)}` : `"${r.name}": content ${px(cb.width)} is the widest region`);
}
}
// @end

// @part L7
// ---- L7 chrome never leaks: text on panels and layers
if (run('L7')) {
for (const r of roots) {
  const bad = []; let n7 = 0;
  const nodes = NODES.get(r.id).filter((n) => shown(n, r) && onScreen(n, r));
  const surfaces = nodes.filter((n) => (has(n, 'panel') || has(n, 'layer')) && !chain(n, r).some((p) => has(p, 'panel') || has(p, 'layer')));
  for (const s of surfaces) {
    const own = (s.fills || []).filter((f) => f.visible !== false);
    const sub = s.findAll((x) => x.type !== 'TEXT' && (x.fills || []).some((f) => f.visible !== false && f.type === 'SOLID'));
    if (!own.length && !sub.length) bad.push(`${desc(s)} sets no background of its own`);
    else if (![...own, ...sub.flatMap((x) => x.fills)].some((f) => f.boundVariables && f.boundVariables.color)) bad.push(`${desc(s)} background is not bound to a variable`);
    // Text on product data (team tiles, avatars with brand colors) is decorative and skipped.
    for (const t of s.findAll((x) => x.type === 'TEXT' && shown(x, r) && x.characters.trim() && !chain(x, s).some((p) => p.getSharedPluginData(NS, 'data')))) {
      n7++;
      const fill = (t.fills || []).find((f) => f.visible !== false);
      if (!fill || fill.type !== 'SOLID') continue;
      if (!(fill.boundVariables && fill.boundVariables.color)) bad.push(`${desc(t)} text color is a raw value`);
      const fg = await rgba(fill, t);
      const stack = [];
      for (let p = t.parent; p; p = p.parent) { for (const f of [...(p.fills || [])].reverse()) { const c = await rgba(f, p); if (c && c.a > 0) stack.push(c); } if (p === r) break; }
      let bg = { r: 1, g: 1, b: 1, a: 1 };
      for (const c of stack.reverse()) bg = over(c, bg);
      const cr = ratio(over(fg, bg), bg);
      const size = typeof t.fontSize === 'number' ? t.fontSize : 13;
      const need = size >= 24 ? 3 : EXPECT.contrast;
      if (cr < need - 0.005) bad.push(`${desc(t)} in ${desc(s)} ${cr.toFixed(2)}:1 (needs ${need}:1)`);
    }
  }
  if (!surfaces.length) R('L7', tagOf(r), 'skip', `"${r.name}": no panel or layer visible`);
  else R('L7', tagOf(r), bad.length ? 'fail' : 'pass', bad.length ? `"${r.name}" (${ST.get(r.id).theme}): ${list([...new Set(bad)])}` : `"${r.name}" (${ST.get(r.id).theme}): ${n7} texts on ${surfaces.length} surfaces readable, own variables`);
}
}
// @end

// @part L8
// ---- L8 reachable: landmarks, notes, Esc, toggle names, focus variants
if (run('L8')) {
for (const r of roots) {
  const st = ST.get(r.id), bad = [];
  const nodes = NODES.get(r.id).filter((n) => shown(n, r) && onScreen(n, r));
  for (const role of ['nav', 'header', 'content']) if (!nodes.some((n) => has(n, role))) bad.push(`no ${role} landmark`);
  let noted = !!r.getSharedPluginData(NS, 'notes');
  try { noted = noted || (r.annotations || []).length > 0; } catch (e) { /* annotations need edit access */ }
  if (!noted) bad.push('no annotation for landmarks, focus order and Esc');
  const keys = [r, ...NODES.get(r.id)].flatMap((n) => (n.reactions || []).filter((x) => x.trigger && x.trigger.type === 'ON_KEY_DOWN'));
  if (reactionCount && (layered(st) && nodes.some((n) => has(n, 'panel'))) && !keys.some((k) => (k.trigger.keyCodes || []).includes(27))) bad.push('Esc does not close the open layer');
  for (const t of nodes.filter((n) => has(n, 'toggle-nav') || has(n, 'toggle-panel'))) if (/^(Frame|Instance|Icon button|Rectangle|Group)\b/.test(t.name) || /^\d/.test(t.name)) bad.push(`toggle ${desc(t)} has no accessible name`);
  if (phoneFrame(r)) {
    // Touch: every control in the header and every tab is a 44px target. Safe areas: nothing under the status bar or the home indicator.
    const rb = box(r);
    const heads = nodes.filter((n) => has(n, 'header') && !within(n.parent, r, 'panel'));
    const tabs = nodes.filter((n) => has(n, 'nav') && box(n).y + n.height >= rb.y + rb.height - 1);
    const ctl = [...heads.flatMap((h) => h.findAll((x) => shown(x, r) && (has(x, 'toggle-nav') || has(x, 'toggle-panel') || (x.type === 'INSTANCE' && /button/i.test(x.name + ' ' + ((x.parent && x.parent.name) || '')) && x.parent && x.parent.name === 'Actions')))), ...tabs.flatMap((t) => t.findAll((x) => has(x, 'nav-item') && shown(x, r)))];
    const small = [...new Set(ctl.filter((x) => x.width < EXPECT.touch - TOL || x.height < EXPECT.touch - TOL).map((x) => `${desc(x)} ${px(x.width)} x ${px(x.height)}`))];
    if (small.length) bad.push(`targets below ${EXPECT.touch}px: ${list(small)}`);
    const top = Math.min(...heads.map((h) => box(h).y - rb.y));
    if (heads.length && top < EXPECT.safeTop - TOL) bad.push(`header starts ${px(top)} from the top, inside the ${EXPECT.safeTop}px status bar`);
    // Tabs, drawer rows and anchors (or the content when there is no navigation) end above the home indicator.
    const items = nodes.filter((x) => (has(x, 'nav-item') || has(x, 'anchor')) && !within(x, r, 'content'));
    const ends = items.length ? items : nodes.filter((n) => has(n, 'content'));
    const lowest = ends.reduce((m, x) => (box(x).y + x.height > box(m).y + m.height ? x : m), ends[0]);
    const gap = lowest ? rb.y + rb.height - (box(lowest).y + lowest.height) : Infinity;
    if (gap < EXPECT.safeBottom - TOL) bad.push(`${desc(lowest)} ends ${px(gap)} above the bottom, inside the ${EXPECT.safeBottom}px home indicator`);
  }
  R('L8', tagOf(r), bad.length ? 'fail' : 'pass', bad.length ? `"${r.name}": ${list(bad)}` : `"${r.name}": landmarks, notes${layered(st) ? ', Esc' : ''}${phoneFrame(r) ? ', 44px targets, safe areas' : ''} and named toggles`);
}
const rowSets = new Map();
for (const r of roots) for (const n of NODES.get(r.id)) if (n.type === 'INSTANCE' && has(n, 'nav-item')) { const m = await mainOf(n); if (m && m.parent && m.parent.type === 'COMPONENT_SET') rowSets.set(m.parent.id, m.parent); }
for (const s of rowSets.values()) {
  const defs = s.componentPropertyDefinitions;
  const st = Object.entries(defs).find(([k]) => k.split('#')[0] === 'State');
  const states = st ? st[1].variantOptions || [] : [];
  const focus = s.children.filter((v) => v.variantProperties && v.variantProperties.State === 'Focus');
  const ringed = focus.every((v) => (v.strokes || []).some((x) => x.visible !== false) || (v.effects || []).some((e) => e.visible !== false));
  R('L8', '@components', focus.length && ringed ? 'pass' : 'fail', focus.length ? (ringed ? `${s.name}: State ${states.join(', ')} with a visible focus ring` : `${s.name}: Focus variant has no visible ring`) : `${s.name}: no Focus state (has ${states.join(', ') || 'no State property'})`);
}
}
// @end

// @part D1
// ---- D1 glyphs centred on their ink
if (run('D1')) {
for (const r of roots) {
  const bad = [], seen = new Set(); let n1 = 0;
  for (const t of NODES.get(r.id)) {
    if (t.type !== 'TEXT' || !shown(t, r) || !onScreen(t, r)) continue;
    const s = t.characters.trim(); if (!s || s.length > 3) continue;
    let bx = null;
    for (const p of chain(t, r)) { if (((p.fills || []).some((f) => f.visible !== false)) || ((p.strokes || []).some((f) => f.visible !== false))) { bx = p; break; } }
    if (!bx || bx.width < 10 || bx.height < 10 || bx.width > 40 || bx.height > 40) continue;
    const ink = t.absoluteRenderBounds, b = box(bx);
    if (!ink) continue;
    const k = bx.name + ':' + s; if (seen.has(k)) continue; seen.add(k); n1++;
    const top = ink.y - b.y, bottom = b.y + b.height - (ink.y + ink.height);
    if (Math.abs(top - bottom) > TOL) bad.push(`"${s}" in ${desc(bx)} ink ${px(top)} from the top, ${px(bottom)} from the bottom (leading trim ${t.leadingTrim === 'CAP_HEIGHT' ? 'cap height' : 'none'})`);
    if (s.length === 1) { const left = ink.x - b.x, right = b.x + b.width - (ink.x + ink.width); if (Math.abs(left - right) > 1) bad.push(`"${s}" in ${desc(bx)} ink ${px(left)} left, ${px(right)} right`); }
  }
  R('D1', tagOf(r), bad.length ? 'fail' : n1 ? 'pass' : 'skip', bad.length ? `"${r.name}": ${list(bad)}` : n1 ? `"${r.name}": ${n1} glyph boxes centred on their ink` : 'no letters in boxes');
}
}
// @end

// @part D2
// ---- D2 exactly one current item per navigation; current icons filled
if (run('D2')) {
for (const r of roots) {
  const bad = []; let navs = 0;
  for (const nav of NODES.get(r.id).filter((n) => has(n, 'nav') && shown(n, r) && onScreen(n, r))) {
    const items = nav.findAll((x) => has(x, 'nav-item') && shown(x, r)).filter((x) => { for (let p = x.parent; p && p !== nav; p = p.parent) if (has(p, 'nav')) return false; return true; });
    if (!items.length) continue;
    navs++;
    const cur = items.filter(isCurrent);
    if (cur.length !== 1) bad.push(`${desc(nav)} has ${cur.length} current items${cur.length ? ': ' + cur.map((c) => c.name).join(', ') : ''}`);
    for (const it of items) {
      const ic = it.findOne((x) => has(x, 'icon'));
      const m = ic && (await mainOf(ic));
      const style = m && m.variantProperties && m.variantProperties.Style;
      if (!style) continue;
      if (isCurrent(it) && style !== 'Filled') bad.push(`${desc(it)} is current with an ${style.toLowerCase()} icon`);
      if (!isCurrent(it) && style === 'Filled') bad.push(`${desc(it)} is not current but its icon is filled`);
    }
  }
  R('D2', tagOf(r), bad.length ? 'fail' : navs ? 'pass' : 'skip', bad.length ? `"${r.name}": ${list(bad)}` : navs ? `"${r.name}": ${navs} navigation${navs > 1 ? 's' : ''}, one current each` : 'no navigation with items');
}
}
// @end

// @part D3
// ---- D3 page frame: the title is not a crumb, and it starts where the rows' text starts
if (run('D3')) {
for (const r of roots) {
  const bad = [];
  const nodes = NODES.get(r.id).filter((n) => shown(n, r) && onScreen(n, r));
  const content = nodes.find((n) => has(n, 'content'));
  const head = nodes.find((n) => has(n, 'header') && !within(n.parent, r, 'panel') && !within(n.parent, r, 'nav'));
  if (!content || !head) { R('D3', tagOf(r), 'skip', `"${r.name}": no content or main header`); continue; }
  // The header's own words (crumbs, phone title), not the labels of buttons inside it.
  const hts = texts(head, r).filter((t) => !chain(t, head).some((p) => p.type === 'INSTANCE') && t.characters.trim() !== '/');
  const crumb = hts.length ? hts[hts.length - 1].characters.trim() : '';
  const cts = texts(content, r);
  const title = cts.find((t) => has(t, 'title')) || cts.filter((t) => box(t).y - box(content).y < 160 && (t.fontSize || 0) >= 18).sort((a, b) => b.fontSize - a.fontSize)[0];
  if (!title) { R('D3', tagOf(r), phoneFrame(r) && crumb ? 'pass' : 'skip', phoneFrame(r) && crumb ? `"${r.name}": the header title "${crumb.slice(0, 24)}" replaces the page title` : `"${r.name}": no page title in the content`); continue; }
  if (crumb && crumb.toLowerCase() === title.characters.trim().toLowerCase()) bad.push(`page title "${crumb}" repeats the ${phoneFrame(r) ? 'header title' : 'current crumb'}: end the breadcrumb at the parent${phoneFrame(r) ? ', or drop the page title on phones' : ''}`);
  const row = nodes.find((n) => has(n, 'row') && within(n, r, 'content'));
  const rt = row && texts(row, r)[0];
  if (rt && Math.abs(box(rt).x - box(title).x) > TOL) bad.push(`page title starts at ${px(box(title).x - box(r).x)}, the rows' text at ${px(box(rt).x - box(r).x)}`);
  R('D3', tagOf(r), bad.length ? 'fail' : 'pass', bad.length ? `"${r.name}": ${list(bad)}` : `"${r.name}": title "${title.characters.trim().slice(0, 24)}" is not a crumb${rt ? ' and starts on the rows\' text' : ''}`);
}
}
// @end

// @part T1
// ---- T1 raw values: colors, radii and effects bound to variables or styles
if (run('T1')) {
for (const r of roots) {
  const bad = [];
  for (const n of [r, ...NODES.get(r.id)]) {
    if (!shown(n, r) || n.getSharedPluginData(NS, 'data')) continue;
    for (const [k, ps] of [['fill', n.fills], ['stroke', n.strokes]]) {
      if (!Array.isArray(ps)) continue;
      if (ps.some((p) => p.type === 'SOLID' && p.visible !== false && !(p.boundVariables && p.boundVariables.color)) && !(k === 'fill' && n.fillStyleId) && !(k === 'stroke' && n.strokeStyleId)) bad.push(`${desc(n)} ${k}`);
    }
    if ('topLeftRadius' in n && n.type !== 'TEXT') {
      const rad = Math.max(n.topLeftRadius || 0, n.topRightRadius || 0, n.bottomLeftRadius || 0, n.bottomRightRadius || 0);
      const bv = n.boundVariables || {};
      if (rad > 0 && rad < Math.min(n.width, n.height) / 2 - 0.01 && !bv.topLeftRadius && !bv.cornerRadius) bad.push(`${desc(n)} radius ${px(rad)}`);
    }
    if ('effects' in n && n.effects.length && !n.effectStyleId) bad.push(`${desc(n)} effects`);
  }
  R('T1', tagOf(r), bad.length ? 'fail' : 'pass', bad.length ? `${bad.length} raw value${bad.length > 1 ? 's' : ''} in "${r.name}": ${list([...new Set(bad)], 8)}` : `"${r.name}": colors, radii and effects bound`);
}
}
// @end

// @part report
// ---- report, same format as scripts/audit.mjs
const order = ['D1', 'D2', 'D3', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'T1'];
const tags = [...new Set(out.map((o) => o.tag))].sort((a, b) => (parseInt(b.slice(1)) || -1) - (parseInt(a.slice(1)) || -1));
const lines = []; const sum = { pass: 0, fail: 0, skipped: 0 };
for (const law of order) for (const tag of tags) {
  const rs = out.filter((o) => o.law === law && o.tag === tag && o.status !== 'note');
  if (!rs.length) continue;
  const name = `${law} ${LAWS[law]} ${tag}`;
  const fails = rs.filter((o) => o.status === 'fail');
  if (fails.length) { for (const f of fails) lines.push(`FAIL ${name}: ${f.msg}`); sum.fail++; }
  else if (rs.every((o) => o.status === 'skip')) { lines.push(`SKIP ${name}: ${[...new Set(rs.map((o) => o.msg))].join('; ')}`); sum.skipped++; }
  else { const sk = rs.filter((o) => o.status === 'skip'); lines.push(`PASS ${name}${sk.length ? ` (skipped: ${sk.map((o) => o.msg).join('; ')})` : ''}`); sum.pass++; }
}
const notes = out.filter((o) => o.status === 'note');
for (const n of notes) lines.push(`NOTE ${n.law} ${LAWS[n.law]} ${n.tag}: ${n.msg}`);
lines.push(`app-shells figma audit: ${sum.pass} pass, ${sum.fail} fail, ${sum.skipped} skipped, ${notes.length} notes (${roots.length} root frames on "${page.name}"${contract ? '' : ', roles from layer names'}${ONLY.length ? ', only ' + ONLY.join(' ') : ''})`);
return lines.join('\n');
