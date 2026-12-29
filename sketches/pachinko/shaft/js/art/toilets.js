// The goals. Origin: the middle of the box in the catalog; y is up in here, so catalog y = -y. A bowl is seen a little from above: you look
// over its near rim at the water. Lumps marked `near` are what a poo disappears behind; the sheet prints them again as `.front`.
import { C, EN, en } from './clay.js';
import { swirl } from './blocks.js';
const K = Math.cos, S = Math.sin, D = Math.PI / 180;

/** a round bowl: x its middle, R how wide (the rim's outline), top..bottom, tilt how much we see into it */
function cup(k, { x, R, top, bottom, tilt, col, rim, inside, water, round = 26, r = 7, deep = 15, seat }) {
  const t = tilt * D, cy = top - r * 0.9, near = { mat: 3, near: 1 }, h = (cy - bottom) / 2 + 10;
  k.disc([x, bottom + h, 0], R, h, round, col, { ...near, rot: [90, 0, 0] });
  k.on([x, cy, 0], [tilt - 90, 0, 0]);
  k.box([0, 0, 160], [R + 40, R + 40, 160], 1, col, { cut: 1, mat: 3 }).disc([0, 0, 0], R - r * 1.5, deep + 6, 3, inside, { cut: 1, k: 1, mat: 3 });
  k.disc([0, 0, -deep], R - r * 1.4, 2, 1, water, EN).ball([R * 0.16, -R * 0.30, -deep + 2], [R * 0.34, R * 0.10, 0.8], C.shell, en({ k: 0.6 })).ring([0, 0, -deep + 2.4], R * 0.52, 0.8, C.mint, en({ k: 0.6 }));
  if (seat) k.ring([0, 0, -2], R - r * 0.9, r * 0.9, rim, { ...near, k: 1 }).ring([0, 0, r * 0.72], R - r * 1.15, r * 0.78, seat, { ...near, k: 0.6, sq: 1.25 }); else k.ring([0, 0, 0], R - r, r, rim, { ...near, k: 1 });
  k.on();
}

