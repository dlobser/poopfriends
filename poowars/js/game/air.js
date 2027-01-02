// The wind, to be seen at a glance: what drifts through the air of a place, and what hangs from the line strung across it. All of it goes by the real wind
// (sim.wind), eased over a third of a second: still air hangs and sinks straight down, a gale streams past flat. It is drawn in layer 0, behind the
// ground, the blocks and the players, so it hides nothing, and none of it is anything to aim at (no flies, no bubbles: those are targets here).
// It lives in the world, not on the screen: the camera moves past it. No rng of the match is used, no physics: a picture and nothing else.
import { VIEW, WARS } from '../core/catalog.js';
import { clamp } from './rules.js';

const P = 1500, Q = 1050, BLOW = 640;             // the drifting things repeat every P x Q units; how fast the strongest wind carries one, units a second
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const TAU = Math.PI * 2, rgb = (...c) => c.map(([r, g, b]) => (r << 16) | (g << 8) | b);

/* bits: { s: sprite, n: how many to a P x Q patch, k: size, tint, fall: units a second in still air (- rises), drag: how well the wind carries it, spin, al }
   hung: what is on the line; gust: the colour of the streaks in a strong wind; pole, line: their colours */
const white = [0xffffff];
const KIT = {
  bathroom: { bits: [{ s: 'air.paper', n: 15, k: 1, tint: white, fall: 34, drag: 1, spin: 1 }, { s: 'air.feather', n: 5, k: 0.9, tint: white, fall: 22, drag: 0.9, spin: 0.5 }], hung: 'paper', gust: 0xffffff, pole: 0xe8dcc4, line: 0xb9a27c },
  kitchen: { bits: [{ s: 'puff.1', n: 9, k: 0.9, tint: white, fall: -46, drag: 0.85, spin: 0.3, al: 0.5 }, { s: 'air.petal', n: 12, k: 0.8, tint: rgb([255, 246, 220], [150, 190, 90], [236, 92, 70]), fall: 40, drag: 1, spin: 1.2 }], hung: 'towel', gust: 0xffffff, pole: 0xb06f3c, line: 0x7a4b2a },
  garden: { bits: [{ s: 'air.leaf', n: 20, k: 1, tint: rgb([126, 178, 70], [222, 158, 52], [206, 92, 48], [156, 196, 84]), fall: 42, drag: 1, spin: 1.3 }], hung: 'washing', gust: 0xffffff, pole: 0xb06f3c, line: 0xf4ecd8 },
  sewer: { bits: [{ s: 'puff.0', n: 10, k: 1.1, tint: rgb([150, 226, 150], [120, 210, 190]), fall: -26, drag: 0.8, spin: 0.2, al: 0.42 }, { s: 'air.paper', n: 9, k: 0.85, tint: rgb([214, 232, 190], [236, 240, 214]), fall: 30, drag: 1, spin: 1 }], hung: 'rag', gust: 0xc8ffe6, pole: 0x6f8f9a, line: 0x8fb7a8 },
  depot: { bits: [{ s: 'air.peanut', n: 15, k: 1, tint: rgb([255, 252, 240], [255, 232, 170], [214, 240, 226]), fall: 48, drag: 1, spin: 1.4 }, { s: 'air.paper', n: 6, k: 0.9, tint: rgb([255, 255, 255], [250, 214, 120]), fall: 30, drag: 0.95, spin: 1 }], hung: 'tape', gust: 0xffffff, pole: 0x8a93a8, line: 0x5b6378 },
  site: { bits: [{ s: 'puff.0', n: 11, k: 1.15, tint: rgb([236, 196, 140], [250, 222, 176]), fall: 10, drag: 0.9, spin: 0.3, al: 0.45 }, { s: 'air.bit', n: 10, k: 1.3, tint: rgb([255, 160, 50], [255, 244, 226], [120, 84, 60]), fall: 46, drag: 1, spin: 2 }], hung: 'windsock', gust: 0xfff0d4, pole: 0xf2b632, line: 0x5a4a52 },
  fair: { bits: [{ s: 'air.bit', n: 34, k: 1.25, tint: rgb([255, 92, 158], [255, 210, 70], [96, 224, 206], [255, 255, 255], [255, 140, 70], [170, 140, 255]), fall: 52, drag: 1, spin: 2.4 }], hung: 'bunting', gust: 0xffd9f0, pole: 0xf7e6c8, line: 0xfff2d6 },
  snow: { bits: [{ s: 'air.flake', n: 26, k: 0.95, tint: white, fall: 78, drag: 1, spin: 0.5 }, { s: 'drop.1', n: 26, k: 0.75, tint: white, fall: 96, drag: 1.1, spin: 0 }], hung: 'scarf', gust: 0xffffff, pole: 0x8a5a3a, line: 0x5a4250 },
  hothouse: { bits: [{ s: 'air.petal', n: 20, k: 1.1, tint: rgb([255, 120, 170], [255, 190, 210], [255, 255, 255], [255, 214, 90]), fall: 36, drag: 1, spin: 1.3 }, { s: 'air.leaf', n: 6, k: 0.9, tint: rgb([120, 190, 80], [80, 160, 90]), fall: 42, drag: 0.9, spin: 1 }], hung: 'vine', gust: 0xffffff, pole: 0x6f9a58, line: 0x4f7a44 },
  desert: { bits: [{ s: 'puff.0', n: 12, k: 1.2, tint: rgb([255, 214, 150], [246, 180, 120]), fall: 8, drag: 0.95, spin: 0.3, al: 0.45 }, { s: 'air.leaf', n: 9, k: 0.9, tint: rgb([214, 170, 84], [168, 120, 62]), fall: 40, drag: 1, spin: 1.6 }], hung: 'bandana', gust: 0xfff0cc, pole: 0x9a6238, line: 0x6a3c2a },
  sea: { bits: [{ s: 'air.feather', n: 13, k: 1.1, tint: white, fall: 26, drag: 0.95, spin: 0.5 }, { s: 'drop.1', n: 12, k: 0.7, tint: rgb([220, 244, 255], [255, 255, 255]), fall: 70, drag: 1.05, spin: 0, al: 0.8 }], hung: 'flags', gust: 0xffffff, pole: 0xffffff, line: 0xc8a878 },
};
/* what hangs: strips, each { x: beside the peg, n: pieces, l: how long one is, w(i): how wide, c(i, which): what colour }, heavy: how little it minds the wind */
const SEA = [0xe84a4a, 0xffd23c, 0x3a7fd0, 0xffffff], FAIR = [0xff5c9e, 0xffd246, 0x60e0ce, 0xff8c46, 0xaa8cff], WASH = [[0xf0f4ff, 0x9fc4ff], [0xff8cb0, 0xffffff], [0xffd66a, 0xffffff], [0x8fd6b8, 0xffffff]];
const HUNG = {
  paper: () => [{ x: 0, n: 6, l: 22, w: () => 21, c: (i) => (i % 2 ? 0xf1e7d4 : 0xffffff) }],
  towel: () => [{ x: 0, n: 4, l: 25, w: () => 36, c: (i, k) => (i % 2 ? 0xffffff : k % 2 ? 0xe84d5f : 0x36a7a2), heavy: 0.2 }],
  washing: (k) => (k % 3 === 1 ? [-11, 11].map((x) => ({ x, n: 4, l: 17, w: (i) => (i === 3 ? 17 : 14), c: (i) => WASH[k % 4][i === 0 || i === 3 ? 1 : 0] })) : [{ x: 0, n: 4, l: 23, w: (i) => (i ? 34 : 42), c: (i) => WASH[k % 4][i === 2 ? 1 : 0], heavy: 0.15 }]),
  rag: () => [{ x: -6, n: 5, l: 20, w: (i) => 20 - i * 3, c: (i) => (i % 2 ? 0x7fae7a : 0x93c08a) }, { x: 8, n: 3, l: 20, w: (i) => 15 - i * 3, c: () => 0x86b480 }],
  tape: () => [{ x: -5, n: 8, l: 17, w: () => 9, c: (i) => (i % 2 ? 0x2a2430 : 0xffc928) }, { x: 7, n: 6, l: 17, w: () => 9, c: (i) => (i % 2 ? 0xffc928 : 0x2a2430) }],
  windsock: () => [{ x: 0, n: 5, l: 24, w: (i) => 31 - i * 4, c: (i) => (i % 2 ? 0xffffff : 0xff7a2a) }],
  bunting: (k) => [{ x: 0, n: 5, l: 13, w: (i) => 34 - i * 7, c: () => FAIR[k % 5] }],
  scarf: (k) => [-7, 8].map((x, j) => ({ x, n: 5 + j, l: 21, w: () => 14, c: (i) => (i % 2 ? 0xffffff : k % 2 ? 0xd8344a : 0x2f8f6a) })),
  vine: () => [{ x: 0, n: 6, l: 20, w: () => 6, c: () => 0x5f9a48, leaf: true }],
  bandana: (k) => [{ x: 0, n: 5, l: 19, w: (i) => 36 - i * 7, c: (i) => (i === 1 ? 0xffe9c8 : k % 2 ? 0xc8342e : 0x2f7f86) }],
  flags: (k) => [{ x: 0, n: 5, l: 18, w: () => 27, c: (i) => SEA[(k + (i > 1 ? i > 3 ? 0 : 3 : 0)) % 4] }],
};
const UP = 500, APART = 165, SAG = 46;             // the line: how high over the ground, how far between two things on it, how deep it hangs

