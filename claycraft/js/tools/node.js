// The node tool: edit the points, handles and curves of every selected shape and line at once ("the set"), and the width of a tube at
// each point. A press on anything of any of them works on that one; picked points (store.ui.nodes) move together, whoever they belong to.
// Two or more picked points have a box round them (2026-12-27: "i need to be able to transform points together when they're selected"): its
// square handles scale and stretch the points, the round knob above it turns them. Their curve handles go along, so the shape between them keeps its look.
import { clamp, dist, fmt, tangent, splitSegment, nearestOnPath, smoothNode, pickIndex, byItem, pathHull, nodesInRect } from './util.js';
import { CURSOR, resizeCursor } from './overlay.js';

const REACH = 7;
const BOX = { PAD: 12, STEM: 22, REACH: 8, HANDLES: [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] };   // the box round picked points: screen px clear of them, the stem of its rotate knob, how near a press must be

export function createNodeTool(T, select) {
  const { app, S, D, shapes, o } = T, C = o.C;
  let hot = null, lastPress = null, index = null, indexOf = null;   // hot = what is under the cursor

  const frozen = f => f.item.locked || f.layer.locked;
  const shown = () => S.ui.selection.map(id => S.item(id)).filter(f => f && f.item.paths && f.item.visible && f.layer.visible);
  const theSet = () => shown().filter(f => !frozen(f));   // the shapes whose points can be edited now, the primary last
  const picks = () => { if (indexOf !== S.ui.nodes) { indexOf = S.ui.nodes; index = pickIndex(indexOf); } return index; };   // the store never changes the list in place
  const picked = (id, pi, ni) => picks().has(id, pi, ni);
  const same = (a, b) => a.item === b.item && a.path === b.path && a.node === b.node;
  const spot = h => ({ item: h.item, path: h.path, node: h.node });
  const live = () => { const ok = new Set(theSet().map(f => f.item.id)); return S.ui.nodes.filter(n => ok.has(n.item)); };   // the picked points that may be changed
  const screen = (it, x, y) => app.toScreen(...D.toCanvas(it, x, y));
  /** The same as a function of a point, with the sines worked out once: for going through all the points of an item. */
  const place = it => { const o0 = screen(it, 0, 0), a = screen(it, 1, 0), b = screen(it, 0, 1), ax = a[0] - o0[0], ay = a[1] - o0[1], bx = b[0] - o0[0], by = b[1] - o0[1]; return (x, y) => [o0[0] + ax * x + bx * y, o0[1] + ay * x + by * y]; };
  /** Can anything of the item (curves, points, handles) lie within the canvas rectangle, give or take pad screen px? */
  const near = (it, x0, y0, x1, y1, pad) => { const b = pathHull(it, D.toCanvas), k = pad / S.ui.view.zoom; return !!b && b.x1 + k >= x0 && b.x0 - k <= x1 && b.y1 + k >= y0 && b.y0 - k <= y1; };
  const inView = (q, m = 12) => { const v = app.viewSize(); return q[0] > -m && q[1] > -m && q[0] < v[0] + m && q[1] < v[1] + m; };
  const local = (it, dx, dy) => { const a = D.toLocal(it, dx, dy), b = D.toLocal(it, 0, 0); return [a[0] - b[0], a[1] - b[1]]; };   // a direction
  const usedHandles = (path, i) => { const n = path.nodes.length, r = []; if (path.closed || i > 0) r.push('i'); if (path.closed || i < n - 1) r.push('o'); return r; };
  /** Where the width handles of a tube node sit (local), one per side in use: on the edge, but never on top of the node. */
  const widthSpots = (it, pi, i) => { const path = it.paths[pi], n = path.nodes[i], t = tangent(path, i), r = Math.max(it.width * n.w / 2, 12 / (S.ui.view.zoom * it.scale)); return (picked(it.id, pi, i) ? [1, -1] : [1]).map(side => ({ side, nx: -t[1] * side, ny: t[0] * side, x: n.x - t[1] * side * r, y: n.y + t[0] * side * r })); };

  /** What of these items lies under the pointer: { item, kind: 'node' | 'handle' | 'width' | 'curve', ... }. On equal terms a picked point wins, then the primary. */
  function find(p, list = theSet()) {
    if (!S.ui.overlays) return null; list = list.filter(f => near(f.item, p.x, p.y, p.x, p.y, REACH + 14)).reverse(); let best = null, bd = Infinity;
    const offer = (it, kind, q, bonus, more) => { const d = dist(q[0], q[1], p.sx, p.sy); if (d <= REACH && d - bonus < bd) { bd = d - bonus; best = { item: it.id, kind, ...more }; } };
    for (const { item: it } of list) { const at = place(it), any = picks().any(it.id); it.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => {
      const on = any && picked(it.id, pi, ni), q = at(n.x, n.y); offer(it, 'node', q, on ? 2.01 : 2, { path: pi, node: ni });
      if (on) for (const s of usedHandles(path, ni)) { const hx = n[s + 'x'], hy = n[s + 'y']; if (hx || hy) offer(it, 'handle', at(n.x + hx, n.y + hy), 0, { path: pi, node: ni, side: s }); }
    })); }
    if (best) return best;
    for (const { item: it } of list) if (it.type === 'tube') { const at = place(it); it.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => { for (const w of widthSpots(it, pi, ni)) offer(it, 'width', at(w.x, w.y), 0, { path: pi, node: ni, spot: w }); })); }
    if (best) return best;
    for (const { item: it } of list) {
      const l = D.toLocal(it, p.x, p.y), k = it.scale * S.ui.view.zoom;
      it.paths.forEach((path, pi) => { const q = (app.geom.nearestOnPath || nearestOnPath)(path, l[0], l[1]); if (q && q.dist * k <= 6 && q.dist * k < bd) { bd = q.dist * k; best = { item: it.id, kind: 'curve', path: pi, seg: q.seg, t: q.t, x: q.x, y: q.y }; } });
    }
    return best;
  }
  /** The topmost shape or line under the pointer; paint has no points, so this tool looks through it. */
  const body = p => shapes.top(p.x, p.y, 3 / S.ui.view.zoom, it => !!it.paths);
  /** Change the nodes of one item: fn(paths) gets the draft's paths. */
  const edit = (label, id, fn) => T.step(label, d => { const f = D.findItem(d, id); if (f) fn(f.item.paths); });
  /** Change several points, of any items, in one step: fn(node of the draft, the node as it was, its item). from: id -> the item as it was. */
  const editPoints = (label, list, from, fn) => { const by = byItem(list); T.step(label, d => { for (const [id, l] of by) { const f = D.findItem(d, id), was = from.get(id); if (f) for (const k of l) fn(f.item.paths[k.path].nodes[k.node], was.paths[k.path].nodes[k.node], was); } }); };
  const asTheyAre = list => new Map([...byItem(list).keys()].map(id => [id, S.item(id).item]));
  /** Turn one handle so that it lines up with the direction (x, y), keeping its length. */
  const align = (n, s, x, y) => { const l = Math.hypot(n[s + 'x'], n[s + 'y']), k = Math.hypot(x, y); if (l && k) { n[s + 'x'] = x / k * l; n[s + 'y'] = y / k * l; } };

  function dragNodes(p, h, it, wasPicked, twice) {
    const me = spot(h); let list = null, from = null, d = [0, 0];
    return {
      slop: 3, cursor: CURSOR.nodeMove,
      start(q) {
        if (!wasPicked) S.selectNodes(q.shift ? [...S.ui.nodes, me] : [me]);
        list = p.alt ? [me] : live(); from = asTheyAre(list);
      },
      move(q) {
        if (p.alt) {   // pull a fresh pair of handles out of the node
          const v = T.angle(q.x - p.x, q.y - p.y, q.shift), l = local(it, v[0], v[1]);
          edit('Pull handles', it.id, P => { const n = P[h.path].nodes[h.node]; n.ox = l[0]; n.oy = l[1]; n.ix = -l[0]; n.iy = -l[1]; n.c = 0; }); return;
        }
        d = T.neat(q.x - p.x, q.y - p.y, q.shift); const by = new Map([...from].map(([id, was]) => [id, local(was, d[0], d[1])]));   // the same way on the canvas, in each item's own space
        editPoints(list.length > 1 ? 'Move points' : 'Move point', list, from, (n, a, was) => { const l = by.get(was.id); n.x = a.x + l[0]; n.y = a.y + l[1]; });
      },
      up(q, moved) {
        if (moved) return; if (twice) { lastPress = null; toggle(it, h); return; }
        if (p.shift) S.selectNodes(wasPicked ? S.ui.nodes.filter(n => !same(n, me)) : [...S.ui.nodes, me]); else S.selectNodes([me]);
      },
      draw() { if (list && !p.alt) T.readout(`${fmt(d[0])}, ${fmt(d[1])}`); },
    };
  }
  /** The canvas rectangle round the picked points that may be changed, or null with fewer than two (or all in one spot). */
  function bounds() {
    const list = live(); if (list.length < 2) return null; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [id, l] of byItem(list)) { const it = S.item(id).item; for (const k of l) { const n = it.paths[k.path].nodes[k.node], c = D.toCanvas(it, n.x, n.y); x0 = Math.min(x0, c[0]); y0 = Math.min(y0, c[1]); x1 = Math.max(x1, c[0]); y1 = Math.max(y1, c[1]); } }
    return x1 - x0 < 1e-6 && y1 - y0 < 1e-6 ? null : { x0, y0, x1, y1, list };
  }
  /** The box on the screen: its corners and its handles ({ kind: 'scale' | 'stretch' | 'rotate', u, v, sx, sy }). A side the points do not spread along has no handles. */
  function frame(b) {
    const a = app.toScreen(b.x0, b.y0), c = app.toScreen(b.x1, b.y1), X0 = a[0] - BOX.PAD, Y0 = a[1] - BOX.PAD, X1 = c[0] + BOX.PAD, Y1 = c[1] + BOX.PAD, mx = (X0 + X1) / 2, my = (Y0 + Y1) / 2;
    const wide = b.x1 - b.x0 > 1e-6, tall = b.y1 - b.y0 > 1e-6, hs = [];
    for (const [u, v] of BOX.HANDLES) { if (u && !wide || v && !tall) continue; if (!u && X1 - X0 < 40 || !v && Y1 - Y0 < 40) continue; hs.push({ kind: u && v ? 'scale' : 'stretch', u, v, sx: mx + u * (X1 - X0) / 2, sy: my + v * (Y1 - Y0) / 2 }); }
    hs.push({ kind: 'rotate', u: 0, v: -1, sx: mx, sy: Y0 - BOX.STEM, base: [mx, Y0] });
    return { corners: [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]], handles: hs };
  }
  /** The handle of the box under the pointer: { h, b } or null. */
  function boxHit(p) {
    if (!S.ui.overlays) return null; const b = bounds(); if (!b) return null; let best = null, bd = BOX.REACH;
    for (const h of frame(b).handles) { const d = dist(h.sx, h.sy, p.sx, p.sy); if (d <= bd) { bd = d; best = h; } }
    return best && { h: best, b };
  }
  /** Scale, stretch or turn the picked points together, on the canvas, whichever items they belong to. Scaling goes from the opposite side
   *  (Alt: from the middle; Shift: both ways alike); turning goes round the middle (Shift: steps of 15 degrees). */
  function dragBox(p, h, b) {
    const list = b.list, from = asTheyAre(list), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; let text = '';
    const put = (label, M) => editPoints(label, list, from, (n, a, was) => {
      const at = (x, y) => { const c = D.toCanvas(was, x, y); return D.toLocal(was, M[0] * c[0] + M[2] * c[1] + M[4], M[1] * c[0] + M[3] * c[1] + M[5]); };
      const q = at(a.x, a.y), i = at(a.x + a.ix, a.y + a.iy), e = at(a.x + a.ox, a.y + a.oy);
      n.x = q[0]; n.y = q[1]; n.ix = i[0] - q[0]; n.iy = i[1] - q[1]; n.ox = e[0] - q[0]; n.oy = e[1] - q[1];
    });
    return {
      slop: 2, box: true, cursor: h.kind === 'rotate' ? CURSOR.rotate : resizeCursor(h.u, h.v),
      move(q) {
        if (h.kind === 'rotate') {
          let deg = (Math.atan2(q.y - cy, q.x - cx) - Math.atan2(p.y - cy, p.x - cx)) * 180 / Math.PI; deg = ((deg + 540) % 360) - 180; if (q.shift) deg = Math.round(deg / 15) * 15;
          const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); put('Rotate points', [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]); text = `${fmt(deg)}°`; return;
        }
        const ax = q.alt || !h.u ? cx : h.u > 0 ? b.x0 : b.x1, ay = q.alt || !h.v ? cy : h.v > 0 ? b.y0 : b.y1, hx = h.u > 0 ? b.x1 : b.x0, hy = h.v > 0 ? b.y1 : b.y0;
        let kx = h.u ? (hx + q.x - p.x - ax) / (hx - ax) : 1, ky = h.v ? (hy + q.y - p.y - ay) / (hy - ay) : 1;
        if (q.shift) { const k = !h.v ? kx : !h.u ? ky : Math.abs(kx - 1) > Math.abs(ky - 1) ? kx : ky; kx = ky = k; }
        const safe = k => Math.abs(k) < 1e-3 ? (k < 0 ? -1e-3 : 1e-3) : k; kx = safe(kx); ky = safe(ky);
        put(kx === ky ? 'Scale points' : 'Stretch points', [kx, 0, 0, ky, ax - kx * ax, ay - ky * ay]); text = kx === ky ? `${fmt(kx * 100)} %` : `${fmt(kx * 100)} %, ${fmt(ky * 100)} %`;
      },
      up() {},
      draw() { if (text) T.readout(text); },
    };
  }
  function dragHandle(p, h, it) {
    const a = it.paths[h.path].nodes[h.node], s = h.side, other = s === 'i' ? 'o' : 'i', c0 = D.toCanvas(it, a.x, a.y), h0 = D.toCanvas(it, a.x + a[s + 'x'], a.y + a[s + 'y']);
    let broken = false;
    return {
      slop: 2, cursor: CURSOR.nodeMove,
      move(q) {
        const v = T.angle(h0[0] - c0[0] + q.x - p.x, h0[1] - c0[1] + q.y - p.y, q.shift), l = local(it, v[0], v[1]); if (q.alt) broken = true;
        edit('Move handle', it.id, P => { const n = P[h.path].nodes[h.node]; Object.assign(n, a); n[s + 'x'] = l[0]; n[s + 'y'] = l[1]; if (broken) n.c = 1; else if (!n.c) align(n, other, -l[0], -l[1]); });
      },
      up() {},
    };
  }
  function dragWidth(p, h, it) {
    const path = it.paths[h.path], a = path.nodes[h.node], w = h.spot, list = picked(it.id, h.path, h.node) ? live().filter(n => S.item(n.item).item.type === 'tube') : [spot(h)], from = asTheyAre(list);   // outlines have no width
    const reach = q => { const l = D.toLocal(it, q.x, q.y); return (l[0] - a.x) * w.nx + (l[1] - a.y) * w.ny; }, slack = reach(p) - it.width * a.w / 2; let now = a.w;
    return {
      slop: 2, cursor: 'grabbing',
      move(q) {
        now = clamp(Math.max(0, reach(q) - slack) * 2 / it.width, 0.02, 20); const k = now / a.w;
        editPoints('Tube width', list, from, (n, a) => { n.w = clamp(a.w * k, 0.02, 20); });
      },
      up(q, moved) { if (!moved) S.selectNodes([spot(h)]); },
      draw() { T.readout(`width ${fmt(now * it.width)}`); },
    };
  }
  /** Drag bends the curve so that the grabbed spot follows the cursor; a plain click puts a point there. */
  function dragCurve(p, h, it) {
    const N = it.paths[h.path].nodes, bi = (h.seg + 1) % N.length, a = N[h.seg], b = N[bi], t = clamp(h.t, 0.08, 0.92), u = 1 - t;
    const share = t <= 1 / 6 ? 0 : t <= 0.5 ? Math.pow((6 * t - 1) / 2, 3) / 2 : t <= 5 / 6 ? (1 - Math.pow((6 * u - 1) / 2, 3)) / 2 + 0.5 : 1;
    return {
      slop: 3, cursor: 'grabbing',
      move(q) {
        const l = local(it, q.x - p.x, q.y - p.y), ka = (1 - share) / (3 * t * u * u), kb = share / (3 * t * t * u);
        edit('Bend curve', it.id, P => {
          const m = P[h.path].nodes[h.seg], n = P[h.path].nodes[bi]; Object.assign(m, a); Object.assign(n, b);
          m.ox = a.ox + l[0] * ka; m.oy = a.oy + l[1] * ka; n.ix = b.ix + l[0] * kb; n.iy = b.iy + l[1] * kb;
          if (!m.c && ka) align(m, 'i', -m.ox, -m.oy); if (!n.c && kb) align(n, 'o', -n.ix, -n.iy);
        });
      },
      up(q, moved) {
        if (moved) return; if (p.shift && slim(it, h) && part(it.id)) return; const r = (app.geom.splitSegment || splitSegment)(it.paths[h.path], h.seg, h.t);
        edit('Add point', it.id, P => { P[h.path] = structuredClone(r.path); }); S.selectNodes([{ item: it.id, path: h.path, node: r.index }]); lastPress = null;
      },
    };
  }
  function toggle(it, h) {
    const path = it.paths[h.path], n = path.nodes[h.node], corner = !n.c;
    edit(corner ? 'Corner point' : 'Smooth point', it.id, P => {
      if (corner) { Object.assign(P[h.path].nodes[h.node], { c: 1, ix: 0, iy: 0, ox: 0, oy: 0 }); return; }
      let m = app.geom.setNodeKind ? app.geom.setNodeKind(path, h.node, false).nodes[h.node] : smoothNode(path, h.node); if (!m.ix && !m.iy && !m.ox && !m.oy) m = smoothNode(path, h.node); P[h.path].nodes[h.node] = { ...m, c: 0 };
    });
    S.selectNodes([spot(h)]);
  }

  /** Take a shape out of the set, unless it is the last one. Its points are no longer picked, those of the others stay. */
  function part(id) { if (theSet().length < 2) return false; S.select(S.ui.selection.filter(i => i !== id), { keepNodes: true }); return true; }
  /** Is a line so thin on the screen that its middle, which takes the press, covers all of it? */
  function slim(it, h) { if (it.type !== 'tube') return false; const N = it.paths[h.path].nodes, a = N[h.seg], b = N[(h.seg + 1) % N.length]; return it.width * (a.w + (b.w - a.w) * h.t) / 2 * it.scale * S.ui.view.zoom < 9; }

  return {
    down(p) {
      const h = find(p), prev = lastPress; lastPress = h && h.kind === 'node' ? h : null;
      const bh = !h || h.kind === 'curve' ? boxHit(p) : null; if (bh) return dragBox(p, bh.h, bh.b);   // a point or a handle under the pointer goes first, the box before a curve
      if (h) {
        const it = S.item(h.item).item;
        if (h.kind === 'node') return dragNodes(p, h, it, picked(h.item, h.path, h.node), p.dbl && !p.shift && prev && same(prev, h));
        if (h.kind === 'handle') return dragHandle(p, h, it);
        if (h.kind === 'width') return dragWidth(p, h, it);
        return dragCurve(p, h, it);
      }
      const l = find(p, shown().filter(frozen)); if (l) app.status(`${S.item(l.item).item.name} is locked`, 'warn');
      return T.marquee(p, {   // points only: the selection is never touched by it
        list: r => { const out = []; for (const { item } of theSet()) if (near(item, r.x0, r.y0, r.x1, r.y1, 0)) out.push(...nodesInRect(item, r, D.toCanvas)); return out; },
        show: list => { const K = kit(); for (const [id, l] of byItem(list)) { const it = S.item(id).item, at = place(it); for (const k of l) K.node(it.paths[k.path].nodes[k.node], at, true); } K.ink(); },
        done: (list, q) => S.selectNodes(q.shift ? [...S.ui.nodes, ...list.filter(k => !picked(k.item, k.path, k.node))] : list),
        click: q => {
          const top = body(q), id = top && top.item.id, set = theSet(), sel = S.ui.selection;
          if (!top) {
            if (!set.length) { const other = shapes.top(q.x, q.y, 3 / S.ui.view.zoom); if (other) S.select([other.item.id], { add: q.shift }); else if (!q.shift) S.select([]); }   // nothing being edited: as the select tool
            else if (!q.shift && S.ui.nodes.length) S.selectNodes([]);
          } else if (!sel.includes(id)) S.select([id], { add: set.length > 0 || q.shift, keepNodes: true });   // one piece, also out of a group
          else if (q.shift) part(id);
          else if (id !== sel[sel.length - 1]) S.select([...sel.filter(i => i !== id), id]);   // becomes the primary; no point stays picked
          else if (S.ui.nodes.length) S.selectNodes([]);
        },
      });
    },
    hover(p) {
      hot = find(p); const bh = !hot || hot.kind === 'curve' ? boxHit(p) : null; if (bh) { hot = { kind: 'box', u: bh.h.u, v: bh.h.v, is: bh.h.kind }; return bh.h.kind === 'rotate' ? CURSOR.rotate : resizeCursor(bh.h.u, bh.h.v); }
      if (hot) return hot.kind === 'curve' ? CURSOR.nodeAdd : hot.kind === 'width' ? 'grab' : CURSOR.nodeMove;
      if (find(p, shown().filter(frozen))) return 'not-allowed';
      const top = body(p) || (!theSet().length && shapes.top(p.x, p.y, 3 / S.ui.view.zoom)); if (top && !S.ui.selection.includes(top.item.id)) hot = { kind: 'item', id: top.item.id }; return CURSOR.node;
    },
    leave() { hot = null; },
    draw(show) {
      if (!show && !T.g) return; const [vw, vh] = app.viewSize(), v0 = app.toCanvas(0, 0), v1 = app.toCanvas(vw, vh), seen = f => near(f.item, v0[0], v0[1], v1[0], v1[1], 24);
      if (show && hot && hot.kind === 'item' && !T.g) select.outline(S.item(hot.id), 0.5);
      const set = theSet(), ids = new Set(set.map(f => f.item.id)); for (const id of S.ui.selection) if (!ids.has(id)) select.outline(S.item(id), 0.5);   // paint, and what is locked
      const list = set.filter(seen); if (!list.length) return; const isHot = (kind, id, pi, ni) => hot && hot.kind === kind && hot.item === id && hot.path === pi && hot.node === ni;
      for (const { item: it } of list) if (it.type === 'tube') o.polys(shapes.polys(it).polys, it, C.accent, { alpha: 0.4, halo: false });
      for (const { item: it } of list) { o.ctx.beginPath(); for (const p of it.paths) o.trace(p, it); o.inkNow(C.accent); }
      const K = kit();
      for (const { item: it } of list) if (it.type === 'tube') { const at = place(it); it.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => { const a = at(n.x, n.y); if (inView(a, 400)) for (const w of widthSpots(it, pi, ni)) {
        const b = at(w.x, w.y), on = isHot('width', it.id, pi, ni) && hot.spot.side === w.side; if (!inView(a) && !inView(b)) continue;
        K.stem(a, b); K.knob('diamond', b, on ? 11 : 9, on ? C.white : C.accent2);
      } })); }
      o.segs(K.stems.splice(0), C.accent2, { alpha: 0.6, halo: false, dash: [2, 2] }); K.ink();
      if (hot && hot.kind === 'curve' && !T.g && S.item(hot.item)) { const q = screen(S.item(hot.item).item, hot.x, hot.y); o.knob('round', q[0], q[1], 5, C.white); }
      const by = byItem(S.ui.nodes); for (const { item: it } of list) { const l = by.get(it.id); if (!l) continue; const at = place(it); for (const k of l) {
        const path = it.paths[k.path], n = path.nodes[k.node], a = at(n.x, n.y); for (const s of usedHandles(path, k.node)) {
          const hx = n[s + 'x'], hy = n[s + 'y']; if (!hx && !hy) continue; const b = at(n.x + hx, n.y + hy); if (!inView(a, 0) && !inView(b)) continue;
          K.stem(a, b); const on = isHot('handle', it.id, k.path, k.node) && hot.side === s; K.knob('round', b, on ? 9 : 7, on ? C.white : C.accent2);
        } } }
      o.segs(K.stems.splice(0), C.accent2); K.ink();
      for (const { item: it } of list) { const at = place(it), any = picks().any(it.id); it.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => K.node(n, at, any && picked(it.id, pi, ni), isHot('node', it.id, pi, ni)))); }
      K.ink();
      const b = show && (!T.g || T.g.box) && bounds(); if (b) {   // the box round the picked points; while something else is dragged it would only be in the way
        const f = frame(b); o.poly(f.corners, C.accent2, { dash: [4, 3], alpha: 0.85 }); if (T.g) return;
        const r = f.handles[f.handles.length - 1]; o.seg(r.base[0], r.base[1], r.sx, r.sy, C.accent2);
        for (const h of f.handles) { const on = hot && hot.kind === 'box' && hot.is === h.kind && hot.u === h.u && hot.v === h.v; o.knob(h.kind === 'rotate' ? 'round' : 'square', h.sx, h.sy, (h.kind === 'rotate' ? 9 : h.kind === 'scale' ? 8 : 6) + (on ? 2 : 0), h.kind === 'rotate' ? C.accent2 : C.white, h.kind === 'rotate' ? C.dark : C.accent2); }
      }
    },
  };
  /** Handles collected by look and drawn together, small ones first: a set can have thousands. */
  function kit() {
    const by = new Map(), K = {
      stems: [], stem(a, b) { K.stems.push([a, b]); },
      knob(shape, q, size, fill) { const key = size + shape + fill; let g = by.get(key); if (!g) by.set(key, g = { shape, size, fill, at: [] }); g.at.push(q); },
      node(n, at, on, hover) { const q = at(n.x, n.y); if (inView(q)) K.knob(n.c ? 'square' : 'round', q, on || hover ? 9 : 7, on ? C.white : C.accent); },
      ink() { for (const g of [...by.values()].sort((a, b) => a.size - b.size)) o.knobs(g.shape, g.at, g.size, g.fill, C.dark); by.clear(); },
    }; return K;
  }
}
