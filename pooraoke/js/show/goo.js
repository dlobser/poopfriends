// Liquid poop: jets that arc, hit somebody and run down them, land, spread along the floor and stay. From the Studio (poostudio/js/stage/goo.js):
// a density grid for each colour, blobs in the air, and a sheet of shallow water on the floor.
// New here: the floor line is a little behind the singer's feet and the pool reaches back from it as well as forward (the dancers stand at depths of
// their own, and stand IN it); browns share a pool; only the rows that are wet are drawn; what lies there dries slowly and never exceeds a cap; a mop.
// New on 2027-01-01 (not with ?poop=old): every bit of it has a brown of its own (`tone`) and an age, which go where it goes: in the air with the blob, on the floor with
// what flows (`tm`, `am`: times the thickness). `film`: what the mop or a sliding lump leaves on the boards. draw() puts them into fluid.mat (render/muck.js). Its lumps: clods.js.
// Caps: 4 pools, 300 blobs in the air in each, HOLD square units (at 900) of liquid on the floor in all (more dries away within seconds).
import { clamp, ease, lump } from './parts.js';
import { OLD_POO } from '../core/look.js';
import { Clods } from './clods.js';

const CELL = 7, AIR = 420, DEEP = 84, MAXB = 300, MAXF = 4, SAME = 50, YIELD = 5.5, G = 1500;
const UP = 0.42, DOWN = 1.2, BACK = 17; export const HOLD = [4000, 7000, 13000, 22000];      // by the level of settings.poop                                          // how much of a pool's thickness is seen above the floor line and in front of it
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
    this.fluid = { x: -2 * cell, y: world.gooY - this.base * cell, w: n * cell, h: this.rows * cell, cols: n, rows: this.rows, data: new Uint8Array(m), version: 1, color: this.color, skin: 0, layer: 2, floor: world.gooY - BACK * u };      // floor: from here down it is seen from above
    this.grid = new Float32Array(m); this.h = new Float32Array(n); this.v = new Float32Array(n + 1);
    this.tm = new Float32Array(n); this.am = new Float32Array(n); this.film = new Float32Array(n); this.filmed = 0; if (!OLD_POO) { this.T = new Float32Array(m); this.Q = new Float32Array(m); this.fluid.mat = new Uint8Array(m * 4); }
    for (const k of ['x', 'y', 'vx', 'vy', 'r', 'vol', 'age', 'lane', 'y0', 'wait', 'tone']) this['b' + k] = new Float32Array(MAXB);
    this.bs = new Uint8Array(MAXB); this.bon = new Array(MAXB).fill(null); this.bfrom = new Array(MAXB).fill(null);      // bs: 0 in the air, 1 running down somebody
    this.r0 = this.rows; this.clear();
  }
  clear() { this.n = 0; this.tm.fill(0); this.am.fill(0); this.film.fill(0); this.filmed = 0; this.h.fill(0); this.v.fill(0); this.awake = 0; this.dirty = true; this.bon.fill(null); this.bfrom.fill(null); this.left = 0; this.dryT = 0; this.top = 0; }
  spit(x, y, vx, vy, r, vol, from, tone = 0.45) {
    if (this.n >= MAXB) return; const i = this.n++; this.btone[i] = tone; this.bx[i] = x; this.by[i] = y; this.bvx[i] = vx; this.bvy[i] = vy; this.br[i] = r; this.bvol[i] = vol; this.bage[i] = 0; this.bs[i] = 0; this.bon[i] = null; this.bfrom[i] = from; this.blane[i] = 0; this.by0[i] = y; this.bwait[i] = 0;
  }
  col(x) { return clamp(Math.floor(x / this.cell) + 2, 0, this.cols - 1); }
  /** how thick it lies at x */
  at(x) { return this.h[this.col(x)]; }
  pour(x, area, tone = 0.42) {                                                    // area: square units
    const c = this.col(x), q = area / this.cell; this.h[c] += q * 0.5; this.h[Math.max(0, c - 1)] += q * 0.25; this.h[Math.min(this.cols - 1, c + 1)] += q * 0.25; this.tm[c] += q * 0.5 * tone; this.tm[Math.max(0, c - 1)] += q * 0.25 * tone; this.tm[Math.min(this.cols - 1, c + 1)] += q * 0.25 * tone; this.v[c] -= 26 * this.w.U; this.v[c + 1] += 26 * this.w.U; this.awake = 1.2; this.left += area;
  }
  /** a mark on the boards at x, k: 0..1 */
  stain(x, k) { const c = this.col(x); if (k > this.film[c]) { this.film[c] = k; this.filmed = Math.max(this.filmed, k); this.dirty = true; } }
  /** it stands: duller by the second, and what was wiped fades. dt: 0.4 s or so at a time */
  stand(dt) { const { h, am, tm, film } = this; let m = 0; for (let i = 0; i < this.cols; i++) { const q = h[i]; if (q > 0) { am[i] = Math.min(q, am[i] + q * dt / 20); if (tm[i] > q) tm[i] = q; } else am[i] = tm[i] = 0; if (film[i] > 0) { film[i] = film[i] < 0.03 ? 0 : film[i] * (1 - dt / 11); if (film[i] > m) m = film[i]; } } if (m > 0 || this.left > 0 || this.filmed > 0) this.dirty = true; this.filmed = m; }
  /** it dries (rate: a part of it a second) */
  dry(q) { let sum = 0, top = 0; const h = this.h, k = 1 - q; for (let i = 0; i < this.cols; i++) if (h[i] > 0) { h[i] = h[i] * k; this.tm[i] *= k; this.am[i] *= k; if (h[i] < 0.25 * this.w.U) h[i] = 0; sum += h[i]; if (h[i] > top) top = h[i]; } this.left = sum * this.cell; this.top = top; if (sum > 0) this.dirty = true; }
  /** the mop goes from x0 to x1: what lay there is gone, a part of it is pushed along in front */
  wipe(x0, x1) { const a = this.col(Math.min(x0, x1)), b = this.col(Math.max(x0, x1)), d = x1 > x0 ? 1 : -1; let sum = 0; for (let i = a; i <= b; i++) { if (this.h[i] > 0.9 * this.w.U) this.stain((i - 1.5) * this.cell, Math.min(1, 0.55 + this.h[i] / (30 * this.w.U))); sum += this.h[i]; this.h[i] = this.tm[i] = this.am[i] = 0; this.v[i] = 0; } if (sum <= 0) return 0; const f = clamp((d > 0 ? b + 2 : a - 2), 1, this.cols - 2); if (f > 3 && f < this.cols - 4) { const q = Math.min(sum * 0.5, 26 * this.w.U); this.h[f] += q * 0.6; this.h[f + d] += q * 0.4; this.tm[f] += q * 0.2; this.tm[f + d] += q * 0.13; } this.awake = Math.max(this.awake, 0.5); this.dirty = true; return sum * this.cell; }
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
    const { tm, am } = this; let ti = 0, ai = 0, hb = h[0], tb = tm[0], ab = am[0];      // what it is like goes along with it
    let into = 0;                                                    // what crosses the edge on the left of i, computed before h changes
    for (let i = 0; i < cols; i++) { const q = v[i + 1], out = i + 1 < cols ? q * (q > 0 ? h[i] : h[i + 1]) * k : 0, was = h[i]; h[i] = was + into - out; if (h[i] < 0) h[i] = 0; into = out;
      if (!OLD_POO) { const j = i + 1, hn = j < cols ? h[j] : 0, tn = j < cols ? tm[j] : 0, an = j < cols ? am[j] : 0, s = q > 0 ? (hb > 0 ? out / hb : 0) : hn > 0 ? out / hn : 0, to = s * (q > 0 ? tb : tn), ao = s * (q > 0 ? ab : an); tm[i] = Math.max(0, tb + ti - to); am[i] = Math.max(0, ab + ai - ao); ti = to; ai = ao; hb = hn; tb = tn; ab = an; } }
    if (fast > 6 * u && this.awake < 0.1) this.awake = 0.1;
    if (this.awake <= 0) v.fill(0);
  }
  fly(dt) {
    this.dirty = true; const W = this.w, u = W.U, { bx, by, bvx, bvy, br, bs, bage, bvol, bon, bfrom, blane, by0, bwait, btone } = this, F = W.gooY, R = W.R, who = W.bodies;
    for (let i = 0; i < this.n; i++) {
      let gone = false; bage[i] += dt;
      if (bs[i] === 0) {
        bvy[i] += G * u * dt; bx[i] += bvx[i] * dt; by[i] += bvy[i] * dt; const x = bx[i], y = by[i];
        for (let k = 0; k < who.length; k++) {
          const b = who[k]; if (b === bfrom[i] && bage[i] < 1.1) continue; const dx = x - b.hx, dy = y - b.hy, lim = b.hr * 1.02;
          const head = dx * dx + dy * dy < lim * lim, ex = (x - b.bx) / b.br, ey = (y - b.by) / b.bh; if (!head && ex * ex + ey * ey > 1) continue;
          W.onGooHit(this, b, x, y, bvx[i], bvol[i]); br[i] *= 0.82;
          if (R.next() < 0.42) { bs[i] = 1; bon[i] = b; const l = clamp(dx / b.hr, -0.85, 0.85); blane[i] = R.next() < 0.6 ? l : LANES[R.int(4)]; by0[i] = b.floor - y; by[i] = by0[i]; bvy[i] = R.range(60, 170) * u; bwait[i] = R.range(0, 0.3); }      // from here on by is a height over their feet
          else { bvx[i] = (dx < 0 ? -1 : 1) * R.range(20, 110) * u; bvy[i] = -R.range(0, 160) * u; bx[i] = b.hx + (dx < 0 ? -1 : 1) * b.hr * 1.1; bfrom[i] = b; bage[i] = 0; }
          break;
        }
        if (bs[i] === 0) {
          if (y > F - Math.min(this.at(x) * UP, 30 * u)) { this.pour(x, bvol[i], btone[i]); W.onGooLand(this, x, bvy[i], br[i]); gone = true; }
          if (x < -160 * u || x > W.W + 160 * u) gone = true;
        }
      } else {                                                       // down over them by fits and starts
        const b = bon[i]; bwait[i] -= dt; const run = bwait[i] > 0 ? 0.12 : 1; if (bwait[i] < -0.3 && R.next() < dt * 2.5) bwait[i] = R.range(0.1, 0.35);
        by[i] -= bvy[i] * run * dt; const wide = by[i] > b.floor - b.hy - b.hr * 0.6 ? b.hr : b.br * 0.9; bx[i] = (by[i] > b.floor - b.hy - b.hr * 0.6 ? b.hx : b.bx) + blane[i] * wide + Math.sin(by[i] * 0.06 / u + i) * 2.5 * u;
        if (by[i] <= 0 || !b.on) { this.pour(bx[i], bvol[i], btone[i]); gone = true; }
      }
      if (gone) { const j = --this.n; for (const a of [bx, by, bvx, bvy, br, bs, bage, bvol, bon, bfrom, blane, by0, bwait, btone]) a[i] = a[j]; bon[j] = bfrom[j] = null; i--; }
    }
  }
  /** The picture: into the grid and the fluid's data. */
  draw(who, force) {
    if (!OLD_POO) return this.paint(who, force); let cap = false; for (const b of who) if (b.goo > 0.02 && b.gooOf === this) cap = true;
    if (!this.dirty && !cap && !this.capped && !force) return; this.dirty = false; this.capped = cap;
    const { grid: W, cols, rows, cell, h, base, bx, by, br, bs } = this, u = this.w.U, data = this.fluid.data, F = this.w.gooY; let r0 = base - Math.ceil(70 * u / cell);
    for (let i = 0; i < this.n; i++) { const y = bs[i] === 0 ? by[i] : this.bon[i].floor - this.by0[i], r = Math.floor(base - (F - y) / cell - 6); if (r < r0) r0 = r; } if (cap) for (const b of who) if (b.goo > 0.02 && b.gooOf === this) r0 = Math.min(r0, Math.floor(base - (F - b.hy + b.hr * 1.8) / cell) - 2);
    r0 = Math.max(0, r0); const from = Math.min(r0, this.r0); this.r0 = r0; W.fill(0, from * cols);      // rows above this are empty, and were
    for (let i = 1; i < cols - 1; i++) {
      const t = h[i] * 0.5 + (h[i - 1] + h[i + 1]) * 0.25 - 0.9 * u; if (t <= -0.4 * u) continue; const q0 = Math.max(0, t / u), x = (i - 2) * CELL, up = Math.min(t < 0 ? t : t * UP * (0.9 + 0.2 * Math.sin(x * 0.021 + 2)) + BACK * u * Math.min(1, q0 / 9) * (0.72 + 0.28 * Math.sin(x * 0.0137 + 4.1)), 60 * u) / cell, dn = Math.min((t < 0 ? t : Math.sqrt(q0 * 30) * u * DOWN) * lobes(x), (DEEP - 14) * u) / cell, a = base + 0.35 - up, z = base + 0.35 + dn;      // rows, down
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
    for (let g = from, o = from * cols; g < rows; g++) { let a = 0; for (let i = 0; i < cols; i++, o++) { const b = W[o], c = i < cols - 1 ? W[o + 1] : 0; data[o] = (a + b * 2 + c) * 0.25; a = b; } }
    this.fluid.version++;
  }
  /** The same with what it is like: thinner in the air, a brown and an age for every place. */
  paint(who, force) {
    let cap = false; for (const b of who) if (b.goo > 0.02 && b.gooOf === this) cap = true;
    if (!this.dirty && !cap && !this.capped && !force) return; this.dirty = false; this.capped = cap;
    const { grid: W, T, Q, tm, am, film, cols, rows, cell, h, base, bx, by, bvx, bvy, br, bs, btone } = this, u = this.w.U, data = this.fluid.data, mat = this.fluid.mat, F = this.w.gooY; let r0 = base - Math.ceil(70 * u / cell);
    for (let i = 0; i < this.n; i++) { const y = bs[i] === 0 ? by[i] : this.bon[i].floor - this.by0[i], r = Math.floor(base - (F - y) / cell - 6); if (r < r0) r0 = r; } if (cap) for (const b of who) if (b.goo > 0.02 && b.gooOf === this) r0 = Math.min(r0, Math.floor(base - (F - b.hy + b.hr * 1.8) / cell) - 2);
    r0 = Math.max(0, r0); const from = Math.min(r0, this.r0); this.r0 = r0; W.fill(0, from * cols); T.fill(0, from * cols); Q.fill(0, from * cols); mat.fill(0, from * cols * 4); this.fluid.from = from;
    const X = (x) => x / cell + 2, Y = (y) => base - (F - y) / cell, ph = (this.color[0] * 7 + this.color[1] * 3) % 19, dab = (x, y, r, sy, t) => muck(W, T, Q, cols, rows, x, y, r, sy, t);
    for (let i = 1; i < cols - 1; i++) {
      const t = h[i] * 0.5 + (h[i - 1] + h[i + 1]) * 0.25 - 0.9 * u; if (t <= -0.4 * u) continue; const q0 = Math.max(0, t / u), x = (i - 2) * CELL, up = Math.min(t < 0 ? t : t * UP * (0.9 + 0.2 * Math.sin(x * 0.021 + 2)) + BACK * u * Math.min(1, q0 / 9) * (0.72 + 0.28 * Math.sin(x * 0.0137 + 4.1)), 60 * u) / cell, dn = Math.min((t < 0 ? t : Math.sqrt(q0 * 30) * u * DOWN) * lobes(x + ph * 40), (DEEP - 14) * u) / cell, a = base + 0.35 - up + (0.45 + 0.5 / (1 + up)) * (Math.sin(x * 0.043 + ph) + 0.8 * Math.sin(x * 0.117 + ph * 2.3)) * Math.min(1, q0 / 3), z = base + 0.35 + dn;      // a: its far edge wanders, each pool's in its own way, or two thin ones lie along a ruler
      const soft = Math.max(up + dn, 0.01), full = Math.min(1, soft / 1.1), s = h[i - 1] + 2 * h[i] + h[i + 1] + 1e-6, tone = (tm[i - 1] + 2 * tm[i] + tm[i + 1]) / s, age = Math.min(1, (am[i - 1] + 2 * am[i] + am[i + 1]) / s) * 255;
      for (let g = Math.max(0, Math.floor(a) - 3), e = Math.min(rows - 1, Math.ceil(z) + 2); g <= e; g++) { const o = g * cols + i, m = Math.min(g + 0.5 - a, z - g - 0.5), q = m <= -1.6 ? 0 : m >= 1.6 ? 255 : 128 + m * 79; W[o] = q * (0.55 + 0.45 * full); Q[o] = 0.6; T[o] = 0.6 * tone; mat[o * 4 + 1] = age; }
    }
    if (this.filmed > 0) for (let i = 1; i < cols - 1; i++) { const k = film[i - 1] * 0.25 + film[i] * 0.5 + film[i + 1] * 0.25; if (k > 0.01) for (let g = -1; g < 6; g++) mat[((base + g) * cols + i) * 4 + 2] = 255 * k * (g < 0 || g > 4 ? 0.4 : g > 3 ? 0.75 : 1); }
    if (cap) for (const b of who) if (b.goo > 0.02 && b.gooOf === this) for (let i = 0; i < CAP.length; i++) { const c = CAP[i], e = ease(b.goo * 1.6 - i * 0.1); if (e > 0.03 && b.hy - c[1] * b.hr < F) dab(X(b.hx + c[0] * b.hr), Y(b.hy - c[1] * b.hr), c[2] * b.hr * e / cell, 1, 0.3 + 0.09 * (i * 2 % 5)); }
    for (let i = 0; i < this.n; i++) {
      if (bs[i] === 0) { const r = Math.max(0.86, br[i] / cell), k = 0.011 + 0.006 * (i % 3); dab(X(bx[i]), Y(by[i]), r, 1.1, btone[i]); if (bvx[i] * bvx[i] + bvy[i] * bvy[i] > 48400 * u * u) dab(X(bx[i] - bvx[i] * k), Y(by[i] - bvy[i] * k), Math.max(0.62, r * 0.68), 1, btone[i] + 0.06); continue; }      // it strings out behind
      const b = this.bon[i], y = b.floor - by[i], tail = Math.min(this.by0[i] - by[i], 62 * u), n = Math.ceil(tail / (cell * 1.1)), w = br[i] / cell; dab(X(bx[i]), Y(y), Math.max(0.95, w), 1.2, btone[i] - 0.1);
      for (let k = 1; k <= n; k++) dab(X(bx[i] + Math.sin((by[i] + k * cell) * 0.06 / u + i) * 1.5 * u), Y(y - k * cell * 1.1), Math.max(0.5, w * (0.62 - 0.4 * k / n)), 1, btone[i] + 0.14 * k / n);
    }
    for (const c of this.w.goo.clods.list) if (c.st === 1 && c.pool === this) { const n = Math.min(6, Math.ceil((c.h0 - c.h) / (cell * 1.1))); for (let k = 0; k <= n; k++) { const y = c.y - k * cell * 1.1; if (Y(y) > r0 + 1) dab(X(c.x + Math.sin(k * 1.7 + c.seed) * 1.6 * u), Y(y), Math.max(0.55, c.r / cell * (0.72 - 0.08 * k)), 1, 0.34 + 0.05 * k); } }      // the smear above a lump that slides
    for (let g = from, o = from * cols; g < rows; g++) { let a = 0; for (let i = 0; i < cols; i++, o++) { const b = W[o], c = i < cols - 1 ? W[o + 1] : 0, q = Q[o]; data[o] = (a + b * 2 + c) * 0.25; a = b; mat[o * 4] = q > 0 ? 255 * clamp(T[o] / q, 0, 1) : 110; } }
    this.fluid.version++;
  }
}
/** parts.js's lump, that also says which brown: T the sum of tone times weight, Q of the weights */
function muck(W, T, Q, cols, rows, x, y, r, sy, t) {
  const R = r * 1.85, Ry = R * sy, x0 = Math.max(0, Math.ceil(x - R - 0.5)), x1 = Math.min(cols - 1, Math.floor(x + R - 0.5)), y0 = Math.max(0, Math.ceil(y - Ry - 0.5)), y1 = Math.min(rows - 1, Math.floor(y + Ry - 0.5)), ix = 1 / (R * R), iy = 1 / (Ry * Ry);
  for (let j = y0; j <= y1; j++) { const dy = j + 0.5 - y, e = 1 - dy * dy * iy; for (let i = x0, o = j * cols + x0; i <= x1; i++, o++) { const dx = i + 0.5 - x, q = e - dx * dx * ix; if (q > 0) { const v = W[o] + 256 * q * q; W[o] = v > 255 ? 255 : v; Q[o] += q; T[o] += q * t; } } }
}

