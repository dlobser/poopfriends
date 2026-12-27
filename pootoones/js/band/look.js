// WHAT THE THIRTEEN LOOK LIKE. Colours, proportions, and the shapes that make each one an animal. Nothing else is in here, and nothing about
// looks is anywhere else (the shared face, limbs and body are in figure.js, the moves in moves.js), so this file can be replaced on its own
// once the owner has approved the character sheet (characters/CAST.md, characters/cast.json; the first eight are from angrypoop/js/figure/).
import { MAT, lin, turn } from './lumps.js';
const S = Math.sin, K = Math.cos, SHINE = { mat: MAT.wet };

/** The house palette. */
export const C = Object.fromEntries(Object.entries({
  white: [244, 238, 224], bone: [233, 221, 198], ink: [47, 33, 43], teal: [40, 154, 156], tealD: [10, 82, 92], mint: [86, 200, 194],
  pink: [240, 34, 122], rose: [208, 124, 132], plum: [106, 42, 100], aub: [70, 30, 68], choc: [98, 54, 35], wal: [140, 86, 54], caramel: [186, 128, 86], gold: [250, 188, 52],
  skin: [226, 146, 160], skinL: [240, 178, 186], peach: [244, 196, 172], tan: [232, 170, 142], flush: [240, 96, 132], sweat: [184, 232, 244], beak: [240, 124, 40], hole: [120, 30, 62], navel: [150, 74, 88], maw: [58, 14, 30],
  fur: [104, 60, 42], furD: [58, 31, 26], putty: [222, 190, 156], puttyL: [238, 214, 184],
  duck: [252, 208, 48], sponge: [248, 204, 74], spongeD: [206, 146, 40], cream: [252, 226, 160], scour: [44, 128, 96], film: [84, 206, 204], filmL: [150, 232, 228], foam: [238, 246, 246],
  poo: [104, 62, 34], pooD: [74, 42, 26], pooL: [140, 92, 40], fly: [38, 30, 36],
}).map(([k, v]) => [k, lin(v)]));

/* Lengths in figure units (the elephant stands about 135 to the top of his hood).
   head, chest, rump: radii. hipY, chestY, headY: how high each middle is when he stands. leg, arm: hose radius. armL: how far a hand reaches.
   footL: half a foot. st: how far each foot is from the middle. kind: what the limbs end in.
   suit: the coat (this is what a hue recolours). eye 'white': eyes with whites. rim false: no rolled hood edge (until he wears a photo).
   tile: the colour of his plate on the page. */
