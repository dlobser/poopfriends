// The lumps in the poop, and the single drops. They come out with the liquid, tumble, stick to somebody and slide down leaving a smear, bounce once, roll to a stop,
// sit in the pool (it carries them a little), go dull and in the end fall apart into it. The liquid itself is goo.js; how both look is js/render/muck.js.
// They have a chance of their own (not S.R), so that the dancing of a song is the same whatever comes out. Cap: MAXC of both; the oldest lump on the floor goes first.
import { clamp, createChance, TAU } from './parts.js';
import { lumpy } from '../core/look.js';

export const MAXC = 150, CLOD = 16;      // CLOD: numbers to a record, see draw()
const G = 1500, LUMP = 0, WET = 1, CORN = 2;

export class Clods {
  constructor(world) { this.w = world; this.R = createChance(4242); this.list = []; this.spare = []; this.buf = new Float32Array(MAXC * CLOD); this.out = { n: 0, buf: this.buf, layer: 2 }; }
  clear() { while (this.list.length) this.spare.push(this.list.pop()); this.out.n = 0; }

  /** kind: 0 a lump, 1 a wet drop, 2 a kernel of corn. r, vx, vy in the frame's own units. o: from (who it comes out of), fy (where its floor is), pool */
  add(kind, x, y, vx, vy, r, pool, o = {}) {
    const R = this.R; if (this.list.length >= MAXC) { if (kind === WET) return null; let i = this.list.findIndex((c) => c.st === 2); if (i < 0) i = 0; this.spare.push(this.list.splice(i, 1)[0]); }
    const c = this.spare.pop() || { rgb: [0, 0, 0] }, U = this.w.U, col = kind === WET ? pool.color : lumpy(pool.color), t = R.range(0.72, 1.2);
    if (kind === CORN) { r = R.range(3.4, 5.2) * U; c.rgb[0] = 0.86; c.rgb[1] = 0.62 * R.range(0.9, 1.1); c.rgb[2] = 0.17; } else for (let i = 0; i < 3; i++) c.rgb[i] = Math.min(1, col[i] / 255 * t);
    c.kind = kind; c.x = x; c.y = y; c.vx = vx; c.vy = vy; c.r = r; c.a = R.range(0, TAU); c.av = R.range(-7, 7); c.seed = R.range(0, 100); c.pool = pool; c.st = 0; c.t = 0; c.hits = 0; c.wet = 1; c.sq = 0; c.on = null; c.from = o.from || null; c.end = 0; c.fd = R.range(-9, 30) * U;
    c.fy = o.fy !== undefined ? o.fy : this.w.gooY + c.fd; c.life = R.range(26, 60); c.sink = R.range(0.05, 0.5); c.al = 1; this.list.push(c); return c;
  }
  /** n lumps thrown about from a place: a pile lands, somebody falls in it */
  burst(x, y, n, sp, pool, size = 1, fy) { const R = this.R, U = this.w.U; for (let i = 0; i < n; i++) { const r = (R.next() < 0.3 ? R.range(9, 14) : R.range(3, 7.5)) * U * size; this.add(R.next() < 0.05 ? CORN : LUMP, x + (R.next() < 0.5 ? -1 : 1) * R.range(14, 40) * U * size, y - R.range(2, 16) * U, R.range(-1, 1) * sp * U, -R.range(0.2, 1) * sp * 0.8 * U, r, pool, fy === undefined ? {} : { fy: fy + R.range(-4, 9) * U }).t = 1.2; } }

