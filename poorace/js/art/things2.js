// The Runs, round 2: the other things on the track. Same units and anchors as things.js, which gathers them.
// A block is tall and narrow (go round), a low thing is low, a wall runs away from us across all three lanes in pieces like the pipe, a flyer faces left
// and trails speed lines, a roller is round. Nothing here has the gold rim of a snack. What lies flat is modelled in a frame of its own: x right, y away, z up.
import { C, EN, en } from './clay.js';
const K = Math.cos, S = Math.sin, D = Math.PI / 180, TAU = Math.PI * 2, EYE = [26, 17, 25];
const TILT = 35, FLAT = [TILT - 90, 0, 0], UP = { rot: [90, 0, 0] }, up = (o) => ({ rot: [90, 0, 0], ...o }), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const N = C.snow, WARN = [252, 192, 44], DARK = [84, 34, 84], POO = [112, 66, 36], POOL = [146, 92, 52], WOOD = [226, 176, 108], DUCK = [255, 206, 48], BEAK = [240, 112, 36], PALE = [240, 226, 204];

/** two cross eyes: the point between them, radius of an eye, half the distance, brow colour. (Clay frames do not nest, so this keeps to the frame it is called in.) */
function glare(k, [X, Y, Z], u, e, brow) { for (const s of [-1, 1]) k.ball([X + s * e, Y, Z], [u, u * 1.15, u * 0.6], EYE, EN).ball([X + s * e - u * 0.3, Y + u * 0.4, Z + u * 0.5], [u * 0.34, u * 0.36, u * 0.22], N, EN).rod([X + s * (e + u * 1.1), Y + u * 1.8, Z + 1], [X + s * (e - u * 0.75), Y + u * 0.85, Z + 2], u * 0.34, u * 0.4, brow, EN); }
/** speed lines to the right of something */
const lines = (k, list) => { for (const [x, y, l, r] of list) k.rod([x, y, -4], [x + l, y, -4], r, r * 0.35, N, EN); };
const drip = (k, x, y, z, l, r, c = POO) => k.coil([x, y, z], [x + 0.6, y - l * 0.6, z + 1], [x, y - l, z], r * 0.8, r, c, en({ k: 3 })).ball([x, y - l, z], [r * 1.25, r * 1.45, r * 1.2], c, en({ k: 2 }));

/* ---- tall: go round */
const BUCK = [44, 150, 190];
function mopHead(k, n = 11) {      // hanging from 0, about 34 to each side and 62 down
  k.ball([0, 2, 0], [22, 13, 18], C.white, { k: 4 }); for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2, x = a * 33, l = 54 + 9 * S(i * 2.3) - 13 * a * a, z = 16 * K(a * 1.3); k.coil([a * 14, 4, z * 0.5], [x * 1.05, 2, z + 3], [x + 3 * S(i * 1.9), -l, z - 1], 6.6, 5.2, i % 3 === 1 ? C.oat : C.white, { k: 1.4 }); }
  k.box([0, 11, 2], [17, 7, 11], 5, [226, 60, 66], EN); }
function bucket(k) { k.coil([0, 8, 0], [0, 34, 0], [0, 58, 0], 30, 38, BUCK, EN).disc([0, 92, 0], 60, 30, 2, BUCK, up({ cut: 1, k: 1.5 })).disc([0, -40, 0], 60, 40, 2, BUCK, up({ cut: 1, k: 3 })).ring([0, 61, 0], 38, 4.6, N, en({ ...UP, k: 1 })).disc([0, 62, 0], 34, 3, 2, [98, 78, 58], en(UP)).ball([-17, 65, 14], [7, 4, 6], [190, 180, 156], EN).ball([18, 65, 10], [5, 3.4, 5], [190, 180, 156], EN);
  k.coil([-39, 57, 6], [0, 2, 62], [39, 57, 6], 2.6, 2.6, C.chrome, EN).rod([-11, 25, 40], [11, 25, 40], 4.6, 4.6, N, EN); }
function mop(k) { k.on([0, 9, 0], [17, 0, 0]); bucket(k); k.on(); k.rod([-1, 66, 14], [3, 150, 4], 5, 5, WOOD, { mat: 8 }); k.on([4, 172, 6], [8, 0, -5]); mopHead(k); k.on(); }
function mopHit(k) { k.on([-52, 34, 0], [20, 0, -66]); bucket(k); k.on(); k.rod([-6, 56, 14], [74, 100, 14], 5, 5, WOOD, { mat: 8 }); k.on([92, 112, 16], [0, 0, -58]); mopHead(k); k.on(); k.ball([34, 8, 24], [44, 7, 14], [150, 122, 92], EN).ball([66, 7, 32], [28, 6, 9], [150, 122, 92], en({ k: 6 })); }

const SIGN = [255, 208, 40], INK = [62, 30, 58];
function board(k) {      // 80 wide, 170 high, its foot on 0
  k.plate([0, 86, 0], [38, 84, 5], 13, 4, SIGN, EN).plate([0, 156, 0], [15, 5.6, 14], 5.4, 1, SIGN, { cut: 1, k: 1.4, mat: 3 }).plate([0, 4, 0], [20, 12, 14], 8, 1, SIGN, { cut: 1, k: 1.4, mat: 3 });
  for (const [a, b, c, d, r] of [[-1, 0, 22, 14, 6], [22, 14, 27, 32, 5], [-1, 0, 15, -14, 6], [15, -14, 32, -10, 5], [-1, 0, -14, 22, 7.4], [-13, 20, -29, 9, 4.6], [-12, 21, 6, 32, 4.6]]) k.rod([a, 91 + b, 7], [c, 91 + d, 7], r, r * 0.9, INK, EN);
  k.ball([-22, 125, 7], [9.6, 9.6, 5], INK, EN); for (let i = 0; i < 3; i++) k.coil([-22 + i * 17, 57, 6.4], [-16 + i * 17, 64, 6.4], [-9 + i * 17, 57, 6.4], 2.8, 2.8, INK, EN);
  k.plate([0, 38, 5], [29, 6.4, 2.4], 3, 1, [226, 44, 54], EN); }
function sign(k) { k.on([5, 5, -34], [14, -16, 0]); k.plate([0, 84, 0], [36, 82, 4.6], 13, 4, mix(SIGN, POOL, 0.42), EN); k.on(); k.on([-1, 2, 14], [-3, -16, 0]); board(k); k.on(); k.ball([0, 170, -4], [27, 7, 13], [226, 44, 54], EN); }
function signHit(k) { k.on([-54, 22, -8], [26, 14, -52]); k.plate([0, 84, 0], [36, 82, 4.6], 13, 4, mix(SIGN, POOL, 0.42), EN); k.on(); k.on([-34, 5, 16], [22, -12, -78]); board(k); k.on(); }

