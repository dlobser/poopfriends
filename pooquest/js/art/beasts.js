// Poop Quest: the animals of the world: real ones, big and a bit dim, not friends in suits. name -> a function of the clay.
// Each three times: going about; .b in the act; .z dazed. Modelled facing +x (right), y up from the ground, z toward us; index.js turns them by YAW and tips them, as they are seen from above.
import { C, EN, en } from './clay.js';
const K = Math.cos, S = Math.sin, TAU = Math.PI * 2, INK = [34, 22, 32], MAW = [88, 20, 40], TONGUE = [240, 110, 142], POO = [96, 58, 30];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** degrees each picture is turned about its upright: - brings the head toward us, + the rear */
export const YAW = { cow: -24, 'cow.b': 58, 'cow.z': -30, goose: -20, 'goose.b': -20, 'goose.z': -26, chicken: -22, 'chicken.b': -22, 'chicken.z': -26,
  wombat: -24, 'wombat.b': -16, 'wombat.z': -28, squirrel: -22, 'squirrel.b': -22, 'squirrel.z': -26, goat: -24, 'goat.b': 56, 'goat.z': -28, rabbit: -22, 'rabbit.b': 40, 'rabbit.z': -26, raptor: -20, 'raptor.b': 36, 'raptor.z': -26, bronto: -18, 'bronto.b': -18 };

/** a small eye looking toward +z (or the way the frame is turned). lid: a heavy eyelid of that colour */
const eye = (k, x, y, z, u, lid, dx = 0) => { k.ball([x, y, z], [u, u, u * 0.62], C.snow, EN).ball([x + dx * u, y - u * 0.12, z + u * 0.4], [u * 0.52, u * 0.58, u * 0.32], INK, { mat: 1 }); if (lid) k.ball([x, y + u * 0.62, z + u * 0.06], [u * 1.2, u * 0.62, u * 0.84], lid, { k: 0.4 }); };
/** an eye that goes round and round */
const dizzy = (k, x, y, z, u) => k.ball([x, y, z], [u, u, u * 0.5], C.snow, EN).ring([x, y, z + u * 0.42], u * 0.62, u * 0.13, INK, EN).ball([x + u * 0.1, y, z + u * 0.46], u * 0.24, INK, EN);
/** hit: brown, wet lumps lying on things: [x, y, z, r], and a dribble below some */
const muck = (k, list) => { for (const [x, y, z, r, run] of list) { k.ball([x, y, z], [r, r * 0.72, r * 0.8], POO, en({ k: 3 })).ball([x + r * 0.7, y - r * 0.2, z + 1], [r * 0.55, r * 0.45, r * 0.5], POO, en({ k: 3 })); if (run) k.rod([x, y, z + r * 0.3], [x + 1, y - run, z + r * 0.4], r * 0.36, r * 0.26, POO, en({ k: 3 })); } };

