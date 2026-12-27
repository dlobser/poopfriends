// The poop in a portrait box: a pool that keeps its level for the whole match, and, in the ceremony, blobs that fall out of the winner, pile up
// on the loser's head, run down over the face and body and join the pool. Drawn as one density grid.
// Units here: the frame's own (it is 300 x 340, open 250 x 290), x from the middle of the box, y UP from the bottom of the opening.
import { lump, clamp, ease } from './parts.js';

const COLS = 40, ROWS = 58, CELL = 250 / 38, W2 = 125, TOP = (ROWS - 1) * CELL, MAXB = 200, BRIM = 262;
// the curl it leaves on a head: [x, y, r] in head radii from the head's middle
const CURL = [[-0.46, 0.93, 0.29], [0.46, 0.93, 0.29], [0, 1.04, 0.36], [-0.24, 1.30, 0.27], [0.24, 1.30, 0.27], [0, 1.38, 0.28], [0.03, 1.64, 0.20], [0.13, 1.84, 0.11]];

const LANES = [-0.78, -0.30, 0.34, 0.80];                             // where it runs down the face, in head radii: between them he can still be seen

export class Goo {
  constructor(color, R) {
    this.R = R; this.fluid = { x: 0, y: 0, w: 1, h: 1, cols: COLS, rows: ROWS, data: new Uint8Array(COLS * ROWS), version: 1, color: color.slice(), skin: 0, layer: 2 };
    this.work = new Float32Array(COLS * ROWS); this.film = new Float32Array(COLS * ROWS); this.s = new Float32Array(COLS); this.v = new Float32Array(COLS);
    for (const k of ['x', 'y', 'vx', 'vy', 'r', 'lane', 'wait']) this['b' + k] = new Float32Array(MAXB); this.bs = new Uint8Array(MAXB); this.bn = 0;      // bs: 0 in the air, 1 down over the front, 2 round the side of the head, 3 off the head
    this.fill = 0; this.from = 0; this.to = 0; this.need = 1; this.got = 0; this.curl = 0; this.curlTo = 0; this.head = { x: 0, y: 150, r: 48 }; this.wet = 0; this.blank = true; this.time = 0; this.mound = 0; this.onHit = null; this.onDrip = null; this.idle = 0; this.brace = 0;
  }
  place(b) { const F = this.fluid, k = b.k; F.w = COLS * CELL * k; F.h = ROWS * CELL * k; F.x = b.cx - F.w / 2; F.y = b.floor + CELL * k - F.h; }
  get level() { return this.fill * BRIM; }
  start(to, blobs) { this.from = this.fill; this.to = to; this.need = Math.max(1, blobs); this.got = 0; this.brace = 0; this.wet = 1; this.curlTo = 1; }
  drop(x, y, vx, vy, r) { if (this.bn >= MAXB) return; const i = this.bn++; this.bx[i] = x; this.by[i] = y; this.bvx[i] = vx; this.bvy[i] = vy; this.br[i] = r; this.bs[i] = 0; this.blane[i] = 0; this.bwait[i] = 0; }
  /** All of it at once: what the ceremony ends with. */
  finish() { if (this.wet) this.fill = this.to; this.wet = 0; this.bn = 0; this.film.fill(0); this.curl = this.curlTo; this.s.fill(this.level); this.v.fill(0); this.idle = 0; }
  poke(x, v) { const i0 = (x + W2) / CELL + 1; for (let i = 0; i < COLS; i++) { const d = (i + 0.5 - i0) / 3; this.v[i] += v * (0.5 * Math.exp(-d * d * 0.25) - Math.exp(-d * d)); } }

