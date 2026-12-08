#!/usr/bin/env node
// app-shells audit: measures the eight frame laws on a rendered shell, plus two
// detail checks (D1 glyphs centred on their ink, D2 one current item per navigation).
// Usage: node scripts/audit.mjs <url|file> [--widths 1440,1024,768,390]
//          [--expect line-width=0.5,push-threshold=1100,min-content=480]
//          [--config shell.audit.json] [--json] [--shots <dir>]
// Exit codes: 0 no FAIL, 1 at least one FAIL, 2 setup error.

import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_WIDTHS = [1440, 1024, 768, 390];
const DEFAULT_EXPECT = { 'line-width': 0.5, 'push-threshold': 1100, 'min-content': 480, 'contrast': 4.5 };
const TOL = 0.5;

const LAWS = {
  D1: 'glyph-centering',
  D2: 'one-current',
  L1: 'fixed-anchors',
  L2: 'one-line',
  L3: 'nothing-clipped',
  L4: 'one-scroll-owner',
  L5: 'quiet-motion',
  L6: 'content-width',
  L7: 'chrome-contrast',
  L8: 'reachable',
  D3: 'page-frame',
};

// ---------------------------------------------------------------- CLI

function usage(msg) {
  if (msg) console.error(`app-shells audit: ${msg}`);
  console.error('usage: node scripts/audit.mjs <url|file> [--widths 1440,1024,768,390] [--expect line-width=0.5,push-threshold=1100,min-content=480] [--config shell.audit.json] [--json] [--shots <dir>]');
  process.exit(2);
}

function parseArgs(argv) {
  const o = { json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => { const v = argv[++i]; if (v == null) usage(`${a} needs a value`); return v; };
    if (a === '--json') o.json = true;
    else if (a === '--widths') o.widths = next();
    else if (a === '--expect') o.expect = next();
    else if (a === '--config') o.config = next();
    else if (a === '--shots') o.shots = next();
    else if (a === '-h' || a === '--help') usage();
    else if (a.startsWith('--')) usage(`unknown flag ${a}`);
    else if (!o.url) o.url = a;
    else usage(`unexpected argument ${a}`);
  }
  if (!o.url) usage('missing <url>');
  return o;
}

