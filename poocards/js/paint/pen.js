// From lines and shapes to bits of poo. A recipe (autos.js) draws with a pen; the pen writes down steps, and play() gives them to
// Poopainter's renderer: at once (paint.auto) or a few at a time (paint mode, where you watch it being done).
//   bake   a run of packed particles, in the order they come out      set   the paint has had time to set: what follows lies ON it
//   smear  a finger dragged along a line
import { PSTRIDE, P, MAT, FX } from './engine/core/consts.js';
import { MATERIALS } from './engine/core/catalog.js';
import { createRng } from './engine/core/rng.js';
import { cornColor, pickColor } from './engine/tools/color.js';

export { MAT, FX };
const TAU = Math.PI * 2;
export const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = parseInt(m ? m[1] : '683E22', 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const mixc = (a, b, t) => a.map((v, i) => Math.sqrt(v * v * (1 - t) + b[i] * b[i] * t));
export const light = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
export const curve = (f, n = 60) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
export const wave = (seed) => { const r = createRng(seed), a = [r.range(0, TAU), r.range(0, TAU), r.range(0, TAU)]; return (t) => (Math.sin(t * TAU + a[0]) + Math.sin(t * TAU * 2.3 + a[1]) * 0.6 + Math.sin(t * TAU * 4.7 + a[2]) * 0.35) / 1.95; };

/** a line as evenly spaced points: [x, y, tx, ty, along] */
function even(pts, step) {
  let L = 0; const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const n = Math.max(1, Math.round(L / step)), out = []; let j = 0;
  for (let i = 0; i <= n; i++) {
    const d = (i / n) * L; while (j < pts.length - 2 && cum[j + 1] < d) j++;
    const s = Math.max(1e-6, cum[j + 1] - cum[j]), f = Math.min(1, (d - cum[j]) / s), a = pts[j], b = pts[j + 1] || a;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 0, 0, d]);
  }
  for (let i = 0; i < out.length; i++) { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; out[i][2] = (b[0] - a[0]) / l; out[i][3] = (b[1] - a[1]) / l; }
  out.length_ = L; return out;
}

