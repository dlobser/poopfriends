// The eight, as people in animal suits. Numbers only: colours, proportions, and how each pose is turned in depth.
// The poses themselves (where the head, hands and feet go) stay in art/poses.js.
import { lin } from './lumps.js';

/** Flushed's palette. */
export const C = Object.fromEntries(Object.entries({
  white: [244, 238, 224], bone: [233, 221, 198], oat: [213, 196, 168], ink: [47, 33, 43], teal: [40, 154, 156], tealD: [10, 82, 92], mint: [86, 200, 194],
  pink: [240, 34, 122], rose: [208, 124, 132], plum: [106, 42, 100], aub: [70, 30, 68], choc: [98, 54, 35], wal: [140, 86, 54], caramel: [186, 128, 86], gold: [250, 188, 52],
  skin: [226, 146, 160], skinL: [240, 178, 186], peach: [244, 196, 172], tan: [232, 170, 142], flush: [240, 96, 132], sweat: [184, 232, 244], beak: [240, 124, 40], hole: [120, 30, 62], navel: [150, 74, 88], maw: [58, 14, 30], muck: [92, 60, 26], steam: [250, 248, 244], fly: [38, 30, 36],
}).map(([k, v]) => [k, lin(v)]));

/* Radii as fractions of min(w, h). suit / far: the coat; trim: ears, nails, collar; hand, foot: what they end in.
   leg, arm: hose radius; reach: rest length of a hose in body heights (shorter than that and it bows). */
export const LOOK = {
  rabbit:   { suit: C.pink, trim: C.white, skin: C.peach, bum: C.peach, hand: C.pink, foot: C.pink, toe: C.white, horn: C.white,
    head: 0.455, chest: 0.215, rump: 0.29, leg: 0.115, arm: 0.066, reach: 0.44, legL: 0.40, footL: 0.26, kind: 'paw', bg: [150, 214, 206] },
  wombat:   { suit: C.wal, trim: C.caramel, skin: C.tan, bum: C.tan, hand: C.choc, foot: C.choc, toe: C.bone, horn: C.choc,
    head: 0.40, chest: 0.33, rump: 0.34, leg: 0.135, arm: 0.082, reach: 0.40, legL: 0.32, footL: 0.19, kind: 'paw', bg: [250, 200, 92] },
  cow:      { suit: C.white, trim: C.aub, skin: C.skinL, bum: C.skinL, hand: C.aub, foot: C.aub, toe: C.aub, horn: C.gold,
    head: 0.325, chest: 0.26, rump: 0.315, leg: 0.105, arm: 0.060, reach: 0.44, legL: 0.38, footL: 0.15, kind: 'hoof', bg: [110, 192, 170] },
  bird:     { suit: C.tealD, trim: C.mint, skin: C.skin, bum: C.skin, hand: C.tealD, foot: C.rose, toe: C.rose, horn: C.gold,
    head: 0.40, chest: 0.34, rump: 0.30, leg: 0.045, arm: 0.105, reach: 0.44, legL: 0.40, footL: 0.24, kind: 'bird', bg: [246, 206, 150] },
  hippo:    { suit: C.plum, trim: C.rose, skin: C.skinL, bum: C.skinL, hand: C.plum, foot: C.plum, toe: C.rose, horn: C.bone,
    head: 0.325, chest: 0.27, rump: 0.355, leg: 0.135, arm: 0.075, reach: 0.44, legL: 0.34, footL: 0.17, kind: 'nails', bg: [248, 190, 86] },
  penguin:  { suit: C.ink, trim: C.white, skin: C.skinL, bum: C.skinL, hand: C.ink, foot: C.gold, toe: C.gold, horn: C.gold,
    head: 0.40, chest: 0.27, rump: 0.36, leg: 0.075, arm: 0.10, reach: 0.44, legL: 0.34, footL: 0.26, kind: 'bird', bg: [240, 130, 160] },
  goose:    { suit: C.white, trim: C.teal, skin: C.peach, bum: C.peach, hand: C.white, foot: C.beak, toe: C.beak, horn: C.beak,
    head: 0.265, chest: 0.20, rump: 0.285, leg: 0.050, arm: 0.12, reach: 0.44, legL: 0.34, footL: 0.25, kind: 'bird', bg: [120, 178, 206] },
  elephant: { suit: C.teal, trim: C.skinL, skin: C.skin, bum: C.skin, hand: C.teal, foot: C.teal, toe: C.bone, horn: C.bone,
    head: 0.31, chest: 0.25, rump: 0.40, leg: 0.135, arm: 0.066, reach: 0.44, legL: 0.34, footL: 0.17, kind: 'nails', bg: [250, 206, 120] },
};

/* How a pose is turned in depth, degrees: chest, rump, face. 0 = toward us, 90 = the way he faces, more = away from us.
   A rump past 90 shows its cheeks; a chest under 60 shows its belly. */
const D = [34, 72, 24];
export const YAW = {
  idle: D, run: [54, 86, 40], jump: [40, 84, 26], fall: [36, 80, 18], land: [34, 76, 18], squat: [26, 46, 12], strain: [118, 146, 26], lob: [118, 146, 18],
  toot: [58, 138, -34], bomb: [16, 32, 10], slam: [14, 30, 10], hit: [30, 74, 12], stun: [28, 74, 12], buried: [20, 90, 14], squashed: [20, 90, 14], slip: [30, 60, 12],
  eat: [32, 72, 24], win: [24, 72, 8], lose: [34, 92, 20], storm: [118, 142, -26], thump: [30, 50, 16], lay: [30, 58, -22], shield: [52, 138, -22], pie: [18, 34, 8],
  charge: [70, 88, 48], fly: [52, 66, 34], gust: [48, 66, 44], spin: [112, 144, -28], flop: [66, 112, 36], jet: [82, 132, 42], slide: [70, 122, 38], honk: [50, 78, 46],
  carpet: [58, 100, 34], mega: [26, 46, 8], trunk: [48, 76, 38],
};
for (const k in YAW) if (!YAW[k].rad) { YAW[k] = YAW[k].map((d) => d * Math.PI / 180); YAW[k].rad = true; }
export const yawOf = (pose) => (Object.hasOwn(YAW, pose) ? YAW[pose] : YAW.idle);
