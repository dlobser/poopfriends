// Stand-ins for the renderer's test page: an art object of the form bakeArt() returns, painted with simple rounded shapes, and a made-up world.
import * as CAT from '../js/core/catalog.js';

const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
const box = (w, hh, r) => (x, y) => { const a = Math.abs(x) - w / 2 + r, b = Math.abs(y) - hh / 2 + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
const poly = (p) => (x, y) => { let d = 1e9, inn = true; for (let i = 0; i < p.length; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length], ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t)); if (ex * (y - ay) - ey * (x - ax) < 0) inn = false; } return inn ? -d : d; };
const shapeSdf = (s) => (s.shape === 'circle' ? (x, y) => Math.hypot(x, y) - s.r : s.shape === 'poly' ? poly(s.pts) : box(s.w, s.h, 5));
const union = (l) => (x, y) => { let d = 1e9; for (const f of l) d = Math.min(d, f(x, y)); return d; };
const COL = { soap: [240, 178, 186], card: [196, 156, 108], wood: [160, 98, 58], glass: [170, 226, 226], tile: [240, 236, 224], iron: [104, 112, 122], rubber: [240, 34, 122] };

export function standInArt() {
  const W = 2048, H = 2048, alb = new ImageData(W, H), rel = new ImageData(W, H), frames = {}, jobs = [];
  const add = (name, w, hh, sdf, col, o = {}) => jobs.push({ name, w: Math.ceil(w) + 8, h: Math.ceil(hh) + 8, sdf, col, ...o });
  for (const b of CAT.BLOCKS) { const [m, s] = b.split('.'), S = CAT.SHAPES[s]; add('b.' + b, S.w || 2 * S.r, S.h || 2 * S.r, shapeSdf(S), COL[m], { al: m === 'glass' ? 0.5 : 1, grain: m === 'wood' }); }
  for (const m in COL) for (let i = 0; i < 3; i++) add(`chunk.${m}.${i}`, 24, 24, box(18 + i, 15, 5), COL[m]);
  for (const s in CAT.STATICS) { const S = CAT.STATICS[s]; add('static.' + s, S.w, S.h, shapeSdf(S), [86, 150, 150]); }
  for (const t in CAT.TOILETS) { const T = CAT.TOILETS[t], c = t === 'throne' ? [250, 188, 52] : [240, 236, 226], f = union(T.solids.map(([a, b, x, y]) => { const g = box(x - a, y - b, 6); return (X, Y) => g(X - (a + x) / 2, Y - (b + y) / 2); }));
    const back = box(T.mouth[1][0] - T.mouth[0][0] + 10, Math.abs(T.sensor[3] - T.mouth[1][1]) + 10, 8), mx = (T.mouth[0][0] + T.mouth[1][0]) / 2, my = (T.sensor[3] + T.mouth[1][1]) / 2;
    add('toilet.' + t, T.w, T.h, (x, y) => Math.min(f(x, y), back(x - mx, y - my)), c); add(`toilet.${t}.front`, T.w, T.h, (x, y) => Math.max(back(x - mx, y - my), my - 6 - y), c); if (T.lid) add(`toilet.${t}.lid`, T.lid.len, T.lid.thick, box(T.lid.len, T.lid.thick, 5), [240, 34, 122]); }
  for (const c in CAT.CRITTERS) for (const f of ['0', '1', 'hit']) { const S = CAT.CRITTERS[c]; add(`critter.${c}.${f}`, S.w || 2 * S.r, S.h || 2 * S.r, S.r ? shapeSdf(S) : box(S.w, S.h, S.h / 2.1), { duck: [250, 188, 52], roach: [98, 54, 35], rat: [150, 140, 150], fly: [47, 33, 43], bubble: [200, 240, 250], bat: [106, 42, 100], plane: [244, 238, 224] }[c], { al: c === 'bubble' ? 0.2 : 1 }); }
  for (const g in CAT.GADGETS) { const S = CAT.GADGETS[g]; add('gadget.' + g, S.w || 2 * S.r, S.h || 2 * S.r, shapeSdf(S.shape ? S : { shape: 'circle', r: S.r }), [236, 112, 44]); }
  for (const f of CAT.FOOD_IDS) add('food.' + f, 36, 36, (x, y) => Math.hypot(x, y) - 16, [222, 42, 40]);
  for (const a of CAT.ANIMAL_IDS) { const P = CAT.ANIMALS[a].poo, s = shapeSdf(P), R = P.r || P.w / 2; add('poo.' + a, 2 * R, 2 * R, P.w ? box(P.w, P.h, 12) : s, P.color, { face: R }); add(`poo.${a}.s`, 20, 20, (x, y) => Math.hypot(x, y) - 9, P.color); }
  for (let i = 0; i < 4; i++) add('splat.' + i, 100, 100, (x, y) => { const a = Math.atan2(y, x); return Math.hypot(x, y) - 28 - 14 * vn(a * 2.2 + 9 + i * 7, 3); }, [255, 255, 255], { flat: 0.35 });
  for (let i = 0; i < 2; i++) { add('drop.' + i, 12, 12, (x, y) => Math.hypot(x, y) - 5, [255, 255, 255]); add('water.' + i, 40, 50, box(26, 42, 13), [170, 230, 240], { al: 0.7 }); add('golf.flag.' + i, 60, 210, union([box(8, 206, 3), (x, y) => box(48, 40, 3)(x - 22, y + 80 + 4 * i)]), [244, 238, 224], { ax: 34, ay: 212 }); }
  add('golf.tee', 150, 22, box(150, 22, 6), [120, 176, 74], { ay: 4 }); add('golf.pipe', 90, 170, box(86, 166, 20), [40, 154, 156], { ay: 172 });
  for (let i = 0; i < 3; i++) add('puff.' + i, 60, 60, (x, y) => Math.hypot(x, y) - 20 - 6 * vn(x * 0.09 + i * 9, y * 0.09), [255, 255, 255], { al: 0.7 });
  add('star', 50, 50, (x, y) => Math.abs(Math.hypot(x, y) - 15) - 8, [244, 238, 224]);
  jobs.sort((a, b) => b.h - a.h); let X = 4, Y = 4, rowH = 0;
  for (const j of jobs) {
    if (X + j.w + 8 > W) { X = 4; Y += rowH + 8; rowH = 0; } if (Y + j.h > H) { console.warn('stand-in atlas is full at', j.name); break; }
    rowH = Math.max(rowH, j.h); const f = frames[j.name] = { x: X, y: Y, w: j.w, h: j.h, ax: j.ax || j.w / 2, ay: j.ay || j.h / 2, s: 1 }, R = Math.min(13, Math.min(j.w, j.h) * 0.45), seed = X + Y;
    const hi = (x, y) => { const t = Math.max(0, Math.min(1, -j.sdf(x, y) / R)), p = Math.sqrt(1 - (1 - t) * (1 - t)); return R * p * (j.flat || 1) + (vn(x * 0.06 + seed, y * 0.06) * 3 + vn(x * 0.25 + seed, y * 0.25) * 0.5 + (j.grain ? Math.sin(y * 0.9 + vn(x * 0.03, y * 0.05) * 9) * 0.3 : 0)) * t; };
    for (let y = 0; y < j.h; y++) for (let x = 0; x < j.w; x++) {
      const px = x + 0.5 - j.w / 2, py = y + 0.5 - j.h / 2, d = j.sdf(px, py), a = Math.max(0, Math.min(1, 0.5 - d)), i = ((f.y + y) * W + f.x + x) * 4; if (d > 3) continue;
      let gx = hi(px + 0.5, py) - hi(px - 0.5, py), gy = hi(px, py + 0.5) - hi(px, py - 0.5); const l = 1 / Math.hypot(gx, gy, 1); gx = -gx * l; gy = -gy * l;
      let c = j.col, k = 0.86 + 0.2 * vn(px * 0.05 + seed, py * 0.05), glassy = (j.al ?? 1) < 1; k *= 0.72 + 0.28 * Math.min(1, -d / 5 + 0.2);
      if (j.face) { const r = j.face; for (const s of [0.05, 0.55]) if (Math.hypot(px - s * r, py + 0.15 * r) < 0.17 * r) { c = [20, 14, 18]; k = 1; } if (Math.abs(px - 0.3 * r) < 0.3 * r && Math.abs(py - 0.4 * r) < 0.07 * r) { c = [20, 14, 18]; k = 1; } if (Math.abs(py + 0.42 * r - Math.abs(px - 0.3 * r) * -0.5) < 0.06 * r && Math.abs(px - 0.3 * r) < 0.45 * r) { c = [20, 14, 18]; k = 1; } }
      alb.data.set([c[0] * k, c[1] * k, c[2] * k, 255 * a * (glassy ? (j.al + (1 - j.al) * Math.exp(Math.min(d, 0) / 4)) : 1)], i);
      rel.data.set([gx * 127.5 + 127.5, gy * 127.5 + 127.5, l * 127.5 + 127.5, Math.min(255, (0.5 + hi(px, py) / 50) * 255)], i);
    }
    X += j.w + 8;
  }
  return { atlas: { albedo: alb, relief: rel }, frames, icons: {}, backdrop };
}