  step(dt, head) {
    this.time += dt; const { s, v } = this, H = this.head; if (head) { H.x = head.x; H.y = head.y; H.r = head.r; }
    this.curl += (this.curlTo * (this.wet ? clamp(this.got / this.need * 1.6 + this.bn * 0.004, 0, 1) : 1) - this.curl) * Math.min(1, dt * 5);
    if (this.fill <= 0 && !this.wet && this.curl < 0.02) { if (!this.blank) { this.fluid.data.fill(0); this.fluid.version++; this.blank = true; } return; }
    if (this.wet) { const u = clamp(this.got / this.need, 0, 1), more = this.from > 0.05, f = this.from + (this.to - this.from) * (more ? u ** 1.7 : u) - (more ? 0.10 * Math.sin(Math.PI * Math.min(1, u * 1.8 + this.brace)) * (u < 0.56 ? 1 : 0) : 0); this.fill += clamp(f - this.fill, -dt * 0.16, dt * 0.5);      // a second helping: what is there sinks a little first, so his face can be read before it goes under
      }
    const L = this.level, mound = this.mound * 20, D = Math.exp(-dt * 2.6);
    for (let i = 0; i < COLS; i++) { const d = ((i + 0.5) * CELL - W2 - CELL - H.x) / 46, T = L + mound * Math.exp(-d * d) + Math.sin(this.time * 1.6 + i * 0.35) * Math.min(1.6, L * 0.03); let t = 0; if (i > 0) t += s[i - 1] - s[i]; if (i < COLS - 1) t += s[i + 1] - s[i]; v[i] = (v[i] + (70 * (T - s[i]) + 620 * t) * dt) * D; }
    for (let i = 0; i < COLS; i++) s[i] = clamp(s[i] + v[i] * dt, 0, 276);
    if (this.bn) this.run(dt);
    const fade = this.wet ? dt * 0.55 : dt * 1.6, F = this.film; if (this.wet || this.bn || this.filmOn) { let on = false; for (let i = 0; i < F.length; i++) if (F[i] > 0) { F[i] = Math.max(0, F[i] - fade); on = true; } this.filmOn = on; }
    if (this.wet || this.bn || (this.idle = (this.idle + 1) % 2) === 0) this.draw();
  }
  run(dt) {
    const { bx, by, bvx, bvy, br, bs, blane, bwait, s, R } = this, H = this.head, body = { x: H.x * 0.6, y: Math.max(30, H.y * 0.42), r: H.r * 1.05 };
    for (let i = 0; i < this.bn; i++) {
      let gone = false; const st = bs[i];
      if (st === 0) {
        bvy[i] -= 1700 * dt; bx[i] += bvx[i] * dt; by[i] += bvy[i] * dt; const dx = bx[i] - H.x, dy = by[i] - H.y, d = Math.hypot(dx, dy), lim = H.r * (0.92 + 0.35 * this.curl);
        if (d < lim && dy > -H.r * 0.2) {
          if (this.onHit) this.onHit(bx[i], by[i]);
          const way = R.next(); if (way < 0.36) { bs[i] = 1; blane[i] = LANES[R.int(LANES.length)] + R.range(-0.05, 0.05); br[i] *= 0.78; bwait[i] = R.range(0, 0.35); bvy[i] = -R.range(150, 330); } else if (way > 0.7) { const e = R.next() < 0.5 ? -1 : 1; bs[i] = 3; bvx[i] = e * R.range(20, 90); bvy[i] = R.range(0, 120); bx[i] = H.x + e * H.r * R.range(0.95, 1.2); } else { bs[i] = 2; blane[i] = R.next() < 0.5 ? -1 : 1; bvx[i] = R.range(0.1, 0.5); bvy[i] = 0; }
        }
      } else if (st === 1) {                                         // down over the face, by fits and starts, leaving a trail; then over the belly
        bwait[i] -= dt; const run = bwait[i] > 0 ? 0.15 : 1, x = H.x + blane[i] * H.r * (by[i] > H.y - H.r * 0.8 ? 1 : 0.85); if (bwait[i] < -0.25 && R.next() < dt * 2.5) bwait[i] = R.range(0.08, 0.3);
        bx[i] += (x + Math.sin(by[i] * 0.05 + i) * 4 - bx[i]) * Math.min(1, dt * 7); by[i] += bvy[i] * run * dt; this.paint(bx[i], by[i], br[i] * 0.62);
        if (by[i] < H.y - H.r * 0.85 && R.next() < dt * 2.2) { bs[i] = 3; bvx[i] = 0; bvy[i] = -60; if (this.onDrip) this.onDrip(bx[i], by[i]); }
      } else if (st === 2) {                                         // round the side: bvx is the angle from the top
        bvx[i] += (1.1 + 2.2 * Math.sin(bvx[i])) * dt; const q = H.r * 1.02 + br[i] * 0.25; bx[i] = H.x + Math.sin(bvx[i]) * q * blane[i]; by[i] = H.y + Math.cos(bvx[i]) * q; this.paint(bx[i], by[i], br[i] * 0.55);
        if (bvx[i] > 1.9 + (i % 5) * 0.12) { bs[i] = 3; bvx[i] = 0; bvy[i] = -80; if (this.onDrip) this.onDrip(bx[i], by[i]); }
      } else {
        bvy[i] -= 1500 * dt; const dx = bx[i] - body.x, dy = by[i] - body.y, d = Math.hypot(dx, dy) || 1; if (d < body.r) { bvy[i] = Math.max(bvy[i], -130); bx[i] += dx / d * 60 * dt; this.paint(bx[i], by[i], br[i] * 0.5); } by[i] += bvy[i] * dt; bx[i] += bvx[i] * dt;
      }
      const c = clamp(Math.floor((bx[i] + W2) / CELL) + 1, 0, COLS - 1); if (by[i] < s[c] + 2) { gone = true; this.got++; this.poke(bx[i], clamp(-bvy[i] * 0.09, 6, 60)); }
      if (gone) { const j = --this.bn; bx[i] = bx[j]; by[i] = by[j]; bvx[i] = bvx[j]; bvy[i] = bvy[j]; br[i] = br[j]; bs[i] = bs[j]; blane[i] = blane[j]; bwait[i] = bwait[j]; i--; }
    }
  }
  paint(x, y, r) {
    const F = this.film, gx = (x + W2) / CELL + 1, gy = ROWS - 1 - y / CELL, q = r / CELL * 1.5, x0 = Math.max(1, Math.ceil(gx - q - 0.5)), x1 = Math.min(COLS - 2, Math.floor(gx + q - 0.5)), y0 = Math.max(0, Math.ceil(gy - q - 0.5)), y1 = Math.min(ROWS - 1, Math.floor(gy + q - 0.5));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const dx = i + 0.5 - gx, dy = j + 0.5 - gy, e = 1.25 * (1 - (dx * dx + dy * dy) / (q * q)), o = j * COLS + i; if (e > F[o]) F[o] = Math.min(1, e); }
  }
  draw() {
    const { work: W, s, film: F, bx, by, br, head: H } = this, data = this.fluid.data;
    for (let i = 0; i < W.length; i++) W[i] = F[i] * 215;
    if (this.curl > 0.02) for (let i = 0; i < CURL.length; i++) { const c = CURL[i], e = ease(this.curl * 1.7 - i * 0.09); if (e > 0.02) lump(W, COLS, ROWS, (H.x + c[0] * H.r + W2) / CELL + 1, ROWS - 1 - (H.y + (c[1] - 0.12 * (1 - e)) * H.r) / CELL, c[2] * H.r * e / CELL * 1.05); }
    for (let i = 0; i < this.bn; i++) lump(W, COLS, ROWS, (bx[i] + W2) / CELL + 1, ROWS - 1 - by[i] / CELL, br[i] / CELL, this.bs[i] ? 1 : 1.3);
    for (let i = 0; i < COLS; i++) { const top = s[i]; if (top < 1.5) continue; for (let g = Math.max(0, Math.floor(ROWS - 1 - top / CELL) - 2); g < ROWS; g++) { const m = top / CELL - (ROWS - 1 - g - 0.5), q = m <= -2 ? 0 : m >= 2 ? 255 : 128 + m * 63.5, o = g * COLS + i; W[o] = Math.min(255, Math.max(W[o], q) + (m > -2 && m < 1 ? Math.min(W[o], q) * 0.6 : 0)); } }
    if (this.fluid.layer === 3) { for (let g = 0, o = 0; g < ROWS; g++, o += COLS) W[o] = W[o + COLS - 1] = 0; W.fill(0, (ROWS - 1) * COLS); }      // in front of the frame: not over its edge (the outermost cells lie behind it otherwise)
    data.set(W); this.fluid.version++; this.blank = false;
  }
  /** height of the pool at x */
  surface(x) { return this.s[clamp(Math.floor((x + W2) / CELL) + 1, 0, COLS - 1)]; }
}
export { BRIM };