function resolveUrl(u) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return u;
  const [p, q] = u.split(/(?=[?#])/);
  const abs = path.resolve(p);
  if (!fs.existsSync(abs)) usage(`file not found: ${abs}`);
  return pathToFileURL(abs).href + (q || '');
}

function parseExpect(s) {
  const out = {};
  if (!s) return out;
  for (const part of s.split(',')) {
    const [k, v] = part.split('=').map((x) => x.trim());
    if (!k || v == null || Number.isNaN(Number(v))) usage(`bad --expect entry "${part}"`);
    out[k] = Number(v);
  }
  return out;
}

function loadConfig(p) {
  const file = p ? path.resolve(p) : path.resolve('shell.audit.json');
  if (!fs.existsSync(file)) {
    if (p) usage(`config not found: ${file}`);
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    usage(`config ${file} is not valid JSON: ${e.message}`);
  }
}

// ---------------------------------------------------------------- Playwright

function loadPlaywright() {
  const bases = [path.join(process.cwd(), 'package.json'), path.join(SKILL_DIR, 'package.json'), fileURLToPath(import.meta.url)];
  for (const base of bases) {
    const req = createRequire(base);
    for (const name of ['playwright-core', 'playwright']) {
      try { return req(name); } catch { /* try next */ }
    }
  }
  return null;
}

function cachedChromiums() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright'),
    path.join(os.homedir(), '.cache', 'ms-playwright'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright'),
  ].filter(Boolean);
  const rel = [
    'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    'chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-win64/chrome.exe', 'chrome-win/chrome.exe',
    'chrome-headless-shell-mac-arm64/chrome-headless-shell', 'chrome-headless-shell-mac-x64/chrome-headless-shell',
    'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-headless-shell-win64/chrome-headless-shell.exe',
  ];
  const out = [];
  for (const r of roots) {
    let dirs = [];
    try { dirs = fs.readdirSync(r); } catch { continue; }
    dirs = dirs.filter((d) => /^chromium(_headless_shell)?-\d+$/.test(d))
      .sort((a, b) => Number(b.split('-').pop()) - Number(a.split('-').pop()) || (a.includes('headless') ? 1 : -1));
    for (const d of dirs) for (const x of rel) {
      const f = path.join(r, d, x);
      if (fs.existsSync(f)) out.push(f);
    }
  }
  return out;
}

// A real device scale factor: with context emulation alone, Chromium snaps borders and
// thin boxes to whole CSS pixels, so a 0.5px hairline would read and paint as 1px.
const LAUNCH = { headless: true, args: ['--force-device-scale-factor=2'] };

async function launch(pw) {
  const errors = [];
  try { return await pw.chromium.launch(LAUNCH); } catch (e) { errors.push(e.message.split('\n')[0]); }
  for (const executablePath of cachedChromiums()) {
    try { return await pw.chromium.launch({ ...LAUNCH, executablePath }); } catch (e) { errors.push(e.message.split('\n')[0]); }
  }
  try { return await pw.chromium.launch({ ...LAUNCH, channel: 'chrome' }); } catch (e) { errors.push(e.message.split('\n')[0]); }
  console.error('app-shells audit: no Chromium found. Run `npx playwright install chromium` in your project.');
  if (process.env.DEBUG) console.error(errors.join('\n'));
  process.exit(2);
}

// ---------------------------------------------------------------- in-page helpers
// Serialized into the page with page.evaluate. Must be self-contained.

function pageHelpers(cfg) {
  if (window.__aa) return;
  const A = (window.__aa = {});
  const roles = cfg.roles || {};
  for (const [role, sel] of Object.entries(roles)) {
    let els = [];
    try { els = document.querySelectorAll(sel); } catch { continue; }
    for (const el of els) {
      const cur = (el.getAttribute('data-shell') || '').split(/\s+/).filter(Boolean);
      if (!cur.includes(role)) { cur.push(role); el.setAttribute('data-shell', cur.join(' ')); }
    }
  }
  A.all = (role, scope = document) => [...scope.querySelectorAll(`[data-shell~="${role}"]`)];
  A.has = (el, role) => !!el && el.nodeType === 1 && (el.getAttribute('data-shell') || '').split(/\s+/).includes(role);
  A.root = () => A.all('root')[0] || document.body;
  A.content = () => A.all('content')[0] || document.querySelector('main') || null;
  A.hook = () => (window.__shellAudit && typeof window.__shellAudit.set === 'function' ? window.__shellAudit : null);
  A.raf = () => new Promise((r) => requestAnimationFrame(() => r()));
  A.sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  A.rgba = (c) => {
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = 'rgba(0,0,0,0)';
    try { cx.fillStyle = c; } catch { /* keep transparent */ }
    cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], Math.round((d[3] / 255) * 100) / 100];
  };
  A.fmtColor = (c) => (c[3] >= 1 ? '#' + c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('') : `rgba(${c[0]},${c[1]},${c[2]},${c[3]})`);
  A.over = (top, bot) => {
    const a = top[3] + bot[3] * (1 - top[3]);
    if (a === 0) return [0, 0, 0, 0];
    return [0, 1, 2].map((i) => (top[i] * top[3] + bot[i] * bot[3] * (1 - top[3])) / a).concat(a);
  };
  A.canvasColor = () => {
    const p = document.createElement('div');
    p.style.cssText = 'position:absolute;width:1px;height:1px;background:Canvas;color:CanvasText';
    document.documentElement.appendChild(p);
    const c = A.rgba(getComputedStyle(p).backgroundColor);
    p.remove();
    return c[3] > 0 ? [c[0], c[1], c[2], 1] : [255, 255, 255, 1];
  };
  A.effBg = (el) => {
    const stack = [];
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const c = A.rgba(getComputedStyle(e).backgroundColor);
      if (c[3] > 0) { stack.push(c); if (c[3] >= 0.999) break; }
    }
    let base = A.canvasColor();
    for (let i = stack.length - 1; i >= 0; i--) base = A.over(stack[i], base);
    return base;
  };
  A.lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  A.contrast = (a, b) => { const x = A.lum(a), y = A.lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  A.cumOpacity = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  A.visible = (el) => {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible' || cs.display === 'none') return false;
    if (r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) return false;
    return A.cumOpacity(el) >= 0.05;
  };
  A.box = (r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height });
  A.rect = (el) => A.box(el.getBoundingClientRect());
  A.text = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28);
  A.desc = (el) => {
    if (!el || el.nodeType !== 1) return '?';
    const tag = el.tagName.toLowerCase();
    const cls = (el.getAttribute('class') || '').split(/\s+/).filter((c) => c && !/^(is-|has-|js-)/.test(c))[0];
    let s = el.id ? `${tag}#${el.id}` : cls ? `${tag}.${cls}` : el.getAttribute('data-shell') ? `${tag}[data-shell="${el.getAttribute('data-shell')}"]` : tag;
    let label = A.text(el);
    if (!label || A.has(el, 'icon')) {
      const host = el.closest('[data-shell~="nav-item"],[data-shell~="anchor"],a,button');
      if (host && host !== el) return `${A.has(el, 'icon') ? 'icon' : s} in "${A.text(host)}"`;
    }
    const full = (el.getAttribute('aria-label') || el.textContent || '').trim();
    if (label && full.length <= 28) s += ` "${label}"`;
    return s;
  };
  A.regionOf = (el) => {
    for (const r of ['panel', 'layer', 'nav', 'rail', 'content']) { const c = el.closest(`[data-shell~="${r}"]`); if (c) return r; }
    return 'main';
  };
  const truthy = (v) => v != null && !['false', '0', 'closed', 'off', 'none', 'no'].includes(String(v).toLowerCase());
  A.state = () => {
    const h = A.hook();
    if (h && typeof h.get === 'function') {
      try {
        const s = h.get();
        if (s && typeof s === 'object' && ('collapsed' in s || 'panel' in s)) {
          return { collapsed: !!s.collapsed, panel: typeof s.panel === 'string' ? truthy(s.panel) : !!s.panel, drawer: !!s.drawer, nav: s.nav ?? null, navs: Array.isArray(s.navs) ? s.navs : null, themes: Array.isArray(s.themes) ? s.themes : null, src: 'hook' };
        }
      } catch { /* fall through */ }
    }
    const root = A.root();
    const st = cfg.state || {};
    const collapsed = st.collapsed ? !!document.querySelector(st.collapsed)
      : root.hasAttribute('data-collapsed') ? truthy(root.getAttribute('data-collapsed'))
      : (() => { const n = A.all('nav').concat(A.all('rail')).find(A.visible); return n ? n.getBoundingClientRect().width < 100 : false; })();
    const panel = st.panel ? !!document.querySelector(st.panel)
      : root.hasAttribute('data-panel') ? truthy(root.getAttribute('data-panel'))
      : A.all('panel').some((p) => A.visible(p) && p.getBoundingClientRect().width > 40);
    const drawer = root.hasAttribute('data-drawer') ? truthy(root.getAttribute('data-drawer')) : false;
    return { collapsed, panel, drawer, nav: null, navs: null, themes: null, src: 'dom' };
  };
  A.navSig = () => JSON.stringify(A.all('nav').concat(A.all('rail')).map((n) => (A.visible(n) ? Object.values(A.rect(n)).map((v) => Math.round(v)) : 0)));
  A.inShell = (el) => {
    const root = A.root();
    if (!el || el.nodeType !== 1 || !root.contains(el)) return false;
    const c = A.content();
    if (c && c !== el && c.contains(el)) return false;
    return true;
  };
  A.isFinite = (a) => { try { const t = a.effect && a.effect.getComputedTiming(); return !!t && Number.isFinite(t.endTime); } catch { return false; } };
  A.shellAnims = () => document.getAnimations().filter((a) => a.effect && A.inShell(a.effect.target) && a.playState !== 'finished' && A.isFinite(a));
  A.settle = async (ms = 2500) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      const run = document.getAnimations().filter((a) => (a.playState === 'running' || a.playState === 'pending') && A.isFinite(a));
      if (!run.length) break;
      await Promise.race([Promise.all(run.map((a) => a.finished.catch(() => {}))), A.sleep(Math.max(50, ms - (performance.now() - t0)))]);
    }
    await A.raf(); await A.raf();
  };
  A.unobscured = (el) => {
    if (!A.visible(el)) return false;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === el || el.contains(hit));
  };
  A.pick = (role) => {
    const el = A.all(role).find(A.unobscured);
    if (!el) return null;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, desc: A.desc(el) };
  };

  // ---- recording (L5)
  A.startRec = () => {
    window.__aaEvents = [];
    window.__aaSeen = new WeakSet();
    window.__aaRec = true;
    if (!window.__aaListening) {
      window.__aaListening = true;
      const rec = (e) => { if (window.__aaRec) window.__aaEvents.push({ t: e.target, type: e.type, prop: e.propertyName || e.animationName || '' }); };
      addEventListener('transitionrun', rec, true);
      addEventListener('animationstart', rec, true);
    }
    const poll = () => {
      if (!window.__aaRec) return;
      for (const a of document.getAnimations()) {
        if (window.__aaSeen.has(a)) continue;
        window.__aaSeen.add(a);
        window.__aaEvents.push({ t: a.effect && a.effect.target, type: a.constructor.name, prop: a.transitionProperty || a.animationName || a.id || '' });
      }
      requestAnimationFrame(poll);
    };
    poll();
  };
  A.stopRec = () => { window.__aaRec = false; };
  A.recorded = () => {
    const seen = new Set();
    const out = [];
    for (const e of window.__aaEvents || []) {
      if (!e.t || e.t.nodeType !== 1 || !A.inShell(e.t)) continue;
      const k = A.desc(e.t) + '|' + e.prop;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ desc: A.desc(e.t), prop: e.prop, type: e.type });
    }
    return out;
  };

  // ---- L1
  A.trackSet = () => {
    const c = A.content();
    return [...new Set([...A.all('icon'), ...A.all('anchor')])].filter((el) => !el.closest('[data-shell~="panel"],[data-shell~="layer"]') && !(c && c !== el && c.contains(el)));
  };
  A.centers = (els) => els.map((el) => { if (!A.visible(el)) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; });
  // Shift of an anchor between two samples. An anchor that changes size (a full-width
  // workspace button that becomes a rail square) holds if one edge or its center holds.
  A.shift = (s, p) => {
    const pick = (c) => c.reduce((m, v) => (Math.abs(v) < Math.abs(m) ? v : m));
    const dx = Math.abs(p.w - s.w) > 0.5 ? pick([p.x - s.x, p.l - s.l, p.r - s.r]) : p.x - s.x;
    const dy = Math.abs(p.h - s.h) > 0.5 ? pick([p.y - s.y, p.t - s.t, p.b - s.b]) : p.y - s.y;
    return { dx, dy, d: Math.max(Math.abs(dx), Math.abs(dy)) };
  };
  A.mark = () => { A._els = A.trackSet(); A._start = A.centers(A._els); return A._els.length; };
  A.sample = async () => {
    await A.raf();
    const anims = document.getAnimations().filter((a) => a.playState !== 'finished' && A.isFinite(a));
    anims.forEach((a) => { try { a.pause(); } catch { /* ignore */ } });
    const mids = [];
    if (anims.length) {
      for (const f of [0.25, 0.5, 0.75]) {
        anims.forEach((a) => { try { a.currentTime = f * a.effect.getComputedTiming().endTime; } catch { /* ignore */ } });
        mids.push(A.centers(A._els));
      }
    }
    anims.forEach((a) => { try { a.finish(); } catch { /* ignore */ } });
    await A.settle();
    const end = A.centers(A._els);
    const drifts = [];
    A._els.forEach((el, i) => {
      const s = A._start[i];
      const e = end[i];
      if (!s || !e) return;
      const fin = A.shift(s, e);
      let mid = { d: 0, dx: 0, dy: 0, at: 0 };
      mids.forEach((m, j) => {
        const p = m[i];
        if (!p) return;
        const sh = A.shift(s, p);
        if (sh.d > mid.d) mid = { ...sh, at: [25, 50, 75][j] };
      });
      drifts.push({ desc: A.desc(el), d: Math.max(fin.d, mid.d), end: fin, mid });
    });
    return { tracked: drifts.length, sampled: anims.length > 0, drifts };
  };
  A.boxOf = (el) => {
    const cs = getComputedStyle(el);
    if (A.rgba(cs.backgroundColor)[3] > 0 || cs.boxShadow !== 'none') return A.rect(el);
    for (const p of A.pseudoRects(el)) if (p.bg) return p.rect;
    return A.rect(el);
  };
  A.railItems = () => {
    const items = A.all('nav-item').filter((el) => A.visible(el) && el.closest('[data-shell~="nav"],[data-shell~="rail"]'));
    if (!items.length) return [];
    const cur = items.find(A.isCurrent);
    const out = [items[0]];
    if (cur && cur !== items[0]) out.push(cur);
    return out.map((el) => { el.setAttribute('data-aa-id', 'rail-' + items.indexOf(el)); return { id: 'rail-' + items.indexOf(el), current: el === cur }; });
  };
  A.railMeasure = (id) => {
    const el = document.querySelector(`[data-aa-id="${id}"]`);
    const rail = el.closest('[data-shell~="rail"]') || el.closest('[data-shell~="nav"]');
    const b = A.boxOf(el);
    const rr = rail.getBoundingClientRect();
    const cs = getComputedStyle(rail);
    const inner = { l: rr.left + parseFloat(cs.borderLeftWidth), r: rr.right - parseFloat(cs.borderRightWidth) };
    return { desc: A.desc(el), w: b.w, h: b.h, left: b.l - inner.l, right: inner.r - b.r, railW: rr.width };
  };

  // ---- shadows, outlines, pseudo elements (L2, L3)
  A.splitTop = (s) => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur); return out; };
  A.shadows = (v) => {
    if (!v || v === 'none') return [];
    return A.splitTop(v).map((p) => {
      const m = p.match(/(rgba?\([^)]*\)|hsla?\([^)]*\)|ok(?:lch|lab)\([^)]*\)|(?:lab|lch|hwb)\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8}\b|transparent|currentcolor)/i);
      const color = m ? m[0] : 'black';
      const rest = m ? p.replace(m[0], '') : p;
      const n = (rest.match(/-?[\d.]+(?:px)?/g) || []).map(parseFloat);
      return { color, inset: /\binset\b/.test(rest), x: n[0] || 0, y: n[1] || 0, blur: n[2] || 0, spread: n[3] || 0 };
    });
  };
  A.pseudoRects = (el) => {
    const out = [];
    const cs = getComputedStyle(el);
    if (cs.position === 'static') return out;
    const r = el.getBoundingClientRect();
    for (const p of ['::before', '::after']) {
      const ps = getComputedStyle(el, p);
      if (!ps.content || ps.content === 'none' || ps.content === 'normal' || ps.display === 'none') continue;
      if (ps.position !== 'absolute') continue;
      const L = parseFloat(ps.left), T = parseFloat(ps.top), W = parseFloat(ps.width), H = parseFloat(ps.height);
      if ([L, T, W, H].some(Number.isNaN)) continue;
      const l = r.left + parseFloat(cs.borderLeftWidth) + L;
      const t = r.top + parseFloat(cs.borderTopWidth) + T;
      out.push({ name: p, rect: { l, t, r: l + W, b: t + H, w: W, h: H }, bg: A.rgba(ps.backgroundColor)[3] > 0, style: ps });
    }
    return out;
  };
  const extend = (rect, ext) => ({ l: rect.l - ext.l, t: rect.t - ext.t, r: rect.r + ext.r, b: rect.b + ext.b });
  const paintParts = (rect, style, base) => {
    const parts = [];
    for (const sh of A.shadows(style.boxShadow)) {
      if (sh.inset || A.rgba(sh.color)[3] === 0) continue;
      const e = sh.spread + sh.blur * 0.5; // visible extent: spread plus about one sigma of the blur
      parts.push({ name: `${base}${sh.blur === 0 ? 'ring' : 'shadow'}`, rect: extend(rect, { l: e - sh.x, r: e + sh.x, t: e - sh.y, b: e + sh.y }) });
    }
    if (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) {
      const e = parseFloat(style.outlineWidth) + (parseFloat(style.outlineOffset) || 0);
      parts.push({ name: 'focus ring', rect: extend(rect, { l: e, r: e, t: e, b: e }) });
    }
    return parts;
  };
  A.paint = (el) => {
    const rect = A.rect(el);
    let parts = paintParts(rect, getComputedStyle(el), A.rgba(getComputedStyle(el).backgroundColor)[3] > 0 ? 'pill ' : '');
    for (const p of A.pseudoRects(el)) {
      if (p.bg) parts.push({ name: 'pill', rect: p.rect });
      parts = parts.concat(paintParts(p.rect, p.style, 'pill '));
    }
    return { rect, parts };
  };
  A.clipAncestors = (el) => {
    const out = [];
    for (let a = el.parentElement; a && a !== document.documentElement && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const reasons = [];
      const ox = cs.overflowX !== 'visible', oy = cs.overflowY !== 'visible';
      if (ox || oy) reasons.push(`overflow ${cs.overflowX === cs.overflowY ? cs.overflowX : cs.overflowX + '/' + cs.overflowY}`);
      const cp = cs.clipPath && cs.clipPath !== 'none';
      if (cp) reasons.push('clip-path');
      const cn = /paint|strict|content/.test(cs.contain);
      if (cn) reasons.push('contain paint');
      if (!reasons.length) continue;
      const r = a.getBoundingClientRect();
      const full = cp || cn;
      const box = {
        l: full || ox ? r.left + (cp || cn ? 0 : parseFloat(cs.borderLeftWidth)) : -Infinity,
        r: full || ox ? r.right - (cp || cn ? 0 : parseFloat(cs.borderRightWidth)) : Infinity,
        t: full || oy ? r.top + (cp || cn ? 0 : parseFloat(cs.borderTopWidth)) : -Infinity,
        b: full || oy ? r.bottom - (cp || cn ? 0 : parseFloat(cs.borderBottomWidth)) : Infinity,
      };
      out.push({ a, reasons: reasons.join(', '), box });
    }
    return out;
  };
  A.isCurrent = (el) => {
    const ac = el.getAttribute('aria-current');
    return (ac && ac !== 'false') || el.getAttribute('aria-selected') === 'true' || el.hasAttribute('data-active') || el.classList.contains('active') || el.classList.contains('is-active');
  };
  A.clipTargets = () => {
    const items = A.all('nav-item').filter(A.visible);
    const byParent = new Map();
    for (const el of items) { const p = el.parentElement; if (!byParent.has(p)) byParent.set(p, []); byParent.get(p).push(el); }
    const out = [];
    let g = 0;
    for (const list of byParent.values()) {
      g++;
      const add = (el, pos) => { const id = 'clip-' + out.length; el.setAttribute('data-aa-id', id); out.push({ id, pos, current: A.isCurrent(el) }); };
      add(list[0], list.length === 1 ? `only item in group ${g}` : `first in group ${g}`);
      if (list.length > 1) add(list[list.length - 1], `last in group ${g}`);
      for (const el of list.slice(1, -1)) if (A.isCurrent(el)) add(el, `current in group ${g}`);
    }
    return out;
  };
  A.clipMeasure = (id) => {
    const el = document.querySelector(`[data-aa-id="${id}"]`);
    if (!el || !A.visible(el)) return null;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const { rect, parts } = A.paint(el);
    let worst = null;
    A.clipAncestors(el).forEach((c, idx) => {
      const b = c.box;
      // only judge rings around an element that is itself inside the clip box (not scrolled away)
      if (rect.l < b.l - TOLV || rect.r > b.r + TOLV || rect.t < b.t - TOLV || rect.b > b.b + TOLV) return;
      for (const p of parts) {
        const cut = Math.max(0, b.l - p.rect.l, p.rect.r - b.r, b.t - p.rect.t, p.rect.b - b.b);
        if (cut > (worst ? worst.cut : 0)) {
          worst = { cut, part: p.name, anc: A.desc(c.a), reasons: c.reasons, idx, shot: { l: Math.min(p.rect.l, rect.l) - 3, t: Math.min(p.rect.t, rect.t) - 3, r: Math.max(p.rect.r, rect.r) + 3, b: Math.max(p.rect.b, rect.b) + 3 } };
          c.a.setAttribute('data-aa-clip', id);
        }
      }
    });
    return { desc: A.desc(el), worst };
  };
  const TOLV = 0.5;
  A.neutralize = (id) => {
    const a = document.querySelector(`[data-aa-clip="${id}"]`);
    if (!a) return false;
    a.setAttribute('data-aa-style', a.getAttribute('style') || '');
    a.style.setProperty('overflow', 'visible', 'important');
    a.style.setProperty('clip-path', 'none', 'important');
    a.style.setProperty('contain', 'none', 'important');
    return true;
  };
  A.restore = (id) => {
    const a = document.querySelector(`[data-aa-clip="${id}"]`);
    if (!a) return;
    const s = a.getAttribute('data-aa-style');
    if (s) a.setAttribute('style', s); else a.removeAttribute('style');
    a.removeAttribute('data-aa-style');
  };

  // ---- L2
  A.dividers = () => {
    const root = A.root();
    const c = A.content();
    const regionRoles = ['root', 'nav', 'rail', 'header', 'content', 'panel', 'divider', 'layer'];
    const out = [];
    const els = [root, ...root.querySelectorAll('*')];
    for (const el of els) {
      if (c && c !== el && c.contains(el)) continue;
      if (!A.visible(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const isRegion = regionRoles.some((x) => A.has(el, x));
      const sides = ['top', 'right', 'bottom', 'left'].filter((s) => !['none', 'hidden'].includes(cs[`border-${s}-style`]) && parseFloat(cs[`border-${s}-width`]) > 0);
      if (sides.length && (isRegion || sides.length <= 2)) {
        for (const s of sides) {
          const len = s === 'top' || s === 'bottom' ? r.width : r.height;
          if (!isRegion && len < 40) continue;
          const col = A.rgba(cs[`border-${s}-color`]);
          if (col[3] === 0) continue;
          out.push({ desc: A.desc(el), kind: `border-${s}`, w: parseFloat(cs[`border-${s}-width`]), color: A.fmtColor(col), dark: A.lum(A.effBg(el)) < 0.35 });
        }
      }
      if (isRegion && cs.boxShadow !== 'none') {
        for (const sh of A.shadows(cs.boxShadow)) {
          if (sh.blur !== 0) continue;
          const w = sh.spread > 0 ? sh.spread : sh.y === 0 && sh.x !== 0 ? Math.abs(sh.x) : sh.x === 0 && sh.y !== 0 ? Math.abs(sh.y) : 0;
          const col = A.rgba(sh.color);
          if (w > 0 && w <= 2 && col[3] > 0) out.push({ desc: A.desc(el), kind: sh.inset ? 'inset ring' : 'ring', w, color: A.fmtColor(col), dark: A.lum(A.effBg(el)) < 0.35 });
        }
      }
      const thin = Math.min(r.width, r.height), long = Math.max(r.width, r.height);
      if (A.has(el, 'divider') || (thin > 0 && thin <= 1.01 && long >= 24)) {
        const col = A.rgba(cs.backgroundColor);
        if (col[3] > 0 && thin <= 2) out.push({ desc: A.desc(el), kind: 'fill', w: Math.round(thin * 100) / 100, color: A.fmtColor(col), dark: A.lum(A.effBg(el.parentElement || el)) < 0.35 });
      }
    }
    return out;
  };
  A.headers = () => {
    const c = A.content();
    const panels = A.all('panel').filter(A.visible);
    const overlay = (p) => c && A.visible(c) && (() => { const a = p.getBoundingClientRect(), b = c.getBoundingClientRect(); return Math.min(a.right, b.right) - Math.max(a.left, b.left) > TOLV && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > TOLV; })();
    return A.all('header').filter((h) => A.visible(h) && !h.closest('[data-shell~="layer"]') && !(c && c !== h && c.contains(h)))
      .filter((h) => { const p = h.closest('[data-shell~="panel"]'); return !p || (panels.includes(p) && !overlay(p)); })
      .map((h) => ({ desc: A.desc(h), region: A.regionOf(h), b: h.getBoundingClientRect().bottom, t: h.getBoundingClientRect().top, base: A.textBase(h) }));
  };
  // First visible text in an element: its baseline (from the font's ascent box) and left edge.
  const mcx = document.createElement('canvas').getContext('2d');
  A.firstText = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() && A.visible(n.parentElement) && !n.parentElement.closest('[aria-hidden="true"]') ? 1 : 3) });
    const n = w.nextNode();
    if (!n) return null;
    const rg = document.createRange();
    rg.selectNodeContents(n);
    const r = rg.getBoundingClientRect();
    mcx.font = getComputedStyle(n.parentElement).font;
    return { node: n, text: n.textContent.trim().slice(0, 24), left: r.left, right: r.right, base: r.bottom - mcx.measureText('Hg').fontBoundingBoxDescent };
  };
  A.textBase = (el) => { const t = A.firstText(el); return t ? { text: t.text, y: Math.round(t.base * 100) / 100 } : null; };
  // L3: nav and panel labels that run past their box without an ellipsis.
  A.labelCuts = () => {
    const out = [];
    for (const region of [...A.all('nav'), ...A.all('panel')].filter(A.visible)) {
      const rb = region.getBoundingClientRect();
      const w = document.createTreeWalker(region, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() && A.visible(n.parentElement) ? 1 : 3) });
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const e = n.parentElement;
        if (e.closest('[data-shell~="layer"]')) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        const r = rg.getBoundingClientRect();
        let clip = null;
        for (let a = e; a && a !== region.parentElement; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'hidden' || o === 'clip') { clip = a; break; } }
        const edge = clip ? Math.min(clip.getBoundingClientRect().right - parseFloat(getComputedStyle(clip).paddingRight), rb.right) : rb.right;
        if (r.right <= edge + 1) continue;
        const cs = clip && getComputedStyle(clip);
        if (clip && clip === e && cs.textOverflow === 'ellipsis' && cs.whiteSpace === 'nowrap') continue;
        out.push(`"${n.textContent.trim().slice(0, 24)}" in ${A.desc(region)} cut by ${Math.round(r.right - edge)}px without an ellipsis`);
      }
    }
    return [...new Set(out)];
  };
  // L8: header and tab bar targets on touch widths. A 44px square around the
  // centre must hit the control (padding or a pseudo-element may extend it).
  A.touchTargets = (size) => {
    const out = [];
    let n = 0;
    const els = A.all('header').concat([...document.querySelectorAll('.shl-tabbar, [data-shell~="nav"]')].filter((x) => x.getBoundingClientRect().bottom > innerHeight - 120))
      .flatMap((h) => [...h.querySelectorAll('a[href], button')]).filter((e) => A.visible(e) && !e.closest('[data-shell~="layer"]'));
    for (const e of new Set(els)) {
      const r = e.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = size / 2 - 1;
      // A control covered by an open layer or sheet is not a target right now.
      const top = document.elementFromPoint(cx, cy);
      if (!top || !(top === e || e.contains(top))) continue;
      n++;
      const miss = [[cx - d, cy], [cx + d, cy], [cx, cy - d], [cx, cy + d]].map(([x, y]) => document.elementFromPoint(x, y)).filter((h) => !h || !(h === e || e.contains(h)));
      if (miss.length) out.push(`${A.desc(e)} ${Math.round(r.width)}x${Math.round(r.height)}${miss[0] ? ` (edge hits ${A.desc(miss[0])})` : ''}`);
    }
    return { n, out };
  };
  // D3: the page title does not repeat the current crumb and starts on the rows' text edge.
  A.pageFrame = () => {
    const c = A.content();
    if (!c || !A.visible(c)) return null;
    const head = A.all('header').find((h) => A.visible(h) && !h.closest('[data-shell~="panel"], [data-shell~="nav"]') && !c.contains(h));
    const leafs = (sel) => (head ? [...head.querySelectorAll(sel)].filter((x) => A.visible(x) && x.textContent.trim() && !x.closest('[aria-hidden="true"]')) : []);
    const cur = leafs('[aria-current="page"], [aria-current="location"]')[0] || leafs('h1, h2, [role="heading"]')[0] || leafs('nav li, ol li').pop();
    const h1 = [...c.querySelectorAll('h1, h2, [role="heading"]')].find((x) => A.visible(x) && x.getBoundingClientRect().top < c.getBoundingClientRect().top + 200);
    const t = h1 && A.firstText(h1);
    // Content left edges align to their headline: the first text or icon of the block after the title.
    let next = h1;
    while (next && !next.nextElementSibling && next.parentElement !== c) next = next.parentElement;
    next = next && next.nextElementSibling;
    while (next && !A.visible(next)) next = next.nextElementSibling;
    let first = null;
    if (next) for (const x of [next, ...next.querySelectorAll('*')]) {
      if (!A.visible(x)) continue;
      const media = x.tagName === 'svg' || x.tagName === 'IMG';
      if (!media && ![...x.childNodes].some((k) => k.nodeType === 3 && k.textContent.trim())) continue;
      const ft = media ? { left: x.getBoundingClientRect().left } : A.firstText(x);
      if (ft) { first = { left: ft.left, desc: A.desc(x) }; break; }
    }
    return { crumb: cur ? cur.textContent.trim().replace(/\s+/g, ' ') : null, title: h1 ? h1.textContent.trim().replace(/\s+/g, ' ') : null, titleLeft: t ? t.left : null, row: first };
  };

  // ---- L4
  A.scrollers = () => {
    const out = [];
    const c = A.content();
    for (const el of document.querySelectorAll('body *')) {
      if (!A.visible(el)) continue;
      const cs = getComputedStyle(el);
      const sy = /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
      const sx = /(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1;
      if (!sx && !sy) continue;
      let ok = false, why = '';
      if (A.has(el, 'content')) { ok = !sx; why = sx ? 'content scrolls sideways' : ''; }
      else if (el.hasAttribute('data-shell-scroll')) ok = true;
      else if (el.closest('[data-shell~="header"]')) why = 'a header scrolls';
      else if (el.closest('[data-shell~="nav"],[data-shell~="rail"],[data-shell~="panel"],[data-shell~="layer"]')) ok = true;
      else if (c && c.contains(el)) { ok = !sy; why = 'nested vertical scroller inside content'; }
      else why = 'chrome element scrolls';
      out.push({ desc: A.desc(el), sx, sy, ok, why, isContent: A.has(el, 'content') });
    }
    return out;
  };
  A.pageOverflow = () => {
    const se = document.scrollingElement || document.documentElement;
    const vw = se.clientWidth;
    const offenders = [];
    if (se.scrollWidth > vw + 0.5) {
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        if (cs.position === 'fixed' || cs.display === 'none') continue;
        const r = el.getBoundingClientRect();
        if (r.right <= vw + 0.5 || r.width === 0) continue;
        const p = el.parentElement;
        if (p && p !== document.body && p.getBoundingClientRect().right > vw + 0.5) continue;
        offenders.push(`${A.desc(el)} (${Math.round(r.width)}px wide, right edge ${Math.round(r.right)}px)`);
        if (offenders.length >= 3) break;
      }
    }
    return { scrollWidth: se.scrollWidth, clientWidth: vw, scrollHeight: se.scrollHeight, clientHeight: se.clientHeight, offenders };
  };
  A.headerRects = () => A.all('header').filter((h) => A.visible(h) && !h.closest('[data-shell~="panel"],[data-shell~="layer"]')).map((h) => ({ desc: A.desc(h), ...A.rect(h) }));
  A.scrollContent = (dy) => {
    const c = A.content();
    const se = document.scrollingElement;
    if (c && c.scrollHeight > c.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(c).overflowY)) { const b = c.scrollTop; c.scrollTop += dy; return { owner: 'content', moved: c.scrollTop - b }; }
    const b = se.scrollTop; se.scrollTop += dy; return { owner: 'page', moved: se.scrollTop - b };
  };

  // ---- L6
  A.regions = () => {
    const c = A.content();
    const pick = (role) => A.all(role).filter((el) => A.visible(el) && !(c && c.contains(el)) && !el.contains(c));
    const content = c && A.visible(c) ? A.rect(c) : null;
    return { content, others: ['nav', 'rail', 'panel'].flatMap((r) => pick(r).map((el) => ({ role: r, desc: A.desc(el), ...A.rect(el) }))) };
  };

  // ---- L7
  A.contrastIssues = (min) => {
    const scopes = [...A.all('panel'), ...A.all('layer')].filter(A.visible);
    const out = [];
    let checked = 0;
    for (const scope of scopes) {
      const tw = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        if (!n.textContent.trim()) continue;
        const el = n.parentElement;
        if (!el || !A.visible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1) continue;
        if (el.closest('[disabled],[aria-disabled="true"]')) continue;
        const cs = getComputedStyle(el);
        const bg = A.effBg(el);
        const ink = A.rgba(cs.color);
        ink[3] *= A.cumOpacity(el);
        const fg = A.over(ink, bg);
        const ratio = A.contrast(fg, bg);
        const size = parseFloat(cs.fontSize), weight = parseFloat(cs.fontWeight) || 400;
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        const need = large ? Math.min(3, min) : min;
        checked++;
        if (ratio + 1e-6 < need) out.push({ text: n.textContent.trim().replace(/\s+/g, ' ').slice(0, 24), desc: A.desc(el), region: A.regionOf(el), ratio: Math.round(ratio * 100) / 100, need, fg: A.fmtColor(fg.map((v, i) => (i < 3 ? Math.round(v) : 1))), bg: A.fmtColor(bg.map((v, i) => (i < 3 ? Math.round(v) : 1))) });
      }
    }
    return { scopes: scopes.length, checked, issues: out.sort((a, b) => a.ratio - b.ratio) };
  };

  // ---- L8
  A.landmarks = () => ({
    nav: !!document.querySelector('nav,[role="navigation"]'),
    main: !!document.querySelector('main,[role="main"]'),
    banner: !!document.querySelector('header,[role="banner"],[data-shell~="header"]'),
  });
  A.active = () => {
    const a = document.activeElement;
    if (!a || a === document.body) return { desc: 'body', skip: false };
    const href = a.getAttribute('href') || '';
    return { desc: A.desc(a), skip: (a.tagName === 'A' && href.startsWith('#')) || /skip/i.test(a.textContent || '') };
  };
  A.focusIntoPanel = () => {
    const p = A.all('panel').find(A.visible);
    if (!p) return false;
    if (p.contains(document.activeElement)) return true;
    const f = [...p.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].find(A.visible);
    if (f) { f.focus(); return true; }
    return false;
  };
  A.focusIsToggle = (role) => { const a = document.activeElement; return !!a && !!a.closest(`[data-shell~="${role}"]`); };

  // ---- pixels: decode a PNG screenshot (base64) into RGBA rows
  A.decode = async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    return { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data };
  };
  A.tag = (el) => { if (!el.dataset.aaId) el.dataset.aaId = 'aa' + Math.random().toString(36).slice(2, 9); return el.dataset.aaId; };
  A.byTag = (id) => document.querySelector(`[data-aa-id="${id}"]`);

  // ---- D1: short text in a fixed box (initials, tiles, badges, key chips)
  A.glyphBoxes = () => {
    const root = A.root();
    const per = new Map();
    const out = [];
    for (const el of root.querySelectorAll('*')) {
      if (el.children.length) continue;
      const t = (el.textContent || '').trim();
      if (!t || t.length > 3 || /\s/.test(t)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 10 || r.height < 10 || r.width > 40 || r.height > 40) continue;
      const cs = getComputedStyle(el);
      const bg = A.rgba(cs.backgroundColor);
      const ring = cs.boxShadow && cs.boxShadow !== 'none';
      if (bg[3] < 0.05 && !ring && parseFloat(cs.borderTopWidth) === 0) continue;
      if (!A.unobscured(el)) continue;
      const key = (el.getAttribute('class') || el.tagName) + ':' + t.length;
      const n = per.get(key) || 0;
      if (n >= 3) continue;
      per.set(key, n + 1);
      const fill = A.effBg(el);
      out.push({ id: A.tag(el), desc: `${A.desc(el)} "${t}"`, x: r.left, y: r.top, w: r.width, h: r.height, bg: fill.slice(0, 3), fg: A.rgba(cs.color).slice(0, 3) });
      if (out.length >= 24) break;
    }
    return out;
  };
  A.inkGaps = async ({ b64, bg, fg }) => {
    const { w, h, d } = await A.decode(b64);
    const dist = (i, c) => Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]);
    const full = Math.hypot(fg[0] - bg[0], fg[1] - bg[1], fg[2] - bg[2]);
    if (full < 40) return null;
    // ignore the outer 12% (rings, borders, rounded corners)
    const x0 = Math.floor(w * 0.12), x1 = Math.ceil(w * 0.88), y0 = Math.floor(h * 0.12), y1 = Math.ceil(h * 0.88);
    let top = -1, bot = -1;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (dist((y * w + x) * 4, bg) > full * 0.35) { if (top < 0) top = y; bot = y; break; }
    }
    if (top < 0) return null;
    const s = w / (w / 2); // device pixels per CSS px (2)
    return { top: top / s, bottom: (h - 1 - bot) / s };
  };

  // ---- D2: exactly one current item per navigation
  A.navScopeOf = (el) => el.closest('[data-shell~="rail"]') || el.closest('nav,[role="navigation"],[role="tablist"],[data-shell~="nav"]') || A.root();
  A.navTargets = () => A.all('nav-item').filter((el) => A.unobscured(el) && !el.closest('[data-shell~="layer"]')).map((el) => ({ id: A.tag(el), key: (el.getAttribute('href') || '') + '|' + A.text(el), desc: A.desc(el) }));
  A.currentCounts = () => {
    const by = new Map();
    for (const el of document.querySelectorAll('[aria-current="page"],[aria-current="true"]')) {
      if (!A.visible(el) || el.closest('[data-shell~="layer"]')) continue;
      if (el.closest('ol') && el.closest('nav') && /crumb/i.test(el.closest('nav').getAttribute('aria-label') || '')) continue;
      const sc = A.navScopeOf(el);
      if (!by.has(sc)) by.set(sc, []);
      by.get(sc).push(A.text(el));
    }
    return [...by].filter(([, v]) => v.length > 1).map(([sc, v]) => ({ scope: A.desc(sc), items: v }));
  };

  // ---- L2: hover fills replace adjacent hairlines
  A.rowCandidates = () => {
    const root = A.root();
    const groups = new Map();
    for (const el of root.querySelectorAll('a,button,[role="row"],[role="option"],li,div')) {
      if (!A.unobscured(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 24 || r.height > 72 || r.width < 160) continue;
      const p = el.parentElement;
      if (!p) continue;
      const sig = el.tagName + '.' + (el.getAttribute('class') || '');
      const sib = [...p.children].filter((c) => c.tagName + '.' + (c.getAttribute('class') || '') === sig);
      if (sib.length < 3) continue;
      if (!groups.has(p)) groups.set(p, sib);
    }
    const out = [];
    for (const [, sib] of groups) {
      const vis = sib.filter(A.unobscured);
      const pick = new Set([vis[0], vis[vis.length - 1]]);
      const afterOther = vis.find((s) => s.previousElementSibling && !sib.includes(s.previousElementSibling));
      if (afterOther) pick.add(afterOther);
      for (const el of pick) {
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top < 6 || r.bottom > innerHeight - 6) continue;
        out.push({ id: A.tag(el), desc: A.desc(el), x: r.left, y: r.top, w: r.width, h: r.height, bg: getComputedStyle(el).backgroundColor });
      }
      if (out.length >= 9) break;
    }
    return out;
  };
  A.lineBands = async ({ b64, h, pad }) => {
    const { w, d } = await A.decode(b64);
    const s = 2;
    const rowLum = (y) => {
      const v = [];
      for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; v.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]); }
      v.sort((a, b) => a - b);
      return v[v.length >> 1];
    };
    const fill = rowLum(Math.round((pad + 3) * s));
    const res = [];
    for (const [edge, yc, out] of [['top', pad, pad - 3], ['bottom', pad + h, pad + h + 3]]) {
      const o = rowLum(Math.round(out * s));
      const lo = Math.min(fill, o) - 6, hi = Math.max(fill, o) + 6;
      for (let y = Math.round((yc - 1.5) * s); y <= Math.round((yc + 1.5) * s); y++) {
        const l = rowLum(y);
        if (l < lo || l > hi) { res.push(edge); break; }
      }
    }
    return res;
  };

  // ---- L5: nav edge and content edge while the width changes
  A.navEdge = () => {
    let right = 0;
    for (const n of A.all('nav').concat(A.all('rail'))) {
      const nr = n.getBoundingClientRect();
      const clip = getComputedStyle(n).overflowX !== 'visible';
      for (const el of [n, ...n.children, ...[...n.children].flatMap((c) => [...c.children])]) {
        if (!A.visible(el)) continue;
        const r = el.getBoundingClientRect();
        let rr = r.right;
        if (clip) rr = Math.min(rr, nr.right);
        if (rr > right && r.left < innerWidth) right = rr;
      }
    }
    return Math.max(0, right);
  };
  A.startEdgeRec = () => {
    window.__aaEdge = [];
    window.__aaEdgeOn = true;
    const c = A.content();
    (function f() {
      if (!window.__aaEdgeOn) return;
      const cl = c && A.visible(c) ? c.getBoundingClientRect().left : 0;
      window.__aaEdge.push({ vw: innerWidth, nav: Math.round(A.navEdge() * 10) / 10, content: Math.round(cl * 10) / 10 });
      requestAnimationFrame(f);
    })();
  };
  A.stopEdgeRec = () => { window.__aaEdgeOn = false; return window.__aaEdge || []; };
}