const TOILET = {
  toilet(k) {
    const W = C.white; cup(k, { x: 22, R: 62.5, top: 23, bottom: -52, tilt: 17, col: W, rim: W, inside: [170, 176, 170], water: [44, 158, 170], seat: C.lilac, round: 30 });
    k.disc([19, -76, 0], 37, 19, 7, W, en({ rot: [90, 0, 0], k: 12 })).coil([-54, -6, 0], [-52, -34, 0], [-26, -36, 0], 13, 16, W, en({ k: 8 }));
    k.plate([-61.5, 34, 0], [22.5, 55, 30], 8, 13, W, EN).plate([-61.5, 87, 0], [23.5, 8, 34], 6, 7, W, EN).rod([-66, 66, 30], [-50, 63, 36], 4, 3.4, C.gold, EN).ball([-67, 66, 30], [6, 6, 5], C.gold, en({ k: 1.5 }));
    k.coil([-78, -10, 14], [-80, 30, 24], [-78, 68, 22], 0.8, 0.8, W, { cut: 1, k: 3, mat: 3 });
    for (const x of [-6, 42]) k.ball([x, -88, 32], [4, 4, 3], C.gold, EN);
  },
  potty(k) {
    cup(k, { x: 0, R: 55, top: 45, bottom: -45, tilt: 19, col: C.mint, rim: C.lilac, inside: [38, 120, 122], water: [226, 200, 70], r: 7.5, round: 17, deep: 22 });
    for (const [x, y, r] of [[-36, -8, 5], [-18, -26, 6], [38, -10, 5], [20, -28, 5.4], [-40, -30, 3.6], [42, -32, 3.6]]) k.ball([x, y, Math.sqrt(55 * 55 - x * x) - 1], [r * K(Math.asin(x / 55)) + 0.6, r, 2.4], C.white, { mat: 3, near: 1, k: 0.4, rot: [0, Math.asin(x / 55) / D, 0] });
    k.on([1, -13, 52]); swirl(k, 1.05, 2, C.choc, { mat: 3, near: 1, k: 0.6 }); k.on();
  },
  squat(k) {
    const W = C.white, near = { mat: 3, near: 1 }; k.box([0, 0, 0], [100, 22, 44], 9, W, near);
    k.on([0, 12, 0], [26 - 90, 0, 0]); k.box([0, 0, 100], [130, 90, 100], 1, W, { cut: 1, mat: 3 }).box([0, 0, 0], [85, 34, 22], 20, [168, 176, 172], { cut: 1, k: 1, mat: 3 }).box([4, 0, -21], [78, 30, 3], 2, [44, 158, 170], EN).ball([42, -4, -18], [17, 14, 3], C.tealD, en({ k: 1 })).ball([-30, -14, -17.6], [22, 4, 0.8], C.shell, en({ k: 0.5 }));
    for (const s of [-1, 1]) k.rod([-78, s * 37, 0], [78, s * 37, 0], 8, 8, W, near).coil([s * 78, 37, 0], [s * 92, 37, 0], [s * 92, 22, 0], 8, 8, W, near).coil([s * 78, -37, 0], [s * 92, -37, 0], [s * 92, -22, 0], 8, 8, W, near).rod([s * 92, 22, 0], [s * 92, -22, 0], 8, 8, W, near);
    k.on(); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.rod([s * 44 - 21 + i * 14, -13, 43.6], [s * 44 - 15 + i * 14, -4, 43.6], 1.6, 1.6, C.teal, { ...near, k: 0.5 });      // grips for the feet
  },
  urinal(k) {
    const W = C.white, near = { mat: 3, near: 1 };
    k.plate([0, 0, 0], [55, 85, 34], 20, 17, W, near).ball([75, 62, 0], [55, 82, 120], W, { cut: 1, k: 7, mat: 3 }).ball([4, 16, 34], [40, 57, 56], [176, 182, 178], { cut: 1, k: 6, mat: 3 });
    k.ball([-2, -30, -6], [32, 9, 14], [44, 158, 170], en({ k: 1 })).ball([-12, -23, 2], [13, 5.4, 9], C.lilac, en({ k: 0.8 })).ball([14, -24, 0], [9, 4.6, 8], C.lilac, en({ k: 0.8 }));      // the cakes
    k.rod([-32, 76, 0], [-32, 60, 0], 7, 7, C.gold, EN).ball([-32, 62, 6], [11, 8, 12], C.gold, en({ k: 2 })).rod([-32, 62, 12], [-32, 62, 26], 5, 4, C.gold, EN); for (const y of [40, 26, 12]) k.ball([-26, y, -14], [2.4, 2.4, 2], C.ink, { cut: 1, k: 1, mat: 3 });
    for (const x of [-20, 0, 20]) k.ball([x, -70, 33], [3, 3, 2.4], C.gold, near);
  },
  portaloo(k) {
    const T = C.teal, L = C.mint, near = { near: 1 }, ng = { mat: 3, near: 1 };
    k.plate([0, 0, 0], [85, 150, 56], 9, 10, T, near);
    k.on([0, 143, 0], [15 - 90, 0, 0]); k.box([0, 0, 90], [140, 140, 90], 1, T, { cut: 1, mat: 0 });
    k.on().box([0, 30, 0], [69, 130, 44], 6, [22, 104, 112], { cut: 1, k: 1 }).on([0, 143, 0], [15 - 90, 0, 0]);
    for (const s of [-1, 1]) k.rod([-77, s * 51, 0], [77, s * 51, 0], 7, 7, C.white, ng).rod([s * 77, -51, 0], [s * 77, 51, 0], 7, 7, C.white, ng); k.on();
    for (const s of [-1, 1]) k.plate([s * 77, -8, 52], [7, 130, 8], 3, 4, L, near);
    k.plate([0, -14, 54], [60, 116, 6], 7, 4, L, near).plate([0, -46, 59], [46, 66, 4], 6, 3, T, { cut: 1, k: 2, near: 1 });
    // a moon to see in by, and slats
    k.disc([-8, 56, 56], 19, 60, 2, C.void, { cut: 1, k: 0.6 }).disc([2, 62, 58], 16, 5, 2, L, { ...near, k: 0.5 }); for (let i = 0; i < 3; i++) k.plate([32, 70 - i * 12, 60], [12, 2.6, 4], 2, 1, C.tealD, { cut: 1, k: 1 });
    k.on([0, -52, 0]); swirl(k, 2.5, 56, C.choc, { ...ng, k: 1 }); k.on(); k.plate([48, 14, 60], [7, 11, 4], 4, 3, C.gold, ng).ball([48, 14, 66], [4.6, 4.6, 5], C.gold, { ...ng, k: 1 }).plate([48, 32, 60], [7, 3.6, 2], 2, 1.4, C.red, ng);
    k.plate([0, -143, 6], [85, 7, 60], 4, 5, C.plum, near);
  },
  throne(k) {
    const G = [255, 186, 40], G2 = [236, 150, 24]; cup(k, { x: 14.5, R: 50.5, top: 19, bottom: -40, tilt: 17, col: G, rim: G, inside: [168, 96, 16], water: [44, 158, 170], seat: C.plum, round: 26, r: 6, deep: 13 });
    k.disc([15, -60, 0], 26, 15, 6, G, en({ rot: [90, 0, 0], k: 9 })).disc([15, -70, 0], 29.5, 5, 3, G2, en({ rot: [90, 0, 0], k: 2 })).coil([-44, -8, 0], [-42, -28, 0], [-22, -28, 0], 8, 11, G, en({ k: 6 }));
    k.plate([-49.5, 26, 0], [15, 38, 30], 6, 9, G, EN).plate([-49.5, 25, 26], [8.6, 25, 8], 6, 5, C.plum, en({ k: 0.8 })); for (const y of [10, 26, 42]) k.ball([-49.5, y, 33.6], [2.2, 2.2, 1.6], G, EN);
    for (const x of [-60, -49.5, -39]) k.ball([x, x === -49.5 ? 69 : 66, 6], [5, x === -49.5 ? 6 : 5, 5], x === -49.5 ? C.lilac : G, en({ k: 1 }));      // a crown of sorts
    for (let i = -3; i <= 3; i++) { const x = 14.5 + i * 13, a = Math.asin(Math.max(-1, Math.min(1, i * 13 / 50.5))); k.ball([x, -22 - 4 * K(a), K(a) * 50 - 1], [4.4 * K(a) + 0.5, 4.4, 3], i % 2 ? C.mint : C.lilac, { mat: 3, near: 1, rot: [0, a / D, 0] }); }
  },
};
/** [z, y] of the near wall: nearer to us than z, lower than y */
const NEAR = { toilet: [2, 24], potty: [2, 45], squat: [2, 24], urinal: [8, -18], portaloo: [2, 143], throne: [2, 20] };
const lid = (k) => { k.plate([0, 0, 0], [56, 6, 34], 4.5, 5.4, C.lilac, EN).rod([-51, 0, 30], [-51, 0, 37], 4.6, 4.6, C.gold, EN).rod([-38, 2.4, 33.6], [44, 2.4, 33.6], 0.9, 0.9, C.blush, en({ k: 0.8 })); };

export function toiletOf(name) { const [a, id, part] = name.split('.'); if (a !== 'toilet') return null; return part === 'lid' ? { build: lid } : TOILET[id] ? { build: TOILET[id], front: part === 'front' ? NEAR[id] : null } : null; }
