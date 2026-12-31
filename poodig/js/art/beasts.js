// Poop Dig: what lives in the cake. Ours: a mite like a fat green ant, a fizzer like a shaken pop bottle on feet, a borer like a grub with a drill for a nose. They look along +x; y UP, z toward us.
// Eyes are pictures of their own (they say what state it is in), and so are the lumps of a coat, which are pale here and get the colour of what hit when they are drawn.
const EN = { mat: 3 }, en = (o) => ({ mat: 3, ...o }), K = Math.cos, S = Math.sin, N = [250, 248, 240], INK = [40, 26, 40];
export const LIME = [158, 208, 46], LIMED = [92, 138, 30], SKY = [58, 150, 232], SKYD = [30, 88, 168], VIOLET = [150, 84, 214], VIOLETD = [92, 46, 150], GOLD = [255, 196, 62];

const miteLegs = (q) => (k) => { for (let i = 0; i < 3; i++) { const x = -5 + i * 6, a = [0.55, -0.55, 0][(i + q) % 3] * 7; k.coil([x, -3, 5], [x - 1 + a * 0.4, -5 + 2, 9], [x + a + (i - 1) * 3.500, -16, 7], 2.4, 2, LIMED, EN); } };
const mite = (k) => {
  k.ball([-10, 1.500, 0], [10, 9.500, 9.500], LIME, en({ k: 2 })).ball([1.500, 0, 0], [5.5, 5.5, 6], LIMED, en({ k: 1.500 })).ball([11, 2, 1], [8.500, 8.500, 8], LIME, en({ k: 1.200 }));
  for (const x of [-14, -9]) k.coil([x, 10.500, 1], [x + 1.500, 2, 10.500], [x, -7, 3], 1.3, 1.3, LIMED, en({ k: 0.6 }));      // stripes on its tail
  for (const s of [-1, 1]) k.coil([16, -2.500 + s * 1.500, 4], [24, s * 5 - 3, 5], [22.500, s * 1.6 - 3, 5], 2.5, 1.1, [250, 236, 200], EN);      // the jaws
  for (const s of [0, 1]) k.coil([10 - s * 3, 9, 3 + s * 3], [9 - s * 4, 17, 4], [16 - s * 7, 19 - s, 4], 1.3, 1.2, LIMED, EN).ball([16 - s * 7, 19 - s, 4], 2.2, LIME, EN);
};
const fizzLegs = (q) => (k) => { for (let i = 0; i < 2; i++) { const x = -10 + i * 12, a = (i + q) % 2 ? 2.500 : -2.500; k.coil([x, -7, 5], [x + a * 0.3, -10, 7], [x + a, -14, 6], 3.2, 3, SKYD, EN).ball([x + a + 1.500, -15.500, 7], [4.4, 2.7, 3.6], [255, 236, 214], en({ k: 0.8 })); } };
const fizzer = (k) => {
  k.box([-7, 0, 0], [12, 11, 10.500], 8, SKY, en({ k: 3 })).coil([4, 0, 0], [10, 0, 0], [15, 0, 0], 9.500, 5, SKY, en({ k: 4 }));
  k.ring([-7, 0, 0], 8.2, 3.6, [255, 244, 232], en({ k: 0.6, rot: [0, 90, 0] })).ring([16.500, 0, 0], 3.600, 2.3, [244, 66, 92], en({ rot: [0, 90, 0], k: 0.5 })).ball([19, 0, 0], [2, 2.6, 2.6], INK, EN);      // a label, and the mouth of the bottle
  for (const [x, y, r] of [[-14, 5, 1.9], [-15.500, -3, 1.4], [1, 6, 1.700], [2.500, -5.500, 1.4]]) k.ball([x, y, 9.5 - Math.abs(x + 6) * 0.2], r, [206, 240, 255], EN);
};
const boreLegs = (q) => (k) => { for (let i = 0; i < 3; i++) { const x = -13 + i * 7, a = (i + q) % 2 ? 2 : -2; k.coil([x, -8, 5], [x + a, -12, 7], [x + a * 1.500 + 1, -16, 6], 2.500, 1.200, GOLD, EN); } };
const borer = (k) => {
  for (const [x, r] of [[-14, 8], [-7, 10.500], [1, 11.500]]) k.ball([x, 0, 0], [6.4, r, r], x === -7 ? VIOLETD : VIOLET, en({ k: 0.6 }));
  for (const [x, y] of [[-13, 9], [-6, 11.500], [2, 12]]) k.coil([x, y - 1, 0], [x - 1.500, y + 3, 0], [x - 5, y + 5, 0], 2.500, 0.8, GOLD, EN);      // spines
  k.coil([6, -0.5, 0], [14, -0.5, 0], [25, -0.5, 0], 8.500, 1.1, [206, 210, 222], en({ k: 1 }));      // the drill, and its thread
  for (let i = 0; i < 4; i++) { const x = 8.5 + i * 4, r = 8.2 - i * 1.75; k.coil([x - 1.500, r + 0.2, 1], [x + 0.4, 0, r * 1.75], [x + 2.4, -r - 0.8, 1], 1.35, 1.35, [124, 128, 150], en({ k: 0.3 })); }
};
/* two eyes seen half from the side: the near one larger. how: angry | sleep | scared | shut */
const eyes = (how, lid) => (k) => {
  for (const [x, y, z, s] of [[4.2, 0.6, -1, 0.82], [-3.200, 0, 1, 1]]) {
    if (how === 'sleep') { k.ball([x, y, z], [4.8 * s, 4.4 * s, 2.4], lid, EN).coil([x - 4 * s, y - 0.6, z + 3], [x, y - 4.6 * s, z + 3.4], [x + 4 * s, y - 0.6, z + 3], 0.95, 0.95, INK, EN); continue; }
    if (how === 'shut') { const d = x > 0 ? 1 : -1; k.ball([x + d * 1.2, y, z], [4.6 * s, 3.9 * s, 2.2], N, EN).coil([x + d * 4.6 * s, y - 1.8 * s, z + 3], [x + d * 1.2, y + 1.2, z + 3.4], [x - d * 1.8 * s, y + 1.6 * s, z + 3], 1.25, 1.25, INK, EN); continue; }      // squeezed shut
    const big = how === 'scared' ? 1.1 : 1; k.ball([x, y, z], [4.7 * s * big, 5.2 * s * big, 3], N, EN);
    if (how === 'scared') k.ball([x + 1, y - 0.5, z + 2.6], [1.7 * s, 1.9 * s, 1.6], INK, EN);
    else k.ball([x + 1.6, y - 0.8, z + 2.2], [2.1 * s, 2.7 * s, 1.8], INK, EN).ball([x + 0.2, y + 4.4 * s, z + 1], [6.2 * s, 3.700 * s, 3.8], lid, en({ rot: [0, 0, -30], k: 0.3 }));      // a lid pulled down over it: it means it
  }
};
/* the coat: one more third of it with every hit, from the tail forward; the face looks out to the last */
const blobs = (list, drip = []) => (k) => { for (const [x, y, z, r, f = 0.9] of list) k.ball([x, y, z], [r, r * f, r * 0.8], N, en({ k: 1.6 })); for (const [x, y, l] of drip) k.coil([x, y, 8], [x + 0.6, y - l * 0.5, 9], [x, y - l, 8], 2.3, 2.8, N, en({ k: 1.4 })); };
const coat1 = blobs([[-15, 3, 2, 8], [-9, 9.500, 3, 7.500], [-17, -4, 3, 5.500], [-10, 2, 8, 6.4]], [[-13, -3, 8], [-7, 3, 6]]);
const coat2 = blobs([[-3, 9.500, 4, 8.200], [-6, -8.500, 6, 7.500], [1.500, 0, 8, 7], [3.500, -9, 5, 6.500], [-8, 0.5, 10, 6]], [[-2, -8, 7]]);
const coat3 = blobs([[10, 11.500, 4, 8.500, 0.8], [3, 13, 4, 7], [12, -7.500, 7, 7.200, 0.8], [5, -4, 10, 6.200], [17, 5, 2, 5]], [[17, 6, 8]]);
/* set: a hard cluster of it, with a peak. nug2, nug3: the lumps of the other hits on it */
const nug = (k) => { for (const [x, y, z, r] of [[0, -4, 0, 14], [-9, -7, 3, 8.500], [9, -7, 3, 8.500], [0, 5, 1, 10], [-8, 3, 2, 7.500], [8, 3, 2, 7.500]]) k.ball([x, y, z], [r, r * 0.86, r * 0.8], N, en({ k: 1.500 })); k.coil([-3, 10, 3], [3, 15, 4], [5, 18, 3], 5, 1.6, N, en({ k: 2 })); };
const nug2 = (k) => k.coil([-15, -5, 7], [-2, -13, 12], [14, -6, 8], 4.6, 4.2, N, en({ k: 1 })).ball([-10, 6, 8], [5, 4.500, 4], N, en({ k: 1 }));
const nug3 = (k) => k.coil([-10, 8, 7], [1, 3.500, 12], [11, 7, 7], 4.4, 3.6, N, en({ k: 1 })).ball([13, -11, 7], [4.4, 3.6, 4], N, en({ k: 1 }));
const stuck = {      // what still sticks out of the lump
  mite: (k) => { for (const [x, y, a] of [[-14, 8, 2.500], [14, 8, 0.64], [-16, -8, 3.4], [16, -8, -0.3]]) k.coil([x * 0.6, y * 0.6, 0], [x, y + 2, 0], [x + K(a) * 6, y + S(a) * 6 + 1, 0], 2.500, 1.8, LIMED, EN); for (const s of [-1, 1]) k.coil([s * 3, 12, 2], [s * 6, 19, 2], [s * 10, 18, 2], 1.4, 1.2, LIMED, EN).ball([s * 10, 18, 2], 2.200, LIME, EN); },
  fizzer: (k) => { k.coil([8, 8, 0], [14, 14, 0], [17, 17, 0], 7, 4, SKY, EN).ring([17.500, 17.500, 0], 3.4, 2.1, [244, 66, 92], en({ rot: [90, 45, 0] })); for (const s of [-1, 1]) k.coil([s * 9, -12, 2], [s * 13, -15, 2], [s * 16, -15, 2], 3.2, 3, [255, 236, 214], EN); },
  borer: (k) => { k.coil([8, 7, 0], [14, 12, 0], [21, 18, 0], 7, 1.1, [206, 210, 222], EN); for (const s of [0, 1, 2]) k.coil([-6 - s * 4, 8 - s * 5, 0], [-12 - s * 3, 13 - s * 7, 0], [-16 - s * 2, 14 - s * 8, 0], 2.8, 0.8, GOLD, EN); },
};
export const BEASTS = {
  mite: [27, mite, { cell: 14 }], 'mite-l0': [23, miteLegs(0)], 'mite-l1': [23, miteLegs(1)], 'mite-l2': [23, miteLegs(2)], fizzer: [27, fizzer, { cell: 14 }], 'fizzer-l0': [23, fizzLegs(0)], 'fizzer-l1': [23, fizzLegs(1)], borer: [29, borer, { cell: 14 }], 'borer-l0': [23, boreLegs(0)], 'borer-l1': [23, boreLegs(1)],
  ...Object.fromEntries([['mite', LIMED], ['fizzer', SKYD], ['borer', VIOLETD]].flatMap(([n, c]) => ['angry', 'sleep'].map((e) => ['eye-' + e + '-' + n, [13, eyes(e, c)]]))), 'eye-scared': [13, eyes('scared')], 'eye-shut': [13, eyes('shut')], coat1: [27, coat1], coat2: [27, coat2], coat3: [27, coat3], nug: [24, nug, { lump: 0.5 }], nug2: [24, nug2], nug3: [24, nug3], ...Object.fromEntries(Object.keys(stuck).map((n) => ['stuck-' + n, [27, stuck[n]]])),
};
/** where the eyes sit, how big, and which way the legs count */
export const FIT = { mite: { ex: 11.5, ey: -5.500, es: 1.4, legs: 3 }, fizzer: { ex: 3, ey: -4.500, es: 1.4, legs: 2 }, borer: { ex: -0.500, ey: -4, es: 1.35, legs: 2 } };