/** Two painted layers, the far one soft. */
export async function backdrop(theme) {
  const T = CAT.THEMES[theme], css = (c, k = 1, a = 1) => `rgba(${c.map((v) => Math.min(255, v * k) | 0)},${a})`, mk = (w, hh, blur, fn) => { const a = document.createElement('canvas'); a.width = w; a.height = hh; const x = a.getContext('2d'); fn(x, w, hh); if (!blur) return a; const b = document.createElement('canvas'); b.width = w; b.height = hh; const y = b.getContext('2d'); y.filter = `blur(${blur}px)`; for (const o of [-w, 0, w]) y.drawImage(a, o, 0); return b; };
  const layers = [];
  if (T.wall) layers.push({ canvas: mk(1024, 1024, 3, (x, w, hh) => { x.fillStyle = css(T.sky[0], 0.8); x.fillRect(0, 0, w, hh); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const g = x.createLinearGradient(i * 128, j * 128, i * 128 + 128, j * 128 + 128), k = 0.86 + 0.1 * h(i, j); g.addColorStop(0, css(T.sky[0], k * 1.08)); g.addColorStop(1, css(T.sky[0], k * 0.92)); x.fillStyle = g; x.beginPath(); x.roundRect(i * 128 + 4, j * 128 + 4, 120, 120, 14); x.fill(); } }), depth: 0.1, y: 0, tile: true });
  layers.push({ canvas: mk(2048, 512, 5, (x, w, hh) => { for (let i = 0; i < 9; i++) { const px = i * 227 + 60, r = 60 + 60 * h(i, 3); const g = x.createLinearGradient(px - r, 0, px + r, 0); g.addColorStop(0, css(T.sky[1], 0.95)); g.addColorStop(1, css(T.sky[1], 0.6)); x.fillStyle = g; x.beginPath(); x.roundRect(px - r, hh - 140 - 220 * h(i, 9), 2 * r, 500, 50); x.fill(); } }), depth: 0.5, y: 20, tile: true });
  return { layers, sky: T.sky };
}

