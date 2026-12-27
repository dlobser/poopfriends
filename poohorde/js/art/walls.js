// Skid Marks: the four places. Each has a floor (one tile of it, from above: numbers for clay.js, FLOOR) and a far wall, which is the one thing here seen from in front: 220 high,
// joined end to end, lit, softly out of focus. What hangs and stands at the walls was made for Poofighter's rooms and came by way of the story studio.
import { C, EN, en, solid } from './clay.js';
import { heap, thingOf } from './things.js';
import { ARENA } from '../core/catalog.js';
const S = Math.sin, K = Math.cos, TAU = Math.PI * 2, D = Math.PI / 180;
/** what is outside the window */
function dreamy(w, h, base, blobs, more, q = 0.25) {
  const c = document.createElement('canvas'); c.width = w * q; c.height = h * q; const g = c.getContext('2d'); g.scale(q, q);
  const v = g.createLinearGradient(0, 0, 0, h); base.forEach((b, i) => v.addColorStop(i / (base.length - 1), `rgb(${b})`)); g.fillStyle = v; g.fillRect(0, 0, w, h);
  for (const [x, y, rx, ry, col, soft = 0.4, a = 1] of blobs) {
    g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1 - soft, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
  }
  if (more) more(g);
  return c;
}
const bottle = (w, h, col, neck = 0.34) => (k) => { k.ball([0, h * 0.42, 0], [w, h * 0.44, w * 0.8], col, EN).box([0, -20, 0], [60, 22, 60], 1, col, { cut: 1, k: 2, mat: 3 }).rod([0, h * 0.7, 0], [0, h * 0.94, 0], w * neck, w * neck, col, en({ k: 4 })).disc([0, h, 0], w * neck + 3, 6, 2.5, C.choc, { rot: [90, 0, 0] }); };
const shelf = (w, col) => (k) => { k.rod([-w / 2, 0, 0], [w / 2, 0, 0], 9, 9, col, { k: 1 }); for (const s of [-1, 1]) k.coil([s * w * 0.36, -4, 0], [s * w * 0.36, -22, 0], [s * w * 0.36, -24, -24], 6, 5, col, { k: 3 }); };
const frame = (w, h, r, t, col) => (k) => { // a rounded frame round a hole
  const a = w / 2, b = h / 2, P = [[0, b], [a - r, b], [a, b], [a, b - r], [a, 0], [a, r - b], [a, -b], [a - r, -b], [0, -b], [r - a, -b], [-a, -b], [-a, r - b], [-a, 0], [-a, b - r], [-a, b], [r - a, b], [0, b]];
  for (let i = 0; i < 16; i += 4) { const q = (j) => [P[(i + j) % 16][0], P[(i + j) % 16][1], 6]; k.rod(q(0), q(1), t, t * 1.06, col, { k: 1 }).coil(q(1), q(2), q(3), t * 1.06, t * 0.95, col, { k: 1 }).rod(q(3), q(4), t * 0.95, t, col, { k: 1 }); }
};
const towel = (col, stripe) => (k) => {
  k.rod([-104, 0, 14], [104, 0, 14], 7, 7, C.gold, EN); for (const s of [-1, 1]) k.ball([s * 106, 0, 10], [12, 12, 14], C.gold, EN);
  for (let i = -3; i <= 3; i++) k.rod([i * 20 - 6, 0, 20], [i * 20 - 6 + S(i) * 4, -150 - (i & 1) * 6, 17], 13, 14, col, { k: 9 });
  k.rod([-66, -108, 32], [54, -108, 32], 5, 5, stripe, { k: 2 }).rod([-66, -126, 32], [54, -126, 32], 4, 4, stripe, { k: 2 });
};
const cupboard = (w, h, body, knob) => (k) => { k.box([0, h / 2, 0], [w / 2 - 3, h / 2, 40], 10, body, { k: 1 }).box([0, h / 2, 38], [w / 2 - 20, h / 2 - 20, 9], 8, body, { k: 1 }).box([0, h / 2, 50], [w / 2 - 36, h / 2 - 36, 6], 6, body, { cut: 1, k: 3 }).ball([w / 2 - 28, h * 0.62, 50], [8, 8, 8], knob, EN); };
const pot = (k) => { k.coil([0, 60, 0], [0, 40, 0], [0, 14, 0], 58, 52, C.pink, EN).box([0, -30, 0], [90, 32, 90], 1, C.pink, { cut: 1, k: 3, mat: 3 }).box([0, 132, 0], [90, 50, 90], 1, C.pink, { cut: 1, k: 3, mat: 3 }).disc([0, 86, 0], 64, 9, 7, C.pink, en({ rot: [90, 0, 0] })).ball([0, 102, 0], [13, 11, 12], C.gold, EN); for (const s of [-1, 1]) k.coil([s * 54, 66, 6], [s * 84, 74, 6], [s * 58, 50, 6], 6, 6, C.gold, EN); };
const pan = (r, col) => (k) => { k.disc([0, -70 - r, 6], r, 8, 6, col, EN).disc([0, -70 - r, 16], r - 8, 6, 3, col, { cut: 1, k: 3, mat: 3 }).rod([0, -74, 6], [0, -8, 6], 6, 5, C.ink); };

