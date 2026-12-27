// The liquid in a well as a density grid. The rules say how many units lie on each column; here that is a row of springs (8 to a column) with
// a surface that sloshes, blobs that fall from the nozzle and join it, and a hole that opens in it when it is flushed.
// Heights are in cells, up from the floor of the well. The grid covers the well and one more cell above it, where the nozzle's mouth is.
import { BOARD } from '../core/catalog.js';
import { clamp, lump } from './parts.js';

const PER = 8, COLS = BOARD.cols, N = COLS * PER, TALL = BOARD.rows + 1, ROWS = TALL * PER, MAXB = 160;

export class Liquid {
  constructor(color) {
    this.fluid = { x: 0, y: 0, w: 1, h: 1, cols: N, rows: ROWS, data: new Uint8Array(N * ROWS), version: 1, color: color.slice(), skin: 0, skins: new Float32Array(COLS), layer: 2 };
    this.work = new Float32Array(N * ROWS); this.s = new Float32Array(N); this.v = new Float32Array(N); this.T = new Float32Array(N); this.base = new Float32Array(COLS); this.sw = new Float32Array(COLS);      // sw: cells of liquid shown on each column
    this.bx = new Float32Array(MAXB); this.by = new Float32Array(MAXB); this.bvx = new Float32Array(MAXB); this.bvy = new Float32Array(MAXB); this.br = new Float32Array(MAXB); this.bn = 0;
    this.whirl = { t: 9, dur: 1, at: 0, deep: 0 }; this.hold = 0; this.blank = true; this.awake = 9; this.time = 0; this.onLand = null;
  }
  top(col) { return this.base[col] + this.sw[col]; }
  /** height of the surface at x (columns, 0 = the left wall), or -1 where it is dry */
  surface(x) { const c = clamp(Math.floor(x), 0, COLS - 1); return this.sw[c] > 0.03 ? this.s[clamp(Math.floor(x * PER), 0, N - 1)] : -1; }
  hit(x, speed, wide = 3) {                                          // something goes in at x: down there, up beside it
    const i0 = x * PER; for (let i = Math.max(0, Math.floor(i0 - wide * 3)); i < Math.min(N, i0 + wide * 3); i++) { const d = (i - i0) / wide, e = Math.exp(-d * d); this.v[i] += speed * (Math.exp(-d * d * 0.3) * 0.62 - e * 1.25); } this.awake = 1.5;
  }
  drop(x, y, vx, vy, r) { if (this.bn >= MAXB) return; const i = this.bn++; this.bx[i] = x * PER; this.by[i] = (TALL - y) * PER; this.bvx[i] = vx * PER; this.bvy[i] = vy * PER; this.br[i] = r * PER; }
  flush(col, units) { const w = this.whirl; w.t = 0; w.dur = 0.75 + Math.min(0.5, units * 0.02); w.at = (col + 0.5) * PER; w.deep = 1; this.awake = 2.5; }
  clear() { this.bn = 0; this.sw.fill(0); this.v.fill(0); this.whirl.t = 9; this.awake = 1; }

