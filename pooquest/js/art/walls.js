// Poop Quest: the grounds. Each area has a floor (one tile of it, from above: numbers for clay.js, FLOOR) and a far wall, which is the one thing here seen from in front: 220 high,
// joined end to end, lit, softly out of focus. The kitchen's came by way of Skid Marks; outdoors it is a hedge and what is behind it.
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
const cupboard = (w, h, body, knob) => (k) => { k.box([0, h / 2, 0], [w / 2 - 3, h / 2, 40], 10, body, { k: 1 }).box([0, h / 2, 38], [w / 2 - 20, h / 2 - 20, 9], 8, body, { k: 1 }).box([0, h / 2, 50], [w / 2 - 36, h / 2 - 36, 6], 6, body, { cut: 1, k: 3 }).ball([w / 2 - 28, h * 0.62, 50], [8, 8, 8], knob, EN); };
const pot = (k) => { k.coil([0, 60, 0], [0, 40, 0], [0, 14, 0], 58, 52, C.pink, EN).box([0, -30, 0], [90, 32, 90], 1, C.pink, { cut: 1, k: 3, mat: 3 }).box([0, 132, 0], [90, 50, 90], 1, C.pink, { cut: 1, k: 3, mat: 3 }).disc([0, 86, 0], 64, 9, 7, C.pink, en({ rot: [90, 0, 0] })).ball([0, 102, 0], [13, 11, 12], C.gold, EN); for (const s of [-1, 1]) k.coil([s * 54, 66, 6], [s * 84, 74, 6], [s * 58, 50, 6], 6, 6, C.gold, EN); };
const pan = (r, col) => (k) => { k.disc([0, -70 - r, 6], r, 8, 6, col, EN).disc([0, -70 - r, 16], r - 8, 6, 3, col, { cut: 1, k: 3, mat: 3 }).rod([0, -74, 6], [0, -8, 6], 6, 5, C.ink); };

/* ------------------------------------------------------------------ the far walls. x from the left, `up` from the wall's foot, z toward us; units of the floor */
const WIDE = 1536, HIGH = ARENA.wall, TURN = 96;      // TURN: what is joined over, at the ends
const linen = (cols, w = 40) => (k) => cols.forEach((c, i) => k.box([i % 2 ? 3 : -2, 7 + i * 13, 0], [w - i * 2, 7, 20], 6, c, { k: 1 }));
const portrait = (w, h, col, back, s = 1) => (k) => { k.box([0, 0, 0], [w / 2 + 9, h / 2 + 9, 6], 5, col, EN).box([0, 0, 8], [w / 2, h / 2, 6], 3, back, { cut: 1, k: 1 }).box([0, 0, 2], [w / 2 + 1, h / 2 + 1, 3], 2, back, {}); k.on([0, -h * 0.05, 9]); heap(k, h / 62 * s, 0, C.wal, {}); k.on(); };
const bar = (h, d, col, o = EN) => (k) => k.box([WIDE / 2 + 40, 0, 0], [WIDE, h, d], Math.min(h, d) * 0.7, col, o);
const from = (name, s) => ({ build: thingOf('prop.' + name), s });

