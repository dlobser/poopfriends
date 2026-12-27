// The four places as endless corridors. Each is four lit pictures that join end to end sideways:
//   wall   the far wall (or the hills), well out of focus            mid    what stands along it, a little out of focus, clear between
//   floor  the three lanes from above, sharp                          front  what goes by under our noses, a blur, clear between
// The floor is modelled lying flat and looked at from TILT degrees above, so its ridges and kerbs catch the light as the things standing on it do.
import { C, EN, en, solid } from './clay.js';
import { S, K, D, hash, dreamy, pipe, lamp, bulb, bottle, shelf, frame, towel, paper, cupboard, stove, pot, fridge, curtain, pan, tree, flower, wheel } from './props.js';
import { TILT } from './things.js';
import { THEMES } from '../core/catalog.js';

const PAD = 160;
/** objs: { build, at (y down), ... } anywhere; whatever crosses an end is put at the other end as well */
function pic(W, h, px, blur, haze, objs, more = {}) {
  const out = []; let i = 0;
  for (const o of objs) { const s = solid(o.build, o.at, { cell: 34, lump: 0.8, seed: (i++ * 1.37) % 19 + 0.5, ...o }); let x0 = 1e9, x1 = -1e9; for (let j = 0; j < s.n; j++) { const b = s.B, r = Math.hypot(b[j * 6 + 3], b[j * 6 + 4], b[j * 6 + 5]), x = s.R[0] * b[j * 6] + s.R[1] * b[j * 6 + 1] + s.R[2] * b[j * 6 + 2]; x0 = Math.min(x0, (x - r) * s.s); x1 = Math.max(x1, (x + r) * s.s); }
    for (const d of o.once ? [0] : [0, -W, W]) if (o.at[0] + d + x1 > -60 && o.at[0] + d + x0 < W + PAD + 60) out.push({ ...s, at: [o.at[0] + d, o.at[1], o.at[2] || 0] }); }
  const lamps = []; for (const l of more.lamps || []) for (const d of [0, -W, W]) if (l.at[0] + d > -200 && l.at[0] + d < W + PAD + 200) lamps.push({ ...l, at: [l.at[0] + d, l.at[1], l.at[2]] });
  return { w: W, h, px, ss: 2, pad: PAD, blur, haze, objs: out, ao: 16, key: [0.98, 0.9, 0.8], sky: [0.52, 0.55, 0.60], ground: [0.42, 0.33, 0.32], ...more, lamps };
}
const tone = (c, q) => c.map((v) => Math.max(0, Math.min(255, v * q)));
const mirror = (hr) => (r) => (k) => k.disc([0, 0, 4], r, 8, 5, hr, EN).disc([0, 0, 10], r - 14, 5, 3, [170, 214, 214], EN).coil([-r * 0.5, r * 0.1, 16], [-r * 0.45, r * 0.5, 16], [-r * 0.05, r * 0.56, 16], 3, 6, C.white, EN);
const plant = (col, leaf) => (k) => { k.coil([0, 60, 0], [0, 40, 0], [0, 10, 0], 40, 30, col, EN).box([0, -40, 0], [80, 42, 80], 1, col, { cut: 1, mat: 3 }).box([0, 140, 0], [80, 64, 80], 1, col, { cut: 1, mat: 3 }).ball([0, 74, 0], [36, 8, 30], C.choc); for (let i = 0; i < 7; i++) { const a = (i - 3) * 24 * D, l = 130 - Math.abs(i - 3) * 12; k.coil([0, 74, 0], [S(a) * l * 0.4, 74 + l * 0.8, 6], [S(a) * l, 74 + K(a) * l, 10], 7, 12, i % 2 ? leaf : C.leaf, { k: 2 }).ball([S(a) * l, 74 + K(a) * l, 10], [17, 34, 7], i % 2 ? leaf : C.leaf, { k: 6, rot: [0, 0, -a / D] }); } };
const linen = (cols) => (k) => cols.forEach((c, i) => k.box([i % 2 ? 4 : -2, 16 + i * 30, 0], [78 - i * 5, 15, 40], 12, c, { k: 1 }));
const jars = (cols) => (k) => cols.forEach(([x, w, h, c]) => { k.disc([x, h / 2, 0], w, h / 2, 9, c, en({ rot: [90, 0, 0] })).disc([x, h + 5, 0], w * 0.8, 7, 4, C.choc, { rot: [90, 0, 0] }); });
/** a closed cubicle door: this one is taken as well */
const cubicle = (c, w = 170, h = 300) => (k) => { k.box([0, h / 2 + 22, 0], [w / 2, h / 2, 14], 8, c, EN); for (const y of [0.3, 0.72]) k.box([0, 22 + h * y, 14], [w / 2 - 26, h * 0.18, 5], 10, tone(c, 1.14), en({ k: 1 })); k.ball([w / 2 - 20, h * 0.5 + 22, 20], 9, C.gold, EN).box([w / 2 - 34, h * 0.62 + 22, 18], [16, 8, 4], 4, C.red, EN); };
const stool = (c) => (k) => { for (const x of [-34, 34]) k.coil([x * 0.7, 96, 0], [x * 0.9, 50, 0], [x, 2, 0], 7, 8, C.wal, { k: 1 }); k.rod([-28, 44, 0], [28, 44, 0], 5, 5, C.wal).disc([0, 104, 0], 48, 12, 8, c, en({ rot: [90, 0, 0] })); };
const basket = (c) => (k) => { k.coil([0, 86, 0], [0, 46, 0], [0, 14, 0], 54, 44, C.caramel, {}).box([0, -40, 0], [90, 42, 90], 1, C.caramel, { cut: 1 }).box([0, 152, 0], [90, 60, 90], 1, C.caramel, { cut: 1 }); for (const y of [22, 46, 70]) k.ring([0, y, 0], 47 + y * 0.09, 4, C.wal, { rot: [90, 0, 0] }); c.forEach((q, i) => k.ball([-26 + i * 26, 98, 6], [26, 20, 26], q, { k: 4 })); };
const shroom = (list) => (k) => { for (const [x, h, r, c] of list) { k.coil([x, 0, 0], [x + 3, h * 0.5, 0], [x, h, 0], r * 0.28, r * 0.22, C.bone).ball([x, h + 4, 0], [r, r * 0.62, r * 0.7], c, en({ k: 1 })); for (const [a, b, q] of [[-0.4, 0.3, 0.18], [0.35, 0.2, 0.14], [0, 0.45, 0.12]]) k.ball([x + a * r, h + 4 + b * r, r * 0.55], [r * q, r * q * 0.8, 4], C.white, EN); } };
const bush = (n, t, a, b, fl) => (k) => { for (let j = 0; j < 7; j++) k.ball([-n + j * n / 3, t * (0.5 + 0.4 * hash(n + j)), 10 * S(j * 2)], [n * 0.52, t * 0.46, 40], j % 3 ? a : b, { k: 10 }); if (fl) for (let j = 0; j < 6; j++) k.ball([-n * 0.7 + j * n * 0.28, t * (0.35 + 0.5 * hash(n + j * 5)), 50], 9, j % 2 ? fl : C.white, {}); };
const grass = (i, c1, c2) => (k) => { for (let j = 0; j < 7; j++) { const a = (j - 3) * 15 * D, l = 44 + 30 * hash(i * 7 + j); k.coil([(j - 3) * 7, 0, 0], [(j - 3) * 8 + S(a) * l * 0.4, l * 0.6, 4], [(j - 3) * 9 + S(a) * l, l * K(a), 6], 7, 2.6, j & 1 ? c1 : c2, { k: 2 }); } };
const duck = (k) => { k.ball([0, 34, 0], [52, 34, 34], C.gold, EN).ball([34, 78, 0], [28, 27, 26], C.gold, en({ k: 4 })).coil([56, 74, 6], [70, 72, 6], [78, 76, 6], 9, 5, C.orange, EN).coil([-40, 40, 0], [-60, 56, 0], [-62, 72, 0], 14, 5, C.gold, en({ k: 6 })); };

