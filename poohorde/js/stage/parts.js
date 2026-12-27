// Everything small, and the lists the renderer reads. Reused objects throughout: nothing is made once the pools are warm.
// (createChance, Spring and the particle's life are after poorace/js/stage/parts.js; new here: Stand, a list that stays sorted by y from step to step.)
import { SPRITES } from '../core/catalog.js';

export const TAU = Math.PI * 2, MAXP = 600, MAXT = 40;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rgb = (c) => ((c[0] << 16) | (c[1] << 8) | c[2]);
const KNOWN = new Set(SPRITES);
export const known = (s) => KNOWN.has(s);
/** a fixed number 0..1 for a thing, from its uid */
export const hash = (n) => { const v = Math.sin((n | 0) * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
export const DROP = ['drop.0', 'drop.1'], PUFF = ['puff.0', 'puff.1', 'puff.2'], SPLAT = ['splat.0', 'splat.1', 'splat.2', 'splat.3'], SPARK = ['spark.0', 'spark.1'], BUBBLE = ['bubble.0', 'bubble.1'], STAR = ['star'];

/** Repeatable chance for the picture only (the rules have their own). */
export function createChance(seed) {
  let s = (seed | 0) || 1;
  const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  return { next, range: (a, b) => a + (b - a) * next(), int: (n) => Math.floor(next() * n), pick: (l) => l[Math.floor(next() * l.length)] };
}

/** A critically damped spring, solved exactly: the same answer however the time is cut up. */
export class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }
  step(goal, w, t) { const d = this.x - goal, k = this.v + w * d, e = Math.exp(-w * t); this.x = goal + (d + k * t) * e; this.v = (this.v - w * k * t) * e; return this.x; }
  set(x) { this.x = x; this.v = 0; }
}

// sy: where it stands (what the standing layer is sorted by; y may be lifted off it). on: in the picture this step. uid, seen: whose it is and when it was last there.
// (fractions to start with, so that the engine keeps plain doubles in the object and moving a thing makes no garbage)
const blank = (layer) => ({ s: '', x: 0.5, y: 0.5, a: 0.5, k: 0.5, kx: 0.5, ky: 0.5, fx: 1, al: 0.5, tint: 0, glow: 0.5, layer, fig: -1, sy: 0.5, on: true, gone: false, uid: -1, seen: 0, t: 0.5, h: 0.5, wide: 0.5 });
const reset = (o, s) => { o.s = s; o.x = o.y = o.a = 0; o.k = o.kx = o.ky = o.fx = o.al = 1; o.tint = o.glow = 0; o.fig = -1; o.sy = 0; o.on = true; o.gone = false; o.uid = -1; o.seen = 0; o.t = 0; return o; };

/** A layer built afresh every step. */
export class Layer {
  constructor(layer) { this.layer = layer; this.l = []; this.n = 0; }
  /** the next one, for the caller to fill in: x, y, k, a, al, kx, ky are whatever they were */
  next(s) { const o = this.l[this.n] || (this.l[this.n] = blank(this.layer)); this.n++; o.s = s; o.fx = 1; o.tint = 0; o.glow = 0; return o; }
  add(s, x, y, k = 1, a = 0, al = 1, tint = 0) { const o = this.next(s); o.x = x; o.y = y; o.k = k; o.a = a; o.al = al; o.tint = tint; o.kx = 1; o.ky = 1; return o; }
}

/** Everything that stands. An item is taken once, moved while its owner lives and given back; the list keeps its order from step to step, so sorting it is nearly free. */
export class Stand {
  constructor() { this.l = []; this.n = 0; this.pool = []; }
  take(s) { const o = reset(this.pool.pop() || blank(1), s); this.l[this.n++] = o; return o; }
  give(o) { o.gone = true; }
  sort() {
    const L = this.l; let n = 0;
    for (let i = 0; i < this.n; i++) { const o = L[i]; if (o.gone) { this.pool.push(o); continue; } const y = o.sy; let j = n++ - 1; while (j >= 0 && L[j].sy > y) { L[j + 1] = L[j]; j--; } L[j + 1] = o; }
    this.n = n;
  }
}

export class Fx {
  constructor(seed) {
    this.R = createChance(seed ^ 0x51f15e); this.parts = []; this.partN = 0; this.q = 1;
    for (let i = 0; i < MAXP; i++) this.parts.push({ s: 'drop.0', x: 0.5, y: 0.5, a: 0.5, k: 0.5, al: 0.5, tint: 0, layer: 2, vx: 0.5, vy: 0.5, av: 0.5, g: 0.5, drag: 0.5, t: 0.5, life: 0.5, k0: 0.5, k1: 0.5, al0: 0.5, floor: 0.5 });
  }
  /** One particle, floor units. When the pool is full it is simply not there: what is already flying is never cut off. */
  part(s, x, y, vx, vy, life, k0, k1, tint = 0, g = 0, drag = 0, al = 1, layer = 2) {
    if (this.partN >= MAXP) return this.spare || (this.spare = { ...this.parts[0] });
    const p = this.parts[this.partN++], R = this.R;
    p.s = s; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.a = R.range(0, TAU); p.av = R.range(-4, 4); p.life = life; p.t = 0; p.k0 = p.k = k0; p.k1 = k1; p.tint = tint; p.g = g; p.drag = drag; p.al = p.al0 = al; p.layer = layer; p.floor = 1e9; return p;
  }
  /** n bits in every direction, fewer in a crowd. up: thrown upwards as well; floor: where they come down */
  burst(names, x, y, n, sp, life, k0, k1, tint = 0, g = 0, drag = 0, al = 1, up = 0, layer = 2, floor = 1e9) {
    const R = this.R; n *= this.q; n = Math.floor(n) + (R.next() < n % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = sp * R.range(0.3, 1); this.part(names[R.int(names.length)], x, y, Math.cos(a) * v, Math.sin(a) * v - up * R.range(0.5, 1), life * R.range(0.6, 1.2), k0 * R.range(0.7, 1.3), k1 * R.range(0.8, 1.2), tint, g, drag, al, layer).floor = floor; }
  }
  step(h) {
    const P = this.parts;
    for (let i = 0; i < this.partN; i++) {
      const p = P[i]; p.t += h; if (p.t >= p.life) { const l = P[--this.partN]; P[this.partN] = p; P[i] = l; i--; continue; }
      if (p.drag) { const d = 1 / (1 + p.drag * h); p.vx *= d; p.vy *= d; }
      p.vy += p.g * h; p.x += p.vx * h; p.y += p.vy * h; p.a += p.av * h; if (p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.5; p.av *= 0.4; }
      const u = p.t / p.life; p.k = p.k0 + (p.k1 - p.k0) * u; p.al = p.al0 * (u < 0.6 ? 1 : (1 - u) * 2.5);
    }
  }
}
