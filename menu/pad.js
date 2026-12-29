// /menu/pad.js : game controllers for every game on the site. A plain script (not a module); how to use it is in /menu/PAD.md.
// A game says what a controller should do there, once:  pfPad.setup({ menu, back, keys, pointer, aim, ... })
// and this file does it, in one of three ways, chosen again every frame:
//   a menu is up      the stick or d-pad moves a mark over the menu's buttons, A presses the marked one, B goes back,
//                     left and right change a slider or a picker
//   keys              the controller's buttons press the game's own keyboard keys (made-up keydown / keyup)
//   pointer           the left stick moves a pointer, A is the mouse button, the right stick is the wheel;
//                     with `aim`, holding A grabs the game's launcher and the stick pulls it
// Nothing here knows any game. Buttons are named by the browser's standard layout:
//   a b x y (0 1 2 3)  lb rb (4 5)  lt rt (6 7)  select start (8 9)  ls rs (10 11)  up down left right (d-pad, or the left stick
//   when it is not moving a pointer)  dup ddown dleft dright (the d-pad alone)  lup ldown lleft lright (the left stick alone)
//   rup rdown rleft rright (the right stick)
(function () {
  'use strict';
  if (window.pfPad) return;
  var doc = document, NAMES = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'select', 'start', 'ls', 'rs'];
  var cfg = null, fakes = null, running = false, lastT = 0;
  var held = [];                                    // per pad: { name: true } as of the last poll
  var sent = {};                                    // key code -> how many buttons hold it down
  var fns = [], count = -1;                         // functions some button is holding down; how many controllers there were
  var nav = { roots: null, cur: null, where: null, shown: false, dir: '', nextT: 0 };
  var ptr = { x: 0, y: 0, on: false, down: null, capture: null, aiming: false, el: null, placed: false };
  var KEYNAME = { Space: ' ', Enter: 'Enter', Escape: 'Escape', Tab: 'Tab', Backspace: 'Backspace', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Control', ControlRight: 'Control' };

  /* ───────── the controllers ───────── */
  function pads() {
    if (fakes) return fakes;
    var out = [], list;
    try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { list = []; }
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].connected) out.push(list[i]);
    return out;
  }
  function read(p, stickIsDirs) {
    var b = function (i) { var x = p.buttons[i]; return !!(x && (x.pressed || x.value > 0.5)); }, o = {}, ax = p.axes || [];
    for (var i = 0; i < NAMES.length; i++) o[NAMES[i]] = b(i);
    var lx = ax[0] || 0, ly = ax[1] || 0, rx = ax[2] || 0, ry = ax[3] || 0;
    o.up = b(12) || (stickIsDirs && ly < -0.55); o.down = b(13) || (stickIsDirs && ly > 0.55);
    o.left = b(14) || (stickIsDirs && lx < -0.55); o.right = b(15) || (stickIsDirs && lx > 0.55);
    o.dup = b(12); o.ddown = b(13); o.dleft = b(14); o.dright = b(15);                        // the d-pad alone
    o.lup = ly < -0.55; o.ldown = ly > 0.55; o.lleft = lx < -0.55; o.lright = lx > 0.55;      // the left stick alone
    o.rup = ry < -0.55; o.rdown = ry > 0.55; o.rleft = rx < -0.55; o.rright = rx > 0.55;
    o.lx = lx; o.ly = ly; o.rx = rx; o.ry = ry;
    return o;
  }

  /* ───────── keys: buttons that press the game's keyboard keys ───────── */
  function keyTarget() { var t = cfg.keyTarget; t = typeof t === 'function' ? t() : t; return t || doc.body; }
  function key(type, code) {
    var k = KEYNAME[code] || (/^Key[A-Z]$/.test(code) ? code.slice(3).toLowerCase() : /^Digit\d$/.test(code) ? code.slice(5) : code);
    var e = new KeyboardEvent(type, { code: code, key: k, bubbles: true, cancelable: true });
    e.pfPad = true; keyTarget().dispatchEvent(e);
  }
  function press(what, on, k) {
    if (typeof what === 'function') {              // remembered, so that it is told "up" if the game stops listening while it is down
      var at = -1; for (var j = 0; j < fns.length; j++) if (fns[j].f === what && fns[j].k === k) at = j;
      if (on && at < 0) fns.push({ f: what, k: k }); else if (!on && at >= 0) fns.splice(at, 1); else if (!on) return;
      what(on, k); return;
    }
    if (Array.isArray(what)) { for (var i = 0; i < what.length; i++) press(what[i], on, k); return; }
    if (on) { sent[what] = (sent[what] || 0) + 1; if (sent[what] === 1) key('keydown', what); }
    else if (sent[what]) { sent[what]--; if (!sent[what]) key('keyup', what); }
  }
  function letGo() { var old = fns; fns = []; old.forEach(function (o) { o.f(false, o.k); }); for (var c in sent) if (sent[c]) { sent[c] = 0; key('keyup', c); } for (var k = 0; k < held.length; k++) held[k] = {}; }

  /* ───────── a menu: the mark ───────── */
  var CAN = 'button, a[href], input, select, [role=button], [tabindex]:not([tabindex="-1"])';
  function rect(e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r }; }
  function scroller(e) {
    for (var p = e.parentElement; p && p !== doc.body; p = p.parentElement) {
      var s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowY + s.overflowX) && (p.scrollHeight > p.clientHeight + 2 || p.scrollWidth > p.clientWidth + 2)) return p;
    }
    return null;
  }
  function hit(e, x, y) { var t = doc.elementFromPoint(x, y); return !!t && (t === e || e.contains(t) || (t.closest && t.closest('label') && t.closest('label').contains(e))); }
  function reachable(e) {
    if (e.disabled || e.getAttribute('aria-disabled') === 'true' || e.type === 'hidden' || !e.getClientRects().length) return false;
    var c = rect(e); if (c.r.width < 2 || c.r.height < 2 || getComputedStyle(e).visibility === 'hidden') return false;
    if (hit(e, c.x, c.y)) return true;
    // scrolled out of sight inside a list that is itself in view: still part of the menu
    var s = scroller(e);
    // below or beside what the window shows, on a page that itself scrolls: nothing can be on top of it there
    if (!s) return c.x < 0 || c.y < 0 || c.x > window.innerWidth || c.y > window.innerHeight;
    var sr = s.getBoundingClientRect(); if (c.x > sr.left && c.x < sr.right && c.y > sr.top && c.y < sr.bottom) return false;
    return hit(s, Math.min(sr.right - 4, Math.max(sr.left + 4, c.x)), Math.min(sr.bottom - 4, Math.max(sr.top + 4, c.y))) || s.contains(doc.elementFromPoint(sr.left + sr.width / 2, sr.top + sr.height / 2));
  }
  function menuRoots() {
    var m = cfg.menu; if (!m) return null;
    if (typeof m === 'function') m = m();
    if (!m) return null;
    if (m === true) return [doc.body];
    var list = typeof m === 'string' ? Array.prototype.slice.call(doc.querySelectorAll(m)) : m.nodeType ? [m] : Array.prototype.slice.call(m);
    list = list.filter(function (e) { return e && !e.hidden && e.getClientRects().length; });
    return list.length ? list : null;
  }
  function items() {
    var out = [], sel = CAN + (cfg.items ? ', ' + cfg.items : ''), skip = cfg.skip;
    nav.roots.forEach(function (root) { Array.prototype.forEach.call(root.querySelectorAll(sel), function (e) { if (out.indexOf(e) < 0 && !(skip && e.matches(skip)) && reachable(e)) out.push(e); }); });
    return out;
  }
  function mark(e) {
    if (nav.cur && nav.cur !== e) nav.cur.classList.remove('pf-padmark');
    nav.cur = e; nav.shown = !!e; if (!e) return;
    e.classList.add('pf-padmark'); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); nav.where = rect(e);
  }
  function unmark() { if (nav.cur) nav.cur.classList.remove('pf-padmark'); nav.cur = null; nav.shown = false; }
  function homeOf(list) {
    var h = cfg.home; if (typeof h === 'function') h = h(); if (typeof h === 'string') h = list.filter(function (e) { return e.matches(h); })[0];
    if (h && list.indexOf(h) >= 0) return h;
    return list.filter(function (e) { return e.matches('.pf-btn.pink, [data-pad-home]'); })[0] || list[0] || null;
  }
  // menus redraw themselves when pressed, which throws the marked thing away: find what now lies where it was
  function hold(list) {
    if (nav.cur && nav.cur.isConnected && list.indexOf(nav.cur) >= 0) return nav.cur;
    if (!nav.where || !list.length) return homeOf(list);
    var best = null, bd = 1e9; list.forEach(function (e) { var c = rect(e), d = Math.hypot(c.x - nav.where.x, c.y - nav.where.y); if (d < bd) { bd = d; best = e; } });
    return bd < 160 ? best : homeOf(list);
  }
  function fire(e, type) { e.dispatchEvent(new Event(type, { bubbles: true })); }
  function step(d, list) {
    var cur = nav.cur, tag = cur.tagName, type = cur.type, side = d === 'left' || d === 'right', back = d === 'left' || d === 'up';
    if (side && tag === 'INPUT' && type === 'range') {
      var lo = +cur.min || 0, hi = cur.max === '' ? 100 : +cur.max, by = Math.max(+cur.step || 0, (hi - lo) / 20) * (back ? -1 : 1);
      cur.value = Math.min(hi, Math.max(lo, +cur.value + by)); fire(cur, 'input'); fire(cur, 'change'); return;
    }
    if (side && tag === 'SELECT') {
      var n = cur.options.length, i = Math.min(n - 1, Math.max(0, cur.selectedIndex + (back ? -1 : 1)));
      if (i !== cur.selectedIndex) { cur.selectedIndex = i; fire(cur, 'input'); fire(cur, 'change'); } return;
    }
    var c = rect(cur), ux = d === 'left' ? -1 : d === 'right' ? 1 : 0, uy = d === 'up' ? -1 : d === 'down' ? 1 : 0, best = null, bs = 1e9, wide = null, ws = 1e9;
    list.forEach(function (e) {
      if (e === cur) return; var o = rect(e), dx = o.x - c.x, dy = o.y - c.y, along = dx * ux + dy * uy; if (along < 4) return;
      // things that share a row (or a column) with this one come first, then the nearest; something far off to the side
      // (more than about 65 degrees from the way pushed) only counts when there is nothing else that way at all
      var over = ux ? Math.min(c.r.bottom, o.r.bottom) - Math.max(c.r.top, o.r.top) : Math.min(c.r.right, o.r.right) - Math.max(c.r.left, o.r.left);
      var across = Math.abs(ux ? dy : dx), s = over > 0 ? along + across * 0.3 : along + across * 2.5 + 400;
      if (over <= 0 && across > along * 4) return;                 // nearly straight to the side: never ("down" must not move sideways)
      if (over <= 0 && across > along * 2.2) { if (s < ws) { ws = s; wide = e; } return; }
      if (s < bs) { bs = s; best = e; }
    });
    best = best || wide;
    if (best) mark(best);
  }
  function choose() {
    var cur = nav.cur, tag = cur.tagName, type = cur.type;
    if (tag === 'SELECT' || (tag === 'INPUT' && ['checkbox', 'radio', 'button', 'submit', 'file', 'color'].indexOf(type) < 0)) return;   // left and right do these
    if (cfg.onPress && cfg.onPress(cur) === false) return;
    cur.click();
  }
  function goBack() {
    var b = cfg.back === undefined ? 'Escape' : cfg.back;
    if (typeof b === 'function') b(); else if (b) { key('keydown', b); key('keyup', b); }
  }
  function menuPoll(now, p) {
    var d = p.up ? 'up' : p.down ? 'down' : p.left ? 'left' : p.right ? 'right' : '', was = held[0] || {};
    var go = d && (d !== nav.dir || now >= nav.nextT);
    if (d !== nav.dir) { nav.dir = d; nav.nextT = now + 350; } else if (go) nav.nextT = now + 120;
    if (nav.shown && nav.cur && !nav.cur.isConnected) mark(hold(items()));
    if (go || (p.a && !was.a)) {
      var list = items(), h = hold(list);
      if (h) { if (h !== nav.cur || !nav.shown) mark(h); if (go) step(d, list); else choose(); }
    }
    if (p.b && !was.b) goBack();
    var mk = cfg.menuKeys; if (mk) for (var n in mk) if (!!p[n] !== !!was[n]) press(mk[n], !!p[n], 0);
  }

  /* ───────── a pointer: the stick is the mouse ───────── */
  var realCapture = Element.prototype.setPointerCapture, realRelease = Element.prototype.releasePointerCapture, PID = 7107;
  Element.prototype.setPointerCapture = function (id) { if (id === PID) { ptr.capture = this; return; } return realCapture.call(this, id); };
  Element.prototype.releasePointerCapture = function (id) { if (id === PID) { if (ptr.capture === this) ptr.capture = null; return; } return realRelease.call(this, id); };
  function under() { return doc.elementFromPoint(ptr.x, ptr.y) || doc.body; }
  function mouse(type, target, button, buttons, dx, dy) {
    var init = { bubbles: true, cancelable: true, composed: true, view: window, clientX: ptr.x, clientY: ptr.y, screenX: ptr.x, screenY: ptr.y, button: button, buttons: buttons, movementX: dx || 0, movementY: dy || 0 };
    var P = type.indexOf('pointer') === 0, e;
    if (P) { init.pointerId = PID; init.pointerType = 'mouse'; init.isPrimary = true; init.pressure = buttons ? 0.5 : 0; e = new PointerEvent(type, init); } else e = new MouseEvent(type, init);
    e.pfPad = true; return target.dispatchEvent(e);
  }
  function cursor(show) {
    if (!ptr.el) {
      ptr.el = doc.createElement('div'); ptr.el.className = 'pf-padcursor'; ptr.el.hidden = true; (doc.body || doc.documentElement).appendChild(ptr.el);
    }
    if (ptr.el.hidden === show) ptr.el.hidden = !show;
    if (show) { ptr.el.style.transform = 'translate(' + (ptr.x - 13) + 'px,' + (ptr.y - 13) + 'px)'; ptr.el.classList.toggle('down', !!ptr.down); }
  }
  function ptrUp() {
    if (!ptr.down) return;
    var d = ptr.down, t = ptr.capture || under(); ptr.down = null;
    mouse('pointerup', t, d.button, 0); if (!d.quiet) mouse('mouseup', t, d.button, 0);
    ptr.capture = null; ptr.aiming = false;
    if (d.button === 0 && (t === d.target || d.target.contains(t) || t.contains(d.target)) && Math.hypot(ptr.x - d.x, ptr.y - d.y) < 12) mouse('click', d.target.isConnected ? d.target : t, 0, 0);
    else if (d.button === 2) mouse('contextmenu', t, 2, 0);
  }
  function ptrPoll(now, dt, p) {
    var W = window.innerWidth, H = window.innerHeight, was = held[0] || {}, o = typeof cfg.pointer === 'object' ? cfg.pointer : {};
    if (!ptr.placed) { ptr.x = W / 2; ptr.y = H / 2; ptr.placed = true; }
    var mag = Math.hypot(p.lx, p.ly), dead = 0.18, x0 = ptr.x, y0 = ptr.y, moved = false;
    var aim = !ptr.down && p.a && !was.a && cfg.aim ? cfg.aim() : null;
    if (aim) { ptr.x = aim.x; ptr.y = aim.y; ptr.aiming = aim; mouse('pointermove', under(), 0, 0); mouse('mousemove', under(), 0, 0); }
    if (ptr.aiming && ptr.down) {
      // the stick is the pull: straight from the launcher, as far as it is pushed
      var a = ptr.aiming, k = mag > dead ? Math.min(1, (mag - dead) / (1 - dead)) / mag : 0;
      ptr.x = a.x + p.lx * k * a.pull; ptr.y = a.y + p.ly * k * a.pull;
    } else if (mag > dead) {
      var v = Math.pow((mag - dead) / (1 - dead), 1.6) * (o.speed || 1) * Math.min(W, H) * 1.25 * (p.lb || p.ls ? 0.3 : 1) * dt / mag;
      ptr.x += p.lx * v; ptr.y += p.ly * v;
    }
    var nd = (p.right ? 1 : 0) - (p.left ? 1 : 0), ndy = (p.down ? 1 : 0) - (p.up ? 1 : 0);        // the d-pad nudges, a little at a time
    var km = cfg.keys ? (Array.isArray(cfg.keys) ? cfg.keys[0] : cfg.keys) || {} : {};
    if ((nd || ndy) && !(km.up || km.down || km.left || km.right)) { ptr.x += nd * 90 * dt; ptr.y += ndy * 90 * dt; }
    ptr.x = Math.min(W - 1, Math.max(0, ptr.x)); ptr.y = Math.min(H - 1, Math.max(0, ptr.y));
    moved = Math.abs(ptr.x - x0) + Math.abs(ptr.y - y0) > 0.01;
    if (moved || p.a || p.x || Math.abs(p.ry) > 0.3) ptr.on = true;
    var btns = ptr.down ? (ptr.down.button === 2 ? 2 : 1) : 0, t = ptr.capture || under();
    if (moved) { mouse('pointermove', t, 0, btns, ptr.x - x0, ptr.y - y0); if (!(ptr.down && ptr.down.quiet)) mouse('mousemove', t, 0, btns, ptr.x - x0, ptr.y - y0); }
    var want = p.a ? 0 : (o.right !== false && p.x) ? 2 : -1;
    if (ptr.down && want !== ptr.down.button) ptrUp();
    if (!ptr.down && want >= 0 && !(want === 0 ? was.a : was.x)) {
      t = under(); ptr.down = { button: want, target: t, x: ptr.x, y: ptr.y };
      // (as a browser does: a pointerdown the page cancelled is not followed by the old mouse events)
      ptr.down.quiet = !mouse('pointerdown', t, want, want === 2 ? 2 : 1); if (!ptr.down.quiet) mouse('mousedown', t, want, want === 2 ? 2 : 1);
      if (t.focus && t.matches && t.matches('input, select, textarea, button, [tabindex]')) { try { t.focus({ preventScroll: true }); } catch (e) { /* nothing to focus */ } }
    }
    if (Math.abs(p.ry) > 0.3 || Math.abs(p.rx) > 0.3) {
      var wy = Math.abs(p.ry) > 0.3 ? p.ry * 900 * dt : 0, wx = Math.abs(p.rx) > 0.3 ? p.rx * 900 * dt : 0, u = under();
      var w = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: ptr.x, clientY: ptr.y, deltaY: wy, deltaX: wx, deltaMode: 0 }); w.pfPad = true;
      if (u.dispatchEvent(w)) { var s = scroller(u) || doc.scrollingElement; if (s) s.scrollBy(wx, wy); }
    }
    cursor(ptr.on);
  }
  ['keydown', 'pointerdown', 'touchstart'].forEach(function (n) { addEventListener(n, function (e) { if (e.isTrusted) api.active = false; }, true); });
  addEventListener('mousemove', function (e) { if (e.isTrusted && (e.movementX || e.movementY)) api.active = false; }, true);
  addEventListener('mousemove', function (e) { if (e.isTrusted && (e.movementX || e.movementY)) { if (ptr.on) { ptr.on = false; cursor(false); } if (nav.shown) unmark(); } }, true);

  /* ───────── every frame ───────── */
  function poll(now) {
    if (!cfg) return '';
    now = now === undefined ? performance.now() : now;
    var dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
    var list = pads(); if (list.length !== count) { count = list.length; if (cfg.onPads) cfg.onPads(count); }
    var on = list.length && (!cfg.playing || cfg.playing() !== false) && !(doc.hidden && !fakes);
    var roots = on ? menuRoots() : null, pointing = on && !roots && (typeof cfg.pointer === 'function' ? cfg.pointer() : !!cfg.pointer);
    var mode = !on ? '' : roots ? 'menu' : pointing ? 'pointer' : cfg.keys ? 'keys' : 'idle';
    if (mode !== api.mode) {                         // changing over: nothing stays held, nothing stays marked
      letGo(); ptrUp(); unmark(); nav.dir = ''; if (mode !== 'pointer') cursor(false);
      // a button still down from before is not a new press
      for (var k = 0; k < list.length; k++) held[k] = read(list[k], mode !== 'pointer');
      api.mode = mode; nav.roots = roots;
      if (mode === 'menu') { nav.where = null; mark(homeOf(items())); nav.prev = {}; held.forEach(function (h) { for (var n in h) if (h[n] === true) nav.prev[n] = true; }); }
      return mode;
    }
    if (mode === 'menu') {
      var same = nav.roots && roots.length === nav.roots.length && roots.every(function (r, i) { return r === nav.roots[i]; });
      nav.roots = roots; if (!same) { nav.where = null; unmark(); mark(homeOf(items())); }
      // any controller may steer a menu
      var m = {}, r; for (var j = 0; j < list.length; j++) { r = read(list[j], true); for (var n in r) if (r[n] === true) { m[n] = true; api.active = true; } held[j] = r; }
      var w0 = held[0]; held[0] = nav.prev || {}; menuPoll(now, m); held[0] = w0; nav.prev = m;
      return mode;
    }
    for (var i = 0; i < list.length; i++) {
      var p = read(list[i], mode !== 'pointer' || i > 0), was = held[i] || {};
      var who = cfg.assign ? cfg.assign(i, list.length) : i, map = cfg.keys ? (Array.isArray(cfg.keys) ? cfg.keys[who] : cfg.keys) : null;
      if (map) for (var name in map) if (!!p[name] !== !!was[name]) press(map[name], !!p[name], who);
      if (cfg.stick) cfg.stick(who, p, dt);
      if (!api.active) for (var q in p) if (p[q] === true || (typeof p[q] === 'number' && Math.abs(p[q]) > 0.3)) { api.active = true; break; }
      if (mode === 'pointer' && i === 0) { var h0 = held[0]; ptrPoll(now, dt, p); held[0] = h0; }
      held[i] = p;
    }
    held.length = list.length;
    return mode;
  }
  // HEAT (2026-12-29): the loop only lives while there is a controller to ask (a real one, or the made-up ones of `fake`). A page with none is
  // left alone: one look after `setup` (a controller that was already there; `onPads` is told how many), then nothing until the browser says
  // one has arrived. The last look after the last one has gone lets go of whatever it held.
  function loop(t) {
    try { poll(t); } catch (e) { if (!loop.said) { loop.said = true; console.error('[pad]', e); } }
    if (cfg && pads().length) requestAnimationFrame(loop); else running = false;
  }
  function wake() { if (!running && cfg) { running = true; requestAnimationFrame(loop); } }
  addEventListener('gamepadconnected', wake); addEventListener('gamepaddisconnected', wake);
  // a browser that did not say so (or said so while the page was put away): look once when the page comes back
  addEventListener('pageshow', wake); addEventListener('focus', wake); doc.addEventListener('visibilitychange', function () { if (!doc.hidden) wake(); });

  var css = doc.createElement('style');
  css.textContent = '.pf-padmark{--pf-ring:0 0 0 calc(var(--pf-u,1px)*5) rgba(50,18,42,.92);outline:calc(var(--pf-u,1px)*3) dashed var(--pf-yel,#F8BC34)!important;outline-offset:calc(var(--pf-u,1px)*2)}input.pf-padmark{outline-offset:calc(var(--pf-u,1px)*6)}' +
    '.pf-padcursor{position:fixed;left:0;top:0;width:26px;height:26px;border-radius:50%;z-index:2147483647;pointer-events:none;box-sizing:border-box;background:radial-gradient(circle at 35% 30%,#fff6dc 0 18%,#F8BC34 45%,#c98a12 100%);border:3px solid #432536;box-shadow:2px 3px 0 rgba(40,16,34,.45);will-change:transform}' +
    '.pf-padcursor.down{width:20px;height:20px;margin:3px;background:radial-gradient(circle at 35% 30%,#ffd9ea 0 18%,#F0307F 45%,#a3134f 100%)}.pf-padcursor[hidden]{display:none}';
  (doc.head || doc.documentElement).appendChild(css);

  var api = window.pfPad = {
    mode: '',
    /** True from a controller's last button or stick until a real key, mouse or finger is used: for pages that show button names. */
    active: false,
    /** Say what a controller does on this page. Call it again to change it. */
    setup: function (c) { if (cfg) { letGo(); ptrUp(); unmark(); } cfg = c || null; api.mode = ''; count = -1; wake(); return api; },
    /** One frame by hand (tests, and pages whose frames do not run). Returns the mode: '' | 'menu' | 'keys' | 'pointer' | 'idle'. */
    poll: poll,
    /** Made-up controllers for tests: an array of { buttons: [{ pressed }], axes: [] }, or null for the real ones again. */
    fake: function (list) { fakes = list || null; wake(); },
    /** A made-up controller: pfPad.pad({ b: ['a', 'up'], lx: 1 }) */
    pad: function (o) {
      o = o || {}; var b = [], on = o.b || [], idx = { up: 12, down: 13, left: 14, right: 15 };
      for (var i = 0; i < 17; i++) b.push({ pressed: false, value: 0 });
      on.forEach(function (n) { var k = typeof n === 'number' ? n : (NAMES.indexOf(n) >= 0 ? NAMES.indexOf(n) : idx[n]); if (k >= 0) b[k] = { pressed: true, value: 1 }; });
      return { connected: true, buttons: b, axes: [o.lx || 0, o.ly || 0, o.rx || 0, o.ry || 0] };
    },
    /** The connected controllers (the made-up ones while `fake` is on): for games that read the controller themselves. */
    pads: pads,
    get connected() { return pads().length; },
    get marked() { return nav.shown ? nav.cur : null; },
    get pointer() { return { x: ptr.x, y: ptr.y, on: ptr.on, down: !!ptr.down }; },
  };
})();
