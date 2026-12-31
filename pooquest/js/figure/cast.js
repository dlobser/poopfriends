// Kengo and the eight in animal suits. Numbers only: colours and proportions.
// The eight are copied from Skid Marks; Kengo is from Flushed (sketches/flushed/climb/sprites.js: 1 unit here is 195 / 89 of its units), bare behind as in characters/CAST.md. The poses are in poses.js.
import { lin } from './lumps.js';
import { ANIMALS } from '../core/catalog.js';

/** Flushed's palette. */
export const C = Object.fromEntries(Object.entries({
  white: [244, 238, 224], bone: [233, 221, 198], oat: [213, 196, 168], ink: [47, 33, 43], teal: [40, 154, 156], tealD: [10, 82, 92], mint: [86, 200, 194],
  pink: [240, 34, 122], rose: [208, 124, 132], plum: [106, 42, 100], aub: [70, 30, 68], choc: [98, 54, 35], wal: [140, 86, 54], caramel: [186, 128, 86], gold: [250, 188, 52],
  skin: [226, 146, 160], skinL: [240, 178, 186], peach: [244, 196, 172], tan: [232, 170, 142], flush: [240, 96, 132], sweat: [184, 232, 244], beak: [240, 124, 40], hole: [120, 30, 62], navel: [150, 74, 88], maw: [58, 14, 30], mawK: [40, 16, 26], muck: [92, 60, 26], steam: [250, 248, 244], fly: [38, 30, 36], dino: [112, 178, 92],
}).map(([k, v]) => [k, lin(v)]));

/* Radii as fractions of min(w, h). suit / far: the coat; trim: ears, nails, collar; hand, foot: what they end in.
   leg, arm: hose radius; reach: rest length of a hose in body heights (shorter than that and it bows). */
export const LOOK = {
  kengo:    { suit: C.teal, trim: C.mint, skin: C.skin, bum: C.skin, hand: C.teal, foot: C.teal, toe: C.skinL, horn: C.mint,
    head: 0.487, chest: 0.236, rump: 0.245, leg: 0.128, arm: 0.070, reach: 0.28, legL: 0.30, footL: 0.205, kind: 'paw', bg: [246, 206, 150] },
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
  // round four's plain placeholder: a green dinosaur, the rabbit's build
  dino:     { suit: C.dino, trim: C.gold, skin: C.peach, bum: C.peach, hand: C.dino, foot: C.dino, toe: C.bone, horn: C.gold,
    head: 0.42, chest: 0.24, rump: 0.32, leg: 0.125, arm: 0.060, reach: 0.42, legL: 0.36, footL: 0.24, kind: 'paw', bg: [250, 200, 92] },
};

/* Body box in the model's own units (Poofighter's). */
export const SIZE = { kengo: [60, 89], rabbit: [60, 89], wombat: [74, 84], cow: [101, 115], bird: [58, 74], hippo: [108, 110], penguin: [60, 86], goose: [70, 103], elephant: [120, 132], dino: [64, 90] };
/** Everybody is the same height: TALL units at scale 1 (the stage's scale is PLAYER.tall / 150), from the floor to the top of the hood as it is DRAWN, seen from above,
    standing idle. Ears, horns, crests and antlers stick up beyond. TOP: where the top of each hood comes out in the model's own units; dev/figure-test.mjs measures it. */
export const TALL = 150;
export const TOP = { kengo: 83.6, rabbit: 81.9, wombat: 80.8, cow: 105.7, bird: 68.1, hippo: 101, penguin: 79.2, goose: 105.8, elephant: 121.2, dino: 82.8 };
export const UNIT = Object.fromEntries(Object.keys(SIZE).map((id) => [id, TALL * ANIMALS[id].size / TOP[id]]));