export function createPen(w, h, seed, color) {
  const rng = createRng((Math.imul((seed | 0) + 11, 0x9E3779B1) ^ 0x5bd1e995) >>> 0), steps = [], c0 = hex(color), tint = [0, 0, 0];
  let buf = new Float32Array(PSTRIDE * 1024), n = 0, along = rng.range(0, 500);
  const flush = () => { if (n) { steps.push({ t: 'bake', a: buf.slice(0, n * PSTRIDE), n }); n = 0; } };
  const pen = {
    w, h, rng, steps, c: c0, S: Math.min(w, h), cx: w / 2, cy: h / 2,
    /** one bit of poo of radius r */
    bit(x, y, r, o = {}, lane = 0, shade = 0) {
      if ((n + 1) * PSTRIDE > buf.length) { const b = new Float32Array(buf.length * 2); b.set(buf); buf = b; }
      const i = n++ * PSTRIDE, mat = o.mat ?? MAT.B4;
      if (o.raw) { tint[0] = o.raw[0]; tint[1] = o.raw[1]; tint[2] = o.raw[2]; } else pickColor({ color: o.c || c0, colorMode: 'solid' }, tint, along, lane, rng.signed(), o.even ?? 1, shade);
      buf[i] = x; buf[i + 1] = y; buf[i + P.Z] = 0; buf[i + P.R] = r;
      buf[i + P.CR] = tint[0]; buf[i + P.CG] = tint[1]; buf[i + P.CB] = tint[2];
      buf[i + P.MAT] = mat; buf[i + P.FX] = o.fx || 0; buf[i + P.SEED] = rng.next(); buf[i + P.VX] = 0; buf[i + P.VY] = 0;
      buf[i + P.A] = o.a ?? 1; buf[i + P.AGE] = 0; buf[i + P.VZ] = 0; buf[i + P.SPARE] = 0;
    },
    /** squeeze a tube of half width hw along pts.
     *  nose / tail: how much is left of it at each end (1 blunt, 0.2 a point), over how long (nl / tl, in half widths)
     *  swell(t): its width along the way. corn: kernels per 100 units. lump: how uneven. */
    tube(pts, hw, o = {}) {
      const lumpy = MATERIALS[o.mat ?? MAT.B4].lumpy, wide = Math.max(2.2, hw - 3.2), r = Math.min(o.r || Math.max(2.4, Math.min(10, wide / 2.6)), wide), line = even(pts, r * 0.72), L = line.length_, w2 = wave(rng.int(1, 1e6));
      const nose = o.nose ?? 0.55, tail = o.tail ?? 0.5, nl = (o.nl ?? 1) * hw, tl = (o.tl ?? 1.4) * hw, bumps = o.lump ?? 0.04 + lumpy * 0.16, every = o.corn ? 100 / o.corn : 0; let next = every * rng.range(0.2, 0.9);
      for (const [x, y, tx, ty, d] of line) {
        const e1 = Math.min(1, d / nl), e2 = Math.min(1, (L - d) / tl), round = (k, e) => k + (1 - k) * Math.sqrt(1 - (1 - e) * (1 - e));
        const env = (o.shut ? 1 : round(nose, e1) * round(tail, e2)) * (o.swell ? o.swell(d / L) : 1) * (1 + bumps * w2(d / (hw * 9)));
        const half = Math.max(0, wide * env - r * 0.75), lanes = Math.max(1, Math.round((half * 2) / (r * 1.12)) + 1), rr = r * Math.min(1, 0.45 + 0.55 * env);
        for (let k = 0; k < lanes; k++) {
          const u = lanes > 1 ? (k / (lanes - 1)) * 2 - 1 : 0, off = u * half;
          pen.bit(x - ty * off + rng.signed() * r * 0.16, y + tx * off + rng.signed() * r * 0.16, rr * (1.06 - 0.16 * u * u) * rng.range(0.96, 1.04), o, u * 1.6, (o.shade || 0) - 0.13 * u * u);
        }
        along += r * 0.72;
        if (every && d > next && (next += every * rng.range(0.45, 1.6))) pen.kernels.push([x - ty * half * rng.signed() * 0.7, y + tx * half * rng.signed() * 0.7]);
      }
      if (pen.kernels.length) { for (const [x, y] of pen.kernels) pen.corn(x, y, o.cornR); pen.kernels.length = 0; }
      return pen;
    },
    kernels: [],
    corn(x, y, r = 6) { cornColor(tint, rng.signed()); pen.bit(x, y, r * rng.range(0.9, 1.15), { mat: MAT.CORN, raw: [...tint] }); return pen; },
    /** a filled lump, wobbly at the rim. ry: its other half size, rot: turned (radians) */
    blob(x, y, R, o = {}) {
      const ry = o.ry || R, small = Math.min(R, ry), edge = Math.max(0.5, small - 3), r = Math.min(o.r || Math.max(2.4, Math.min(10, small / 3.2)), edge), sp = r * 0.95, w2 = wave(rng.int(1, 1e6)), wob = o.wob ?? 0.06, c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
      const kx = (R - 3 - r * 0.7) / (small - 3), ky = (ry - 3 - r * 0.7) / (small - 3), A = Math.max(0.1, (small - 3) * Math.max(kx, 0.2)), B = Math.max(0.1, (small - 3) * Math.max(ky, 0.2));
      for (let j = -B; j <= B + 0.01; j += sp * 0.87) for (let i = -A - (Math.round(j / sp / 0.87) & 1) * sp * 0.5; i <= A + 0.01; i += sp) {
        const d = Math.hypot(i / A, j / B), k = 1 + wob * w2(Math.atan2(j, i) / TAU); if (d > k) continue;
        const px = i + rng.signed() * r * 0.2, py = j + rng.signed() * r * 0.2; pen.bit(x + px * c - py * s, y + px * s + py * c, r * rng.range(0.95, 1.06), o, d * 2, (o.shade || 0) - 0.1 * d * d);
      }
      along += R; return pen;
    },
    /** loose drops: n of them inside R, small ones further out */
    drops(x, y, R, count, r, o = {}) { for (let i = 0; i < count; i++) { const a = rng.range(0, TAU), k = Math.pow(rng.next(), o.pow || 0.6), q = r * rng.range(0.35, 1.25) * (1.15 - 0.6 * k); pen.dot(x + Math.cos(a) * R * k * (o.sx || 1), y + Math.sin(a) * R * k * (o.sy || 1), q, o); } return pen; },
    /** one drop of real radius R, however small */
    dot(x, y, R, o = {}) { if (R > 11) return pen.blob(x, y, R, { wob: 0.1, ...o }); const r = Math.max(1.6, R * 0.52), m = R < 5 ? 2 : 4; for (let i = 0; i < m; i++) { const a = (i / m) * TAU + rng.next(); pen.bit(x + Math.cos(a) * R * 0.26, y + Math.sin(a) * R * 0.26, r, o); } return pen; },
    pellet(x, y, r, o = {}) { pen.bit(x, y, r, { mat: MAT.B1, ...o }); return pen; },
    /** what was laid has set: the next bit lies on top of it with an edge of its own */
    set() { flush(); if (steps.length && steps[steps.length - 1].t !== 'set') steps.push({ t: 'set' }); return pen; },
    smear(pts, r, s = 1) { flush(); steps.push({ t: 'smear', pts, r, s }); return pen; },
    /** a pile seen from the side, H tall, standing at (x, y): the middle of its foot */
    pile(x, y, H, o = {}) {
      const T = [[0.5, -0.145, 0.15, 0.05], [0.375, -0.385, 0.125, 0.045], [0.245, -0.59, 0.1, 0.035]], lean = o.lean ?? rng.range(-0.05, 0.05), f = o.flip ? -1 : 1, at = (a, b) => [x + (a * f + -b * lean) * H, y + b * H];
      T.forEach(([half, cy, hw, bow], i) => {
        const l = half - hw * 0.55, tilt = (i & 1 ? -1 : 1) * 0.02; let p = curve((t) => { const u = t * 2 - 1; return at(u * l, cy + bow * (1 - u * u) + tilt * u); }, 24); if (i & 1) p = p.reverse();
        pen.tube(p, hw * H, { nl: 1.1, tl: 1.1, nose: 0.4, tail: 0.4, ...o, corn: (o.corn || 0) }); pen.set();
      });
      const B = [[0, -0.635], [-0.15, -0.76], [-0.05, -0.97], [0.1, -0.93]];
      pen.tube(curve((t) => { const u = 1 - t, q = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return at(q.reduce((s, v, i) => s + v * B[i][0], 0), q.reduce((s, v, i) => s + v * B[i][1], 0)); }, 30), 0.1 * H, { ...o, corn: 0, nose: 1, tail: 0.3, tl: 1, swell: (t) => 1.12 - 0.9 * Math.pow(t, 0.8) });
      return pen.set();
    },
    /** a little rosette seen from above: a coil that tightens to a point */
    rosette(x, y, R, o = {}) { const a0 = rng.range(0, TAU), hw = R * 0.3; pen.tube(curve((t) => { const a = a0 + t * TAU * 2.1, q = (R - hw) * (1 - t * 0.94); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }, 50), hw, { tail: 0.6, ...o }); return pen; },
    done() { flush(); return steps; },
  };
  return pen;
}

const AGE = 3.6; // seconds for paint to set (settled() in the engine's glsl.js is done at 3.2)
/** Hand steps to the renderer. Answers a function: call it with how many bits may come out; it says whether there is more. */
export function player(R, steps) {
  let i = 0, at = 0;
  return (most = Infinity) => {
    while (i < steps.length && most > 0) {
      const s = steps[i];
      if (s.t === 'set') { R.age(AGE); i++; } else if (s.t === 'smear') {
        const p = s.pts, end = Math.min(p.length, at + Math.max(1, Math.ceil(most / 60))); if (!at) at = 1;
        for (; at < end; at++) R.brush('smudge', p[at][0], p[at][1], s.r, s.s, p[at][0] - p[at - 1][0], p[at][1] - p[at - 1][1]);
        most -= 60 * end; if (at >= p.length) { i++; at = 0; }
      } else {
        const m = Math.min(most, s.n - at); R.bake(s.a.subarray(at * PSTRIDE, (at + m) * PSTRIDE), m); most -= m; at += m; if (at >= s.n) { i++; at = 0; }
      }
    }
    return i < steps.length;
  };
}