  step(board, dt) {
    this.time += dt; const h = board && board.h, wet = board && board.wet, dry = board && board.dry, { s, v, T, base, sw, whirl } = this, going = whirl.t < whirl.dur; whirl.t += dt; let any = false, skin = 0, area = 0;
    this.hold = Math.max(0, this.hold - dt);
    for (let c = 0; c < COLS; c++) {
      const b = h ? h[c] : 0, w = wet ? wet[c] / BOARD.unit : 0; base[c] += (b - base[c]) * (1 - Math.exp(-dt * (b > base[c] ? 11 : 16))); if (Math.abs(base[c] - b) < 0.01) base[c] = b;
      if (Math.abs(sw[c] - w) > 0.004) { if (!(w > sw[c] && this.hold > 0)) sw[c] += (w - sw[c]) * (1 - Math.exp(-dt * (w > sw[c] ? 9 : going ? 4 : 7))); this.awake = Math.max(this.awake, 0.8); } else sw[c] = w;
      if (sw[c] > 0.03) { any = true; const d = dry ? clamp(+dry[c] || 0, 0, 1) : 0; skin += d * sw[c]; area += sw[c]; this.fluid.skins[c] = d; } else this.fluid.skins[c] = 0;
    }
    this.fluid.skin += ((area ? skin / area : 0) - this.fluid.skin) * Math.min(1, dt * 8);
    if (!any && !this.bn) { if (!this.blank) { this.fluid.data.fill(0); this.fluid.version++; this.blank = true; } v.fill(0); return; }
    this.awake -= dt; if (this.awake < 0 && !this.bn) return;

    // where every spring wants to be
    for (let c = 0, i = 0; c < COLS; c++) {
      const L = base[c] + sw[c], on = sw[c] > 0.03, l = c > 0 && sw[c - 1] > 0.03 ? base[c - 1] + sw[c - 1] : L, r = c < COLS - 1 && sw[c + 1] > 0.03 ? base[c + 1] + sw[c + 1] : L, ld = Math.abs(l - L) < 1.3 ? l - L : 0, rd = Math.abs(r - L) < 1.3 ? r - L : 0;
      for (let k = 0; k < PER; k++, i++) { const u = (k + 0.5) / PER - 0.5; T[i] = !on ? base[c] : L + (u < 0 ? ld * u * u * 2 : rd * u * u * 2); if (!on) { s[i] = base[c]; v[i] = 0; } }
    }
    if (going) { const e = Math.sin(Math.min(1, whirl.t / whirl.dur) * Math.PI) ** 0.7, wob = Math.sin(whirl.t * 22) * 2.2; for (let i = 0; i < N; i++) { const d = (i + 0.5 - whirl.at - wob) / 5.5, c = (i / PER) | 0; if (sw[c] > 0.03) T[i] -= sw[c] * 0.97 * e * Math.exp(-d * d); } }
    const K = going ? 300 : 95, D = Math.exp(-dt * (going ? 12 : 3.4 + 9 * this.fluid.skin));
    for (let i = 0; i < N; i++) {
      const c = (i / PER) | 0; if (sw[c] <= 0.03) continue; let t = 0; const lc = i % PER === 0 ? (i > 0 && sw[c - 1] > 0.03 && s[i - 1] > base[c] ? 1 : 0) : 1, rc = i % PER === PER - 1 ? (i < N - 1 && sw[c + 1] > 0.03 && s[i + 1] > base[c] ? 1 : 0) : 1;
      if (lc) t += s[i - 1] - s[i]; if (rc) t += s[i + 1] - s[i]; v[i] = clamp((v[i] + (K * (T[i] - s[i]) + 700 * t) * dt) * D, -14, 14);
    }
    for (let i = 0; i < N; i++) { s[i] += v[i] * dt; const c = (i / PER) | 0; if (s[i] < base[c]) { s[i] = base[c]; if (v[i] < 0) v[i] *= -0.2; } if (s[i] > BOARD.rows + 0.3) { s[i] = BOARD.rows + 0.3; v[i] = 0; } }

    this.blobs(dt); this.draw();
  }
  blobs(dt) {
    const { bx, by, bvx, bvy, br } = this;
    for (let i = 0; i < this.bn; i++) {
      bvy[i] += 64 * PER * dt; bx[i] += bvx[i] * dt; by[i] += bvy[i] * dt; const c = clamp((bx[i] / PER) | 0, 0, COLS - 1), top = this.sw[c] > 0.03 ? this.s[clamp(bx[i] | 0, 0, N - 1)] : this.base[c];
      if (TALL - by[i] / PER <= top) {
        if (this.onLand) this.onLand(bx[i] / PER, top, bvy[i] / PER); if (this.sw[c] > 0.03) this.hit(bx[i] / PER, 0.9 + br[i] * 0.25, 2.2);
        const j = --this.bn; bx[i] = bx[j]; by[i] = by[j]; bvx[i] = bvx[j]; bvy[i] = bvy[j]; br[i] = br[j]; i--;
      }
    }
  }
  draw() {
    const { work: W, s, base, sw } = this, data = this.fluid.data; W.fill(0); let hi = 0;
    for (let i = 0; i < N; i++) {
      const c = (i / PER) | 0; if (sw[c] <= 0.03) continue; let top = s[i]; const b = base[c], k = i % PER, deep = top - b;
      // a rounded shoulder where nothing holds the side
      const e0 = c > 0 && Math.max(base[c - 1], sw[c - 1] > 0.03 ? s[c * PER - 1] : 0) < top - 0.3 ? k + 0.5 : 9, e1 = c < COLS - 1 && Math.max(base[c + 1], sw[c + 1] > 0.03 ? s[(c + 1) * PER] : 0) < top - 0.3 ? PER - k - 0.5 : 9, e = Math.min(e0, e1);
      if (e < 3) top -= (1 - Math.sqrt(Math.max(0, 1 - ((3 - e) / 3) ** 2))) * Math.min(0.32, deep * 0.7);
      const g0 = Math.max(0, Math.floor((TALL - top) * PER) - 2), g1 = Math.min(ROWS - 1, Math.ceil((TALL - b + 0.2) * PER) + 1); if (top > hi) hi = top;
      for (let g = g0; g <= g1; g++) { const y = TALL - (g + 0.5) / PER, m = Math.min(top - y, y - b + 0.2) * PER; W[g * N + i] = m <= -2 ? 0 : m >= 2 ? 255 : 128 + m * 63.5; }
    }
    for (let i = 0; i < this.bn; i++) lump(W, N, ROWS, this.bx[i], this.by[i], this.br[i], 1.25);
    const y0 = this.bn ? 0 : Math.max(0, Math.floor((TALL - hi) * PER) - 3); data.fill(0, 0, y0 * N);
    for (let g = y0, o = y0 * N; g < ROWS; g++) { let a = W[o]; for (let i = 0; i < N; i++, o++) { const b = W[o], c = i < N - 1 ? W[o + 1] : b; data[o] = (a + b * 2 + c) * 0.25; a = b; } }
    this.fluid.version++; this.blank = false;
  }
}