export class Air {
  constructor(world) {
    const L = world.level; this.W = world; this.kit = KIT[L.theme] || KIT.bathroom; this.w = 0; this.blown = 0; this.t = 0; this.version = -1;
    // the line goes from pole to pole, each on the ground; none stand in a gorge or in the river
    const T = world.terrain, [a, b] = L.spawns, x0 = a.x - 330, x1 = b.x + 330, n = Math.round((x1 - x0) / 430), low = Math.min(Math.max(a.y, b.y) + 260, (L.river || 1e9) - 20); this.poles = [];
    const clear = (x) => !L.blocks.some((o) => Math.abs(o.x - x) < 150 && o.stall == null && Math.abs(o.x - x) < 36 + (o.a ? 12 : o.s === 'slab' ? 120 : o.s === 'plank' ? 80 : 48)) && !L.toilets.some((o) => Math.abs(o.x - x) < 110);      // not in the middle of somebody's tower
    for (let k = 0; k <= n; k++) { const u = x0 + (x1 - x0) * k / n, x = [0, 40, -40, 80, -80, 120, -120, 160, -160].map((d) => u + d).find(clear) ?? (!k || k === n ? u : NaN); if (x !== x) continue; const y = T.floor(x, -200); if (y < low || !k || k === n) this.poles.push({ x, top: Math.max(60, y - UP), foot: y }); }
    const line = this.line = [], hung = this.hung = []; let at = 90, i = 0;
    for (let k = 1; k < this.poles.length; k++) {
      const p = this.poles[k - 1], q = this.poles[k], d = q.x - p.x, m = Math.max(4, Math.round(d / 90)), sag = SAG * Math.max(1, d / 430), on = (u) => [p.x + d * u, p.top + (q.top - p.top) * u + 4 * sag * u * (1 - u)];
      for (let j = 0; j < m; j++) line.push([...on(j / m), ...on((j + 1) / m)]);
      for (; at < d; at += APART) { const [x, y] = on(at / d); hung.push({ x, y, i, parts: HUNG[this.kit.hung](i) }); i++; } at -= d;
    }
  }
  step(dt) { this.w += (this.W.sim.wind / WARS.windMax - this.w) * (1 - Math.exp(-dt * 3.2)); this.blown += this.w * BLOW * dt; this.t += dt; }
  draw(D, fx) {
    const c = this.W.cam, hw = VIEW.w / 2 / c.zoom + 60, hh = VIEW.h / 2 / c.zoom + 60, x0 = c.x - hw, x1 = c.x + hw, y0 = c.y - hh, y1 = Math.min(c.y + hh, this.W.river || this.W.H), w = this.w, s = Math.sign(w), f = Math.abs(w), K = this.kit, T = this.t, far = clamp(0.8 / c.zoom, 1.15, 2);
    // streaks, in a wind worth the name
    const gusts = f > 0.25 ? Math.round(2 + 9 * f) : 0, run = this.blown * 1.9;
    for (let i = 0; i < gusts; i++) {
      const l = 90 + 300 * f * (0.5 + hash(i + 3)), hx = hash(i * 3 + 11) * P + run * (0.8 + 0.4 * hash(i)), hy = hash(i * 7 + 5) * Q, a = 0.5 * clamp((f - 0.25) * 3, 0, 1);
      for (let x = x0 - 500 + mod(hx - x0 + 500, P); x < x1 + 500; x += P) for (let y = y0 + mod(hy - y0, Q); y < y1; y += Q) { const m = Math.sin(T * 2 + i) * 6; const b = fx.band(x, y, x - s * l / 2, y + m, 3.4 * far, K.gust, 0), d = fx.band(x - s * l / 2, y + m, x - s * l, y, 2.2 * far, K.gust, 0); b.al = a; d.al = a * 0.6; }
    }
    // what drifts: it sways when it is calm, and sinks; the wind takes that over
    let id = 0;
    for (const B of K.bits) for (let i = 0; i < B.n; i++) {
      const q = ++id * 1.618, near = 0.7 + 0.45 * hash(q), calm = 1 - Math.min(1, f * 2.5), hx = hash(q + 1) * P + this.blown * B.drag * near + Math.sin(T * (0.7 + hash(q + 4)) + q) * (10 + 26 * calm), hy = hash(q + 2) * Q + T * B.fall * near + Math.sin(T * 1.3 + q * 2) * (6 + 10 * f);
      const turn = B.spin ? Math.sin(T * (0.8 + B.spin * (0.5 + 2.4 * f)) + q) * 0.5 * B.spin + this.blown * 0.004 * B.spin * near : s * f * 0.9, k = B.k * near * far * (B.spin > 0.9 ? 0.82 + 0.18 * Math.sin(T * (1 + 3 * f) + q) : 1), tint = B.tint[i % B.tint.length];
      for (let x = x0 + mod(hx - x0, P); x < x1; x += P) for (let y = y0 + mod(hy - y0, Q); y < y1; y += Q) { const o = D.add(B.s, x, y, turn, 0, k, i & 1 ? 1 : -1); o.tint = tint; o.al = B.al || 1; }
    }
    // the line, its poles, and what is on it
    if (this.version !== this.W.terrain.version) { this.version = this.W.terrain.version; for (const p of this.poles) p.foot = Math.min(this.W.terrain.floor(p.x, p.top), this.W.H); }
    for (const p of this.poles) if (p.x > x0 && p.x < x1) { fx.band(p.x, p.foot + 20, p.x, p.top - 12, 8, K.pole, 0).al = 0.72; fx.band(p.x, p.top - 14, p.x, p.top - 15, 15, K.pole, 0).al = 0.72; }
    for (const l of this.line) if (l[2] > x0 && l[0] < x1) fx.band(l[0], l[1], l[2], l[3], 3.4, K.line, 0).al = 0.75;
    const lean = s * 1.5 * (1 - Math.exp(-2.9 * f));          // 0 hangs straight down, 1.5 stands out flat
    for (const h of this.hung) if (h.x > x0 - 150 && h.x < x1 + 150) for (const p of h.parts) {
      let x = h.x + p.x, y = h.y; const heavy = 1 - (p.heavy || 0), amp = (0.05 + 0.3 * f) * heavy, v = 1.6 + 9 * f;
      for (let i = 0; i < p.n; i++) {
        const u = i / p.n, a = lean * heavy * (0.8 + 0.2 * Math.min(1, u * 3)) + Math.sin(T * v - i * 0.95 + h.i * 1.7 + p.x) * amp * (0.35 + u), nx = x + Math.sin(a) * p.l, ny = y + Math.cos(a) * p.l;
        fx.band(x, y, nx + Math.sin(a) * 2, ny + Math.cos(a) * 2, p.w(i), p.c(i, h.i), 0).al = 0.86;
        if (p.leaf) { const o = D.add('air.leaf', nx, ny, -a + (i & 1 ? 0.6 : 2.5), 0, 0.85, 1); o.tint = i & 1 ? 0x86c05a : 0x6aa84c; } x = nx; y = ny;
      }
    }
  }
}
const mod = (a, b) => ((a % b) + b) % b;