const WICK = [214, 158, 96];
function basket(k) { for (let r = 0; r < 5; r++) { k.ring([0, 9 + r * 15.4, 0], 27 + r * 2.7, 8.6, r & 1 ? WICK : mix(WICK, C.wal, 0.25), { ...UP, k: 1.6 }); } k.disc([0, 40, 0], 30, 38, 4, mix(WICK, C.wal, 0.5), UP); for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; k.rod([K(a) * 36, 7, S(a) * 36], [K(a) * 47, 73, S(a) * 47], 2.6, 2.6, mix(WICK, C.wal, 0.55), { k: 1 }); }
  k.ring([0, 80, 0], 41, 6.6, mix(WICK, C.snow, 0.2), { ...UP, k: 1 }); for (const s of [-1, 1]) k.coil([s * 42, 78, 10], [s * 56, 62, 12], [s * 41, 56, 10], 3.6, 3.6, mix(WICK, C.wal, 0.5), {}); }
function heap(k) {      // the washing: from 78 to 190
  k.ball([0, 88, 0], [38, 24, 32], [120, 186, 206], { k: 3 }).ball([-15, 108, 6], [27, 17, 24], C.pink, { k: 2 }).ball([17, 118, 4], [25, 17, 22], C.white, { k: 2 }).ball([-4, 137, 2], [24, 15, 20], [250, 188, 52], { k: 2 }).ball([5, 157, 0], [18, 13, 16], [120, 186, 206], { k: 2 });
  for (const [x, y, z, a] of [[-25, 107, 24, 20], [-8, 117, 25, -10], [-20, 95, 27, 60]]) k.coil([x - 6, y - 3, z], [x, y + 2, z + 3], [x + 6, y - 2, z], 1.4, 1, mix(C.pink, C.ink, 0.35), { k: 1 });
  { const rot = [0, 24, -12]; k.plate([24, 118, 25], [18, 10, 3.4], 5, 3, C.white, { k: 2, rot }).plate([22, 109, 25], [7, 9, 3.4], 5, 3, C.white, { k: 5, rot }).box([26, 126, 26], [18.6, 2.6, 4], 2, C.pink, { rot }).ball([23, 110, 29], [5, 7, 1.8], POOL, { k: 2, rot }); }      // somebody's pants, with a mark
  k.coil([-18, 146, 14], [-40, 138, 20], [-36, 104, 24], 8, 8.6, C.white, { k: 2 }).coil([-36, 104, 24], [-37, 94, 26], [-48, 90, 28], 8.6, 7.4, C.white, { k: 3 }); for (const y of [118, 127]) k.ring([-38, y, 21], 7.6, 2.4, C.red, { ...UP, k: 1 });
  k.coil([4, 164, 0], [6, 182, 2], [15, 187, 4], 9, 6, C.lilac, { k: 3 }).ball([16, 186, 4], [7, 6, 6], C.lilac, { k: 2 }); }
function laundry(k) { k.on([0, 6, 0], [15, 0, 0], 0.97); basket(k); k.on(); k.on([0, 7, 6], null, 0.95); heap(k); k.on(); }
function laundryHit(k) { k.on([-56, 42, 0], [18, 0, -64]); basket(k); k.on(); k.on([-46, 34, 8], [0, 0, -78], 0.98); heap(k); k.on(); k.ball([40, 104, 10], [15, 9, 10], C.pink, { rot: [0, 0, 30] }).ball([86, 122, 8], [15, 9, 10], C.lilac, { rot: [0, 0, -20] }); }

const CACT = [74, 158, 84], TERRA = [220, 106, 62];
function pot(k) { k.coil([0, 6, 0], [0, 24, 0], [0, 40, 0], 25, 34, TERRA, {}).disc([0, -40, 0], 60, 40, 2, TERRA, up({ cut: 1, k: 3 })).disc([0, 78, 0], 60, 32, 2, TERRA, up({ cut: 1, k: 1 })).disc([0, 47, 0], 39, 8, 5, mix(TERRA, C.snow, 0.12), UP).disc([0, 55, 0], 32, 3, 2, C.cocoa, UP); }
function cactusBody(k, cross) {      // stands on 0, 136 high
  k.coil([0, 0, 0], [-2, 60, 0], [1, 108, 0], 21, 23, CACT, EN); for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 2.2; k.coil([S(a) * 21, 4, K(a) * 21], [S(a) * 24, 60, K(a) * 24], [S(a) * 13, 124, K(a) * 13], 3, 2.4, mix(CACT, C.snow, 0.2), en({ k: 3 })); }
  k.coil([-14, 44, 0], [-42, 40, 2], [-38, 78, 2], 11, 10, CACT, en({ k: 4 })).coil([14, 62, 0], [40, 58, 2], [37, 98, 2], 10, 9, CACT, en({ k: 4 }));
  for (const [x, y, z, a, b] of [[-23, 24, 8, -1, 0.1], [23, 34, 8, 1, 0], [-22, 66, 9, -1, 0.3], [22, 104, 8, 1, 0.3], [-20, 108, 9, -1, 0.5], [-48, 60, 4, -1, 0], [-39, 90, 4, -0.2, 1], [-28, 72, 5, 1, 0.3], [47, 78, 4, 1, 0], [39, 109, 4, 0.3, 1], [-6, 26, 24, -0.4, 0.2], [9, 40, 24, 0.5, 0.2], [-5, 52, 25, -0.3, 0.4], [12, 118, 18, 0.6, 0.6]]) k.rod([x, y, z], [x + a * 8, y + b * 8, z + 4], 1.6, 0.5, C.white, EN);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.ball([1 + K(a) * 10, 134 + S(a) * 4, S(a) * 9], [8, 5, 7], C.pink, en({ k: 1.4 })); } k.ball([1, 138, 0], [6, 5, 6], C.gold, EN);
  if (cross) { glare(k, [0, 88, 27], 5.6, 9.6, [34, 92, 52]); k.coil([-8, 71, 29], [0, 78, 31], [9, 71, 29], 2, 2, [40, 30, 40], EN); } }
