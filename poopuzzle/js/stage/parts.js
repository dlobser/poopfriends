// The draw list and everything small that flies. Reused objects throughout. (After poogolf/js/game/draw.js and fx.js.)
import { FOOD, FOOD_IDS, ANIMALS } from '../core/catalog.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rgb = (c) => ((c[0] << 16) | (c[1] << 8) | c[2]);
/** c towards white (t > 0) or black (t < 0) */
export const shade = (c, t) => { const e = t < 0 ? 0 : 255, k = Math.abs(t); return (Math.round(mix(c[0], e, k)) << 16) | (Math.round(mix(c[1], e, k)) << 8) | Math.round(mix(c[2], e, k)); };
export const pooOf = (id) => ((ANIMALS[id] || ANIMALS.cow).poo.color);
export const FOODC = [0, ...FOOD_IDS.map((f) => rgb(FOOD[f].color))];

export const DROP = ['drop.0', 'drop.1'], PUFF = ['puff.0', 'puff.1', 'puff.2'], SPLAT = ['splat.0', 'splat.1', 'splat.2', 'splat.3'];
const LAYERS = 5, MAXP = 500;

/** Repeatable chance for the picture only (the rules have their own). */
export function createChance(seed) {
  let s = (seed | 0) || 1;
  const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  return { next, range: (a, b) => a + (b - a) * next(), int: (n) => Math.floor(next() * n) };
}

export class DrawList {
  constructor() { this.b = []; for (let i = 0; i < LAYERS; i++) this.b.push({ n: 0, l: [] }); this.items = []; this.n = 0; }
  start() { for (const b of this.b) b.n = 0; }
  /** kx, ky: stretch along the sprite's own axes, on top of k (squash). A renderer that does not know them draws the thing unsquashed. */
  add(s, x, y, a = 0, layer = 1, k = 1, fx = 1) {
    const b = this.b[layer], i = b.n++, o = b.l[i] || (b.l[i] = { s: '', x: 0, y: 0, a: 0, k: 1, kx: 1, ky: 1, fx: 1, al: 1, tint: 0, dmg: 0, glow: 0, layer });
    o.s = s; o.x = x; o.y = y; o.a = a; o.k = k; o.kx = 1; o.ky = 1; o.fx = fx; o.al = 1; o.tint = 0; o.dmg = 0; o.glow = 0; return o;
  }
  end() { let n = 0; const out = this.items; for (const b of this.b) for (let i = 0; i < b.n; i++) out[n++] = b.l[i]; this.n = n; }
}

export class Fx {
  constructor(seed) {
    this.R = createChance(seed ^ 0x51f15e); this.out = { bands: [], dots: { n: 0, xy: new Float32Array(2) }, parts: [], partN: 0, texts: [] };
    for (let i = 0; i < MAXP; i++) this.out.parts.push({ s: '', x: 0, y: 0, a: 0, k: 1, al: 1, tint: 0, layer: 4, vx: 0, vy: 0, av: 0, g: 0, drag: 0, t: 0, life: 1, k0: 1, k1: 1, al0: 1, floor: 1e9 });
    this.pool = []; this.bandPool = []; this.bandN = 0;
  }
  part(s, x, y, vx, vy, life, k0, k1, tint, g = 0, drag = 0, al = 1, layer = 4) {
    const o = this.out, i = o.partN < MAXP ? o.partN++ : this.R.int(MAXP), p = o.parts[i];
    p.s = s; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.a = this.R.range(0, TAU); p.av = this.R.range(-5, 5); p.life = life; p.t = 0; p.k0 = p.k = k0; p.k1 = k1; p.tint = tint; p.g = g; p.drag = drag; p.al = p.al0 = al; p.layer = layer; p.floor = 1e9; return p;
  }
  /** n bits in every direction. u: how big the place is (1 = a 64-unit cell). */
  burst(names, x, y, n, sp, life, k0, k1, tint, g, drag, al = 1, up = 0, u = 1, layer = 4) {
    const R = this.R; for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = sp * u * R.range(0.3, 1); this.part(names[R.int(names.length)], x, y, Math.cos(a) * v, Math.sin(a) * v - up * u, life * R.range(0.6, 1.2), k0 * u * R.range(0.7, 1.3), k1 * u * R.range(0.8, 1.2), tint, g * u, drag, al, layer); }
  }
  /** size: a wish, in sheet units; the UI may have its own idea */
  text(x, y, text, kind, player, size = 60, life = 1) {
    const l = this.out.texts, o = this.pool.pop() || {}; o.x = x; o.y = y; o.text = text; o.kind = kind; o.player = player; o.size = size; o.t = 0; o.life = life; l.push(o); if (l.length > 24) this.pool.push(l.shift()); return o;
  }
  band(x0, y0, x1, y1, w, color, layer, al = 1) {
    const l = this.out.bands, i = this.bandN++, b = this.bandPool[i] || (this.bandPool[i] = {}); b.x0 = x0; b.y0 = y0; b.x1 = x1; b.y1 = y1; b.w = w; b.color = color; b.layer = layer; b.al = al; b.under = false; l[i] = b; return b;
  }
  clear() { this.out.partN = 0; const T = this.out.texts; while (T.length) this.pool.push(T.pop()); }
  start() { this.bandN = 0; } end() { this.out.bands.length = this.bandN; }
  step(h) {
    const o = this.out, P = o.parts;
    for (let i = 0; i < o.partN; i++) {
      const p = P[i]; p.t += h; if (p.t >= p.life) { const l = P[--o.partN]; P[o.partN] = p; P[i] = l; i--; continue; }
      const d = 1 - Math.min(1, p.drag * h); p.vx *= d; p.vy = p.vy * d + p.g * h; p.x += p.vx * h; p.y += p.vy * h; p.a += p.av * h; if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; }
      const u = p.t / p.life; p.k = p.k0 + (p.k1 - p.k0) * u; p.al = p.al0 * (u < 0.55 ? 1 : (1 - u) / 0.45);
    }
    const T = o.texts; let k = 0; for (let i = 0; i < T.length; i++) { const t = T[i]; t.t += h / t.life; if (t.t < 1) T[k++] = t; else this.pool.push(t); } T.length = k;
  }
}

/** A round lump into a density grid: visible out to about r (grid cells), soft beyond. */
export function lump(data, cols, rows, x, y, r, sy = 1) {
  const R = r * 1.85, Ry = R * sy, x0 = Math.max(0, Math.ceil(x - R - 0.5)), x1 = Math.min(cols - 1, Math.floor(x + R - 0.5)), y0 = Math.max(0, Math.ceil(y - Ry - 0.5)), y1 = Math.min(rows - 1, Math.floor(y + Ry - 0.5)), ix = 1 / (R * R), iy = 1 / (Ry * Ry);
  for (let j = y0; j <= y1; j++) { const dy = j + 0.5 - y, e = 1 - dy * dy * iy; for (let i = x0, o = j * cols + x0; i <= x1; i++, o++) { const dx = i + 0.5 - x, q = e - dx * dx * ix; if (q > 0) { const v = data[o] + 256 * q * q; data[o] = v > 255 ? 255 : v; } } }
}
