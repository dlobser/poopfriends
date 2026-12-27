// Liquid poop: jets that arc, hit somebody and run down them, land, spread along the floor and stay. One density grid for each colour (the
// renderer takes four). The idea of blobs that become a surface is poopuzzle/js/stage/goo.js and liquid.js; the pool is new: a sheet of shallow
// water, so it runs outwards, sloshes, and stops where it gets too thin to flow.
// The simulation never touches the grid: draw() makes the picture out of what lies and flies. That is what makes seeking cheap.
import { clamp, ease, lump } from './parts.js';

const CELL = 7, AIR = 480, DEEP = 63, MAXB = 240, MAXF = 4, YIELD = 5.5, G = 1500;
const UP = 0.62, DOWN = 1.0;                                          // how much of a pool's thickness is seen above the floor line and in front of it
// what it leaves on a head: [x, y, r] in head radii from the head's middle, y up
const CAP = [[-0.62, 0.62, 0.30], [0.62, 0.62, 0.30], [-0.36, 0.92, 0.32], [0.36, 0.92, 0.32], [0, 1.05, 0.40], [0.05, 1.36, 0.22]];
const LANES = [-0.72, -0.3, 0.32, 0.74];

/** how far toward us a puddle reaches along its length: tongues of different sizes, always the same ones at the same place */
const lobes = (x) => 0.5 + 0.5 * Math.pow(Math.abs(Math.sin(x * 0.0172 + 1.1 * Math.sin(x * 0.0061 + 0.7))), 0.6) + 0.2 * Math.sin(x * 0.0093 + 1.9) + 0.12 * Math.sin(x * 0.041);