function cactus(k) { k.on([0, 9, 0], [15, 0, 0]); pot(k); k.on(); k.on([0, 54, 8], [3, 0, 0], 0.95); cactusBody(k, 1); k.on(); }
function cactusHit(k) { k.on([-54, 38, 0], [20, 0, -62]); pot(k); k.on(); k.on([-8, 52, 8], [0, 0, -64], 0.96); cactusBody(k, 1); k.on(); k.ball([12, 9, 20], [22, 9, 12], C.cocoa, { k: 3 }).ball([36, 6, 26], [16, 6, 9], C.cocoa, { k: 4 }).ball([66, 5, 20], [6, 5, 5], C.cocoa, {}); }

const STAVE = [156, 92, 58];
function barrelBody(k) {      // 150 high
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * Math.PI * 1.02, x = S(a), z = K(a); k.coil([x * 33, 3, z * 33], [x * 45, 74, z * 45], [x * 33, 146, z * 33], 7.6, 7.6, i & 1 ? STAVE : mix(STAVE, WOOD, 0.22), { mat: 8, k: 0.8 }); }
  k.coil([0, 26, 0], [0, 74, 0], [0, 122, 0], 32, 32, mix(STAVE, C.ink, 0.4), {}); for (const [y, R] of [[17, 45.6], [50, 52.4], [101, 52], [133, 45]]) k.disc([0, y, 0], R, 5.6, 2, [132, 142, 158], up({ mat: 10 })); for (const [y, R] of [[17, 46], [50, 52.8], [101, 52.4], [133, 45.4]]) k.ball([-9, y, R - 0.6], [2.6, 2.6, 2], C.chrome, EN).ball([10, y, R - 0.6], [2.6, 2.6, 2], C.chrome, EN); }
function ooze(k) { k.ball([0, 146, 0], [35, 17, 33], POO, EN).ball([-13, 160, 5], [16, 14, 14], POO, en({ k: 5 })).ball([12, 157, 3], [19, 14, 16], POO, en({ k: 5 })).ball([2, 171, 2], [14, 12, 12], POO, en({ k: 6 })).coil([2, 172, 2], [4, 186, 2], [-6, 187, 3], 8, 3, POO, en({ k: 4 })); drip(k, -24, 146, 35, 34, 6.4); drip(k, -5, 146, 44, 66, 7.6); drip(k, 17, 146, 41, 24, 6); drip(k, 34, 146, 26, 46, 5.4); k.ball([19, 166, 14], [5.4, 5.4, 5], POOL, EN).ball([-20, 158, 17], [4.4, 4.4, 4], POOL, EN); }
function barrel(k) { k.on([0, 9, 0], [13, 0, 0], 0.93); barrelBody(k); ooze(k); k.on(); }
function barrelHit(k) { k.on([-56, 40, 0], [14, 0, -84]); barrelBody(k); k.disc([0, 148, 0], 32, 5, 3, POO, en(UP)); k.on(); k.ball([112, 14, 14], [36, 13, 20], POO, EN).ball([96, 32, 6], [20, 24, 18], POO, en({ k: 8 })).ball([134, 7, 22], [18, 6, 11], POO, en({ k: 6 })); for (const [x, y, r] of [[116, 58, 6], [100, 76, 5], [134, 44, 4.4], [124, 86, 3.4]]) k.ball([x, y, 12], r, POO, EN); }

/* ---- low: over it */
const SUD = [226, 244, 250];
const suds = (k, list) => { for (const [x, y, z, r] of list) k.ball([x, y, z], r, SUD, en({ k: 1.2 })); };
function soapBar(k) { k.plate([0, 0, 0], [37, 23, 11], 17, 8, [255, 128, 178], EN).plate([0, 0, 9.6], [25, 13, 3], 10, 2, [255, 178, 208], en({ k: 1 })).coil([-12, 0, 12.6], [0, 9, 13.6], [12, 0, 12.6], 2.6, 2.6, [232, 78, 140], EN); }
function soap(k) { k.ball([0, 3, 4], [54, 5, 20], [186, 226, 240], EN); k.on([-2, 25, 0], [-38, -10, 7]); soapBar(k); k.on(); suds(k, [[-46, 11, 8, 11], [-33, 9, 18, 9], [-20, 7, 22, 7.4], [38, 12, 12, 12.6], [49, 9, 4, 9], [24, 7, 22, 8], [2, 6, 25, 6.4], [-50, 25, -4, 6], [45, 28, 2, 6.4], [33, 47, 2, 4.6], [-26, 49, 6, 4]]); k.ball([-49, 14, 17], [2.6, 3, 2], N, EN).ball([34, 17, 22], [3, 3.4, 2], N, EN); }
function soapHit(k) { k.ball([0, 3, 4], [58, 5, 20], [186, 226, 240], EN); k.on([10, 64, 0], [-20, -10, 38]); soapBar(k); k.on(); suds(k, [[-44, 12, 8, 12], [-24, 10, 18, 10], [30, 11, 14, 11.6], [48, 9, 4, 9], [6, 12, 16, 10], [-48, 44, 0, 6.4], [-36, 66, 0, 4.6], [50, 38, 0, 6], [-20, 86, 0, 5], [46, 88, 0, 4]]); }

/** a rubber duck looking left, its belly on 0: about 66 long, 58 high */
function ducky(k, cross = 1, c = DUCK) { k.ball([6, 17, 0], [29, 17, 20], c, EN).coil([24, 20, 0], [36, 24, 0], [38, 36, 0], 11, 3.4, c, en({ k: 6 })).ball([-11, 40, 0], [18, 17, 17], c, en({ k: 4 })).coil([6, 24, 17], [18, 14, 22], [28, 26, 15], 8, 3.6, mix(c, BEAK, 0.22), en({ k: 2 })).ball([-29, 37, 2], [11, 4.4, 9], BEAK, en({ k: 1 })).ball([-27, 32, 2], [8, 3.4, 7], mix(BEAK, C.ink, 0.15), en({ k: 1 })).coil([-10, 55, 0], [-7, 61, 0], [-2, 60, 0], 4, 1.6, c, en({ k: 3 }));
  if (cross > 1) for (const s of [-1, 1]) k.rod([-22, 43 - s * 5, 15], [-13, 43 + s * 5, 15], 1.9, 1.9, EYE, EN); else k.ball([-18, 43, 13.6], [4.6, 5.4, 3.4], EYE, EN).ball([-20, 45.4, 16], [1.7, 1.9, 1.2], N, EN).ball([-27.4, 43, 6], [2.6, 5, 4], EYE, EN).rod([-26, 48, 13], [-11, 53, 13], 2.2, 2.4, [150, 84, 20], EN); }
