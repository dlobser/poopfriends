// Pooraoke: the sets. The Studio's first four are here, its other five in places.js, the karaoke's own two in night.js. A set is one place, built once in units of its own, and each format is a different window on it: the middle (about 1050
// wide and 850 high, over the floor) is in all of them; upright sees on up the wall to where the lamps and pipes hang, wide sees the furniture to either
// side, square a little of both. Nothing is moved about between formats but the lamps, the plants at the edges, and what lies out of focus in the corners.
//
// Pictures, far to near: the wall with what hangs on it and stands against it; for the garden also the sky; the floor (clay.js, FLOOR); `mid`, a few things
// standing between the wall and the friends; `front`, two things close to the lens and far out of focus, low in the corners.
// In here x is from the middle of the frame, `up` from the floor.
import { C, EN, en, solid } from './clay.js';
import { S, K, TAU, D, hash, dreamy, pipe, lamp, bulb, bottle, shelf, frame, towel, paper, cupboard, stove, pot, fridge, curtain, pan, tree, flower, wheel } from './props.js';
import { heap } from './things.js';
import { lensOf, DEEP } from './lens.js';
import { PLACES, ENDS } from './places.js';
import { NIGHT, NIGHT_ENDS } from './night.js';

/** one picture of a set. o: { z, px, blur (units there), up: [from, to], half, objs: [{ build, at: [x, up, z], ... }], lamps: [{ at: [x, up, z], color, reach }], zones, holes ... } */
function shot(L, o) {
  const x0 = -(o.half || L.half(o.z)) - 24, w = -2 * x0, top = o.up[1], h = top - o.up[0], put = (at) => [at[0] - x0, top - at[1], at[2] || 0]; let i = 0;
  const objs = o.objs.filter(Boolean).map((q) => ({ ...solid(q.build, put(q.at), { cell: 34, lump: 0.8, seed: (i++ * 1.37) % 19 + 0.5, ...q }) })), wall = o.zones && { far: o.far, note: o.far && o.far.note, turn: 4000 * o.zones[0].tw, colors: o.colors, zones: o.zones.map(({ u0, u1, ...z }) => ({ ...z, y0: top - u1, y1: top - u0 })), holes: (o.holes || []).map((q) => ({ ...q, x: q.x - x0, y: top - q.up })) };
  return { z: o.z, rect: [x0, top, w, h], front: o.front, over: o.over, bloom: o.bloom, scene: { w, h, px: o.px, ss: 2, blur: o.blur, haze: o.haze || [0, 0, 0, 0], objs, wall, ao: 18, key: o.key, sky: o.sky, ground: o.ground, lamps: (o.lamps || []).map((l) => ({ ...l, at: put(l.at) })) }, feet: o.feet };
}
const hung = (x, up, col, cord = 900, z = 110, s = 1.3) => ({ objs: [{ build: lamp(cord, col), at: [x, up, z], rot: [-16, 0, 0], lump: 0.5, s }, { build: bulb, at: [x, up + 2, z], rot: [-16, 0, 0], lump: 0, s }], lamp: { at: [x, up - 12, z + 30], color: [5.6, 4.0, 2.3], reach: 210 } });
const plant = (col, leaf) => (k) => { k.coil([0, 60, 0], [0, 40, 0], [0, 10, 0], 40, 30, col, EN).box([0, -40, 0], [80, 42, 80], 1, col, { cut: 1, mat: 3 }).box([0, 140, 0], [80, 64, 80], 1, col, { cut: 1, mat: 3 }).ball([0, 74, 0], [36, 8, 30], C.choc); for (let i = 0; i < 7; i++) { const a = (i - 3) * 24 * D, l = 130 - Math.abs(i - 3) * 12; k.coil([0, 74, 0], [S(a) * l * 0.4, 74 + l * 0.8, 6], [S(a) * l, 74 + K(a) * l, 10], 7, 12, i % 2 ? leaf : C.leaf, { k: 2 }).ball([S(a) * l, 74 + K(a) * l, 10], [17, 34, 7], i % 2 ? leaf : C.leaf, { k: 6, rot: [0, 0, -a / D] }); } };
const linen = (cols) => (k) => cols.forEach((c, i) => k.box([i % 2 ? 4 : -2, 16 + i * 30, 0], [78 - i * 5, 15, 40], 12, c, { k: 1 }));
const jars = (cols) => (k) => cols.forEach(([x, w, h, c]) => { k.disc([x, h / 2, 0], w, h / 2, 9, c, en({ rot: [90, 0, 0] })).disc([x, h + 5, 0], w * 0.8, 7, 4, C.choc, { rot: [90, 0, 0] }); });
const mirror = (r, hr) => (k) => k.disc([0, 0, 4], r, 8, 5, hr, EN).disc([0, 0, 10], r - 14, 5, 3, [150, 200, 200], EN).coil([-r * 0.5, r * 0.1, 16], [-r * 0.45, r * 0.5, 16], [-r * 0.05, r * 0.56, 16], 3, 6, C.white, EN);
const basin = (k) => { k.coil([0, 0, 0], [0, 60, 0], [0, 150, 0], 34, 22, C.white, EN).box([0, -40, 0], [80, 41, 80], 1, C.white, { cut: 1, mat: 3 }).coil([0, 150, 10], [0, 185, 20], [0, 214, 20], 30, 72, C.white, en({ k: 14 })).box([0, 270, 0], [120, 52, 120], 1, C.white, { cut: 1, k: 2, mat: 3 }).box([0, 212, 14], [92, 9, 60], 8, C.white, en({ k: 3 })); k.coil([0, 218, -20], [0, 268, -20], [0, 256, 22], 8, 7, C.gold, EN); for (const s of [-1, 1]) k.ball([s * 40, 232, -14], [13, 11, 13], C.gold, EN); };
const tub = (k) => { const W = C.white; k.box([0, 98, 0], [196, 70, 62], 60, W, EN).box([0, 210, 0], [260, 54, 120], 1, W, { cut: 1, k: 2, mat: 3 }).box([0, 134, 0], [204, 22, 68], 18, W, en({ k: 6 })).box([0, 210, 0], [260, 54, 120], 1, W, { cut: 1, k: 2, mat: 3 }); k.rod([-196, 156, 0], [196, 156, 0], 15, 15, C.pink, EN).rod([-190, 156, 56], [190, 156, 56], 15, 15, C.pink, EN); for (const s of [-1, 1]) k.ball([s * 140, 20, 34], [22, 22, 20], C.gold, EN).rod([s * 196, 156, 0], [s * 190, 156, 56], 15, 15, C.pink, EN);
  for (const [x, y, r] of [[-120, 172, 24], [-84, 184, 30], [-46, 174, 25], [-16, 182, 20], [60, 174, 18]]) k.ball([x, y, 26], [r, r * 0.9, r * 0.8], C.foam, en({ k: 2 })); k.coil([172, 160, -30], [172, 240, -30], [120, 236, -6], 9, 9, C.gold, EN); };