class Pool {
  constructor(world, color) {
    this.w = world; this.color = color.slice(); const u = world.U, cell = this.cell = CELL * u;
    this.cols = Math.ceil(world.W / cell) + 4; this.rows = Math.ceil((AIR + DEEP) / CELL); this.base = Math.round(AIR / CELL);      // base: rows above the floor line
    const n = this.cols, m = n * this.rows;
    this.fluid = { x: -2 * cell, y: world.floor - this.base * cell, w: n * cell, h: this.rows * cell, cols: n, rows: this.rows, data: new Uint8Array(m), version: 1, color: this.color, skin: 0, layer: 2 };
    this.grid = new Float32Array(m); this.h = new Float32Array(n); this.v = new Float32Array(n + 1);
    for (const k of ['x', 'y', 'vx', 'vy', 'r', 'vol', 'age', 'lane', 'y0', 'wait']) this['b' + k] = new Float32Array(MAXB);
    this.bs = new Uint8Array(MAXB); this.bon = new Array(MAXB).fill(null); this.bfrom = new Array(MAXB).fill(null);      // bs: 0 in the air, 1 running down somebody
    this.clear();
  }
  clear() { this.n = 0; this.h.fill(0); this.v.fill(0); this.awake = 0; this.dirty = true; this.bon.fill(null); this.bfrom.fill(null); this.left = 0; }
  spit(x, y, vx, vy, r, vol, from) {
    if (this.n >= MAXB) return; const i = this.n++; this.bx[i] = x; this.by[i] = y; this.bvx[i] = vx; this.bvy[i] = vy; this.br[i] = r; this.bvol[i] = vol; this.bage[i] = 0; this.bs[i] = 0; this.bon[i] = null; this.bfrom[i] = from; this.blane[i] = 0; this.by0[i] = y; this.bwait[i] = 0;
  }
  col(x) { return clamp(Math.floor(x / this.cell) + 2, 0, this.cols - 1); }
  /** how thick it lies at x */
  at(x) { return this.h[this.col(x)]; }
  pour(x, area) {                                                    // area: square units
    const c = this.col(x), q = area / this.cell; this.h[c] += q * 0.5; this.h[Math.max(0, c - 1)] += q * 0.25; this.h[Math.min(this.cols - 1, c + 1)] += q * 0.25; this.v[c] -= 26 * this.w.U; this.v[c + 1] += 26 * this.w.U; this.awake = 1.2; this.left += area;
  }
  poke(x, s) { const c = this.col(x); if (this.h[c] < 1) return; this.v[c] -= s; this.v[c + 1] += s; this.awake = Math.max(this.awake, 0.8); }
  step(dt) {
    if (this.n) this.fly(dt);
    if (this.awake <= 0) return; this.dirty = true; this.awake -= dt;
    const { h, v, cols, cell } = this, u = this.w.U, y = YIELD * u, g = 1150 * u * dt / cell, lim = 0.45 * cell / dt; let fast = 0;
    for (let i = 1; i < cols; i++) {
      const a = h[i - 1], b = h[i]; if (a <= 0 && b <= 0) { v[i] = 0; continue; }
      let q = v[i] + g * (a - b); const src = q > 0 ? a : b, to = q > 0 ? b : a;
      if (src < y && to < src) { v[i] = 0; continue; }               // too thin to go on: an edge holds
      const thin = y / Math.max(src, 0.1); q *= Math.max(0, 1 - dt * (2.2 + 9 * thin * thin)); v[i] = q = clamp(q, -lim, lim); if (q > fast) fast = q; else if (-q > fast) fast = -q;
    }
    v[0] = v[cols] = 0; const k = dt / cell;
    let into = 0;                                                    // what crosses the edge on the left of i, computed before h changes
    for (let i = 0; i < cols; i++) { const q = v[i + 1], out = i + 1 < cols ? q * (q > 0 ? h[i] : h[i + 1]) * k : 0, was = h[i]; h[i] = was + into - out; if (h[i] < 0) h[i] = 0; into = out; }
    if (fast > 6 * u && this.awake < 0.1) this.awake = 0.1;
    if (this.awake <= 0) v.fill(0);
  }
  fly(dt) {
    this.dirty = true; const W = this.w, u = W.U, { bx, by, bvx, bvy, br, bs, bage, bvol, bon, bfrom, blane, by0, bwait } = this, F = W.floor, R = W.R, who = W.bodies, things = W.catchers;
    for (let i = 0; i < this.n; i++) {
      let gone = false; bage[i] += dt;
      if (bs[i] === 0) {
        bvy[i] += G * u * dt; bx[i] += bvx[i] * dt; by[i] += bvy[i] * dt; const x = bx[i], y = by[i];
        for (let k = 0; k < who.length; k++) {
          const b = who[k]; if (b === bfrom[i] && bage[i] < 0.6) continue; const dx = x - b.hx, dy = y - b.hy, lim = b.hr * 1.02;
          const head = dx * dx + dy * dy < lim * lim, ex = (x - b.bx) / b.br, ey = (y - b.by) / b.bh; if (!head && ex * ex + ey * ey > 1) continue;
          W.onGooHit(this, b, x, y, bvx[i], bvol[i]); br[i] *= 0.82;
          if (R.next() < 0.42) { bs[i] = 1; bon[i] = b; const l = clamp(dx / b.hr, -0.85, 0.85); blane[i] = R.next() < 0.6 ? l : LANES[R.int(4)]; by0[i] = b.floor - y; by[i] = by0[i]; bvy[i] = R.range(60, 170) * u; bwait[i] = R.range(0, 0.3); }      // from here on by is a height over their feet
          else { bvx[i] = (dx < 0 ? -1 : 1) * R.range(20, 110) * u; bvy[i] = -R.range(0, 160) * u; bx[i] = b.hx + (dx < 0 ? -1 : 1) * b.hr * 1.1; bfrom[i] = b; bage[i] = 0; }
          break;
        }
        if (bs[i] === 0) {
          for (let k = 0; k < things.length; k++) { const p = things[k]; if (bvy[i] > 0 && y > p.top && y < p.top + 60 * u && x > p.x0 && x < p.x1) { W.onGooIn(this, p, x, bvol[i]); gone = true; break; } }
          if (!gone && y > F - Math.min(this.at(x) * UP, 30 * u)) { this.pour(x, bvol[i]); W.onGooLand(this, x, bvy[i], br[i]); gone = true; }
          if (x < -160 * u || x > W.W + 160 * u) gone = true;
        }
      } else {                                                       // down over them by fits and starts
        const b = bon[i]; bwait[i] -= dt; const run = bwait[i] > 0 ? 0.12 : 1; if (bwait[i] < -0.3 && R.next() < dt * 2.5) bwait[i] = R.range(0.1, 0.35);
        by[i] -= bvy[i] * run * dt; const wide = by[i] > b.floor - b.hy - b.hr * 0.6 ? b.hr : b.br * 0.9; bx[i] = (by[i] > b.floor - b.hy - b.hr * 0.6 ? b.hx : b.bx) + blane[i] * wide + Math.sin(by[i] * 0.06 / u + i) * 2.5 * u;
        if (by[i] <= 0 || !b.on) { this.pour(bx[i], bvol[i]); gone = true; }
      }
      if (gone) { const j = --this.n; for (const a of [bx, by, bvx, bvy, br, bs, bage, bvol, bon, bfrom, blane, by0, bwait]) a[i] = a[j]; bon[j] = bfrom[j] = null; i--; }
    }
  }
  /** The picture: into the grid and the fluid's data. */
  draw(who, force) {
    let cap = false; for (const b of who) if (b.goo > 0.02 && b.gooOf === this) cap = true;
    if (!this.dirty && !cap && !this.capped && !force) return; this.dirty = false; this.capped = cap;
    const { grid: W, cols, rows, cell, h, base, bx, by, br, bs } = this, u = this.w.U, data = this.fluid.data, F = this.w.floor; W.fill(0);
    for (let i = 1; i < cols - 1; i++) {
      const t = h[i] * 0.5 + (h[i - 1] + h[i + 1]) * 0.25 - 0.9 * u; if (t <= -0.4 * u) continue; const q0 = Math.max(0, t / u), x = (i - 2) * CELL, up = Math.min(t * UP * (0.9 + 0.2 * Math.sin(x * 0.021 + 2)), 60 * u) / cell, dn = Math.min((t < 0 ? t : Math.sqrt(q0 * 30) * u * DOWN) * lobes(x), (DEEP - 14) * u) / cell, a = base + 0.35 - up, z = base + 0.35 + dn;      // rows, down
      const soft = Math.max(up + dn, 0.01), full = Math.min(1, soft / 1.1);
      for (let g = Math.max(0, Math.floor(a) - 2), e = Math.min(rows - 1, Math.ceil(z) + 1); g <= e; g++) { const m = Math.min(g + 0.5 - a, z - g - 0.5), q = m <= -1.6 ? 0 : m >= 1.6 ? 255 : 128 + m * 79; W[g * cols + i] = q * (0.55 + 0.45 * full); }
    }
    const X = (x) => x / cell + 2, Y = (y) => base - (F - y) / cell;
    if (cap) for (const b of who) if (b.goo > 0.02 && b.gooOf === this) for (let i = 0; i < CAP.length; i++) { const c = CAP[i], e = ease(b.goo * 1.6 - i * 0.1); if (e > 0.03 && b.hy - c[1] * b.hr < F) lump(W, cols, rows, X(b.hx + c[0] * b.hr), Y(b.hy - c[1] * b.hr), c[2] * b.hr * e / cell); }
    for (let i = 0; i < this.n; i++) {
      if (bs[i] === 0) { lump(W, cols, rows, X(bx[i]), Y(by[i]), Math.max(0.9, br[i] / cell), 1.15); continue; }
      const b = this.bon[i], y = b.floor - by[i], tail = Math.min(this.by0[i] - by[i], 46 * u), n = Math.ceil(tail / (cell * 1.1)); lump(W, cols, rows, X(bx[i]), Y(y), Math.max(1, br[i] / cell), 1.2);
      for (let k = 1; k <= n; k++) lump(W, cols, rows, X(bx[i] + Math.sin((by[i] + k * cell) * 0.06 / u + i) * 1.5 * u), Y(y - k * cell * 1.1), Math.max(0.55, br[i] / cell * (0.7 - 0.4 * k / n)), 1);
    }
    for (let g = 0, o = 0; g < rows; g++) { let a = 0; for (let i = 0; i < cols; i++, o++) { const b = W[o], c = i < cols - 1 ? W[o + 1] : 0; data[o] = (a + b * 2 + c) * 0.25; a = b; } }
    this.fluid.version++;
  }
}