function duck(k) { k.on([0, 0, 0], FLAT); k.plate([0, 0, 0], [56, 25, 3], 24, 2.4, [120, 196, 214], EN); k.on(); k.on([2, 3, 4], [9, -20, 0], 0.98); ducky(k); k.on(); for (const [x, y, r] of [[-44, 8, 5.4], [-50, 18, 3.4], [47, 9, 5]]) k.ball([x, y, 8], r, SUD, EN); }
function duckHit(k) { k.on([0, 0, 0], FLAT); k.plate([0, 0, 0], [58, 27, 3], 24, 2.4, [120, 196, 214], EN); k.on(); k.on([8, 34, 4], [6, -20, -46], 0.96); ducky(k, 2); k.on(); for (const s of [-1, 1]) k.coil([s * 50, 10, 8], [s * 60, 20, 8], [s * 60, 34, 8], 3.4, 1.4, [150, 214, 230], EN); }

const BAN = [255, 214, 56], INNER = [255, 242, 196];
function peelSkin(k, pts) { for (const [a, b, c] of pts) { k.coil(a, b, c, 11, 4.6, BAN, en({ k: 3 })); k.coil([a[0], a[1] - 2, a[2] + 7], [b[0] * 0.98, b[1] - 5, b[2] + 8], [c[0] * 0.96, c[1] - 0.6, c[2] + 5], 6, 2.2, INNER, en({ k: 1 })); k.ball(c, [4, 3.4, 4], C.choc, EN); } }
function peel(k) { peelSkin(k, [[[-3, 38, -4], [-26, 44, -8], [-50, 7, -6]], [[4, 38, -4], [32, 46, -8], [54, 7, -4]], [[-2, 36, 4], [-20, 42, 20], [-24, 7, 32]], [[3, 36, 4], [22, 40, 20], [27, 6, 30]]]); k.coil([0, 34, 0], [1, 50, 0], [8, 58, 0], 13, 5, BAN, en({ k: 4 })).ball([9, 59, 0], [5.4, 4.6, 5], C.choc, EN); for (const [x, y, z] of [[-34, 33, 1], [36, 34, 2], [-16, 43, 14]]) k.ball([x, y, z], [3.4, 2, 2], C.wal, en({ k: 1 })); }
function peelHit(k) { k.on([0, 88, 0], [0, 0, 158]); peelSkin(k, [[[-3, 38, -4], [-22, 56, -8], [-56, 40, -6]], [[4, 38, -4], [26, 58, -8], [54, 46, -4]], [[-2, 36, 4], [-14, 52, 20], [-24, 78, 20]], [[3, 36, 4], [16, 50, 20], [24, 74, 16]]]); k.coil([0, 38, 0], [1, 20, 0], [8, 6, 0], 13, 5, BAN, en({ k: 4 })).ball([9, 4, 0], [5.4, 4.6, 5], C.choc, EN); k.on(); }

const HAND = [44, 168, 170];
/** a toilet brush along x: the bristles left of 0, the handle to the right, 112 long */
function brushy(k) { k.rod([-6, 0, 0], [52, 0, 0], 5, 6, HAND, EN).ball([54, 0, 0], [9, 8, 8], HAND, en({ k: 2 })).ring([58, 0, 0], 5, 2.4, N, EN).disc([-5, 0, 0], 13, 4, 2, HAND, en({ rot: [0, 90, 0] })); k.coil([-16, 0, 0], [-30, 0, 0], [-42, 0, 0], 13, 12, C.oat, { k: 1 });
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + r * 0.5, x = -13 - r * 9.6; k.rod([x, K(a) * 9, S(a) * 9], [x - 2, K(a) * 21, S(a) * 21], 3.8, 2.2, r > 1 && i % 2 ? POOL : N, { k: 0.8 }); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.rod([-44, K(a) * 6, S(a) * 6], [-56, K(a) * 12, S(a) * 12], 3.8, 2.2, i % 2 ? POOL : N, { k: 0.8 }); } k.ball([-36, 9, 15], [12, 9, 7], POO, en({ k: 3 })); }
function brush(k) { k.on([0, 0, 0], FLAT); k.plate([-26, 0, 0], [31, 21, 2.6], 18, 2, POO, EN); k.on(); k.on([2, 25, 4], [16, 14, -8]); brushy(k); k.on(); }
function brushHit(k) { k.on([0, 0, 0], FLAT); k.plate([-16, 0, 0], [38, 23, 2.6], 20, 2, POO, EN); k.on(); k.on([-4, 60, 4], [16, 14, 52], 0.9); brushy(k); k.on(); for (const [x, y, r] of [[-54, 34, 5], [-60, 52, 3.6], [20, 14, 4.6], [-44, 72, 3.4]]) k.ball([x, y, 6], r, POO, EN); }

/* ---- right across: over it. Pieces like the pipe's: they run away from us, and those of three lanes join up (a lane is 174 deep here) */
const across = (hit, build) => (k) => { k.on([0, hit ? 5 : 0, 0], [TILT, -12, hit ? -10 : 0]); build(k, hit); k.on(); };
const HOSE = [64, 172, 78];
const hose = (k, hit) => { for (let i = 0; i < 11; i++) { const z = -88 + i * 16.6, q = hit ? 1 - 0.55 * Math.exp(-(((i - 5) / 2) ** 2)) : 1; k.ring([(hit ? 9 : 4) * S(i * 1.9), 7 + 25 * q, z], 24, 8, i % 3 === 1 ? mix(HOSE, C.lemon, 0.45) : i % 3 ? mix(HOSE, C.ink, 0.14) : HOSE, en({ rot: [(1 - q) * 70, 20, 0], k: 1 })); }      // a coil of it, turn after turn
  k.coil([-18, 14, 82], [-30, 6, 96], [-20, 8, 104], 8, 8, HOSE, en({ k: 2 })).rod([-20, 8, 100], [2, 8, 106], 9.6, 7, WARN, EN).disc([4, 8, 106.6], 8, 3, 1.4, DARK, en({ rot: [0, 78, 0] })); if (hit) for (const [x, y, z, r] of [[-34, 66, 20, 6], [-46, 82, 14, 4.6], [-24, 92, 10, 5], [-10, 80, 4, 3.6]]) k.ball([x, y, z], r, [150, 220, 230], EN); };
