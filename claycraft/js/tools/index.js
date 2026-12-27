// The tools: every pointer, wheel and touch on the viewport, and everything drawn on the overlay. See CONTRACT.md.
//
// A tool turns a press into a gesture { slop, start, move, up, cancel, draw, cursor }. This file feeds it, gives it one
// undo step (T.step), and takes that step back on Escape.
import { createOverlay, CURSOR } from './overlay.js';
import { createShapes, createInk, dist, byItem } from './util.js';
import { createSelect } from './select.js';
import { createNodeTool } from './node.js';
import { createDraw } from './draw.js';
import { createPaint, createLight } from './light.js';

const DOUBLE_MS = 400;

export function init(app) {
  const { store: S, doc: D } = app, view = app.els.viewport;
  const api = { draw, pointer: { x: 0, y: 0, inside: false }, stroke, click, cancel };
  const T = { app, S, D, api, g: null, stepped: false, o: createOverlay(app), shapes: createShapes(app) };
  let serial = 0, key = '', before = null, own = false, moving = false, last = null, press = null, tap = null, space = false, tool = S.ui.tool, drawMode = '', cursor = '';

  // ---- what the tools share ----
  /** Change the document as part of the current gesture's single undo step. */
  T.step = (label, fn, opts) => { S.update(label, fn, { ...opts, coalesce: key }); T.stepped = true; };
  /** Take back what the current gesture has changed so far (a stroke that came to nothing), leaving no undo step. The gesture goes on. */
  T.revert = () => { if (!T.stepped) return; own = true; try { if (!S.cancelGesture()) S.undo(); } finally { own = false; } T.stepped = false; S.beginGesture(key); refresh(); };
  /** A drag distance in tidy numbers for the zoom (whole pixels at 100%), kept to one axis when `lock`. */
  T.neat = (dx, dy, lock) => { if (lock) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; } const k = Math.pow(10, Math.max(0, Math.ceil(Math.log10(S.ui.view.zoom) - 1e-9))); return [Math.round(dx * k) / k, Math.round(dy * k) / k]; };
  /** A direction, turned to the nearest 45 degrees when `lock`. */
  T.angle = (dx, dy, lock) => { if (!lock) return [dx, dy]; const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, l = dx * Math.cos(a) + dy * Math.sin(a), z = v => Math.abs(v) < 1e-9 ? 0 : v; return [z(Math.cos(a) * l), z(Math.sin(a) * l)]; };
  T.readout = text => { if (last) T.o.label(last.sx + 16, last.sy + 18, text); };
  T.marquee = (p, m) => {
    let r = null, list = [];
    return {
      slop: 3, cursor: 'crosshair',
      move(q) { r = { x0: Math.min(p.x, q.x), y0: Math.min(p.y, q.y), x1: Math.max(p.x, q.x), y1: Math.max(p.y, q.y) }; list = m.list(r, q); },
      up(q, moved) { moved ? m.done(list, q) : m.click(q); },
      draw() { if (!r) return; m.show(list); const a = app.toScreen(r.x0, r.y0), b = app.toScreen(r.x1, r.y1); T.o.poly([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], T.o.C.accent2, { fill: 'rgba(90,160,255,0.12)', dash: [4, 3], halo: false }); },
    };
  };
  const select = createSelect(T), node = createNodeTool(T, select), pen = createDraw(T), paint = createPaint(T), light = createLight(T);
  const TOOLS = { select, node, paint, light, outline: { ...bind('outline') }, line: { ...bind('line') }, pan: { hover: () => 'grab', down: p => pan(p), draw() {} } };
  function bind(name) { return { down: p => pen.down(p, name), hover: p => pen.hover(p), draw(show) { if (show && !pen.busy && !T.g) for (const id of S.ui.selection) { const f = S.item(id); if (f && f.item.visible && f.layer.visible) select.outline(f, 0.8); } pen.draw(); } }; }
  const now = () => TOOLS[S.ui.tool] || select;
  const mode = () => S.ui.draw.outline + '/' + S.ui.draw.line;

  // ---- drawing ----
  function draw() {
    const o = T.o; o.begin(); const show = S.ui.overlays; now().draw(show);
    if (show && S.ui.light && S.ui.tool !== 'light') light.draw(show, S.ui.light);     // a light picked in the list shows where it is, whatever the tool, and can be moved from there
    if (T.g && T.g.draw && (press ? press.moved : true)) T.g.draw();
  }
  const setCursor = c => { if (c !== cursor) { cursor = c; view.style.cursor = c; } };
  /** Work out what is under a resting pointer: cursor and highlights. */
  function hover() {
    if (T.g) { setCursor(T.g.cursorNow ? T.g.cursorNow() : T.g.cursor || 'default'); return; }
    if (space) { setCursor('grab'); return; }
    if (last && api.pointer.inside) setCursor((guest() && light.over(last)) || now().hover(last) || 'default');
  }
  const guest = () => S.ui.tool !== 'light' && S.ui.tool !== 'pan' && !!S.ui.light && !pen.busy;   // the selected light's handles are live in this tool
  const refresh = () => { hover(); draw(); };

  // ---- events ----
  const mine = e => e.target === view || e.target === app.els.gl || (e.target && e.target.tagName === 'CANVAS' && e.target.parentNode === view);
  const spotOf = (e, box) => { const sx = e.clientX - box.left, sy = e.clientY - box.top, c = app.toCanvas(sx, sy); return { sx, sy, x: c[0], y: c[1], pressure: e.pointerType === 'pen' ? ink.read(e.pointerId, e.pressure) : 1, t: e.timeStamp }; };
  const ink = createInk();   // the pen that is down
  function read(e) {
    const box = view.getBoundingClientRect(), list = e.type === 'pointermove' && e.getCoalescedEvents ? e.getCoalescedEvents() : [], raw = list.map(q => spotOf(q, box));   // oldest first: each keeps the pressure before it
    const p = { ...spotOf(e, box), pen: e.pointerType === 'pen', touch: e.pointerType === 'touch', shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey || e.metaKey, dbl: false };
    p.raw = raw.length ? raw : [p];
    last = p; api.pointer.x = p.x; api.pointer.y = p.y; return p;
  }
  function pan(p) {
    const v = { ...S.ui.view }; return { cursor: 'grabbing', view: true, move(q) { S.setUI({ view: { zoom: S.ui.view.zoom, x: v.x - (q.sx - p.sx) / v.zoom, y: v.y - (q.sy - p.sy) / v.zoom } }); }, up() {}, cancel() { S.setUI({ view: { ...v } }); } };
  }
  function begin(p, make, id) {
    before = { sel: S.ui.selection.slice(), nodes: S.ui.nodes.slice(), light: S.ui.light, layer: S.ui.layer };
    key = 'tools:' + ++serial; T.stepped = false; S.beginGesture(key); const g = make(p);
    if (!g) { S.endGesture(); refresh(); return; }
    T.g = g; press = { p, id, moved: !g.slop }; refresh();
  }
  function advance(p) {
    const g = T.g; if (!g) return;
    if (!press.moved) { if (dist(p.sx, p.sy, press.p.sx, press.p.sy) < g.slop) return; press.moved = true; if (g.start) g.start(p); if (T.g !== g) return; }
    moving = true; try { g.move(p); } finally { moving = false; }   // whoever called this draws afterwards: once is enough
  }
  function end(p) { const g = T.g, moved = press.moved; T.g = null; try { g.up(p, moved); } finally { S.endGesture(); press = null; } refresh(); }
  function cancel() {
    const g = T.g; if (!g) return pen.abandon() && (refresh(), true);
    T.g = null; press = null; if (g.cancel) g.cancel();
    if (g.view) { S.endGesture(); refresh(); return true; }
    own = true; try {
      const restored = S.cancelGesture();   // drops the drag's step without leaving it in redo
      if (T.stepped && !restored) S.undo();
      if (S.ui.light !== before.light) S.selectLight(before.light); if (S.ui.selection.join() !== before.sel.join()) S.select(before.sel);
      if (before.nodes.length || S.ui.nodes.length) S.selectNodes(before.nodes); if (S.ui.layer !== before.layer && D.findLayer(S.doc, before.layer)) S.setUI({ layer: before.layer });
    } finally { own = false; }
    app.requestRender(); refresh(); return true;
  }

  const touches = new Map(); let pinch = null;
  const pinchNow = () => { const [a, b] = [...touches.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.max(10, dist(a[0], a[1], b[0], b[1])) }; };

  view.addEventListener('pointerdown', e => {
    if (!mine(e) || (e.pointerType === 'touch' && ink.down)) return;   // a palm resting beside the pen
    if (e.pointerType === 'pen') {   // a palm that landed before the pen: take back what it began, and forget it
      ink.press(e.pointerId, e.pressure); if (T.g && press.p.touch) { cancel(); tap = null; } touches.clear(); pinch = null;
    }
    const p = read(e); api.pointer.inside = true;
    const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur();   // so that typed keys reach the canvas again
    try { view.setPointerCapture(e.pointerId); } catch { /* a scripted pointer cannot be captured */ }
    if (e.pointerType === 'touch') { touches.set(e.pointerId, [p.sx, p.sy]); if (touches.size === 2) { if (T.g) cancel(); pinch = pinchNow(); return; } if (touches.size > 2 || pinch) return; }
    if (T.g) return; if (e.button === 1) e.preventDefault();
    if (e.button === 1 || (e.button === 0 && space)) { begin(p, pan, e.pointerId); return; }
    if (e.button !== 0) return;
    p.dbl = !!tap && e.timeStamp - tap.t < DOUBLE_MS && dist(p.sx, p.sy, tap.sx, tap.sy) < 5; tap = p.dbl ? null : { t: e.timeStamp, sx: p.sx, sy: p.sy };
    begin(p, q => (guest() && light.grab(q)) || now().down(q), e.pointerId);
  });
  const stray = e => e.pointerType === 'touch' && !touches.has(e.pointerId);   // a finger that was refused or forgotten
  view.addEventListener('pointermove', e => {
    if (stray(e)) return; const p = read(e); if (p.pen && !e.buttons && !(T.g && press.id === e.pointerId)) ink.lift(e.pointerId);   // that pen's release was missed
    if (T.g || mine(e)) api.pointer.inside = inView(p);
    if (touches.has(e.pointerId)) { touches.set(e.pointerId, [p.sx, p.sy]); if (pinch) { if (touches.size === 2) { const q = pinchNow(), v = S.ui.view; S.setUI({ view: { x: v.x - (q.x - pinch.x) / v.zoom, y: v.y - (q.y - pinch.y) / v.zoom } }); app.zoomAt(q.x, q.y, q.d / pinch.d); pinch = q; } return; } }
    if (T.g) { if (press.id !== e.pointerId) return; if (e.pointerType === 'mouse' && e.buttons === 0) { end(p); return; } advance(p); }
    refresh();
  });
  view.addEventListener('pointerup', e => {
    if (stray(e)) return; const p = read(e); ink.lift(e.pointerId); touches.delete(e.pointerId); if (pinch) { if (!touches.size) pinch = null; return; }
    if (T.g && press.id === e.pointerId) { if (dist(p.sx, p.sy, press.p.sx, press.p.sy) > 3) tap = null; end(p); if (e.pointerType === 'touch') { api.pointer.inside = false; draw(); } }
  });
  view.addEventListener('pointercancel', e => { if (stray(e)) return; ink.lift(e.pointerId); touches.delete(e.pointerId); if (!touches.size) pinch = null; if (T.g && press.id === e.pointerId) cancel(); });
  view.addEventListener('pointerleave', e => { if (T.g || (e.pointerType === 'touch' && ink.down)) return; api.pointer.inside = false; const t = now(); if (t.leave) t.leave(); light.leave(); draw(); });
  const inView = p => { const s = app.viewSize(); return p.sx >= 0 && p.sy >= 0 && p.sx <= s[0] && p.sy <= s[1]; };
  view.addEventListener('contextmenu', e => { if (mine(e)) e.preventDefault(); });
  view.addEventListener('wheel', e => {
    if (!mine(e)) return; e.preventDefault(); const p = read(e), dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1); if (!dy) return;
    if (S.ui.tool === 'light' && !T.g && !e.ctrlKey && light.wheel(p, dy)) { refresh(); return; }
    app.zoomAt(p.sx, p.sy, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)));
  }, { passive: false });

  /** The view or a modifier changed under a resting pointer: run the last move again. */
  function replay(mods) {
    if (!last) return; const c = app.toCanvas(last.sx, last.sy); last = { ...last, ...mods, x: c[0], y: c[1] }; last.raw = []; api.pointer.x = c[0]; api.pointer.y = c[1];
    if (T.g && !T.g.view && !T.g.live && !T.g.once && press.moved) advance(last); refresh();
  }

  // ---- keys: Space, Escape, Enter, arrows and the modifiers. Everything else belongs to the interface. ----
  const busyElsewhere = e => { const t = e.target; return !!(t && t.closest && t.closest('input, textarea, select, [contenteditable], dialog, [role=dialog]')) || !!document.querySelector('dialog[open]'); };
  const isMod = e => e.key === 'Shift' || e.key === 'Alt' || e.key === 'Control' || e.key === 'Meta', mods = e => ({ shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey || e.metaKey });
  addEventListener('keydown', e => {
    if (isMod(e)) { if (e.key === 'Alt' && (T.g || api.pointer.inside)) e.preventDefault(); if (!e.repeat) replay(mods(e)); return; }
    if (busyElsewhere(e)) return;
    if (e.code === 'Space') { if (!api.pointer.inside && e.target.closest && e.target.closest('button, a, [tabindex]')) return; e.preventDefault(); if (!space) { space = true; refresh(); } return; }
    if (e.key === 'Escape') { if (cancel()) { e.preventDefault(); return; } if (S.ui.nodes.length) S.selectNodes([]); else if (S.ui.selection.length) S.select([]); else if (S.ui.light) S.selectLight(null); return; }
    if (e.key === 'Enter') { if (pen.busy && !T.g) { e.preventDefault(); pen.finish(); refresh(); } return; }
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!arrow || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest('[role=listbox], [role=tree], [role=menu], [role=tablist], [role=slider]')) return;
    if (nudge(arrow[0] * (e.shiftKey ? 10 : 1), arrow[1] * (e.shiftKey ? 10 : 1))) e.preventDefault();
  });
  addEventListener('keyup', e => { if (e.code === 'Space') { space = false; refresh(); } else if (isMod(e)) replay(mods(e)); });
  addEventListener('blur', () => { space = false; if (T.g) cancel(); ink.lift(); });

  function nudge(dx, dy) {
    if (T.g || pen.busy) return false; const ui = S.ui;
    if (ui.light) { app.cmd.editLight(ui.light, 'Nudge light', l => { l.x += dx; l.y += dy; }, { coalesce: 'tools:nudge:' + ui.light }); return true; }
    if (ui.tool === 'node' && ui.nodes.length) {   // every picked point, of every shape, the same way on the canvas
      const by = byItem(ui.nodes), ids = [...by.keys()].filter(id => { const f = S.item(id); return f && f.item.visible && f.layer.visible && !f.item.locked && !f.layer.locked; }); if (!ids.length) return false;
      app.cmd.editItems(ids, 'Nudge points', it => { const a = D.toLocal(it, dx, dy), b = D.toLocal(it, 0, 0); for (const k of by.get(it.id)) { const n = it.paths[k.path].nodes[k.node]; n.x += a[0] - b[0]; n.y += a[1] - b[1]; } }, { coalesce: 'tools:nudge:' + JSON.stringify(ui.nodes) }); return true;
    }
    const ids = select.carried().map(g => g.item.id); if (!ids.length) return false;
    app.cmd.editItems(ids, 'Nudge', it => { it.x += dx; it.y += dy; }, { coalesce: 'tools:nudge:' + ids.join() }); return true;
  }

  // ---- following the store ----
  S.subscribe((kind, info) => {
    if (own) return;
    if (kind === 'doc' && (info.load || info.undo || info.redo) && T.g) { const g = T.g; T.g = null; press = null; if (g.cancel) g.cancel(); S.endGesture(); }   // the ground moved under the drag: let go of it
    if (kind === 'doc' && info.load) pen.abandon();
    if (kind === 'ui') {
      if (S.ui.tool !== tool) { const old = TOOLS[tool]; tool = S.ui.tool; tap = null; if (T.g) cancel(); if (old && old.leave) old.leave(); if (pen.busy) pen.finish(); }
      if (mode() !== drawMode) { drawMode = mode(); if (pen.busy) pen.finish(); }
    }
    if (kind === 'view') { if (!T.g || !T.g.view) replay({}); else draw(); } else if (!moving) refresh();
  });
  drawMode = mode();

  // ---- test hooks: real pointer events, so the whole path above is what gets tested ----
  function send(type, pt, opts, buttons) {
    const box = view.getBoundingClientRect(), s = pt.at, pr = opts.pressure, kind = opts.touch ? 'touch' : pr == null ? 'mouse' : 'pen';
    view.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: opts.id || (opts.touch ? 9002 : 9001), pointerType: kind, isPrimary: true, clientX: box.left + s[0], clientY: box.top + s[1], button: type === 'pointermove' ? -1 : opts.button || 0, buttons, pressure: !buttons ? 0 : pt[2] != null ? pt[2] : pr == null ? 0.5 : pr, shiftKey: !!opts.shift, altKey: !!opts.alt, ctrlKey: !!opts.ctrl }));
  }
  /** opts: { shift, alt, ctrl, button, pressure: a pen (a point's third number overrides it), touch: a finger, id: another pointer, hold: leave
   *  the button down, held: it is still down from the last call }. Selects the tool and leaves it selected. */
  function stroke(name, points, opts = {}) {
    if (name && name !== S.ui.tool) S.setUI({ tool: name }); if (!opts.double) tap = null; points = points.map(q => Object.assign([...q], { at: app.toScreen(q[0], q[1]) }));   // where they are now: the view may move during the stroke
    const b = opts.button === 1 ? 4 : 1;
    if (!opts.held) { if (!opts.touch) send('pointermove', points[0], opts, 0); send('pointerdown', points[0], opts, b); } for (let i = opts.held ? 0 : 1; i < points.length; i++) send('pointermove', points[i], opts, b);
    if (!opts.hold) send('pointerup', points[points.length - 1], opts, 0);
  }
  /** opts as above, plus double: true for a double-click. */
  function click(name, x, y, opts = {}) { stroke(name, [[x, y]], { ...opts, double: false }); if (opts.double) stroke(name, [[x, y]], opts); }

  Object.defineProperty(api, 'busy', { get: () => !!T.g || pen.busy, enumerable: true });   // a drag or a pen path is in progress
  api.back = () => { const r = pen.back(); if (r) refresh(); return r; };                    // take back the last pen point
  api.finish = () => { const r = pen.finish(); refresh(); return r; };
  api.lightHandles = () => light.handles();   // test hook: [{ id, part, x, y }], every light handle that can be pressed now, in canvas coordinates
  setCursor(now().hover({ x: 0, y: 0, sx: -99, sy: -99 }) || 'default');
  return api;
}
