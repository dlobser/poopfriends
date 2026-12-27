// The four places, each as two or three wide lit pictures, far to near, that join end to end. The far ones are out of focus and a little hazy,
// so the play reads on top, most of all in the lowest third. Toilets are the goals of this game: nothing here may look like one, nor like
// anything else to aim at (no bowls, baths, ducks, bubbles, round openings, faces). A layer: { scene (for the darkroom), depth: 0 the far wall .. 1 just behind play, y: units from the level's bottom }.
import { C, EN, en, solid } from './clay.js';
import { S, K, TAU, D, hash, dreamy, pipe, lamp, bulb, bottle, shelf, frame, towel, paper, cupboard, stove, pot, fridge, curtain, pan, tree, flower, cloud, wheel } from './props.js';
import { THEMES } from '../core/catalog.js';

const WD = 2400, PAD = 160;
/** objs: { build, at, ... } anywhere; whatever crosses an end is put at the other end as well */
function layer(h, px, blur, haze, objs, more = {}) {
  const out = []; let i = 0;
  for (const o of objs) { const s = solid(o.build, o.at, { cell: 34, lump: 0.8, seed: (i++ * 1.37) % 19 + 0.5, ...o }); let x0 = 1e9, x1 = -1e9; for (let j = 0; j < s.n; j++) { const b = s.B, r = Math.hypot(b[j * 6 + 3], b[j * 6 + 4], b[j * 6 + 5]), x = s.R[0] * b[j * 6] + s.R[1] * b[j * 6 + 1] + s.R[2] * b[j * 6 + 2]; x0 = Math.min(x0, (x - r) * s.s); x1 = Math.max(x1, (x + r) * s.s); }
    for (const d of [0, -WD, WD]) if (o.at[0] + d + x1 > -60 && o.at[0] + d + x0 < WD + PAD + 60) out.push({ ...s, at: [o.at[0] + d, o.at[1], o.at[2] || 0] }); }
  const lamps = []; for (const l of more.lamps || []) for (const d of [0, -WD, WD]) if (l.at[0] + d > -200 && l.at[0] + d < WD + PAD + 200) lamps.push({ ...l, at: [l.at[0] + d, l.at[1], l.at[2]] });
  return { w: WD, h, px, ss: 2, pad: PAD, blur, haze, objs: out, ao: 16, calm: [520, 0.62], key: [0.94, 0.86, 0.76], sky: [0.52, 0.55, 0.60], ground: [0.42, 0.33, 0.32], ...more, lamps };
}
const hung = (x, y, col, cord = 300, z = 96) => ({ objs: [{ build: lamp(cord, col), at: [x, y, z], rot: [-24, 0, 0], lump: 0.5, s: 1.3 }, { build: bulb, at: [x, y - 2, z], rot: [-24, 0, 0], lump: 0, s: 1.3 }], lamp: { at: [x, y + 10, z + 30], color: [5.4, 3.9, 2.3], reach: 190 } });
const mirror = (hr) => (r) => (k) => k.disc([0, 0, 4], r, 8, 5, hr, EN).disc([0, 0, 10], r - 14, 5, 3, [170, 214, 214], EN).coil([-r * 0.5, r * 0.1, 16], [-r * 0.45, r * 0.5, 16], [-r * 0.05, r * 0.56, 16], 3, 6, C.white, EN);
const plant = (col, leaf) => (k) => { k.coil([0, 60, 0], [0, 40, 0], [0, 10, 0], 40, 30, col, EN).box([0, -40, 0], [80, 42, 80], 1, col, { cut: 1, mat: 3 }).box([0, 140, 0], [80, 64, 80], 1, col, { cut: 1, mat: 3 }).ball([0, 74, 0], [36, 8, 30], C.choc); for (let i = 0; i < 7; i++) { const a = (i - 3) * 24 * D, l = 130 - Math.abs(i - 3) * 12; k.coil([0, 74, 0], [S(a) * l * 0.4, 74 + l * 0.8, 6], [S(a) * l, 74 + K(a) * l, 10], 7, 12, i % 2 ? leaf : C.leaf, { k: 2 }).ball([S(a) * l, 74 + K(a) * l, 10], [17, 34, 7], i % 2 ? leaf : C.leaf, { k: 6, rot: [0, 0, -a / D] }); } };
const linen = (cols) => (k) => cols.forEach((c, i) => k.box([i % 2 ? 4 : -2, 16 + i * 30, 0], [78 - i * 5, 15, 40], 12, c, { k: 1 }));   // folded towels
const jars = (cols) => (k) => cols.forEach(([x, w, h, c]) => { k.disc([x, h / 2, 0], w, h / 2, 9, c, en({ rot: [90, 0, 0] })).disc([x, h + 5, 0], w * 0.8, 7, 4, C.choc, { rot: [90, 0, 0] }); });
const plank = (k) => k.box([0, -40, 0], [WD, 42, 70], 6, C.oat, {});
const floorOf = (col, ice, h) => ({ build: (k) => k.box([0, -h / 2, 0], [WD + 300, h / 2, 90], 8, col, {}).box([0, -7, 6], [WD + 300, 8, 96], 6, ice, EN), at: [WD / 2, 0, 20] });

