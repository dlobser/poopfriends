// Small sums and the things that are drawn: the item list (reused objects, sorted so the renderer can go straight through it) and the particles.
// Springs, chance and pools after poorace/js/stage/parts.js; here everything lives in WORLD units.
import { ANIMALS, PLAYER_COLORS } from '../core/catalog.js';

export const TAU = Math.PI * 2, HALF = Math.PI / 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const short = (a) => a - TAU * Math.round(a / TAU);      // the same angle, the short way round
export const rgb = (c) => (c[0] << 16) | (c[1] << 8) | c[2];
export const shade = (c, t) => { const e = t < 0 ? 0 : 255, k = Math.abs(t); return (Math.round(mix(c[0], e, k)) << 16) | (Math.round(mix(c[1], e, k)) << 8) | Math.round(mix(c[2], e, k)); };
export const pooOf = (id) => (ANIMALS[id] || ANIMALS.rabbit).poo.color;
export const playerTint = (p) => rgb(PLAYER_COLORS[p] || PLAYER_COLORS[0]);
export const DROP = ['drop.0', 'drop.1'], BUB = ['bub.0', 'bub.1'], PUFF = ['puff.0', 'puff.1'], SPLAT = ['splat.0', 'splat.1', 'splat.2', 'splat.3'], SKID = ['skid.0', 'skid.1'];
export const MAX_PARTS = 500;

/** Repeatable chance, for the picture only. */
export function createChance(seed) {
  let s = (seed | 0) || 1;
  const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  return { next, range: (a, b) => a + (b - a) * next(), int: (n) => Math.floor(next() * n) };
}

/** A critically damped spring, solved exactly: the same however the time is cut up, and no jerk when its goal changes. */
export class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }
  step(goal, w, t) { const d = this.x - goal, k = this.v + w * d, e = Math.exp(-w * t); this.x = goal + (d + k * t) * e; this.v = (this.v - w * k * t) * e; return this.x; }
  set(x) { this.x = x; this.v = 0; }
}

/** The things in the world this step. items[0 .. n) come out sorted: everything under the bridges by layer, then everything over them by layer. */
export class DrawList {
  constructor() { this.b = []; for (let i = 0; i < 8; i++) this.b.push({ n: 0, l: [] }); this.items = []; this.n = 0; }
  start() { for (let i = 0; i < 8; i++) this.b[i].n = 0; }
  add(s, x, y, a, k, layer, over, view = -1) {
    const b = this.b[(over ? 4 : 0) + layer], i = b.n++, o = b.l[i] || (b.l[i] = { s: '', x: 0, y: 0, a: 0, k: 1, kx: 1, ky: 1, al: 1, tint: 0, glow: 0, layer, over: !!over, view: -1 });
    o.s = s; o.x = x; o.y = y; o.a = a; o.k = k; o.kx = 1; o.ky = 1; o.al = 1; o.tint = 0; o.glow = 0; o.view = view; return o;
  }
  end() { let n = 0; const out = this.items; for (let q = 0; q < 8; q++) { const b = this.b[q]; for (let i = 0; i < b.n; i++) out[n++] = b.l[i]; } this.n = n; }
}

/** Everything small that does not last: 500 at the very most, and a full pool simply drops the new one. */
export class Fx {
  constructor(seed) {
    this.R = createChance(seed ^ 0x51f15e); this.parts = []; this.n = 0;
    for (let i = 0; i < MAX_PARTS; i++) this.parts.push({ s: 'bub.0', x: 0, y: 0, a: 0, k: 1, kx: 1, ky: 1, al: 1, tint: 0, glow: 0, layer: 3, over: false, view: -1, vx: 0, vy: 0, av: 0, drag: 0, t: 0, life: 1, k0: 1, k1: 1, al0: 1 });
  }
  part(s, x, y, vx, vy, life, k0, k1, al, tint, layer, over) {
    const p = this.parts[this.n < MAX_PARTS ? this.n++ : MAX_PARTS - 1];
    p.s = s; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.a = 0; p.av = 0; p.t = 0; p.life = life; p.k = p.k0 = k0; p.k1 = k1; p.kx = p.ky = 1; p.al = p.al0 = al; p.tint = tint; p.glow = 0; p.layer = layer; p.over = !!over; p.view = -1; p.drag = 0; return p;
  }
  burst(names, x, y, n, speed, life, k0, k1, al, tint, layer, over, drag = 3) {
    const R = this.R;
    for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = speed * R.range(0.25, 1), p = this.part(names[R.int(names.length)], x, y, Math.cos(a) * v, Math.sin(a) * v, life * R.range(0.6, 1.2), k0 * R.range(0.7, 1.3), k1, al, tint, layer, over); p.drag = drag; p.a = a; p.av = R.range(-4, 4); }
  }
  clear() { this.n = 0; }
  step(h) {
    const P = this.parts;
    for (let i = 0; i < this.n; i++) {
      const p = P[i]; p.t += h;
      if (p.t >= p.life) { const l = P[--this.n]; P[this.n] = p; P[i] = l; i--; continue; }
      if (p.drag) { const d = Math.exp(-p.drag * h); p.vx *= d; p.vy *= d; }
      p.x += p.vx * h; p.y += p.vy * h; p.a += p.av * h;
      const u = p.t / p.life; p.k = p.k0 + (p.k1 - p.k0) * u; p.al = p.al0 * (u < 0.4 ? 1 : (1 - u) / 0.6);
    }
  }
}