// ---------------------------------------------------------------- node side helpers

const fmt = (n) => String(Math.round(n * 100) / 100);
const px = (n) => `${fmt(n)}px`;

class Env {
  constructor({ browser, url, width, widths, cfg, expect, shots }) {
    Object.assign(this, { browser, url, width, widths: widths || [width], cfg, expect, shots });
    this.height = width <= 480 ? 844 : 900;
  }
  async open({ reducedMotion = 'no-preference', colorScheme = 'light', init, url } = {}) {
    const context = await this.browser.newContext({ viewport: { width: this.width, height: this.height }, deviceScaleFactor: 2, reducedMotion, colorScheme });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    if (init) await page.addInitScript(init.fn, init.arg);
    try {
      await page.goto(url || this.url, { waitUntil: 'load', timeout: 30000 });
    } catch (e) {
      await context.close();
      throw new SetupError(`could not load ${url || this.url}: ${e.message.split('\n')[0]}`);
    }
    await page.waitForTimeout(this.cfg.settleMs ?? 400);
    await page.evaluate(pageHelpers, this.cfg);
    await page.evaluate(() => window.__aa.settle());
    const neutral = await page.evaluate(() => { const c = window.__aa.content(); if (!c || !window.__aa.visible(c)) return null; const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom - 4 }; });
    if (neutral) await page.mouse.move(neutral.x, neutral.y);
    const close = () => context.close().catch(() => {});
    return { page, context, close };
  }
}