const ROOM = {
  bathroom() {
    const H = 1600, split = 1130, wall = [hung(560, 560, C.pink), hung(1720, 500, C.teal)], O = wall.flatMap((l) => l.objs);
    O.push({ build: (k) => k.rod([-1400, 0, 0], [1700, 0, 0], 14, 14, C.white, { k: 1 }), at: [WD / 2, split, 6] });
    O.push({ build: frame(420, 420, 200, 16, C.plum), at: [1130, 640, 0] }, { build: mirror(C.gold)(120), at: [430, 880, 0] }, { build: towel(C.pink, C.white), at: [1500, 940, 0], s: 1.2 }, { build: paper, at: [820, 1240, 0], s: 1.2 });
    O.push({ build: shelf(420, C.wal), at: [2070, 860, 26] }); [[-150, 38, 104, C.plum], [-70, 32, 130, C.mint], [10, 46, 84, C.paper], [92, 31, 106, C.pink], [160, 36, 124, C.teal]].forEach(([x, w, h, c]) => O.push({ build: bottle(w, h, c), at: [2070 + x, 850, 34] }));
    O.push({ build: pipe([[1880, H], [1880, 700], [2400, 700], [2620, 700], [2620, 1800]], 17, C.teal, C.white, H), at: [0, H, 12] }, { build: pipe([[640, -60], [640, H]], 15, C.oat, C.white, H), at: [0, H, 10] });
    const far = dreamy(420, 420, [[255, 214, 160], [250, 168, 150]], [[120, 420, 200, 150, [96, 170, 140]], [330, 430, 180, 130, [60, 140, 130]], [290, 120, 46, 46, [255, 246, 214], 0.3]], null, 0.5);
    const F = 640, m = [{ build: cupboard(230, 190, C.mint, C.gold), at: [310, F, 0], s: 1.1 }, { build: cupboard(230, 190, C.mint, C.gold), at: [560, F, 0], s: 1.1 }, { build: linen([C.white, C.mint, C.oat]), at: [330, F - 209, 20] }, { build: linen([C.oat, C.white]), at: [560, F - 209, 20] }, { build: cupboard(210, 330, C.oat, C.gold), at: [1130, F, 0], s: 1.1 }, { build: cupboard(250, 170, C.oat, C.gold), at: [1500, F, 0], s: 1.1 }, { build: linen([C.mint, C.white, C.mint]), at: [1500, F - 187, 20] }, { build: plant(C.plum, C.mint), at: [1980, F, 30], s: 1.4 }, { build: plant(C.gold, C.lime), at: [780, F, 0], s: 0.9 }, { build: cupboard(230, 170, C.teal, C.gold), at: [2290, F, 0], s: 1.1 }, floorOf(C.teal, C.white, 160)]; m[m.length - 1].at[1] = F;
    return { sky: [[176, 206, 196], [213, 196, 168]], layers: [
      { depth: 0.1, y: 0, scene: layer(H, 0.5, 5, [214, 222, 208, 0.34], O, { fade: 260, lamps: wall.map((l) => l.lamp), wall: { far, turn: WD, holes: [1130, 1130 + WD].map((x) => ({ x, y: 640, w: 420, h: 420, r: 200 })), colors: [[232, 224, 206], [222, 212, 192], [240, 200, 200], [200, 190, 172], [104, 180, 176], [84, 164, 162], [140, 202, 196], [52, 118, 120]], zones: [{ y0: -10, y1: split, tw: 80, th: 80, gap: 5, r: 10, col: 0 }, { y0: split, y1: H + 10, tw: 80, th: 80, gap: 5, r: 10, z: 2, col: 4 }] } }) },
      { depth: 0.42, y: 0, scene: layer(800, 0.75, 2.6, [202, 214, 206, 0.40], m) }] };
  },
  kitchen() {
    const H = 1600, split = 1060, wall = [hung(420, 520, C.red), hung(1300, 470, C.teal), hung(2060, 540, C.gold)], O = wall.flatMap((l) => l.objs);
    O.push({ build: (k) => k.box([0, 0, 0], [1700, 12, 26], 8, C.white, EN), at: [WD / 2, split, 10] }, { build: frame(400, 330, 40, 16, C.white), at: [860, 640, 0] });
    for (const s of [-1, 1]) O.push({ build: curtain(s, C.pink), at: [860 + s * 120, 462, 6], s: 1.35 }); O.push({ build: (k) => k.rod([-250, 0, 0], [250, 0, 0], 9, 9, C.gold, EN), at: [860, 460, 40] });
    O.push({ build: (k) => k.rod([-230, 0, 0], [230, 0, 0], 9, 9, C.choc, EN), at: [1690, 640, 20] }); [[-170, 44, C.teal], [-60, 56, C.pink], [60, 38, C.gold], [160, 50, C.plum]].forEach(([x, r, c]) => O.push({ build: pan(r, c), at: [1690 + x, 642, 26] }));
    O.push({ build: shelf(460, C.wal), at: [2140, 900, 26] }, { build: jars([[-160, 36, 88, C.teal], [-70, 30, 110, C.gold], [10, 38, 74, C.red], [90, 28, 100, C.white], [160, 34, 84, C.plum]]), at: [2140, 890, 40] });
    O.push({ build: shelf(400, C.wal), at: [330, 860, 26] }, { build: jars([[-120, 40, 80, C.pink], [-20, 34, 108, C.mint], [74, 42, 70, C.orange], [150, 28, 96, C.white]]), at: [330, 850, 40] });
    O.push({ build: (k) => { k.disc([0, 0, 6], 84, 10, 8, C.teal, EN).disc([0, 0, 14], 68, 6, 4, C.white, EN); for (let i = 0; i < 12; i++) k.ball([S(i * 30 * D) * 54, K(i * 30 * D) * 54, 21], i % 3 ? 4 : 7, C.plum, EN); k.rod([0, 0, 24], [22, 30, 24], 5, 4, C.ink).rod([0, 0, 24], [-44, 12, 24], 4, 3, C.ink); }, at: [1260, 800, 0] });
    const far = dreamy(400, 330, [[128, 204, 220], [250, 232, 196]], [[90, 330, 190, 110, [110, 176, 96]], [330, 340, 170, 120, [150, 200, 96]], [310, 80, 60, 24, [255, 252, 244], 0.5], [120, 60, 50, 20, [255, 252, 244], 0.5]], null, 0.5);
    const F = 640, m = [{ build: stove, at: [360, F, 30], s: 1.4 }, { build: pot, at: [300, F - 366, 60], s: 1.1 }, { build: fridge, at: [1340, F, 20], s: 1.05 }, floorOf(C.caramel, C.white, 160)]; m[3].at[1] = F;
    for (const [x, c] of [[700, C.orange], [960, C.orange], [1660, C.teal], [1920, C.teal]]) m.push({ build: cupboard(256, 270, c, C.gold), at: [x, F, 20] }); m.push({ build: (k) => k.box([0, 0, 0], [270, 14, 60], 10, C.white, EN), at: [830, F - 280, 30] }, { build: (k) => k.box([0, 0, 0], [270, 14, 60], 10, C.white, EN), at: [1790, F - 280, 30] });
    m.push({ build: jars([[-90, 46, 76, C.pink], [20, 38, 104, C.white]]), at: [800, F - 294, 40] }, { build: plant(C.pink, C.lime), at: [1820, F - 294, 40], s: 0.8 }, { build: plant(C.teal, C.mint), at: [2230, F, 30], s: 1.5 });
    return { sky: [[236, 200, 138], [233, 221, 198]], layers: [
      { depth: 0.1, y: 0, scene: layer(H, 0.5, 5, [244, 224, 188, 0.34], O, { fade: 260, sky: [0.56, 0.52, 0.48], lamps: wall.map((l) => l.lamp), wall: { far, turn: WD, holes: [860, 860 + WD].map((x) => ({ x, y: 640, w: 400, h: 330, r: 40 })), colors: [[240, 206, 128], [236, 196, 112], [246, 218, 156], [206, 164, 96], [240, 230, 208], [232, 220, 196], [236, 150, 90], [196, 180, 156]], zones: [{ y0: -10, y1: split, tw: 200, th: 1080, gap: 3, r: 4, bulge: 4, tilt: 2, col: 0 }, { y0: split, y1: H + 10, tw: 80, th: 60, stagger: 0.5, gap: 5, r: 9, z: 2, col: 4 }] } }) },
      { depth: 0.42, y: 0, scene: layer(800, 0.75, 2.6, [240, 222, 192, 0.42], m, { sky: [0.56, 0.52, 0.48] }) }] };
  },
  garden() {
    const H = 1300, O = []; for (const [x, y, s, r] of [[330, 260, 1.5, 0], [1010, 420, 1.1, 1], [1560, 210, 1.8, 0], [2180, 450, 1.2, 1]]) O.push({ build: (k) => { for (const [a, b, q] of [[-62, 0, 32], [-20, 20, 44], [30, 14, 38], [70, -2, 26], [0, -8, 34], [r ? 104 : -98, -8, 20]]) k.ball([a, b, 0], [q, q * 0.9, 17], C.paper, { k: 9 }); }, at: [x, y, 0], s, cell: 40 });
    // a golf course a long way off: hills with a paler fairway, sand, and a pin here and there; all of it soft, so that nobody aims at it
    const hill = (x, y, w, h, c, z, more) => O.push({ build: (k) => { const on = (u, v, d = 0) => [u * w, v * h, 60 * Math.sqrt(Math.max(0, 1 - u * u - v * v)) + d]; k.ball([0, 0, 0], [w, h, 60], c, {}); if (more) more(k, on); }, at: [x, y, z], cell: 60, lump: 3 });
    const green = (u, v, a, b, r = 0) => (k, on) => k.ball(on(u, v, -6), [a, b, 11], [168, 212, 120], { rot: [0, 0, r], k: 3 }), sand = (u, v, a, b, r = 0) => (k, on) => k.ball(on(u, v, -3), [a, b, 9], [238, 216, 164], { rot: [0, 0, r], k: 2 });
    const pin = (x, y, z, s, c) => ({ build: (k) => k.rod([0, 0, 0], [0, 130, 0], 4.4, 4, C.paper).wedge([27, 112, 0], [25, 17, 5], 3, 2, c, {}), at: [x, y, z], s }), all = (...f) => (k, on) => f.forEach((g) => g(k, on));
    hill(200, 1300, 700, 560, [140, 190, 150], -120, all(green(0.1, 0.8, 190, 26, -4), sand(-0.16, 0.62, 74, 17, 8), green(-0.3, 0.5, 170, 34, 14))); hill(1300, 1330, 840, 640, [128, 184, 156], -130, all(green(-0.12, 0.84, 210, 24, 3), sand(0.2, 0.74, 80, 16, -9), green(0.3, 0.55, 220, 34, -12), sand(-0.36, 0.6, 60, 16, 14))); hill(2130, 1310, 600, 500, [146, 196, 148], -110, all(green(0.05, 0.78, 170, 24, 0), sand(0.32, 0.6, 58, 14, -14)));
    hill(760, 1360, 560, 440, [120, 180, 110], -40, all(green(0.1, 0.72, 200, 30, -3), sand(-0.3, 0.7, 60, 15, 12))); hill(1780, 1360, 680, 460, [112, 172, 104], -30, all(green(-0.1, 0.74, 240, 32, 2), sand(0.3, 0.66, 74, 16, -10))); hill(-100, 1370, 460, 440, [116, 176, 108], -20, green(0.2, 0.7, 150, 28, -6));
    O.push(pin(1190, 790, -60, 0.8, [232, 204, 136]), pin(1700, 1016, 40, 0.8, [232, 204, 136]));
    for (const [x, y, s] of [[640, 950, 0.7], [960, 792, 0.42], [1012, 796, 0.34], [2010, 940, 0.75], [330, 812, 0.44], [2280, 850, 0.4]]) O.push({ build: tree(C.wal, [88, 156, 100], [120, 176, 104]), at: [x, y + 30, 30], s });
    // nearer: two fairways, mown in stripes that run away from us, between clumps of bushes
    const F = 700, h = [], fair = (w, t, n) => (k) => { for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, y = t * (1 - 0.5 * u * u); k.rod([u * w, -80, 0], [u * w * 0.62, y, -40], w / n * 1.5, w / n * 0.95, i & 1 ? [150, 200, 104] : [122, 180, 88], { k: 16 }); } };
    h.push({ build: fair(620, 250, 13), at: [860, F, -60], cell: 40, lump: 2 }, { build: fair(560, 200, 11), at: [2080, F, -60], cell: 40, lump: 2 });
    for (const i of [0, 1, 6, 7, 11]) { const x = 100 + i * 200, t = 150 + 60 * hash(i + 3); h.push({ build: (k) => { for (let j = 0; j < 7; j++) k.ball([-110 + j * 36, t * (0.55 + 0.4 * hash(i * 9 + j)), 10 * S(j * 2)], [62, t * 0.42, 46], j % 3 ? [82, 146, 78] : [104, 164, 82], { k: 10 }); k.box([0, 0, -10], [130, t * 0.7, 40], 20, [70, 130, 74], { k: 14 }); if (i % 3 === 1) for (let j = 0; j < 6; j++) k.ball([-80 + j * 32, t * (0.4 + 0.5 * hash(i + j * 5)), 58], 9, j % 2 ? C.pink : C.white, {}); }, at: [x, F, 0], cell: 24, lump: 4 }); }
    h.push({ build: tree(C.wal, [92, 158, 74], [132, 184, 84]), at: [330, F, 40], s: 1.55, cell: 26, lump: 2 }, { build: tree(C.choc, [70, 140, 96], [96, 164, 104]), at: [1640, F, 40], s: 1.7, cell: 26, lump: 2 }, { build: (k) => k.box([0, -70, 0], [2000, 74, 60], 8, [96, 156, 80], {}), at: [WD / 2, F, 0] });
    h.push({ build: tree(C.wal, [84, 150, 90], [116, 174, 96]), at: [1330, F, 20], s: 1.15, cell: 26, lump: 2 });
    // just behind play: two short runs of the garden's fence, long grass and flowers in between
    const G = 420, f = [], fence = (x0, n) => { for (let i = 0; i < n; i++) f.push({ build: (k) => { const t = 150 + 12 * hash(i + x0); k.box([0, t / 2, 0], [32, t / 2, 9], 8, C.paper, { k: 2 }).box([0, t, 0], [22.6, 22.6, 9], 6, C.paper, { rot: [0, 0, 45], k: 4 }); }, at: [x0 + 50 + i * 96, G, 0], rot: [0, 0, (hash(i + 7) - 0.5) * 4], cell: 28 });
      for (const y of [46, 112]) f.push({ build: (k) => k.box([0, 0, 0], [n * 48 + 12, 12, 7], 5, C.bone, {}), at: [x0 + n * 48, G - y, -12] }); };
    fence(120, 5); fence(1420, 4); f.push({ build: (k) => k.box([0, -80, 0], [2000, 82, 70], 10, [112, 168, 78], {}), at: [WD / 2, G, 10] });
    for (let i = 0; i < 22; i++) f.push({ build: (k) => { for (let j = 0; j < 7; j++) { const a = (j - 3) * 15 * D, l = 44 + 30 * hash(i * 7 + j); k.coil([(j - 3) * 7, 0, 0], [(j - 3) * 8 + S(a) * l * 0.4, l * 0.6, 4], [(j - 3) * 9 + S(a) * l, l * K(a), 6], 7, 2.6, j & 1 ? [120, 180, 84] : [92, 154, 76], { k: 2 }); } }, at: [60 + i * 109 + 50 * hash(i + 21), G, 40], s: 1 + 0.5 * hash(i + 40) });
    for (let i = 0; i < 11; i++) f.push({ build: flower(50 + 40 * hash(i + 2), [C.pink, C.white, C.gold, C.plum, C.orange][i % 5]), at: [90 + i * 214 + 70 * hash(i + 5), G, 60], s: 1.5 });
    return { sky: THEMES.garden.sky, layers: [
      { depth: 0.08, y: 0, scene: layer(H, 0.5, 7, [196, 222, 214, 0.26], O, { key: [1.5, 1.38, 1.18], sky: [0.56, 0.62, 0.66] }) },
      { depth: 0.3, y: 0, scene: layer(1180, 0.6, 4, [186, 214, 190, 0.28], h.map((o) => ({ ...o, at: [o.at[0], o.at[1] + 330, o.at[2]] })), { key: [1.4, 1.28, 1.08], sky: [0.52, 0.58, 0.60] }) },
      { depth: 0.55, y: 0, scene: layer(560, 0.8, 2, [218, 226, 204, 0.32], f, { key: [1.4, 1.28, 1.08], sky: [0.52, 0.58, 0.60] }) }] };
  },
  sewer() {
    const H = 1600, wall = [hung(480, 520, C.gold), hung(2000, 560, C.gold)], O = wall.flatMap((l) => l.objs), DY = 930;
    O.push({ build: (k) => { for (const q of [-1, 1]) k.rod([q * 70, -700, 0], [q * 70, 640, 0], 11, 11, [96, 92, 112], EN); for (let i = 0; i < 13; i++) k.rod([-70, 580 - i * 100, 0], [70, 580 - i * 100, 0], 9, 9, [96, 92, 112], EN); }, at: [1220, 900, 24] });      // a ladder up and out
    O.push({ build: pipe([[-900, 340], [3400, 340]], 30, [38, 128, 134], C.bone, H), at: [0, H, 26] }, { build: pipe([[260, -60], [260, H + 40]], 32, [38, 128, 134], C.bone, H), at: [0, H, 40] }, { build: pipe([[1760, -60], [1760, H + 40]], 24, C.plum, C.gold, H), at: [0, H, 34] }, { build: wheel(C.plum), at: [260, 840, 78], s: 1.2 });
    for (const [x, n, w] of [[700, 9, 74], [1500, 6, 52], [2220, 8, 66]]) O.push({ build: (k) => { for (let i = 0; i < n; i++) { const a = -w + (i + 0.5) * 2 * w / n, l = 40 + hash(i + x) * 100; k.coil([a, 0, 0], [a + 3, -l * 0.5, 6], [a, -l, 4], 12, 7, C.lime, en({ k: 6 })); } k.ball([0, 4, 4], [w, 16, 14], C.lime, en({ k: 6 })); }, at: [x, 366, 46] });
    const far = dreamy(450, 450, [[30, 70, 76], [24, 40, 60]], [[225, 300, 190, 150, [70, 190, 170], 0.9, 0.8], [225, 400, 160, 60, [150, 220, 120], 0.8, 0.7]], null, 0.5);
    const F = 700, m = [{ build: (k) => k.box([0, -80, 0], [2000, 84, 80], 10, [104, 70, 108], {}).box([0, -4, 8], [2000, 9, 84], 7, C.teal, EN), at: [WD / 2, F, 10] }];
    const shroom = (list) => (k) => { for (const [x, h, r, c] of list) { k.coil([x, 0, 0], [x + 3, h * 0.5, 0], [x, h, 0], r * 0.28, r * 0.22, C.bone).ball([x, h + 4, 0], [r, r * 0.62, r * 0.7], c, en({ k: 1 })); for (const [a, b, q] of [[-0.4, 0.3, 0.18], [0.35, 0.2, 0.14], [0, 0.45, 0.12]]) k.ball([x + a * r, h + 4 + b * r, r * 0.55], [r * q, r * q * 0.8, 4], C.white, EN); } };
    m.push({ build: shroom([[-60, 90, 58, C.pink], [30, 150, 80, C.pink], [110, 66, 44, C.gold]]), at: [560, F, 40] }, { build: shroom([[-40, 76, 50, C.mint], [40, 124, 66, C.teal]]), at: [1900, F, 40] }, { build: shroom([[0, 60, 40, C.gold], [70, 40, 28, C.pink]]), at: [1420, F, 50] });
    m.push({ build: pipe([[140, 800], [140, 250], [1000, 250], [1000, 800]], 34, [44, 140, 144], C.gold, 860), at: [0, 860, 20] }, { build: pipe([[2160, 800], [2160, 380], [2540, 380]], 30, C.plum, C.gold, 860), at: [0, 860, 20] }, { build: wheel(C.red), at: [2160, 540, 60] });
    m.push({ build: (k) => { k.rod([0, 40, 0], [0, 118, 0], 34, 36, C.chrome, EN).box([0, -26, 0], [60, 34, 60], 1, C.chrome, { cut: 1, mat: 3 }).box([0, 150, 0], [60, 28, 60], 1, C.chrome, { cut: 1, mat: 3 }).ball([0, 126, 0], [40, 9, 34], C.iron, EN).ball([6, 136, 0], [10, 8, 10], C.iron, EN); }, at: [860, F, 40], s: 1.3 });
    return { sky: [[74, 84, 104], [70, 30, 68]], note: 'glow', layers: [
      { depth: 0.1, y: 0, scene: layer(H, 0.5, 5, [92, 116, 132, 0.26], O, { fade: 260, key: [0.62, 0.68, 0.76], sky: [0.40, 0.44, 0.54], ground: [0.34, 0.26, 0.36], lamps: [...wall.map((l) => l.lamp), { at: [1500, DY, 160], color: [0.8, 2.6, 2.1], reach: 260 }], wall: { far, turn: WD, holes: [], colors: [[146, 112, 146], [130, 98, 134], [166, 126, 150], [84, 58, 92]], zones: [{ y0: -12, y1: H + 10, tw: 120, th: 56, stagger: 0.5, gap: 6, r: 9, bulge: 9, tilt: 7, col: 0 }] } }) },
      { depth: 0.42, y: 0, scene: layer(860, 0.75, 2.6, [84, 104, 126, 0.36], m, { key: [0.72, 0.80, 0.90], sky: [0.40, 0.44, 0.54], ground: [0.32, 0.26, 0.36], lamps: [{ at: [1180, 560, 180], color: [1.0, 3.2, 2.6], reach: 220 }] }) }] };
  },
};
export const roomOf = (theme) => (ROOM[theme] || ROOM.bathroom)();