export const LOOK = {
  hippo:    { suit: C.plum, trim: C.rose, skin: C.skinL, bum: C.skinL, hand: C.plum, foot: C.plum, toe: C.rose, horn: C.bone, kind: 'nails', tile: '#8e4a88',
    head: 33, chest: 27, rump: 34, hipY: 45, chestY: 67, headY: 96, leg: 14.5, arm: 8.4, armL: 47, footL: 17, st: 20 },
  wombat:   { suit: C.wal, trim: C.caramel, skin: C.tan, bum: C.tan, hand: C.choc, foot: C.choc, toe: C.bone, horn: C.choc, kind: 'paw', tile: '#b97a50',
    head: 28, chest: 22, rump: 24, hipY: 35, chestY: 50, headY: 78, leg: 11.5, arm: 6.8, armL: 36, footL: 14, st: 14 },
  bird:     { suit: C.tealD, trim: C.mint, skin: C.skin, bum: C.skin, hand: C.tealD, foot: C.rose, toe: C.rose, horn: C.gold, kind: 'bird', wing: 1, tile: '#56c8c2',
    head: 24, chest: 18, rump: 18.5, hipY: 32, chestY: 46, headY: 70, leg: 3.4, arm: 6.2, armL: 33, footL: 13, st: 9.5 },
  rabbit:   { suit: C.pink, trim: C.white, skin: C.peach, bum: C.peach, hand: C.pink, foot: C.pink, toe: C.white, horn: C.white, kind: 'paw', tile: '#f0227a',
    head: 25, chest: 12.5, rump: 17, hipY: 30, chestY: 44, headY: 68, leg: 6.6, arm: 4.3, armL: 33, footL: 14, st: 10.5 },
  elephant: { suit: C.teal, trim: C.skinL, skin: C.skin, bum: C.skin, hand: C.teal, foot: C.teal, toe: C.bone, horn: C.bone, kind: 'nails', tile: '#289a9c',
    head: 35, chest: 30, rump: 40, hipY: 53, chestY: 78, headY: 110, leg: 17, arm: 8.6, armL: 52, footL: 19, st: 23 },
  penguin:  { suit: C.ink, trim: C.white, skin: C.skinL, bum: C.skinL, hand: C.ink, foot: C.gold, toe: C.gold, horn: C.gold, kind: 'bird', wing: 1, tile: '#5b4a66',
    head: 26, chest: 18, rump: 21.5, hipY: 32, chestY: 50, headY: 76, leg: 5.2, arm: 6.2, armL: 35, footL: 14, st: 11 },
  goose:    { suit: C.white, trim: C.teal, skin: C.peach, bum: C.peach, hand: C.white, foot: C.beak, toe: C.beak, horn: C.beak, kind: 'bird', wing: 1, tile: '#f0a35c',
    head: 20, chest: 17, rump: 22, hipY: 37, chestY: 53, headY: 98, leg: 4.0, arm: 8.0, armL: 39, footL: 16, st: 10.5, neck: 1 },
  kengo:    { suit: C.teal, trim: C.mint, skin: C.skin, bum: C.skin, hand: C.teal, foot: C.teal, toe: C.skinL, horn: C.mint, kind: 'paw', tile: '#3fb6b2',
    head: 29, chest: 13.5, rump: 17, hipY: 29, chestY: 43, headY: 70, leg: 7.8, arm: 4.5, armL: 35, footL: 13, st: 11 },
  bubble:   { suit: C.film, trim: C.foam, skin: C.filmL, bum: C.filmL, hand: C.foam, foot: C.foam, toe: C.foam, horn: C.foam, kind: 'foam', eye: 'white', rim: false, film: 1, tile: '#8fe0dc',
    head: 28, chest: 14, rump: 18, hipY: 29, chestY: 43, headY: 71, leg: 4.6, arm: 3.9, armL: 34, footL: 12, st: 11.5 },
  monkey:   { suit: C.fur, trim: C.rose, skin: C.putty, bum: C.pink, hand: C.puttyL, foot: C.puttyL, toe: C.puttyL, horn: C.gold, kind: 'paw', eye: 'white', rim: false, belly: C.puttyL, tile: '#8a5338',
    head: 28, chest: 19, rump: 22, hipY: 37, chestY: 57, headY: 88, leg: 8.6, arm: 6.4, armL: 47, footL: 15, st: 14 },
  duck:     { suit: C.duck, trim: C.duck, skin: C.duck, bum: C.duck, hand: C.duck, foot: C.beak, toe: C.beak, horn: C.beak, kind: 'bird', wing: 1, eye: 'white', rim: false, glaze: 1, tile: '#fcd030',
    head: 25, chest: 18, rump: 23.5, hipY: 33, chestY: 49, headY: 77, leg: 4.6, arm: 7.2, armL: 32, footL: 14, st: 11 },
  cow:      { suit: C.white, trim: C.aub, skin: C.skinL, bum: C.skinL, hand: C.aub, foot: C.aub, toe: C.aub, horn: C.gold, kind: 'hoof', tile: '#e7a9b4',
    head: 30, chest: 21, rump: 26, hipY: 41, chestY: 60, headY: 90, leg: 10.4, arm: 6, armL: 42, footL: 14, st: 15.5 },
  sponge:   { suit: C.sponge, trim: C.scour, skin: C.cream, bum: C.cream, hand: C.scour, foot: C.scour, toe: C.scour, horn: C.white, kind: 'mitt', eye: 'white', tile: '#f8cc4a',
    head: 27, chest: 17, rump: 19, hipY: 31, chestY: 44, headY: 73, leg: 4.4, arm: 3.9, armL: 35, footL: 13, st: 12 },
};
/** The internal names of /music, and who plays them here. */
export const WHO = { trike: 'hippo', fox: 'wombat', raccoon: 'bird', hedgehog: 'rabbit', bear: 'elephant', frog: 'penguin', owl: 'goose', trex: 'kengo', witch: 'bubble', bat: 'monkey', snail: 'duck', moose: 'cow', cat: 'sponge' };