/* ------------------------------------------------------------------ the floor */
const FW = 1440, DEEP = 110, UPB = 36, LOW = 64, SN = Math.sin(TILT * D), EDGE = [-1.5, -0.5, 0.5, 1.5].map((q) => q * DEEP * SN), MIDY = UPB - EDGE[0], FH = MIDY + EDGE[3] + LOW;
/** o: { a, b: the two tones of the outer lanes, m, n: of the middle one, ridge, rm: its glaze, back, front: the kerbs, deep: what is beyond the near kerb, n: tiles to a turn, gap } */
function floor(o, light) {
  const N = o.tiles || 16, w = FW / N, flat = { rot: [TILT, 0, 0], once: 1 }, obj = [], at = [0, MIDY, 0], X0 = -1, X1 = Math.ceil((FW + PAD) / w) + 1;
  for (let l = 0; l < 3; l++) obj.push({ ...flat, at, seed: 1.7 + l, cell: 30, lump: o.lump ?? 0.6, build: (k) => { const z = (l - 1) * DEEP; k.box([FW / 2, -12, z], [FW, 8, DEEP / 2], 2, tone(o.a, 0.6), {});
    for (let i = X0; i < X1; i++) { const u = ((i % N) + N) % N, h = hash(u * 7 + l * 31), c = tone(l === 1 ? (u & 1 ? o.m : o.n) : u & 1 ? o.a : o.b, 0.97 + 0.06 * h); if (o.tile) o.tile(k, (i + 0.5) * w, z, w, c, u, l); else k.box([(i + 0.5) * w, -5 + 0.8 * h, z], [w / 2 - (o.gap ?? 1.6), 5, DEEP / 2 - 2], o.round ?? 3.4, c, o.mat ? { mat: o.mat } : {}); } } });
  const long = (z, y, r, c, m, seed) => obj.push({ ...flat, at, seed, cell: 26, lump: 0.8, build: (k) => k.rod([-60, y, z], [FW + PAD + 60, y, z], r, r, c, m) });
  if (o.edge) o.edge(obj, flat, at); else for (const z of [-0.5, 0.5]) long(z * DEEP, 1, 6, o.ridge, o.rm || EN, 4 + z);
  obj.push({ ...flat, at, seed: 8, cell: 30, build: (k) => { k.box([FW / 2, 2, -DEEP * 1.5 - 24], [FW, 15, 24], 7, o.back, EN).box([FW / 2, -2, DEEP * 1.5 + 14], [FW, 12, 13], 7, o.front, EN).box([FW / 2, -44, DEEP * 1.5 + 90], [FW, 20, 80], 4, o.deep, {}); } });
  return { ...pic(FW, FH, 1.25, 0, [0, 0, 0, 0], obj, { ao: 12, key: [1.05, 0.96, 0.84], ...light }), rows: [0, ...EDGE.map((e) => MIDY + e), FH] };
}