const ducks = (hit) => (k) => { const lift = hit ? 5 : 0; k.on([0, lift, 0], [TILT, -12, 0]); k.box([0, 4, -8], [27, 5, 92], 4, [120, 196, 214], EN); k.on();      // three in a row on a strip of water
  [-70, -12, 46].forEach((z, i) => { const y = 8, Y = y * K(TILT * D) - z * S(TILT * D), Z = y * S(TILT * D) + z * K(TILT * D); k.on([-0.208 * Z, Y + lift + (hit ? [4, 22, 9][i] : 0), 0.978 * Z], [12, hit ? [-60, 16, 40][i] : -16, hit ? [16, -34, 20][i] : 0]); ducky(k, hit && i === 1 ? 2 : 1, i === 1 ? [255, 172, 60] : DUCK); k.on(); }); };
const tape = (k, hit) => { for (const z of [-80, 80]) k.disc([0, 5, z], 22, 5, 3, DARK, en(UP)).rod([0, 8, z], [0, 58, z], 6, 6, N, EN).disc([0, 33, z], 7.4, 7, 2, [226, 44, 54], en(UP)).ball([0, 63, z], 10.4, WARN, EN); const n = 9; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5, sag = 7 - 28 * u * u * (hit ? -1.6 : 1) - (hit ? 14 : 0), y = 46 - sag; k.box([-3, y, u * 150], [18, 3, 9.2], 1.6, i & 1 ? DARK : WARN, en({ rot: [0, 0, hit ? 52 - i * 13 : 42], k: 0.5 })); } };

/* ---- flying at you: they look left */
const PIG = [150, 152, 184];
function pigeon(k) { k.on([-2, -2, 0], [6, 14, 5]); k.ball([0, -4, 0], [27, 14, 15], PIG, EN).coil([18, -2, 0], [30, 1, 0], [38, 3, 0], 10, 5, mix(PIG, C.ink, 0.35), en({ k: 5 })).ball([-22, 6, 0], [13.6, 12.6, 12], [92, 112, 150], en({ k: 5 })).ring([-15, 0, 0], 11.6, 3, [92, 196, 160], en({ rot: [0, 90, -24], k: 3 })).coil([-33, 6, 0], [-41, 5, 0], [-47, 1, 0], 5, 1.8, BEAK, en({ k: 1 }));
  k.ball([-27, 10, 10], [4.6, 5, 3.4], [255, 150, 40], EN).ball([-28.6, 10, 12.6], [2.4, 2.8, 1.6], EYE, EN).rod([-34, 13, 10], [-20, 17, 10.6], 2, 2.4, EYE, EN); for (let i = 0; i < 4; i++) k.coil([-4 + i * 4, 2, 9], [-4 + i * 9, 22, 14], [6 + i * 12, 34 - i * 6, 10], 7 - i * 0.6, 3, i === 3 ? mix(PIG, C.ink, 0.45) : mix(PIG, N, 0.25 - i * 0.12), en({ k: 2 })); for (let i = 0; i < 3; i++) k.coil([-6 + i * 4, 2, -10], [-14 + i * 7, 22, -14], [-14 + i * 10, 35 - i * 5, -12], 6, 2.6, mix(PIG, C.ink, 0.25), en({ k: 2 }));
  k.coil([2, -16, 4], [9, -21, 5], [16, -19, 6], 2.4, 2, [232, 110, 120], EN); k.on(); lines(k, [[33, 21, 13, 2.4], [38, -10, 10, 2.8], [24, -25, 20, 2.2]]); }
function pigeonHit(k) { k.on([4, 2, 0], [6, 14, -24]); k.ball([0, -4, 0], [22, 18, 17], PIG, EN).ball([-20, 6, 0], [14, 12.6, 12], [92, 112, 150], en({ k: 5 })).coil([-31, 4, 0], [-36, 0, 0], [-37, -7, 0], 5, 2, BEAK, en({ k: 1 })); for (const s of [-1, 1]) k.rod([-25 - 4, 9 + s * 4, 12], [-25 + 4, 9 - s * 4, 12], 1.8, 1.8, EYE, EN).coil([0, 2, s * 9], [12, 24, s * 14], [s > 0 ? 30 : 6, 28, s * 12], 8, 4, mix(PIG, N, 0.2), en({ k: 2 })); k.on(); for (const [x, y, a] of [[-36, 24, 40], [34, -22, -30], [-20, -26, 80], [38, 14, 10]]) k.ball([x, y, 6], [9, 3.4, 2.4], N, en({ rot: [0, 0, a] })); }
function flung(k) { k.on([-2, 0, 0], [14, 0, -34], 0.7); brushy(k); k.on(); for (const [a0, a1, r] of [[18, 66, 34], [196, 244, 34]]) for (let i = 0; i < 4; i++) { const a = (a0 + (a1 - a0) * i / 4) * D, b = (a0 + (a1 - a0) * (i + 1) / 4) * D; k.rod([K(a) * (r + 4), S(a) * r, -6], [K(b) * (r + 4), S(b) * r, -6], 1 + i * 0.5, 1.5 + i * 0.5, N, EN); } }
function flungHit(k) { k.on([0, 0, 0], [14, 0, 62], 0.62); brushy(k); k.on(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.4; k.ball([K(a) * 33, S(a) * 29, 4], [4 + (i & 1) * 2, 4 + (i & 1) * 2, 4], i % 3 ? POO : N, EN); } }
const PAP = [255, 250, 238];
/** folded out of toilet paper: a dart. The near wing comes down and toward us, the far one goes up */
function plane(k) { const P = (a, b, c, col, r = 2.2) => { for (let i = 0; i <= 8; i++) { const u = i / 8, q = [b[0] + (c[0] - b[0]) * u, b[1] + (c[1] - b[1]) * u, b[2] + (c[2] - b[2]) * u]; k.rod(a, q, r, r + 0.8, col, { k: 3.4 }); } }, nose = [-46, 1, 4];
  P(nose, [40, 6, 2], [37, 31, -18], PAP); P(nose, [40, 6, 6], [41, -20, 4], mix(PAP, C.oat, 0.55)); P(nose, [40, 7, 8], [26, -9, 30], N);
  for (const u of [0.45, 0.62, 0.8]) { const a = [-46 + 86 * u, 1 + 6 * u, 4 + 5 * u + 3], b = [-46 + 72 * u, 1 - 10 * u, 4 + 26 * u + 3]; for (let j = 1; j < 5; j++) k.ball([a[0] + (b[0] - a[0]) * j / 5, a[1] + (b[1] - a[1]) * j / 5 + 1, a[2] + (b[2] - a[2]) * j / 5 + 1.4], [1.3, 1.1, 1.4], C.cardD, { k: 0.5 }); }
  k.ball([19, 17, 2], [9, 4, 3], POOL, { rot: [0, 0, 20], k: 1 }); lines(k, [[35, 34, 12, 2.2], [40, -25, 9, 2.4], [24, -31, 18, 2]]); }