/* ------------------------------------------------------------------ heads: in head radii, x to our right, y up, z out of the face.
   r: { ear (how far back), lagX, lagY (what the springs say), gape 0..1 (how far a beak is open), tk (trunk: -1 hangs, 0 rests, 1 up), photo } */
export const FACE = { y: -0.07, z: 0.20, rx: 0.80, ry: 0.72, rz: 0.80 };          // the face: an egg set into the hood

/** A cap brim of a beak above the face; g = how far it opens. */
function beak(k, col, x, y, z, l, w, g) {
  k.coil([x, y, z], [x, y + 0.06 + g * 0.35, z + l * 0.55], [x, y - 0.08 + g * 0.75, z + l], w, w * 0.36, col, { mat: MAT.matte, k: 0.03 });
  if (g > 0.05) k.coil([x, y - 0.06, z], [x, y - 0.1, z + l * 0.4], [x, y - 0.20, z + l * 0.72], w * 0.8, w * 0.3, col, { mat: MAT.matte, k: 0.03 });
  for (const s of [-1, 1]) k.ball([x + s * w * 0.42, y + w * 0.72 + g * 0.2, z + l * 0.34], w * 0.13, C.ink);
}
const TRUNK = {
  droop: [0.45, 1.10, 0.95, 1.15, 0.95, 1.05, 1.15, -0.30, 1.0, 1.05, -0.95, 1.0],
  rest:  [0.55, 1.30, 0.95, 1.35, 0.95, 1.05, 1.25, -0.25, 1.0, 1.72, -0.30, 0.9],
  up:    [0.45, 1.05, 1.0, 1.35, 0.75, 1.1, 1.35, 1.75, 0.8, 0.95, 2.05, 0.7],
};