class SetupError extends Error {}

const ev = (page, fn, arg) => page.evaluate(fn, arg);
const getState = (page) => ev(page, () => window.__aa.state());
const settle = (page) => ev(page, () => window.__aa.settle());
const hasHook = (page) => ev(page, () => !!window.__aa.hook());

async function clickRole(page, role) {
  const p = await ev(page, (r) => window.__aa.pick(r), role);
  if (!p) return null;
  await page.mouse.click(p.x, p.y);
  return p;
}

async function pressShortcut(page, cfg, key) {
  if (!key) return false;
  await page.keyboard.press(key);
  return true;
}

// Bring the shell to a state. Hook first, then toggles, then configured keys.
async function setState(env, page, want) {
  const keys = Object.keys(want);
  const same = (s) => keys.every((k) => s[k] === want[k]);
  let s = await getState(page);
  if (same(s)) return true;
  if (await hasHook(page)) {
    await ev(page, (w) => window.__shellAudit.set(w), want);
    await settle(page);
    s = await getState(page);
    if (same(s)) return true;
  }
  for (const k of keys) {
    if (s[k] === want[k]) continue;
    const role = k === 'collapsed' ? 'toggle-nav' : k === 'panel' ? 'toggle-panel' : null;
    if (!role) continue;
    if (!(await clickRole(page, role))) await pressShortcut(page, env.cfg, (env.cfg.keys || {})[role]);
    await settle(page);
    s = await getState(page);
  }
  return same(s);
}

