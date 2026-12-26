// The outline and line tools: freehand, pen, rectangle, ellipse and straight line.
import { clamp, dist, fmt, cleanStroke, trimOvershoot, penWidth, penNodes, tubeSamples } from './util.js';
import { CURSOR } from './overlay.js';

const node = (x, y, c = 0, w = 1) => ({ x, y, ix: 0, iy: 0, ox: 0, oy: 0, c, w });
const NEAR = 8, TINY = 8;   // screen px: closing distance of the pen, smallest stroke that counts
const LONG = 1200;           // cleaned points (2 screen px apart) that a freehand stroke may have before its clay is fitted piece by piece

export function createDraw(T) {
  const { app, S, D, o } = T, C = o.C;
  let pen = null;   // the pen path in progress: { tool, nodes (canvas space), at, near }

  const px = () => 1 / S.ui.view.zoom;
  const layerReady = () => { const l = S.activeLayer(); if (l.locked || !l.visible) { app.status(`Layer "${l.name}" is ${l.locked ? 'locked' : 'hidden'}. Choose another layer to draw on.`, 'warn'); return false; } return true; };
  const nodeBounds = path => app.geom.polysBounds([app.geom.flattenPath(path, 0.25)]);

  /** A canvas-space path as an item's place and paths: the origin is the centre of the shape. */
  const place = path => { const b = nodeBounds(path); if (!b) return null; const cx = Math.round((b.x0 + b.x1) * 5) / 10, cy = Math.round((b.y0 + b.y1) * 5) / 10; return { x: cx, y: cy, paths: [{ closed: path.closed, nodes: path.nodes.map(n => ({ ...n, x: n.x - cx, y: n.y - cy })) }] }; };
  /** Add a finished canvas-space path as a new item. */
  function add(tool, path, name) {
    const at = place(path); if (!at) return null; const ui = S.ui.shape, over = { material: ui.material, color: ui.color || null, surface: { ...ui.surface }, ...at };
    if (name) over.name = name; over.edge = { ...ui.edge }; if (tool === 'line') { over.width = ui.width; over.caps = ui.caps; }   // ui.shape.edge: the wavy edge new lines and shapes start with
    return app.cmd.addItem(D.newItem(tool === 'line' ? 'tube' : 'outline', over), undefined, tool === 'line' ? 'Draw line' : 'Draw outline');
  }
  /** A line as real clay while it is being drawn. The tube goes into the picture as part of the gesture's one undo step (T.step) and is
   *  remade as the stroke grows, but no faster than the picture can follow: a long scribble takes a moment to rebuild, and the pointer
   *  must not wait for it. What the clay does not show yet, the caller draws as an outline (`stale`). */
  function liveLine() {
    let id = null, t0 = -1e9, cost = 0, timer = 0, next = null, dead = false;
    const wait = () => t0 + 2 * (cost + (app.frameMs || 0)) - performance.now();
    const put = (path, last) => {
      const at = place(path); if (!at) return false; const start = performance.now(), opts = last ? { select: [id] } : undefined, ui = S.ui.shape;
      if (id) T.step('Draw line', d => { const f = D.findItem(d, id); if (f) Object.assign(f.item, at); }, opts);
      else { const item = D.newItem('tube', { material: ui.material, color: ui.color || null, surface: { ...ui.surface }, width: ui.width, caps: ui.caps, edge: { ...ui.edge }, ...at }), lid = S.activeLayer().id; id = item.id; T.step('Draw line', d => { (D.findLayer(d, lid) || d.layers[d.layers.length - 1]).items.push(item); }, last ? { select: [id] } : undefined); }
      t0 = start; cost = performance.now() - start; return true;
    };
    const run = () => { timer = 0; if (dead || !next) return; const f = next; next = null; const path = f(); if (path) put(path); };
    const drop = () => { next = null; if (id) { id = null; T.revert(); } };
    return {
      get on() { return !!id; }, get stale() { return !!next; },
      /** Show the path that f() gives, as soon as the picture can follow (at once, or when the last one has been drawn). */
      want(f) { if (dead) return; next = f; const w = wait(); if (w <= 0) run(); else if (!timer) timer = setTimeout(run, w); },
      drop,
      /** The stroke is over: the final path, selected; or nothing, if it came to nothing. */
      finish(path) { dead = true; clearTimeout(timer); next = null; if (!path || !put(path, true)) drop(); },
      stop() { dead = true; clearTimeout(timer); next = null; },
    };
  }

  // ---- freehand ----
  function freehand(p, tool) {
    const pts = [[p.x, p.y, p.pressure]], closed = tool === 'outline', clay = tool === 'line' ? liveLine() : null; let pen = p.pen, shown = 0;
    let kept = [], from = 0;   // for the clay of a very long stroke: the nodes that are settled, and where in the cleaned points the rest begins
    /** The path the stroke makes so far (canvas space), smoothed and fitted as it will be kept; null while it is too small to count.
     *  quick: for the clay shown while drawing. Fitting takes time in proportion to the length, so beyond LONG points only the newest
     *  part is fitted again and the older nodes stay as they are. The stroke is fitted whole once more when it is released. */
    const shape = quick => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      if (pts.length < 3 || Math.hypot(x1 - x0, y1 - y0) < TINY * px() || (closed && Math.min(x1 - x0, y1 - y0) < 3 * px())) return null;
      const s = clamp(S.ui.shape.smooth, 0, 1), tol = 0.7 * Math.pow(20, s) * px();
      const clean = cleanStroke(closed ? trimOvershoot(pts) : pts, 2 * px(), 1 + Math.round(s * 6), closed), flat = clean.map(q => [q[0], q[1]]); if (flat.length < 3) return null;
      const fit = P => { let n = app.geom.fitCurve(P, { tolerance: tol, closed }); if (n.length < (closed ? 3 : 2)) n = app.geom.fitCurve(P, { tolerance: tol / 6, closed }); return n; };
      let nodes;
      if (quick && !closed && (kept.length || flat.length > LONG)) {
        if (from > flat.length - 3) { kept = []; from = 0; }
        const rest = from ? flat.slice(from) : flat, f = fit(rest); if (f.length < 2) return null;
        // the settled part ends in a node that the rest starts from: it keeps the way it came in, and leaves in line with that
        const join = (a, b) => { const l = Math.hypot(a.ix, a.iy), m = Math.hypot(b.ox, b.oy); return a.c || l < 1e-9 ? { ...a, ox: b.ox, oy: b.oy } : { ...a, ox: -a.ix / l * m, oy: -a.iy / l * m }; };
        nodes = kept.length ? [...kept.slice(0, -1), join(kept[kept.length - 1], f[0]), ...f.slice(1)] : f;
        if (rest.length > LONG) {   // settle all but the newest stretch: up to the last node that lies before it
          const at = n => { let b = 0, bd = Infinity; for (let i = 0; i < rest.length; i++) { const d = (rest[i][0] - n.x) ** 2 + (rest[i][1] - n.y) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
          for (let i = f.length - 2; i > 0; i--) { const j = at(f[i]); if (j <= rest.length - LONG / 2) { kept = nodes.slice(0, nodes.length - (f.length - 1 - i)).map(n => ({ ...n })); from += j; break; } }
        }
      } else nodes = fit(flat);
      if (nodes.length < 2) return null;
      if (!closed && pen) { const ui = S.ui.shape; nodes = penNodes(app.geom, nodes, clean, clean.map(q => penWidth(q[2], ui.pressure)), Math.max(0.06 + 0.1 * s, 2 * px() / ui.width)); }
      return { closed, nodes };
    };
    return {
      cursor: CURSOR.pen, live: true,
      move(q) {
        for (const r of q.raw) { const l = pts[pts.length - 1]; if (dist(r.x, r.y, l[0], l[1]) >= px() * 0.5) pts.push([r.x, r.y, r.pressure]); } pen = pen || q.pen;
        if (clay) clay.want(() => { const n = pts.length, s = shape(true); if (s) shown = n; return s; });
      },
      up() { const s = shape(); if (clay) clay.finish(s); else if (s) add(tool, s); },
      cancel() { if (clay) clay.stop(); },
      draw() {
        const rest = clay && clay.on ? pts.slice(Math.max(0, shown - 1)) : pts;   // the clay shows the stroke up to there; the outline, only what it has not caught up with
        if (tool === 'line') { const a = S.ui.shape.pressure; ghostTube(rest.map(q => [q[0], q[1], pen ? penWidth(q[2], a) : 1])); } if (rest.length > 1) o.line(rest, C.accent);
        if (closed && pts.length > 8) o.line([pts[pts.length - 1], pts[0]], C.accent2, { dash: [4, 4], halo: false });
      },
    };
  }
  /** The tube the line will become, with its real width and ends, shown while it is being drawn. pts: [x, y, w]. */
  function ghostTube(pts, closed) {
    const { width, caps } = S.ui.shape; if (pts.length < 2) return;
    o.tube(tubeSamples(pts, width, caps, 0.5 * px() / app.dpr, closed), C.accent, { cap: caps === 'round' ? 'round' : 'butt', closed });
  }

  // ---- rectangle, ellipse, straight line ----
  function boxShape(p, kind) {
    let r = null;
    const make = () => { const w = r.x1 - r.x0, h = r.y1 - r.y0, G = app.geom, path = kind === 'rect' ? (G.rectPath ? G.rectPath(w, h, 0) : rect(w, h)) : (G.ellipsePath ? G.ellipsePath(w / 2, h / 2) : ellipse(w / 2, h / 2)), b = nodeBounds(path), dx = (r.x0 + r.x1 - b.x0 - b.x1) / 2, dy = (r.y0 + r.y1 - b.y0 - b.y1) / 2; return { closed: true, nodes: path.nodes.map(n => ({ ...n, x: n.x + dx, y: n.y + dy })) }; };
    return {
      slop: 3, cursor: CURSOR.pen,
      move(q) {
        let [dx, dy] = T.neat(q.x - p.x, q.y - p.y); if (q.shift) { const m = Math.max(Math.abs(dx), Math.abs(dy)); dx = (dx < 0 ? -1 : 1) * m; dy = (dy < 0 ? -1 : 1) * m; }
        const ax = q.alt ? p.x - dx : p.x, ay = q.alt ? p.y - dy : p.y, bx = p.x + dx, by = p.y + dy; r = { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) };
      },
      up(q, moved) { if (moved && r && Math.min(r.x1 - r.x0, r.y1 - r.y0) >= 3 * px()) add('outline', make(), kind === 'rect' ? 'Rectangle' : 'Ellipse'); },
      draw() { if (!r || r.x1 - r.x0 < 0.01 || r.y1 - r.y0 < 0.01) return; o.path(make(), null, C.accent); T.readout(`${fmt(r.x1 - r.x0)} x ${fmt(r.y1 - r.y0)}`); },
    };
  }
  const rect = (w, h) => ({ closed: true, nodes: [node(0, 0, 1), node(w, 0, 1), node(w, h, 1), node(0, h, 1)] });
  const ellipse = (a, b) => { const k = 0.5522847, kx = a * k, ky = b * k; return { closed: true, nodes: [{ ...node(0, -b), ix: -kx, ox: kx }, { ...node(a, 0), iy: -ky, oy: ky }, { ...node(0, b), ix: kx, ox: -kx }, { ...node(-a, 0), iy: ky, oy: -ky }] }; };
  function straight(p) {
    let v = null; const clay = liveLine(), long = () => !!v && Math.hypot(v[0], v[1]) >= TINY * px(), path = () => ({ closed: false, nodes: [node(p.x, p.y, 1), node(p.x + v[0], p.y + v[1], 1)] });
    return {
      slop: 3, cursor: CURSOR.pen, move(q) { v = T.angle(q.x - p.x, q.y - p.y, q.shift); if (long()) clay.want(() => long() ? path() : null); else clay.drop(); },
      up(q, moved) { clay.finish(moved && long() ? path() : null); },
      cancel() { clay.stop(); },
      draw() { if (!v) return; const l = [[p.x, p.y, 1], [p.x + v[0], p.y + v[1], 1]]; if (!clay.on || clay.stale) { ghostTube(l); o.line(l, C.accent); } T.readout(`${fmt(Math.hypot(v[0], v[1]))}   ${fmt(Math.atan2(v[1], v[0]) * 180 / Math.PI)}°`); },
    };
  }

  // ---- pen ----
  const nearFirst = p => { if (!pen || pen.nodes.length < 2) return false; const f = pen.nodes[0], s = app.toScreen(f.x, f.y); if (dist(s[0], s[1], p.sx, p.sy) > NEAR) return false; return pen.nodes.length > 2 || pen.nodes.some(n => n.ox || n.oy || n.ix || n.iy); };
  const penSpot = p => { const l = pen && pen.nodes[pen.nodes.length - 1]; if (!l || !p.shift) return [p.x, p.y]; const v = T.angle(p.x - l.x, p.y - l.y, true); return [l.x + v[0], l.y + v[1]]; };
  function penDown(p, tool) {
    if (pen && pen.tool !== tool) finish();
    if (!pen) { if (!layerReady()) return null; pen = { tool, nodes: [], at: [p.x, p.y], near: false }; app.status(tool === 'outline' ? 'Pen: click the first point, double-click or press Enter to close. Escape abandons.' : 'Pen: double-click or press Enter to finish. Escape abandons.'); }
    const N = pen.nodes, last = N[N.length - 1], ls = last && app.toScreen(last.x, last.y), onLast = last && dist(ls[0], ls[1], p.sx, p.sy) <= 5;
    const pull = (n, sign, q, s) => { const v = T.angle(q.x - n.x, q.y - n.y, q.shift); if (sign > 0) { n.ox = v[0]; n.oy = v[1]; if (!q.alt) { n.ix = -v[0]; n.iy = -v[1]; n.c = 0; } else n.c = 1; } else { n.ix = -v[0]; n.iy = -v[1]; if (!n.c && !q.alt) { const l = Math.hypot(n.ox, n.oy), k = Math.hypot(v[0], v[1]) || 1; n.ox = v[0] / k * l; n.oy = v[1] / k * l; } else n.c = 1; } };
    if (nearFirst(p)) { const f = N[0], was = { ...f }; return { slop: 3, cursor: CURSOR.penClose, move(q) { Object.assign(f, was); pull(f, -1, q); }, up() { finish(true); }, cancel() { Object.assign(f, was); } }; }
    if (onLast && N.length) { const was = { ...last }; return { slop: 3, cursor: CURSOR.pen, move(q) { Object.assign(last, was); const v = T.angle(q.x - last.x, q.y - last.y, q.shift); last.ox = v[0]; last.oy = v[1]; last.c = 1; }, up(q, moved) { if (!moved && p.dbl && N.length > 1) finish(); else if (!moved) { last.ox = last.oy = 0; last.c = 1; } }, cancel() { Object.assign(last, was); } }; }
    const s = penSpot(p), n = node(s[0], s[1], 1); N.push(n); pen.at = s;
    return { slop: 3, cursor: CURSOR.pen, move(q) { pull(n, 1, q); pen.at = [q.x, q.y]; }, up() {}, cancel() { N.pop(); if (!N.length) pen = null; } };
  }
  /** End the pen path. Outlines always close; lines stay open unless their first point was clicked. */
  function finish(closeLine) {
    const q = pen; pen = null; if (!q) return false; const closed = q.tool === 'outline' || !!closeLine, curved = q.nodes.some(n => n.ox || n.oy || n.ix || n.iy);
    if (q.nodes.length < (closed && !curved ? 3 : 2)) { if (q.nodes.length > 1) app.status('An outline needs at least three points', 'warn'); return false; }
    const b = nodeBounds({ closed, nodes: q.nodes }); if (!b || Math.hypot(b.x1 - b.x0, b.y1 - b.y0) < 2 * px()) return false;
    const l = S.activeLayer(); if (l.locked || !l.visible) { layerReady(); pen = q; return false; }
    app.status(''); add(q.tool, { closed, nodes: q.nodes }); return true;
  }

  return {
    get busy() { return !!pen; },
    finish, abandon() { const had = !!pen; pen = null; if (had) app.status(''); return had; },
    /** Take back the last pen point. */
    back() { if (!pen) return false; pen.nodes.pop(); if (!pen.nodes.length) pen = null; return true; },
    down(p, tool) {
      const mode = S.ui.draw[tool]; if (mode === 'pen') return penDown(p, tool);
      if (!layerReady()) return null;
      return mode === 'rect' || mode === 'ellipse' ? boxShape(p, mode) : mode === 'straight' ? straight(p) : freehand(p, tool);
    },
    hover(p) {
      if (pen) { pen.near = nearFirst(p); pen.at = pen.near ? [pen.nodes[0].x, pen.nodes[0].y] : penSpot(p); return pen.near ? CURSOR.penClose : CURSOR.pen; }
      const l = S.activeLayer(); return l.locked || !l.visible ? 'not-allowed' : CURSOR.pen;
    },
    draw() {
      if (!pen) return; const N = pen.nodes, l = N[N.length - 1];
      if (pen.tool === 'line') {   // the tube as it would be with a click here
        const aim = !T.g && T.api.pointer.inside, closed = aim && pen.near, f = app.geom.flattenPath({ closed, nodes: aim && !pen.near ? [...N, node(pen.at[0], pen.at[1])] : N }, 0.25 * px()), pts = [];
        for (let i = 0; i < f.length; i += 2) pts.push([f[i], f[i + 1], 1]); ghostTube(pts, closed);
      }
      if (N.length > 1) o.path({ closed: false, nodes: N }, null, C.accent);
      if (!T.g && T.api.pointer.inside) {
        const f = N[0], to = pen.near ? { ...f } : node(pen.at[0], pen.at[1]); o.path({ closed: false, nodes: [l, to] }, null, C.accent2, { dash: pen.near ? null : [5, 4] });
        if (S.ui.draw[pen.tool] === 'pen' && pen.tool === 'outline' && N.length > 1 && !pen.near) o.path({ closed: false, nodes: [to, f] }, null, C.accent2, { alpha: 0.35, dash: [2, 4], halo: false });
      }
      N.forEach((n, i) => {
        const a = app.toScreen(n.x, n.y); if (i === N.length - 1 || i === 0) for (const s of ['i', 'o']) { const hx = n[s + 'x'], hy = n[s + 'y']; if (!hx && !hy) continue; const b = app.toScreen(n.x + hx, n.y + hy); o.seg(a[0], a[1], b[0], b[1], C.accent2); o.knob('round', b[0], b[1], 7, C.accent2); }
        o.knob(n.c ? 'square' : 'round', a[0], a[1], i === 0 && pen.near ? 11 : 7, i === N.length - 1 || (i === 0 && pen.near) ? C.white : C.accent);
      });
    },
  };
}
