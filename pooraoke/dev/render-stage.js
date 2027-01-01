// A made-up stage to judge the renderer by (CONTRACT.md, sections 4 and 6): a singer in front and four dancers at depths, speakers, a mirror ball, piles, a puddle and a jet,
// beams, a pool of light, confetti. Nothing of the show's own is used. o: { friends (1..5), who, dim, wash, spot (false: none), beams (false: none), glints, party, fluid (false: none), huge, unknown, poses, cam }
import { VIEW, STAGE, ANIMALS } from '../js/core/catalog.js';
import { lensOf } from '../js/art/lens.js';
const rgb = (c) => (c[0] << 16) | (c[1] << 8) | c[2], S = Math.sin, hash = (n) => { const s = S(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function madeUpStage(theme = 'club', o = {}) {
  const W = VIEW.w, H = VIEW.h, u = Math.min(W, H) / 900, L = lensOf(W, H), F = STAGE.floor * H, items = [], parts = [], X = (f) => f * W, wide = W > H * 1.2, dim = o.dim ?? 0.8;
  const add = (s, x, y, k = 1, layer = 1, e = {}) => { const i = { s, x, y, a: 0, k: k * u, kx: 1, ky: 1, fx: 1, al: 1, tint: 0, glow: 0, layer, ...e }; items.push(i); return i; };
  // [x, depth]: the singer first
  const spots = wide ? [[0.40, -30], [0.24, 170], [0.52, 210], [0.68, 130], [0.82, 190]] : [[0.36, -30], [0.16, 200], [0.5, 260], [0.72, 150], [0.88, 260]], who = o.who || ['rabbit', 'hippo', 'penguin', 'kengo', 'elephant'], pose = o.poses || ['cheer', 'dance1', 'dance3', 'dance2', 'dance4'];
  const figures = who.slice(0, o.friends ?? 5).map((id, i) => { const [f, z] = spots[i], g = L.grow(z * u); return { id, x: W / 2 + (X(f) - W / 2), y: L.line(z * u), z, face: i & 1 ? -1 : 1, turn: 0, pose: pose[i], poseT: 0.5 + i * 0.13, beat: i * 0.02, mood: '', scale: u / g, look: 0, lookY: 0, talk: i ? 0 : 0.8, layer: 1, al: 1 }; }), me = figures[0];
  for (const f of figures) add('shadow', f.x, f.y + 3 * u, 0.8 * f.scale / u, 0);
  for (const s of [-1, 1]) { const x = W / 2 + s * (W / 2 - 100 * u), c = [[0, -87, 1], [0, -212, 0.72]], y = L.line(60 * u), k = (wide ? 0.84 : 0.7) / L.grow(60 * u); add('prop.speaker', x, y, k, 1, { z: 60 }); if (o.cones) for (const [a, b, q] of o.cones) add('prop.speaker.cone', x + a * k * u, y + b * k * u, k * q * 1.08, 1); }
  add('pile.1', X(0.60), F + 14 * u, 1, 2, { tint: rgb(ANIMALS.hippo.poo.color) }); add('pile.0', X(0.30), F + 26 * u, 1, 2, { tint: rgb(ANIMALS.penguin.poo.color) }); add('pellet', X(0.66), F + 8 * u, 1, 2); if (o.huge) add('pile.huge', X(0.5), F, 1, 1, { z: 120 }); if (o.unknown) add('prop.spaceship', X(0.5), F, 1, 2);
  add('prop.mic', me.x + 26 * u, me.y - 74 * u, 1, 2, { a: -0.5 });
  const ball = [W / 2, 128 * u]; add('ball', ...ball, 0.8, 3, { glow: 0.12 }); const bands = [{ x0: W / 2, y0: -20, x1: W / 2, y1: ball[1] - 62 * u, w: 4 * u, color: 0x6a5a78, al: 1, layer: 2 }];
  if (o.beams !== false) { const to = (x0, y0, x1, y1, wide_, tint, al, layer = 1) => { const d = Math.hypot(x1 - x0, y1 - y0) / 600 / u; add('beam', x0, y0, 1, layer, { a: Math.atan2(x0 - x1, y1 - y0), kx: wide_, ky: d, add: 1, tint, al }); };
    to(X(0.30), -40 * u, me.x, me.y + 30 * u, 2.4, 0xfff0d0, 0.55); add('pool', me.x, me.y + 4 * u, 1, 0, { add: 1, tint: 0xfff0d0, al: 0.75 });
    to(X(0.06), -30 * u, X(0.34), L.line(200), 2.2, 0xf0227a, 0.6, 0); to(X(0.94), -30 * u, X(0.70), L.line(150), 2.2, 0x56c8c2, 0.6, 1); to(X(0.72), -40 * u, X(0.52), L.line(200), 1.8, 0xfabc34, 0.4, 0); add('pool', X(0.70), L.line(130), 1.1, 0, { add: 1, tint: 0x56c8c2, al: 0.6 }); add('pool', X(0.34), L.line(200), 1.1, 0, { add: 1, tint: 0xf0227a, al: 0.6 }); }
  if (o.glints !== false) for (let i = 0; i < 22; i++) { const a = hash(i) * 6.3, d = (0.12 + 0.88 * hash(i * 3.3)) * W * 0.5; add('glint', W / 2 + d * Math.cos(a), (130 + 560 * hash(i * 5.1)) * u * (H / 900 / u), 0.5 + 0.8 * hash(i * 2.2), 0, { add: 1, al: 0.35 + 0.6 * hash(i * 9.1), tint: [0xffffff, 0xffb0d8, 0xb0fff8][i % 3] }); }
  if (o.party) { for (let i = 0; i < 60; i++) parts.push({ s: 'confetti.' + i % 3, x: hash(i * 1.7) * W, y: hash(i * 2.9) * H * 0.95, a: hash(i) * 6, k: u, al: 1, tint: [0xf0227a, 0x56c8c2, 0xfabc34, 0xffffff, 0xa880b0][i % 5] }); for (let i = 0; i < 4; i++) parts.push({ s: 'note.' + i % 2, x: me.x + (20 + 30 * i) * u, y: me.y - (170 + 44 * i) * u, a: 0.2 * S(i * 2), k: 0.7 * u, al: 1 - i * 0.15, tint: [0xffd060, 0xf07ab0, 0x7ae0dc, 0xffffff][i] }); }
  const fluids = []; if (o.fluid !== false) { const w = 360 * u, h = 240 * u, c = 72, r = 48; fluids.push({ x: X(0.70) - w * 0.2, y: F - h + 34 * u, w, h, cols: c, rows: r, data: new Uint8Array(c * r), version: 0, color: ANIMALS.kengo.poo.color, skin: 0, layer: 2 }); }
  const T = { W, H, theme, cam: { x: W / 2, y: H / 2, zoom: 1, ...o.cam }, items, itemN: items.length, fx: { bands, parts, partN: parts.length }, figures, fluids, light: { dim, wash: o.wash === undefined ? [0.75, 0.3, 0.7] : o.wash, spot: o.spot === false ? null : { x: me.x, y: me.y - 90 * u, r: 190 * u } },
    /** a jet that arcs into a puddle */
    tick(t, dt = 1 / 60) { for (const f of figures) { f.poseT += dt; f.beat += dt * 2; }
      for (const q of fluids) { const { cols: c, rows: r, data: D } = q, f = r * (1 - 12 / 240); for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) { const s = i / c, py = f - 3.4 * Math.sqrt(Math.max(0, 1 - ((s - 0.55) / 0.36) ** 2)) - 0.25 * S(i * 0.5 + t * 3), x = i + 0.5, y = j + 0.5; let v = Math.abs(s - 0.55) < 0.37 ? 0.5 + (y - py) * 0.4 : 0; if (Math.abs(s - 0.55) < 0.37) v = Math.min(v, 0.5 + (f + 1.6 * Math.sqrt(Math.max(0, 1 - ((s - 0.55) / 0.36) ** 2)) - y) * 0.4);
          const p = (y - 26) / (f - 26), jx = c * (0.30 + 0.3 * Math.sqrt(Math.max(0, p))); if (p > 0) v = Math.max(v, 0.5 + (1.7 + 0.5 * S(y * 0.6 - t * 14) - Math.abs(x - jx) * 0.9) * 0.4); D[j * c + i] = Math.max(0, Math.min(255, v * 255)); } q.version++; }
    } };
  T.tick(0, 0); return T;
}
