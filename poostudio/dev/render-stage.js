// A made-up stage to judge the renderer by (CONTRACT.md, section 4): friends, a toilet with somebody on it, piles, a puddle and a jet, bubbles, a caption, a sign.
// Nothing of the studio's own stage is used. o: { friends (1..4), props (8), bubbles, how: ['say', 'think'], card: 'title' | 'caption' | null, huge, fluid, say: [text, text], age, shown }
import { VIEW, STAGE, ANIMALS } from '../js/core/catalog.js';
const rgb = (c) => (c[0] << 16) | (c[1] << 8) | c[2];

export function madeUpStage(theme = 'bathroom', o = {}) {
  const W = VIEW.w, H = VIEW.h, u = Math.min(W, H) / 900, F = STAGE.floor * H, tall = STAGE.figure * 900 * u, items = [], X = (f) => f * W;
  const add = (s, x, y, k = 1, layer = 1, e = {}) => { const i = { s, x, y, a: 0, k: k * u, kx: 1, ky: 1, fx: 1, al: 1, tint: 0, glow: 0, layer, ...e }; items.push(i); return i; };
  const set = o.places || (W > H ? [0.24, 0.5, 0.76, 0.9] : [0.2, 0.5, 0.8, 0.93]), who = o.who || ['rabbit', 'hippo', 'penguin', 'cow'], n = o.friends ?? 3, brown = rgb(ANIMALS.rabbit.poo.color);
  const figures = who.slice(0, n).map((id, i) => ({ id, x: X(set[i]), y: F, face: i === 2 ? -1 : 1, turn: 0, pose: ['idle', 'cheer', 'worry', 'laugh'][i], poseT: 1.2 + i * 0.4, mood: '', scale: ANIMALS[id].size * tall / 170, look: i === 0 ? 1 : -0.6, lookY: 0, talk: 0, layer: 1, al: 1 }));
  if (o.sit !== false && n > 1) { const x = X(set[1]) - 10 * u; add('prop.toilet', x, F, 1, 1); add('prop.toilet.front', x, F, 1, 3); figures[1].x = x + 20 * u; figures[1].y = F - 100 * u * 0.55; figures[1].pose = 'sit'; figures[1].layer = 2; }
  for (const f of figures) if (f.layer === 1) add('shadow', f.x, F + 3 * u, 0.8, 0);
  add('pile.1', X(set[0]) + 118 * u, F, 1, 1, { tint: brown }); add('pellet', X(set[0]) + 62 * u, F - 12 * u, 1, 1, { tint: brown });
  const extra = [['prop.duck', 0.08], ['prop.plunger', 0.65], ['prop.sign', W > H ? 0.63 : 0.36], ['prop.cake', 0.9], ['prop.box', 0.05], ['prop.flower', 0.7], ['prop.beans', 0.44]]; let sign = null;
  for (const [s, x] of extra.slice(0, o.props ?? 1)) { const i = add(s, X(x), F, 1, 1); if (s === 'prop.sign') sign = i; } if (o.sign && !sign) sign = add('prop.sign', X(o.sign.x ?? 0.36), F, 1, 1, { a: o.sign.a || 0 });
  if (o.huge) add('pile.huge', X(0.5), F, 1, 1, { tint: brown }); if (o.unknown) add('prop.spaceship', X(0.3), F, 1, 1);
  const fluids = []; if (o.fluid !== false) { const w = 360 * u, h = 240 * u, c = 72, r = 48; fluids.push({ x: X(set[2]) - w * 0.62, y: F - h + 12 * u, w, h, cols: c, rows: r, data: new Uint8Array(c * r), version: 0, color: ANIMALS.rabbit.poo.color, skin: 0, layer: 2 }); }
  const T = o.say || ['Do NOT flush that!', 'I regret the second burrito'], how = o.how || ['say', 'think'], bubbles = []; for (let i = 0; i < Math.min(n, o.bubbles ?? 2); i++) { const f = figures[i ? Math.min(2, n - 1) : 0]; bubbles.push({ how: how[i % how.length], text: T[i % T.length], shown: o.shown ?? 1e9, x: f.x + f.face * 14 * u, y: F - tall * f.scale / (tall / 170) * 0.86, side: f.face, who: f.id, al: 1, age: o.age ?? 3 }); }
  const card = o.card === undefined ? 'caption' : o.card, S = { W, H, theme, cam: { x: W / 2, y: H / 2, zoom: 1, ...o.cam }, items, itemN: items.length, fx: { bands: [], dots: { n: 0, xy: new Float32Array(2) }, parts: [], partN: 0, texts: [] }, figures, fluids, bubbles,
    cards: card ? [{ how: card, text: o.words || (card === 'title' ? 'The Last Flush' : 'Meanwhile, on the toilet...'), al: 1 }] : [], signs: sign ? [{ x: sign.x - 47 * u, y: sign.y - 196 * u, w: 94 * u, h: 72 * u, text: (o.sign && o.sign.text) || 'KEEP OUT', a: sign.a }] : [],
    /** a jet that arcs into a puddle */
    tick(t, dt = 1 / 60) { for (const f of figures) f.poseT += dt;
      for (const q of fluids) { const { cols: c, rows: r, data: D } = q, f = r * (1 - 12 / 240); for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) { const s = i / c, py = f - 3.4 * Math.sqrt(Math.max(0, 1 - ((s - 0.55) / 0.36) ** 2)) - 0.25 * Math.sin(i * 0.5 + t * 3), x = i + 0.5, y = j + 0.5; let v = Math.abs(s - 0.55) < 0.37 ? 0.5 + (y - py) * 0.4 : 0; if (Math.abs(s - 0.55) < 0.37) v = Math.min(v, 0.5 + (f + 1.6 * Math.sqrt(Math.max(0, 1 - ((s - 0.55) / 0.36) ** 2)) - y) * 0.4);
          const p = (y - 4) / (f - 4), jx = c * (0.86 - 0.3 * Math.sqrt(Math.max(0, p))); if (p > 0) v = Math.max(v, 0.5 + (1.9 + 0.5 * Math.sin(y * 0.6 - t * 14) - Math.abs(x - jx) * 0.9) * 0.4); D[j * c + i] = Math.max(0, Math.min(255, v * 255)); } q.version++; }
    } };
  S.tick(0, 0); return S;
}