/* ------------------------------------------------------------------ the far walls. x from the left, `up` from the wall's foot, z toward us; units of the floor */
const WIDE = 1536, HIGH = ARENA.wall, TURN = 96;      // TURN: what is joined over, at the ends
const linen = (cols, w = 40) => (k) => cols.forEach((c, i) => k.box([i % 2 ? 3 : -2, 7 + i * 13, 0], [w - i * 2, 7, 20], 6, c, { k: 1 }));
const mirror = (r) => (k) => k.disc([0, 0, 2], r, 5, 3, C.gold, EN).disc([0, 0, 6], r - 7, 3, 2, [168, 212, 212], EN).coil([-r * 0.5, r * 0.1, 9], [-r * 0.45, r * 0.5, 9], [-r * 0.05, r * 0.56, 9], 2, 3.4, C.white, EN);
const portrait = (w, h, col, back, s = 1) => (k) => { k.box([0, 0, 0], [w / 2 + 9, h / 2 + 9, 6], 5, col, EN).box([0, 0, 8], [w / 2, h / 2, 6], 3, back, { cut: 1, k: 1 }).box([0, 0, 2], [w / 2 + 1, h / 2 + 1, 3], 2, back, {}); k.on([0, -h * 0.05, 9]); heap(k, h / 62 * s, 0, C.wal, {}); k.on(); };
const bar = (h, d, col, o = EN) => (k) => k.box([WIDE / 2 + 40, 0, 0], [WIDE, h, d], Math.min(h, d) * 0.7, col, o);
const doorOf = (w, h, col) => (k) => { k.box([0, h / 2, 0], [w / 2 + 9, h / 2 + 8, 7], 5, C.white, EN).box([0, h / 2 - 2, 5], [w / 2, h / 2, 6], 4, col, EN); for (const y of [0.28, 0.72]) k.box([0, h * y, 11], [w / 2 - 14, h * 0.17, 3], 4, col, { cut: 1, k: 2, mat: 3 }); k.ball([w / 2 - 10, h * 0.48, 14], [5, 5, 5], C.gold, EN); };
const column = (k) => { const M = [240, 238, 240]; k.box([0, 6, 0], [26, 7, 20], 3, M, EN).box([0, 204, 0], [26, 7, 20], 3, M, EN).ring([0, 17, 0], 18, 4, C.gold, en({ rot: [90, 0, 0] })).ring([0, 192, 0], 17, 4, C.gold, en({ rot: [90, 0, 0] })).rod([0, 14, 0], [0, 196, 0], 18, 16, M, EN); for (const x of [-9, 0, 9]) k.rod([x, 22, 16 - Math.abs(x) * 0.4], [x * 0.9, 188, 14.6 - Math.abs(x) * 0.4], 2, 2, M, { cut: 1, k: 2, mat: 3 }); };
const spot = (k) => k.coil([0, 0, 0], [0, -8, 4], [0, -14, 8], 9, 6, C.ink, EN).ball([0, 3, -2], [8, 4, 6], C.gold, EN);
const from = (name, s) => ({ build: thingOf('prop.' + name), s });

