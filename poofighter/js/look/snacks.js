// The thirteen foods and the kinds of poo as little clay sculptures, about 44 units across, and the
// sprites baked from them. js/art/food.js draws the sprites, or its own flat drawings until they are here.
import { C, getOven, copyOf } from './clay.js';
import { FOODS } from '../core/catalog.js';
const EN = { mat: 3 }, en = (o) => ({ mat: 3, ...o });
const S = Math.sin, K = Math.cos, D = Math.PI / 180;
const BUN = [204, 138, 76], CREAM = [250, 240, 222], KERNEL = [250, 196, 48];

function cob(k, col, leaf) {
  k.on([0, 0, 0], [0, 0, -28]);
  k.ball([0, 3, 0], [8.6, 17, 8.6], col, EN);
  for (let y = -12; y < 19; y += 4.3) for (let a = -2; a <= 2; a++) { const r = 8.7 * Math.sqrt(Math.max(0.05, 1 - ((y - 3) / 17.6) ** 2)), t = (a + ((Math.round(y / 4.3) & 1) ? 0.25 : -0.25)) * 34 * D; k.ball([S(t) * r, y, K(t) * r], [2.6, 2.3, 2.2], col, en({ k: 0.5 })); }
  if (leaf) for (const s of [-1, 1]) k.coil([s * 2, -19, 3], [s * 15, -12, 5], [s * 11.5, 8, 2], 5.4, 1.6, leaf, { k: 3 }).coil([0, -19, 5], [s * 6, -14, 9], [s * 5, -3, 8], 4, 1.4, leaf, { k: 2 });
  k.ball([0, -19, 0], [4, 4, 4], leaf || C.leaf, { k: 2 }); k.on();
}
const FOOD = {
  carrot(k) {
    k.on([0, 0, 0], [0, 0, -32]);
    for (const a of [-30, 0, 30]) k.coil([0, 8, -1], [S(a * D) * 7, 15, 0], [S(a * D) * 13, 22 - Math.abs(a) * 0.1, 1], 2.6, 4, C.leaf, { k: 1.5 });
    k.coil([0, 6, 0], [0, -6, 1], [0.6, -21, 0], 9.6, 1.8, C.orange, { k: 2 }).ball([0, 8, 0], [9.6, 4.6, 9], C.orange, { k: 3 });
    for (const [x, y, w] of [[-3, 4, 5], [4, -2, 4], [-2, -9, 3.4]]) k.rod([x - w, y, 8.4 - Math.abs(y) * 0.15], [x + w * 0.4, y - 0.6, 9.6 - Math.abs(y) * 0.2], 0.8, 0.8, C.orange, { cut: 1, k: 1.2 });
    k.on();
  },
  banana(k) {
    k.coil([-17, 14, 0], [-14, -12, 3], [17, -11, 0], 5, 5, C.gold, { k: 2 }).coil([-14, 2, 1], [-8, -11, 3], [6, -12, 1], 7.4, 7, C.gold, { k: 5 });
    k.coil([-14, 6, 7], [-9, -7, 10], [10, -9.6, 6], 0.7, 0.7, C.gold, { cut: 1, k: 2 });
    k.rod([-17.4, 15, 0], [-18.4, 21, 0], 3, 2.6, C.wal, { k: 1.5 }).ball([19.6, -11, 0], [2.6, 3, 2.8], C.choc, { k: 1 });
  },
  corn(k) {   // a corn dog
    k.on([0, 0, 0], [0, 0, -30]);
    k.rod([0, -10, 0], [0, -24, 0], 2.2, 2.2, C.oat).rod([0, -4, 0], [0, 13, 0], 9.2, 9.2, BUN, { k: 1 });
    const P = []; for (let i = 0; i < 7; i++) P.push([i % 2 ? 6 : -6, 17 - i * 4.4, 9.4 - (i === 0 ? 4 : 0)]); k.rope(P, 1.8, C.gold, EN); k.on();
  },
  icecream(k) {
    k.coil([0, -2, 0], [0, -12, 0], [0, -22, 0], 9, 1.4, C.caramel); for (const s of [-1, 1]) for (const y of [-6, -12]) k.rod([s * 6, y + 3, 6.6 + y * 0.15], [-s * 4, y - 5, 6 + y * 0.12], 0.6, 0.6, C.caramel, { cut: 1, k: 1.2 });
    k.disc([0, 0.4, 0], 12, 2.6, 2.4, C.caramel, { rot: [90, 0, 0], k: 1 });
    k.ring([0, 4.4, 0], 6.6, 5, CREAM, en({ rot: [84, 0, 5], k: 1 })).ring([0.4, 11, 0], 4.4, 4.2, CREAM, en({ rot: [84, 0, -4], k: 1.4 })).coil([-2.6, 15, 2], [1, 20, 2], [5, 21.6, 1], 4, 1, CREAM, en({ k: 2 }));
    k.coil([-9, 5, 8], [0, 1.4, 14], [9, 6, 7], 0.6, 0.6, CREAM, { cut: 1, k: 1.6, mat: 3 }).ball([-6.6, 18, 5], 4.4, C.pink, EN);
  },
  donut(k) {
    k.on([0, 0, 0], [-24, 8, 0]); k.ring([0, 0, 0], 12.4, 8, BUN).ring([0, 0.4, 2.2], 12.4, 7, C.pink, EN);
    for (let i = 0; i < 9; i++) { const a = i * 40 * D + 0.3; k.ball([K(a) * 18.6, S(a) * 18.6, 2.4], [3.2, 3.2, 3.4], C.pink, en({ k: 3 })); }
    const cs = [C.white, C.gold, C.mint, C.teal, C.plum]; for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 9 + (i % 3) * 3.4, b = i * 1.9, z = 2.2 + Math.sqrt(Math.max(0, 49 - (r - 12.4) ** 2)); k.rod([K(a) * r - K(b) * 1.8, S(a) * r - S(b) * 1.8, z], [K(a) * r + K(b) * 1.8, S(a) * r + S(b) * 1.8, z], 1.15, 1.15, cs[i % 5], EN); } k.on();
  },
  burrito(k) {
    k.on([0, 0, 0], [0, 12, 26]);
    for (const [x, y, z, r, c] of [[14, 6, 2, 5, C.leaf], [16, 0, 4, 4.6, C.red], [14, -6, 2, 4.8, C.choc], [18, 4, -2, 4, C.gold], [18, -4, 0, 4, C.leaf], [15, 1, 7, 3.4, C.gold]]) k.ball([x, y, z], r, c, { k: 0.6 });
    k.rod([-13, 0, 0], [9, 0, 0], 10, 10.4, [238, 212, 160], { k: 2 }).coil([-4, 9, 5], [3, 1, 12], [10, -8, 6], 0.9, 0.9, [238, 212, 160], { cut: 1, k: 2.6 });
    for (const [x, y] of [[0, -4], [6, 4], [3, 8], [9, -1]]) k.ball([x, y, 9.6 - Math.abs(y) * 0.3], [2.2, 1.6, 1], C.caramel, { k: 1 });
    k.disc([-12.6, 0, 0], 11.6, 8.6, 4, C.chrome, en({ rot: [0, 90, 0], k: 0.4 })); for (const x of [-15, -10]) k.rod([x, 9, 7], [x + 2, -8, 8], 0.7, 0.7, C.chrome, { cut: 1, k: 2, mat: 3 });
    k.on();
  },
  goo(k) {   // it is looking at you
    k.ball([0, -8, 0], [19, 9, 12], C.lime, EN).ball([-7, 1, 0], [10, 10, 10], C.lime, en({ k: 6 })).ball([7, 2, 0], [11, 12, 10], C.lime, en({ k: 6 }));
    for (const [x, q] of [[-15, 3.6], [-6, 4.4], [5, 3.4], [15, 4]]) k.ball([x, -14, 5], [q, 4, q], C.lime, en({ k: 3 }));
    k.on([-9, 12, 0], [0, 0, 28]); k.rod([0, -6, 0], [0, 7, 0], 2.6, 2.4, CREAM, EN); for (const s of [-1, 1]) k.ball([s * 2.4, 9, 0], 3, CREAM, en({ k: 1 })); k.on();
    k.ball([4, 3, 9], [7.4, 7.6, 5], C.white, EN).coil([-8, -8.4, 11.6], [0, -5, 13.6], [9, -9, 11.4], 1.1, 1.1, C.ink).ball([-13, -3, 8], 1.8, C.leaf, EN).ball([13, -9, 9.6], 2, C.leaf, EN);
  },
  chili(k) {   // a ghost pepper, so: a ghost
    k.coil([1, 6, 0], [3, -8, 1], [-11, -21, 0], 13, 1.8, C.red, en({ k: 3 })).ball([0.5, 6, 0], [13.4, 10, 11], C.red, en({ k: 4 }));
    k.ball([1, 14, 0], [11, 4, 9.6], C.leaf, { k: 1 }); for (const x of [-7, 0.6, 8]) k.ball([x, 11, 7.6 - Math.abs(x) * 0.3], [3, 4, 2.6], C.leaf, { k: 2 }); k.coil([1, 15, 0], [1, 21, 0], [7, 22.4, 0], 2.6, 2, C.leaf, { k: 2 });
    k.ball([-3, 2.6, 11.6], [2.5, 3.6, 2.4], C.ink, EN).ball([6, 2.6, 11.6], [2.5, 3.6, 2.4], C.ink, EN).ball([1.4, -5.4, 11], [2.4, 3.2, 2.6], C.ink, EN);
  },
  slushie(k) {
    k.rod([5, 8, -2], [10, 24, -2], 2, 2, C.pink, EN).ball([0, 8, 0], [12.6, 11, 11], [88, 176, 236], EN); for (const [x, y, z] of [[-6, 14, 5], [2, 17, 4], [7, 12, 6], [-2, 12, 9]]) k.ball([x, y, z], [4.4, 3.6, 4], [120, 196, 242], en({ k: 2 }));
    k.coil([0, 4, 0], [0, -8, 0], [0, -17, 0], 12, 8.6, C.white, EN).disc([0, -21, 0], 9, 3, 2, C.white, en({ rot: [90, 0, 0], k: 2 })).ring([0, 7, 0], 12.6, 2.6, C.white, en({ rot: [84, 0, 0] }));
    k.disc([0, -7.6, 0], 12, 5, 2, [38, 120, 214], en({ rot: [90, 0, 0], k: 0.6 })).ball([0, -7.6, 11.6], [4.4, 4.4, 1.6], C.white, EN);
  },
  cheese(k) {
    k.on([0, 0, 0], [28, 0, 0]); k.disc([0, 0, 0], 20.6, 8, 3.4, C.gold, { rot: [90, 0, 0] });
    for (const [x, y, z, r] of [[-9, 8, 5, 4.4], [7, 8, -5, 3.8], [6, 8.4, 9, 2.8], [-12, -1, 17, 4], [3, -3, 20.6, 4.4], [13, 1, 15.6, 3.2]]) k.ball([x, y, z], r, [214, 140, 30], { cut: 1, k: 1 }); k.on();
  },
  beans(k) {
    k.rod([10, 12, -3], [18, 23, -3], 1.6, 1.8, C.chrome, EN).ball([19, 23, -3], [3.6, 4.6, 2], C.chrome, en({ k: 1 }));
    k.on([0, -1, 0], [24, 0, 0]); k.disc([0, 0, 0], 13.4, 18, 1.6, C.chrome, en({ rot: [90, 0, 0] })).disc([0, -1, 0], 14, 11.4, 1.2, C.teal, { rot: [90, 0, 0] }).disc([0, 19, 0], 11.6, 4, 1, C.cocoa, { cut: 1, k: 0.6, rot: [90, 0, 0] }).ring([0, 17.6, 0], 12.8, 1.4, C.chrome, en({ rot: [90, 0, 0] }));
    for (const [x, z, r] of [[-6, 1, 20], [3, -4, -30], [5, 5, 60], [-2, 6, 0], [-3, -6, 40]]) k.ball([x, 16.6, z], [4.4, 3, 3], [168, 84, 44], en({ rot: [0, r, 0] }));
    k.ball([0, -1, 12.6], [8.4, 7.4, 3], CREAM, { k: 0.4 }).coil([-4, 0.8, 15.4], [0, -3.4, 16.4], [4, 0.6, 15.4], 2.4, 2.4, [168, 84, 44], EN); k.on();
  },
  gold(k) { cob(k, [255, 200, 40], C.gold); },
  tp(k) {
    k.on([0, 0, 0], [32, 0, 0]); k.disc([0, 0, 0], 18, 11, 3.6, C.paper, { rot: [90, 0, 0] }).disc([0, 12, 0], 6, 9, 1, C.caramel, { cut: 1, k: 1, rot: [90, 0, 0] }).ring([0, 10.4, 0], 6.2, 1.3, C.caramel, { rot: [90, 0, 0] }).ring([0, 11.4, 0], 11.6, 0.6, C.paper, { cut: 1, k: 1.4, rot: [90, 0, 0] }); k.on();
    k.box([10, -12, 14], [7, 10, 1.3], 1, C.paper, { rot: [6, 14, 0], k: 1.4 }); for (let j = -4; j < 5; j++) k.ball([10 + j * 1.6, -10, 15.6 - j * 0.4], [0.5, 0.6, 1], C.oat, { cut: 1, k: 0.3 });
  },
};

