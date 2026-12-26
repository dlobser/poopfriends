// The paint brush and the light gizmos.
import { clamp, dist, fmt, turnSun } from './util.js';
import { resizeCursor } from './overlay.js';
import { dragZ, wheelZ, reachRadius, reachRange, footprint, coneRail, coneAt, edgeMark, spreadMarks } from './lightgeo.js';

export function createPaint(T) {
  const { app, S, shapes, o } = T, C = o.C;
  const usable = f => f && f.item.type === 'paint' && f.item.visible && !f.item.locked && f.layer.visible && !f.layer.locked;
  const blocked = () => { const l = S.activeLayer(); return !usable(S.primary()) && (l.locked || !l.visible) ? l : null; };
  return {
    down(p) {
      const mode = S.ui.brush.mode;
      if ((mode === 'erase' || mode === 'smear') && !usable(S.primary())) {   // these need paint that is already there
        const f = shapes.top(p.x, p.y, S.ui.brush.size / 2, i => i.type === 'paint'); if (!f) { app.status(`No paint here to ${mode}`, 'warn'); return null; } S.select([f.item.id]);
      }
      const l = blocked(); if (l) { app.status(`Layer "${l.name}" is ${l.locked ? 'locked' : 'hidden'}. Choose another layer to paint on.`, 'warn'); return null; }
      const P = app.paint, id = app.cmd.paintTarget({ paint: 'Paint', splatter: 'Splatter', erase: 'Erase paint', smear: 'Smear paint' }[mode], Math.round(p.x), Math.round(p.y)); if (!id) return null; T.stepped = true; let last = p.t;
      if (P.begin) P.begin(id, structuredClone(S.ui.brush), p.x, p.y, p.pressure); app.requestRender();
      return {
        cursor: 'none', once: true,
        move(q) { for (const r of q.raw) { const dt = clamp((r.t - last) / 1000, 0.001, 0.1); last = r.t; if (P.move) P.move(r.x, r.y, r.pressure, dt); } app.requestRender(); },
        up() { if (P.end) P.end(); app.requestRender(); }, cancel() { if (P.end) P.end(); },
      };
    },
    hover() { return blocked() ? 'not-allowed' : 'none'; },
    draw() {
      const q = T.api.pointer; if (!q.inside || blocked()) return; const s = app.toScreen(q.x, q.y), r = S.ui.brush.size / 2 * S.ui.view.zoom;
      o.circle(s[0], s[1], r, C.white); if (r > 5) o.disc(s[0], s[1], 1, C.white); else { o.seg(s[0] - r - 7, s[1], s[0] - r - 3, s[1], C.white); o.seg(s[0] + r + 3, s[1], s[0] + r + 7, s[1], C.white); }
    },
  };
}