/* outdoors */
const G = [[92, 142, 84], [116, 164, 94], [70, 120, 80]], BARK = [122, 84, 62];
/** a hedge all the way along, h high, but not where skip(x) says */
const hedge = (h, skip) => Array.from({ length: 24 }, (_, i) => i * 64).filter((x) => !skip(x)).map((x, i) => [x, 0, 0, { build: (k) => { for (let j = 0; j < 9; j++) { const r = 19 + 5 * S(i * 3.1 + j * 1.7); k.ball([(j % 3 - 1) * 24 + 7 * S(i + j * 2.3), h * (0.2 + 0.32 * Math.floor(j / 3)) + 4 * S(i * 2 + j), 8 * S(j * 2.9 + i)], [r * 1.1, Math.max(r, h * 0.2), r], G[(i * 2 + j) % 3], { k: 4 }); } if (i % 3 === 0) for (const [a, b] of [[-20, 0.4], [14, 0.72], [26, 0.3]]) k.ball([a, h * b, 26], [5, 5, 5], i % 2 ? C.pink : C.white, {}); } }]);
const gate = (k) => { const W = [238, 226, 200]; for (const s of [-1, 1]) k.box([s * 112, 58, 0], [10, 60, 10], 4, W, { mat: 8 }).ball([s * 112, 122, 0], [11, 9, 11], W, {}); for (const y of [20, 42, 64, 88]) k.box([0, y, 0], [102, 5.4, 4], 3, W, { mat: 8 }); k.rod([-98, 18, 6], [98, 90, 6], 5, 5, W, { mat: 8 }); };
const elm = (k) => { k.coil([0, 0, 0], [6, 60, 0], [0, 120, 0], 13, 9, BARK, { mat: 8 }); for (const [x, y, r, c] of [[0, 140, 40, 0], [-36, 128, 30, 2], [36, 132, 30, 1], [-18, 170, 28, 1], [20, 172, 28, 0]]) k.ball([x, y, -10], [r, r * 0.9, r * 0.7], G[c], { k: 5 }); };
const willow = (k) => { k.coil([0, 0, 0], [-10, 70, 0], [6, 150, 0], 17, 11, BARK, { mat: 8 }); k.ball([4, 166, -6], [62, 30, 26], G[1], { k: 4 }); for (let i = 0; i < 17; i++) { const x = (i - 8) * 11; k.coil([x * 0.5, 178, 8], [x * 1.1, 186 - Math.abs(x) * 0.3, 18], [x * 1.12, 44 + 26 * S(i * 2.3), 14 + 6 * S(i)], 8, 4.4, [[146, 184, 106], [122, 166, 98], [166, 198, 120]][i % 3], { k: 1.6 }); } };
/** what lies beyond, painted; one turn is WIDE, and it is drawn three times over so that it joins up */
const FAR_W = WIDE + TURN + 80, FAR_H = HIGH + 80;
const BEYOND = {
  fields: { sky: [[150, 208, 220], [250, 236, 204]], blobs: [[260, 190, 330, 90, [166, 196, 124], 0.06], [820, 200, 380, 84, [212, 200, 120], 0.06], [1300, 188, 300, 90, [150, 188, 122], 0.06], [560, 236, 360, 80, [188, 208, 130], 0.06], [1080, 240, 420, 76, [140, 180, 116], 0.06], [60, 240, 320, 76, [220, 206, 132], 0.06]] },
  hills: { sky: [[146, 204, 222], [250, 234, 210]], blobs: [[200, 200, 300, 120, [128, 176, 156], 0.05], [660, 190, 280, 130, [146, 188, 160], 0.05], [1180, 200, 380, 130, [122, 170, 152], 0.05], [420, 244, 360, 96, [156, 196, 122], 0.05], [980, 246, 340, 90, [172, 204, 128], 0.05], [1480, 240, 340, 96, [150, 190, 118], 0.05]] },
  water: { sky: [[156, 204, 208], [244, 230, 208]], blobs: [[300, 200, 420, 60, [122, 168, 140], 0.05], [1000, 196, 460, 66, [138, 180, 142], 0.05], [768, 260, 1500, 50, [130, 192, 198], 0.05]] },
};
const CLOUDS = [[180, 84, 70, 17], [230, 74, 46, 20], [700, 66, 80, 16], [650, 58, 44, 17], [1130, 92, 76, 15], [1180, 80, 44, 18]];
/** over the Moon's edge: black, stars, and home, small and a long way up */
const space = () => dreamy(FAR_W, FAR_H, [[14, 12, 30], [44, 38, 70]], [-WIDE, 0, WIDE].flatMap((d) => [[1010 + d + 40, 96, 40, 40, [96, 168, 214], 0.12], [998 + d + 40, 86, 18, 13, [140, 190, 116], 0.3], [1024 + d + 40, 108, 14, 10, [140, 190, 116], 0.3], [1012 + d + 40, 70, 16, 5, [250, 250, 246], 0.4], ...Array.from({ length: 70 }, (_, i) => { const r = 1.6 + 1.8 * Math.abs(S(i * 3.7)); return [(i * 397.3) % WIDE + d + 40, 14 + (i * 71.7) % 190, r, r, [255, 250, 226], 0.5]; })]), null, 0.5);
const beyond = (id) => { const b = BEYOND[id], all = [...CLOUDS.map(([x, y, rx, ry]) => [x, y, rx, ry, [255, 252, 244], 0.4, 0.9]), ...b.blobs]; return dreamy(FAR_W, FAR_H, b.sky, [-WIDE, 0, WIDE].flatMap((d) => all.map(([x, ...q]) => [x + d + 40, ...q])), null, 0.5); };