/* poo: `c` its colour, 0..255 */
const POO = {
  pellets(k, c) { for (const [x, y, z, r] of [[-12, -11, 0, 7], [3, -13, 3, 7.2], [15, -8, 0, 6.2], [-4, -1, 5, 7.2], [9, 4, 2, 6.4], [-14, 4, 0, 6], [0, 13, 1, 6.2]]) k.ball([x, y, z], [r, r * 0.93, r], c, EN); },
  log(k, c) { k.on([0, 0, 0], [0, 0, 28]); k.coil([-14, 0, 0], [0, 2, 2], [14, -0.6, 0], 8, 7.4, c, en({ k: 1 })); for (const [x, r] of [[-15, 8.6], [-5, 9.2], [6, 8.8], [15, 7.4]]) k.ball([x, 0.6, 1], [7, r, r], c, en({ k: 4 })); k.on(); },
  softserve(k, c) { k.ring([0, -12, 0], 11, 6.6, c, en({ rot: [84, 0, 4], k: 1 })).ball([0, -12, 0], [11, 5, 9], c, en({ k: 4 })).ring([0.4, -3, 0], 7.6, 5.8, c, en({ rot: [84, 0, -5], k: 1.2 })).ring([0, 5, 0], 4.2, 5, c, en({ rot: [84, 0, 5], k: 1.4 })).coil([-2, 9, 1], [-1, 18, 1], [6, 20.6, 0], 5, 1, c, en({ k: 2 })); },
  mush(k, c) { k.ball([0, -9, 0], [20, 8, 12], c, EN); for (const [x, y, z, r] of [[-10, -5, 4, 8], [2, -2, 3, 9], [11, -6, 3, 7.6], [-18, -12, 2, 4], [18, -12, 3, 4.4]]) k.ball([x, y, z], [r, r * 0.8, r], c, en({ k: 5 })); for (const [x, y, r] of [[1, 13, 3.8], [-13, 9, 2.6], [12, 9, 2.2]]) k.ball([x, y, 2], r, c, EN); k.ball([5, -4, 12], 1.6, c, { cut: 1, k: 1.6, mat: 3 }); },
  squirts(k, c) { for (const [x, y, r, a] of [[-9, -5, 8.6, 16], [9, -10, 7.4, 4], [5, 10, 6, 24]]) { k.on([x, y, 0], [0, 0, a]); k.ball([0, 0, 0], r, c, EN).coil([0, 0, 0], [0, r * 0.9, 0], [r * 0.1, r * 1.95, 0], r * 0.86, r * 0.1, c, en({ k: r * 0.3 })); k.on(); } },
  boulder(k, c) { k.ball([0, 0, 0], [19, 18, 15], c, { k: 2 }); for (const [x, y, z, r] of [[-9, 8, 6, 9], [9, 7, 5, 9], [-8, -8, 7, 10], [9, -8, 6, 9.6], [0, 0, 9, 9]]) k.ball([x, y, z], r, c, { k: 5 }); k.coil([3, 15, 11], [7, 5, 17], [0, 0, 18], 0.9, 0.9, c, { cut: 1, k: 2 }).coil([13, -2, 13], [4, -7, 18], [7, -14, 12], 0.9, 0.9, c, { cut: 1, k: 2 }); },
  cube(k, c) { k.on([0, 0, 0], [-14, 18, 4]); k.box([0, 0, 0], [15.6, 15.6, 15.6], 5, c, {}); k.on(); },
  gas(k, c) {   // a guilty little cloud
    for (const [x, y, z, r] of [[-11, -5, 0, 10], [11, -6, 0, 10], [0, 5, 0, 12.4], [0, -8, 2, 10], [-8, 5, -2, 7], [9, 5, -2, 7]]) k.ball([x, y, z], r, c, { k: 3 });
    for (const s of [-1, 1]) k.rod([s * 6 - 2, 1, 12], [s * 6 + 2, 1, 12], 1.2, 1.2, C.ink); k.coil([-3.4, -8, 11.6], [0, -4.6, 13], [3.4, -8, 11.6], 1.1, 1.1, C.ink);
  },
};
POO.mega = POO.boulder;