// Trigger a state change the way a pointer user would, for motion sampling.
async function trigger(env, page, kind, want) {
  const role = kind === 'collapse' ? 'toggle-nav' : 'toggle-panel';
  if (kind !== 'nav-swap' && (await clickRole(page, role))) return 'pointer';
  if (await hasHook(page)) { await ev(page, (w) => window.__shellAudit.set(w), want); return 'hook'; }
  if (kind !== 'nav-swap' && (await pressShortcut(page, env.cfg, (env.cfg.keys || {})[role]))) return 'key';
  return null;
}

function F(msg) { return { status: 'fail', msg }; }
function P(msg) { return { status: 'pass', msg }; }
function S(msg) { return { status: 'skip', msg }; }

function listMore(items, n = 3) {
  return items.slice(0, n).join('; ') + (items.length > n ? `; and ${items.length - n} more` : '');
}

// ---------------------------------------------------------------- checks

async function checkL1(env) {
  const out = [];
  const { page, close } = await env.open();
  try {
    const st0 = await getState(page);
    const transitions = [
      { kind: 'collapse', label: 'collapse', want: { collapsed: !st0.collapsed }, back: { collapsed: st0.collapsed } },
      { kind: 'panel', label: 'panel toggle', want: { panel: !st0.panel }, back: { panel: st0.panel } },
    ];
    const swapTo = env.cfg.navSwap?.nav ?? (st0.navs && st0.navs.find((n) => n !== st0.nav));
    if (swapTo != null && st0.nav != null) transitions.push({ kind: 'nav-swap', label: 'nav swap', want: { nav: swapTo }, back: { nav: st0.nav } });

    for (const t of transitions) {
      const tracked = await ev(page, () => window.__aa.mark());
      if (!tracked) { out.push(S(`no data-shell="icon" or "anchor" elements outside content and panel`)); break; }
      const how = await trigger(env, page, t.kind, t.want);
      if (!how) { out.push(S(`${t.label}: no toggle, hook or key to drive it`)); continue; }
      const a = await ev(page, () => window.__aa.sample());
      // return trip, still measured against the original positions
      const how2 = await trigger(env, page, t.kind, t.back);
      const b = how2 ? await ev(page, () => window.__aa.sample()) : { drifts: [], sampled: false, tracked: 0 };
      await settle(page);
      const bad = [];
      for (const [res, dir] of [[a, t.label], [b, `${t.label} back`]]) {
        const ax = (v) => (Math.abs(v.dx) >= Math.abs(v.dy) ? `x ${v.dx > 0 ? '+' : ''}${fmt(v.dx)}px` : `y ${v.dy > 0 ? '+' : ''}${fmt(v.dy)}px`);
        for (const d of res.drifts) if (d.d > TOL) {
          const parts = [];
          if (d.end.d > TOL) parts.push(`${ax(d.end)} at rest`);
          if (d.mid.d > TOL && d.mid.d > d.end.d + TOL) parts.push(`${ax(d.mid)} at ${d.mid.at}% of the transition`);
          bad.push(`${d.desc} moves ${parts.join(', ')} on ${dir}`);
        }
      }
      const visibleBoth = Math.max(a.tracked, b.tracked);
      if (bad.length) {
        // one line per distinct element, worst first
        const seen = new Set();
        const uniq = bad.filter((x) => { const k = x.split(' moves ')[0]; if (seen.has(k)) return false; seen.add(k); return true; });
        out.push(F(listMore(uniq)));
      } else if (!visibleBoth) out.push(S(`${t.label}: no anchor visible in both states at this width`));
      else out.push(P(`${t.label}: ${visibleBoth} anchors held${a.sampled || b.sampled ? ' incl. mid-transition' : ''} (${how})`));
    }

    // Rail check: hover and active item in the collapsed rail are square with equal insets.
    const reached = await setState(env, page, { collapsed: true });
    const st = await getState(page);
    if (!reached || !st.collapsed) out.push(S('rail check: could not reach the collapsed state'));
    else {
      const items = await ev(page, () => window.__aa.railItems());
      const railW = items.length ? (await ev(page, (id) => window.__aa.railMeasure(id), items[0].id)).railW : 0;
      if (!items.length || railW > 120) out.push(S('rail check: no rail visible at this width'));
      else {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('DOM.enable');
        await cdp.send('CSS.enable');
        const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
        const bad = [];
        for (const it of items) {
          const modes = it.current ? [['active', []], ['hover', ['hover']]] : [['hover', ['hover']]];
          for (const [name, forced] of modes) {
            const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-aa-id="${it.id}"]` });
            if (forced.length) await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: forced });
            await settle(page);
            const m = await ev(page, (id) => window.__aa.railMeasure(id), it.id);
            if (forced.length) await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
            if (Math.abs(m.w - m.h) > TOL) bad.push(`collapsed rail ${name} item ${m.desc} is ${px(m.w)} x ${px(m.h)}, not square`);
            if (Math.abs(m.left - m.right) > TOL) bad.push(`collapsed rail ${name} item ${m.desc} insets ${px(m.left)} left vs ${px(m.right)} right`);
          }
        }
        await cdp.detach().catch(() => {});
        out.push(bad.length ? F(listMore(bad)) : P('rail items square with equal insets'));
      }
    }
  } finally { await close(); }
  return out;
}

async function checkL2(env) {
  const out = [];
  const { page, close } = await env.open();
  try {
    await setState(env, page, { panel: true });
    const lines = await ev(page, () => window.__aa.dividers());
    const want = env.expect['line-width'];
    if (!lines.length) out.push(S('no divider-like lines found (borders, hairline rings, data-shell="divider")'));
    else {
      const wrong = lines.filter((l) => Math.abs(l.w - want) > 0.01);
      if (wrong.length) {
        const byW = new Map();
        for (const l of wrong) { const k = fmt(l.w); if (!byW.has(k)) byW.set(k, []); byW.get(k).push(`${l.desc} ${l.kind}`); }
        for (const [w, list] of byW) out.push(F(`${list.length} divider${list.length > 1 ? 's are' : ' is'} ${w}px, expected ${want}px: ${listMore(list)}`));
      }
      for (const dark of [false, true]) {
        const grp = lines.filter((l) => l.dark === dark);
        const colors = new Map();
        for (const l of grp) { if (!colors.has(l.color)) colors.set(l.color, []); colors.get(l.color).push(`${l.desc} ${l.kind}`); }
        if (colors.size > 1) out.push(F(`${colors.size} divider colors on ${dark ? 'dark' : 'light'} surfaces: ${[...colors].map(([c, l]) => `${c} (${l[0]}${l.length > 1 ? ` +${l.length - 1}` : ''})`).join(', ')}`));
      }
      if (!out.some((o) => o.status === 'fail')) out.push(P(`${lines.length} lines, ${want}px, one color per surface tone`));
    }
    const hs = await ev(page, () => window.__aa.headers());
    if (hs.length < 2) out.push(S(`header alignment: ${hs.length} pane header visible, need 2`));
    else {
      const bs = hs.map((h) => h.b);
      if (Math.max(...bs) - Math.min(...bs) > TOL) out.push(F(`pane header bottoms differ by ${px(Math.max(...bs) - Math.min(...bs))}: ${hs.map((h) => `${h.region} ${h.desc} at ${px(h.b)}`).join(', ')}`));
      else out.push(P(`${hs.length} pane header bottoms aligned at ${px(bs[0])}`));
      // Adjacent pane headers share the text baseline too, not only the divider.
      const tb = hs.filter((h) => h.base);
      const ys = tb.map((h) => h.base.y);
      if (tb.length > 1 && Math.max(...ys) - Math.min(...ys) > TOL) out.push(F(`pane header text baselines differ by ${px(Math.max(...ys) - Math.min(...ys))}: ${tb.map((h) => `"${h.base.text}" in ${h.region} at ${px(h.base.y)}`).join(', ')}`));
    }
    // A hover fill replaces the hairlines it touches (above, below, under a group header, after the last row).
    await setState(env, page, { panel: false });
    await page.mouse.move(env.width - 2, env.height - 2);
    await page.waitForTimeout(200);
    const rows = await ev(page, () => window.__aa.rowCandidates());
    let tested = 0;
    const lineBad = [];
    for (const r of rows) {
      await page.mouse.move(r.x + r.w * 0.5, r.y + r.h / 2);
      await page.waitForTimeout(320);
      const now = await ev(page, (id) => { const el = window.__aa.byTag(id); return el ? getComputedStyle(el).backgroundColor : null; }, r.id);
      if (!now || now === r.bg) continue;
      tested++;
      const pad = 4;
      const b64 = await shotB64(page, r.x + r.w * 0.3, r.y - pad, r.w * 0.4, r.h + pad * 2);
      const edges = await ev(page, (a) => window.__aa.lineBands(a), { b64, h: r.h, pad });
      if (edges.length) lineBad.push(`a hairline stays on the ${edges.join(' and ')} edge of hovered ${r.desc}`);
    }
    await page.mouse.move(env.width - 2, env.height - 2);
    if (lineBad.length) out.push(F(`hover fill does not replace adjacent hairlines: ${listMore(lineBad)}`));
    else if (tested) out.push(P(`${tested} hovered rows clear of hairlines`));
  } finally { await close(); }
  return out;
}

async function checkL3(env) {
  const out = [];
  const { page, close } = await env.open();
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    let any = false;
    const seen = new Map();
    const labelCuts = new Map();
    for (const [stateName, collapsed] of [['sidebar open', false], ['collapsed', true], ['drawer open', null]]) {
      if (collapsed === null) {
        // narrow widths: the nav lives in a drawer, open it with the toggle
        if (any) break;
        await setState(env, page, { collapsed: false });
        if (!(await clickRole(page, 'toggle-nav'))) { out.push(S('drawer: no visible toggle-nav')); continue; }
        await settle(page);
      } else {
        const ok = await setState(env, page, { collapsed });
        if (!ok) { out.push(S(`${stateName}: state not reachable`)); continue; }
      }
      for (const cut of await ev(page, () => window.__aa.labelCuts())) labelCuts.set(cut, (labelCuts.get(cut) || []).concat(stateName));
      const targets = await ev(page, () => window.__aa.clipTargets());
      if (!targets.length) { if (collapsed !== null && !any) continue; out.push(S(`${stateName}: no visible data-shell="nav-item"`)); continue; }
      any = true;
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
      for (const t of targets) {
        const modes = [['hover', ['hover']], ['focus-visible', ['focus', 'focus-visible']], ['pressed', ['active']]];
        if (t.current) modes.unshift(['current', []]);
        for (const [mode, forced] of modes) {
          const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-aa-id="${t.id}"]` });
          if (!nodeId) continue;
          if (forced.length) await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: forced });
          await settle(page);
          const m = await ev(page, (id) => window.__aa.clipMeasure(id), t.id);
          if (m && m.worst && m.worst.cut > TOL) {
            // confirm with pixels: does removing the clip change what is painted?
            const s = m.worst.shot;
            const vp = page.viewportSize();
            const clip = { x: Math.max(0, s.l), y: Math.max(0, s.t), width: Math.min(vp.width, s.r) - Math.max(0, s.l), height: Math.min(vp.height, s.b) - Math.max(0, s.t) };
            let visible = true;
            if (clip.width > 0 && clip.height > 0) {
              const before = await page.screenshot({ clip });
              await ev(page, (id) => window.__aa.neutralize(id), t.id);
              await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
              const after = await page.screenshot({ clip });
              await ev(page, (id) => window.__aa.restore(id), t.id);
              visible = !before.equals(after);
            }
            const key = `${m.desc} (${t.pos})|${m.worst.part}|${m.worst.anc} (${m.worst.reasons})`;
            if (visible) {
              const g = seen.get(key) || { modes: [], states: [], cut: 0 };
              if (!g.modes.includes(mode)) g.modes.push(mode);
              if (!g.states.includes(stateName)) g.states.push(stateName);
              g.cut = Math.max(g.cut, m.worst.cut);
              seen.set(key, g);
            }
          }
          if (forced.length) await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
        }
      }
    }
    await cdp.detach().catch(() => {});
    for (const [key, g] of seen) {
      const [who, part, anc] = key.split('|');
      out.push(F(`${who} ${part} cut by ${anc} by ${px(g.cut)} (${g.modes.join(', ')}; ${g.states.join(', ')})`));
    }
    if (labelCuts.size) out.push(F(`labels cut without an ellipsis (truncate every nav and drawer label): ${listMore([...labelCuts].map(([k, v]) => `${k} (${[...new Set(v)].join(', ')})`))}`));
    if (any && !out.some((o) => o.status === 'fail')) out.push(P('first, last and current nav items unclipped in hover, focus-visible, pressed; labels truncate'));
  } finally { await close(); }
  return out;
}