/* ------------------------------------------------------------------ the cow */
const HIDE = [246, 240, 228], PATCH = [66, 42, 50], PINK = [242, 164, 176];
function cowHead(k, p, rot, z) {
  k.on(p, rot, 1.12);
  k.ball([0, 0, 0], [26, 30, 25], HIDE, { k: 2 }).ball([-15, 9, 7], [14, 17, 19], PATCH, { k: 2 }).ball([0, -21, 15], [26, 18, 21], PINK, { k: 4 });
  for (const s of [-1, 1]) {
    k.ball([s * 10, -15, 36], [4.6, 3.6, 5], MAW, { cut: 1, k: 1.6 });
    k.coil([s * 22, 12, -4], [s * 40, 16, -2], [s * 53, 2, 2], 9, 6, s < 0 ? PATCH : HIDE, { k: 3 }).coil([s * 32, 11, 5], [s * 41, 11, 6], [s * 49, 3, 7], 4.4, 3, PINK, { k: 1 });
    k.coil([s * 13, 26, -4], [s * 25, 32, -4], [s * 21, 45, -3], 6, 2.4, C.oat, en({ k: 1 }));
    if (z) dizzy(k, s * 13, 7, 23, 10); else eye(k, s * 13, 6, 22.5, 8, s < 0 ? PATCH : HIDE, s * 0.24);
  }
  for (const [x, y, r] of [[-5, 31, 8], [5, 32, 8], [0, 24, 8]]) k.ball([x, y, 11], [r, r, r], PATCH, { k: 3 });
  k.coil([-14, -27, 32], [0, -34, 37], [14, -27, 32], 1.9, 1.9, MAW, EN);
  if (z) k.coil([6, -30, 34], [10, -40, 42], [10, -50, 39], 6, 7, TONGUE, en({ k: 1 })); else k.coil([12, -29, 34], [24, -30, 40], [34, -20, 40], 1.8, 1.4, C.leaf, EN).ball([35, -18, 40], [4, 5, 3], C.gold, EN);      // something to chew
  if (z) muck(k, [[8, 32, 8, 14, 26], [-20, 24, 6, 9]]);
  k.on();
}
function cowBody(k, p, rot) {      // the middle of her barrel is the origin
  k.on(p, rot); k.coil([-68, 0, 0], [0, -8, 0], [62, 2, 0], 46, 43, HIDE, { k: 12 }).ball([-76, 4, 0], [43, 45, 45], HIDE, { k: 10 }).ball([66, 0, 0], [42, 46, 43], HIDE, { k: 10 }).ball([-6, -18, 0], [64, 38, 46], HIDE, { k: 12 });
  for (const [x, y, z, a, b, c] of [[-58, 14, 27, 34, 27, 21], [16, -8, 32, 24, 30, 17], [44, 34, 4, 30, 16, 36], [-108, -2, 8, 16, 25, 30], [-20, 38, -8, 20, 10, 24], [82, -14, 26, 18, 20, 20]]) k.ball([x, y, z], [a, b, c], PATCH, { k: 2 });
  k.ball([-42, -50, 6], [24, 18, 24], PINK, en({ k: 5 })); for (const [x, z] of [[-52, 18], [-32, 20], [-52, -6], [-32, -6]]) k.rod([x, -62, z], [x, -73, z], 5, 3.6, PINK, en({ k: 2 }));
}
const leg = (k, a, b, r0, r1) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), e = b.map((v, i) => v + d[i] / l * 9); k.rod(a, b, r0, r1, HIDE, { k: 6 }).rod(b.map((v, i) => v + d[i] / l * 3), e, r1 + 2, r1 + 3.4, INK, { k: 1 }); };
function cow(k, m) {
  if (m === 'z') {      // sat down on her bum, as a dog does
    cowBody(k, [-22, 86, 0], [0, 0, 36]); k.on(); k.coil([-102, 26, 0], [-140, 14, 10], [-128, 8, 44], 5.6, 5, HIDE, {}).ball([-122, 9, 52], [12, 9, 14], PATCH, { k: 2 });
    for (const s of [-1, 1]) { leg(k, [44, 96, s * 24], [76, 18, s * 32], 18, 13); leg(k, [-66, 32, s * 36], [0, 20, s * 62], 22, 13); }
    k.coil([32, 126, 0], [50, 140, 2], [66, 152, 6], 34, 26, HIDE, { k: 10 }); cowHead(k, [80, 164, 14], [0, 58, -16], 1); muck(k, [[-30, 142, 20, 20, 34], [-66, 104, 32, 13, 18], [10, 158, 14, 11]]); return;
  }
  const x = m === 'b' ? 26 : 0; for (const s of [-1, 1]) { leg(k, [x + 64, 84, s * 25], [x + 66 + s * 5, 16, s * 25], 19, 12.6); leg(k, [x - 84, 88, s * 26], [x - 88 - s * 6, 16, s * 27], 21, 13); }
  cowBody(k, [x, 110, 0], [0, 0, m === 'b' ? 4 : 0]);
  if (m === 'b') {      // rear to us, tail up, looking back to see where you are
    k.ball([-119, 8, 0], [9, 20, 17], PINK, en({ k: 3 })).ball([-127, 12, 0], [6, 6.4, 6.4], POO, en({ k: 1 })); k.on();
    k.coil([x - 112, 140, 0], [x - 146, 178, 0], [x - 112, 204, 0], 7, 5.4, HIDE, { k: 4 }).coil([x - 112, 204, 0], [x - 96, 214, 0], [x - 82, 204, 4], 6, 5, HIDE, { k: 2 }).ball([x - 74, 194, 5], [12, 17, 12], PATCH, { k: 3 });
    k.coil([x + 72, 122, 0], [x + 96, 140, 10], [x + 92, 154, 26], 33, 26, HIDE, { k: 9 }); cowHead(k, [x + 86, 166, 44], [0, -72, 0], 0); return;
  }
  k.on(); k.coil([-114, 138, 0], [-146, 134, 4], [-142, 84, 10], 6, 4.6, HIDE, { k: 3 }).ball([-141, 70, 11], [10, 18, 10], PATCH, { k: 3 });
  k.coil([72, 122, 0], [92, 132, 4], [104, 142, 8], 33, 26, HIDE, { k: 9 }); cowHead(k, [118, 148, 16], [6, 66, 0], 0);
}