const R = {
  kitchen: {
    floor: { kind: 1, tile: 128, gap: 1.6, corner: 1, bulge: 0.8, tilt: 0.6, uneven: 0.035, gloss: 0.7, colors: [[250, 240, 212], [246, 231, 194], [230, 182, 84], [214, 192, 146], [0, 0, 0]] }, surround: [56, 34, 22],
    zones: [{ y0: -10, y1: 226, tw: 48, th: 24, stagger: 0.5, col: 0, gap: 2.2, r: 3, bulge: 2, tilt: 1.4 }], colors: [[250, 238, 208], [246, 230, 194], [252, 244, 222], [206, 176, 126]],
    window: { x: 420, up: 154, w: 130, h: 84, r: 14 }, sky: [[[128, 204, 220], [250, 232, 196]], [[70, 206, 150, 74, [150, 192, 118], 0.06], [230, 214, 130, 70, [214, 200, 116], 0.06], [150, 236, 180, 60, [120, 172, 100], 0.06], [200, 50, 36, 14, [255, 252, 244], 0.5]]],
    things: () => { const low = (x, w, col) => [x, 0, 14, { build: cupboard(w, 84, col, C.gold) }], top = (x, w) => [x, 88, 16, { build: (k) => k.box([0, 0, 0], [w / 2, 5, 34], 4, C.white, EN) }]; return [[0, 7, 4, { build: bar(8, 8, C.choc) }], low(136, 88, C.orange), low(228, 92, C.orange), low(322, 92, C.orange), low(418, 96, C.orange), low(514, 92, C.orange), top(370, 388), [420, 154, 0, { build: frame(130, 84, 14, 7, C.white) }], [270, 93, 20, { build: linen([C.white, C.teal, C.white], 22) }], [520, 93, 20, { build: pot, s: 0.36 }], [250, 180, 10, { build: shelf(110, C.wal) }], [226, 189, 12, { build: bottle(11, 28, C.red) }], [252, 189, 12, { build: bottle(13, 22, C.gold) }], [280, 189, 12, { build: bottle(10, 30, C.teal) }],
      low(634, 118, C.teal), [634, 88, 16, { build: (k) => k.box([0, 0, 0], [62, 5, 34], 4, C.white, EN) }], [634, 208, 10, { build: (k) => k.rod([-60, 0, 0], [60, 0, 0], 3.4, 3.4, C.choc, EN) }], [596, 208, 12, { build: pan(26, C.teal), s: 0.5 }], [636, 208, 12, { build: pan(34, C.pink), s: 0.5 }], [676, 208, 12, { build: pan(24, C.plum), s: 0.5 }], low(764, 100, C.teal), low(866, 100, C.teal), top(815, 208), [770, 93, 20, from('plant', 0.6)], [860, 93, 20, { build: linen([C.pink, C.white], 24) }], [815, 172, 0, { build: portrait(70, 44, C.gold, C.paper) }], low(980, 100, C.teal), [980, 88, 16, { build: (k) => k.box([0, 0, 0], [54, 5, 34], 4, C.white, EN) }], [1110, 0, 20, from('stool', 0.95)], [1180, 0, 20, from('bin', 0.95)], low(1276, 96, C.orange), low(1374, 96, C.orange), top(1325, 200), [1290, 93, 20, { build: pot, s: 0.4 }], [1376, 93, 20, { build: bottle(14, 40, C.plum) }], [1325, 176, 10, { build: shelf(130, C.wal) }], [1286, 185, 12, { build: bottle(13, 28, C.mint) }], [1322, 185, 12, { build: bottle(10, 32, C.pink) }], [1356, 185, 12, { build: bottle(14, 24, C.orange) }], [1470, 0, 18, from('plant', 1.0)]]; },
  },
  yard: {
    floor: { units: 1024, px: 1.5, kind: 4, colors: [[226, 202, 164], [214, 186, 148], [156, 180, 116], [244, 220, 146], [196, 200, 146]] }, surround: [40, 66, 44], far: 'fields',
    things: () => [...hedge(96, (x) => x > 620 && x < 860), [740, 0, 10, { build: gate }], [1180, 0, 4, { build: elm, s: 1 }], [300, 0, 4, { build: elm, s: 0.86 }]],
  },
  pasture: {
    floor: { units: 1024, px: 1.5, kind: 5, colors: [[204, 216, 156], [190, 206, 144], [164, 188, 118], [252, 248, 236], [172, 200, 134]] }, surround: [38, 70, 44], far: 'hills',
    things: () => [...hedge(74, () => false), [470, 0, 2, { build: elm, s: 0.8 }], [1240, 0, 2, { build: elm, s: 0.94 }]],
  },
  // round three: the pasture's and the yard's kinds of ground in other colours, so that no new program has to be compiled
  woods: {
    floor: { units: 1024, px: 1.5, kind: 5, colors: [[172, 184, 126], [158, 174, 116], [134, 158, 98], [226, 200, 150], [146, 168, 108]] }, surround: [28, 52, 38], far: 'hills',
    things: () => [...hedge(110, () => false), ...[[90, 1], [330, 0.86], [560, 1.02], [800, 0.9], [1030, 1], [1300, 0.94]].map(([x, s]) => [x, 0, 4, { build: elm, s }])],
  },
  hill: {
    floor: { units: 1024, px: 1.5, kind: 5, colors: [[214, 206, 160], [202, 196, 146], [182, 186, 122], [250, 240, 220], [190, 194, 138]] }, surround: [66, 66, 50], far: 'hills',
    things: () => [...hedge(34, () => false)],
  },
  // round four: the pasture's ground again, in grey
  moon: {
    floor: { units: 1024, px: 1.5, kind: 5, colors: [[186, 184, 194], [174, 172, 184], [152, 150, 166], [222, 220, 228], [164, 162, 178]] }, surround: [22, 20, 36], far: 'space',
    things: () => Array.from({ length: 14 }, (_, i) => [i * 110 + 20, 0, 0, { build: (k) => { for (let j = 0; j < 3; j++) k.ball([(j - 1) * 40, 8, 6 * S(i + j)], [44, 26 + 16 * Math.abs(S(i * 1.9 + j * 2.3)), 26], [[150, 146, 164], [168, 164, 180], [132, 128, 150]][(i + j) % 3], { k: 5 }); } }]),
  },
  pond: {
    floor: { units: 1024, px: 1.5, kind: 6, colors: [[192, 206, 156], [180, 196, 146], [150, 176, 114], [240, 236, 220], [190, 170, 136]] }, surround: [34, 62, 52], far: 'water',
    things: () => [...hedge(40, () => false), [170, 0, 8, { build: willow, s: 1 }], [600, 0, 4, { build: willow, s: 0.86 }], [980, 0, 8, { build: willow, s: 1.02 }], [1350, 0, 4, { build: willow, s: 0.9 }]],
  },
};
const glow = (x) => ({ at: [x, 70, 120], color: [1.5, 1.35, 1.1], reach: 170 });