  step(dt) {
    const L = this.list, W = this.w, U = W.U, R = this.R; let k = 0;
    for (let i = 0; i < L.length; i++) { const c = L[i]; if (this.one(c, dt, W, U, R)) L[k++] = c; else { c.on = c.from = null; this.spare.push(c); } } L.length = k;
  }
  one(c, dt, W, U, R) {
    c.t += dt; if (c.sq > 0) c.sq = Math.max(0, c.sq - dt * 1.6);
    if (c.st === 0) {
      c.vy += G * U * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.av * dt; if (c.x < -120 * U || c.x > W.W + 120 * U) return false;
      for (const b of W.bodies) {
        if (b === c.from && c.t < 1.1) continue; const dx = c.x - b.hx, dy = c.y - b.hy, head = dx * dx + dy * dy < b.hr * b.hr, ex = (c.x - b.bx) / b.br, ey = (c.y - b.by) / b.bh; if (!head && ex * ex + ey * ey > 0.9) continue;
        if (c.kind === WET) return false; W.pooped(b, c.pool.color, 0.008, 1);
        if (R.next() < 0.5) { c.st = 1; c.on = b; c.lane = clamp(dx / (head ? b.hr : b.br), -0.8, 0.8); c.h = b.floor - c.y; c.h0 = c.h; c.v = R.range(8, 34) * U; c.wait = R.range(0.2, 1); c.sq = 0.5; c.t = 0; }
        else { c.vx = (dx < 0 ? -1 : 1) * R.range(30, 150) * U; c.vy = -R.range(20, 150) * U; c.av = -c.av; c.from = b; c.t = 0.5; } return true;
      }
      if (c.y >= c.fy - c.r * 0.4) {
        if (c.kind === WET) { c.pool.pour(c.x, c.r * c.r * 1.4); return false; }
        const wet = c.pool.at(c.x) > 3 * U; c.y = c.fy; c.sq = clamp(c.vy / (900 * U), 0.15, 0.6); if (!wet && c.vy > 330 * U && c.hits < 2) { c.hits++; c.vy *= -0.2; c.vx *= 0.55; c.y -= c.r * 0.5; c.av = c.vx / c.r; c.pool.pour(c.x, c.r * c.r * 0.5); return true; }
        c.st = 2; c.t = 0; c.vy = 0; c.vx *= wet ? 0.25 : 0.6; c.pool.pour(c.x, c.r * c.r * 0.8);
      }
      return true;
    }
    if (c.st === 1) {                                                 // on somebody: it holds, slides, holds, and falls off in the end
      const b = c.on; if (!b.on) return false; c.wait -= dt; if (c.wait < -0.5 && R.next() < dt * 2) c.wait = R.range(0.2, 0.9); c.h -= c.v * (c.wait > 0 ? 0.08 : 1) * dt; c.a += (c.wait > 0 ? 0 : 0.5) * dt;
      const up = c.h > b.floor - b.hy - b.hr * 0.6; c.x = (up ? b.hx : b.bx) + c.lane * (up ? b.hr : b.br * 0.9); c.y = b.floor - c.h; if (c.h < 0.16 * b.tall || c.t > 5 + 3 * c.sink) { c.st = 0; c.from = b; c.t = 0.3; c.vx = b.vx || 0; c.vy = 20 * U; c.on = null; c.fy = W.gooY + c.fd; } return true;
    }
    // on the floor
    const p = c.pool, at = p.col(c.x), h = p.h[at], wet = h > 2.5 * U, was = c.x; c.wet += ((wet ? 1 : 0) - c.wet) * dt * (wet ? 1.5 : 0.09);
    if (wet) { c.vx += (p.v[at] * 0.55 - c.vx) * Math.min(1, dt * 4); c.wait = 0; } else { c.vx *= Math.max(0, 1 - dt * 7); if (Math.abs(c.vx) > 14 * U) p.stain(c.x, 0.5); }
    c.x += c.vx * dt; c.a += (c.x - was) / c.r; if (c.end || c.t > c.life) { c.end += dt / (c.end > 5 ? 0.5 : 3.5); c.r *= 1 - 0.25 * dt; if (c.end >= 1) { p.pour(c.x, c.r * c.r * 2); return false; } } return c.x > -60 * U && c.x < W.W + 60 * U;
  }
  /** the mop: most of it is pushed along, some of it stays in the mop */
  wipe(x0, x1, v) { const a = Math.min(x0, x1), b = Math.max(x0, x1), R = this.R; for (let i = this.list.length - 1; i >= 0; i--) { const c = this.list[i]; if (c.st === 0 || c.x < a || c.x > b) continue; if (c.st === 1 || R.next() < 0.55) { this.spare.push(this.list.splice(i, 1)[0]); continue; } c.st = 0; c.hits = 2; c.vx = v * R.range(0.95, 1.35); c.vy = -R.range(60, 260) * this.w.U; c.av = R.range(4, 12) * Math.sign(v); c.y -= c.r * 0.5; c.t = 1.2; } }

  /** Records for the renderer: x y r angle | red green blue kind | waterline (a y; 1e6: none), wet, longer, which way | seed, opacity, flatter, where its shadow lies (a y) */
  draw() {
    const L = this.list, o = this.buf, W = this.w, U = W.U; L.sort((a, b) => (a.st === 2 ? a.fy : 1e6 + a.seed) - (b.st === 2 ? b.fy : 1e6 + b.seed)); let n = 0;
    for (const c of L) {
      const k = n++ * CLOD, air = c.st === 0, lie = c.st === 2, sp = Math.hypot(c.vx, c.vy), depth = lie ? c.pool.at(c.x) : 0, inPool = depth > 1.5 * U && c.fd < 34 * U; let y = c.y; if (lie) y -= c.r * (0.62 - 0.3 * c.sq) - (inPool ? c.sink * c.r * Math.min(1, depth / (9 * U)) : 0) + Math.min(depth * 0.25, 12 * U);
      o[k] = c.x; o[k + 1] = y; o[k + 2] = c.r; o[k + 3] = c.a; o[k + 4] = c.rgb[0]; o[k + 5] = c.rgb[1]; o[k + 6] = c.rgb[2]; o[k + 7] = c.kind;
      o[k + 8] = lie && inPool ? y + c.r * (0.62 - 0.55 * c.sink) : 1e6; o[k + 9] = c.wet; o[k + 10] = air ? (c.kind === WET ? 1 + Math.min(1.9, sp / (330 * U)) : 1 + Math.min(0.22, sp / (4000 * U))) : 1; o[k + 11] = Math.atan2(c.vy, c.vx);
      o[k + 12] = c.seed; o[k + 13] = c.end ? Math.max(0, 1 - c.end * c.end) : 1; o[k + 14] = c.sq * 0.45 + (c.st === 1 ? 0.12 : 0); o[k + 15] = lie && !inPool ? c.fy : 1e6;
    }
    this.out.n = n;
  }
}