// The parts of a light that can be pressed: 'light' (its handle and ring), 'target' and 'cone' of a spot, 'reach' (the circle where its light
// ends), and 'mark', the arrow at the edge of the view that stands in for a handle outside it.
export function createLight(T) {
  const { app, S, D, o } = T, C = o.C, GAP = 24, way = new Map();   // way: light id -> where on its circle the reach handle was left (radians)
  let hot = null, held = null;                                      // { id, part } under the pointer, and being dragged (held also has the cone handle's side)
  const ring = l => 11 + 1.2 * Math.sqrt(Math.abs(l.z)), behind = l => l.z < 0, get = id => S.doc.lights.find(l => l.id === id);
  const spot = l => app.toScreen(l.x, l.y), is = (h, l, part) => !!h && h.id === l.id && h.part === part;
  const seen = (s, v) => s[0] >= 6 && s[1] >= 6 && s[0] <= v[0] - 6 && s[1] <= v[1] - 6;

  // ---- where the parts are, in screen px ----
  /** The target. One that lies under the light's own handle (a new spot shines straight down) is held out beside it, or it could not be picked. */
  const targetAt = l => {
    const t = app.toScreen(l.tx, l.ty), s = spot(l), d = dist(t[0], t[1], s[0], s[1]); if (d >= GAP || l.id !== S.ui.light) return { s: t, out: false };
    const k = d > 0.5 ? [(t[0] - s[0]) / d, (t[1] - s[1]) / d] : [0, 1]; return { s: [s[0] + k[0] * GAP, s[1] + k[1] * GAP], out: true };
  };
  const coneKnob = (l, v) => {   // on the side of the beam that is in view
    const r = coneRail(l), z = S.ui.view.zoom, at = side => app.toScreen(r.x + r.vx * side * Math.max(r.d, 14 / z), r.y + r.vy * side * Math.max(r.d, 14 / z)), a = at(1), side = held && held.part === 'cone' ? held.side : seen(a, v) || !seen(at(-1), v) ? 1 : -1;
    return { s: side > 0 ? a : at(-1), side, rail: r };
  };
  const reachKnob = (l, v) => {   // where it was left, or the nearest place on the circle that is in view
    const r = reachRadius(l); if (r === null) return null; const a0 = way.has(l.id) ? way.get(l.id) : Math.PI / 4, at = a => ({ s: app.toScreen(l.x + Math.cos(a) * r, l.y + Math.sin(a) * r), a, r }), first = at(a0); if (seen(first.s, v) || is(held, l, 'reach')) return first;
    for (let i = 1; i <= 64; i++) { const q = at(a0 + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 32); if (seen(q.s, v)) return q; } return first;
  };
  const marks = (lights, v) => { const list = []; for (const l of lights) { const s = spot(l), m = edgeMark(s[0], s[1], v[0], v[1]); if (m) list.push({ ...m, l }); } return spreadMarks(list, v[0], v[1]); };
  /** Everything that can be pressed: [{ l, part, s, ... }]. The cone and reach handles belong to the selected light only, to keep the view clear. */
  const parts = () => {
    const v = app.viewSize(), list = marks(S.doc.lights, v).map(m => ({ l: m.l, part: 'mark', s: [m.x, m.y] }));
    for (const l of S.doc.lights) {
      list.push({ l, part: 'light', s: spot(l) }); if (l.type === 'spot') list.push({ l, part: 'target', ...targetAt(l) }); if (l.id !== S.ui.light) continue;
      if (l.type === 'spot') list.push({ l, part: 'cone', ...coneKnob(l, v) }); const r = reachKnob(l, v); if (r) list.push({ l, part: 'reach', ...r });
    }
    return list;
  };
  /** sel: only the selected light, and not by its ring: what another tool lets go of (the ring is wide, and would be in the way of drawing). */
  const find = (p, sel = false) => {
    if (!S.ui.overlays) return null; let best = null, bd = Infinity;
    for (const h of parts()) { if (sel && h.l.id !== S.ui.light) continue; const d = dist(h.s[0], h.s[1], p.sx, p.sy), near = h.part === 'light' ? d <= 11 || (!sel && Math.abs(d - ring(h.l)) <= 4) : d <= (h.part === 'mark' ? 12 : 9), e = d - (h.l.id === S.ui.light ? 4 : 0); if (near && e < bd) { bd = e; best = h; } }
    return best;
  };
  const drag = (h, p) => { setHeld(h); return { slop: 3, ...(h.part === 'light' || h.part === 'mark' ? dragLight(h.l, p, h.part === 'mark') : dragPart(h, p)), up() { setHeld(null); }, cancel() { setHeld(null); } }; };
  const cursorOf = (h, alt) => {
    if (h.part === 'light') return alt ? 'ns-resize' : 'move'; if (h.part === 'mark') return 'pointer'; if (h.part === 'cone') return resizeCursor(h.rail.vx, h.rail.vy); if (h.part === 'reach') return resizeCursor(Math.cos(h.a), Math.sin(h.a)); return 'move';
  };

  // ---- words ----
  // A sun shines from its handle toward the canvas centre, so its place reads as a direction and an elevation.
  const says = l => { const b = behind(l) ? ' (behind)' : ''; if (l.type !== 'sun') return `${l.name}   z ${fmt(l.z)}${b}`; const a = D.sunAngles(l, S.doc.canvas); return `${l.name}   direction ${Math.round(a.dir) % 360}°   elevation ${Math.round(a.elev)}°${b}`; };
  const partSays = (l, part) => part === 'target' ? `${l.name}   target ${fmt(l.tx)}, ${fmt(l.ty)}` : part === 'cone' ? `cone ${fmt(l.cone)}°` : `reach ${fmt(l.range)}`;

  // ---- gestures ----
  /** Drag the light itself. A drag that starts on its mark brings it to the pointer first: it was out of view. */
  function dragLight(l, p, fetch) {
    let a = l, from = p, how = null; const edit = (label, fn) => T.step(label, d => fn(d.lights.find(i => i.id === l.id)));
    return {
      start() { from = p; },
      move(q) {
        const h = q.alt ? 'height' : q.shift && l.type === 'sun' ? 'turn' : q.shift && l.type === 'spot' ? 'both' : 'move';
        if (how !== null && how !== h) { a = get(l.id); from = q; } how = h;   // Alt and Shift can be pressed and released during the drag
        if (h === 'turn') { const v = turnSun(a, S.doc.canvas, from.x, from.y, q.x, q.y); edit('Turn light', n => { n.x = v.x; n.y = v.y; }); return; }
        if (h === 'height') { const z = dragZ(a.z, (from.sy - q.sy) * 2); edit('Light height', n => { n.z = z; }); return; }
        if (fetch) { fetch = false; const [x, y] = T.neat(from.x, from.y); a = { ...a, tx: a.tx + x - a.x, ty: a.ty + y - a.y, x, y }; }
        const v = T.neat(q.x - from.x, q.y - from.y, h === 'move' && q.shift);
        edit('Move light', n => { n.x = a.x + v[0]; n.y = a.y + v[1]; if (h === 'both') { n.tx = a.tx + v[0]; n.ty = a.ty + v[1]; } });   // a spot keeps its target unless Shift takes it along
      },
      cursorNow: () => how === 'height' ? 'ns-resize' : 'move',
    };
  }
  /** Drag one of the other handles. */
  function dragPart(h, p) {
    const l = h.l, edit = (label, fn) => T.step(label, d => fn(d.lights.find(i => i.id === l.id))), cursorNow = () => cursorOf(h);
    if (h.part === 'target') {
      const c = app.toCanvas(h.s[0], h.s[1]), b = h.out ? T.neat(c[0], c[1]) : [l.tx, l.ty];
      return { cursorNow, move(q) { const v = T.neat(q.x - p.x, q.y - p.y, q.shift); edit('Aim light', n => { n.tx = b[0] + v[0]; n.ty = b[1] + v[1]; }); } };
    }
    if (h.part === 'cone') { const r = h.rail; return { cursorNow, move(q) { const cone = coneAt(r.L, r.d + ((q.x - p.x) * r.vx + (q.y - p.y) * r.vy) * h.side); edit('Light cone', n => { n.cone = cone; }); } }; }
    const kx = Math.cos(h.a) * h.r - p.x, ky = Math.sin(h.a) * h.r - p.y;   // from the light to the handle, less where it was taken hold of
    return { cursorNow, move(q) { const x = q.x + kx, y = q.y + ky, range = reachRange(l, Math.hypot(x, y)); if (Math.hypot(x, y) > 1e-6) way.set(l.id, h.a = Math.atan2(y, x)); edit('Light reach', n => { n.range = range; }); } };
  }
  const setHeld = h => { held = h && { id: h.l.id, part: h.part === 'mark' ? 'light' : h.part, side: h.side }; };

  // ---- drawing ----
  /** What the light covers on the canvas: a spot's footprint and aim, and the circle where its light ends. */
  function drawArea(l, strong) {
    const alpha = (l.on ? 1 : 0.45) * (strong ? 0.9 : 0.4), s = spot(l), r = reachRadius(l);
    if (l.type === 'spot') { const f = footprint(l), t = app.toScreen(l.tx, l.ty); o.line(f.pts, l.color, { closed: f.closed, alpha }); if (dist(s[0], s[1], t[0], t[1]) > 1) o.seg(s[0], s[1], t[0], t[1], l.color, { alpha }); }
    if (r !== null) o.circle(s[0], s[1], r * S.ui.view.zoom, l.color, { alpha });
  }
  function drawTarget(l, on, lit) {
    const t = targetAt(l), [x, y] = t.s, col = lit ? C.white : on ? C.accent : C.accent2, alpha = l.on ? 1 : 0.45; if (t.out) { const s = spot(l); o.seg(s[0], s[1], x, y, col, { alpha }); }
    o.circle(x, y, 4, col, { alpha }); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) o.seg(x + a * 4, y + b * 4, x + a * 10, y + b * 10, col, { alpha });
  }
  function drawMark(m) {
    const l = m.l, on = l.id === S.ui.light, lit = is(hot, l, 'mark'), { x, y, ux, uy } = m, alpha = l.on ? 1 : 0.6;
    if (on || lit) o.circle(x, y, 12, on ? C.accent : C.white, { alpha });
    o.poly([[x + ux * 9, y + uy * 9], [x - ux * 6 - uy * 7, y - uy * 6 + ux * 7], [x - ux * 6 + uy * 7, y - uy * 6 - ux * 7]], behind(l) || !l.on ? l.color : on ? C.white : C.dark, { fill: behind(l) || !l.on ? 'rgba(21,23,26,0.6)' : l.color, alpha });
    if (on || lit) o.label(x - m.nx * 17, y - 9 - m.ny * 24, says(l), (m.nx + 1) / 2);   // on the inner side of the mark
  }

  return {
    down(p) {
      if (!S.ui.overlays && S.doc.lights.length) app.status('The light handles are hidden. Switch on Overlays to see and move them.', 'warn');
      const h = find(p); if (!h) return { slop: 3, move() {}, up(q, moved) { if (!moved) S.selectLight(null); } };
      if (S.ui.light !== h.l.id) S.selectLight(h.l.id); return drag(h, p);
    },
    /** While another tool is active: the selected light is on show, so it can be taken hold of. null = the press is that tool's. */
    grab(p) { const h = S.ui.light && find(p, true); return h ? drag(h, p) : null; },
    over(p) { const h = S.ui.light ? find(p, true) : null; hot = h && { id: h.l.id, part: h.part }; return h ? cursorOf(h, p.alt) : null; },
    wheel(p, dy) {
      const h = find(p); if (!h || h.part !== 'light' || h.l.id !== S.ui.light) return false;
      app.cmd.editLight(h.l.id, 'Light height', n => { n.z = wheelZ(n.z, dy); }, { coalesce: 'tools:light-z:' + h.l.id }); return true;
    },
    hover(p) { const h = find(p); hot = h && { id: h.l.id, part: h.part }; return h ? cursorOf(h, p.alt) : 'default'; },
    leave() { hot = null; },
    /** Every handle that can be pressed now, in canvas coordinates (for tests). */
    handles: () => parts().map(h => { const c = app.toCanvas(h.s[0], h.s[1]); return { id: h.l.id, part: h.part, x: c[0], y: c[1] }; }),
    /** only: draw just that light (the selected one, shown and movable while another tool is active). */
    draw(show, only = null) {
      if (!show) return; const c = S.doc.canvas, mid = app.toScreen(c.w / 2, c.h / 2), v = app.viewSize(), lights = only ? S.doc.lights.filter(l => l.id === only) : S.doc.lights, away = marks(lights, v), warm = l => !!hot && hot.id === l.id;
      for (const l of lights) if (l.type !== 'sun') drawArea(l, l.id === S.ui.light || warm(l));
      for (const l of lights) if (l.type === 'sun' && (l.id === S.ui.light || warm(l))) {   // the circle it turns on, round the canvas centre
        const s = spot(l), R = dist(s[0], s[1], mid[0], mid[1]), alpha = l.id === S.ui.light ? 0.85 : 0.5;
        if (R > 4) o.circle(mid[0], mid[1], R, C.accent2, { alpha, dash: R < 6000 ? [5, 5] : null });   // zoomed far in, thousands of dashes would lie outside the view
        o.circle(mid[0], mid[1], 3, C.accent2, { alpha }); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) o.seg(mid[0] + a * 3, mid[1] + b * 3, mid[0] + a * 8, mid[1] + b * 8, C.accent2, { alpha });
      }
      for (const l of lights) {
        const s = spot(l), on = l.id === S.ui.light, col = on ? C.accent : C.accent2, alpha = l.on ? 1 : 0.45, r = ring(l), b = behind(l), warmed = warm(l);
        o.circle(s[0], s[1], r, col, { alpha: on || warmed ? alpha : alpha * 0.75, dash: b ? [7, 5] : l.type === 'sun' ? [3, 3] : null });
        if (l.type === 'sun') {
          const dx = mid[0] - s[0], dy = mid[1] - s[1], d = Math.hypot(dx, dy);
          if (d > 1) { const ux = dx / d, uy = dy / d, a = 9, e = r + 26, tx = s[0] + ux * e, ty = s[1] + uy * e; o.seg(s[0] + ux * a, s[1] + uy * a, tx, ty, col, { alpha, w: 2 }); for (const k of [1, -1]) o.seg(tx, ty, tx - ux * 9 + uy * 5 * k, ty - uy * 9 - ux * 5 * k, col, { alpha, w: 2 }); }
        }
        if (l.type === 'spot') drawTarget(l, on, is(hot, l, 'target') || is(held, l, 'target'));
        // Behind the clay: hollow, in the light's colour, inside a long-dashed ring. In front: a filled disc.
        if (b) { o.circle(s[0], s[1], 7, l.color, { alpha, w: 2 }); if (on) o.circle(s[0], s[1], 9, C.white, { alpha, halo: false }); }
        else { if (l.on) o.disc(s[0], s[1], 7, l.color); o.circle(s[0], s[1], 7, on ? C.white : C.dark, { alpha, halo: on }); }
        if (!l.on) o.seg(s[0] - 5, s[1] + 5, s[0] + 5, s[1] - 5, col, { alpha });
        if ((on || warmed) && !away.some(m => m.l === l)) o.label(s[0] + r + 8, s[1] - 9, says(l));   // out of view, its mark carries the words
        if (!on && !warmed) continue; const act = held || hot;
        if (on) for (const [part, shape, k] of [['cone', 'diamond', l.type === 'spot' ? coneKnob(l, v) : null], ['reach', 'round', reachKnob(l, v)]]) if (k) { const lit = is(act, l, part); o.knob(shape, k.s[0], k.s[1], shape === 'diamond' ? 11 : 9, lit ? C.white : C.accent2); if (lit) o.label(k.s[0] + 12, k.s[1] + 8, partSays(l, part)); }
        if (is(act, l, 'target')) { const t = targetAt(l).s; o.label(t[0] + 14, t[1] + 8, partSays(l, 'target')); }
      }
      for (const m of away) drawMark(m);
    },
  };
}
