// A made-up stage to judge the renderer by (CONTRACT.md, section 4): both wells half full, a falling pair and its ghost, liquid in the left well with some
// skin on it, tanks, trays, and one friend squatting on the other's box, whose own box is filling. Nothing of the game itself is used.
import { VIEW, BOARD, FOOD, FOOD_IDS, ANIMALS } from '../js/core/catalog.js';
const { cols: C, rows: R } = BOARD, rgb = (c) => (c[0] << 16) | (c[1] << 8) | c[2];

export function madeUpStage(theme = 'bathroom', o = {}) {
  let seed = o.seed || 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const up = VIEW.h > VIEW.w, W = VIEW.w, H = VIEW.h, items = [], a = o.a || 'cow', b = o.b || 'penguin', tint = rgb(ANIMALS[a].poo.color);
  const add = (s, x, y, k = 1, layer = 1, e = {}) => { const i = { s, x, y, a: 0, k, fx: 1, al: 1, tint: 0, dmg: 0, glow: 0, layer, ...e }; items.push(i); return i; };
  const wells = up ? [{ x: 60, y: H - 150 - 12 * 88, c: 88 }, { x: W - 46 - 240, y: 100, c: 40 }] : [{ x: 64, y: 148, c: 60 }, { x: W - 64 - 360, y: 148, c: 60 }];
  const falling = [], pops = [];
  wells.forEach((w, p) => {
    const c = w.c, k = c / 64, X = (i) => w.x + (i + 0.5) * c, Y = (j) => w.y + (j + 0.5) * c, cx = w.x + 3 * c, by = w.y + R * c, g = [];
    add('well.back', cx, w.y + 6 * c, k, 0); for (const s of [-1, 1]) add('well.wall', cx + s * (3 * c + 18 * k), w.y + 6 * c - 8 * k, k, 2); add('well.floor', cx, by, k, 2); add('well.rim', cx, w.y - 14 * k, k, 2);
    add('tank', cx, w.y - 92 * k, k * 0.86, 3); add('nozzle', cx - c / 2, w.y - 22 * k, k * 0.8, 2);
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const top = [4, 5, 6, 5, 6, 4][(i + p * 2) % 6]; g.push(j < top ? '' : rnd() < 0.4 && i && g[j * C + i - 1] ? g[j * C + i - 1] : rnd() < 0.45 && j > top ? g[(j - 1) * C + i] : rnd() < 0.09 ? (p ? 'cube' : 'crust') : FOOD_IDS[(rnd() * 5) | 0]); }
    const at = (i, j) => (i < C && j < R ? g[j * C + i] : ''), hard = (n) => n[0] === 'c' && (n[1] === 'r' || n[1] === 'u');
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const n = at(i, j); if (!n || hard(n)) continue; if (at(i + 1, j) === n) add('link.' + n, X(i) + c / 2, Y(j), k); if (at(i, j + 1) === n) add('link.' + n, X(i), Y(j) + c / 2, k, 1, { a: Math.PI / 2 }); }
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const n = at(i, j); if (!n) continue; const it = add(hard(n) ? n : 'food.' + n, X(i), Y(j), k, 1, n === 'crust' ? { tint } : {}); if (!hard(n) && j === 9) { it.s += '.pop'; it.glow = 0.5; pops.push(it); } }
    const f = [['chili', 0], ['corn', 1]]; f.forEach(([n, d]) => { add('ghost', X(2), Y(p ? 3 + d : 4 + d), k, 1, { tint: rgb(FOOD[n].color), al: 0.55 }); falling.push([add('food.' + n, X(2), Y(d), k), w, d]); });
    const nk = up ? (p ? 0.5 : 1) : 0.9, nx = up ? (p ? W - 330 : W - 120) : p ? W - 510 : 510, ny = up ? (p ? 330 : w.y + 140) : 740; add('nextbox', nx, ny, nk, 1); ['berry', 'donut', 'pea', 'pea'].forEach((n, i) => add('food.' + n, nx, ny + (i - 1.5) * 58 * nk + (i < 2 ? -6 : 6) * nk, 0.86 * nk, 1));
  });
  const B = up ? [{ x: 150, y: 330, k: 0.82 }, { x: 420, y: 330, k: 0.82 }] : [{ x: 640, y: 420, k: 0.94 }, { x: 960, y: 420, k: 0.94 }], u = o.u || 1.2;
  B.forEach((q, p) => { add('frame.back', q.x, q.y, q.k, 0); add('frame', q.x, q.y, q.k, 3, { tint: rgb(p ? [255, 214, 190] : [206, 240, 236]) }); for (let i = 0; i < 2; i++) add(i < 2 - p ? 'pip.won' : 'pip', q.x + (i - 0.5) * 52, q.y + 205 * q.k, 0.9); });
  const lo = B[1], floor = lo.y + 145 * lo.k, figures = [{ id: b, x: lo.x, y: floor, face: -1, pose: o.fill > 0.7 ? 'sunk' : 'dunked', poseT: 1.4, look: -1, mood: '', scale: u * B[1].k, player: 1 }, { id: a, x: lo.x, y: lo.y - 160 * lo.k, face: 1, pose: 'push', poseT: 0.8, look: 0.4, mood: '', scale: u * B[0].k, player: 0 }];
  if (o.box) { figures[1].x = B[0].x; figures[1].y = floor; figures[1].pose = 'box'; figures[0].pose = 'box'; }
  const grid = (cx, cy) => ({ cols: cx, rows: cy, data: new Uint8Array(cx * cy), version: 0 }), w0 = wells[0], w1 = wells[1];
  const fluids = [{ x: w0.x, y: w0.y, w: C * w0.c, h: R * w0.c, ...grid(48, 96), color: ANIMALS[a].poo.color, skin: o.skin ?? 0.35, layer: 2, fill: 0.34, pour: 0 }, { x: w1.x, y: w1.y, w: C * w1.c, h: R * w1.c, ...grid(48, 96), color: ANIMALS[b].poo.color, skin: 0, layer: 2, fill: 0.10, pour: 0.42 },
    { x: lo.x - 125 * lo.k, y: lo.y - 145 * lo.k, w: 250 * lo.k, h: 290 * lo.k, ...grid(40, 46), color: ANIMALS[a].poo.color, skin: 0, layer: 2, fill: o.fill ?? 0.36, pour: o.box ? 0 : 0.5 }];
  if (o.four) { const q = B[0]; fluids.push({ x: q.x - 125 * q.k, y: q.y - 145 * q.k, w: 250 * q.k, h: 290 * q.k, ...grid(40, 46), color: ANIMALS[b].poo.color, skin: 1, layer: 2, fill: 0.3, pour: 0 }); }
  const S = { W, H, theme, cam: { x: W / 2, y: H / 2, zoom: 1 }, items, itemN: items.length, fx: { bands: [], dots: { n: 0, xy: new Float32Array(2) }, parts: [], partN: 0, texts: [] }, figures, fluids, wells,
    /** a new shape of the liquid: a surface that sloshes, one stream, and a few lumps */
    tick(t, dt = 1 / 60) {
      for (const f of figures) f.poseT += dt; for (const [it, w, d] of falling) it.y = w.y + (0.5 + d + (t * 0.8) % 2) * w.c; for (const p of pops) p.glow = 0.4 + 0.4 * Math.sin(t * 9);
      for (const q of fluids) { const { cols: c, rows: r, data: D } = q, s = r * (1 - q.fill); for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) {
        const top = s + (Math.sin(i * 0.22 + t * 2.1) * 1.1 + Math.sin(i * 0.09 - t * 1.3) * 1.6) * (1 - q.skin) + Math.sin(i * 0.5) * 0.35; let v = 0.5 + (j + 0.5 - top) * 0.42;
        if (q.pour) { const x = c * q.pour + Math.sin(j * 0.16 - t * 5) * 0.7, w = 2.1 + 0.5 * Math.sin(j * 0.5 - t * 9); v = Math.max(v, 0.5 + (w - Math.abs(i + 0.5 - x)) * 0.36, 0.5 + (4.4 - Math.hypot(i + 0.5 - x, (j + 0.5 - top) * 1.4)) * 0.3); }
        if (q.skin < 0.5) for (let m = 0; m < 2; m++) v = Math.max(v, 0.5 + (1.9 - Math.hypot(i - c * (0.75 - m * 0.5), j - s * (0.55 + 0.35 * m))) * 0.34); D[j * c + i] = Math.max(0, Math.min(255, v * 255)); } q.version++; }
    } };
  S.tick(0, 0); return S;
}