/* ------------------------------------------------------------------ sprites */
const CELL = 64, BIG = 176 / 57, SMALL = 64 / 57, TURNS = 8;
const big = {}, small = {}, poos = {};   // id -> { cv, x, y } cells of an atlas
const state = { ready: false };
export const snacks = state;
const LAMP = { key: [2.15, 1.95, 1.7], sky: [0.50, 0.50, 0.56], ground: [0.40, 0.32, 0.30], ao: 11 };
const pooKey = (id, rgb) => id + '|' + rgb.map((v) => Math.round(v * 40)).join(',');
/** the catalogue's colours are what the wet matter looks like in the thick of it: a dry lump under this light needs a little more */
const pooClay = (rgb) => rgb.map((v) => Math.min(255, 255 * (0.035 + v * 0.86)));

function atlas(oven, items, cols, px, ss) {
  const rows = Math.ceil(items.length / cols), scene = { ...LAMP, w: cols * CELL, h: rows * CELL, px, ss, objs: items.map((it, i) => ({ build: it.build, at: [(i % cols + 0.5) * CELL, (Math.floor(i / cols) + 0.5) * CELL, 0], rot: it.rot, seed: it.seed, cell: 17, lump: 0.8 })) };
  return { bake: () => oven.bake(scene), at: items.map((it, i) => [(i % cols) * CELL * px, Math.floor(i / cols) * CELL * px, CELL * px]) };
}
let begun = null;
/** Bakes everything the menus and the arena need. Resolves to true when the sprites can be used. */
export function bakeSnacks() {
  return begun || (begun = (async () => {
    const oven = getOven(); if (!(await oven.ready)) return false;
    const t0 = performance.now(), ids = Object.keys(FOOD), seed = (i) => 2.3 + i * 1.9;
    let a = atlas(oven, ids.map((id, i) => ({ build: FOOD[id], seed: seed(i) })), 5, BIG, 3), cv = await oven.take(a.bake); if (!cv) return false; const cb = cv; ids.forEach((id, i) => { big[id] = { cv: cb, r: a.at[i] }; });
    // the same, small, in eight turns: food tumbles as it falls, and the light must not tumble with it
    const list = []; ids.forEach((id, i) => { for (let t = 0; t < TURNS; t++) list.push({ build: FOOD[id], seed: seed(i), rot: [0, 0, -t * 360 / TURNS] }); });
    a = atlas(oven, list, TURNS * 2, SMALL, 3); cv = await oven.take(a.bake); if (!cv) return false; const cs = cv; ids.forEach((id, i) => { small[id] = a.at.slice(i * TURNS, (i + 1) * TURNS).map((r) => ({ cv: cs, r })); });
    const kinds = new Map(); for (const f of FOODS) if (f.poo) kinds.set(pooKey(f.poo, f.color), [f.poo, f.color]);
    const ps = [...kinds]; a = atlas(oven, ps.map(([, [id, col]], i) => ({ build: (k) => POO[id](k, pooClay(col)), seed: 1.7 + i })), 5, BIG, 3); cv = await oven.take(a.bake); if (!cv) return false; const cp = cv; ps.forEach(([key], i) => { poos[key] = { cv: cp, r: a.at[i] }; });
    state.ready = true; state.ms = Math.round(performance.now() - t0); state.shaderMs = Math.round(oven.ms);
    oven.slow = !document.hidden && state.ms > 7000;   // a very modest graphics card: rooms get one sample a pixel instead of four (stills.js measures again, on a room)
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('pf-look'));
    return true;
  })().catch((err) => { console.warn('[look] snacks', err); return false; }));
}
const put = (c, s, k) => { const w = CELL * k; c.drawImage(s.cv, s.r[0], s.r[1], s.r[2], s.r[2], -w / 2, -w / 2, w, w); };

/** Draws food `id` at 0, 0 in a context already scaled to units; rot is still to do. false: not baked. */
export function snackSprite(c, id, rot, dense) {
  if (!state.ready || !Object.hasOwn(big, id)) return false;
  if (dense) { c.rotate(rot); put(c, big[id], 1); return true; }
  const step = Math.PI * 2 / TURNS, t = Math.round(rot / step); c.rotate(rot - t * step); put(c, small[id][((t % TURNS) + TURNS) % TURNS], 1); c.rotate(t * step); return true;
}
/** One kind of poo in any colour; a colour nobody asked for before is baked on the spot. */
export function pooSprite(c, id, rgb) {
  if (!state.ready || !Object.hasOwn(POO, id)) return false;
  const key = pooKey(id, rgb);
  if (!poos[key]) { const a = atlas(getOven(), [{ build: (k) => POO[id](k, pooClay(rgb)), seed: 3.1 }], 1, BIG, 3), cv = a.bake(); if (!cv) return false; poos[key] = { cv: copyOf(cv), r: a.at[0] }; }
  put(c, poos[key], 1); return true;
}