export class Goo {
  constructor(world) { this.w = world; this.clods = OLD_POO ? null : new Clods(world); this.pools = []; this.spare = []; this.fluids = []; this.size = ''; }
  /** what a pool's grid measures at this frame shape, and how many there can be: the renderer makes its textures ahead of time */
  get grid() { const cell = CELL * this.w.U; return { cols: Math.ceil(this.w.W / cell) + 4, rows: Math.ceil((AIR + DEEP) / CELL), max: MAXF }; }
  clear() {
    const size = this.w.W + 'x' + this.w.gooY; if (size !== this.size) { this.spare.length = 0; this.pools.length = 0; this.size = size; }
    if (this.clods) this.clods.clear(); while (this.pools.length) this.spare.push(this.pools.pop()); this.fluids.length = 0;
  }
  /** the pool of this colour; when there are four already, the nearest one */
  of(color) {
    let best = null, near = 1e9; for (const p of this.pools) { const d = Math.abs(p.color[0] - color[0]) + Math.abs(p.color[1] - color[1]) + Math.abs(p.color[2] - color[2]); if (d < near) { near = d; best = p; } }
    if (best && (near < SAME || this.pools.length >= MAXF)) return best;
    let p = this.spare.pop(); if (p) { p.clear(); for (let i = 0; i < 3; i++) p.color[i] = color[i]; } else p = new Pool(this.w, color);
    this.pools.push(p); this.fluids.push(p.fluid); return p;
  }
  /** the thickest of any colour at x */
  at(x) { let m = 0; for (const p of this.pools) m = Math.max(m, p.at(x)); return m; }
  poke(x, s) { for (const p of this.pools) p.poke(x, s); }
  /** square units at 900 of it on the floor */
  get lying() { let s = 0; for (const p of this.pools) s += p.left; return s / (this.w.U * this.w.U); }
  wipe(x0, x1) { let s = 0; for (const p of this.pools) s += p.wipe(x0, x1); return s; }
  step(dt) {
    if (this.clods) this.clods.step(dt); for (const p of this.pools) p.step(dt);
    this.dryT = (this.dryT || 0) + dt; if (this.dryT < 0.4) return; const all = this.lying, over = Math.max(0, all / HOLD[this.w.settings.poop] - 1), q = this.dryT * (0.009 + Math.min(0.4, over * 2)); for (const p of this.pools) { if (!OLD_POO) p.stand(this.dryT); if (p.left > 0) p.dry(q); } this.dryT = 0;
  }
  draw(who, force) { for (const p of this.pools) p.draw(who, force); if (this.clods) this.clods.draw(); }
}