/** A hilly piece of dirt with a cave and an island, a tower at angles, toilets, poos, particles, bands, dots. */
export function madeUpWorld(theme = 'bathroom', heavy = false) {
  const W = 3200, H = 1200, cell = CAT.TERRAIN.cell, w = Math.ceil(W / cell), hh = Math.ceil(H / cell), data = new Uint8Array(w * hh);
  const top = (x) => 960 - 90 * Math.exp(-(((x - 1500) / 260) ** 2)) + 60 * Math.sin(x * 0.0021 + 1) + 14 * Math.sin(x * 0.011) + (x > 2350 ? -130 : 0);
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) { const x = (i + 0.5) * cell, y = (j + 0.5) * cell; let d = y - top(x); d = Math.max(d, 60 - Math.hypot((x - 2150) / 2.2, y - 560)); d = Math.min(d, Math.hypot((x - 1960) / 1.6, y - 1050) - 70); data[j * w + i] = Math.max(0, Math.min(255, 128 + (d / cell) * 100)); }
  const items = [], parts = [], figures = [], it = (s, x, y, o = {}) => { const q = { s, x, y, a: 0, k: 1, fx: 1, al: 1, tint: 0, dmg: 0, glow: 0, layer: 1, ...o }; items.push(q); return q; };
  const g = (x) => top(x);
  it('splat.0', 700, 520, { layer: 0, tint: 0x683e22 }); it('splat.2', 1720, 480, { layer: 0, tint: 0x68843a, k: 1.5 }); it('static.shelf320', 860, 560, { layer: 0 });
  const base = g(1000); const ms = ['wood', 'tile', 'soap', 'glass', 'iron', 'card'];
  for (let k = 0; k < 6; k++) { const y = base - 14 - k * 82; it(`b.${ms[k]}.square`, 950, y - 28, { dmg: k / 5 }); it(`b.${ms[(k + 2) % 6]}.square`, 1056, y - 28, { a: k * 0.02, dmg: 1 - k / 5 }); it(`b.${ms[(k + 1) % 6]}.plank`, 1003, y - 69, { a: k === 5 ? -0.12 : 0, dmg: (k % 3) * 0.4 }); }
  it('b.wood.big', 1240, g(1240) - 46, { a: 0.03, dmg: 0.6 }); it('b.glass.big', 1330, g(1330) - 60, { a: 0.5 }); it('b.tile.ball', 1420, g(1420) - 28); it('b.rubber.ball', 1180, g(1180) - 150, {}); it('b.soap.wedge', 1240, g(1240) - 122); it('b.nonsense', 760, g(760) - 60);
  it('toilet.toilet', 1560, g(1560) - 92); it('toilet.toilet.front', 1560, g(1560) - 92, { layer: 3 }); it('toilet.throne', 2150, 425, { fx: -1 }); it('toilet.throne.front', 2150, 425, { layer: 3, fx: -1 }); it('toilet.potty', 1760, g(1760) - 44, { glow: 0.7 }); it('toilet.potty.front', 1760, g(1760) - 44, { layer: 3, glow: 0.7 });
  it('static.crate', 1900, g(1900) - 62); it('gadget.bouncer', 640, g(640) - 20, { a: -0.1 }); it('critter.duck.0', 1003, base - 14 - 6 * 82 - 28); it('critter.bat.0', 1360, 420, { layer: 2 }); it('critter.bubble.0', 560, 500, { layer: 2 }); it('critter.rat.0', 700, g(700) - 22); it('gadget.balloon', 1240, 420, { layer: 2 });
  const poos = CAT.ANIMAL_IDS.map((a, i) => it('poo.' + a, 620 + i * 105, 640 - 60 * Math.sin(i), { layer: 2, a: i * 0.7, glow: i === 2 ? 0.9 : 0 })); it('poo.rabbit', 300, 790, { layer: 2 }); it('poo.cow', 1575, g(1560) - 88, { layer: 2 });
  if (heavy) for (let i = items.length; i < 200; i++) it(`b.${ms[i % 6]}.${['plank', 'square', 'short', 'big'][i % 4]}`, 300 + h(i, 1) * 1400, 350 + h(i, 2) * 560, { a: h(i, 3) * 6, dmg: i % 3 ? 0 : h(i, 4) });
  const PN = heavy ? 300 : 90; for (let i = 0; i < PN; i++) parts.push({ s: ['drop.0', 'puff.1', 'chunk.wood.0', 'drop.1', 'water.0'][i % 5], x: 1240 + (h(i, 5) - 0.5) * 420, y: 620 + (h(i, 6) - 0.5) * 260, a: h(i, 7) * 6, k: 0.5 + h(i, 8) * 0.7, al: 0.4 + 0.6 * h(i, 9), tint: [0x683e22, 0xd8c8a8, 0, 0x68843a, 0][i % 5], layer: 4 });
  const xy = new Float32Array(48); for (let i = 0; i < 24; i++) { const t = i * 0.035; xy[2 * i] = 440 + 1300 * t; xy[2 * i + 1] = 760 - 900 * t + 700 * t * t; }
  const world = { W, H, theme, mode: 'solo', cam: { x: 1050, y: 700, zoom: 1 }, items, itemN: items.length, figures, terrain: { w, h: hh, cell, data, version: 1, dirty: null }, state: {},
    fx: { bands: [{ x0: 1240, y0: 456, x1: 1250, y1: 640, w: 4, color: 0xf4eee0 }], dots: { n: 24, xy }, parts, partN: parts.length, texts: [] } };
  world.dig = (x, y, r) => { const t = world.terrain, a = Math.max(0, Math.floor((x - r) / cell) - 1), b = Math.min(w, Math.ceil((x + r) / cell) + 1), c = Math.max(0, Math.floor((y - r) / cell) - 1), d = Math.min(hh, Math.ceil((y + r) / cell) + 1); for (let j = c; j < d; j++) for (let i = a; i < b; i++) { const e = Math.hypot((i + 0.5) * cell - x, (j + 0.5) * cell - y) - r; data[j * w + i] = Math.min(data[j * w + i], Math.max(0, Math.min(255, 128 + (e / cell) * 100))); } t.version++; const o = t.dirty; t.dirty = o ? { x0: Math.min(o.x0, a), y0: Math.min(o.y0, c), x1: Math.max(o.x1, b), y1: Math.max(o.y1, d) } : { x0: a, y0: c, x1: b, y1: d }; };
  world.top = top; world.tick = (t) => { poos.forEach((p, i) => { p.a = i * 0.7 + t * (1 + i * 0.2); p.y = 640 - 60 * Math.sin(i + t); }); for (const p of parts) p.a += 0.02; };
  return world;
}

