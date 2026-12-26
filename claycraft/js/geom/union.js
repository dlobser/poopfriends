// Overlapping loops (nonzero fill) -> the clean, non-crossing edge of what they cover.
// Cut every loop where any two edges cross; each run between cuts lies on the true edge exactly when one of its sides is
// covered and the other is not; chain those runs into loops again.
// A scribble crosses itself tens of thousands of times, so nothing here may cost more than a little per crossing: the winding
// number beside a run is not looked up for every run, it is carried along the loop (it changes by one at each crossing).

export function loopArea(p) { let a = 0; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; }

/** loops: flat [x0, y0, ...] arrays, filled nonzero. Returns { loops, clean }: covered loops with positive area, holes with negative
 *  (largest first), clean = nothing crossed, input returned as it was; or null if the edges could not be sorted out. */
export function unionLoops(loops) {
  loops = loops.filter(l => l.length >= 6); if (!loops.length) return { loops: [], clean: true };
  for (let k = 0; k < 4; k++) {
    // Exactly coincident edges defeat the test, so after a failure try again with every point moved by under a thousandth of a pixel.
    let s = 12345 + k; const r = () => (s = s * 16807 % 2147483647) / 2147483647 - 0.5;
    const res = attempt(k ? loops.map(l => l.map(v => v + r() * 2e-3 * k)) : loops); if (res) return res;
  }
  return null;
}