const R = {
  bathroom: {
    floor: { kind: 0, tile: 512 / 6, gap: 3.4, corner: 7, bulge: 1.7, tilt: 1.3, uneven: 0.07, gloss: 0.85, colors: [[247, 214, 212], [246, 236, 220], [0, 0, 0], [150, 200, 196], [0, 0, 0]] }, surround: [58, 26, 48],
    zones: [{ y0: -10, y1: 104, tw: 64, th: 200, col: 4, bulge: 0, tilt: 0, gap: 0, r: 0 }, { y0: 104, y1: 226, tw: 32, th: 32, col: 0, gap: 2.4, r: 4, bulge: 2.4, tilt: 1.6 }], colors: [[244, 178, 188], [240, 166, 180], [250, 204, 206], [120, 178, 176], [150, 208, 202], [150, 208, 202], [150, 208, 202], [150, 208, 202]],
    window: { x: 500, up: 158, w: 120, h: 80, r: 38 }, sky: [[[255, 214, 160], [250, 176, 160]], [[90, 200, 90, 60, [96, 170, 140]], [220, 210, 90, 60, [60, 140, 130]], [170, 60, 24, 24, [255, 246, 214], 0.3]]],
    things: () => [[0, 118, 4, { build: bar(5, 7, C.white) }], [0, 7, 4, { build: bar(8, 8, C.white) }], [500, 158, 0, { build: frame(120, 80, 38, 7, C.plum) }], [110, 0, 26, from('toilet', 0.86)], [190, 138, 8, { build: towel(C.pink, C.white), s: 0.42 }], [300, 0, 26, from('sink', 0.9)], [300, 166, 0, { build: mirror(36) }], [660, 0, 24, from('tub', 0.86)], [700, 168, 0, { build: portrait(48, 52, C.gold, C.mint), rot: [0, 0, -3] }],
      [840, 0, 18, from('plant', 0.95)], [950, 0, 0, { build: doorOf(92, 176, C.teal) }], [1100, 112, 16, { build: shelf(130, C.caramel), s: 1 }], [1066, 121, 16, { build: linen([C.white, C.pink, C.mint], 26) }], [1124, 121, 16, { build: bottle(11, 42, C.plum) }], [1150, 121, 16, { build: bottle(9, 34, C.gold) }], [1100, 0, 22, from('bin', 0.9)], [1220, 0, 26, from('toilet', 0.86)], [1330, 142, 8, { build: towel(C.mint, C.white), s: 0.42 }], [1430, 0, 26, from('sink', 0.9)], [1430, 166, 0, { build: mirror(36) }]],
  },
  kitchen: {
    floor: { kind: 1, tile: 128, gap: 1.6, corner: 1, bulge: 0.8, tilt: 0.6, uneven: 0.035, gloss: 0.7, colors: [[250, 240, 212], [246, 231, 194], [230, 182, 84], [214, 192, 146], [0, 0, 0]] }, surround: [56, 34, 22],
    zones: [{ y0: -10, y1: 226, tw: 48, th: 24, stagger: 0.5, col: 0, gap: 2.2, r: 3, bulge: 2, tilt: 1.4 }], colors: [[250, 238, 208], [246, 230, 194], [252, 244, 222], [206, 176, 126]],
    window: { x: 420, up: 154, w: 130, h: 84, r: 14 }, sky: [[[128, 204, 220], [250, 232, 196]], [[80, 210, 100, 60, [110, 176, 96]], [240, 214, 100, 64, [150, 200, 96]], [200, 50, 36, 14, [255, 252, 244], 0.5]]],
    things: () => { const low = (x, w, col) => [x, 0, 14, { build: cupboard(w, 84, col, C.gold) }], top = (x, w) => [x, 88, 16, { build: (k) => k.box([0, 0, 0], [w / 2, 5, 34], 4, C.white, EN) }]; return [[0, 7, 4, { build: bar(8, 8, C.choc) }], [100, 0, 20, from('fridge', 0.84)], low(228, 92, C.orange), low(322, 92, C.orange), low(418, 96, C.orange), low(514, 92, C.orange), top(370, 388), [420, 154, 0, { build: frame(130, 84, 14, 7, C.white) }], [270, 93, 20, { build: linen([C.white, C.teal, C.white], 22) }], [520, 93, 20, { build: pot, s: 0.36 }], [250, 180, 10, { build: shelf(110, C.wal) }], [226, 189, 12, { build: bottle(11, 28, C.red) }], [252, 189, 12, { build: bottle(13, 22, C.gold) }], [280, 189, 12, { build: bottle(10, 30, C.teal) }],
      [634, 0, 24, from('stove', 0.98)], [634, 208, 10, { build: (k) => k.rod([-60, 0, 0], [60, 0, 0], 3.4, 3.4, C.choc, EN) }], [596, 208, 12, { build: pan(26, C.teal), s: 0.5 }], [636, 208, 12, { build: pan(34, C.pink), s: 0.5 }], [676, 208, 12, { build: pan(24, C.plum), s: 0.5 }], low(764, 100, C.teal), low(866, 100, C.teal), top(815, 208), [770, 93, 20, from('plant', 0.6)], [860, 93, 20, { build: linen([C.pink, C.white], 24) }], [815, 172, 0, { build: portrait(70, 44, C.gold, C.paper) }], [990, 0, 0, { build: doorOf(94, 176, C.red) }], [1110, 0, 20, from('stool', 0.95)], [1180, 0, 20, from('bin', 0.95)], low(1276, 96, C.orange), low(1374, 96, C.orange), top(1325, 200), [1290, 93, 20, { build: pot, s: 0.4 }], [1376, 93, 20, { build: bottle(14, 40, C.plum) }], [1325, 176, 10, { build: shelf(130, C.wal) }], [1286, 185, 12, { build: bottle(13, 28, C.mint) }], [1322, 185, 12, { build: bottle(10, 32, C.pink) }], [1356, 185, 12, { build: bottle(14, 24, C.orange) }], [1470, 0, 18, from('plant', 1.0)]]; },
  },
  laundry: {
    floor: { kind: 2, tile: 128, gap: 1.6, corner: 5, bulge: 0.8, tilt: 1.0, uneven: 0.06, gloss: 0.8, colors: [[219, 238, 216], [223, 240, 221], [182, 216, 232], [198, 222, 210], [0, 0, 0]] }, surround: [22, 42, 58],
    zones: [{ y0: -10, y1: 96, tw: 64, th: 200, col: 4, bulge: 0, tilt: 0, gap: 0, r: 0 }, { y0: 96, y1: 226, tw: 32, th: 32, col: 0, gap: 2.4, r: 4, bulge: 2.4, tilt: 1.6 }], colors: [[158, 206, 228], [146, 196, 222], [182, 220, 234], [214, 232, 222], [206, 232, 200], [206, 232, 200], [206, 232, 200], [206, 232, 200]],
    window: null,
    things: () => { const W = (x) => [x, 0, 24, from('washer', 0.98)]; return [[0, 108, 4, { build: bar(5, 7, C.white) }], [0, 7, 4, { build: bar(8, 8, C.white) }], W(80), W(218), W(356), W(494), [287, 178, 12, { build: shelf(420, C.caramel) }], ...[[110, 15, 42, C.pink], [150, 12, 50, C.plum], [196, 17, 36, C.gold], [240, 12, 48, C.teal], [340, 16, 40, C.orange], [384, 12, 50, C.pink], [430, 17, 36, C.mint], [468, 11, 46, C.plum]].map(([x, w, h, c]) => [x, 187, 12, { build: bottle(w, h * 0.72, c) }]), [290, 187, 12, { build: linen([C.white, C.pink], 22) }],
      [630, 0, 22, from('basket', 0.98)], [630, 158, 0, { build: portrait(64, 60, C.white, C.lemon) }], [770, 0, 0, { build: doorOf(96, 176, C.plum) }], [1040, 196, 8, { build: (k) => { k.coil([-190, 8, 0], [0, -14, 0], [190, 8, 0], 1.8, 1.8, C.white, {}); [[-150, 26, C.pink], [-96, 20, C.gold], [-40, 28, C.white], [24, 22, C.teal], [80, 26, C.plum], [140, 24, C.orange]].forEach(([x, w, c]) => { for (let i = 0; i < 3; i++) k.rod([x + (i - 1) * w * 0.55, -6 + Math.abs(x) * 0.05, 4], [x + (i - 1) * w * 0.55 + 1.5 * S(i + x), -62 - 5 * S(x) + Math.abs(x) * 0.05, 5], w * 0.34, w * 0.36, c, { k: 4 }); }); } }], [900, 0, 22, from('basket', 0.94)], [1040, 0, 22, from('board', 0.9)], [1176, 0, 22, from('bucket', 1.05)], W(1290), W(1428), [1360, 178, 12, { build: shelf(200, C.caramel) }], [1310, 187, 12, { build: bottle(14, 30, C.teal) }], [1360, 187, 12, { build: linen([C.mint, C.white], 22) }], [1412, 187, 12, { build: bottle(13, 34, C.red) }]]; },
  },
  showroom: {
    floor: { kind: 3, tile: 256, gap: 4.4, corner: 0.5, bulge: 0.35, tilt: 0.1, uneven: 0.015, gloss: 1, colors: [[250, 249, 248], [246, 245, 246], [196, 196, 206], [222, 178, 90], [0, 0, 0]] }, surround: [36, 30, 44],
    zones: [{ y0: -10, y1: 226, tw: 128, th: 118, col: 0, gap: 2, r: 2, bulge: 1.4, tilt: 1 }], colors: [[232, 228, 236], [226, 222, 232], [238, 234, 240], [206, 176, 112]],
    window: null,
    things: () => { const out = [[0, 9, 6, { build: bar(10, 10, C.gold) }], [0, 210, 4, { build: bar(6, 8, C.gold) }]]; [0, 256, 512, 768, 1024, 1280].forEach((x) => out.push([x + 24, 0, 26, { build: column }])); [[152, C.pink, 'toilet'], [408, C.teal, 0], [664, C.plum, 'plinth'], [920, C.gold, 0], [1176, C.teal, 'toilet'], [1432, C.pink, 0]].forEach(([x, c, n]) => { if (n) out.push([x, 0, 16, { build: (k) => k.box([0, 9, 0], [66, 10, 40], 4, C.white, EN).box([0, 20, 0], [60, 3, 36], 2, C.gold, EN) }], [x, 22, 20, from(n, n === 'plinth' ? 0.8 : 0.88)], [x - 84, 0, 34, from('post', 0.86)], [x + 84, 0, 34, from('post', 0.86)], [x, 212, 40, { build: spot }]); else out.push([x, 122, 0, { build: portrait(104, 84, C.gold, c, 0.92) }], [x - 70, 0, 26, from('plant', 0.86)], [x + 70, 0, 26, from('plant', 0.86)]); }); return out; },
  },
};
const glow = (x) => ({ at: [x, 70, 120], color: [1.5, 1.35, 1.1], reach: 170 });