/* ------------------------------------------------------------------ the goose */
const GW = [252, 248, 238], GS = [226, 220, 210], OR = [240, 122, 38];
const web = (k, x, z, a = 0) => { for (const q of [-1, 0, 1]) k.rod([x - 4, 4, z], [x + 11, 2.6, z + q * 7 + a], 3, 2.6, OR, en({ k: 3 })); };
function goose(k, m) {
  const act = m === 'b', z = m === 'z', y = z ? 25 : 46, x = z ? -8 : act ? -16 : -12;
  k.ball([x, y, 0], [35, z ? 23 : 25, 26], GW, { k: 2 }).coil([x - 22, y + 6, 0], [x - 38, y + 10, 0], [x - 46, y + 22, 0], 15, 4, GW, { k: 6 }).ball([x + 20, y + 1, 0], [18, 20, 20], GW, { k: 8 });
  for (const s of [-1, 1]) {
    if (act) for (let i = 0; i < 5; i++) k.coil([x + 4 - i * 4, y + 12, s * 17], [x + 6 - i * 10, y + 42, s * 32], [x + 10 - i * 14, y + 66 - i * 10, s * 40], 11, 8, i & 1 ? GS : GW, { k: 2 });
    else { k.ball([x - 4, y + 4, s * 20], [25, z ? 11 : 15, 9], GS, { k: 2, rot: [0, 0, 8] }); for (let i = 0; i < 3; i++) k.coil([x - 10, y + 7 - i * 6, s * 24], [x - 26, y + 7 - i * 6, s * 25], [x - 37, y + 11 - i * 6, s * 18], 5.4, 3, i & 1 ? GW : GS, { k: 1.4 }); }
    if (z) { k.rod([x + 16, 12, s * 16], [x + 32, 8, s * 24], 4.4, 4, OR, EN); for (const q of [-1, 0, 1]) k.rod([x + 32, 8, s * 24], [x + 40, 13, s * 24 + q * 8], 3, 2.8, OR, en({ k: 3 })); } else { k.rod([x + 2, 26, s * 11], [x + 4 - s * 6, 5, s * 12], 5, 4, OR, EN); web(k, x + 5 - s * 6, s * 13); }
  }
  if (z) { k.coil([x + 22, 34, 4], [x + 24, 92, 6], [x + 46, 74, 10], 14, 9.4, GW, { k: 6 }).coil([x + 46, 74, 10], [x + 57, 64, 12], [x + 54, 52, 14], 9.4, 9, GW, { k: 3 }); k.on([x + 54, 46, 17], [0, 24, -24]); }
  else if (act) { k.coil([x + 20, y + 8, 2], [x + 44, y + 34, 4], [x + 60, y + 14, 6], 14, 9.4, GW, { k: 6 }); k.on([x + 65, y + 12, 7], [0, 0, 0]); }
  else { k.coil([x + 22, y + 8, 2], [x + 52, y + 16, 3], [x + 40, y + 46, 4], 15, 9.4, GW, { k: 6 }).coil([x + 40, y + 46, 4], [x + 36, y + 56, 4], [x + 42, y + 66, 4], 9.4, 9, GW, { k: 3 }); k.on([x + 45, y + 69, 5], [0, 0, 0]); }
  k.ball([0, 0, 0], [14, 12.6, 12], GW, { k: 2 });      // the head
  if (act) { k.coil([9, 3, 0], [18, 8, 0], [28, 11, 0], 7, 3.4, OR, en({ k: 1 })).coil([8, -5, 0], [16, -12, 0], [24, -17, 0], 5.6, 3, OR, en({ k: 1 })).ball([9, -1, 0], [6, 6, 6], MAW, EN).coil([8, -3, 0], [15, -5, 0], [21, -4, 1], 2.8, 2, TONGUE, EN); }
  else { k.coil([9, 0, 0], [18, -1, 0], [z ? 26 : 28, -4, 0], 7.4, 4, OR, en({ k: 1 })).coil([12, -3.4, 6.4], [18, -4.4, 6], [24, -6, 4], 0.9, 0.7, MAW, EN).ball([10, 6, 0], [4.6, 4, 5], OR, en({ k: 2 })); if (z) k.coil([18, -5, 4], [19, -14, 7], [22, -18, 6], 3, 3, TONGUE, EN); }
  for (const s of [-1, 1]) if (z) dizzy(k, 1 + s * 2, 4, s * 9.4, 7.4); else { k.ball([4, 4, s * 10], [4.4, 4.6, 3.4], C.snow, EN).ball([5, 4, s * 12.4], [2.7, 2.9, 1.6], INK, { mat: 1 }); if (act) k.rod([-1, 11, s * 11], [9, 7, s * 12], 1.8, 1.6, INK, EN); }
  if (z) muck(k, [[-3, 10, 2, 8]]); k.on(); if (z) muck(k, [[x - 10, 46, 8, 13, 15], [x - 28, 38, 14, 8]]);
}

