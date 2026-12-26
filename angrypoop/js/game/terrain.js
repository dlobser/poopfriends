// The dirt: a grid of densities (0..255, solid at 128 and over) with collision outlines traced from it.
// The sample of cell (i, j) sits at the cell's middle: ((i + 0.5) * cell, (j + 0.5) * cell). Density falls off linearly across the surface
// (EDGE units either side), so the 128 line found by interpolation is the true surface to about a tenth of a unit.
import { TERRAIN } from '../core/catalog.js';

const EDGE = 11, K = 127 / EDGE;
const dens = (sd) => { const v = 128 + sd * K; return v < 0 ? 0 : v > 255 ? 255 : v + 0.5 | 0; };      // sd > 0 inside the dirt

export class Terrain {
  constructor(W, H, cell = TERRAIN.cell) {
    this.cell = cell; this.w = Math.ceil(W / cell); this.h = Math.ceil(H / cell); this.W = W; this.H = H;
    this.data = new Uint8Array(this.w * this.h);
    this.version = 1; this.dirty = { x0: 0, y0: 0, x1: this.w, y1: this.h };
    this.lines = []; this.linesOf = -1;
    this.next = null; this.prev = null;
  }
  static fromLevel(L) {
    const T = new Terrain(L.W, L.H), g = L.ground && L.ground.length > 1 ? L.ground : [[0, L.H - 120], [L.W, L.H - 120]];
    const a = g[0], b = g[g.length - 1], far = 400;
    T.poly([[-far, a[1]], ...g, [L.W + far, b[1]], [L.W + far, L.H + far], [-far, L.H + far]], true);
    for (const p of L.lumps || []) if (p.length > 2) T.poly(p, true);
    for (const p of L.holes || []) if (p.length > 2) T.poly(p, false);
    T.touch(0, 0, T.w, T.h);
    return T;
  }
  /** A copy that shares nothing that may change (the traced outlines are replaced, never edited, so they may be shared). */
  clone() {
    const T = Object.create(Terrain.prototype); Object.assign(T, this);
    T.data = this.data.slice(); T.dirty = null; return T;       // next and prev are only scratch paper: shared
  }
  /** Become the same as another of the same size. */
  copy(o) { this.data.set(o.data); this.lines = o.lines; this.linesOf = o.linesOf; this.version = o.version; }
  touch(x0, y0, x1, y1) {
    const d = this.dirty; this.version++;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(this.w, x1); y1 = Math.min(this.h, y1);
    if (!d) this.dirty = { x0, y0, x1, y1 };
    else { d.x0 = Math.min(d.x0, x0); d.y0 = Math.min(d.y0, y0); d.x1 = Math.max(d.x1, x1); d.y1 = Math.max(d.y1, y1); }
  }
  /** Fill (add) or dig out (!add) a closed polygon. */
  poly(pts, add) {
    const { w, h, cell, data } = this, n = pts.length, R = EDGE + cell;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const ci = (v, m) => Math.max(0, Math.min(m, v));
    const i0 = ci(Math.floor((x0 - R) / cell), w), i1 = ci(Math.ceil((x1 + R) / cell), w), j0 = ci(Math.floor((y0 - R) / cell), h), j1 = ci(Math.ceil((y1 + R) / cell), h);
    const bw = i1 - i0, bh = j1 - j0; if (bw <= 0 || bh <= 0) return;
    const dist = new Float32Array(bw * bh).fill(1e9), inside = new Uint8Array(bw * bh), cross = [];
    for (let e = 0; e < n; e++) {          // how far from the outline, near it
      const a = pts[e], b = pts[(e + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], ll = ex * ex + ey * ey || 1e-9;
      const a0 = Math.max(i0, Math.floor((Math.min(a[0], b[0]) - R) / cell)), a1 = Math.min(i1, Math.ceil((Math.max(a[0], b[0]) + R) / cell));
      const b0 = Math.max(j0, Math.floor((Math.min(a[1], b[1]) - R) / cell)), b1 = Math.min(j1, Math.ceil((Math.max(a[1], b[1]) + R) / cell));
      for (let j = b0; j < b1; j++) for (let i = a0; i < a1; i++) {
        const px = (i + 0.5) * cell - a[0], py = (j + 0.5) * cell - a[1]; let t = (px * ex + py * ey) / ll; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - ex * t, dy = py - ey * t, d = Math.sqrt(dx * dx + dy * dy), o = (j - j0) * bw + i - i0; if (d < dist[o]) dist[o] = d;
      }
    }
    for (let j = j0; j < j1; j++) {        // which side: a scan line at a time
      const y = (j + 0.5) * cell; cross.length = 0;
      for (let e = 0; e < n; e++) { const a = pts[e], b = pts[(e + 1) % n]; if ((a[1] > y) !== (b[1] > y)) cross.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); }
      cross.sort((p, q) => p - q);
      for (let k = 0; k + 1 < cross.length; k += 2) {
        const s = Math.max(i0, Math.ceil(cross[k] / cell - 0.5)), t = Math.min(i1 - 1, Math.floor(cross[k + 1] / cell - 0.5));
        for (let i = s; i <= t; i++) inside[(j - j0) * bw + i - i0] = 1;
      }
    }
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const o = (j - j0) * bw + i - i0, sd = inside[o] ? dist[o] : -dist[o], q = j * w + i;
      if (add) { const v = dens(sd); if (v > data[q]) data[q] = v; } else { const v = dens(-sd); if (v < data[q]) data[q] = v; }
    }
    this.touch(i0, j0, i1, j1);
  }
  /** Dig a round hole. Returns true if any dirt went. */
  carve(x, y, r) { return this.disc(x, y, r, false); }
  /** Put a round lump of dirt there. */
  add(x, y, r) { return this.disc(x, y, r, true); }
  disc(x, y, r, add) {
    const { w, h, cell, data } = this, R = r + EDGE + cell;
    const i0 = Math.max(0, Math.floor((x - R) / cell)), i1 = Math.min(w, Math.ceil((x + R) / cell)), j0 = Math.max(0, Math.floor((y - R) / cell)), j1 = Math.min(h, Math.ceil((y + R) / cell));
    let hit = false;
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const dx = (i + 0.5) * cell - x, dy = (j + 0.5) * cell - y, sd = r - Math.sqrt(dx * dx + dy * dy), q = j * w + i, v = add ? dens(sd) : dens(-sd);
      if (add ? v > data[q] : v < data[q]) { if ((data[q] >= 128) !== (v >= 128)) hit = true; data[q] = v; }
    }
    if (i1 > i0 && j1 > j0) this.touch(i0, j0, i1, j1);
    return hit;
  }
  at(x, y) {          // density at a point, interpolated; the edge cells go on for ever
    const { w, h, cell, data } = this;
    let u = x / cell - 0.5, v = y / cell - 0.5; u = u < 0 ? 0 : u > w - 1.001 ? w - 1.001 : u; v = v < 0 ? 0 : v > h - 1.001 ? h - 1.001 : v;
    const i = u | 0, j = v | 0, q = j * w + i, f = u - i, g = v - j;
    return (data[q] * (1 - f) + data[q + 1] * f) * (1 - g) + (data[q + w] * (1 - f) + data[q + w + 1] * f) * g;
  }
  solid(x, y) { return this.at(x, y) >= 128; }
  /** The first surface at x going down from y (H if there is none). Starts inside dirt: goes up to the surface first. */
  floor(x, y = 0) {
    const s = this.cell;
    if (this.solid(x, y)) { while (y > 0 && this.solid(x, y)) y -= s; } else { while (y < this.H && !this.solid(x, y + s)) y += s; if (y >= this.H) return this.H; }
    let lo = y, hi = y + s; if (this.solid(x, lo)) return lo;
    for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (this.solid(x, m)) hi = m; else lo = m; }
    return hi;
  }
  /** Outlines for the physics: [[x, y], ...] lines, with the dirt on the right hand going along them. Traced again only after a change. */
  outlines() {
    if (this.linesOf === this.version) return this.lines;
    this.linesOf = this.version; const lines = this.lines = [];
    const { w, h, cell, data } = this, N = w * h;
    if (!this.next) { this.next = new Int32Array(N * 2).fill(-1); this.prev = new Int32Array(N * 2).fill(-1); }
    const next = this.next, prev = this.prev, used = [];
    const link = (a, b) => { next[a] = b; prev[b] = a; used.push(a); };
    for (let j = 0; j < h - 1; j++) {
      let q = j * w;
      for (let i = 0; i < w - 1; i++, q++) {
        const c = (data[q] >> 7) | (data[q + 1] >> 7) << 1 | (data[q + w + 1] >> 7) << 2 | (data[q + w] >> 7) << 3;
        if (c === 0 || c === 15) continue;
        const T = q, B = q + w, L = N + q, R = N + q + 1;
        switch (c) {
          case 8: link(L, B); break; case 4: link(B, R); break; case 12: link(L, R); break; case 1: link(T, L); break;
          case 2: link(R, T); break; case 3: link(R, L); break; case 9: link(T, B); break; case 6: link(B, T); break;
          case 14: link(L, T); break; case 13: link(T, R); break; case 11: link(R, B); break; case 7: link(B, L); break;
          case 5: link(T, L); link(B, R); break; case 10: link(R, T); link(L, B); break;
        }
      }
    }
    const pt = (e) => {
      if (e < N) { const i = e % w, j = (e / w) | 0, a = data[e], b = data[e + 1]; return [(i + 0.5 + (128 - a) / (b - a)) * cell, (j + 0.5) * cell]; }
      e -= N; const i = e % w, j = (e / w) | 0, a = data[e], b = data[e + w]; return [(i + 0.5) * cell, (j + 0.5 + (128 - a) / (b - a)) * cell];
    };
    const walk = (s, loop) => {
      const p = []; let e = s;
      while (e >= 0) { p.push(pt(e)); const n = next[e]; next[e] = -1; e = n; if (loop && e === s) break; }
      if (loop && p.length < 4) return;
      const q = loop ? thinLoop(p) : thin(p);
      if (!loop) {            // run on past the sides of the level
        for (const [k, m] of [[0, 1], [q.length - 1, q.length - 2]]) { const x = q[k][0]; if (m < 0 || m >= q.length) continue; if (x <= cell) q[k] = [-200, q[k][1]]; else if (x >= this.W - cell * 1.5) q[k] = [this.W + 200, q[k][1]]; }
      }
      if (q.length > 1) lines.push({ pts: q, loop });
    };
    for (const e of used) if (prev[e] < 0 && next[e] >= 0) walk(e, false);
    for (const e of used) if (next[e] >= 0) walk(e, true);
    for (const e of used) next[e] = -1;
    prev.fill(-1);
    return lines;
  }
}

/* drop the points that hardly bend the line (Douglas-Peucker) */
const TOL = 0.7;
function thin(p) {
  const n = p.length; if (n < 3) return p;
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const st = [0, n - 1];
  while (st.length) {
    const b = st.pop(), a = st.pop(), ax = p[a][0], ay = p[a][1], ex = p[b][0] - ax, ey = p[b][1] - ay, l = Math.hypot(ex, ey); let m = -1, d = TOL;
    for (let i = a + 1; i < b; i++) { const dx = p[i][0] - ax, dy = p[i][1] - ay, e = l < 1e-6 ? Math.hypot(dx, dy) : Math.abs(dx * ey - dy * ex) / l; if (e > d) { d = e; m = i; } }
    if (m >= 0) { keep[m] = 1; st.push(a, m, m, b); }
  }
  return p.filter((_, i) => keep[i]);
}
function thinLoop(p) {
  let m = 0, d = -1; for (let i = 1; i < p.length; i++) { const e = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (e > d) { d = e; m = i; } }
  const a = thin(p.slice(0, m + 1)), b = thin([...p.slice(m), p[0]]);
  return [...a, ...b.slice(1, -1)];
}