export class Goo {
  constructor(world) { this.w = world; this.pools = []; this.spare = []; this.fluids = []; this.size = ''; }
  clear() {
    const size = this.w.W + 'x' + this.w.floor; if (size !== this.size) { this.spare.length = 0; this.pools.length = 0; this.size = size; }
    while (this.pools.length) this.spare.push(this.pools.pop()); this.fluids.length = 0;
  }
  /** the pool of this colour; when there are four already, the nearest one */
  of(color) {
    let best = null, near = 1e9; for (const p of this.pools) { const d = Math.abs(p.color[0] - color[0]) + Math.abs(p.color[1] - color[1]) + Math.abs(p.color[2] - color[2]); if (d < near) { near = d; best = p; } }
    if (best && (near === 0 || this.pools.length >= MAXF)) return best;
    let p = this.spare.pop(); if (p) { p.clear(); for (let i = 0; i < 3; i++) p.color[i] = color[i]; } else p = new Pool(this.w, color);
    this.pools.push(p); this.fluids.push(p.fluid); return p;
  }
  /** the thickest of any colour at x */
  at(x) { let m = 0; for (const p of this.pools) m = Math.max(m, p.at(x)); return m; }
  poke(x, s) { for (const p of this.pools) p.poke(x, s); }
  step(dt) { for (const p of this.pools) p.step(dt); }
  draw(who, force) { for (const p of this.pools) p.draw(who, force); }
}