async function checkL4(env) {
  const out = [];
  const { page, close } = await env.open();
  try {
    const po = await ev(page, () => window.__aa.pageOverflow());
    if (po.scrollWidth > po.clientWidth + 0.5) out.push(F(`page scrolls horizontally: scrollWidth ${po.scrollWidth}px > ${po.clientWidth}px${po.offenders.length ? `, caused by ${po.offenders.join('; ')}` : ''}`));
    const sc = await ev(page, () => window.__aa.scrollers());
    for (const s of sc.filter((x) => !x.ok)) out.push(F(`${s.desc} scrolls ${s.sx && s.sy ? 'both ways' : s.sy ? 'vertically' : 'horizontally'}: ${s.why}`));
    const contentScrolls = sc.some((x) => x.isContent && x.sy);
    if (contentScrolls && po.scrollHeight > po.clientHeight + 1) out.push(F(`two vertical scroll owners: the page (${po.scrollHeight}px > ${po.clientHeight}px) and the content region`));
    const before = await ev(page, () => window.__aa.headerRects());
    const moved = await ev(page, () => window.__aa.scrollContent(500));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const after = await ev(page, () => window.__aa.headerRects());
    if (!before.length) out.push(S('header stability: no visible data-shell="header"'));
    else if (!moved.moved) out.push(S('header stability: content too short to scroll'));
    else {
      const bad = before.map((h, i) => [h, after[i]]).filter(([a, b]) => !b || Math.abs(a.t - b.t) > TOL || Math.abs(a.l - b.l) > TOL).map(([a, b]) => `${a.desc} moved ${b ? px(b.t - a.t) : 'away'} when the ${moved.owner} scrolled ${fmt(moved.moved)}px`);
      if (bad.length) out.push(F(listMore(bad)));
    }
    if (!out.some((o) => o.status === 'fail')) out.push(P(`${sc.length} scroller${sc.length === 1 ? '' : 's'}, all owned by content, nav or panel${moved.moved ? `; headers still after ${fmt(moved.moved)}px scroll` : ''}`));
  } finally { await close(); }
  return out;
}

