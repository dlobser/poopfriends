// The select tool: pick, move, duplicate, scale, stretch and rotate whole items. A piece of a group stands for its whole group (with Ctrl
// or Cmd: for itself).
import { D2R, clamp, dist, normDeg, fmt, apply, mul, inverse, rotation, scaleAbout, rotateAbout, bakePath, stretchField } from './util.js';
import { CURSOR, resizeCursor } from './overlay.js';

const HANDLES = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]], REACH = 8, STEM = 24;

export function createSelect(T) {
  const { app, S, D, shapes, o } = T, C = o.C;
  let hover = [], frame = null;   // frame = the box shown while a transform is running

  const usable = f => f && f.item.visible && f.layer.visible && !f.item.locked && !f.layer.locked;
  const chosen = () => S.ui.selection.map(id => S.item(id)).filter(f => f && f.item.visible && f.layer.visible);
  const movable = () => chosen().filter(usable);
  /** What a press on an item means: its whole group, itself last (so it becomes the primary), or with `alone` just the item. */
  const unit = (id, alone) => alone ? [id] : D.withGroups(S.doc, [id]);
  const whole = gid => { const G = gid && D.findGroup(S.doc, gid); return !!G && G.items.every(i => S.ui.selection.includes(i.id)); };   // is all of that group selected?
  /** What a move or a turn takes along: what can be moved, and the hidden pieces of groups that are selected whole, so that a group stays together. */
  const carried = () => { const m = movable(), g = new Set(m.map(f => f.item.group).filter(whole)); return S.ui.selection.map(id => S.item(id)).filter(f => f && (usable(f) || !f.item.visible && !f.item.locked && !f.layer.locked && g.has(f.item.group))); };

  /** The box round some items: { cx, cy, hw, hh, rot }. One item keeps its own rotation, several get an upright box. */
  function boxOf(list) {
    if (list.length === 1) { const it = list[0].item, b = shapes.localBounds(it); if (!b) return null; const c = D.toCanvas(it, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2); return { cx: c[0], cy: c[1], hw: (b.x1 - b.x0) / 2 * it.scale, hh: (b.y1 - b.y0) / 2 * it.scale, rot: it.rot }; }
    let r = null; for (const f of list) { const b = shapes.canvasBounds(f.item); if (b) r = r ? { x0: Math.min(r.x0, b.x0), y0: Math.min(r.y0, b.y0), x1: Math.max(r.x1, b.x1), y1: Math.max(r.y1, b.y1) } : { ...b }; }
    return r && { cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2, hw: (r.x1 - r.x0) / 2, hh: (r.y1 - r.y0) / 2, rot: 0 };
  }
  const at = (b, u, v) => { const p = apply(rotation(b.rot), u * b.hw, v * b.hh); return [b.cx + p[0], b.cy + p[1]]; };
  /** Handle positions on screen. A very small box pushes its handles outward so that the item itself can still be grabbed. */
  function handles(b, flip) {
    const z = S.ui.view.zoom, w = b.hw * 2 * z, h = b.hh * 2 * z, px = Math.max(0, (18 - w) / 2), py = Math.max(0, (18 - h) / 2), R = rotation(b.rot), out = [];
    const place = (u, v, extra = 0) => { const p = app.toScreen(...at(b, u, v)), q = apply(R, u * px, v * (py + extra)); return [p[0] + q[0], p[1] + q[1]]; };
    for (const [u, v] of HANDLES) { if (!u && w < 34 || !v && h < 34) continue; if (!u && b.hh < 0.5 || !v && b.hw < 0.5) continue; const p = place(u, v); out.push({ kind: u && v ? 'scale' : 'stretch', u, v, sx: p[0], sy: p[1] }); }
    let v = -1, p = place(0, v, STEM); const [vw, vh] = app.viewSize(), off = q => q[0] < 8 || q[1] < 8 || q[0] > vw - 8 || q[1] > vh - 8;
    if (flip != null ? flip : off(p) && !off(place(0, 1, STEM))) { v = 1; p = place(0, v, STEM); }
    out.push({ kind: 'rotate', u: 0, v, sx: p[0], sy: p[1], base: place(0, v) }); return out;
  }
  const grab = p => {
    if (!S.ui.overlays) return null; const m = movable(), b = m.length && boxOf(m); if (!b) return null; let best = null, bd = REACH;
    for (const h of handles(b)) { const d = dist(h.sx, h.sy, p.sx, p.sy) - (h.kind === 'stretch' ? 0 : 1.5); if (d < bd) { bd = d; best = h; } }
    return best && { ...best, box: b, items: m };
  };
  const dirCursor = h => { const q = apply(rotation(h.box.rot), h.u, h.v); return resizeCursor(q[0], q[1]); };

  // ---- moving ----
  function moveGesture(p, press) {
    let orig = null, delta = [0, 0], copying = false;
    return {
      slop: 3, cursor: 'move',
      start(q) {
        if (press.pending) S.select(press.pending, { add: q.shift });
        let list = carried(); if (!list.length) { orig = []; app.status('The selection is locked', 'warn'); return; }
        if (q.alt) { copying = true; list = duplicate(list); }
        orig = list.map(f => ({ id: f.item.id, x: f.item.x, y: f.item.y }));
      },
      move(q) {
        if (!orig.length) return;
        delta = T.neat(q.x - p.x, q.y - p.y, q.shift); const m = new Map(orig.map(i => [i.id, i]));
        T.step(copying ? 'Duplicate' : 'Move', d => { for (const l of d.layers) for (const it of l.items) { const a = m.get(it.id); if (a) { it.x = a.x + delta[0]; it.y = a.y + delta[1]; } } });
      },
      up(q, moved) { if (!moved) press.click(q); },
      cursorNow: () => copying ? CURSOR.copy : 'move',
      draw() { if (orig && orig.length) T.readout(`${fmt(delta[0])}, ${fmt(delta[1])}`); },
    };
  }
  /** Same result as app.cmd.duplicateSelection, but inside this drag's undo step, so that copy + move is one undo. A group that is
   *  selected whole gives a group of its own; copies of some pieces join the group they came from. */
  function duplicate(list) {
    const made = list.map(f => ({ c: { ...structuredClone(f.item), id: D.uid('s'), name: f.item.name + ' copy' }, from: f.item.id, layer: f.layer.id }));
    const metas = new Map(); for (const m of made) if (m.c.group) { const old = m.c.group; let g = metas.get(old); if (!g && whole(old)) metas.set(old, g = { id: D.uid('g'), name: D.findGroup(S.doc, old).group.name + ' copy', layer: m.layer }); if (g) m.c.group = g.id; }
    for (const m of made) if (m.c.type === 'paint' && S.paint.has(m.from)) S.paint.set(m.c.id, app.particles.clonePaint(S.paint.get(m.from)));
    T.step('Duplicate', d => { for (const m of made) { const l = D.findLayer(d, m.layer); l.items.splice(l.items.findIndex(x => x.id === m.from) + 1, 0, m.c); } for (const g of metas.values()) D.findLayer(d, g.layer).groups.push({ id: g.id, name: g.name }); }, { select: made.map(m => m.c.id) });
    return made.map(m => S.item(m.c.id));
  }

  // ---- scaling, stretching, rotating ----
  function transformGesture(p, h) {
    const box = h.box, orig = carried().map(f => f.item), several = h.items.length > 1, done = new Map(), fields = new Map(), flip = h.v === 1 && h.kind === 'rotate';
    const start = at(box, h.u, h.v), off = [p.x - start[0], p.y - start[1]], a0 = Math.atan2(p.y - box.cy, p.x - box.cx) / D2R, paints = orig.filter(i => i.type === 'paint').map(i => i.id);
    let text = '', turned = 0, lastA = a0;
    const kMin = Math.max(...orig.map(i => 0.01 / i.scale)), kMax = Math.min(...orig.map(i => 100 / i.scale));
    const put = (label, A, fn, opts) => { const by = new Map(orig.map(i => [i.id, i])); T.step(label, d => { for (const l of d.layers) for (const it of l.items) { const s = by.get(it.id); if (s) { [it.x, it.y] = apply(A, s.x, s.y).map(v => Math.round(v * 1e6) / 1e6); if (fn) fn(it, s); } } }, opts); };
    return {
      cursor: h.kind === 'rotate' ? CURSOR.rotate : dirCursor(h),
      move(q) {
        if (h.kind === 'rotate') {
          const a = Math.atan2(q.y - box.cy, q.x - box.cx) / D2R; turned += normDeg(a - lastA); lastA = a;
          let deg = turned; if (q.shift) deg = several ? Math.round(deg / 15) * 15 : Math.round((box.rot + deg) / 15) * 15 - box.rot; else deg = Math.round(deg * 10) / 10;
          put('Rotate', rotateAbout(box.cx, box.cy, deg), (it, s) => { it.rot = normDeg(s.rot + deg); }); frame = { ...box, rot: box.rot + deg }; text = `${fmt(normDeg(several ? deg : box.rot + deg))}°`; return;
        }
        // One item scales from the opposite handle, several about the centre of their box; Alt swaps the two.
        const centre = q.alt, ax = centre ? 0 : -h.u * box.hw, ay = centre ? 0 : -h.v * box.hh, hx = h.u * box.hw, hy = h.v * box.hh;
        const l = apply(rotation(-box.rot), q.x - off[0] - box.cx, q.y - off[1] - box.cy), anchor = apply(rotation(box.rot), ax, ay), X = box.cx + anchor[0], Y = box.cy + anchor[1];
        let sx = 1, sy = 1;
        if (h.kind === 'scale') { const dx = hx - ax, dy = hy - ay; sx = sy = clamp(((l[0] - ax) * dx + (l[1] - ay) * dy) / (dx * dx + dy * dy || 1), Math.max(0.01, kMin), kMax); }
        else { const s = h.u ? (l[0] - ax) / (hx - ax) : (l[1] - ay) / (hy - ay), k = Math.abs(s) < 0.02 ? (s < 0 ? -0.02 : 0.02) : s; if (h.u) sx = k; else sy = k; }
        const A = scaleAbout(X, Y, sx, sy, box.rot);
        if (h.kind === 'scale') put('Scale', A, (it, s) => { it.scale = s.scale * sx; });
        else {
          put('Stretch', A, (it, s) => { if (s.paths) { const L = localPart(A, s); it.paths = s.paths.map(path => bakePath(path, L, s.type === 'tube')); } }, { paint: paints });
          for (const s of orig) if (s.type === 'paint') stretchPaint(s, localPart(A, s));
        }
        const c = apply(A, box.cx, box.cy); frame = { ...box, cx: c[0], cy: c[1], hw: box.hw * Math.abs(sx), hh: box.hh * Math.abs(sy) };
        text = `${fmt(frame.hw * 2)} x ${fmt(frame.hh * 2)}   ${fmt((h.u && h.kind === 'stretch' ? sx : sy) * 100)}%`;
      },
      up() { frame = null; for (const [id, b] of fields) if (b.quick && ours(id, b)) { keep(id, b, false); S.touchPaint(id); } }, cancel() { frame = null; },
      draw() { if (text) T.readout(text); }, flip,
    };
    /** What a canvas transform does inside an item whose rotation and scale stay as they are. */
    function localPart(A, s) { return mul(rotation(-s.rot), mul([A[0], A[1], A[2], A[3], 0, 0], rotation(s.rot))); }
    /** Applied as a change on top of the last move, so paint that is still running is carried along instead of reset. */
    function stretchPaint(s, L) {
      const set = S.paint.get(s.id); if (!set) return; const was = done.get(s.id) || [1, 0, 0, 1, 0, 0], M = mul(L, inverse(was)), r = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])); done.set(s.id, L);
      for (let i = 0; i < set.n; i++) { const a = apply(M, set.x[i], set.y[i]), b = apply(M, set.vx[i], set.vy[i]); set.x[i] = a[0]; set.y[i] = a[1]; set.vx[i] = b[0]; set.vy[i] = b[1]; set.r[i] *= r; }
      if (set.baked) { let b = fields.get(s.id); if (!b || !ours(s.id, b)) fields.set(s.id, b = { src: set.baked, from: was }); b.L = L; keep(s.id, b, b.src.tiles.size > 120); }
      S.touchPaint(s.id);
    }
    /** Baked paint is resampled from what it was when the drag began, so a long drag does not blur it (or from now, if more was baked meanwhile). */
    function keep(id, b, quick) { const set = S.paint.get(id); set.baked = b.out = stretchField(b.src, mul(b.L, inverse(b.from)), quick); b.rev = b.out.rev; b.quick = quick; }
    function ours(id, b) { const set = S.paint.get(id); return !!set && set.baked === b.out && b.out.rev === b.rev; }
  }

  const tool = {
    boxOf, movable, carried,
    down(p) {
      const h = grab(p); if (h) return transformGesture(p, h);
      const tol = 3 / S.ui.view.zoom, f = shapes.top(p.x, p.y, tol);
      if (!f) return T.marquee(p, {
        list: (r, q) => { const ids = [...shapes.stack()].filter(g => shapes.inRect(g.item, r)).map(g => g.item.id).reverse(); return q.ctrl ? ids : D.withGroups(S.doc, ids); },   // the topmost becomes the primary one
        show: ids => { for (const id of ids) outline(S.item(id), 0.9); },
        done: (ids, q) => S.select(ids, { add: q.shift }),
        click: q => { if (!q.shift) { if (S.ui.selection.length) S.select([]); if (S.ui.light) S.selectLight(null); } },
      });
      const id = f.item.id, sel = S.ui.selection, mine = unit(id, p.ctrl), held = p.ctrl && whole(f.item.group) ? false : sel.includes(id) || (!p.shift && !p.ctrl && sel.some(i => { const g = S.item(i); return usable(g) && shapes.hit(g.item, p.x, p.y, tol); }));
      if (!held && !p.shift) S.select(mine);
      const click = () => {
        const now = S.ui.selection, has = i => now.includes(i);
        if (p.dbl && !p.shift) { if (!has(id)) S.select(mine); if (S.ui.selection.some(i => S.item(i).item.paths)) S.setUI({ tool: 'node' }); else app.status('Paint has no points to edit'); }   // the first click has set the selection
        else if (p.shift) S.select(mine.every(has) ? now.filter(i => !mine.includes(i)) : [...now.filter(i => !mine.includes(i)), ...mine]);   // all of it in, or all of it out
        else if (now.join() !== mine.join()) S.select(mine);
      };
      return moveGesture(p, { pending: p.shift && !sel.includes(id) ? mine : null, click });
    },
    hover(p) {
      hover = []; const h = grab(p); if (h) return h.kind === 'rotate' ? CURSOR.rotate : dirCursor(h);
      const f = shapes.top(p.x, p.y, 3 / S.ui.view.zoom); if (!f) return 'default';
      hover = unit(f.item.id, p.ctrl); return p.alt ? CURSOR.copy : S.ui.selection.includes(f.item.id) ? 'move' : 'default';
    },
    leave() { hover = []; },
    draw(show) {
      if (!show) return;
      if (!T.g) for (const id of hover) { const f = S.item(id); if (f && f.item.visible && !S.ui.selection.includes(id)) outline(f, 0.75); }
      const m = movable(), b = frame || (m.length ? boxOf(m) : null);
      if (b) o.poly([at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1)].map(q => app.toScreen(q[0], q[1])), C.accent2);
      for (const f of chosen()) outline(f, 1);
      if (!b || T.g && !frame) return;   // moving or box-selecting: the handles would only be in the way
      const hs = handles(b, T.g && T.g.flip != null ? T.g.flip : null), r = hs[hs.length - 1];
      o.seg(r.base[0], r.base[1], r.sx, r.sy, C.accent2);
      for (const h of hs) o.knob(h.kind === 'rotate' ? 'round' : 'square', h.sx, h.sy, h.kind === 'rotate' ? 9 : h.kind === 'scale' ? 8 : 6, h.kind === 'rotate' ? C.accent2 : C.white, h.kind === 'rotate' ? C.dark : C.accent2);
    },
  };
  /** The outline of an item, for selection and hover. Paint has no outline of its own: its box says where it is. */
  function outline(f, alpha) {
    if (!f) return; const it = f.item;
    if (it.type === 'paint') { const b = shapes.localBounds(it); if (b) o.poly([[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(q => app.toScreen(...D.toCanvas(it, q[0], q[1]))), C.accent, { alpha, dash: [4, 3], halo: false }); return; }
    if (it.type === 'tube') { o.polys(shapes.polys(it).polys, it, C.accent, { alpha }); return; }
    o.ctx.beginPath(); for (const p of it.paths) o.trace({ ...p, closed: true }, it); o.inkNow(C.accent, { alpha });
  }
  tool.outline = outline;
  return tool;
}
