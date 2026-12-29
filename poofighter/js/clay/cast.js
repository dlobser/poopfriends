// The eight, second version: people in animal suits. Numbers only: colours, proportions, and how each pose is turned in depth.
// Colours and proportions are the Studio's (poostudio/js/figure/cast.js), so that the cast is one cast: change them there first.
// The poses themselves (where the head, hands and feet go) stay in art/poses.js. The first version is in ../clay-v1/.
import { lin } from './lumps.js';

/** A colour as it should LOOK in the light of shaders.js: what the clay itself must be for that. */
const seen = (c) => c.map((v) => -Math.log(1 - Math.min(0.93, Math.pow(v / 255, 2.2))) / 2.75);
export const C = { ...Object.fromEntries(Object.entries({
  white: [250, 240, 224], cream: [252, 233, 214], toe: [243, 212, 186], peach: [248, 217, 193], rosy: [248, 190, 182], tan: [240, 200, 168],
  bear: [190, 98, 60], bearD: [116, 80, 72], cowP: [112, 58, 88], horn: [253, 194, 66], tuft: [126, 74, 56], udder: [250, 142, 140], inner: [246, 151, 140],
  tealD: [24, 132, 130], crest: [100, 214, 204], band: [170, 82, 124], coral: [244, 144, 130], hippo: [178, 80, 130], hot: [234, 48, 130], teal: [42, 176, 172], choc: [82, 62, 56],
  yolk: [253, 199, 78], foot: [255, 162, 58], collar: [76, 194, 184], blush: [250, 218, 198],
}).map(([k, v]) => [k, seen(v)])), ...Object.fromEntries(Object.entries({
  // what is not coat: as in the first version
  steam: [250, 248, 244], fly: [38, 30, 36], muck: [92, 60, 26],
  ink: [24, 21, 23], maw: [30, 16, 20], pink: [240, 34, 122], flush: [240, 96, 132], tongue: [236, 96, 118], sweat: [184, 232, 244], hole: [120, 30, 62], navel: [168, 84, 74],
}).map(([k, v]) => [k, lin(v)])) };

/* Everything is a fraction of his height H, from the floor to the top of the hood (ears, horns and crest stick up beyond it).
   Colours. suit: the coat; trim: insides of ears, tail; skin: face; belly; hand, foot, toe: what the limbs end in; horn: whatever sticks out of the hood.
   bg: the card behind his portrait.
   Head. head: half its height; wide, deep: half its width and depth over that. The face is in heads.js.
   Body. rr: how big the rump is to the poses; rx, ry, rz: its half width, height, depth over that; hip: how high its middle is when he stands; cr, chest: the same for the chest;
   tum: [half width, half height, how far up from the rump's middle] of the bare belly.
   Limbs. leg, arm: [thickness at the top, at the end]; stance: how far out his feet stand; sole: half a foot's width; spread, hang: how far out and how high the hands hang; reach: an arm's length.
   yoke: how far out the shoulders are, in chest radii (0.78). sit: how much deeper the head sits on him than the poses put it. snug: fingers close together. long: how much longer he is lying down than the poses think, [head, chest]. kind: of hand and foot. */