export const HEADS = {
  rabbit(k, L, r) {
    const f = r.lagY * 0.02;
    for (const s of [-1, 1]) {
      const e = r.ear + r.lagX * 0.035 * s * 0, a = s * (0.17 + e * 0.5) - r.lagX * 0.03, b = a + s * (0.05 - f + e * 0.6) - r.lagX * 0.055, x0 = s * 0.33, y0 = 0.72, l = 0.86, z = -0.12 - s * 0.05;
      const x1 = x0 + S(a) * l, y1 = y0 + K(a) * l, x2 = x1 + S(b) * l * 0.82, y2 = y1 + K(b) * l * 0.82;
      k.coil([x0, y0, z], [x1, y1, z], [x2, y2, z + 0.04], 0.16, 0.235, L.suit, { k: 0.08 });
      k.coil([x0 + (x1 - x0) * 0.5, y0 + (y1 - y0) * 0.5, z + 0.155], [x1, y1, z + 0.15], [x2 - S(b) * 0.03, y2 - K(b) * 0.03, z + 0.17], 0.075, 0.135, L.trim, { k: 0.02 });
    }
  },
  wombat(k, L, r) {
    k.box([0, 0.14, -0.10], [0.98, 0.80, 0.72], 0.42, L.suit, { k: 0.12 });
    for (const s of [-1, 1]) { const w = s * -0.4 - r.lagX * 0.05; k.ball([s * 0.74, 0.90 - r.ear * 0.08, -0.05], [0.27, 0.27, 0.14], L.suit, { k: 0.06, rot: turn(0, 0, w) }).ball([s * 0.74, 0.88 - r.ear * 0.08, 0.06], [0.15, 0.16, 0.08], L.trim, { k: 0.02 }); }
    k.box([0, 0.80, 0.52], [0.30, 0.15, 0.20], 0.12, L.foot, { k: 0.05 });   // the hood's own snout, worn like a cap badge
  },
  cow(k, L, r) {
    for (const s of [-1, 1]) {
      k.coil([s * 0.42, 0.72, -0.05], [s * 0.86, 0.86, -0.02], [s * 0.78, 1.30, 0.06], 0.16, 0.055, L.horn, { mat: MAT.matte, k: 0.03 });
      const a = -0.25 - r.ear * 0.5 - r.lagY * 0.05, y = 0.20 - r.ear * 0.1 + r.lagY * 0.008; k.ball([s * 1.16, y, -0.12], [0.34, 0.19, 0.12], s < 0 ? L.trim : L.suit, { k: 0.08, rot: turn(0, 0, s * a) }).ball([s * 1.17, y - 0.01, -0.03], [0.22, 0.10, 0.08], L.skin, { k: 0.02, rot: turn(0, 0, s * a) });
    }
    k.ball([-0.62, 0.40, 0.26], [0.42, 0.50, 0.44], L.trim, { k: 0.03 });
    for (const x of [-0.2, 0, 0.2]) k.coil([x * 0.6, 0.90, 0.2], [x, 1.08, 0.42], [x * 1.5 + 0.04 + r.lagX * 0.01, 0.70, 0.72], 0.13, 0.06, C.choc, { k: 0.05 });
  },
  bird(k, L, r) {
    beak(k, L.horn, 0.0, 0.66, 0.62, 0.50, 0.165, r.gape);
    k.ball([0.0, 0.74, 0.70], [0.2, 0.12, 0.14], C.white, { k: 0.04 });
    for (const x of [-0.18, 0, 0.18]) k.coil([x * 0.4, 0.86, -0.2], [x - 0.02, 1.12, -0.3], [x * 2.0 + r.lagX * 0.03, 1.34 - Math.abs(x) * 0.6 - r.ear * 0.2 + r.lagY * 0.012, -0.36], 0.10, 0.045, L.trim, { k: 0.05 });
  },
  hippo(k, L, r) {
    for (const s of [-1, 1]) {
      k.ball([s * 0.62, -0.42, 0.14], [0.50, 0.44, 0.46], L.suit, { k: 0.18 });
      k.ball([s * 0.35, 0.72, 0.56], [0.33, 0.27, 0.32], L.suit, { k: 0.14 }).ball([s * 0.36, 0.80, 0.84], [0.10, 0.08, 0.10], C.ink, { cut: 1, k: 0.03 });
      const w = s * -0.35 - r.lagX * 0.06; k.ball([s * 0.66, 0.92 - r.ear * 0.05, -0.18], [0.19, 0.24, 0.11], L.suit, { k: 0.05, rot: turn(0, 0, w) }).ball([s * 0.66, 0.92 - r.ear * 0.05, -0.09], [0.10, 0.14, 0.07], L.trim, { k: 0.02, rot: turn(0, 0, w) });
    }
  },
  penguin(k, L, r) {
    for (const s of [-1, 1]) k.ball([s * 0.40, 0.16, 0.36], [0.45, 0.52, 0.52], C.white, { k: 0.04 });
    beak(k, L.horn, 0, 0.74, 0.66, 0.46, 0.15, r.gape);
    for (const s of [-1, 1]) for (const u of [0, 1]) k.coil([s * 0.42, 0.72, 0.44], [s * (0.82 + u * 0.06), 0.96 - u * 0.12, 0.24], [s * (1.16 - u * 0.02), 0.98 - u * 0.34 - r.ear * 0.2 + r.lagY * 0.02, 0.02], 0.075, 0.04, L.horn, { k: 0.03 });
  },
  goose(k, L, r) {
    beak(k, L.horn, 0, 0.64, 0.60, 0.72, 0.25, r.gape);
    k.ball([0, 0.74, 0.62], [0.24, 0.2, 0.2], L.horn, { k: 0.05, mat: MAT.matte });
  },
  elephant(k, L, r, T) {
    const flap = 0.08 * S(T * 2.2) - r.lagY * 0.02 + r.ear * 0.35;
    for (const s of [-1, 1]) {
      const a = s * (0.28 + flap) - r.lagX * 0.02, x = s * 1.28, y = 0.10;
      k.ball([x, y, -0.34], [0.60, 0.76, 0.15], L.suit, { k: 0.10, rot: turn(0, s * -0.35, a) }).ball([x + s * 0.03, y - 0.03, -0.22], [0.45, 0.57, 0.13], L.trim, { k: 0.02, rot: turn(0, s * -0.35, a) });
      k.coil([s * 0.50, -0.46, 0.62], [s * 0.62, -0.72, 0.84], [s * 0.54, -0.72, 1.16], 0.11, 0.05, L.horn, { mat: MAT.wet, k: 0.04 });
    }
    const P = [], u = Math.max(0, Math.min(1, r.tk)), d = Math.max(0, Math.min(1, -r.tk)), w = S(T * 2.6) * 0.06, lag = r.lagX * 0.03, ly = r.lagY * 0.02, pts = [[0, 0.62, 0.62]];
    for (let i = 0; i < 12; i++) P[i] = TRUNK.rest[i] + (TRUNK.up[i] - TRUNK.rest[i]) * u + (TRUNK.droop[i] - TRUNK.rest[i]) * d;
    for (let i = 0; i < 4; i++) pts.push([P[i * 3] + (w + lag) * (i + 1) * 0.4, P[i * 3 + 1] + (S(T * 2.1 + i) * 0.04 + ly * 0.5) * (i + 1) * 0.5, P[i * 3 + 2]]);
    k.rope(pts, 0.27, 0.15, L.suit, { k: 0.12 });
    const e = pts[4], b = pts[3], q = [e[0] - b[0], e[1] - b[1]], l = Math.hypot(q[0], q[1]) || 1; k.ball([e[0] + q[0] / l * 0.12, e[1] + q[1] / l * 0.12, e[2]], [0.075, 0.075, 0.12], L.skin, { k: 0.02 });
  },
  kengo(k, L, r) {
    const lx = r.lagX * 0.022, ly = r.lagY * 0.012;
    for (const s of [-1, 1]) {
      k.ball([s * 1.03, -0.10, 0.0], [0.26, 0.20, 0.13], L.suit, { k: 0.05, rot: turn(0, s * 0.4, s * -0.4) }).ball([s * 1.06, -0.11, 0.09], [0.15, 0.11, 0.08], L.skin, { k: 0.03, rot: turn(0, s * 0.4, s * -0.4) });
      for (const [x, y] of [[1.24, 0.38], [1.36, 0.60], [1.26, 0.82]]) k.coil([s * 0.72, 0.52, 0], [s * (x - 0.25), y - 0.12, 0.08], [s * x + lx * 0.5, y + ly, 0.08], 0.12, 0.068, L.horn, { k: 0.09 });
      // an open hand on a stalk
      const q = r.badge ? 0.62 : 1, X = (x, y) => [s * x + lx * y, (y + ly * y - r.ear * 0.1 * y) * q + (1 - q) * 0.62];      // (on a sticker the antlers are shorter, so that the face can be bigger)
      k.coil([...X(0.55, 0.62), -0.06], [...X(0.74, 1.05), -0.09], [...X(0.86, 1.42), 0], 0.19, 0.19, L.horn, { k: 0.13 }).ball([...X(0.92, 1.66), 0], [0.35, 0.38, 0.17], L.horn, { k: 0.2, rot: turn(0, 0, s * -0.28) });
      for (const [x, y, z, w] of [[0.66, 2.36, 0.09, 0.09], [0.99, 2.58, 0.03, 0.10], [1.34, 2.46, 0, 0.10], [1.57, 2.16, 0.05, 0.09], [1.60, 1.80, 0.12, 0.08]]) k.coil([...X(0.92, 1.70), 0], [...X(0.92 + (x - 0.92) * 0.55, 1.70 + (y - 1.70) * 0.75), z - 0.08], [...X(x, y), z], 0.14, w, L.horn, { k: 0.10 });
    }
  },
  monkey(k, L, r) {
    const sz = r.lagX * 0.02;
    for (const s of [-1, 1]) {
      k.ball([s * 1.10, 0.05, -0.16], [0.40, 0.45, 0.16], L.suit, { k: 0.06, rot: turn(0, s * 0.3, 0) }).ball([s * 1.11, 0.03, -0.04], [0.26, 0.31, 0.11], L.trim, { k: 0.02, rot: turn(0, s * 0.3, 0) });
      k.coil([s * 0.78, -0.34, 0.05], [s * 1.02, -0.50, 0.1], [s * 1.12, -0.74, 0.1], 0.21, 0.02, L.suit, { k: 0.06 }).coil([s * 0.64, -0.55, 0.07], [s * 0.82, -0.74, 0.1], [s * 0.86, -0.98, 0.1], 0.18, 0.02, L.suit, { k: 0.06 });
    }
    k.box([-1.44, 0.30, -0.12], [0.15, 0.11, 0.36], 0.01, L.suit, { cut: 1, k: 0.03, rot: turn(0, 0, -0.52) });           // someone bit it
    for (const [x, y, a, b] of [[-0.40, 0.84, -0.60, 1.22], [-0.18, 0.90, -0.26, 1.36], [-0.60, 0.70, -0.86, 1.02]]) k.coil([x, y, 0], [(x + a) / 2, b - 0.07, 0.05], [a + sz, b, 0.05], 0.17, 0.02, L.suit, { k: 0.06 });
    // the fez
    const a = -0.3 - sz * 0.6, c = K(a), d = -S(a), x = 0.30, y = 0.98, rot = turn(0, 0, a), at = (h) => [x + d * h, y + c * h, -0.05];
    k.ball(at(0.0), [0.43, 0.15, 0.43], C.plum, { k: 0.02, rot }).ball(at(0.2), [0.38, 0.26, 0.38], C.plum, { k: 0.1, rot }).ball(at(0.40), [0.35, 0.09, 0.35], C.plum, { k: 0.08, rot });
    const t = at(0.50); k.coil(t, [t[0] + 0.3, t[1] + 0.10, 0.12], [t[0] + 0.44 + sz * 2, t[1] - 0.26, 0.18], 0.035, 0.035, C.gold, SHINE).coil([t[0] + 0.44 + sz * 2, t[1] - 0.26, 0.18], [t[0] + 0.45 + sz * 3, t[1] - 0.36, 0.18], [t[0] + 0.45 + sz * 4, t[1] - 0.50, 0.18], 0.065, 0.10, C.gold, { k: 0.03 });
    if (r.photo) return;
    k.ball([0, -0.42, 0.52], [0.66, 0.42, 0.50], C.puttyL, { k: 0.08 });                                                 // the muzzle
    k.ball([0, -0.16, 0.99], [0.17, 0.105, 0.10], C.choc, { ...SHINE, k: 0.01 }); for (const s of [-1, 1]) k.ball([s * 0.07, -0.18, 1.08], [0.04, 0.03, 0.05], C.ink, { cut: 1, k: 0.01, mat: MAT.matte });
  },
  duck(k, L, r) {
    k.coil([0, 0.86, -0.1], [0.02, 1.22, -0.12], [-0.26 + r.lagX * 0.03, 1.34 + r.lagY * 0.012, -0.12], 0.17, 0.06, L.suit, { mat: MAT.wet, k: 0.06 });
    if (r.photo) { beak(k, L.horn, 0, 0.66, 0.62, 0.5, 0.17, r.gape); return; }
    const g = r.gape;
    k.ball([0, -0.20 + g * 0.05, 1.12], [0.36, 0.115, 0.40], L.horn, { mat: MAT.wet, rot: turn(-0.18 - g * 0.5, 0, 0) }).ball([0, -0.36 - g * 0.16, 1.04], [0.29, 0.085, 0.32], L.horn, { mat: MAT.wet, rot: turn(0.12 + g * 0.7, 0, 0) });
    if (g > 0.15) k.ball([0, -0.29 - g * 0.05, 1.0], [0.24, 0.05 + g * 0.13, 0.22], C.maw, SHINE);
  },
  sponge(k, L, r) {
    k.box([0, 0.02, -0.12], [1.12, 0.98, 0.62], 0.24, L.suit, { k: 0.06 });
    k.box([0, 0.98, -0.12], [1.16, 0.20, 0.66], 0.13, L.trim, { k: 0.03 });                                               // the scratchy side, worn on top
    for (let i = 0; i < 6; i++) k.ball([(-0.95 + i * 0.38) + r.lagX * 0.01, 1.18, -0.05 + 0.3 * S(i * 2.6)], [0.13, 0.11 + 0.03 * S(i * 5), 0.13], L.trim, { k: 0.05 });
    for (const [x, y, q] of [[-0.97, 0.52, 0.11], [-0.92, -0.62, 0.13], [0.94, -0.42, 0.10], [0.98, 0.40, 0.085], [-1.0, -0.12, 0.065], [0.72, -0.82, 0.075], [0.62, 0.68, 0.075], [-0.62, 0.66, 0.06]]) k.ball([x, y, 0.50], [q, q * 0.9, 0.14], C.spongeD, { cut: 1, k: 0.03 });
  },
  bubble(k, L, r) {
    k.coil([-0.86, 0.10, 0.52], [-0.82, 0.52, 0.56], [-0.44, 0.80, 0.52], 0.055, 0.085, C.white, { mat: MAT.wet }).ball([-0.84, -0.12, 0.54], [0.07, 0.08, 0.05], C.white, { mat: MAT.wet });      // the shine
    const x = r.lagX * 0.02, y = r.lagY * 0.012;                                                                         // suds on top
    for (const [a, b, z, q] of [[0, 1.02, 0, 0.24], [-0.26, 0.94, 0.12, 0.19], [0.27, 0.95, 0.08, 0.20], [0.10, 1.22, -0.04, 0.17], [-0.14, 1.16, 0.06, 0.13], [0.46, 0.82, 0.02, 0.13]]) k.ball([a + x * b, b + y, z], q, L.trim, { k: 0.05, mat: MAT.wet });
  },
};

