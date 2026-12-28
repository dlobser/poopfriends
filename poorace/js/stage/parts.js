// The draw list and everything small that flies. Reused objects throughout. (After poopuzzle/js/stage/parts.js; new here: every item and particle knows
// its floor, and a particle on a floor keeps its place on the TRACK, so dust stays where it was kicked up while the floor runs on.)
import { ANIMALS } from '../core/catalog.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rgb = (c) => ((c[0] << 16) | (c[1] << 8) | c[2]);
/** c towards white (t > 0) or black (t < 0) */
export const shade = (c, t) => { const e = t < 0 ? 0 : 255, k = Math.abs(t); return (Math.round(mix(c[0], e, k)) << 16) | (Math.round(mix(c[1], e, k)) << 8) | Math.round(mix(c[2], e, k)); };
export const pooOf = (id) => ((ANIMALS[id] || ANIMALS.cow).poo.color);

export const DROP = ['drop.0', 'drop.1'], PUFF = ['puff.0', 'puff.1', 'puff.2'], SPLAT = ['splat.0', 'splat.1', 'splat.2', 'splat.3'], SMEAR = ['smear.0', 'smear.1', 'smear.2'], SPARK = ['spark.0', 'spark.1'];
const LAYERS = 5, MAXP = 360;

/** Repeatable chance for the picture only (the rules have their own). */
export function createChance(seed) {
  let s = (seed | 0) || 1;
  const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  return { next, range: (a, b) => a + (b - a) * next(), int: (n) => Math.floor(next() * n) };
}

/** A critically damped spring, solved exactly: the same answer however the time is cut up, and no jerk when the goal changes. */
export class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }
  step(goal, w, t) { const d = this.x - goal, k = this.v + w * d, e = Math.exp(-w * t); this.x = goal + (d + k * t) * e; this.v = (this.v - w * k * t) * e; return this.x; }
  set(x) { this.x = x; this.v = 0; }
}

export class DrawList {
  constructor() { this.b = []; for (let i = 0; i < LAYERS; i++) this.b.push({ n: 0, l: [] }); this.items = []; this.n = 0; }
  start() { for (const b of this.b) b.n = 0; }
  add(s, x, y, strip, layer = 1, k = 1, a = 0) {
    const b = this.b[layer], i = b.n++, o = b.l[i] || (b.l[i] = { s: '', x: 0, y: 0, a: 0, k: 1, kx: 1, ky: 1, fx: 1, al: 1, tint: 0, glow: 0, layer, strip: 0 });
    o.s = s; o.x = x; o.y = y; o.a = a; o.k = k; o.kx = 1; o.ky = 1; o.fx = 1; o.al = 1; o.tint = 0; o.glow = 0; o.strip = strip; return o;
  }
  end() { let n = 0; const out = this.items; for (const b of this.b) for (let i = 0; i < b.n; i++) out[n++] = b.l[i]; this.n = n; }
}

export class Fx {
  constructor(seed) {
    this.R = createChance(seed ^ 0x51f15e); this.out = { bands: [], dots: { n: 0, xy: new Float32Array(2) }, parts: [], partN: 0, texts: [] }; this.pool = [];
    for (let i = 0; i < MAXP; i++) this.out.parts.push({ s: '', x: 0, y: 0, wx: 0, a: 0, k: 1, al: 1, tint: 0, layer: 4, strip: -1, vx: 0, vy: 0, av: 0, g: 0, drag: 0, t: 0, life: 1, k0: 1, k1: 1, al0: 1, floor: 1e9 });
  }
  /** x: sheet units if strip is -1, else units along the track of that floor (beat * beatPx + the lane's own shift) */
  part(strip, s, x, y, vx, vy, life, k0, k1, tint = 0, g = 0, drag = 0, al = 1, layer = 4) {
    const o = this.out, i = o.partN < MAXP ? o.partN++ : this.R.int(MAXP), p = o.parts[i];
    p.strip = strip; p.s = s; p.wx = x; p.y = y; p.vx = vx; p.vy = vy; p.a = this.R.range(0, TAU); p.av = this.R.range(-5, 5); p.life = life; p.t = 0; p.k0 = p.k = k0; p.k1 = k1; p.tint = tint; p.g = g; p.drag = drag; p.al = p.al0 = al; p.layer = layer; p.floor = 1e9; return p;
  }
  /** n bits in every direction. u: how big the place is */
  burst(strip, names, x, y, n, sp, life, k0, k1, tint, g, drag, al = 1, up = 0, u = 1, layer = 4, floor = 1e9) {
    const R = this.R; for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = sp * u * R.range(0.3, 1); this.part(strip, names[R.int(names.length)], x, y, Math.cos(a) * v, Math.sin(a) * v - up * u, life * R.range(0.6, 1.2), k0 * u * R.range(0.7, 1.3), k1 * u * R.range(0.8, 1.2), tint, g * u, drag, al, layer).floor = floor; }
  }
  /** One of a kind for each player at a time: a new "clean!" takes the place of the last one. size: a wish, in sheet units. */
  text(x, y, text, kind, player, size, life, strip) {
    const T = this.out.texts; let o = null; for (const t of T) if (t.kind === kind && t.player === player) o = t;
    if (!o) { o = this.pool.pop() || {}; T.push(o); } o.x = x; o.y = y; o.text = text; o.kind = kind; o.player = player; o.size = size; o.t = 0; o.life = life; o.strip = strip; return o;
  }
  clear() { this.out.partN = 0; const T = this.out.texts; while (T.length) this.pool.push(T.pop()); }
  step(h) {
    const o = this.out, P = o.parts;
    for (let i = 0; i < o.partN; i++) {
      const p = P[i]; p.t += h; if (p.t >= p.life) { const l = P[--o.partN]; P[o.partN] = p; P[i] = l; i--; continue; }
      const d = Math.exp(-p.drag * h); p.vx *= d; p.vy = p.vy * d + p.g * h; p.wx += p.vx * h; p.y += p.vy * h; p.a += p.av * h; if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.4; p.vx *= 0.6; p.av *= 0.5; }
      const u = p.t / p.life; p.k = p.k0 + (p.k1 - p.k0) * u; p.al = p.al0 * (u < 0.5 ? 1 : (1 - u) * 2);
    }
    const T = o.texts; let k = 0; for (let i = 0; i < T.length; i++) { const t = T[i]; t.t += h / t.life; if (t.t < 1) T[k++] = t; else this.pool.push(t); } T.length = k;
  }
  /** After the cameras have moved: where everything on a floor is on the sheet. */
  place(strips) { const o = this.out; for (let i = 0; i < o.partN; i++) { const p = o.parts[i], S = strips[p.strip]; p.x = S ? S.x + p.wx - S.scroll : p.wx; } }
}