function recorderInit(seed) {
  window.__aaEvents = [];
  window.__aaRec = true;
  window.__aaListening = true;
  window.__aaSeen = new WeakSet();
  const rec = (e) => { if (window.__aaRec) window.__aaEvents.push({ t: e.target, type: e.type, prop: e.propertyName || e.animationName || '' }); };
  addEventListener('transitionrun', rec, true);
  addEventListener('animationstart', rec, true);
  const poll = () => {
    if (!window.__aaRec) return;
    if (document.getAnimations) for (const a of document.getAnimations()) {
      if (window.__aaSeen.has(a)) continue;
      window.__aaSeen.add(a);
      window.__aaEvents.push({ t: a.effect && a.effect.target, type: a.constructor.name, prop: a.transitionProperty || a.animationName || a.id || '' });
    }
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
  addEventListener('load', () => setTimeout(() => { window.__aaRec = false; }, 500));
  if (seed && seed.storage) { try { localStorage.setItem(seed.storage.key, seed.storage.value); } catch { /* ignore */ } }
}

function seededUrl(url, seed) {
  if (!seed || !seed.query) return url;
  try {
    const u = new URL(url);
    for (const [k, v] of new URLSearchParams(seed.query)) u.searchParams.set(k, v);
    return u.toString();
  } catch { return url; }
}

async function checkL5(env) {
  const out = [];
  const seed = env.cfg.seed === false ? null : { query: 'collapsed=1', ...(env.cfg.seed || {}) };
  // 1. nothing animates on load or restore (collapsed state seeded)
  {
    const { page, close } = await env.open({ init: { fn: recorderInit, arg: seed }, url: seededUrl(env.url, seed) });
    try {
      await page.waitForFunction(() => window.__aaRec === false, null, { timeout: 5000 }).catch(() => {});
      const evs = await ev(page, () => window.__aa.recorded());
      const st = await getState(page);
      const seedNote = seed ? (st.collapsed ? 'collapsed state seeded' : 'collapsed seed not applied, set "seed" in shell.audit.json') : 'no seed';
      if (evs.length) out.push(F(`${evs.length} shell transition${evs.length > 1 ? 's' : ''} ran on load (${seedNote}): ${listMore(evs.map((e) => `${e.prop || e.type} on ${e.desc}`))}`));
      else out.push(P(`no shell motion on load (${seedNote})`));
    } finally { await close(); }
  }
  // 2. pointer toggles animate, keyboard shortcut is instant
  {
    const { page, close } = await env.open();
    try {
      for (const [role, label] of [['toggle-nav', 'sidebar toggle'], ['toggle-panel', 'panel toggle']]) {
        await ev(page, () => window.__aa.startRec());
        const before = await ev(page, () => window.__aa.navSig() + JSON.stringify(window.__aa.state()));
        const p = await clickRole(page, role);
        if (!p) { out.push(S(`${label}: no visible ${role}`)); await ev(page, () => window.__aa.stopRec()); continue; }
        await page.waitForTimeout(60);
        const live = await ev(page, () => window.__aa.shellAnims().length);
        await page.waitForTimeout(60);
        await ev(page, () => window.__aa.stopRec());
        const rec = await ev(page, () => window.__aa.recorded());
        const after = await ev(page, () => window.__aa.navSig() + JSON.stringify(window.__aa.state()));
        await settle(page);
        if (before === after) out.push(S(`${label}: click on ${p.desc} changed nothing measurable`));
        else if (!live && !rec.length) out.push(F(`${label}: pointer click on ${p.desc} changed the shell with no animation (hard cut)`));
        else out.push(P(`${label}: pointer change animates`));
        await clickRole(page, role).catch(() => {});
        await settle(page);
      }
      const shortcuts = env.cfg.shortcut ? [env.cfg.shortcut] : ['Meta+b', 'Control+b'];
      let done = false;
      for (const key of shortcuts) {
        const s0 = await ev(page, () => window.__aa.navSig() + JSON.stringify(window.__aa.state()));
        await ev(page, () => window.__aa.startRec());
        await page.keyboard.press(key);
        await page.waitForTimeout(30);
        const live = await ev(page, () => window.__aa.shellAnims().map((a) => `${a.transitionProperty || a.animationName || 'animation'} on ${window.__aa.desc(a.effect.target)}`));
        await page.waitForTimeout(90);
        await ev(page, () => window.__aa.stopRec());
        const rec = await ev(page, () => window.__aa.recorded());
        const s1 = await ev(page, () => window.__aa.navSig() + JSON.stringify(window.__aa.state()));
        await settle(page);
        if (s0 === s1) continue;
        done = true;
        const all = [...new Set([...live, ...rec.map((e) => `${e.prop || e.type} on ${e.desc}`)])];
        if (all.length) out.push(F(`keyboard shortcut ${key} animated the shell (should be instant): ${listMore(all)}`));
        else out.push(P(`keyboard shortcut ${key} is instant`));
        await page.keyboard.press(key);
        await settle(page);
        break;
      }
      if (!done) out.push(S(`keyboard shortcut ${shortcuts.join(' / ')} changed nothing (set "shortcut" in shell.audit.json)`));
    } finally { await close(); }
  }
  // 3. reduced motion drops movement
  {
    const { page, close } = await env.open({ reducedMotion: 'reduce' });
    try {
      const moving = [];
      let tried = 0;
      for (const role of ['toggle-nav', 'toggle-panel']) {
        await ev(page, () => window.__aa.startRec());
        const p = await clickRole(page, role);
        if (!p) { await ev(page, () => window.__aa.stopRec()); continue; }
        tried++;
        await page.waitForTimeout(30);
        const m = await ev(page, () => window.__aa.shellAnims().filter((a) => {
          if (a.transitionProperty) return /^(transform|translate|scale|rotate)$/.test(a.transitionProperty);
          try { return a.effect.getKeyframes().some((k) => 'transform' in k || 'translate' in k || 'scale' in k || 'rotate' in k); } catch { return false; }
        }).map((a) => `${a.transitionProperty || a.animationName || 'animation'} on ${window.__aa.desc(a.effect.target)}`));
        await ev(page, () => window.__aa.stopRec());
        moving.push(...m);
        await settle(page);
        await clickRole(page, role).catch(() => {});
        await settle(page);
      }
      if (!tried) out.push(S('reduced motion: no visible toggle'));
      else if (moving.length) out.push(F(`with prefers-reduced-motion: reduce the shell still moves: ${listMore([...new Set(moving)])}`));
      else out.push(P('reduced motion: no transform animation'));
    } finally { await close(); }
  }
  // 4. a breakpoint crossing is one move: resize in small steps to the next audit width and
  //    back; the nav edge never moves against the resize (no flash open) and the content
  //    edge never jumps away from the nav edge.
  const lower = env.widths.filter((w) => w < env.width).sort((a, b) => b - a)[0];
  if (lower) {
    const { page, close } = await env.open();
    try {
      const bad = [];
      for (const [a, b] of [[env.width, lower], [lower, env.width]]) {
        await page.setViewportSize({ width: a, height: env.height });
        await settle(page);
        await page.waitForTimeout(200);
        await ev(page, () => window.__aa.startEdgeRec());
        const step = a > b ? -4 : 4;
        for (let w = a + step; step < 0 ? w > b : w < b; w += step) { await page.setViewportSize({ width: w, height: env.height }); await page.waitForTimeout(16); }
        await page.setViewportSize({ width: b, height: env.height });
        await page.waitForTimeout(700);
        const rec = await ev(page, () => window.__aa.stopEdgeRec());
        const dir = `${a} to ${b}px`;
        const sign = a > b ? -1 : 1;
        let flash = null, jump = null;
        for (let i = 1; i < rec.length; i++) {
          const dn = rec[i].nav - rec[i - 1].nav;
          const dc = rec[i].content - rec[i - 1].content;
          if (!flash && dn * sign < -1) {
            const peak = sign < 0 ? Math.max(...rec.map((r) => r.nav)) : Math.max(...rec.slice(0, i).map((r) => r.nav));
            flash = `${dir}: the nav edge moves against the resize at ${rec[i].vw}px (${px(rec[0].nav)}, then ${px(peak)}, ends at ${px(rec[rec.length - 1].nav)}), an intermediate state flashes`;
          }
          // A jump: the content edge lands in one frame while the nav edge is still travelling
          // (an instant change of both is fine, so is a content edge that animates).
          if (!jump && Math.abs(dc) > 24 && Math.abs(dc - dn) > 24) {
            const next = rec[i + 1];
            const landed = !next || Math.abs(next.content - rec[i].content) <= 4.5;
            const navAfter = rec.slice(i + 1, i + 6).reduce((sum, r, k) => sum + Math.abs(r.nav - rec[i + k].nav), 0);
            if (landed && navAfter > 8) jump = `${dir}: the content edge jumps ${px(Math.abs(dc))} in one frame at ${rec[i].vw}px while the nav edge is still moving (${px(navAfter)} over the next frames)`;
          }
        }
        if (flash) bad.push(flash);
        if (jump) bad.push(jump);
      }
      if (bad.length) out.push(F(`breakpoint crossing is not one move: ${listMore(bad)}`));
      else out.push(P(`crossing ${env.width} to ${lower}px and back is one move`));
    } finally { await close(); }
  }
  return out;
}

async function checkL6(env) {
  const out = [];
  const { page, close } = await env.open();
  const minC = env.expect['min-content'];
  const push = env.expect['push-threshold'];
  try {
    for (const [label, want] of [['panel closed', { panel: false }], ['panel open', { panel: true }]]) {
      const ok = await setState(env, page, want);
      if (!ok) { out.push(S(`${label}: state not reachable`)); continue; }
      const { content, others } = await ev(page, () => window.__aa.regions());
      if (!content) { out.push(S(`${label}: no visible data-shell="content"`)); continue; }
      const need = Math.min(minC, env.width);
      if (content.w + TOL < need) out.push(F(`${label}: content is ${px(content.w)} wide, needs at least ${need}px`));
      for (const o of others) if (o.w > content.w + TOL) out.push(F(`${label}: ${o.role} ${o.desc} is ${px(o.w)}, wider than content ${px(content.w)}`));
      if (want.panel) {
        const panel = others.find((o) => o.role === 'panel');
        if (!panel) out.push(S('panel open: no visible data-shell="panel"'));
        else {
          const ox = Math.min(panel.r, content.r) - Math.max(panel.l, content.l);
          const oy = Math.min(panel.b, content.b) - Math.max(panel.t, content.t);
          const overlaps = ox > TOL && oy > TOL;
          if (env.width >= push && overlaps) out.push(F(`panel overlays content by ${px(ox)} at ${env.width}px, at or above the push threshold ${push}px it must push`));
          if (env.width < push && !overlaps) out.push(F(`panel pushes content at ${env.width}px, below the push threshold ${push}px it must overlay`));
        }
      }
    }
    if (!out.some((o) => o.status === 'fail') && (!out.length || !out.every((o) => o.status === 'skip'))) out.push(P(`content widest and >= ${Math.min(minC, env.width)}px, panel ${env.width >= push ? 'pushes' : 'overlays'}`));
  } finally { await close(); }
  return out;
}

async function checkL7(env) {
  const out = [];
  const min = env.expect.contrast;
  // which themes?
  let themes = env.cfg.themes;
  if (!themes) {
    const { page, close } = await env.open();
    const st = await getState(page).finally(close);
    themes = st.themes ? st.themes.map((t) => ({ name: String(t), hook: { theme: t } })) : [{ name: 'light', colorScheme: 'light' }, { name: 'dark', colorScheme: 'dark' }];
  }
  let checkedAny = false;
  for (const th of themes) {
    const url = th.query ? seededUrl(env.url, { query: th.query }) : env.url;
    const { page, close } = await env.open({ colorScheme: th.colorScheme || 'light', url });
    try {
      if (th.hook) { await ev(page, (w) => window.__shellAudit && window.__shellAudit.set(w), th.hook); await settle(page); }
      if (th.className) { await ev(page, (c) => document.documentElement.classList.add(...c.split(' ')), th.className); await settle(page); }
      if (th.attribute) { await ev(page, (a) => { for (const [k, v] of Object.entries(a)) document.documentElement.setAttribute(k, v); }, th.attribute); await settle(page); }
      await setState(env, page, { panel: true });
      const r = await ev(page, (m) => window.__aa.contrastIssues(m), min);
      if (!r.scopes) { out.push(S(`[${th.name}] no visible panel or layer`)); continue; }
      checkedAny = true;
      if (r.issues.length) out.push(F(`[${th.name}] ${r.issues.length} text node${r.issues.length > 1 ? 's' : ''} below ${min}:1 in panels and layers: ${listMore(r.issues.map((i) => `"${i.text}" (${i.desc} in ${i.region}) ${i.ratio}:1, ${i.fg} on ${i.bg}`))}`));
      else out.push(P(`[${th.name}] ${r.checked} text nodes >= ${min}:1`));
    } finally { await close(); }
  }
  if (!checkedAny && !out.length) out.push(S('no panel or layer roles'));
  return out;
}

async function checkL8(env) {
  const out = [];
  {
    const { page, close } = await env.open();
    try {
      const lm = await ev(page, () => window.__aa.landmarks());
      const missing = Object.entries(lm).filter(([, v]) => !v).map(([k]) => k);
      if (missing.length) out.push(F(`missing landmark${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}`));
      await ev(page, () => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
      await page.keyboard.press('Tab');
      const a = await ev(page, () => window.__aa.active());
      if (!a.skip) out.push(F(`first Tab focuses ${a.desc}, not a skip link`));
    } finally { await close(); }
  }
  // Esc closes the topmost layer and focus returns to the trigger
  {
    const { page, close } = await env.open();
    try {
      const p = await clickRole(page, 'toggle-panel');
      await settle(page);
      const st = await getState(page);
      if (!p) out.push(S('Esc: no visible toggle-panel'));
      else if (!st.panel) out.push(S(`Esc: clicking ${p.desc} did not open the panel`));
      else {
        await ev(page, () => window.__aa.focusIntoPanel());
        await page.keyboard.press('Escape');
        await settle(page);
        const st2 = await getState(page);
        if (st2.panel) out.push(F('Esc did not close the open panel'));
        else if (!(await ev(page, () => window.__aa.focusIsToggle('toggle-panel')))) out.push(F(`after Esc focus is on ${(await ev(page, () => window.__aa.active())).desc}, not the panel toggle`));
      }
    } finally { await close(); }
  }
  // Toggles are excluded from outside-click close: click twice gives open then closed
  for (const [role, label] of [['toggle-panel', 'panel'], ['toggle-nav', 'sidebar']]) {
    const { page, close } = await env.open();
    try {
      const sig = () => ev(page, () => JSON.stringify({ s: window.__aa.state(), n: window.__aa.navSig() }));
      const s0 = await sig();
      const p1 = await clickRole(page, role);
      if (!p1) { out.push(S(`${label} toggle: no visible ${role}`)); continue; }
      await settle(page);
      const s1 = await sig();
      if (s1 === s0) { out.push(S(`${label} toggle: first click changed nothing`)); continue; }
      await page.waitForTimeout(150);
      const p2 = await clickRole(page, role);
      if (!p2) { out.push(S(`${label} toggle: no unobscured ${role} after opening`)); continue; }
      await settle(page);
      const s2 = await sig();
      if (s2 !== s0) out.push(F(`${label} toggle: second click on ${p2.desc} did not restore the first state (outside-click close probably fires on the toggle and the click reopens it; exclude toggles from outside-click close)`));
    } finally { await close(); }
  }
  if (env.width < 560) {
    const { page, close } = await env.open();
    try {
      await settle(page);
      await page.mouse.move(env.width - 2, env.height - 2);
      const t = await ev(page, (s) => window.__aa.touchTargets(s), 44);
      if (t.out.length) out.push(F(`${t.out.length} of ${t.n} header and tab bar targets smaller than 44px: ${listMore(t.out)}`));
    } finally { await close(); }
  }
  if (!out.some((o) => o.status === 'fail')) out.push(P(`landmarks, skip link, Esc and toggles behave${env.width < 560 ? ', 44px touch targets' : ''}`));
  return out;
}

async function takeShots(env) {
  const dir = env.shots;
  fs.mkdirSync(dir, { recursive: true });
  const { page, close } = await env.open();
  try {
    const shots = [['expanded', { collapsed: false, panel: false }], ['collapsed', { collapsed: true, panel: false }], ['panel', { collapsed: false, panel: true }]];
    for (const [name, want] of shots) {
      await setState(env, page, want);
      await page.screenshot({ path: path.join(dir, `${env.width}-${name}.png`) });
    }
  } finally { await close(); }
}

async function shotB64(page, x, y, w, h) {
  const buf = await page.screenshot({ clip: { x, y, width: w, height: h } });
  return buf.toString('base64');
}

// D1: every glyph in a box is centred on its ink: top gap = bottom gap within 0.5px.
async function checkD1(env) {
  const out = [];
  const { page, close } = await env.open();
  try {
    await page.mouse.move(env.width - 2, env.height - 2);
    const boxes = await ev(page, () => window.__aa.glyphBoxes());
    const bad = [];
    let n = 0;
    for (const b of boxes) {
      const b64 = await shotB64(page, b.x, b.y, b.w, b.h);
      const g = await ev(page, (a) => window.__aa.inkGaps(a), { b64, bg: b.bg, fg: b.fg });
      if (!g) continue;
      n++;
      const diff = g.top - g.bottom;
      if (Math.abs(diff) > TOL) bad.push(`${b.desc} ink ${px(Math.abs(diff) / 2)} too ${diff < 0 ? 'high' : 'low'} (${px(g.top)} above, ${px(g.bottom)} below)`);
    }
    if (!n) out.push(S('no short text in a fixed box (initials, tiles, badges, key chips)'));
    else if (bad.length) out.push(F(`${bad.length} of ${n} glyph boxes not centred on their ink: ${listMore(bad)}`));
    else out.push(P(`${n} glyph boxes centred on their ink`));
  } finally { await close(); }
  return out;
}

// D3: the page title does not repeat the current crumb; it starts where the rows' content starts.
async function checkD3(env) {
  const out = [];
  const { page, close } = await env.open();
  try {
    const f = await ev(page, () => window.__aa.pageFrame());
    if (!f || !f.title) out.push(S('no page title in the content (h1, h2 or role heading near the top)'));
    else {
      if (f.crumb && f.crumb.toLowerCase() === f.title.toLowerCase()) out.push(F(`page title "${f.title}" repeats the current crumb in the header: the breadcrumb ends at the parent, or the page has no title`));
      if (f.row && f.titleLeft !== null && Math.abs(f.row.left - f.titleLeft) > TOL) out.push(F(`page title starts at ${px(f.titleLeft)}, the content below it at ${px(f.row.left)} (${f.row.desc}): ${px(Math.abs(f.row.left - f.titleLeft))} off`));
      if (!out.length) out.push(P(`page title "${f.title}" is not a crumb${f.row ? ' and shares the left edge of the content below it' : ''}`));
    }
  } finally { await close(); }
  return out;
}

// D2: exactly one current item per navigation, after visiting every visible nav item.
async function checkD2(env) {
  const out = [];
  let { page, close } = await env.open();
  try {
    const reopen = async () => {
      await page.goto(env.url, { waitUntil: 'load', timeout: 30000 });
      await page.waitForTimeout(env.cfg.settleMs ?? 400);
      await page.evaluate(pageHelpers, env.cfg);
      await settle(page);
    };
    const bad = new Map();
    const record = async (when) => {
      for (const x of await ev(page, () => window.__aa.currentCounts())) {
        const k = `${x.items.length} current items in ${x.scope}: ${x.items.map((t) => `"${t}"`).join(' and ')}`;
        if (!bad.has(k)) bad.set(k, when);
      }
    };
    await record('on load');
    const visited = new Set();
    let clicks = 0, reloads = 0;
    while (clicks < 24) {
      const targets = await ev(page, () => window.__aa.navTargets());
      const t = targets.find((x) => !visited.has(x.key));
      if (!t) break;
      visited.add(t.key);
      const p = await ev(page, (id) => { const el = window.__aa.byTag(id); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, t.id);
      if (!p) continue;
      await page.mouse.click(p.x, p.y);
      clicks++;
      await page.waitForTimeout(80);
      if (!(await page.evaluate(() => !!window.__aa).catch(() => false))) {
        await page.waitForLoadState('load').catch(() => {});
        await page.evaluate(pageHelpers, env.cfg);
      }
      await settle(page);
      await record(`after clicking ${t.desc}`);
      const left = await ev(page, () => window.__aa.navTargets().map((x) => x.key));
      const pending = targets.filter((x) => !visited.has(x.key) && !left.includes(x.key));
      if (pending.length && reloads < 4) { reloads++; await reopen(); }
    }
    if (!clicks) out.push(S('no visible data-shell="nav-item" to visit'));
    else if (bad.size) out.push(F(listMore([...bad].map(([k, w]) => `${k} (${w})`))));
    else out.push(P(`one current item per navigation after visiting ${clicks} items`));
  } finally { await close(); }
  return out;
}

const CHECKS = [['D1', checkD1], ['D2', checkD2], ['L1', checkL1], ['L2', checkL2], ['L3', checkL3], ['L4', checkL4], ['L5', checkL5], ['L6', checkL6], ['L7', checkL7], ['L8', checkL8], ['D3', checkD3]];

// ---------------------------------------------------------------- main

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cfg = loadConfig(args.config);
  const url = resolveUrl(args.url);
  const widths = (args.widths ? args.widths.split(',') : cfg.widths || DEFAULT_WIDTHS).map(Number).filter((n) => n > 0);
  if (!widths.length) usage('no valid widths');
  const expect = { ...DEFAULT_EXPECT, ...(cfg.expect || {}), ...parseExpect(args.expect) };

  const pw = loadPlaywright();
  if (!pw) {
    console.error('app-shells audit: playwright not found. Install it in your project: npm i -D playwright-core && npx playwright install chromium');
    process.exit(2);
  }
  const browser = await launch(pw);
  const results = [];
  const t0 = Date.now();
  try {
    await Promise.all(widths.map(async (width) => {
      const env = new Env({ browser, url, width, widths, cfg, expect, shots: args.shots });
      if (args.shots) await takeShots(env);
      for (const [law, fn] of CHECKS) {
        let findings;
        try { findings = await fn(env); } catch (e) {
          if (e instanceof SetupError) throw e;
          findings = [S(`check crashed: ${e.message.split('\n')[0]}`)];
        }
        const status = findings.some((f) => f.status === 'fail') ? 'fail' : findings.some((f) => f.status === 'pass') ? 'pass' : 'skip';
        results.push({ law, name: LAWS[law], width, status, findings });
      }
    }));
  } catch (e) {
    await browser.close().catch(() => {});
    if (e instanceof SetupError) { console.error(`app-shells audit: ${e.message}`); process.exit(2); }
    throw e;
  }
  await browser.close();

  results.sort((a, b) => a.law.localeCompare(b.law) || b.width - a.width);
  const summary = {
    pass: results.filter((r) => r.status === 'pass').length,
    fail: results.filter((r) => r.status === 'fail').length,
    skipped: results.filter((r) => r.status === 'skip').length,
  };

  if (args.json) {
    console.log(JSON.stringify({ url, widths, expect, results, summary, ms: Date.now() - t0 }, null, 2));
  } else {
    for (const r of results) {
      const tag = `${r.law} ${r.name} @${r.width}`;
      if (r.status === 'fail') for (const f of r.findings.filter((x) => x.status === 'fail')) console.log(`FAIL ${tag}: ${f.msg}`);
      else if (r.status === 'skip') console.log(`SKIP ${tag}: ${r.findings.map((f) => f.msg).join('; ')}`);
      else {
        const skips = r.findings.filter((f) => f.status === 'skip');
        console.log(`PASS ${tag}${skips.length ? ` (skipped: ${skips.map((f) => f.msg).join('; ')})` : ''}`);
      }
    }
    console.log(`app-shells audit: ${summary.pass} pass, ${summary.fail} fail, ${summary.skipped} skipped`);
  }
  process.exit(summary.fail ? 1 : 0);
}

main().catch((e) => { console.error(`app-shells audit: ${e.stack || e.message}`); process.exit(2); });