const WW = 2400, WH = 560, MW = 1900, MH = 250, NW = 2100, NH = 130;
const hung = (x, y, col, cord = 300, z = 96) => ({ objs: [{ build: lamp(cord, col), at: [x, y, z], rot: [-24, 0, 0], lump: 0.5 }, { build: bulb, at: [x, y - 2, z], rot: [-24, 0, 0], lump: 0 }], lamp: { at: [x, y + 10, z + 30], color: [4.2, 3.2, 2.1], reach: 170 } });
const stand = (list, Y) => list.map(([build, x, s = 1, y = 0]) => ({ build, at: [x, Y - y, 10], s }));

const PLACE = {
  bathroom() {
    const H = WH, wall = [hung(520, 130, C.pink), hung(1690, 130, C.teal)], O = wall.flatMap((l) => l.objs), base = H;
    for (const [x, c] of [[250, [92, 172, 168]], [440, [214, 132, 146]], [630, [92, 172, 168]], [1480, [92, 172, 168]], [1670, [214, 132, 146]], [1860, [92, 172, 168]]]) O.push({ build: cubicle(c), at: [x, base, 10] });
    O.push({ build: frame(230, 230, 112, 13, C.plum), at: [1060, 300, 0] }, { build: mirror(C.gold)(74), at: [2180, 290, 0] }, { build: towel(C.pink, C.white), at: [1290, 330, 0], s: 0.9 }, { build: paper, at: [840, 390, 0], s: 0.9 }, { build: pipe([[-900, 60], [3400, 60]], 13, C.teal, C.white, H), at: [0, H, 14] }, { build: (k) => k.rod([-1400, 0, 0], [1700, 0, 0], 10, 10, C.white, { k: 1 }), at: [WW / 2, 460, 6] });
    const far = dreamy(230, 230, [[255, 214, 160], [250, 168, 150]], [[60, 230, 110, 80, [96, 170, 140]], [180, 236, 100, 70, [60, 140, 130]], [160, 64, 26, 26, [255, 246, 214], 0.3]], null, 0.5);
    const m = stand([[plant(C.plum, C.mint), 240, 1.1], [basket([C.white, C.mint, C.blush]), 620, 0.95], [stool(C.mint), 980, 1], [linen([C.white, C.mint, C.oat]), 985, 0.6, 112], [plant(C.gold, C.lime), 1360, 0.85], [cupboard(170, 120, C.oat, C.gold), 1660, 1], [bottle(24, 78, C.teal), 1630, 1, 118], [bottle(20, 62, C.plum), 1690, 1, 118]], MH);
    const f = stand([[duck, 300, 1], [bottle(34, 120, C.pink), 900, 0.8], [bottle(40, 100, C.mint), 975, 0.8], [plant(C.plum, C.leaf), 1560, 0.7]], NH);
    return { sky: THEMES.bathroom.sky, wall: pic(WW, H, 0.6, 5, [206, 220, 208, 0.34], O, { lamps: wall.map((l) => l.lamp), wall: { far, turn: WW, holes: [1060, 1060 + WW].map((x) => ({ x, y: 300, w: 230, h: 230, r: 112 })), colors: [[226, 220, 202], [216, 208, 190], [236, 200, 200], [196, 188, 170], [120, 184, 180], [104, 170, 168], [150, 202, 196], [70, 130, 130]], zones: [{ y0: -10, y1: 460, tw: 60, th: 60, gap: 4, r: 8, col: 0 }, { y0: 460, y1: H + 10, tw: 60, th: 60, gap: 4, r: 8, z: 2, col: 4 }] } }),
      mid: pic(MW, MH, 0.8, 2, [200, 214, 206, 0.26], m), front: pic(NW, NH, 0.5, 8, [70, 96, 100, 0.34], f),
      floor: floor({ a: [98, 156, 154], b: [88, 145, 144], m: [122, 178, 172], n: [112, 168, 163], ridge: [244, 238, 224], back: [214, 150, 158], front: [236, 226, 206], deep: [58, 88, 94] }) };
  },
  kitchen() {
    const H = WH, wall = [hung(420, 120, C.red), hung(1300, 110, C.teal), hung(2060, 120, C.gold)], O = wall.flatMap((l) => l.objs), B = H;
    O.push({ build: stove, at: [330, B, 10], s: 0.95 }, { build: pot, at: [290, B - 248, 30], s: 0.8 }, { build: fridge, at: [1340, B, 6], s: 0.72 }); for (const [x, c] of [[600, C.orange], [790, C.orange], [1580, [70, 160, 158]], [1770, [70, 160, 158]], [2200, C.orange]]) O.push({ build: cupboard(184, 180, c, C.gold), at: [x, B, 6] });
    for (const [x, w] of [[695, 200], [1675, 200], [2200, 108]]) O.push({ build: (k) => k.box([0, 0, 0], [w, 11, 50], 8, C.white, EN), at: [x, B - 188, 20] });
    O.push({ build: frame(250, 200, 30, 12, C.white), at: [960, 270, 0] }); for (const s of [-1, 1]) O.push({ build: curtain(s, C.pink), at: [960 + s * 78, 160, 6], s: 0.84 }); O.push({ build: (k) => k.rod([-160, 0, 0], [160, 0, 0], 7, 7, C.gold, EN), at: [960, 158, 30] });
    O.push({ build: (k) => k.rod([-190, 0, 0], [190, 0, 0], 7, 7, C.choc, EN), at: [1690, 170, 20] }); [[-140, 34, C.teal], [-50, 42, C.pink], [44, 30, C.gold], [126, 38, C.plum]].forEach(([x, r, c]) => O.push({ build: pan(r, c), at: [1690 + x, 172, 26], s: 0.8 }));
    O.push({ build: jars([[-90, 30, 66, C.pink], [-10, 26, 84, C.mint], [64, 32, 60, C.teal]]), at: [640, B - 198, 30], s: 0.8 }, { build: jars([[-90, 30, 66, C.gold], [-10, 26, 84, C.red], [64, 32, 60, C.white]]), at: [1700, B - 198, 30], s: 0.8 }, { build: shelf(260, C.wal), at: [2200, 250, 20] }, { build: jars([[-80, 26, 60, C.teal], [-14, 24, 76, C.gold], [54, 28, 54, C.pink]]), at: [2200, 242, 30], s: 0.9 });
    const far = dreamy(250, 200, [[128, 204, 220], [250, 232, 196]], [[50, 200, 110, 66, [110, 176, 96]], [200, 206, 100, 70, [150, 200, 96]], [190, 50, 38, 16, [255, 252, 244], 0.5]], null, 0.5);
    const m = stand([[stool(C.red), 260, 1.1], [stool(C.red), 420, 1.1], [basket([C.orange, C.lime, C.red]), 860, 1], [plant(C.teal, C.mint), 1240, 0.95], [jars([[-40, 44, 120, C.pink], [50, 36, 86, C.white]]), 1610, 0.9]], MH);
    const f = stand([[jars([[0, 40, 96, C.teal]]), 260, 1], [(k) => { for (const [x, y, r, c] of [[-40, 30, 34, C.orange], [26, 32, 36, C.lime], [-6, 82, 32, C.red]]) k.ball([x, y, 0], r, c, EN); }, 1040, 0.95], [pot, 1640, 0.8]], NH);
    return { sky: THEMES.kitchen.sky, wall: pic(WW, H, 0.6, 5, [244, 226, 190, 0.36], O, { sky: [0.56, 0.52, 0.48], lamps: wall.map((l) => l.lamp), wall: { far, turn: WW, holes: [960, 960 + WW].map((x) => ({ x, y: 270, w: 250, h: 200, r: 30 })), colors: [[240, 206, 128], [236, 196, 112], [246, 218, 156], [206, 164, 96], [240, 230, 208], [232, 220, 196], [236, 170, 120], [196, 180, 156]], zones: [{ y0: -10, y1: 330, tw: 150, th: 800, gap: 3, r: 4, bulge: 4, tilt: 2, col: 0 }, { y0: 330, y1: H + 10, tw: 60, th: 40, stagger: 0.5, gap: 4, r: 7, z: 2, col: 4 }] } }),
      mid: pic(MW, MH, 0.8, 2, [238, 220, 188, 0.28], m, { sky: [0.56, 0.52, 0.48] }), front: pic(NW, NH, 0.5, 8, [120, 70, 60, 0.32], f),
      floor: floor({ a: [190, 122, 84], b: [172, 104, 74], m: [214, 154, 108], n: [200, 138, 96], ridge: [252, 240, 214], back: [66, 150, 150], front: [240, 206, 128], deep: [104, 56, 50], tiles: 16, mat: 3 }) };
  },
  garden() {
    const H = WH, O = []; for (const [x, y, s, r] of [[330, 90, 0.9, 0], [1010, 150, 0.7, 1], [1560, 80, 1.1, 0], [2180, 150, 0.8, 1]]) O.push({ build: (k) => { for (const [a, b, q] of [[-62, 0, 32], [-20, 20, 44], [30, 14, 38], [70, -2, 26], [0, -8, 34], [r ? 104 : -98, -8, 20]]) k.ball([a, b, 0], [q, q * 0.9, 17], C.paper, { k: 9 }); }, at: [x, y, 0], s, cell: 40 });
    const hill = (x, w, h, c, z) => O.push({ build: (k) => k.ball([0, 0, 0], [w, h, 60], c, {}), at: [x, H + 60, z], cell: 60, lump: 3 });
    hill(200, 620, 350, [150, 196, 160], -120); hill(1300, 760, 400, [138, 190, 164], -130); hill(2130, 540, 320, [156, 202, 158], -110); hill(760, 460, 250, [128, 184, 118], -40); hill(1780, 560, 260, [120, 176, 112], -30);
    for (const [x, s, a] of [[330, 0.9, 0], [1120, 0.74, 1], [1640, 1, 0], [2250, 0.7, 1]]) O.push({ build: tree(C.wal, a ? [88, 156, 100] : [92, 158, 74], a ? [120, 176, 104] : [132, 184, 84]), at: [x, H, 40], s, cell: 26, lump: 2 });
    for (let i = 0; i < 8; i++) O.push({ build: bush(110, 90 + 50 * hash(i + 3), [92, 154, 84], [112, 172, 90], i % 3 === 1 ? C.pink : 0), at: [120 + i * 300, H, 20], cell: 24, lump: 4 });
    O.push({ build: (k) => { k.box([0, 90, 0], [130, 92, 40], 8, [206, 120, 110], {}).box([-52, 184, 0], [92, 12, 54], 8, C.plum, en({ rot: [0, 0, 32] })).box([52, 184, 0], [92, 12, 54], 8, C.plum, en({ rot: [0, 0, -32] })).box([20, 66, 42], [34, 66, 5], 6, C.white, EN).ball([44, 66, 48], 6, C.gold, EN); k.ball([20, 108, 47], [9, 9, 3], C.ink, EN); }, at: [740, H, 40], s: 1.1 });      // a shed. Somebody is in it
    const m = []; const fence = (x0, n) => { for (let i = 0; i < n; i++) m.push({ build: (k) => { const t = 100 + 10 * hash(i + x0); k.box([0, t / 2, 0], [21, t / 2, 7], 6, C.paper, { k: 2 }).box([0, t, 0], [14.8, 14.8, 7], 5, C.paper, { rot: [0, 0, 45], k: 4 }); }, at: [x0 + 34 + i * 62, MH, 0], cell: 28 }); for (const y of [32, 78]) m.push({ build: (k) => k.box([0, 0, 0], [n * 31 + 8, 9, 6], 5, C.bone, {}), at: [x0 + n * 31, MH - y, -10] }); };
    fence(100, 6); fence(1050, 5); for (let i = 0; i < 9; i++) m.push({ build: grass(i, [120, 180, 84], [92, 154, 76]), at: [60 + i * 208 + 50 * hash(i + 21), MH, 40], s: 0.9 }, { build: flower(60 + 40 * hash(i + 2), [C.pink, C.white, C.gold, C.plum, C.orange][i % 5]), at: [140 + i * 208 + 60 * hash(i + 5), MH, 60], s: 1.2 });
    const f = []; for (let i = 0; i < 6; i++) f.push({ build: grass(i + 40, [70, 126, 58], [54, 104, 54]), at: [120 + i * 350 + 90 * hash(i), NH, 10], s: 1.3 }); f.push(...stand([[flower(70, C.pink), 420, 1.5], [flower(60, C.gold), 1500, 1.5]], NH));
    const day = { key: [1.42, 1.3, 1.1], sky: [0.54, 0.60, 0.62] }, stone = (z, n, c, r) => (obj, flat, at) => obj.push({ ...flat, at, seed: 5 + z, cell: 22, build: (k) => { for (let i = -1; i < n + 3; i++) { const u = ((i % n) + n) % n, h = hash(u * 3 + z), w = FW / n; k.ball([(i + 0.5) * w, 1, z * DEEP], [w * (0.44 + 0.06 * h), r + 1.4 * h, r + 1], tone(c, 0.92 + 0.14 * hash(u + 9)), { k: 1 }); } } });
    return { sky: THEMES.garden.sky, wall: pic(WW, H, 0.6, 6, [200, 224, 212, 0.26], O, day), mid: pic(MW, MH, 0.8, 2.4, [206, 222, 196, 0.24], m, day), front: pic(NW, NH, 0.5, 8, [40, 74, 50, 0.3], f, day),
      floor: floor({ a: [116, 160, 78], b: [100, 146, 70], m: [146, 184, 96], n: [132, 172, 88], back: [92, 144, 68], front: [150, 104, 70], deep: [92, 58, 44], tiles: 8, lump: 2,
        tile: (k, x, z, w, c, u, l) => { k.box([x, -5, z], [w / 2 + 2, 5, DEEP / 2 + 2], 2, c, { k: 4 }); for (let j = 0; j < 5; j++) { const a = hash(u * 9 + l * 5 + j), b = hash(u * 4 + l * 11 + j * 3); if (a > 0.45) k.ball([x + (a - 0.5) * w * 0.9, 0, z + (b - 0.5) * DEEP * 0.7], [7, 2.4, 4], tone(c, 1.13), { k: 3 }); } },
        edge: (obj, flat, at) => { for (const z of [-0.5, 0.5]) stone(z, 32, [236, 226, 204], 6)(obj, flat, at); } }, { key: [1.22, 1.12, 0.94] }) };
  },
  sewer() {
    const H = WH, wall = [hung(480, 130, C.gold), hung(1900, 130, C.gold)], O = wall.flatMap((l) => l.objs), P = [38, 128, 134];
    for (const [x, r] of [[860, 104], [1560, 86]]) O.push({ build: (k) => { k.disc([0, 0, 0], r, 26, 10, [120, 112, 132], EN).disc([0, 0, 30], r - 22, 22, 4, C.void, { cut: 1, k: 3, mat: 3 }); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; k.ball([K(a) * (r - 11), S(a) * (r - 11), 27], 6, C.iron, EN); } k.coil([-20, -r + 26, 22], [0, -r - 20, 40], [4, -r - 150, 34], 26, 30, C.lime, en({ k: 8 })); }, at: [x, 350, 10] });
    O.push({ build: (k) => { for (const q of [-1, 1]) k.rod([q * 48, -10, 0], [q * 48, 640, 0], 8, 8, [96, 92, 112], EN); for (let i = 0; i < 9; i++) k.rod([-48, 30 + i * 66, 0], [48, 30 + i * 66, 0], 7, 7, [96, 92, 112], EN); }, at: [1210, H, 24] });
    O.push({ build: pipe([[-900, 150], [3400, 150]], 22, P, C.bone, H), at: [0, H, 26] }, { build: pipe([[230, -60], [230, H + 40]], 24, P, C.bone, H), at: [0, H, 40] }, { build: pipe([[2160, -60], [2160, H + 40]], 20, C.plum, C.gold, H), at: [0, H, 34] }, { build: wheel(C.red), at: [230, 330, 74], s: 0.9 });
    for (const [x, n, w] of [[600, 7, 56], [1400, 6, 44], [2010, 7, 54]]) O.push({ build: (k) => { for (let i = 0; i < n; i++) { const a = -w + (i + 0.5) * 2 * w / n, l = 30 + hash(i + x) * 80; k.coil([a, 0, 0], [a + 3, -l * 0.5, 6], [a, -l, 4], 9, 5, C.lime, en({ k: 6 })); } k.ball([0, 4, 4], [w, 12, 12], C.lime, en({ k: 6 })); }, at: [x, 170, 46] });
    const m = stand([[shroom([[-50, 70, 46, C.pink], [30, 118, 62, C.pink], [92, 50, 34, C.gold]]), 280, 1], [shroom([[-34, 60, 40, C.mint], [34, 100, 52, C.teal]]), 1000, 1], [wheel(C.red), 640, 0.9, 76], [(k) => k.rod([0, 0, 0], [0, 64, 0], 12, 12, C.iron, EN).disc([0, 6, 0], 26, 8, 4, C.iron, en({ rot: [90, 0, 0] })), 640, 1], [(k) => { k.rod([0, 26, 0], [0, 84, 0], 30, 32, C.chrome, EN).box([0, -30, 0], [60, 34, 60], 1, C.chrome, { cut: 1, mat: 3 }).box([0, 118, 0], [60, 28, 60], 1, C.chrome, { cut: 1, mat: 3 }).ball([0, 92, 0], [36, 9, 30], C.iron, EN); }, 1400, 1.2], [shroom([[0, 48, 34, C.gold], [54, 32, 24, C.pink]]), 1700, 1]], MH);
    const f = stand([[shroom([[-30, 50, 44, C.teal], [40, 76, 52, C.plum]]), 420, 1], [pipe([[-120, NH + 60], [-120, 60], [60, 60], [60, NH + 60]], 24, P, C.gold, NH), 1340, 1]], NH), dim = { key: [0.80, 0.86, 0.94], sky: [0.46, 0.50, 0.60], ground: [0.36, 0.28, 0.38] };
    return { sky: [[74, 84, 104], [70, 30, 68]], wall: pic(WW, H, 0.6, 5, [98, 118, 136, 0.28], O, { ...dim, key: [0.62, 0.68, 0.76], lamps: [...wall.map((l) => l.lamp), { at: [1210, 470, 160], color: [0.7, 2.2, 1.8], reach: 220 }], wall: { turn: WW, holes: [], colors: [[138, 108, 144], [124, 96, 132], [156, 122, 148], [82, 60, 92]], zones: [{ y0: -12, y1: H + 10, tw: 80, th: 36, stagger: 0.5, gap: 5, r: 7, bulge: 7, tilt: 6, col: 0 }] } }),
      mid: pic(MW, MH, 0.8, 2, [92, 110, 130, 0.26], m, dim), front: pic(NW, NH, 0.5, 8, [36, 30, 52, 0.36], f, dim),
      floor: floor({ a: [142, 122, 154], b: [130, 110, 144], m: [168, 150, 176], n: [156, 138, 166], ridge: [74, 206, 188], back: [98, 74, 110], front: [104, 84, 118], deep: [40, 104, 96], gap: 2.4, round: 5 }, { key: [0.98, 0.98, 1.0], ground: [0.38, 0.32, 0.40] }) };
  },
};
/** -> { sky, wall, mid, floor (with `rows`: units from its top of its own top, the four edges of the lanes, its bottom), front }: scenes for the darkroom */
export const placeOf = (theme) => (PLACE[theme] || PLACE.bathroom)();
export const LAYERS = ['wall', 'mid', 'floor', 'front'];