function planeHit(k) { const r = [[0, 0, 0, 20], [-14, 8, 4, 13], [13, 9, 3, 14], [10, -11, 4, 13], [-11, -10, 5, 12], [1, 15, 2, 11]]; for (const [x, y, z, q] of r) k.box([x, y, z], [q * 0.8, q * 0.7, q * 0.7], 4, PAP, { rot: [x * 5, y * 6, x * 7 + y * 3], k: 2 }); k.ball([-3, 3, 19], [8, 6, 4], POOL, { k: 2 }); for (const [x, y, a] of [[-37, 18, 30], [36, 22, -40], [35, -22, 20], [-34, -20, -30]]) k.box([x, y, 2], [6, 4, 1.4], 1, PAP, { rot: [20, 20, a] }); }

/* ---- rolling up from behind, to the right. Their middle is 40 above the lane, which is what the round ones turn about */
function runaway(k) { k.on([0, 40, 0], [10, 14, 0]); k.disc([0, 0, 0], 36, 24, 6, C.paper, {}).disc([0, 0, 24], 13.6, 12, 1.6, C.cocoa, { cut: 1, k: 1.4 }).ring([0, 0, 22.6], 14.6, 3, C.caramel, {}); for (const R of [22, 29]) k.ring([0, 0, 24.6], R, 0.9, C.paper, { cut: 1, k: 1.6 });
  k.coil([-8, 35, 0], [-36, 40, 0], [-44, 16, 0], 3, 3, C.paper, { k: 2 }).coil([-8, 35, 14], [-36, 40, 14], [-45, 17, 14], 3, 3, C.paper, { k: 4 }).coil([-8, 35, -14], [-36, 40, -14], [-43, 17, -14], 3, 3, C.paper, { k: 4 }).coil([-8, 35, 7], [-36, 40, 7], [-44.6, 16, 7], 3, 3, C.paper, { k: 4 });
  k.ball([20, 23, 23], [10, 7, 3.4], POOL, { rot: [0, 0, -40], k: 2 }).ball([-24, -12, 24], [6, 5, 2.6], POOL, { k: 2 }); k.on(); }
function runawayHit(k) { k.on([0, 26, 0], [22, 14, 14]); k.ball([0, 0, 0], [46, 25, 25], C.paper, { k: 3 }).ball([2, 1, 22], [16, 6, 10], C.cocoa, { cut: 1, k: 3 }).ring([2, 1, 20], 14, 3, C.caramel, { sq: 0.5, k: 2 }); k.on(); k.coil([-30, 34, 8], [-10, 84, 8], [12, 58, 10], 6, 5, C.paper, { k: 2 }).coil([12, 58, 10], [30, 40, 12], [42, 66, 8], 5, 4, C.paper, { k: 2 }).coil([30, 14, 16], [46, 24, 18], [47, 6, 18], 6, 4, C.paper, { k: 2 }); }
function dungBall(k) { k.on([0, 40, 0]); k.ball([0, 0, 0], [35, 35, 33], POO, EN); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, q = 30 + 2 * S(i * 3.1); k.ball([K(a) * q, S(a) * q, 4 * S(i * 2.1)], [10, 10, 13], i % 3 ? POO : mix(POO, C.ink, 0.12), en({ k: 5 })); }
  k.coil([-17, -8, 30], [-14, 18, 33], [8, 15, 34], 7, 7, POOL, en({ k: 3 })).coil([8, 15, 34], [24, 8, 32], [12, -8, 35], 7, 6, POOL, en({ k: 3 })).coil([12, -8, 35], [2, -15, 38], [-3, -1, 38], 6, 3, POOL, en({ k: 3 }));
  for (const [x, y] of [[-25, 17], [22, 23], [25, -16], [-9, -25], [-27, -9]]) k.ball([x, y, 23], [4.6, 5.4, 4], [255, 206, 62], EN); k.box([3, 28, 21], [10, 6, 1.8], 1.4, C.paper, { rot: [-34, 6, 16] }).rod([-33, 20, 12], [-40, 28, 14], 1.4, 1.2, C.paper, EN); k.on(); }
function dungHit(k) { k.on([0, 0, 0], FLAT); k.plate([0, 0, 0], [46, 20, 3], 18, 2.4, POO, EN); k.on(); k.ball([0, 18, 0], [38, 17, 24], POO, EN).ball([-20, 26, 6], [16, 13, 14], POO, en({ k: 6 })).ball([18, 28, 4], [19, 14, 15], POO, en({ k: 6 })).ball([2, 37, 0], [15, 10, 12], POOL, en({ k: 6 })); for (const [x, y, z] of [[-28, 24, 19], [10, 22, 24], [27, 32, 17], [-8, 33, 18]]) k.ball([x, y, z], [4.6, 5.4, 4], [255, 206, 62], EN); for (const [x, y, r] of [[-38, 58, 6], [-18, 72, 5], [12, 76, 6.4], [36, 62, 5], [44, 44, 3.6]]) k.ball([x, y, 6], r, POO, EN); }
const VAC = [70, 62, 92];
function vacBody(k, eyes) {      // a drum on its wheels, looking to the right; 0 is under its middle
  k.disc([0, 10, 0], 40, 7, 4, mix(VAC, C.ink, 0.4), en(UP)).disc([0, 22, 0], 43, 9, 6, [232, 226, 236], en(UP)).ring([0, 19, 0], 42.6, 3, C.pink, en({ ...UP, k: 0.6 })).disc([0, 31, 0], 33, 4, 3, VAC, en(UP)).ball([-8, 36, -5], [12, 6, 12], C.pink, EN).ball([-8, 41, -5], [5, 3.4, 5], C.snow, EN);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.rod([34, 4, 22], [34 + K(a) * 13, 3, 22 + S(a) * 12], 2, 1.4, WARN, EN); }
  k.plate([10, 21, 41], [22, 9, 5], 8, 2, EYE, en({ rot: [0, 13, 0] })); for (const q of [-1, 1]) { const X = 10 + q * 10, Z = 46.6 - q * 2.2; if (eyes) k.coil([X - 5, 21 + q * 3 + 1, Z], [X, 19, Z + 0.6], [X + 5, 21 - q * 3 + 1, Z], 2.7, 2.7, [120, 255, 214], EN); else k.rod([X - 4, 17, Z], [X + 4, 25, Z], 2, 2, [255, 90, 90], EN).rod([X + 4, 17, Z], [X - 4, 25, Z], 2, 2, [255, 90, 90], EN); } }