const portrait = (w, h, col, back) => (k) => { k.box([0, 0, 0], [w / 2 + 16, h / 2 + 16, 9], 8, col, EN).box([0, 0, 12], [w / 2, h / 2, 9], 4, back, { cut: 1, k: 1 }).box([0, 0, 3], [w / 2 + 2, h / 2 + 2, 5], 3, back, {}); k.on([0, -h * 0.05, 14]); heap(k, h / 62, 0, [128, 78, 48], EN); k.on(); };
const run = (L, from, to, r, col, joint, z) => { const [a, b] = [from, to]; return { build: pipe([[a[0], -a[1]], [b[0], -b[1]]], r, col, joint, 0), at: [0, 0, z] }; };
const contact = (...f) => f;      // [x, half width, half depth, z in front of the wall]: what darkens the floor under a thing

const SET = {
  bathroom(L, F) {
    const zw = L.zw, top = L.top(zw) + 30, split = 420, z = [], hang = hung(-30, Math.min(900, top - 70), C.pink), light = { key: [0.92, 0.84, 0.74], sky: [0.54, 0.58, 0.62], ground: [0.44, 0.36, 0.34] };
    const far = dreamy(420, 420, [[255, 214, 160], [250, 168, 150]], [[120, 420, 200, 150, [96, 170, 140]], [330, 430, 180, 130, [60, 140, 130]], [290, 120, 46, 46, [255, 246, 214], 0.3]], null, 0.5);
    z.push(...hang.objs, { build: (k) => k.rod([-1300, 0, 0], [1300, 0, 0], 14, 14, C.white, { k: 1 }), at: [0, split, 6] }, { build: (k) => k.box([0, 15, 0], [1300, 17, 12], 6, C.white, EN), at: [0, 0, 4] });
    z.push({ build: frame(300, 300, 145, 15, C.plum), at: [240, 660, 0] }, { build: mirror(104, C.gold), at: [-270, 640, 0] }, { build: basin, at: [-270, 0, 60], s: 1.15 }, { build: towel(C.pink, C.white), at: [-20, 560, 0], s: 0.86 }, { build: tub, at: [270, 0, 80] });
    z.push(run(L, [-480, -20], [-480, 1600], 16, C.teal, C.white, 14), { build: portrait(120, 130, C.gold, C.mint), at: [-250, 960, 0], rot: [0, 0, -3] }, run(L, [-1200, 1200], [1200, 1200], 15, C.oat, C.white, 18));
    z.push({ build: cupboard(230, 330, C.oat, C.gold), at: [-790, 0, 40], s: 1.05 }, { build: linen([C.white, C.mint, C.oat]), at: [-790, 348, 40] }, { build: cupboard(250, 190, C.mint, C.gold), at: [700, 0, 40], s: 1.05 }, { build: linen([C.oat, C.pink]), at: [660, 200, 40], s: 0.8 }, { build: shelf(330, C.wal), at: [760, 560, 26] }, { build: paper, at: [-620, 380, 0] });
    [[-120, 34, 96, C.plum], [-50, 28, 120, C.mint], [16, 40, 78, C.paper], [86, 28, 98, C.pink], [140, 30, 110, C.teal]].forEach(([x, w, h, c]) => z.push({ build: bottle(w, h, c), at: [760 + x, 570, 34] }));
    const e = L.half(200) - 40;
    return { sky: [[176, 206, 196], [213, 196, 168]], layers: [
      shot(L, { z: zw, px: 0.62, blur: 8, haze: [214, 222, 208, 0.12], up: [-24, top], objs: z, lamps: [hang.lamp], ...light, far, holes: [{ x: 240, up: 660, w: 300, h: 300, r: 145 }], colors: [[236, 226, 206], [226, 214, 192], [240, 196, 198], [204, 192, 172], [66, 164, 164], [54, 148, 152], [120, 196, 188], [34, 98, 104]], zones: [{ u0: split, u1: top + 10, tw: 82, th: 82, gap: 5, r: 10, col: 0 }, { u0: -30, u1: split, tw: 70, th: 70, gap: 5, r: 9, z: 2, col: 4 }] }),
      shot(L, { z: 200, px: 0.8, blur: 4, up: [-14, 330], half: L.half(200) + 90, objs: [{ build: plant(C.plum, C.mint), at: [-e, 0, 0], s: 1.15, cell: 26 }, { build: cupboard(150, 80, C.gold, C.pink), at: [e, 0, 0], s: 1 }, { build: linen([C.teal, C.white, C.pink]), at: [e, 82, 0], s: 0.8 }], ...light, feet: [[-e, 44], [e, 84]] }),
      corner(L, F, { build: plant(C.teal, [110, 190, 120]), s: 1.5, dy: -150, dx: -20 }, { build: (k) => { bottle(62, 210, C.pink)(k); }, s: 1.2, dy: -60, dx: 20 }, light)],
      floor: { kind: 0, tile: [118, 118, 6, 9], checked: true, bulge: 5, tilt: 2, colors: [[240, 226, 204], [196, 104, 116], [240, 226, 204], [128, 100, 92]], gloss: 1, mirror: 0.75, dusk: 0.72, lamps: [{ ...hang.lamp, at: [-30, hang.lamp.at[1], zw - 130] }], ...light, haze: [214, 222, 208, 0.1] },
      feet: contact([-270, 46, 30, 60], [270, 200, 70, 78], [-790, 122, 60, 40], [700, 134, 60, 40]) };
  },
  kitchen(L, F) {
    const zw = L.zw, top = L.top(zw) + 30, split = 330, z = [], hang = hung(-60, Math.min(900, top - 70), C.red), light = { key: [0.96, 0.86, 0.72], sky: [0.56, 0.53, 0.50], ground: [0.44, 0.35, 0.31] };
    const far = dreamy(340, 280, [[128, 204, 220], [250, 232, 196]], [[80, 290, 160, 100, [110, 176, 96]], [280, 296, 150, 110, [150, 200, 96]], [260, 66, 52, 20, [255, 252, 244], 0.5], [100, 50, 44, 18, [255, 252, 244], 0.5]], null, 0.5);
    z.push(...hang.objs, { build: (k) => k.box([0, 0, 0], [1300, 10, 16], 7, C.white, EN), at: [0, split + 130, 6] }, { build: (k) => k.box([0, 15, 0], [1300, 17, 12], 6, C.choc, EN), at: [0, 0, 4] });
    z.push({ build: stove, at: [-330, 0, 60], s: 1.12 }, { build: pot, at: [-370, 292, 74], s: 0.95 }, { build: fridge, at: [408, 0, 60], s: 1.02 });
    for (const [x, c] of [[-46, C.orange], [174, C.orange], [-616, C.teal], [-846, C.teal], [680, C.teal], [910, C.teal]]) z.push({ build: cupboard(228, 256, c, C.gold), at: [x, 0, 50] });
    for (const [x, w] of [[64, 232], [-731, 236], [800, 240]]) z.push({ build: (k) => k.box([0, 0, 0], [w, 13, 60], 9, C.white, EN), at: [x, 268, 56] });
    z.push({ build: frame(330, 270, 36, 14, C.white), at: [64, 640, 0] }, { build: (k) => k.rod([-215, 0, 0], [215, 0, 0], 8, 8, C.gold, EN), at: [64, 800, 40] }); for (const s of [-1, 1]) z.push({ build: curtain(s, C.pink), at: [64 + s * 100, 796, 6], s: 1.15 });
    z.push({ build: jars([[-70, 34, 62, C.pink], [10, 28, 84, C.white], [84, 32, 54, C.mint]]), at: [150, 281, 50] }, { build: plant(C.plum, C.lime), at: [-60, 281, 50], s: 0.62 });
    z.push({ build: (k) => k.rod([-140, 0, 0], [140, 0, 0], 8, 8, C.choc, EN), at: [-330, 740, 20] }); [[-95, 38, C.teal], [0, 48, C.pink], [96, 34, C.plum]].forEach(([x, r, c]) => z.push({ build: pan(r, c), at: [-330 + x, 742, 26], s: 0.92 }));
    z.push({ build: clock, at: [-290, 960, 0] }, { build: shelf(380, C.wal), at: [210, 985, 26] }, { build: jars([[-130, 36, 80, C.teal], [-40, 30, 104, C.gold], [40, 38, 70, C.red], [120, 28, 94, C.white]]), at: [210, 995, 40] });
    z.push({ build: shelf(400, C.wal), at: [-740, 560, 26] }, { build: jars([[-140, 38, 80, C.pink], [-40, 32, 108, C.mint], [54, 40, 70, C.orange], [140, 28, 96, C.white]]), at: [-740, 570, 40] }, { build: jars([[-70, 44, 76, C.gold], [30, 36, 104, C.plum]]), at: [780, 281, 50] }, { build: portrait(150, 130, C.wal, C.mint), at: [780, 610, 0], rot: [0, 0, 3] });
    const e = L.half(200) - 40;
    return { sky: [[236, 200, 138], [233, 221, 198]], layers: [
      shot(L, { z: zw, px: 0.62, blur: 8, haze: [244, 224, 188, 0.10], up: [-24, top], objs: z, lamps: [hang.lamp], ...light, far, holes: [{ x: 64, up: 640, w: 330, h: 270, r: 36 }], colors: [[244, 196, 96], [240, 184, 82], [246, 208, 122], [208, 150, 70], [240, 230, 208], [232, 220, 196], [236, 150, 90], [196, 180, 156]], zones: [{ u0: split + 130, u1: top + 10, tw: 86, th: 1400, gap: 3, r: 4, bulge: 5, tilt: 2, col: 0 }, { u0: -30, u1: split + 130, tw: 74, th: 56, stagger: 0.5, gap: 5, r: 8, z: 2, col: 4 }] }),
      shot(L, { z: 200, px: 0.8, blur: 4, up: [-14, 330], half: L.half(200) + 90, objs: [{ build: stool(C.pink), at: [-e, 0, 0] }, { build: plant(C.teal, C.mint), at: [-e, 150, 0], s: 0.7, cell: 26 }, { build: sack, at: [e + 10, 0, 0] }], ...light, feet: [[-e, 56], [e + 10, 66]] }),
      corner(L, F, { build: pot, s: 1.5, dy: -80, dx: -20 }, { build: jars([[-40, 60, 130, C.red], [70, 52, 90, C.gold]]), s: 1.3, dy: -70 }, light)],
      floor: { kind: 1, tile: [560, 96, 4, 5], stagger: 1, bulge: 4, tilt: 3, colors: [[196, 130, 84], [178, 112, 72], [208, 146, 96], [84, 44, 34]], gloss: 0.8, mirror: 0.55, dusk: 0.7, lamps: [{ ...hang.lamp, at: [-60, hang.lamp.at[1], zw - 130] }], ...light, haze: [244, 224, 188, 0.1] },
      feet: contact([-330, 146, 54, 60], [408, 122, 56, 60], [-46, 114, 50, 50], [174, 114, 50, 50], [-616, 114, 50, 50], [-846, 114, 50, 50], [680, 114, 50, 50], [910, 114, 50, 50]) };
  },
  garden(L, F) {
    const zs = 3000, q = L.grow(zs), zw = L.zw, light = { key: [1.42, 1.30, 1.08], sky: [0.52, 0.58, 0.62], ground: [0.40, 0.42, 0.30] }, sky = [], top = L.floor * 1.02, base = L.floor - L.line(zs);      // the sky is built as it is seen, in the frame's own units
    const T = (x, u) => [x * q, u * q + (L.floor - L.eye) * (1 - q), 0], put = (o) => sky.push({ ...o, at: [...T(o.at[0], o.at[1]).slice(0, 2), (o.at[2] || 0) * q], s: (o.s || 1) * q, cell: (o.cell || 40) * q, lump: (o.lump || 1) * q });
    for (const [x, u, s, r] of [[-250, 560, 1.15, 0], [300, 760, 0.95, 1], [-120, 1010, 1.3, 1], [330, 1160, 0.9, 0], [640, 540, 1.1, 0], [-660, 700, 1.2, 1]]) put({ build: (k) => { for (const [a, b, p] of [[-62, 0, 32], [-20, 20, 44], [30, 14, 38], [70, -2, 26], [0, -8, 34], [r ? 104 : -98, -8, 20]]) k.ball([a, b, 0], [p, p * 0.9, 17], C.paper, { k: 9 }); }, at: [x, u, -40], s });
    put({ build: (k) => k.ball([0, 0, 0], [52, 52, 14], [255, 232, 150], { mat: 4 }), at: [F === 'wide' ? 430 : F === 'square' ? 60 : -40, F === 'upright' ? 680 : 590, -90], lump: 0 });
    const hill = (x, u, w, h, c, z) => put({ build: (k) => { k.ball([0, 0, 0], [w, h, 60], c, {}); for (let i = 0; i < 4; i++) k.ball([w * (-0.3 + 0.2 * i), h * (0.55 + 0.1 * S(i * 2)), 44], [w * 0.2, h * 0.09, 12], c.map((v) => Math.min(255, v * 1.12)), { k: 4, rot: [0, 0, 12 - 9 * i] }); }, at: [x, u, z], cell: 60, lump: 3 });
    hill(-420, base, 420, 250, [126, 184, 150], -20); hill(380, base - 10, 480, 300, [112, 174, 146], -30); hill(-60, base - 30, 380, 190, [120, 182, 112], 10); hill(820, base - 30, 380, 230, [110, 172, 108], 14); hill(-860, base - 20, 340, 200, [112, 172, 104], 12);
    for (const [x, u, s] of [[-330, base + 190, 0.32], [-262, base + 206, 0.26], [300, base + 262, 0.3], [90, base + 126, 0.34], [700, base + 170, 0.34], [-760, base + 150, 0.34]]) put({ build: tree(C.wal, [84, 152, 96], [116, 172, 100]), at: [x, u, 80], s, cell: 26 });
    // the far end of the lawn: a hedge, a white fence before it, the little house everybody needs
    const h = [], half = L.half(zw) + 60, n = Math.ceil(half / 105);
    for (let i = -n; i <= n; i++) h.push({ build: (k) => { const t = 170 + 70 * hash(i + 23); for (let j = 0; j < 4; j++) k.ball([-50 + j * 34, t * (0.45 + 0.3 * hash(i * 9 + j)), 8 * S(j * 2)], [54, t * 0.44, 40], j % 2 ? [74, 142, 78] : [94, 158, 80], { k: 10 }); if (i & 1) for (let j = 0; j < 4; j++) k.ball([-50 + j * 34, t * (0.4 + 0.45 * hash(i + j * 5)), 42], 8, j % 2 ? C.pink : C.white, {}); }, at: [i * 105, 0, -60], cell: 24, lump: 4 });
    const shed = [-F_(F, 300, 330, 520), 560]; h.push({ build: outhouse, at: [shed[0], 0, -6], s: 1.12 });
    for (const x of [...Array(2 * n + 4)].map((_, i) => (i - n - 1.5) * 78)) if (Math.abs(x - shed[0]) > 150 && Math.abs(x) < half + 40) h.push({ build: (k) => { const t = 124 + 12 * hash(x); k.box([0, t / 2, 0], [27, t / 2, 9], 8, C.paper, { k: 2 }).box([0, t, 0], [19, 19, 9], 6, C.paper, { rot: [0, 0, 45], k: 4 }); }, at: [x, 0, 24], rot: [0, 0, (hash(x + 7) - 0.5) * 5], cell: 28 });
    for (const [a, b] of [[-half, shed[0] - 140], [shed[0] + 140, half]]) for (const y of [42, 98]) h.push({ build: (k) => k.box([0, 0, 0], [(b - a) / 2, 11, 7], 5, C.bone, {}), at: [(a + b) / 2, y, 12] });
    h.push({ build: tree(C.wal, [92, 158, 74], [132, 184, 84]), at: [F_(F, 330, 420, 640), 0, 10], s: 1.75, cell: 26, lump: 2 });
    for (let i = -n * 2; i <= n * 2; i++) h.push({ build: (k) => { for (let j = 0; j < 4; j++) { const a = (j - 1.5) * 16 * D, l = 26 + 22 * hash(i * 7 + j); k.coil([(j - 1.5) * 8, 0, 0], [(j - 1.5) * 9 + S(a) * l * 0.4, l * 0.6, 4], [(j - 1.5) * 10 + S(a) * l, l * K(a), 6], 7, 2.6, j & 1 ? [120, 180, 84] : [92, 154, 76], { k: 2 }); } }, at: [i * 54 + 20 * hash(i + 21), 0, 40] });
    const e = L.half(260) - 50, bunch = (cols) => (k) => { cols.forEach(([x, hh, c]) => { k.on([x, 0, 0], [0, 0, -x * 0.2], 1.5); flower(hh, c)(k); }); k.on(); };
    return { sky: [[92, 184, 222], [214, 232, 216]], open: true, layers: [
      { ...shot(L, { z: zs, px: 0.62 / q, blur: 7 * q, haze: [206, 226, 214, 0.16], up: [T(0, -30)[1], T(0, top)[1] + 20], objs: sky, ...light }) },
      shot(L, { z: zw, px: 0.72, blur: 7, haze: [206, 224, 190, 0.12], up: [-20, 620], objs: h, ...light }),
      shot(L, { z: 260, px: 0.8, blur: 3.6, up: [-14, 300], half: L.half(260) + 90, objs: [{ build: bunch([[-52, 70, C.pink], [0, 104, C.white], [44, 78, C.gold]]), at: [-e, 0, 0] }, { build: bunch([[-40, 84, C.orange], [10, 62, C.white], [54, 96, C.pink]]), at: [e, 0, 0] }], ...light, feet: [[-e, 46], [e, 46]] }),
      corner(L, F, { build: bunch([[-60, 120, C.pink], [10, 90, C.gold], [70, 110, C.pink]]), s: 1.7, dy: -190 }, { build: (k) => { for (let j = 0; j < 9; j++) { const a = (j - 5) * 11 * D, l = 150 + 60 * hash(j); k.coil([(j - 4) * 16, 0, 0], [(j - 4) * 18 + S(a) * l * 0.4, l * 0.6, 0], [(j - 4) * 20 + S(a) * l, l * K(a), 0], 14, 4, j & 1 ? [120, 180, 84] : [86, 148, 70], { k: 3 }); } }, s: 1.1, dy: -90 }, light)],
      floor: { kind: 2, tile: [21, 21, 150, 0], colors: [[108, 170, 74], [84, 146, 64], [146, 196, 92], [248, 244, 236]], gloss: 0.25, mirror: 0, dusk: 0.66, ...light, haze: [206, 224, 190, 0.16] },
      feet: contact([shed[0], 100, 60, 30], [F_(F, 330, 420, 640), 40, 30, 20], [0, half, 20, 24]) };
  },
  sewer(L, F) {
    const zw = L.zw, top = L.top(zw) + 30, z = [], hang = hung(-220, Math.min(860, top - 80), C.gold), light = { key: [0.70, 0.76, 0.84], sky: [0.42, 0.46, 0.56], ground: [0.34, 0.28, 0.36] }, T1 = [38, 128, 134], glow = { at: [90, 470, 190], color: [0.9, 3.2, 2.5], reach: 240 };
    const drip = (x, up, n, w, long = 1) => z.push({ build: (k) => { for (let i = 0; i < n; i++) { const a = -w + (i + 0.5) * 2 * w / n, l = (36 + hash(i + x) * 90) * long; k.coil([a, 0, 0], [a + 3, -l * 0.5, 6], [a, -l, 4], 12, 7, C.lime, en({ k: 6 })).ball([a, -l, 4], [9, 11, 8], C.lime, en({ k: 3 })); } k.ball([0, 4, 4], [w, 16, 14], C.lime, en({ k: 6 })); }, at: [x, up, 50] });
    z.push(...hang.objs, { build: frame(420, 420, 205, 26, [120, 92, 124]), at: [90, 520, 0] }, { build: (k) => { for (const s of [-1.5, -0.5, 0.5, 1.5]) k.rod([s * 88, -200, 0], [s * 88, 200, 0], 9, 9, [84, 80, 100], EN); }, at: [90, 520, 8] });
    z.push({ build: (k) => { k.on([0, 0, 0], [14, 24, 0]); k.disc([0, 0, 30], 84, 60, 6, T1, EN).ring([0, 0, 88], 80, 17, C.plum, EN).disc([0, 0, 92], 64, 60, 3, C.void, { cut: 1, k: 3, mat: 3 }); for (let i = 0; i < 10; i++) k.ball([K(i * 36 * D) * 80, S(i * 36 * D) * 80, 104], 6, C.gold, EN); k.on(); k.coil([4, -60, 100], [6, -150, 120], [4, -300, 96], 40, 26, C.lime, en({ k: 10 })).coil([-26, -56, 100], [-30, -120, 112], [-26, -190, 104], 20, 11, C.lime, en({ k: 10 })).ball([4, -318, 90], [76, 22, 44], C.lime, en({ k: 12 })); }, at: [-330, 330, 0] });
    z.push({ build: (k) => { for (const s of [-1, 1]) k.rod([s * 62, -900, 0], [s * 62, 900, 0], 10, 10, [96, 92, 112], EN); for (let i = 0; i < 19; i++) k.rod([-62, 880 - i * 94, 0], [62, 880 - i * 94, 0], 8, 8, [96, 92, 112], EN); }, at: [430, 900, 30] });
    z.push(run(L, [-1300, 940], [1300, 940], 28, T1, C.bone, 34), run(L, [-520, -20], [-520, 1700], 24, C.plum, C.gold, 60), { build: wheel(C.red), at: [-520, 600, 100], s: 0.95 }, run(L, [250, 960], [250, 1700], 20, C.plum, C.gold, 60)); drip(20, 920, 8, 80); drip(-700, 920, 7, 66); drip(760, 920, 9, 84);
    z.push(run(L, [680, -20], [680, 1700], 30, T1, C.bone, 50), { build: wheel(C.plum), at: [680, 420, 96], s: 1.1 }, { build: frame(200, 200, 98, 20, [120, 92, 124]), at: [-800, 520, 0] }, { build: frame(200, 200, 98, 20, [120, 92, 124]), at: [900, 560, 0] }, { build: (k) => k.box([0, 18, 0], [1300, 20, 16], 8, [104, 74, 110], EN), at: [0, 0, 4] });
    const far = dreamy(420, 420, [[22, 56, 62], [18, 34, 50]], [[210, 280, 180, 150, [70, 200, 176], 0.9, 0.85], [210, 370, 150, 60, [160, 226, 120], 0.8, 0.8]], null, 0.5), e = L.half(200) - 50;
    const shroom = (list) => (k) => { for (const [x, h, r, c] of list) { k.ball([x, h + 4, 0], [r, r * 0.62, r * 0.7], c, en({ k: 1 })).box([x, h - r + 2, 0], [r * 1.2, r, r], 1, C.bone, { cut: 1, k: 2 }); } for (const [x, h, r] of list) { k.rod([x, 0, 0], [x, h + 6, 0], r * 0.3, r * 0.25, C.bone); for (const [a, b, q] of [[-0.45, 0.28, 0.17], [0.38, 0.2, 0.14], [0.02, 0.42, 0.13]]) k.ball([x + a * r, h + 4 + b * r, r * 0.55], [r * q, r * q * 0.8, 5], C.white, EN); } };
    return { sky: [[74, 84, 104], [70, 30, 68]], layers: [
      shot(L, { z: zw, px: 0.62, blur: 8, haze: [92, 116, 132, 0.12], up: [-24, top], objs: z, lamps: [hang.lamp, glow], ...light, far, holes: [{ x: 90, up: 520, w: 420, h: 420, r: 205 }, { x: -800, up: 520, w: 200, h: 200, r: 98 }, { x: 900, up: 560, w: 200, h: 200, r: 98 }], colors: [[150, 108, 146], [132, 94, 134], [172, 126, 150], [76, 50, 86]], zones: [{ u0: -30, u1: top + 10, tw: 118, th: 56, stagger: 0.5, gap: 7, r: 10, bulge: 9, tilt: 7, col: 0 }] }),
      shot(L, { z: 200, px: 0.8, blur: 4, up: [-14, 330], half: L.half(200) + 90, objs: [{ build: shroom([[-44, 96, 50, C.pink], [30, 148, 64, C.pink], [84, 62, 36, C.gold]]), at: [-e, 0, 0] }, { build: shroom([[-40, 70, 42, C.mint], [34, 116, 56, C.teal]]), at: [e, 0, 0] }], ...light, feet: [[-e + 16, 70], [e, 50]] }),
      corner(L, F, { build: shroom([[-30, 90, 70, C.pink], [90, 60, 46, C.gold]]), s: 1.7, dy: -60 }, { build: (k) => { k.rod([-60, 40, 0], [400, 40, 0], 60, 60, T1, EN).disc([10, 40, 0], 74, 16, 7, C.gold, en({ rot: [0, 90, 0] })); }, s: 1, dy: -40 }, light)],
      floor: { kind: 3, tile: [172, 128, 9, 14], stagger: 0.5, bulge: 7, tilt: 6, seed: 5, colors: [[132, 96, 128], [114, 82, 118], [150, 112, 132], [58, 38, 62]], gloss: 1, mirror: 0.85, dusk: 0.7, lamps: [{ ...hang.lamp, at: [-220, hang.lamp.at[1], zw - 130] }, { ...glow, at: [90, 420, zw - 80], reach: 300 }], ...light, haze: [92, 116, 132, 0.12] },
      feet: contact([-330, 80, 44, 90], [430, 70, 14, 24]) };
  },
};
const F_ = (F, upright, square, wide) => (F === 'wide' ? wide : F === 'square' ? square : upright);
/** two things close to the lens, one low in each corner. dy: how far they are sunk under the frame's edge */
function corner(L, F, a, b, light) {
  const z = -0.30 * L.D, g = L.grow(z), half = L.half(z), low = L.floor - L.eye - L.eye * g;      // the bottom of the frame there, over the floor
  const at = (q, s) => ({ build: q.build, at: [s * (half - 8) + (q.dx || 0), low + (q.dy || 0) * g * 0.8, 0], s: (q.s || 1) * g, cell: 30 });
  return shot(L, { z, px: 0.4 / g, blur: 15 * g, up: [low - 20, low + 330 * g], half: half + 250 * g, objs: [at(a, -1), at(b, 1)], ...light, key: light.key.map((v) => v * 0.8), front: true });
}
const clock = (k) => { k.disc([0, 0, 6], 84, 10, 8, C.teal, EN).disc([0, 0, 14], 68, 6, 4, C.white, EN); for (let i = 0; i < 12; i++) k.ball([S(i * 30 * D) * 54, K(i * 30 * D) * 54, 21], i % 3 ? 4 : 7, C.plum, EN); k.rod([0, 0, 24], [22, 30, 24], 5, 4, C.ink).rod([0, 0, 24], [-44, 12, 24], 4, 3, C.ink); };
const stool = (col) => (k) => { k.disc([0, 138, 0], 60, 12, 9, col, en({ rot: [90, 0, 0] })); for (const [x, z] of [[-1, 1], [1, 1], [-0.6, -1], [0.6, -1]]) k.rod([x * 34, 130, z * 26], [x * 50, 0, z * 36], 8, 7, C.wal, { mat: 8 }); k.rod([-42, 60, 30], [42, 60, 30], 5, 5, C.wal, { mat: 8 }); };
const sack = (k) => { k.ball([0, 66, 0], [68, 74, 50], C.oat, {}).box([0, -40, 0], [120, 41, 120], 1, C.oat, { cut: 1, k: 6 }).coil([0, 130, 0], [0, 142, 0], [0, 162, 0], 30, 42, C.oat, { k: 12 }).ring([0, 138, 0], 27, 6, C.red, { rot: [90, 0, 0], k: 1 }).box([0, 214, 0], [90, 46, 90], 1, C.choc, { cut: 1, k: 2 }); k.on([0, 58, 50]); heap(k, 1.3, 0, C.wal, { k: 1.5 }); k.on(); };
const outhouse = (k) => { const W_ = { mat: 8 }; k.box([0, 130, 0], [94, 130, 50], 5, [186, 112, 84], W_); for (let i = -2; i <= 2; i++) k.rod([i * 36, 0, 51], [i * 36, 258, 51], 1.4, 1.4, C.cocoa, { cut: 1, k: 2 }); k.box([0, 116, 50], [58, 110, 7], 5, C.teal, W_).ball([40, 110, 62], [7, 7, 7], C.gold, EN).disc([0, 176, 60], 19, 10, 1, C.void, { cut: 1, k: 1 }).disc([8, 182, 62], 16, 6, 1, C.teal, W_);
  k.wedge([0, 292, 0], [1, 1, 1], 0.2, 0.2, C.red, {}); for (const s of [-1, 1]) k.box([s * 56, 286, 0], [76, 11, 66], 7, C.plum, { rot: [0, 0, -s * 28], mat: 8 }); };

const HERE = { ...SET, ...PLACES, ...NIGHT };
export const FAR = { garden: 900, ...ENDS, ...NIGHT_ENDS };      // how far the far end of the floor is, where it is not a room's wall
export const hasSet = (theme) => Object.hasOwn(HERE, theme);
export function roomOf(theme, format, W, H) { const t = hasSet(theme) ? theme : 'club', L = lensOf(W, H, FAR[t] || DEEP); return { lens: L, ...HERE[t](L, format, { shot, corner }) }; }