export const LOOK = {
  wombat:   { suit: C.bear, trim: C.peach, skin: C.peach, belly: C.peach, bum: C.tan, hand: C.bearD, foot: C.bear, toe: C.toe, horn: C.bearD,
    head: 0.224, wide: 1.48, deep: 1.12, rr: 0.235, rx: 1.09, ry: 0.92, rz: 0.95, hip: 0.345, cr: 0.160, chest: 0.480, sit: 0.022, yoke: 0.90, tum: [0.160, 0.150, 0.012],
    leg: [0.090, 0.082], arm: [0.044, 0.064], stance: 0.168, sole: 0.092, spread: 0.35, hang: 0.33, reach: 0.34, kind: 'mitt', bg: [250, 200, 92] },
  cow:      { suit: C.cream, trim: C.cowP, skin: C.cream, belly: C.cream, bum: C.rosy, hand: C.cowP, foot: C.cowP, toe: C.cowP, horn: C.horn,
    head: 0.195, wide: 1.20, deep: 1.05, rr: 0.155, rx: 1.0, ry: 1.05, rz: 0.95, hip: 0.355, cr: 0.110, chest: 0.50, tum: null,
    leg: [0.056, 0.044], arm: [0.036, 0.055], stance: 0.142, sole: 0.088, spread: 0.275, hang: 0.285, reach: 0.31, knee: 0.060, kind: 'hoof', roll: -0.20, bg: [110, 192, 170] },
  bird:     { suit: C.tealD, trim: C.crest, skin: C.rosy, belly: C.tealD, bum: C.rosy, hand: C.tealD, foot: C.coral, toe: C.coral, horn: C.yolk,
    head: 0.229, wide: 1.33, deep: 1.12, rr: 0.215, rx: 1.13, ry: 0.95, rz: 1.0, hip: 0.395, cr: 0.150, chest: 0.46, sit: 0.015, tum: null,
    leg: [0.034, 0.030], arm: [0.050, 0.054], stance: 0.110, sole: 0.092, spread: 0.40, hang: 0.33, reach: 0.36, kind: 'bird', bg: [246, 206, 150] },
  hippo:    { suit: C.hippo, trim: C.rosy, skin: C.peach, belly: C.peach, bum: C.rosy, hand: C.toe, foot: C.hippo, toe: C.toe, horn: C.hippo,
    head: 0.212, wide: 1.06, deep: 1.05, rr: 0.250, rx: 1.19, ry: 0.93, rz: 1.0, hip: 0.340, cr: 0.195, chest: 0.465, sit: 0.025, yoke: 0.90, tum: [0.237, 0.187, 0.0],
    leg: [0.092, 0.082], arm: [0.044, 0.060], stance: 0.154, sole: 0.090, spread: 0.375, hang: 0.315, reach: 0.34, kind: 'mitt', bg: [248, 190, 86] },
  rabbit:   { suit: C.hot, trim: C.peach, skin: C.peach, belly: C.peach, bum: C.peach, hand: C.hot, foot: C.hot, toe: C.toe, horn: C.peach,
    head: 0.193, wide: 1.64, deep: 1.15, rr: 0.155, rx: 1.0, ry: 1.0, rz: 0.95, hip: 0.385, cr: 0.100, chest: 0.51, sit: 0.018, snug: 1, tum: [0.107, 0.130, 0.045],
    leg: [0.062, 0.056], arm: [0.030, 0.046], stance: 0.160, sole: 0.114, spread: 0.30, hang: 0.37, reach: 0.31, kind: 'paw', bg: [150, 214, 206] },
  elephant: { suit: C.teal, trim: C.rosy, skin: C.rosy, belly: C.rosy, bum: C.rosy, hand: C.toe, foot: C.teal, toe: C.toe, horn: C.toe,
    head: 0.192, wide: 1.41, deep: 1.12, rr: 0.280, rx: 1.20, ry: 0.92, rz: 0.95, hip: 0.370, cr: 0.205, chest: 0.480, sit: 0.025, yoke: 0.95, tum: [0.260, 0.205, -0.005],
    leg: [0.092, 0.080], arm: [0.044, 0.064], stance: 0.157, sole: 0.092, spread: 0.40, hang: 0.345, reach: 0.36, kind: 'mitt', bg: [250, 206, 120] },
  penguin:  { suit: C.choc, trim: C.peach, skin: C.peach, belly: C.peach, bum: C.rosy, hand: C.choc, foot: C.yolk, toe: C.yolk, horn: C.yolk,
    head: 0.168, wide: 1.21, deep: 1.05, rr: 0.150, rx: 1.0, ry: 1.12, rz: 0.92, hip: 0.250, cr: 0.094, chest: 0.565, sit: 0.02, tum: [0.108, 0.228, 0.120],
    leg: [0.070, 0.064], arm: [0.028, 0.055], stance: 0.080, sole: 0.082, spread: 0.200, hang: 0.33, reach: 0.30, long: [0.18, 0.14], kind: 'flipper', bg: [240, 130, 160] },
  goose:    { suit: C.cream, trim: C.collar, skin: C.cream, belly: C.blush, bum: C.rosy, hand: C.cream, foot: C.foot, toe: C.foot, horn: C.yolk,
    head: 0.108, wide: 1.06, deep: 1.04, rr: 0.124, rx: 1.02, ry: 1.02, rz: 1.0, hip: 0.405, cr: 0.090, chest: 0.475, tum: [0.078, 0.078, -0.018],
    leg: [0.030, 0.032], arm: [0.046, 0.040], stance: 0.112, sole: 0.105, spread: 0.250, hang: 0.40, reach: 0.27, knee: 0.046, long: [0.14, 0], kind: 'bird', bg: [120, 178, 206] },
};

for (const id in LOOK) { const L = LOOK[id], pale = id === 'cow' || id === 'goose' ? 0.74 : id === 'penguin' ? 0.80 : 0.30; L.groove = L.suit.map((v) => v * pale); L.dark = L.suit.map((v) => v * 0.05); }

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