function vac(k) { k.on([0, 0, 0], FLAT); k.plate([-24, -4, 0], [22, 15, 2], 12, 1.6, POO, EN); k.on(); k.on([1, 9, 0], [25, 0, 0], 0.98); vacBody(k, 1); k.coil([-18, 34, 14], [-24, 60, 10], [-14, 70, 6], 1.8, 1.2, VAC, EN).ball([-14, 71, 6], [5, 5, 5], [255, 80, 80], EN).ball([14, 37, 6], [11, 5, 8], POO, EN).ball([15, 43, 5], [6, 4, 5], POO, en({ k: 3 })); k.on(); }
function vacHit(k) { k.on([-6, 40, 0], [30, 0, 34], 0.86); vacBody(k, 0); k.on(); for (const [x, y, r] of [[34, 66, 5], [44, 50, 4], [-34, 78, 4.6]]) k.ball([x, y, 8], r, POO, EN); k.coil([26, 20, 20], [40, 26, 20], [44, 12, 20], 2.4, 2, C.chrome, EN).ball([44, 11, 20], [3.6, 3.6, 3.6], C.chrome, EN); }

/* ---- poo from outside */
const PIPE = [58, 142, 138];
/** a length of pipe overhead that has burst: its mouth is on 0 */
function burst(k) { const c = PIPE; k.rod([-60, 60, 0], [60, 60, 0], 19, 19, c, EN); for (const s of [-1, 1]) k.disc([s * 66, 60, 0], 25, 6, 3, WARN, en({ rot: [0, 90, 0] })).disc([s * 72, 60, 0], 14, 4, 2, C.void, en({ rot: [0, 90, 0] })).disc([s * 38, 60, 0], 20.6, 4, 2, DARK, en({ rot: [0, 90, 0] })); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI + 0.4; k.ball([s * 59, 60 + K(a) * 19.6, S(a) * 19.6], [3, 3, 3], C.chrome, EN); }
  k.rod([0, 52, 2], [0, 20, 4], 18, 20, c, en({ k: 5 })).disc([0, 15, 4], 27, 6, 3, WARN, en(UP)); for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.7; k.coil([S(a) * 21, 13, 4 + K(a) * 18], [S(a) * 25, 4, 4 + K(a) * 22], [S(a) * (31 + (i & 1) * 6), 2 - (i & 1) * 5, 4 + K(a) * 24], 5, 1.6, mix(c, C.ink, 0.2), en({ k: 2 })); }
  k.ball([0, 7, 4], [17, 10, 15], POO, EN); drip(k, -9, 6, 15, 12, 5); drip(k, 7, 6, 16, 15, 5.6); k.ball([-28, 72, 15], [9, 7, 5], [196, 96, 48], en({ k: 2 })).ball([26, 48, 17], [7, 9, 4], [196, 96, 48], en({ k: 2 })).coil([-16, 46, 18], [-6, 40, 20], [-13, 30, 21], 2.6, 1.4, C.void, EN); }
function drain(k) { k.on([0, 0, 0], FLAT); k.plate([0, 0, 0], [72, 28, 5], 26, 3, WARN, EN).plate([0, 0, 5], [59, 21, 4], 19, 2, C.iron, en({ k: 0.6 })); for (let i = -4; i < 5; i++) k.plate([i * 12, 0, 9], [3.4, 17 - Math.abs(i) * 1.6, 6], 3, 1, C.void, { cut: 1, k: 1, mat: 3 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2; k.ball([K(a) * 66 * (0.92 + 0.08 * Math.abs(K(a))), S(a) * 24, 5], [3.4, 3.4, 2.6], DARK, EN); } k.on(); k.ball([0, 7, 2], [28, 9, 13], POO, EN).ball([-15, 13, 5], [11, 9, 10], POO, en({ k: 5 })).ball([9, 16, 3], [14, 12, 11], POO, en({ k: 5 })).ball([24, 11, 9], [5, 5, 5], POOL, EN).ball([-4, 23, 4], [5, 5, 5], POO, EN).ball([-33, 9, 9], [6, 5, 5], POO, EN); }

/** in the air: pale, for the thrower's colour. It looks where it is going and enjoys it */
function lob(k) { const o = en({ k: 4 }); k.on([2, -5, 0], [14, 0, 14]); k.ball([0, -7, 0], [27, 18, 24], PALE, o).rope([[-26, -13, 0], [-22, -14, 17], [2, -14, 24], [25, -12, 13], [26, -11, -6]], 9, PALE, o).rope([[-19, 5, 2], [-13, 4, 14], [4, 5, 16], [18, 7, 5], [14, 8, -8], [-6, 8, -8]], 8.6, PALE, o).ball([0, 6, 0], [17, 11, 13], PALE, o).coil([-9, 18, 3], [9, 17, 11], [6, 26, 2], 8.4, 6, PALE, o).coil([6, 26, 2], [2, 34, 0], [-8, 32, 2], 6, 1.8, PALE, o);
  for (const s of [-1, 1]) k.ball([s * 9 + 1, 1, 20], [5.6, 6.6, 3.6], EYE, EN).ball([s * 9 - 1, 3.6, 23], [2, 2.2, 1.4], N, EN).rod([s * 16 + 1, 12, 18], [s * 6 + 1, 8.4, 21], 1.9, 2.2, [120, 84, 66], EN); k.ball([1, -12, 27], [8.6, 5.4, 4], [58, 16, 30], EN); k.on();
  for (const [x, y, r, l] of [[-31, 12, 4.4, 9], [-25, 25, 3.6, 8], [-34, -4, 3.4, 5]]) k.coil([x, y, 0], [x - l * 0.4, y + l * 0.4, 0], [x - l * 0.5, y + l, 0], r, 1, PALE, EN); }

function warn(k) { k.plate([0, 0, -3], [32, 42, 6], 17, 5, C.snow, EN).plate([0, 0, 3], [27, 37, 5], 13, 4, [232, 40, 44], en({ k: 0.8 })).coil([0, 27, 10], [0, 12, 11], [0, -4, 10], 8.6, 5, [255, 240, 120], EN).ball([0, -21, 9], [7.6, 7.6, 5], [255, 240, 120], EN); }
function target(k) { k.on([0, 0, 0], [-67, 0, 0]); k.ring([0, 0, 0], 52, 6.4, [236, 40, 46], EN).ring([0, 0, 0], 39.6, 4.4, N, EN).ring([0, 0, 0], 20, 5, [236, 40, 46], EN); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0; k.rod([K(a) * 31, S(a) * 31, 2], [K(a) * 60, S(a) * 60, 2], 4.4, 4.4, N, EN); } k.on(); }