/* ------------------------------------------------------------------ tails, and whatever else the body wears: in the pelvis' own frame,
   in rump radii: z is behind when negative. o: the frame's helpers. w: the tail's swing -1..1, lx ly: the springs. */
export const TAILS = {
  rabbit(k, L, w) { k.ball([w * 0.1, 0.35, -1.05], 0.42, L.trim, { k: 0.03 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + w * 0.3; k.ball([w * 0.1 + K(a) * 0.26, 0.38 + S(a) * 0.26, -1.2], 0.24, L.trim, { k: 0.05 }); } },
  wombat(k, L) { k.ball([0, 0.35, -1.0], 0.17, L.suit, { k: 0.1 }); },
  cow: rope, elephant: rope,
  hippo(k, L, w, lx, ly, T, spin) {
    const e = [w * 0.35, 0.75 + ly, -1.35]; k.coil([0, 0.3, -0.8], [w * 0.1, 0.3, -1.25], e, 0.15, 0.12, L.suit, { k: 0.1 });
    for (const s of [-1, 1]) k.ball([e[0] + s * 0.24 * K(spin), e[1] + 0.14 + s * 0.24 * S(spin), e[2]], [0.27, 0.15, 0.12], L.trim, { k: 0.06, rot: turn(0, 0, s * 0.4 + spin) });
  },
  bird: (k, L, w, lx, ly) => fan(k, L, w, ly, 1.35, L.trim, 0.15), penguin: (k, L, w, lx, ly) => fan(k, L, w, ly, 0.7, L.suit, 0.15), goose: (k, L, w, lx, ly) => fan(k, L, w, ly, 1.05, L.suit, 0.09),
  duck(k, L, w, lx, ly) { k.coil([0, 0.0, -0.6], [w * 0.1, 0.15, -1.25], [w * 0.4, 0.85 + ly, -1.5], 0.42, 0.10, L.suit, { k: 0.2, mat: MAT.wet }); },
  kengo(k, L, w) { k.ball([w * 0.1, 0.42, -0.95], 0.22, L.suit, { k: 0.1 }); },
  monkey(k, L, w, lx, ly) { k.rope([[0, 0.2, -0.8], [w * 0.4, -0.2, -1.5], [0.9 + w * 0.5, 0.1, -1.6], [1.5 + w * 0.5, 0.9 + ly, -1.3], [1.15 + w * 0.7, 1.5 + ly, -1.1]], 0.15, 0.12, L.suit, { k: 0.08 }); },
  sponge() {}, bubble(k, L, w) { k.ball([w * 0.15, 0.5, -0.95], 0.2, L.trim, { k: 0.04, mat: MAT.wet }).ball([w * 0.15 + 0.16, 0.66, -1.0], 0.13, L.trim, { k: 0.04, mat: MAT.wet }); },
};
function rope(k, L, w, lx, ly) {
  const e = [w * 0.9 + lx, 0.85 + ly, -1.5]; k.rope([[0, 0.35, -0.8], [w * 0.2, -0.05, -1.4], [w * 0.7 + lx * 0.5, 0.35 + ly * 0.5, -1.75], e], 0.11, 0.08, L.suit, { k: 0.06 });
  for (const a of [-0.3, 0, 0.3]) k.coil(e, [e[0] + a * 0.5, e[1] + 0.22, e[2]], [e[0] + a, e[1] + 0.45, e[2]], 0.14, 0.05, L.kind === 'hoof' ? L.trim : C.tealD, { k: 0.05 });
}
function fan(k, L, w, ly, n, side, r1) { for (const a of [-0.32, 0, 0.32]) k.coil([0, -0.1, -0.5], [a * 0.4 + w * 0.08, 0.15 * n, -1.0 * n - 0.1], [a * 1.6 + w * 0.3, (0.55 - Math.abs(a) * 0.4) * n + ly, -1.35 * n - 0.1], 0.24, r1, a ? side : L.suit, { k: 0.08 }); }

/** What is painted or stuck on the body, pelvis frame, rump radii; c: chest frame helper (called with the frame set to the chest, chest radii). */
export const BODY = {
  cow: { hips(k, L) { k.ball([-0.62, 0.42, 0.42], [0.42, 0.42, 0.50], L.trim, { k: 0.02 }).ball([0.7, 0.1, -0.42], [0.42, 0.5, 0.46], L.trim, { k: 0.02 }).ball([0, -0.50, 0.86], [0.28, 0.22, 0.24], C.flush, { k: 0.06 }); for (const s of [-1, 1]) k.ball([s * 0.14, -0.70, 0.90], [0.075, 0.13, 0.075], C.flush, { k: 0.03 }); } },
  penguin: { hips(k) { k.ball([0, 0.22, 0.42], [0.84, 0.98, 0.66], C.white, { k: 0.03 }); } },
  sponge: { hips(k) { for (const [x, y, q] of [[-0.66, 0.55, 0.13], [0.7, 0.2, 0.11], [0.62, 0.75, 0.09]]) k.ball([x, y, 0.72], [q, q, 0.12], C.spongeD, { cut: 1, k: 0.03 }); } },
  monkey: { chest(k, L) { for (const x of [-0.3, 0, 0.3]) k.coil([x * 0.7, 0.72, 0.62], [x, 0.4, 0.96], [x * 1.2, 0.0 + Math.abs(x) * 0.4, 0.98], 0.16, 0.02, C.furD, { k: 0.03 }); } },
};