/* ------------------------------------------------------------------ the hen */
const HB = [184, 104, 54], HD = [126, 64, 38], HL = [214, 146, 84], RED = [226, 44, 44], YE = [250, 188, 52];
function hen(k, m) {
  const act = m === 'b', z = m === 'z', y = z ? 22 : act ? 38 : 33, x = -5;
  k.ball([x, y, 0], [25, z ? 20 : 22, 22], HB, { k: 2 }).ball([x + 13, y + 1, 0], [15, 18, 17], HB, { k: 7 });
  for (let i = 0; i < 5; i++) k.coil([x - 14, y + 4, (i - 2) * 3], [x - 27 + i * 2, y + 10 + i * 4, (i - 2) * 5], [x - 34 + i * 6, y + 16 + i * 5, (i - 2) * 6], 7.4, 4.6, i & 1 ? HB : HD, { k: 2 });
  for (const s of [-1, 1]) {
    if (act) for (let i = 0; i < 4; i++) k.coil([x - 1 - i * 3, y + 8, s * 15], [x - 4 - i * 7, y + 26, s * 27], [x - 2 - i * 11, y + 42 - i * 8, s * 33], 8.4, 6.4, i & 1 ? HL : HD, { k: 1.6 });
    else { k.ball([x - 3, y + 1, s * 18], [16, z ? 9 : 11, 7], HD, { k: 1.6, rot: [0, 0, 10] }); for (let i = 0; i < 3; i++) k.ball([x - 12 + i * 8, y - 2 + (i & 1) * 2, s * 23.6], [5, 5.6, 2.6], HL, { k: 1 }); }
    if (!z) { const f = act ? -s * 9 : -s * 5; k.rod([x + 3, y - 16, s * 8], [x + 4 + f, act && s < 0 ? 12 : 4, s * 9], 3, 2.6, YE, EN); for (const q of [-1, 0, 1]) k.rod([x + 4 + f, act && s < 0 ? 10 : 3, s * 9], [x + 13 + f, act && s < 0 ? 8 : 2, s * 9 + q * 5], 2.2, 1.8, YE, EN); }
    else for (const q of [-1, 0, 1]) k.rod([x + 18, 6, s * 11], [x + 27, 7 + q * 4, s * 13 + q * 2], 2.6, 2, YE, EN);
  }
  const hx = x + (z ? 27 : 26), hy = y + (z ? 23 : 30); k.coil([x + 13, y + 6, 0], [x + 24, y + 14, 0], [hx - 1, hy, 0], 15, 10, HB, { k: 5 }).ring([x + 21, y + 13, 0], 10, 4, HL, { rot: [90, 34, 0], k: 3 });
  k.on([hx, hy, 0], [0, 0, z ? -20 : act ? 14 : 0]); k.ball([0, 1, 0], [10.6, 10.6, 10], HB, { k: 1 });
  for (const [a, b, r] of [[-7, 11, 4.4], [-1, 14.6, 5.4], [6, 12, 4.4]]) k.ball([a, b, 0], [r, r * 1.2, 3.6], RED, en({ k: 1.4 }));
  if (act) k.coil([8, 3, 0], [14, 6, 0], [20, 7, 0], 4.4, 1.6, YE, EN).coil([8, -2, 0], [13, -6, 0], [17, -9, 0], 3.6, 1.6, YE, EN).ball([9, 0, 0], [4, 4, 4], MAW, EN); else k.coil([8, 1, 0], [14, 0, 0], [20, -2.6, 0], 5, 1.4, YE, EN);
  for (const s of [-1, 1]) { k.ball([9, -8, s * 3], [3, 5, 2.6], RED, en({ k: 1 })); if (z) dizzy(k, 2, 4, s * 7.6, 6.6); else k.ball([3.6, 4, s * 8.2], act ? [4.8, 5, 3] : [3.6, 3.6, 2.6], C.snow, EN).ball([4.2, 4, s * 10.2], act ? 1.7 : 2.2, INK, { mat: 1 }); }
  if (z) muck(k, [[-4, 11, 3, 6]]); k.on(); if (z) muck(k, [[x - 6, 40, 6, 10, 10]]);
}
/* ------------------------------------------------------------------ round three: the woods and the hill. Placeholders, a few lumps each, to be redone */
/** two eyes on a head that looks along +x. u: how big */
const looks = (k, x, y, w, u, z) => { for (const s of [-1, 1]) if (z) dizzy(k, x, y, s * w, u * 1.3); else k.ball([x, y, s * w], [u, u * 1.1, u * 0.7], C.snow, EN).ball([x + u * 0.4, y, s * (w + u * 0.5)], [u * 0.6, u * 0.7, u * 0.4], INK, { mat: 1 }); };
const WB = [150, 112, 84], WD = [112, 80, 62];
function wombat(k, m) {
  const b = m === 'b', z = m === 'z', y = z ? 38 : 50, tip = b ? -8 : 0;      // b: head down, running
  k.on([0, y, 0], [0, 0, tip]); k.coil([-42, 2, 0], [0, 6, 0], [38, 0, 0], 40, 34, WB, { k: 10 }).ball([-52, 0, 0], [28, 34, 34], WB, { k: 8 });
  k.ball([60, 4, 0], [30, 27, 30], WB, { k: 8 }).ball([82, -4, 0], [14, 14, 18], WD, { k: 5 }).ball([92, 2, 0], [6, 6, 10], INK, EN);
  for (const s of [-1, 1]) k.ball([48, 32, s * 20], [9, 12, 6], WD, { k: 2 }); looks(k, 74, 14, 20, 6, z); if (b) for (const s of [-1, 1]) k.rod([66, 27, s * 23], [82, 21, s * 22], 3, 3, INK, EN); k.on();
  for (const s of [-1, 1]) for (const x of [-46, 36]) { const f = z ? (x > 0 ? 34 : -14) : b ? (x > 0 ? 24 : -26) : 0; k.rod([x, 30, s * 22], [x + f, 9, s * 26], 15, 12, WD, { k: 5 }); }
  if (z) muck(k, [[-10, 78, 14, 15, 20], [30, 72, 8, 9], [64, 66, 10, 8]]);
}
const SQ = [206, 108, 52], SL = [250, 224, 190];
function squirrel(k, m) {
  const z = m === 'z', b = m === 'b', y = z ? 22 : 28; k.coil([-14, y - 10, 0], [-46, y + 10, 0], [-26, y + 46, 0], 10, 15, SQ, { k: 4 }).ball([-20, y + 46, 0], [15, 13, 12], mix(SQ, SL, 0.35), { k: 4 });
  k.ball([0, y - 4, 0], [20, 24, 18], SQ, { k: 2 }).ball([10, y - 6, 0], [13, 18, 14], SL, { k: 2 }).ball([12, y + 26, 0], [18, 16, 16], SQ, { k: 4 }).ball([28, y + 22, 0], [7, 6, 7], SL, { k: 3 }).ball([34, y + 24, 0], [3.4, 3, 4], INK, EN);
  for (const s of [-1, 1]) { k.coil([4, y + 36, s * 10], [2, y + 46, s * 12], [0, y + 53, s * 12], 5, 2, SQ, { k: 1 }).ball([4, 6, s * 14], [16, 7, 8], SQ, { k: 2 }).coil([6, y + 6, s * 14], b ? [16, y + 34, s * 24] : [20, y + 4, s * 14], b ? [22, y + 52, s * 18] : [26, y + 8, s * 7], 5, 4, SQ, { k: 2 }); } looks(k, 19, y + 31, 11, 4.6, z);
  if (b) k.ball([24, y + 58, 0], [9, 8, 9], POO, EN); if (z) muck(k, [[8, y + 42, 4, 8, 8], [-6, y + 10, 14, 7]]);
}
const GO = [232, 224, 208], GD = [150, 134, 120], HORN = [196, 170, 120];
function goat(k, m) {
  const z = m === 'z', b = m === 'b', y = z ? 44 : 78; k.on([0, y, 0], [0, 0, z ? 20 : 0]); k.coil([-38, 0, 0], [0, 2, 0], [34, 2, 0], 30, 27, GO, { k: 8 }).ball([4, 20, 0], [40, 14, 22], GD, { k: 4 }).coil([-62, 14, 0], [-74, 26, 0], [-72, b ? 42 : 34, 0], 7, 5, GO, { k: 3 }); if (b) k.ball([-68, 4, 0], [5, 9, 9], [242, 164, 176], EN); k.on();
  for (const s of [-1, 1]) for (const x of [-38, 32]) { const f = z ? (x > 0 ? 24 : 50) : 0; k.rod([x, y - 14, s * 17], [x + f, z ? 14 : 12, s * (z ? 26 : 18)], 11, 7.4, GO, { k: 4 }).rod([x + f, z ? 12 : 10, s * (z ? 26 : 18)], [x + f, 5, s * (z ? 26 : 18)], 8.4, 9, INK, {}); }
  const p = b ? [30, y + 50, 26] : [58, y + (z ? 44 : 46), 0]; k.coil([34, y + 10, 0], [44, y + 26, b ? 10 : 0], p, 20, 15, GO, { k: 6 }); k.on(p, b ? [0, 150, 0] : [0, 0, 0]);
  k.coil([-4, 4, 0], [14, 0, 0], [30, -10, 0], 17, 11, GO, { k: 3 }).ball([38, -9, 0], [6, 6, 9], [236, 170, 170], EN).coil([24, -20, 0], [22, -34, 0], [18, -44, 0], 7, 2, GD, { k: 3 });
  for (const s of [-1, 1]) k.coil([-2, 16, s * 7], [-10, 38, s * 11], [-32, 38, s * 17], 7, 2.6, HORN, EN).coil([-8, 6, s * 14], [-14, 4, s * 26], [-14, -6, s * 32], 6, 4, GD, { k: 2 }); looks(k, 12, 8, 13, 5.4, z); k.on(); if (z) muck(k, [[-6, y + 34, 10, 14, 20], [54, y + 62, 6, 8]]);
}
const RA = [198, 172, 150], RL = [246, 236, 224];
function rabbit(k, m) {
  const z = m === 'z', y = z ? 20 : 26; k.ball([-8, y, 0], [27, 23, 21], RA, { k: 2 }).ball([-34, y + 2, 0], [11, 11, 11], RL, {}).ball([17, y + 21, 0], [17, 15, 15], RA, { k: 5 }).ball([30, y + 16, 0], [8, 7, 9], RL, { k: 3 }).ball([37, y + 19, 0], [3, 2.6, 3.6], [240, 120, 140], EN);
  for (const s of [-1, 1]) { const t = z ? [-6, y + 40, s * 26] : m === 'b' ? [-4, y + 62, s * 13] : [8, y + 64, s * 11]; k.coil([12, y + 32, s * 7], [10, y + 46, s * 9], t, 7, 5.4, RA, { k: 2 }).ball([-14, 9, s * 16], [19, 9, 8], RA, { k: 3 }).ball([16, 6, s * 10], [11, 6, 6], RL, { k: 2 }); } looks(k, 24, y + 26, 11, 4.6, z); if (m === 'b') k.ball([-44, y - 6, 0], [5, 5, 5], POO, EN); if (z) muck(k, [[4, y + 32, 6, 9, 10], [-18, y + 18, 10, 8]]);
}
/* ------------------------------------------------------------------ round four: the Moon. Placeholders again */
const RP = [122, 176, 128], RD = [84, 134, 104];
function raptor(k, m) {      // two legs, a tail for balance, tiny arms
  const z = m === 'z', b = m === 'b', y = z ? 30 : 54; k.coil([-20, y, 0], [-50, y + 6, 0], [-76, y + (b ? 24 : 12), 0], 16, 4, RP, { k: 6 }).ball([-4, y, 0], [30, 23, 21], RP, { k: 4 }).coil([14, y + 8, 0], [28, y + 20, 0], [34, y + 34, 0], 15, 12, RP, { k: 6 }).ball([40, y + 40, 0], [18, 14, 14], RP, { k: 5 }).ball([57, y + 35, 0], [15, 8, 10], RP, { k: 5 });
  for (let i = 0; i < 5; i++) k.ball([-34 + i * 14, y + 20 + (i > 3 ? 14 : 3 * i), 0], [6, 9, 4], RD, { k: 2 });
  for (const s of [-1, 1]) { const f = z ? 26 : b ? s * 18 : s * 6; k.rod([-4, y - 6, s * 14], [-10 + f, 22, s * 16], 11, 7, RP, { k: 4 }).rod([-10 + f, 20, s * 16], [2 + f, 6, s * 16], 6, 6, RD, { k: 2 }).ball([8 + f, 5, s * 16], [12, 5, 7], RD, { k: 2 }).coil([18, y + 6, s * 13], [28, y, s * 16], [32, y + 6, s * 15], 4, 3, RD, { k: 1 }); }
  looks(k, 46, y + 46, 11, 5, z); if (z) muck(k, [[36, y + 55, 4, 10, 8], [-10, y + 24, 10, 10]]);
}
const BB = [148, 156, 190], BD = [112, 118, 156];
function bronto(k, m) {      // .b: its tail is up and something is on the way
  const b = m === 'b'; k.coil([-60, 120, 0], [0, 138, 0], [62, 122, 0], 60, 52, BB, { k: 14 }).coil([80, 134, 0], [128, 160, 0], [138, 250, 6], 38, 20, BB, { k: 12 }).ball([152, 272, 8], [32, 23, 24], BB, { k: 8 }).ball([174, 264, 9], [18, 14, 17], BB, { k: 6 });
  k.coil([-100, 122, 0], [-150, b ? 150 : 96, 0], [-178, b ? 214 : 60, 4], 34, 7, BB, { k: 12 }); if (b) k.ball([-116, 112, 0], [14, 18, 20], [242, 164, 176], EN);
  for (const s of [-1, 1]) for (const x of [-66, 60]) k.rod([x, 96, s * 36], [x, 18, s * 40], 27, 23, BD, { k: 8 }); for (const [x, y, z, r] of [[-20, 160, 34, 13], [24, 150, 38, 10], [-60, 146, 36, 9]]) k.ball([x, y, z], [r, r * 0.8, 9], BD, { k: 2 }); looks(k, 156, 282, 20, 7, 0);
}
const ALL = { raptor, bronto, cow, goose, chicken: hen, wombat, squirrel, goat, rabbit };
/** 'a.cow', 'a.goose.b' -> a function of the clay, or null */
export function beastOf(name) { const [, b, m] = name.split('.'); return ALL[b] ? (k) => ALL[b](k, m || '') : null; }