/* ---- what stays on the floor: white, flat on the lane, about 200 x 50 */
const W = en({ k: 7 }), blob = (k, x, y, a, b) => k.ball([x, y, 0], [a, b, 5], N, W);
const SMEAR = [
  (k) => { blob(k, -58, 0, 34, 27); blob(k, -30, 6, 30, 22); blob(k, -76, -10, 16, 13); for (const [y, x, r] of [[-22, 34, 5], [-12, 78, 7], [0, 95, 9], [12, 64, 7], [22, 82, 5]]) k.coil([-46, y * 0.8, 0], [10, y * 1.05, 1], [x, y, 0], r + 5, r * 0.5, N, W); for (const y of [-7, 7]) k.coil([-20, y, 6], [20, y, 6], [58, y + 1, 5], 3, 1.6, N, { cut: 1, k: 3, mat: 3 }); k.ball([-93, 14, 0], [5, 5, 3], N, EN).ball([-88, -24, 0], [4, 4, 3], N, EN); },
  (k) => { for (const [x, y, a, b] of [[0, 0, 58, 30], [-50, -6, 34, 20], [50, 7, 36, 21], [-20, 20, 30, 15], [24, -21, 34, 14], [-76, 4, 16, 11], [79, -3, 15, 10]]) blob(k, x, y, a, b); for (const [x, y, r] of [[-92, -14, 5], [93, 14, 5], [66, 32, 4.6], [-62, 28, 5], [-40, -34, 4]]) k.ball([x, y, 0], [r, r, 3], N, EN); k.ball([-14, 4, 5], [11, 6, 3], N, EN).ball([20, 10, 5], [7, 4, 2.4], N, EN); },
  (k) => { for (const [x, y, a, b] of [[-56, 6, 30, 22], [-34, -12, 22, 14], [8, 10, 30, 17], [30, -8, 24, 17], [66, 6, 20, 14]]) blob(k, x, y, a, b); k.coil([-56, 0, 0], [0, -4, 0], [66, 4, 0], 10, 8, N, W); for (let i = 0; i < 9; i++) { const x = -90 + i * 22.5, y = (i & 1 ? 1 : -1) * (25 + 7 * S(i * 2.1)), r = 3.4 + 2 * Math.abs(S(i * 1.7)); k.coil([x * 0.82, y * 0.5, 0], [x * 0.9, y * 0.8, 0], [x, y, 0], 5, r * 0.7, N, en({ k: 4 })).ball([x, y, 0], [r * 1.3, r * 1.3, 3], N, W); } },
];
const smear = (n) => (k) => { k.on([0, 0, 0], FLAT); SMEAR[n](k); k.on(); };

export const THING2 = {
  'thing.block.mop': mop, 'thing.block.mop.hit': mopHit, 'thing.block.sign': sign, 'thing.block.sign.hit': signHit, 'thing.block.basket': laundry, 'thing.block.basket.hit': laundryHit, 'thing.block.cactus': cactus, 'thing.block.cactus.hit': cactusHit, 'thing.block.barrel': barrel, 'thing.block.barrel.hit': barrelHit,
  'thing.low.soap': soap, 'thing.low.soap.hit': soapHit, 'thing.low.duck': duck, 'thing.low.duck.hit': duckHit, 'thing.low.peel': peel, 'thing.low.peel.hit': peelHit, 'thing.low.brush': brush, 'thing.low.brush.hit': brushHit,
  'thing.wall.hose': across(0, hose), 'thing.wall.hose.hit': across(1, hose), 'thing.wall.ducks': ducks(0), 'thing.wall.ducks.hit': ducks(1), 'thing.wall.tape': across(0, tape), 'thing.wall.tape.hit': across(1, tape),
  'thing.flyer': pigeon, 'thing.flyer.hit': pigeonHit, 'thing.flyer.brush': flung, 'thing.flyer.brush.hit': flungHit, 'thing.flyer.plane': plane, 'thing.flyer.plane.hit': planeHit,
  'thing.roller': runaway, 'thing.roller.hit': runawayHit, 'thing.roller.ball': dungBall, 'thing.roller.ball.hit': dungHit, 'thing.roller.vac': vac, 'thing.roller.vac.hit': vacHit,
  'thing.jet': burst, 'thing.jet.drain': drain, 'thing.lob': lob, warn, target, 'smear.0': smear(0), 'smear.1': smear(1), 'smear.2': smear(2),
};
/** [left, up, right, down]: as in things.js */
export const REACH2 = {
  'thing.block.mop': [54, 200, 54, 12], 'thing.block.mop.hit': [104, 160, 146, 14], 'thing.block.sign': [54, 190, 56, 10], 'thing.block.sign.hit': [74, 130, 146, 30], 'thing.block.basket': [62, 202, 56, 14], 'thing.block.basket.hit': [112, 152, 164, 20], 'thing.block.cactus': [62, 204, 62, 14], 'thing.block.cactus.hit': [104, 130, 146, 20], 'thing.block.barrel': [54, 200, 54, 14], 'thing.block.barrel.hit': [76, 114, 162, 20],
  'thing.low.soap': [66, 62, 66, 16], 'thing.low.soap.hit': [66, 100, 66, 16], 'thing.low.duck': [62, 70, 62, 22], 'thing.low.duck.hit': [68, 100, 74, 24], 'thing.low.peel': [62, 70, 66, 20], 'thing.low.peel.hit': [78, 104, 74, 8], 'thing.low.brush': [70, 60, 72, 20], 'thing.low.brush.hit': [70, 112, 66, 22],
  'thing.wall.hose': [66, 140, 70, 76], 'thing.wall.ducks': [66, 140, 70, 76], 'thing.wall.tape': [60, 134, 66, 72],
  'thing.flyer': [54, 46, 56, 40], 'thing.flyer.brush': [52, 46, 52, 44], 'thing.roller': [54, 90, 54, 16], 'thing.jet': [80, 86, 80, 18], 'thing.jet.drain': [78, 40, 78, 28], 'thing.lob': [44, 44, 44, 44], warn: [38, 48, 38, 48], target: [68, 32, 68, 32], smear: [104, 30, 104, 30],
};
export const thing2Of = (name) => (Object.hasOwn(THING2, name) ? THING2[name] : null);