function attempt(loops) {
  // Edges, in a grid.
  const E = []; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, total = 0;
  loops.forEach((p, l) => { const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, e = { l, i, n, ax: p[i * 2], ay: p[i * 2 + 1], bx: p[j * 2], by: p[j * 2 + 1], cuts: null }; total += Math.abs(e.bx - e.ax) + Math.abs(e.by - e.ay); x0 = Math.min(x0, e.ax); y0 = Math.min(y0, e.ay); x1 = Math.max(x1, e.ax); y1 = Math.max(y1, e.ay); E.push(e); } });
  if (!isFinite(x0 + x1 + y0 + y1)) return null;
  const cell = Math.max(total / E.length * 1.5, (x1 - x0) / 200, (y1 - y0) / 200, 1e-6), grid = new Map(), cx = v => Math.floor((v - x0) / cell), cy = v => Math.floor((v - y0) / cell), verts = [];
  let crossed = false;
  const cut = (e, t, v, dw) => { (e.cuts || (e.cuts = [])).push([t, v, dw]); crossed = true; };
  // Crossings at the same place share one vertex. Found through a table of small squares (the neighbours too, for a point near a border).
  const near = new Map(), Q = 1e6;
  const vertexNear = (x, y) => {
    const qx = Math.round(x * Q), qy = Math.round(y * Q);
    for (let i = qx - 1; i <= qx + 1; i++) { const col = near.get(i); if (col) for (let j = qy - 1; j <= qy + 1; j++) { const l = col.get(j); if (l) for (const v of l) if (Math.abs(v[0] - x) < 1e-7 && Math.abs(v[1] - y) < 1e-7) return v; } }
    const v = [x, y]; let col = near.get(qx); if (!col) near.set(qx, col = new Map()); const l = col.get(qy); if (l) l.push(v); else col.set(qy, [v]); verts.push(v); return v;
  };
  let bad = false;
  const test = (e, f) => {
    const rx = e.bx - e.ax, ry = e.by - e.ay, sx = f.bx - f.ax, sy = f.by - f.ay, den = rx * sy - ry * sx, qx = f.ax - e.ax, qy = f.ay - e.ay, le = Math.hypot(rx, ry), lf = Math.hypot(sx, sy);
    if (le < 1e-12 || lf < 1e-12) return;
    if (Math.abs(den) < 1e-10 * le * lf) { // parallel: a problem only if they lie on top of each other
      if (Math.abs(qx * ry - qy * rx) / le < 1e-7) { const a = (qx * rx + qy * ry) / le, b = a + (sx * rx + sy * ry) / le; if (Math.max(Math.min(a, b), 0) < Math.min(Math.max(a, b), le) - 1e-7) bad = true; }
      return;
    }
    const t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den, et = 1e-7 / le, eu = 1e-7 / lf;
    if (t < -et || t > 1 + et || u < -eu || u > 1 + eu) return;
    if (e.l === f.l && ((e.i + 1) % e.n === f.i || (f.i + 1) % f.n === e.i)) return;     // neighbours share a point
    if (t < et || t > 1 - et || u < eu || u > 1 - eu) { bad = true; return; }             // passes through a vertex: ambiguous, nudge and retry
    const v = vertexNear(e.ax + rx * t, e.ay + ry * t), dw = den > 0 ? 1 : -1; cut(e, t, v, dw); cut(f, u, v, -dw);     // dw: how the winding number beside e changes where e passes f
  };
  for (const e of E) {
    e.x0 = Math.min(e.ax, e.bx); e.x1 = Math.max(e.ax, e.bx); e.y0 = Math.min(e.ay, e.by); e.y1 = Math.max(e.ay, e.by);
    for (let gy = cy(e.y0); gy <= cy(e.y1); gy++) for (let gx = cx(e.x0); gx <= cx(e.x1); gx++) {
      const key = gy * 4096 + gx, c = grid.get(key); if (!c) { grid.set(key, [e]); continue; }
      for (const f of c) { if (e.x0 > f.x1 + 1e-6 || f.x0 > e.x1 + 1e-6 || e.y0 > f.y1 + 1e-6 || f.y0 > e.y1 + 1e-6) continue; if (cx(Math.max(e.x0, f.x0)) !== gx || cy(Math.max(e.y0, f.y0)) !== gy) continue; test(e, f); if (bad) return null; }
      c.push(e);
    }
  }
  if (!crossed && loops.length === 1) { const a = loopArea(loops[0]); return { loops: a < 0 ? [rev(loops[0])] : loops, clean: true }; }
  // Runs between cuts.
  // rel: the winding number on the right of the run, counted from the loop's first run. base[loop] turns it into the real one.
  const runs = [], done = [], sound = []; let at = 0;
  loops.forEach((p, li) => {
    const n = p.length / 2, es = E.slice(at, at + n); at += n; const first = es.findIndex(e => e.cuts);
    if (first < 0) { runs.push({ pts: [...p, p[0], p[1]], a: null, b: null, loop: -1, rel: 0 }); return; }
    for (const e of es) if (e.cuts) e.cuts.sort((q, r) => q[0] - r[0]);
    let cur = null, start = null, rel = 0;
    const flush = (v, dw) => { if (cur) { cur.push(v[0], v[1]); if (start !== v || cur.length > 4) runs.push({ pts: cur, a: start, b: v, loop: li, rel }); rel += dw; } cur = [v[0], v[1]]; start = v; };
    for (let k = 0; k <= n; k++) { const e = es[(first + k) % n]; if (k) cur.push(e.ax, e.ay); for (const [, v, dw] of e.cuts || []) { flush(v, dw); if (k === n) break; } if (k === n) break; }
    sound[li] = rel === 0;     // once round the loop the count must be back where it began; if not, its runs are looked up one by one
  });
  // Winding number of a point, from only those edges that share its horizontal band.
  const bands = Math.min(256, Math.max(1, E.length >> 3)), bh = (y1 - y0) / bands || 1, band = Array.from({ length: bands }, () => []), bi = y => Math.max(0, Math.min(bands - 1, Math.floor((y - y0) / bh)));
  for (const e of E) for (let k = bi(e.y0), m = bi(e.y1); k <= m; k++) band[k].push(e);
  const winding = (x, y) => { let w = 0; for (const e of band[bi(y)]) if ((e.by > y) !== (e.ay > y) && x < (e.ax - e.bx) * (y - e.by) / (e.ay - e.by) + e.bx) w += e.ay > e.by ? 1 : -1; return w; };
  const keep = [], base = [];
  for (const r of runs) {
    let bl = 0, at = -1; const p = r.pts; for (let i = 0; i + 3 < p.length; i += 2) { const d = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (d > bl) { bl = d; at = i; } }
    if (at < 0) { if (r.a !== r.b) keep.push(r); continue; }
    const mx = (p[at] + p[at + 2]) / 2, my = (p[at + 1] + p[at + 3]) / 2, h = Math.min(1e-7, bl * 0.01) / bl, nx = -(p[at + 3] - p[at + 1]) * h, ny = (p[at + 2] - p[at]) * h;
    let L, R;
    if (r.loop >= 0 && sound[r.loop]) {
      if (base[r.loop] === undefined) { const wl = winding(mx + nx, my + ny), wr = winding(mx - nx, my - ny); if (wl === wr - 1) base[r.loop] = wr - r.rel; else sound[r.loop] = false; }     // the left side is always one less than the right
      if (sound[r.loop]) { const wr = base[r.loop] + r.rel; R = wr !== 0; L = wr !== 1; }
    }
    if (L === undefined) { L = winding(mx + nx, my + ny) !== 0; R = winding(mx - nx, my - ny) !== 0; }
    if (L === R) continue;
    if (!L) { r.pts = rev(p); const t = r.a; r.a = r.b; r.b = t; }     // covered side on the left of travel, which makes covered loops positive
    if (!r.a) { r.pts.length -= 2; done.push(r.pts); } else keep.push(r);
  }
  const from = new Map(); for (const r of keep) { if (!from.has(r.a)) from.set(r.a, []); from.get(r.a).push(r); }
  while (keep.length) {
    const s = keep.pop(); if (s.used) continue; const out = []; let r = s;
    for (;;) {
      r.used = true; for (let i = 0; i < r.pts.length - 2; i++) out.push(r.pts[i]);
      if (r.b === s.a) break; const next = (from.get(r.b) || []).filter(q => !q.used); if (!next.length) return null;
      r = next[0];
    }
    done.push(out);
  }
  const area = done.map(loopArea), big = Math.max(0, ...area.map(Math.abs)), min = Math.min(0.02, big * 1e-3);
  return { loops: done.map((l, i) => [Math.abs(area[i]), l]).filter(q => q[0] > min && q[1].length >= 6).sort((p, q) => q[0] - p[0]).map(q => q[1]), clean: false };
}
function rev(p) { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; }