/** an area's ground: { floor: for the darkroom's floor(), wall: for its picture(), surround } */
export function placeOf(id) {
  const r = R[id] || R.yard, w = r.window; let i = 0;
  // what stands near the left end is there again past the right end, where the picture is joined to itself
  const objs = r.things().flatMap(([x, up, z, o]) => [0, ...(x < TURN + 130 ? [WIDE] : []), ...(x > WIDE - 130 ? [-WIDE] : [])].map((d) => { const q = solid(o.build, [x + d, HIGH - up, z], { cell: 22, lump: 0.5, seed: (i * 1.37) % 19 + 0.5, s: o.s || 1, rot: o.rot }); return q; }).map((q, _, a) => { q.seed = a[0].seed; return q; }).map((q) => { i++; return q; }));
  const T = { kind: 0, tile: 128, gap: 0, corner: 0, bulge: 0, tilt: 0, uneven: 0, gloss: 0 }, open = r.far, holes = open ? [{ x: (WIDE + TURN) / 2, y: HIGH / 2, w: FAR_W, h: FAR_H, r: 0 }] : w ? [{ x: w.x, y: HIGH - w.up, w: w.w, h: w.h, r: w.r }] : [];
  return { surround: r.surround, floor: { units: 512, px: 2, ...T, ...r.floor }, made: JSON.stringify([r.sky || 0, open ? [BEYOND[open], CLOUDS] : 0]) + dreamy + beyond + (open === 'space' ? space : ''), wall: { w: WIDE, h: HIGH, pad: TURN, px: 1.25, ss: 2, blur: 2.6, haze: [250, 240, 236, 0.10], objs, ao: 12, key: open ? [2.0, 1.84, 1.56] : [1.85, 1.68, 1.46], sky: open ? [0.62, 0.66, 0.70] : [0.52, 0.52, 0.58], ground: [0.44, 0.36, 0.34], lamps: open ? [] : [0, 1, 2, 3, 4, 5].map((n) => glow(128 + n * 256)),
    wall: { turn: WIDE, colors: r.colors || [[200, 200, 180]], zones: (r.zones || []).map(({ y0, y1, ...z }) => ({ ...z, y0: HIGH - y1, y1: HIGH - y0 })), holes, far: open === 'space' ? space() : open ? beyond(open) : w && dreamy(280, 200, ...r.sky, null, 0.5) } } };
}
