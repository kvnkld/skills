/* =========================================================================
   app-shells kit: shell.js

   Behavior for shell.css. No dependencies, no build step.

     const shell = ShellKit.mount(rootEl, options)

   Everything is scoped to the root element, so several shells can live on
   one page. Keyboard shortcuts go to the shell that holds focus, else the
   one last clicked, else the full-page shell ([data-page]).

   Contract (data-shell roles the kit and audits rely on):
     root, nav, rail, header, content, panel, divider, nav-item, icon,
     anchor, toggle-nav, toggle-panel, layer
   Root state: data-collapsed, data-panel, data-drawer, data-nav,
     data-archetype, data-theme, data-ready, data-instant.
   Internal: data-drawer-geo (narrow drawer keeps its open geometry while it
     slides out), data-side-snap (one frame without side transitions).

   Events on the root:
     shell:navigate  { id, prev, page, sub, label }
     shell:crumb     { index, crumb }
     shell:change    { ...state }
     shell:action    { action, el }  (data-action values the kit does not own)
   ========================================================================= */

(function (global) {
  "use strict";

  var ARCHETYPES = ["classic", "inset", "rail", "two-tier", "top-nav", "inspector", "settings", "mobile"];
  var MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || "");
  var TIP_OPEN_DELAY = 400;
  var TIP_LEAVE_GRACE = 80;
  var TIP_WARM_WINDOW = 300;
  var TIP_GAP = 8;
  var SETTLE_MS = 420;

  var instances = [];
  var lastActive = null;
  var seq = 0;

  function afterPaint(fn) {
    requestAnimationFrame(function () {
      requestAnimationFrame(fn);
    });
  }
  function flag(el, name, on) {
    if (!el) return;
    if (on) el.setAttribute(name, "");
    else el.removeAttribute(name);
  }
  function clamp(v, min, max) {
    return Math.min(Math.max(v, min), max);
  }
  function readVar(el, name) {
    return getComputedStyle(el).getPropertyValue(name).trim();
  }
  function isEditable(t) {
    return !!(t && t.closest && t.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']"));
  }
  function visible(el) {
    return !!(el && el.isConnected && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
  }
  function focusables(scope) {
    return Array.prototype.filter.call(
      scope.querySelectorAll("a[href], button:not([disabled]), input, [tabindex]:not([tabindex='-1'])"),
      function (el) {
        return visible(el) && !el.closest("[inert]");
      }
    );
  }
  function modLabel(s) {
    return MAC ? s : s.replace(/⌘/g, "Ctrl");
  }

  /* Give every id inside a cloned shell a suffix and rewrite references. */
  function uniquifyIds(root, suffix) {
    var map = {};
    root.querySelectorAll("[id]").forEach(function (el) {
      map[el.id] = el.id + suffix;
      el.id = map[el.id];
    });
    var attrs = ["aria-controls", "aria-labelledby", "aria-describedby", "aria-activedescendant", "for"];
    root.querySelectorAll("[href^='#'], [aria-controls], [aria-labelledby], [aria-describedby], [aria-activedescendant], [for]").forEach(function (el) {
      attrs.forEach(function (a) {
        var v = el.getAttribute(a);
        if (v) el.setAttribute(a, v.split(/\s+/).map(function (x) { return map[x] || x; }).join(" "));
      });
      if (el.tagName === "A") {
        var h = el.getAttribute("href");
        if (h && h.length > 1 && map[h.slice(1)]) el.setAttribute("href", "#" + map[h.slice(1)]);
      }
    });
  }

  function mount(root, options) {
    if (!root) throw new Error("ShellKit.mount: root element missing");
    if (root.__shell) return root.__shell;
    var opts = Object.assign(
      { persist: true, storageKey: "shell", shortcuts: true, audit: null, landmarks: true, state: null, start: null },
      options || {}
    );

    seq += 1;
    if (seq > 1) uniquifyIds(root, "-" + seq);

    var $ = function (s, el) { return (el || root).querySelector(s); };
    var $$ = function (s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); };

    var viewport = $(".shl-viewport");
    var app = $(".shl-app");
    var side = $(".shl-side");
    var main = $(".shl-main");
    var header = $(".shl-header");
    var content = $(".shl-body");
    var panel = $("[data-shell='panel']");
    var slot = $(".shl-slot");
    var layers = $(".shl-layers");
    var crumbsNav = $(".shl-crumbs");
    var tabbar = $(".shl-tabbar");
    var handle = $(".shl-resize");
    var dialog = $(".shl-dialog");
    var backdrop = $(".shl-backdrop");

    var ready = false;
    var current = null;
    var lastAppId = null;
    var lastLevel = null;
    var triggers = { panel: null, drawer: null, dialog: null };
    var menuOpen = null;
    var api = {};

    /* ---- storage ---------------------------------------------------- */
    function store(key, value) {
      if (!opts.persist) return;
      try { localStorage.setItem(opts.storageKey + ":" + key, value); } catch (e) { /* private mode */ }
    }
    function recall(key) {
      if (!opts.persist) return null;
      try { return localStorage.getItem(opts.storageKey + ":" + key); } catch (e) { return null; }
    }

    /* ---- state readers ---------------------------------------------- */
    function level() {
      return readVar(app, "--shl-level") || "wide";
    }
    function panelMode() {
      return readVar(app, "--shl-panel-mode") || "overlay";
    }
    function has(name) {
      return root.hasAttribute(name);
    }
    function archetype() {
      return root.dataset.archetype || "classic";
    }
    function isTwoTier() {
      return archetype() === "two-tier";
    }
    function get() {
      return {
        archetype: archetype(),
        theme: root.dataset.theme === "dark" ? "dark" : "light",
        collapsed: has("data-collapsed") && archetype() !== "top-nav",
        panel: has("data-panel"),
        drawer: has("data-drawer"),
        nav: root.dataset.nav === "settings" ? "settings" : "app",
        level: level(),
        panelMode: panelMode(),
        page: current,
        ready: ready,
        width: viewport.clientWidth
      };
    }
    function emit(type, detail) {
      root.dispatchEvent(new CustomEvent(type, { detail: detail, bubbles: true }));
    }
    function emitChange() {
      emit("shell:change", get());
    }

    /* Keyboard-triggered changes skip motion for one frame. */
    function instantFrame() {
      root.setAttribute("data-instant", "");
      afterPaint(function () {
        root.removeAttribute("data-instant");
      });
    }
    function animating() {
      return ready && !has("data-instant");
    }
    function restoreFocus(el) {
      if (el && el.isConnected && visible(el) && !el.closest("[inert]")) el.focus({ preventScroll: true });
    }

    /* ---- views and navigation --------------------------------------- */
    function views() {
      return $$(".shl-view");
    }
    function eligible(v) {
      var kind = v.dataset.view;
      if (kind === "settings") return true;
      return isTwoTier() ? kind === "area" : kind === "app";
    }
    function sel(id) {
      return "[data-nav-id='" + String(id).replace(/'/g, "\\'") + "']";
    }
    function resolve(id) {
      var child = root.querySelector("[data-nav-id^='" + id + ":'][data-default]");
      return child ? child.dataset.navId : id;
    }
    function ownerView(id) {
      var vs = views().filter(eligible);
      /* The view whose main list holds the id owns it; shortcuts in another
         view's footer (Invite people -> settings:members) do not. */
      var listed = vs.filter(function (v) { return v.querySelector(".shl-slide " + sel(id)); })[0];
      if (listed) return listed;
      var exact = vs.filter(function (v) { return v.querySelector(sel(id)); })[0];
      if (exact) return exact;
      return vs.filter(function (v) {
        return $$("[data-nav-id]", v).some(function (i) { return id.indexOf(i.dataset.navId + ":") === 0; });
      })[0] || null;
    }
    function labelOf(el) {
      if (!el) return "";
      if (el.dataset.crumb) return el.dataset.crumb;
      if (el.dataset.label) return el.dataset.label;
      var l = el.querySelector(".shl-label");
      return (l ? l.textContent : el.textContent).trim();
    }
    function labelFor(id, view) {
      var el = (view && view.querySelector(sel(id))) || root.querySelector(".shl-view " + sel(id));
      if (!el && view) {
        el = $$("[data-nav-id]", view).filter(function (i) { return id.indexOf(i.dataset.navId + ":") === 0; })[0];
      }
      return labelOf(el || root.querySelector(sel(id)));
    }
    function areaIndex(id) {
      if (!id) return -1;
      var base = id.split(":")[0];
      var rail = $$(".shl-rail [data-nav-id]").map(function (i) { return i.dataset.navId; });
      return rail.indexOf(base);
    }
    /* Exactly one current item per navigation: within each scope only the
       closest match wins (an exact id beats a parent id), so "Settings" and
       "Invite people" are never current together. */
    function navScope(el) {
      return el.closest(".shl-rail, .shl-view, .shl-tabbar, .shl-tabs, .shl-header, .shl-menu, .shl-panel") || root;
    }
    function matchScore(nid) {
      if (!current) return 0;
      if (current === nid) return 1e6;
      return current.indexOf(nid + ":") === 0 ? nid.length : 0;
    }
    function markCurrent() {
      var items = $$("[data-nav-id]").filter(function (el) { return !el.closest(".shl-dialog"); });
      var best = new Map();
      items.forEach(function (el) {
        var sc = navScope(el);
        var m = matchScore(el.dataset.navId);
        if (m > (best.get(sc) || 0)) best.set(sc, m);
      });
      $$("[data-nav-id]").forEach(function (el) {
        var m = el.closest(".shl-dialog") ? 0 : matchScore(el.dataset.navId);
        if (m > 0 && m === best.get(navScope(el))) el.setAttribute("aria-current", "page");
        else el.removeAttribute("aria-current");
      });
    }
    function activateView(next, dir) {
      var prev = $(".shl-view[data-active]");
      if (!next || next === prev) {
        syncInert();
        return;
      }
      var slideOf = function (v) { return v.querySelector(".shl-slide"); };
      if (animating() && dir) {
        var s = slideOf(next);
        next.style.transition = "none";
        if (s) s.style.transition = "none";
        next.dataset.pos = dir > 0 ? "after" : "before";
        void next.offsetWidth;
        next.style.transition = "";
        if (s) s.style.transition = "";
      }
      next.removeAttribute("data-pos");
      next.setAttribute("data-active", "");
      if (prev) {
        prev.removeAttribute("data-active");
        if (dir && animating()) prev.dataset.pos = dir > 0 ? "before" : "after";
        else prev.removeAttribute("data-pos");
      }
      syncInert();
    }
    function navigate(id, o) {
      o = o || {};
      if (!id) return;
      id = resolve(id);
      var view = ownerView(id);
      if (!view) return;
      var prev = current;
      var toSettings = view.dataset.view === "settings";
      var wasSettings = root.dataset.nav === "settings";
      var dir = 0;
      if (toSettings !== wasSettings) dir = toSettings ? 1 : -1;
      else if (isTwoTier() && prev) dir = Math.sign(areaIndex(id) - areaIndex(prev));
      current = id;
      if (!toSettings) lastAppId = id;
      if (toSettings) root.dataset.nav = "settings";
      else delete root.dataset.nav;
      activateView(view, dir);
      markCurrent();
      var label = labelFor(id, view);
      // Settings pages sit under a "Settings" parent crumb, so a titled page can end the trail there.
      var trail = toSettings ? [{ id: "settings", label: "Settings" }, { id: id, label: label }] : [{ id: id, label: label }];
      if (!o.keepCrumbs) crumbs.set(trail, { swap: !o.initial });
      positionPill();
      if (has("data-drawer") && o.source) setDrawer(false);
      if (prev !== id || o.initial) {
        emit("shell:navigate", { id: id, prev: prev, page: id.split(":")[0], sub: id.split(":")[1] || null, label: label, initial: !!o.initial });
      }
      emitChange();
    }
    function setNav(nav) {
      if (nav === "settings") {
        if (root.dataset.nav !== "settings") navigate("settings");
      } else if (root.dataset.nav === "settings") {
        navigate(lastAppId || firstAppId());
      }
    }
    function firstAppId() {
      var v = views().filter(function (x) { return eligible(x) && x.dataset.view !== "settings"; })[0];
      var item = v && v.querySelector("[data-nav-id]");
      return item ? item.dataset.navId : null;
    }

    /* ---- breadcrumbs -------------------------------------------------- */
    var crumbs = {
      list: [],
      ol: function () { return crumbsNav ? crumbsNav.querySelector("ol") : null; },
      live: function () {
        var ol = this.ol();
        return ol ? Array.prototype.filter.call(ol.children, function (li) { return !li.hasAttribute("data-leave"); }) : [];
      },
      make: function (c, index) {
        var li = document.createElement("li");
        li.className = "shl-crumb";
        if (index > 0) {
          var sep = document.createElement("span");
          sep.className = "shl-crumb-sep";
          sep.setAttribute("aria-hidden", "true");
          sep.textContent = "/";
          li.appendChild(sep);
        }
        var b = document.createElement("button");
        b.type = "button";
        b.className = "shl-crumb-item";
        var t = document.createElement("span");
        t.textContent = c.label;
        b.appendChild(t);
        li.appendChild(b);
        return li;
      },
      finish: function () {
        var lis = this.live();
        lis.forEach(function (li, i) {
          var b = li.querySelector(".shl-crumb-item");
          if (i === lis.length - 1) {
            b.setAttribute("aria-current", "page");
            b.tabIndex = -1;
          } else {
            b.removeAttribute("aria-current");
            b.removeAttribute("tabindex");
          }
        });
        if (crumbsNav) crumbsNav.dataset.depth = String(this.list.length);
      },
      set: function (list, o) {
        var ol = this.ol();
        if (!ol) return;
        o = o || {};
        var lis = this.live();
        if (o.swap && lis.length === 1 && list.length === 1 && this.list.length === 1) {
          swapText(lis[0].querySelector(".shl-crumb-item"), list[0].label);
          this.list = list.slice();
          this.finish();
          return;
        }
        ol.textContent = "";
        var self = this;
        list.forEach(function (c, i) { ol.appendChild(self.make(c, i)); });
        this.list = list.slice();
        this.finish();
      },
      push: function (c) {
        var ol = this.ol();
        if (!ol) return;
        var li = this.make(c, this.list.length);
        var anim = animating();
        if (anim) li.setAttribute("data-enter", "");
        ol.appendChild(li);
        this.list.push(c);
        this.finish();
        if (anim) {
          void li.offsetWidth;
          requestAnimationFrame(function () { li.removeAttribute("data-enter"); });
        }
      },
      popTo: function (index) {
        var lis = this.live();
        var anim = animating();
        lis.slice(index + 1).forEach(function (li) {
          if (anim) {
            li.setAttribute("data-leave", "");
            setTimeout(function () { li.remove(); }, 170);
          } else li.remove();
        });
        this.list = this.list.slice(0, index + 1);
        this.finish();
      }
    };
    function swapText(btn, text) {
      if (!btn) return;
      var old = btn.querySelector("span:not([data-out])");
      if (old && old.textContent === text) return;
      var s = document.createElement("span");
      s.textContent = text;
      if (!animating()) {
        btn.textContent = "";
        btn.appendChild(s);
        return;
      }
      s.setAttribute("data-in", "");
      btn.appendChild(s);
      if (old) {
        old.setAttribute("data-out", "");
        setTimeout(function () { old.remove(); }, 170);
      }
      void s.offsetWidth;
      requestAnimationFrame(function () { s.removeAttribute("data-in"); });
    }
    function crumbClick(index) {
      if (index < 0 || index >= crumbs.list.length - 1) return;
      var c = crumbs.list[index];
      crumbs.popTo(index);
      emit("shell:crumb", { index: index, crumb: c });
    }

    /* ---- collapse, drawer, panel ------------------------------------ */
    function setCollapsed(on, o) {
      o = o || {};
      on = !!on;
      if (archetype() === "top-nav") on = false; /* no sidebar to collapse */
      if (on === has("data-collapsed")) return;
      if (o.instant) instantFrame();
      flag(root, "data-collapsed", on);
      if (o.persist !== false && archetype() !== "rail") store("collapsed", on ? "1" : "0");
      hideTip(true);
      syncInert();
      updateToggles();
      emitChange();
    }
    /* Narrow drawer geometry. Closed, the side keeps the rail geometry
       off screen, so crossing from the rail to the drawer level is one
       move (the rail slides out). Opening snaps to the open geometry while
       still off screen, then slides in; closing slides out first and snaps
       back to the rail geometry once hidden. */
    var geoT = 0;
    function snapSide(fn) {
      root.setAttribute("data-side-snap", "");
      fn();
      void side.offsetWidth;
      root.removeAttribute("data-side-snap");
    }
    function setGeo(on) {
      clearTimeout(geoT);
      if (on === has("data-drawer-geo")) return;
      snapSide(function () { flag(root, "data-drawer-geo", on); });
    }
    function durMs(name) {
      var v = readVar(root, name);
      return v.indexOf("ms") > 0 ? parseFloat(v) : parseFloat(v) * 1000 || 0;
    }
    function setDrawer(on, o) {
      o = o || {};
      on = !!on;
      var lv = level();
      if (lv === "wide") on = false;
      if (on === has("data-drawer")) return;
      if (o.instant) instantFrame();
      if (on) triggers.drawer = o.trigger || document.activeElement;
      var modal = lv === "narrow" || lv === "phone";
      if (on && modal) setGeo(true);
      flag(root, "data-drawer", on);
      if (!on) {
        clearTimeout(geoT);
        if (!animating()) setGeo(false);
        else geoT = setTimeout(function () { if (!has("data-drawer")) setGeo(false); }, durMs("--shell-dur-collapse") + 60);
      }
      hideTip(true);
      syncInert();
      updateToggles();
      if (on && (lv === "narrow" || lv === "phone" || o.focus)) {
        var view = $(".shl-view[data-active]");
        var target = (view && view.querySelector("[aria-current='page']")) || (view && focusables(view)[0]);
        if (target) target.focus({ preventScroll: true });
      }
      if (!on && side.contains(document.activeElement)) restoreFocus(triggers.drawer);
      emitChange();
    }
    function toggleNav(o) {
      o = o || {};
      var lv = level();
      var arch = archetype();
      if (lv === "wide") {
        if (arch === "top-nav") return;
        setCollapsed(!has("data-collapsed"), o);
      } else {
        if (arch === "top-nav" && lv === "medium") return;
        setDrawer(!has("data-drawer"), o);
      }
    }
    function setPanel(on, o) {
      o = o || {};
      on = !!on;
      if (on === has("data-panel")) return;
      if (o.instant) instantFrame();
      if (on) triggers.panel = o.trigger || document.activeElement;
      var hadFocus = panel && panel.contains(document.activeElement);
      flag(root, "data-panel", on);
      syncInert();
      updateToggles();
      if (!on && hadFocus) restoreFocus(triggers.panel);
      emitChange();
    }
    /* A structural switch never shows an intermediate layout: the frame of
       the switch is instant, then motion resumes. */
    function setArchetype(a) {
      if (ARCHETYPES.indexOf(a) < 0 || a === archetype()) return;
      instantFrame();
      closeMenu();
      hideTip(true);
      root.dataset.archetype = a;
      if (has("data-drawer")) flag(root, "data-drawer", false);
      clearTimeout(geoT);
      flag(root, "data-drawer-geo", false);
      if (current) {
        var view = ownerView(current);
        if (view) activateView(view, 0);
        markCurrent();
        var label = labelFor(current, view);
        if (crumbs.list.length === 1 && crumbs.list[0].label !== label) crumbs.set([{ id: current, label: label }], { swap: true });
      }
      syncInert();
      updateToggles();
      positionPill(true);
      clampInspector();
      emitChange();
    }
    function setTheme(t) {
      if (t === "dark") root.dataset.theme = "dark";
      else root.dataset.theme = "light";
      emitChange();
    }

    function syncInert() {
      var lv = level();
      var drawer = has("data-drawer");
      views().forEach(function (v) { v.inert = !v.hasAttribute("data-active"); });
      if (panel) panel.inert = !has("data-panel");
      var modal = drawer && (lv === "narrow" || lv === "phone");
      if (main) main.inert = modal;
      if (tabbar) tabbar.inert = modal;
      var hiddenSide =
        ((lv === "narrow" || lv === "phone") && !drawer) ||
        (archetype() === "top-nav" && (lv === "wide" || lv === "medium"));
      if (side) side.inert = hiddenSide;
      var rail = parseFloat(readVar(app, "--shl-rail")) >= 1;
      $$(".shl-navbox .shl-group-label").forEach(function (b) {
        b.tabIndex = rail ? -1 : 0;
        b.style.pointerEvents = rail ? "none" : "";
        if (rail) b.setAttribute("aria-hidden", "true");
        else b.removeAttribute("aria-hidden");
      });
    }
    function updateToggles() {
      var lv = level();
      var wide = lv === "wide";
      var expanded = wide ? !has("data-collapsed") : has("data-drawer");
      var label = wide
        ? has("data-collapsed") ? "Expand sidebar" : "Collapse sidebar"
        : has("data-drawer") ? "Close navigation" : "Open navigation";
      $$("[data-shell='toggle-nav']").forEach(function (b) {
        b.setAttribute("aria-expanded", String(expanded));
        if (side && side.id) b.setAttribute("aria-controls", side.id);
        if (!b.classList.contains("shl-tabbar-item")) {
          b.setAttribute("aria-label", label);
          b.dataset.tip = label;
        }
      });
      var open = has("data-panel");
      $$("[data-shell='toggle-panel']").forEach(function (b) {
        b.setAttribute("aria-expanded", String(open));
        if (panel && panel.id) b.setAttribute("aria-controls", panel.id);
        var l = open ? "Hide details" : "Show details";
        b.setAttribute("aria-label", l);
        b.dataset.tip = l;
      });
    }

    /* ---- tooltip: one instance, glides between triggers --------------- */
    var tip = document.createElement("div");
    tip.className = "shl-tip";
    tip.setAttribute("data-shell", "layer");
    tip.setAttribute("aria-hidden", "true");
    var tipInner = document.createElement("div");
    tipInner.className = "shl-tip-inner";
    tip.appendChild(tipInner);
    if (layers) layers.appendChild(tip);
    var tipUp = false;
    var tipSide = null;
    var tipEl = null;
    var tipOpenT = 0;
    var tipCloseT = 0;
    var tipClosedAt = -1e9;

    function tipEnabled(el) {
      if (el.hasAttribute("data-tip-always")) return true;
      return parseFloat(getComputedStyle(el).getPropertyValue("--shl-rail")) >= 1;
    }
    function tipSideOf(el) {
      return el.dataset.tipSide || (side && side.contains(el) ? "right" : "bottom");
    }
    function tipFill(el) {
      tipInner.textContent = "";
      tipInner.appendChild(document.createTextNode(el.dataset.tip || el.getAttribute("aria-label") || ""));
      if (el.dataset.tipKbd) {
        var wrap = document.createElement("span");
        wrap.style.display = "inline-flex";
        wrap.style.gap = "2px";
        modLabel(el.dataset.tipKbd).split(" ").forEach(function (k) {
          var kb = document.createElement("kbd");
          kb.className = "shl-kbd";
          kb.textContent = k;
          wrap.appendChild(kb);
        });
        tipInner.appendChild(wrap);
      }
    }
    function tipPlace(el, s) {
      tipFill(el);
      tip.dataset.side = s;
      var w = tipInner.offsetWidth;
      var h = tipInner.offsetHeight;
      var vr = viewport.getBoundingClientRect();
      var r = el.getBoundingClientRect();
      var x;
      var y;
      if (s === "right") {
        x = r.right - vr.left + TIP_GAP;
        y = r.top - vr.top + r.height / 2 - h / 2;
      } else {
        x = r.left - vr.left + r.width / 2 - w / 2;
        y = r.bottom - vr.top + TIP_GAP;
      }
      x = clamp(x, 4, vr.width - w - 4);
      y = clamp(y, 4, vr.height - h - 4);
      tip.style.width = w + "px";
      tip.style.translate = Math.round(x) + "px " + Math.round(y) + "px";
    }
    function tipFresh(el, s) {
      tip.setAttribute("data-hold", "");
      tip.removeAttribute("data-up");
      tipPlace(el, s);
      tipUp = true;
      tipSide = s;
      afterPaint(function () {
        if (!tipUp) return;
        tip.removeAttribute("data-hold");
        tip.setAttribute("data-up", "");
      });
    }
    function showTip(el, immediate) {
      clearTimeout(tipOpenT);
      clearTimeout(tipCloseT);
      if (!tipEnabled(el)) {
        hideTip(true);
        return;
      }
      var s = tipSideOf(el);
      if (tipUp && tipSide === s) {
        tipPlace(el, s); // glide
        return;
      }
      var warm = performance.now() - tipClosedAt < TIP_WARM_WINDOW;
      if (immediate || warm) tipFresh(el, s);
      else tipOpenT = setTimeout(function () { tipFresh(el, s); }, TIP_OPEN_DELAY);
    }
    function hideTip(now) {
      clearTimeout(tipOpenT);
      clearTimeout(tipCloseT);
      var close = function () {
        if (tipUp) tipClosedAt = performance.now();
        tipUp = false;
        tip.removeAttribute("data-up");
      };
      if (now) close();
      else tipCloseT = setTimeout(close, TIP_LEAVE_GRACE);
    }

    /* ---- menus ------------------------------------------------------ */
    function menuItems(menu) {
      return $$("[role='menuitem']", menu);
    }
    function openMenu(menu, trigger, viaKey) {
      if (!menu) return;
      closeMenu();
      hideTip(true);
      var vr = viewport.getBoundingClientRect();
      var r = trigger.getBoundingClientRect();
      var x;
      var y;
      if (r.width < 100 && side && side.contains(trigger)) {
        x = r.right - vr.left + 6;
        y = r.top - vr.top;
      } else {
        x = r.left - vr.left;
        y = r.bottom - vr.top + 6;
      }
      menu.inert = false;
      menu.style.left = "0px";
      menu.style.top = "0px";
      var mw = menu.offsetWidth;
      var mh = menu.offsetHeight;
      menu.style.left = clamp(x, 6, vr.width - mw - 6) + "px";
      menu.style.top = clamp(y, 6, vr.height - mh - 6) + "px";
      menu.setAttribute("data-open", "");
      trigger.setAttribute("aria-expanded", "true");
      menuOpen = { menu: menu, trigger: trigger };
      if (viaKey) {
        var first = menuItems(menu)[0];
        if (first) first.focus({ preventScroll: true });
      }
    }
    function closeMenu(restore) {
      if (!menuOpen) return;
      var m = menuOpen;
      menuOpen = null;
      var hadFocus = m.menu.contains(document.activeElement);
      m.menu.removeAttribute("data-open");
      m.menu.inert = true;
      m.trigger.setAttribute("aria-expanded", "false");
      if (restore || hadFocus) restoreFocus(m.trigger);
    }

    /* ---- search dialog ---------------------------------------------- */
    var dialogInput = dialog ? $("input", dialog) : null;
    var dialogList = dialog ? $(".shl-dialog-list", dialog) : null;
    var dialogItems = [];
    var dialogIndex = 0;
    function dialogOpen() {
      return !!(dialog && dialog.hasAttribute("data-open"));
    }
    function collectDestinations() {
      var seen = {};
      var out = [];
      views().filter(eligible).forEach(function (v) {
        var group = v.dataset.view === "settings" ? "Settings" : "Go to";
        $$(".shl-slide [data-nav-id]", v).forEach(function (el) {
          var id = el.dataset.navId;
          if (seen[id]) return;
          seen[id] = true;
          out.push({ id: id, label: labelOf(el).replace(/^All /, ""), text: (el.querySelector(".shl-label") || el).textContent.trim(), group: group, icon: el.querySelector(".shl-ico, .shl-tile") });
        });
      });
      return out;
    }
    function renderDialog(q) {
      if (!dialogList) return;
      q = (q || "").trim().toLowerCase();
      var all = collectDestinations();
      dialogItems = all.filter(function (d) { return !q || d.text.toLowerCase().indexOf(q) >= 0 || d.label.toLowerCase().indexOf(q) >= 0; });
      dialogIndex = 0;
      dialogList.textContent = "";
      var lastGroup = null;
      var listId = dialogList.id || "shl-dialog-list";
      dialogItems.forEach(function (d, i) {
        if (d.group !== lastGroup) {
          var g = document.createElement("li");
          g.className = "shl-dialog-group";
          g.setAttribute("role", "presentation");
          g.textContent = d.group;
          dialogList.appendChild(g);
          lastGroup = d.group;
        }
        var li = document.createElement("li");
        li.className = "shl-dialog-item";
        li.id = listId + "-" + i;
        li.setAttribute("role", "option");
        li.dataset.target = d.id;
        if (d.icon) li.appendChild(d.icon.cloneNode(true));
        var t = document.createElement("span");
        t.textContent = d.text;
        li.appendChild(t);
        dialogList.appendChild(li);
      });
      if (!dialogItems.length) {
        var e = document.createElement("li");
        e.className = "shl-dialog-empty";
        e.setAttribute("role", "presentation");
        e.textContent = "No matches. Try a page or setting name.";
        dialogList.appendChild(e);
      }
      highlight(0);
    }
    function highlight(i) {
      var opts2 = $$(".shl-dialog-item", dialogList);
      if (!opts2.length) {
        dialogInput.removeAttribute("aria-activedescendant");
        return;
      }
      dialogIndex = (i + opts2.length) % opts2.length;
      opts2.forEach(function (li, k) { li.setAttribute("aria-selected", String(k === dialogIndex)); });
      dialogInput.setAttribute("aria-activedescendant", opts2[dialogIndex].id);
      opts2[dialogIndex].scrollIntoView({ block: "nearest" });
    }
    function openSearch(viaKey, trigger) {
      if (!dialog) return;
      if (viaKey) instantFrame();
      closeMenu();
      hideTip(true);
      if (has("data-drawer") && (level() === "narrow" || level() === "phone")) setDrawer(false, { instant: true });
      triggers.dialog = trigger || document.activeElement;
      dialog.inert = false;
      dialog.setAttribute("data-open", "");
      if (backdrop) backdrop.setAttribute("data-open", "");
      dialogInput.value = "";
      renderDialog("");
      dialogInput.focus({ preventScroll: true });
    }
    function closeSearch(go) {
      if (!dialogOpen()) return;
      dialog.removeAttribute("data-open");
      if (backdrop) backdrop.removeAttribute("data-open");
      dialog.inert = true;
      if (go) navigate(go, { source: "search" });
      restoreFocus(triggers.dialog);
    }

    /* ---- top-nav tab pill -------------------------------------------- */
    var pillShown = false;
    function positionPill(jump) {
      var pill = $(".shl-tab-pill");
      if (!pill) return;
      var cur = $(".shl-tab[aria-current='page']");
      if (!cur || !visible(cur)) {
        pillShown = false;
        pill.style.opacity = "0";
        return;
      }
      var snap = jump || !pillShown || !animating();
      if (snap) pill.style.transition = "none";
      pill.style.opacity = "";
      pill.style.width = cur.offsetWidth + "px";
      pill.style.transform = "translate(" + cur.offsetLeft + "px, " + cur.offsetTop + "px)";
      if (snap) {
        void pill.offsetWidth;
        pill.style.transition = "";
      }
      pillShown = true;
    }

    /* ---- inspector resize ------------------------------------------- */
    var INSPECTOR_MIN = 280;
    function inspectorBounds() {
      var mw = main.clientWidth;
      var max = Math.max(INSPECTOR_MIN, Math.min(560, Math.floor(mw / 2), mw - 480));
      return { min: INSPECTOR_MIN, max: max };
    }
    function inspectorWidth() {
      var v = parseFloat(root.style.getPropertyValue("--shell-inspector-w"));
      if (!v) v = parseFloat(readVar(root, "--shell-inspector-w")) || 360;
      return v;
    }
    function setInspectorW(w, persist) {
      if (!handle) return;
      var b = inspectorBounds();
      w = clamp(Math.round(w), b.min, b.max);
      root.style.setProperty("--shell-inspector-w", w + "px");
      handle.setAttribute("aria-valuemin", String(b.min));
      handle.setAttribute("aria-valuemax", String(b.max));
      handle.setAttribute("aria-valuenow", String(w));
      if (persist) store("inspector-w", String(w));
    }
    function clampInspector() {
      if (archetype() === "inspector" && handle) setInspectorW(inspectorWidth(), false);
    }
    if (handle) {
      handle.addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        e.preventDefault();
        handle.setPointerCapture(e.pointerId);
        var startX = e.clientX;
        var startW = panel.getBoundingClientRect().width;
        root.setAttribute("data-resizing", "");
        handle.setAttribute("data-active", "");
        var move = function (ev) { setInspectorW(startW - (ev.clientX - startX), false); };
        var up = function () {
          handle.removeEventListener("pointermove", move);
          root.removeAttribute("data-resizing");
          handle.removeAttribute("data-active");
          setInspectorW(inspectorWidth(), true);
        };
        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", up, { once: true });
        handle.addEventListener("pointercancel", up, { once: true });
      });
      handle.addEventListener("keydown", function (e) {
        var step = e.shiftKey ? 64 : 16;
        var b = inspectorBounds();
        var w = inspectorWidth();
        var next = null;
        if (e.key === "ArrowLeft") next = w + step;
        else if (e.key === "ArrowRight") next = w - step;
        else if (e.key === "Home") next = b.min;
        else if (e.key === "End") next = b.max;
        if (next === null) return;
        e.preventDefault();
        instantFrame();
        setInspectorW(next, true);
      });
      handle.addEventListener("dblclick", function () {
        root.style.removeProperty("--shell-inspector-w");
        setInspectorW(inspectorWidth(), true);
      });
    }

    /* ---- regions (F6) ------------------------------------------------ */
    function cycleRegions(dir) {
      content = $("[data-shell='content']") || $(".shl-body");
      var regions = [side, header, content, panel].filter(function (r) { return r && !r.inert && !r.closest("[inert]") && visible(r); });
      if (!regions.length) return;
      var i = regions.findIndex(function (r) { return r.contains(document.activeElement); });
      var next = regions[(i + dir + regions.length) % regions.length];
      var target = next === content ? content : focusables(next)[0] || next;
      if (target === next && !next.hasAttribute("tabindex")) next.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }

    /* ---- events ----------------------------------------------------- */
    function closeTopmost() {
      if (dialogOpen()) {
        closeSearch();
        return true;
      }
      if (menuOpen) {
        closeMenu(true);
        return true;
      }
      if (tipUp) {
        hideTip(true);
        return true;
      }
      if (has("data-drawer")) {
        var t = triggers.drawer;
        setDrawer(false, { instant: true });
        restoreFocus(t);
        return true;
      }
      if (has("data-panel") && panelMode() !== "pane") {
        var p = triggers.panel;
        setPanel(false, { instant: true });
        if (root.contains(document.activeElement) || document.activeElement === document.body) restoreFocus(p);
        return true;
      }
      return false;
    }

    root.addEventListener("click", function (e) {
      var t = e.target;
      var el = t.closest("[data-shell='toggle-nav'], [data-shell='toggle-panel'], [data-action], [data-nav-id], .shl-group-label, .shl-crumb-item, .shl-crumb-back");
      if (!el || !root.contains(el)) return;
      var viaKey = e.detail === 0;
      if (el.matches("[data-shell='toggle-nav']")) {
        e.preventDefault();
        toggleNav({ trigger: el, focus: viaKey });
        return;
      }
      if (el.matches("[data-shell='toggle-panel']")) {
        setPanel(!has("data-panel"), { trigger: el });
        return;
      }
      var action = el.dataset.action;
      if (action === "menu") {
        var m = document.getElementById(el.getAttribute("aria-controls"));
        if (menuOpen && menuOpen.menu === m) closeMenu();
        else openMenu(m, el, viaKey);
        return;
      }
      if (action === "search") {
        openSearch(viaKey, el);
        return;
      }
      if (action === "close-panel") {
        setPanel(false);
        return;
      }
      if (action === "close-drawer") {
        setDrawer(false);
        return;
      }
      if (action === "back") {
        e.preventDefault();
        navigate(lastAppId || firstAppId(), { source: el });
        return;
      }
      if (el.matches(".shl-group-label")) {
        var g = el.closest(".shl-group");
        var closed = g.toggleAttribute("data-closed");
        el.setAttribute("aria-expanded", String(!closed));
        return;
      }
      if (el.matches(".shl-crumb-item")) {
        crumbClick(crumbs.live().indexOf(el.closest(".shl-crumb")));
        return;
      }
      if (el.matches(".shl-crumb-back")) {
        crumbClick(crumbs.list.length - 2);
        return;
      }
      if (el.dataset.navId) {
        e.preventDefault();
        if (menuOpen && menuOpen.menu.contains(el)) closeMenu();
        navigate(el.dataset.navId, { source: el });
        return;
      }
      if (action) {
        if (menuOpen && menuOpen.menu.contains(el)) closeMenu();
        emit("shell:action", { action: action, el: el });
      }
    });

    root.addEventListener("pointerover", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      var el = e.target.closest("[data-tip]");
      if (!el || !root.contains(el) || el === tipEl) return;
      tipEl = el;
      showTip(el, false);
    });
    root.addEventListener("pointerout", function (e) {
      var el = e.target.closest("[data-tip]");
      if (!el) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      tipEl = null;
      hideTip(false);
    });
    root.addEventListener("pointerdown", function () {
      hideTip(true);
    });
    root.addEventListener("focusin", function (e) {
      var el = e.target.closest && e.target.closest("[data-tip]");
      if (el && el.matches(":focus-visible")) showTip(el, true);
    });
    root.addEventListener("focusout", function () {
      hideTip(false);
    });

    if (dialog) {
      dialog.inert = true;
      dialogInput.addEventListener("input", function () { renderDialog(dialogInput.value); });
      dialogInput.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") { e.preventDefault(); highlight(dialogIndex + 1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); highlight(dialogIndex - 1); }
        else if (e.key === "Enter") {
          e.preventDefault();
          var d = dialogItems[dialogIndex];
          if (d) closeSearch(d.id);
        }
      });
      dialogList.addEventListener("click", function (e) {
        var li = e.target.closest(".shl-dialog-item");
        if (li) closeSearch(li.dataset.target);
      });
      dialogList.addEventListener("pointermove", function (e) {
        var li = e.target.closest(".shl-dialog-item");
        if (li) highlight($$(".shl-dialog-item", dialogList).indexOf(li));
      });
      if (backdrop) backdrop.addEventListener("click", function () { closeSearch(); });
    }
    $$(".shl-menu").forEach(function (menu) {
      menu.inert = true;
      menu.addEventListener("keydown", function (e) {
        var items = menuItems(menu);
        var i = items.indexOf(document.activeElement);
        if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
        else if (e.key === "Home") { e.preventDefault(); items[0].focus(); }
        else if (e.key === "End") { e.preventDefault(); items[items.length - 1].focus(); }
        else if (e.key === "Tab") closeMenu();
      });
    });

    /* Called by the shared document listeners. */
    api._outside = function (e) {
      var t = e.target;
      if (menuOpen && !menuOpen.menu.contains(t) && !(t.closest && t.closest("[data-action='menu']"))) closeMenu();
      if (!root.contains(t)) return;
      lastActive = api;
      if (dialogOpen()) return;
      /* Toggles never count as outside clicks, for any layer. */
      if (t.closest("[data-shell='toggle-nav'], [data-shell='toggle-panel']")) return;
      if (has("data-drawer") && side && !side.contains(t)) setDrawer(false);
      if (
        has("data-panel") &&
        panelMode() !== "pane" &&
        !panel.contains(t) &&
        !t.closest("[data-shell='layer'], [data-shell-ignore], .shl-resize")
      ) {
        setPanel(false);
      }
    };
    api._key = function (e) {
      var mod = MAC ? e.metaKey : e.ctrlKey;
      if (opts.shortcuts && mod && !e.shiftKey && !e.altKey) {
        var k = (e.key || "").toLowerCase();
        if (k === "b" && !isEditable(e.target)) {
          e.preventDefault();
          toggleNav({ instant: true, focus: true });
          return;
        }
        if (k === "i" && !isEditable(e.target)) {
          e.preventDefault();
          setPanel(!has("data-panel"), { instant: true });
          return;
        }
        if (k === "k") {
          e.preventDefault();
          if (dialogOpen()) closeSearch();
          else openSearch(true);
          return;
        }
      }
      if (e.key === "Escape") {
        if (closeTopmost()) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      if (e.key === "F6") {
        e.preventDefault();
        cycleRegions(e.shiftKey ? -1 : 1);
      }
    };

    /* Level changes come from container queries; react to them. */
    var ro = new ResizeObserver(function () {
      var lv = level();
      if (lv !== lastLevel) {
        lastLevel = lv;
        /* A breakpoint crossing is one move from the old resting state to
           the new one. An open drawer resets closed without animating, and
           the narrow drawer geometry resets to the rail. */
        if (has("data-drawer") || has("data-drawer-geo")) {
          instantFrame();
          flag(root, "data-drawer", false);
          clearTimeout(geoT);
          flag(root, "data-drawer-geo", false);
        }
        syncInert();
        updateToggles();
        emitChange();
      }
      positionPill(true);
      clampInspector();
      if (menuOpen) closeMenu();
    });

    /* ---- public API -------------------------------------------------- */
    function set(s, o) {
      s = s || {};
      o = o || {};
      if (o.instant) instantFrame();
      if (s.archetype != null) setArchetype(s.archetype);
      if (s.theme != null) setTheme(s.theme);
      if (s.collapsed != null) setCollapsed(!!s.collapsed, { persist: o.persist });
      if (s.nav != null) setNav(s.nav);
      if (s.page != null) navigate(s.page);
      if (s.panel != null) setPanel(!!s.panel);
      if (s.drawer != null) setDrawer(!!s.drawer);
      var wait = o.instant || !ready ? 0 : SETTLE_MS;
      return new Promise(function (res) {
        setTimeout(function () { afterPaint(function () { res(get()); }); }, wait);
      });
    }

    Object.assign(api, {
      root: root,
      get: get,
      set: set,
      navigate: function (id) { navigate(id, { source: "api" }); },
      toggleNav: toggleNav,
      setCollapsed: setCollapsed,
      setPanel: setPanel,
      setDrawer: setDrawer,
      setNav: setNav,
      openSearch: function () { openSearch(false); },
      crumbs: {
        set: function (list) { crumbs.set(list, {}); },
        push: function (c) { crumbs.push(c); },
        popTo: function (i) { crumbs.popTo(i); },
        get list() { return crumbs.list.slice(); }
      },
      destroy: function () {
        ro.disconnect();
        instances.splice(instances.indexOf(api), 1);
        if (global.__shellAudit && global.__shellAudit.instance === api) delete global.__shellAudit;
        tip.remove();
        delete root.__shell;
      }
    });

    /* ---- init (before first paint: nothing animates) ----------------- */
    if (opts.landmarks === false) {
      $$("header[data-shell], main[data-shell], aside[data-shell]").forEach(function (el) { el.setAttribute("role", "group"); });
    }
    $$(".shl-kbd[data-mod]").forEach(function (k) { k.textContent = modLabel(k.textContent); });
    if (opts.state) {
      var st = opts.state;
      if (st.archetype && ARCHETYPES.indexOf(st.archetype) >= 0) root.dataset.archetype = st.archetype;
      if (st.theme) root.dataset.theme = st.theme;
      if (st.collapsed != null) flag(root, "data-collapsed", !!st.collapsed);
      if (st.panel != null) flag(root, "data-panel", !!st.panel);
      if (st.nav === "settings") root.dataset.nav = "settings";
    } else if (!root.hasAttribute("data-prepainted")) {
      var c = recall("collapsed");
      if (c != null && archetype() !== "rail") flag(root, "data-collapsed", c === "1");
    }
    var savedW = recall("inspector-w");
    if (savedW && !root.style.getPropertyValue("--shell-inspector-w")) root.style.setProperty("--shell-inspector-w", savedW + "px");

    var start = (opts.state && opts.state.page) || opts.start;
    if (!start) {
      var marked = root.querySelector(".shl-view [data-nav-id][aria-current='page']");
      start = marked ? marked.dataset.navId : firstAppId();
    }
    /* A start page this archetype's navigation does not contain falls back
       to the first page, never to an empty shell. */
    if (!ownerView(resolve(start))) start = firstAppId();
    lastAppId = resolve(start);
    if (lastAppId.indexOf("settings") === 0) lastAppId = firstAppId();
    if (root.dataset.nav === "settings" && ownerView(resolve(start)).dataset.view !== "settings") start = "settings";

    lastLevel = level();
    navigate(start, { initial: true });
    syncInert();
    updateToggles();
    if (handle) setInspectorW(inspectorWidth(), false);
    ro.observe(viewport);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { positionPill(true); });

    root.__shell = api;
    instances.push(api);
    if (opts.audit === true || (opts.audit !== false && !global.__shellAudit)) {
      global.__shellAudit = { set: set, get: get, instance: api };
    }

    afterPaint(function () {
      ready = true;
      root.setAttribute("data-ready", "");
      emitChange();
    });
    return api;
  }

  /* Shared document listeners: route keys to one shell, clicks to all. */
  function pick() {
    var ae = document.activeElement;
    var hit = instances.filter(function (i) { return i.root.contains(ae); })[0];
    if (hit) return hit;
    if (lastActive && instances.indexOf(lastActive) >= 0) return lastActive;
    hit = instances.filter(function (i) { return i.root.hasAttribute("data-page"); })[0];
    if (hit) return hit;
    return instances.length === 1 ? instances[0] : null;
  }
  document.addEventListener("pointerdown", function (e) {
    instances.slice().forEach(function (i) { i._outside(e); });
  }, true);
  document.addEventListener("keydown", function (e) {
    var i = pick();
    if (i) i._key(e);
  });

  global.ShellKit = {
    version: "1.0.0",
    archetypes: ARCHETYPES.slice(),
    mount: mount,
    get instances() { return instances.slice(); },
    get: function (root) { return root && root.__shell; }
  };
})(window);