/** a room: { floor: for the darkroom's floor(), wall: for its picture(), surround } */
export function placeOf(id) {
  const r = R[id] || R.bathroom, w = r.window; let i = 0;
  // what stands near the left end is there again past the right end, where the picture is joined to itself
  const objs = r.things().flatMap(([x, up, z, o]) => [0, ...(x > 0 && x < TURN + 100 ? [WIDE] : []), ...(x > WIDE - 100 ? [-WIDE] : [])].map((d) => solid(o.build, [x + d, HIGH - up, z], { cell: 22, lump: 0.5, seed: (i * 1.37) % 19 + 0.5, s: o.s || 1, rot: o.rot }))).map((o) => { i++; return o; });
  return { surround: r.surround, floor: { units: 512, px: 2, ...r.floor }, wall: { w: WIDE, h: HIGH, pad: TURN, px: 1.25, ss: 2, blur: 2.6, haze: [250, 240, 236, 0.10], objs, ao: 12, key: [1.85, 1.68, 1.46], sky: [0.52, 0.52, 0.58], ground: [0.44, 0.36, 0.34], lamps: [0, 1, 2, 3, 4, 5].map((n) => glow(128 + n * 256)),
    wall: { turn: WIDE, colors: r.colors, zones: r.zones.map(({ y0, y1, ...z }) => ({ ...z, y0: HIGH - y1, y1: HIGH - y0 })), holes: w ? [{ x: w.x, y: HIGH - w.up, w: w.w, h: w.h, r: w.r }] : [], far: w && dreamy(280, 200, ...r.sky, null, 0.5) } } };
}
