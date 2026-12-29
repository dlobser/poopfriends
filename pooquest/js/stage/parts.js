// Small tools and the lists the renderer reads, after Skid Marks' stage/parts.js. Everything is reused: nothing is made once the pools are warm.
import { SPRITES } from '../core/catalog.js';

export const TAU = Math.PI * 2, MAXP = 300;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const KNOWN = new Set(SPRITES);
export const known = (s) => KNOWN.has(s);
/** a fixed number 0..1 for a thing, from its uid */
export const hash = (n) => { const v = Math.sin((n | 0) * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
export const DROP = ['drop.0', 'drop.1'], PUFF = ['puff.0', 'puff.1', 'puff.2'], SPLAT = ['splat.0', 'splat.1', 'splat.2', 'splat.3'];
export const DANGER = 0xf0227a;      // the pink of everything that is about to hurt you

/** Repeatable chance, for the picture only. */
export function createChance(seed) {
  let s = (seed | 0) || 1;
  const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  return { next, range: (a, b) => a + (b - a) * next(), int: (n) => Math.floor(next() * n) };
}

/** A critically damped spring, solved exactly: the same answer however the time is cut up. */
export class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }
  step(goal, w, t) { const d = this.x - goal, k = this.v + w * d, e = Math.exp(-w * t); this.x = goal + (d + k * t) * e; this.v = (this.v - w * k * t) * e; return this.x; }
  set(x) { this.x = x; this.v = 0; }
}

/** A body's own give: kick it (+ stretched, - squashed) and it wobbles back to 0. */
export class Give {
  constructor() { this.x = 0; this.v = 0; }
  kick(v) { this.v += v; }
  step(dt) { this.v += (-this.x * 260 - this.v * 15) * Math.min(dt, 0.03); this.x = clamp(this.x + this.v * Math.min(dt, 0.03), -0.5, 0.5); return this.x; }
}

// sy: where it stands (the standing layer is sorted by it; y may be lifted off the ground). on: in the picture this step.
const blank = (layer) => ({ s: '', x: 0.5, y: 0.5, a: 0.5, k: 0.5, kx: 0.5, ky: 0.5, fx: 1, al: 0.5, tint: 0, glow: 0.5, layer, fig: -1, sy: 0.5, on: true, gone: false });
const reset = (o, s) => { o.s = s; o.x = o.y = o.a = 0; o.k = o.kx = o.ky = o.fx = o.al = 1; o.tint = o.glow = 0; o.fig = -1; o.sy = 0; o.on = true; o.gone = false; return o; };

/** A layer built afresh every step. */
export class Layer {
  constructor(layer) { this.layer = layer; this.l = []; this.n = 0; }
  add(s, x, y, k = 1, a = 0, al = 1, tint = 0) { const o = reset(this.l[this.n] || (this.l[this.n] = blank(this.layer)), s); this.n++; o.x = x; o.y = y; o.k = k; o.a = a; o.al = al; o.tint = tint; return o; }
}

/** Everything that stands. An item is taken once, moved while its owner lives and given back; the list keeps its order, so sorting it is nearly free. */
export class Stand {
  constructor() { this.l = []; this.n = 0; this.pool = []; }
  take(s) { const o = reset(this.pool.pop() || blank(1), s); this.l[this.n++] = o; return o; }
  sort() {
    const L = this.l; let n = 0;
    for (let i = 0; i < this.n; i++) { const o = L[i]; if (o.gone) { this.pool.push(o); continue; } const y = o.sy; let j = n++ - 1; while (j >= 0 && L[j].sy > y) { L[j + 1] = L[j]; j--; } L[j + 1] = o; }
    this.n = L.length = n;
  }
}

/** What we remember about each thing of one of the game's lists, kept in its `vis`: a record with a standing item, made when it first appears, given back when it has gone. */
export class Records {
  constructor(C, extra, drop) { this.C = C; this.extra = extra; this.drop = drop; this.l = []; }
  of(o) { let r = o.vis; if (!r || r.owner !== this || r.gone) { r = { owner: this, it: this.C.stand.take(''), seen: 0, gone: false, ...this.extra(o) }; o.vis = r; this.l.push(r); } r.seen = this.C.frame; return r; }
  /** after the list has been gone through: whoever was not in it has left */
  sweep(left) { const L = this.l; let k = 0; for (const r of L) { if (r.seen === this.C.frame) { L[k++] = r; continue; } if (left && !this.C.fresh) left(r); if (this.drop) this.drop(r); r.gone = r.it.gone = true; } L.length = k; }
}

export class Fx {
  constructor(seed) { this.R = createChance(seed); this.parts = []; this.partN = 0; for (let i = 0; i <= MAXP; i++) this.parts.push({ s: 'drop.0', x: 0.5, y: 0.5, a: 0.5, k: 0.5, al: 0.5, tint: 0, layer: 2, vx: 0.5, vy: 0.5, av: 0.5, g: 0.5, drag: 0.5, t: 0.5, life: 0.5, k0: 0.5, k1: 0.5, al0: 0.5, floor: 0.5 }); }
  /** One particle, ground units. When the pool is full it is simply not there (the last one is a spare nobody sees). */
  part(s, x, y, vx, vy, life, k0, k1, { tint = 0, g = 0, drag = 0, al = 1, layer = 2, floor = 1e9, still = false } = {}) {
    const p = this.parts[Math.min(this.partN, MAXP)], R = this.R; if (this.partN < MAXP) this.partN++;
    p.s = s; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.a = still ? 0 : R.range(0, TAU); p.av = still ? 0 : R.range(-4, 4); p.life = life; p.t = 0; p.k0 = p.k = k0; p.k1 = k1; p.tint = tint; p.g = g; p.drag = drag; p.al = p.al0 = al; p.layer = layer; p.floor = floor; return p;
  }
  /** n bits in every direction. up: thrown upwards as well */
  burst(names, x, y, n, speed, life, k0, k1, up = 0, o = {}) {
    const R = this.R; for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = speed * R.range(0.3, 1); this.part(names[R.int(names.length)], x, y, Math.cos(a) * v, Math.sin(a) * v - up * R.range(0.5, 1), life * R.range(0.6, 1.2), k0 * R.range(0.7, 1.3), k1 * R.range(0.8, 1.2), o); }
  }
  step(h) {
    const P = this.parts;
    for (let i = 0; i < this.partN; i++) {
      const p = P[i]; p.t += h; if (p.t >= p.life) { P[i--] = P[--this.partN]; P[this.partN] = p; continue; }
      if (p.drag) { const d = 1 / (1 + p.drag * h); p.vx *= d; p.vy *= d; }
      p.vy += p.g * h; p.x += p.vx * h; p.y += p.vy * h; p.a += p.av * h; if (p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.5; p.av *= 0.4; }
      const u = p.t / p.life; p.k = p.k0 + (p.k1 - p.k0) * u; p.al = p.al0 * (u < 0.6 ? 1 : (1 - u) * 2.5);
    }
  }
}
