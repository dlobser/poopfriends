// The node tool: edit the points, handles and curves of the primary item, and the width of a tube at each point.
import { clamp, dist, fmt, tangent, splitSegment, nearestOnPath, smoothNode } from './util.js';
import { CURSOR } from './overlay.js';

const REACH = 7;

export function createNodeTool(T, select) {
  const { app, S, D, shapes, o } = T, C = o.C;
  let hot = null, lastPress = null;   // hot = what is under the cursor

  const prim = () => { const f = S.primary(); return f && f.item.paths && f.item.visible && f.layer.visible ? f : null; };
  const frozen = f => f.item.locked || f.layer.locked;
  const picked = (pi, ni) => S.ui.nodes.some(n => n.path === pi && n.node === ni);
  const screen = (it, x, y) => app.toScreen(...D.toCanvas(it, x, y));
  const local = (it, dx, dy) => { const a = D.toLocal(it, dx, dy), b = D.toLocal(it, 0, 0); return [a[0] - b[0], a[1] - b[1]]; };   // a direction
  const usedHandles = (path, i) => { const n = path.nodes.length, r = []; if (path.closed || i > 0) r.push('i'); if (path.closed || i < n - 1) r.push('o'); return r; };
  /** Where the width handles of a tube node sit (local), one per side in use: on the edge, but never on top of the node. */
  const widthSpots = (it, pi, i) => { const path = it.paths[pi], n = path.nodes[i], t = tangent(path, i), r = Math.max(it.width * n.w / 2, 12 / (S.ui.view.zoom * it.scale)); return (picked(pi, i) ? [1, -1] : [1]).map(side => ({ side, nx: -t[1] * side, ny: t[0] * side, x: n.x - t[1] * side * r, y: n.y + t[0] * side * r })); };

  function find(p) {
    const f = prim(); if (!f || !S.ui.overlays) return null; const it = f.item; let best = null, bd = Infinity;
    const offer = (kind, x, y, bonus, more) => { const q = screen(it, x, y), d = dist(q[0], q[1], p.sx, p.sy); if (d <= REACH && d - bonus < bd) { bd = d - bonus; best = { kind, ...more }; } };
    it.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => {
      offer('node', n.x, n.y, 2, { path: pi, node: ni });
      if (picked(pi, ni)) for (const s of usedHandles(path, ni)) { const hx = n[s + 'x'], hy = n[s + 'y']; if (hx || hy) offer('handle', n.x + hx, n.y + hy, 0, { path: pi, node: ni, side: s }); }
    }));
    if (best) return best;
    if (it.type === 'tube') it.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => { for (const w of widthSpots(it, pi, ni)) offer('width', w.x, w.y, 0, { path: pi, node: ni, spot: w }); }));
    if (best) return best;
    const l = D.toLocal(it, p.x, p.y), k = it.scale * S.ui.view.zoom;
    it.paths.forEach((path, pi) => { const q = (app.geom.nearestOnPath || nearestOnPath)(path, l[0], l[1]); if (q && q.dist * k <= 6 && q.dist < bd) { bd = q.dist; best = { kind: 'curve', path: pi, seg: q.seg, t: q.t, x: q.x, y: q.y }; } });
    return best;
  }
  /** Change the nodes of the item: fn(paths) gets the draft's paths. */
  const edit = (label, id, fn) => T.step(label, d => { const f = D.findItem(d, id); if (f) fn(f.item.paths); });
  /** Turn one handle so that it lines up with the direction (x, y), keeping its length. */
  const align = (n, s, x, y) => { const l = Math.hypot(n[s + 'x'], n[s + 'y']), k = Math.hypot(x, y); if (l && k) { n[s + 'x'] = x / k * l; n[s + 'y'] = y / k * l; } };

  function dragNodes(p, h, it, wasPicked, twice) {
    let list = null, d = [0, 0];
    return {
      slop: 3, cursor: CURSOR.nodeMove,
      start(q) {
        if (!picked(h.path, h.node)) S.selectNodes(q.shift ? [...S.ui.nodes, { path: h.path, node: h.node }] : [{ path: h.path, node: h.node }]);
        list = p.alt ? [{ path: h.path, node: h.node }] : S.ui.nodes.slice();
      },
      move(q) {
        if (p.alt) {   // pull a fresh pair of handles out of the node
          const v = T.angle(q.x - p.x, q.y - p.y, q.shift), l = local(it, v[0], v[1]);
          edit('Pull handles', it.id, P => { const n = P[h.path].nodes[h.node]; n.ox = l[0]; n.oy = l[1]; n.ix = -l[0]; n.iy = -l[1]; n.c = 0; }); return;
        }
        d = T.neat(q.x - p.x, q.y - p.y, q.shift); const l = local(it, d[0], d[1]);
        edit(list.length > 1 ? 'Move points' : 'Move point', it.id, P => { for (const k of list) { const n = P[k.path].nodes[k.node], a = it.paths[k.path].nodes[k.node]; n.x = a.x + l[0]; n.y = a.y + l[1]; } });
      },
      up(q, moved) {
        if (moved) return; if (twice) { lastPress = null; toggle(it, h); return; } const me = { path: h.path, node: h.node };
        if (p.shift) S.selectNodes(wasPicked ? S.ui.nodes.filter(n => n.path !== me.path || n.node !== me.node) : [...S.ui.nodes, me]); else S.selectNodes([me]);
      },
      draw() { if (list && !p.alt) T.readout(`${fmt(d[0])}, ${fmt(d[1])}`); },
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
    const path = it.paths[h.path], a = path.nodes[h.node], w = h.spot, list = picked(h.path, h.node) ? S.ui.nodes.slice() : [{ path: h.path, node: h.node }];
    const reach = q => { const l = D.toLocal(it, q.x, q.y); return (l[0] - a.x) * w.nx + (l[1] - a.y) * w.ny; }, slack = reach(p) - it.width * a.w / 2; let now = a.w;
    return {
      slop: 2, cursor: 'grabbing',
      move(q) {
        now = clamp(Math.max(0, reach(q) - slack) * 2 / it.width, 0.02, 20); const k = now / a.w;
        edit('Tube width', it.id, P => { for (const m of list) P[m.path].nodes[m.node].w = clamp(it.paths[m.path].nodes[m.node].w * k, 0.02, 20); });
      },
      up(q, moved) { if (!moved) S.selectNodes([{ path: h.path, node: h.node }]); },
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
        if (moved) return; const r = (app.geom.splitSegment || splitSegment)(it.paths[h.path], h.seg, h.t);
        edit('Add point', it.id, P => { P[h.path] = structuredClone(r.path); }); S.selectNodes([{ path: h.path, node: r.index }]); lastPress = null;
      },
    };
  }
  function toggle(it, h) {
    const path = it.paths[h.path], n = path.nodes[h.node], corner = !n.c;
    edit(corner ? 'Corner point' : 'Smooth point', it.id, P => {
      if (corner) { Object.assign(P[h.path].nodes[h.node], { c: 1, ix: 0, iy: 0, ox: 0, oy: 0 }); return; }
      let m = app.geom.setNodeKind ? app.geom.setNodeKind(path, h.node, false).nodes[h.node] : smoothNode(path, h.node); if (!m.ix && !m.iy && !m.ox && !m.oy) m = smoothNode(path, h.node); P[h.path].nodes[h.node] = { ...m, c: 0 };
    });
    S.selectNodes([{ path: h.path, node: h.node }]);
  }

  return {
    down(p) {
      const h = find(p), f = prim(), prev = lastPress; lastPress = h && h.kind === 'node' ? h : null;
      if (h && !frozen(f)) {
        const it = f.item;
        if (h.kind === 'node') return dragNodes(p, h, it, picked(h.path, h.node), p.dbl && !p.shift && prev && prev.path === h.path && prev.node === h.node);
        if (h.kind === 'handle') return dragHandle(p, h, it);
        if (h.kind === 'width') return dragWidth(p, h, it);
        return dragCurve(p, h, it);
      }
      if (h) app.status(`${f.item.name} is locked`, 'warn');
      return T.marquee(p, {
        list: r => { const g = prim(), out = []; if (g && !frozen(g)) g.item.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => { const q = D.toCanvas(g.item, n.x, n.y); if (q[0] >= r.x0 && q[0] <= r.x1 && q[1] >= r.y0 && q[1] <= r.y1) out.push({ path: pi, node: ni }); })); return out; },
        show: list => { const g = prim(); if (g) for (const k of list) knob(g.item, g.item.paths[k.path].nodes[k.node], true); },
        done: (list, q) => S.selectNodes(q.shift ? [...S.ui.nodes, ...list.filter(k => !picked(k.path, k.node))] : list),
        click: q => {
          const top = shapes.top(q.x, q.y, 3 / S.ui.view.zoom);
          if (top && !S.ui.selection.includes(top.item.id)) S.select([top.item.id], { add: q.shift });
          else if (top && (!f || top.item.id !== f.item.id)) S.select([...S.ui.selection.filter(i => i !== top.item.id), top.item.id]);
          else if (S.ui.nodes.length) { if (!q.shift) S.selectNodes([]); } else if (!top && !q.shift) S.select([]);
        },
      });
    },
    hover(p) {
      hot = find(p); const f = prim(); if (hot) { if (frozen(f)) return 'not-allowed'; return hot.kind === 'curve' ? CURSOR.nodeAdd : hot.kind === 'width' ? 'grab' : CURSOR.nodeMove; }
      const top = shapes.top(p.x, p.y, 3 / S.ui.view.zoom); if (top && !(f && top.item.id === f.item.id)) hot = { kind: 'item', id: top.item.id }; return CURSOR.node;
    },
    leave() { hot = null; },
    draw(show) {
      if (!show && !T.g) return;
      if (show && hot && hot.kind === 'item' && !T.g) select.outline(S.item(hot.id), 0.5);
      const f = prim(); for (const id of S.ui.selection) if (!f || id !== f.item.id) select.outline(S.item(id), 0.5);
      if (!f) return; const it = f.item;
      if (it.type === 'tube') o.polys(shapes.polys(it).polys, it, C.accent, { alpha: 0.4, halo: false });
      for (const p of it.paths) o.path(p, it, C.accent);
      if (frozen(f)) return;
      if (it.type === 'tube') it.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => { for (const w of widthSpots(it, pi, ni)) {
        const a = screen(it, n.x, n.y), b = screen(it, w.x, w.y), on = hot && hot.kind === 'width' && hot.path === pi && hot.node === ni && hot.spot.side === w.side;
        o.seg(a[0], a[1], b[0], b[1], C.accent2, { alpha: 0.6, halo: false, dash: [2, 2] }); o.knob('diamond', b[0], b[1], on ? 11 : 9, on ? C.white : C.accent2);
      } }));
      if (hot && hot.kind === 'curve' && !T.g) { const q = screen(it, hot.x, hot.y); o.knob('round', q[0], q[1], 5, C.white); }
      it.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => { if (picked(pi, ni)) for (const s of usedHandles(path, ni)) {
        const hx = n[s + 'x'], hy = n[s + 'y']; if (!hx && !hy) continue; const a = screen(it, n.x, n.y), b = screen(it, n.x + hx, n.y + hy);
        o.seg(a[0], a[1], b[0], b[1], C.accent2); const on = hot && hot.kind === 'handle' && hot.path === pi && hot.node === ni && hot.side === s; o.knob('round', b[0], b[1], on ? 9 : 7, on ? C.white : C.accent2);
      } }));
      it.paths.forEach((path, pi) => path.nodes.forEach((n, ni) => knob(it, n, picked(pi, ni), hot && hot.kind === 'node' && hot.path === pi && hot.node === ni)));
    },
  };
  function knob(it, n, on, hover) { const q = screen(it, n.x, n.y); o.knob(n.c ? 'square' : 'round', q[0], q[1], on || hover ? 9 : 7, on ? C.white : C.accent, C.dark); }
}