/** A made-up hole of golf: the tee with the pipe over it, a golfer bending, old poos, two ponds, a cup with its flag. big: as large as a hole may be. */
export function golfWorld(theme = 'garden', big = false) {
  const W = big ? 5600 : 3800, H = big ? 1800 : 1300, G = H - 330, cell = CAT.TERRAIN.cell, w = Math.ceil(W / cell), hh = Math.ceil(H / cell), data = new Uint8Array(w * hh), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const dips = [[920, 1560, 170], [2620, 2900, 90], ...(big ? [[3700, 4500, 210]] : [])], hills = (x) => G + 34 * Math.sin(x * 0.0023 + 0.6) - 120 * Math.exp(-(((x - 2200) / 240) ** 2));
  const top = (x) => { let y = hills(x); for (const [a, b, d] of dips) y += d * sm(a, a + 0.3 * (b - a), x) * (1 - sm(b - 0.36 * (b - a), b, x)); return y; };
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) data[j * w + i] = Math.max(0, Math.min(255, 128 + (((j + 0.5) * cell - top((i + 0.5) * cell)) / cell) * 100));
  const ponds = dips.map(([a, b, d]) => { const y = Math.max(hills(a), hills(b)) + 16; let x0 = (a + b) / 2, x1 = x0; while (top(x0) > y) x0--; while (top(x1) > y) x1++; let low = y; for (let x = x0; x < x1; x += 6) low = Math.max(low, top(x)); return { x0, x1, y, depth: low - y }; });
  const items = [], it = (s, x, y, o = {}) => { const q = { s, x, y, a: 0, k: 1, fx: 1, al: 1, tint: 0, dmg: 0, glow: 0, layer: 1, ...o }; items.push(q); return q; }, tx = 330, cx = big ? 5100 : 3250;
  it('golf.tee', tx, top(tx) + 2); it('golf.pipe', tx, top(tx) - 330); it('toilet.toilet', cx, top(cx) - 94); const flag = it('golf.flag.0', cx + 18, top(cx) - 72); it('toilet.toilet.front', cx, top(cx) - 94, { layer: 3 });
  for (const [a, x, r] of [['rabbit', 640, 0.4], ['cow', 2060, 1], ['wombat', 1700, 0], ['bird', 2420, 2]]) { const P = CAT.ANIMALS[a].poo; it('poo.' + a, x, top(x) - (P.r || P.h / 2) + 3, { layer: 2, a: P.w ? 0 : r }); }
  it('static.shelf320', 1240, G - 330); it('b.wood.big', 2170, top(2170) - 46); it('b.glass.square', 2170, top(2170) - 122); it('critter.duck.0', 1150, ponds[0].y - 14); it('food.chili', 1290, G - 366); it('critter.bat.0', 1500, G - 470, { layer: 2 });
  const fly = it('poo.rabbit', 1000, G - 420, { layer: 2 }), xy = new Float32Array(40); for (let i = 0; i < 20; i++) { const t = i * 0.035; xy[2 * i] = tx + 40 + 1100 * t; xy[2 * i + 1] = top(tx) - 60 - 1000 * t + 700 * t * t; }
  const figures = [{ id: 'rabbit', x: tx, y: top(tx), face: -1, pose: 'bend', poseT: 1, pull: 0.6, aim: -0.7, pop: 1, mood: 0, scale: 1 }];
  return { W, H, theme, cam: { x: 1000, y: G - 150, zoom: 0.84 }, items, itemN: items.length, figures, terrain: { w, h: hh, cell, data, version: 1, dirty: null }, state: {}, ponds, cup: { x: cx, y: top(cx) - 120 }, top,
    fx: { bands: [], dots: { n: 20, xy }, parts: [], partN: 0, texts: [], ponds }, dig() {}, tick(t) { flag.s = 'golf.flag.' + (Math.floor(t * 5) & 1); fly.a = t * 4; figures[0].poseT += 1 / 60; } };
}
