// Key poses. Every number is given as if the other fighter stood to the right: x + is TOWARDS HIM, in body widths from the feet's middle; heights are in body heights.
// Turning is free: yb, yr, yh are where chest, rump and face look, in degrees: 90 = at him, 0 = at us, -90 = away from him (his bum is to the other one then). Going from + to - he turns past us, face first.
// nh, nf: the hand and foot nearer to us when he looks at him; fh, ff: the others. They stay the same hand and foot when he turns round.
//   px py    pelvis: x; height, 1 = as he stands     cx  chest x     hx hy  head: x; height, 1 = as he stands     ha  head tips forward
//   bt       bum points up (+) or down        oy  the whole of him off the floor
//   nr fr    how much longer than an arm this arm may be     ns fs  size of the hand     hold hold2  a handful in that hand
//   cheek rump fat hsx hsy   sizes      ear  ears back      hang  hands hang at his sides
// eyes, mouth, trunk, sweat, shake, steam, flies, legFront are not in between: they change half way.
export const NUM = ['px', 'py', 'cx', 'hx', 'hy', 'ha', 'hsx', 'hsy', 'bt', 'oy', 'ear', 'cheek', 'fat', 'rump', 'red', 'lx', 'ly', 'brow', 'hang', 'nr', 'fr', 'ns', 'fs', 'hold', 'hold2', 'yb', 'yr', 'yh', 'nfx', 'nfy', 'ffx', 'ffy', 'nhx', 'nhy', 'fhx', 'fhy'];
export const IX = Object.fromEntries(NUM.map((k, i) => [k, i]));
export const TURNED = ['yb', 'yr', 'yh'].map((k) => IX[k]), SIDEWAYS = ['px', 'cx', 'hx', 'nfx', 'ffx', 'nhx', 'fhx', 'yb', 'yr', 'yh', 'lx', 'ha'].map((k) => IX[k]);
const FACE = ['eyes', 'mouth', 'trunk', 'sweat', 'shake', 'steam', 'flies', 'legFront'];
const D = Math.PI / 180;
const REST = { px: -0.02, py: 0.95, cx: 0.05, hx: 0.12, hy: 0.965, ha: 0.02, hsx: 1, hsy: 1, bt: 0, oy: 0, ear: 0, cheek: 1, fat: 1, rump: 1, red: 0, lx: 0.25, ly: 0, brow: 0, hang: 0, nr: 1.2, fr: 1.2, ns: 1, fs: 1, hold: 0, hold2: 0,
  yb: 40, yr: 70, yh: 30, nf: [-0.24, 0], ff: [0.27, 0], nh: [0.30, 0.49], fh: [0.56, 0.57], eyes: 'angry', mouth: 'smirk', trunk: 'rest', sweat: 0, shake: 0, steam: false, flies: false, legFront: false };
const made = {};
/** name, what it is made from, what is different -> kept as a row of numbers and a face. */
function def(name, base, o) {
  const s = { ...(base ? made[base].src : REST), ...o }, v = new Float32Array(NUM.length);
  NUM.forEach((k, i) => { const m = /^(nf|ff|nh|fh)([xy])$/.exec(k); v[i] = m ? s[m[1]][m[2] === 'x' ? 0 : 1] : s[k]; if (k === 'yb' || k === 'yr' || k === 'yh') v[i] *= D; });
  made[name] = { src: s, v, face: Object.fromEntries(FACE.map((k) => [k, s[k]])) }; return name;
}

/* ───────── standing about ───────── */
def('stand', '', {});
def('crouch', '', { px: -0.12, py: 0.66, cx: 0.0, hx: 0.12, hy: 0.62, nf: [-0.34, 0], ff: [0.36, 0], nh: [0.34, 0.26], fh: [0.60, 0.30], ear: -0.15, yb: 34, yr: 62 });
def('block', '', { px: -0.10, py: 0.86, cx: -0.02, hx: 0.0, hy: 0.86, ha: 0.12, nh: [0.40, 0.72], fh: [0.55, 0.60], nr: 1.3, fr: 1.3, ns: 1.18, fs: 1.18, eyes: 'squeeze', mouth: 'grit', ear: 0.5, yb: 58, yh: 44, nf: [-0.32, 0], ff: [0.30, 0], trunk: 'curl' });
def('blockLow', 'block', { px: -0.12, py: 0.58, cx: 0.0, hx: -0.02, hy: 0.52, nh: [0.70, 0.40], fh: [0.80, 0.24], nr: 1.5, fr: 1.5, nf: [-0.38, 0], ff: [0.36, 0] });
def('jolt', 'block', { px: -0.24, cx: -0.22, hx: -0.20, hy: 0.80, ha: -0.14, hsx: 0.92, nh: [0.24, 0.74], fh: [0.36, 0.58], fat: 0.94, ear: -0.5, brow: 0.4 });
def('swat', 'block', { px: 0.06, py: 0.88, cx: 0.14, hx: 0.16, hy: 0.92, ha: -0.04, nh: [-0.34, 0.52], fh: [0.98, 0.90], fr: 1.9, fs: 1.45, yb: 30, yr: 62, yh: 42, nf: [-0.42, 0], ff: [0.46, 0], eyes: 'happy', mouth: 'grin', ear: 0.5, trunk: 'up' });
def('joltLow', 'blockLow', { px: -0.26, cx: -0.18, hx: -0.12, hy: 0.46, nh: [0.54, 0.42], fh: [0.62, 0.26], ear: -0.5 });
def('lean', '', { px: 0.10, py: 0.88, cx: 0.30, hx: 0.46, hy: 0.84, ha: 0.12, nf: [-0.52, 0.10], ff: [0.42, 0], nh: [-0.35, 0.50], fh: [0.05, 0.42], yb: 62, yr: 82, yh: 44, ear: 0.9, eyes: 'angry', mouth: 'grit', trunk: 'back' });
def('leanBack', '', { px: -0.12, py: 0.86, cx: -0.24, hx: -0.34, hy: 0.86, ha: -0.12, nf: [-0.30, 0], ff: [0.42, 0.12], nh: [0.36, 0.62], fh: [0.50, 0.50], ear: -0.8, eyes: 'wide', mouth: 'smallo' });

/* ───────── flinging ───────── */
def('flingBack', '', { px: -0.12, py: 0.86, cx: -0.12, hx: -0.12, hy: 0.88, ha: -0.12, nh: [-0.78, 0.40], fh: [0.58, 0.74], nr: 1.5, hold: 1, ns: 1.1, yb: 8, yr: 48, yh: 34, nf: [-0.34, 0], ff: [0.20, 0.10], eyes: 'manic', mouth: 'grit', ear: -0.3, lx: 0.6 });
def('flingHit', '', { px: 0.12, py: 0.84, cx: 0.26, hx: 0.36, hy: 0.86, ha: 0.16, nh: [1.34, 0.66], fh: [-0.30, 0.48], nr: 2.6, ns: 1.55, yb: 84, yr: 88, yh: 48, nf: [-0.50, 0], ff: [0.50, 0], eyes: 'angry', mouth: 'yell', ear: 0.9, trunk: 'fwd' });
def('flingOut', 'flingHit', { hx: 0.40, hy: 0.80, nh: [0.84, 0.20], nr: 1.7, ns: 1.1, ear: 0.4, mouth: 'grin', cx: 0.24, yb: 96 });
def('fling2Back', '', { px: -0.08, py: 0.86, cx: -0.04, hx: 0.0, hy: 0.90, ha: -0.08, nh: [0.52, 0.30], fh: [-0.62, 0.62], fr: 1.7, fs: 1.1, hold2: 1, yb: 104, yr: 88, yh: 54, nf: [-0.40, 0], ff: [0.34, 0], eyes: 'manic', mouth: 'grit', ear: -0.2 });
def('fling2Hit', '', { px: 0.14, py: 0.82, cx: 0.28, hx: 0.36, hy: 0.84, ha: 0.12, nh: [-0.44, 0.60], fh: [1.38, 0.72], fr: 2.7, fs: 1.55, yb: 16, yr: 60, yh: 40, nf: [-0.44, 0], ff: [0.56, 0], eyes: 'angry', mouth: 'yell', ear: 0.9, trunk: 'fwd' });
def('fling2Out', 'fling2Hit', { fh: [0.90, 0.24], fr: 1.8, fs: 1.1, hy: 0.80, mouth: 'grin', ear: 0.3 });
def('fling3Back', '', { px: -0.06, py: 1.04, cx: -0.20, hx: -0.30, hy: 1.02, ha: -0.34, oy: 0.05, nh: [-0.62, 1.16], fh: [-0.30, 1.28], nr: 1.7, fr: 1.7, ns: 1.2, fs: 1.2, hold: 1.2, hold2: 1.2, yb: 44, yr: 70, yh: 30, nf: [-0.24, 0], ff: [0.26, 0.06], eyes: 'bulge', mouth: 'grit', ear: -0.7, trunk: 'up' });
def('fling3Hit', '', { px: 0.18, py: 0.74, cx: 0.42, hx: 0.58, hy: 0.66, ha: 0.36, nh: [1.30, 0.44], fh: [1.42, 0.60], nr: 2.8, fr: 2.8, ns: 1.6, fs: 1.6, yb: 62, yr: 82, yh: 46, nf: [-0.62, 0.05], ff: [0.56, 0], eyes: 'angry', mouth: 'yell', ear: 1.1, trunk: 'fwd' });
def('fling3Out', 'fling3Hit', { hy: 0.56, hx: 0.56, nh: [0.80, 0.06], fh: [0.94, 0.10], nr: 1.7, fr: 1.7, ns: 1.1, fs: 1.1, eyes: 'squeeze', mouth: 'grin' });

def('lowBack', 'crouch', { px: -0.20, py: 0.60, cx: -0.14, hx: -0.06, hy: 0.58, nh: [-0.86, 0.02], fh: [0.56, 0.42], nr: 1.7, ns: 1.1, hold: 1, yb: 4, yr: 44, yh: 36, eyes: 'manic', mouth: 'grin' });
def('lowHit', 'crouch', { px: 0.02, py: 0.54, cx: 0.22, hx: 0.34, hy: 0.46, ha: 0.14, nh: [1.36, 0.06], fh: [-0.40, 0.40], nr: 2.8, ns: 1.55, yb: 86, yr: 80, yh: 50, nf: [-0.52, 0], ff: [0.50, 0], eyes: 'angry', mouth: 'yell', ear: 0.8, trunk: 'fwd' });
def('lowOut', 'lowHit', { nh: [0.92, 0.52], nr: 1.7, ns: 1.1, hy: 0.54, mouth: 'grin' });
def('low2Back', 'crouch', { px: -0.12, py: 0.58, cx: -0.06, hx: 0.02, hy: 0.56, nh: [0.46, 0.20], fh: [-0.70, 0.04], fr: 1.8, fs: 1.1, hold2: 1, yb: 100, yr: 84, yh: 54, eyes: 'manic', mouth: 'grit' });
def('low2Hit', 'crouch', { px: 0.04, py: 0.54, cx: 0.24, hx: 0.34, hy: 0.46, nh: [-0.50, 0.34], fh: [1.40, 0.08], fr: 2.8, fs: 1.55, yb: 18, yr: 56, yh: 42, nf: [-0.48, 0], ff: [0.56, 0], eyes: 'angry', mouth: 'yell', ear: 0.8 });
def('low3Back', 'crouch', { px: -0.24, py: 0.54, cx: -0.30, hx: -0.30, hy: 0.52, nh: [-0.98, 0.10], fh: [-0.62, 0.05], nr: 1.9, fr: 2.0, ns: 1.25, fs: 1.25, hold: 1.2, hold2: 1.2, yb: -12, yr: 30, yh: 40, eyes: 'bulge', mouth: 'grit' });
def('low3Hit', 'crouch', { px: 0.10, py: 0.50, cx: 0.36, hx: 0.50, hy: 0.38, ha: 0.2, nh: [1.40, 0.04], fh: [1.50, 0.12], nr: 3, fr: 3, ns: 1.6, fs: 1.6, yb: 66, yr: 76, yh: 50, nf: [-0.62, 0], ff: [0.60, 0], eyes: 'angry', mouth: 'yell', ear: 1 });

def('smearBack', '', { px: -0.04, py: 0.92, cx: -0.10, hx: -0.12, hy: 0.98, ha: -0.18, nh: [-0.56, 1.06], fh: [0.74, 0.78], nr: 1.6, fr: 1.5, ns: 1.45, hold: 1.9, yb: 2, yr: 44, yh: 34, nf: [-0.46, 0.14], ff: [0.40, 0], eyes: 'manic', mouth: 'grin', ear: -0.5, trunk: 'up' });
def('smearHit', '', { px: 0.16, py: 0.92, cx: 0.32, hx: 0.36, hy: 0.94, ha: 0.06, nh: [1.02, 0.86], fh: [0.88, 0.62], nr: 2.2, fr: 1.7, ns: 1.85, hold: 1.0, yb: 82, yr: 86, yh: 46, nf: [-0.44, 0.03], ff: [0.54, 0], eyes: 'manic', mouth: 'grin', ear: 0.8 });
def('smearRub', 'smearHit', { nh: [0.98, 0.56], hy: 0.90, hx: 0.40, hold: 0.4, eyes: 'smug', mouth: 'smug' });
def('smearOut', '', { px: 0.02, cx: 0.06, hx: 0.06, nh: [0.62, 0.30], fh: [0.30, 0.42], ns: 1.25, nr: 1.5, eyes: 'smug', mouth: 'smug', ha: -0.12, yh: 10, ear: 0.1 });

/* ───────── from behind ───────── */
def('gulp', '', { px: -0.02, py: 1.04, cx: 0.0, hx: 0.0, hy: 1.05, ha: -0.10, hsy: 1.08, hsx: 0.96, nh: [-0.34, 0.60], fh: [0.46, 0.60], fat: 1.10, yb: 24, yr: 34, yh: 22, eyes: 'wide', mouth: 'smallo', ear: 0.3 });
def('spin', '', { px: 0.02, py: 0.92, cx: -0.06, hx: -0.10, hy: 0.90, nh: [-0.30, 0.66], fh: [0.10, 0.70], yb: -30, yr: -20, yh: 14, nf: [0.18, 0.10], ff: [-0.20, 0], eyes: 'manic', mouth: 'grin', ear: -0.6 });
def('bend', '', { px: 0.0, py: 1.02, cx: -0.40, hx: -0.66, hy: 0.42, ha: -0.30, bt: 0.24, cheek: 1.12, nh: [-0.34, 0.12], fh: [-0.62, 0.10], yb: -112, yr: -128, yh: -14, nf: [0.20, 0], ff: [-0.16, 0], eyes: 'squeeze', mouth: 'grit', red: 0.35, sweat: 0.5, ear: 0.4, lx: 0.8, trunk: 'droop' });
def('strain', 'bend', { px: -0.20, py: 0.88, cx: -0.48, hx: -0.70, hy: 0.36, cheek: 1.42, rump: 1.08, red: 0.85, sweat: 1.4, shake: 1.4, eyes: 'squeeze', mouth: 'cheeks', bt: 0.40, hsx: 1.10, hsy: 0.94, ear: 0.9 });
def('fire', 'bend', { px: 0.26, py: 1.12, cx: -0.34, hx: -0.74, hy: 0.50, bt: 0.02, cheek: 1.72, rump: 1.16, red: 0.5, shake: 1.6, eyes: 'bulge', mouth: 'yell', nh: [-0.56, 0.14], fh: [-1.16, 0.18], nr: 1.7, fr: 1.8, nf: [0.10, 0.02], ff: [-0.34, 0], ear: -0.9, sweat: 1, trunk: 'up' });
def('fire2', 'fire', { px: 0.12, py: 1.02, cheek: 1.40, hx: -0.68, hy: 0.56, eyes: 'relief', mouth: 'o' });
def('ahh', 'bend', { px: 0.04, py: 0.90, cx: -0.24, hx: -0.40, hy: 0.66, cheek: 0.92, rump: 0.96, fat: 0.94, red: 0.15, sweat: 0, eyes: 'relief', mouth: 'smug', nh: [-0.44, 0.24], fh: [-0.50, 0.26], ear: -0.2, yh: 8 });

def('lobScoop', 'crouch', { px: -0.02, py: 0.60, cx: 0.02, hx: 0.10, hy: 0.56, ha: 0.1, nh: [-0.62, 0.10], fh: [-0.34, 0.06], nr: 1.6, fr: 1.9, ns: 1.2, fs: 1.2, hold: 1.7, yb: 22, yr: 60, yh: 34, eyes: 'squeeze', mouth: 'grit', ear: 0.3 });
def('lobDeep', 'lobScoop', { px: -0.14, py: 0.48, cx: -0.12, hx: -0.06, hy: 0.42, hsx: 1.10, hsy: 0.90, nh: [-0.88, 0.05], fh: [-0.60, 0.03], red: 0.3, shake: 0.8, eyes: 'bulge' });
def('lobThrow', '', { px: 0.04, py: 1.12, cx: 0.0, hx: -0.04, hy: 1.10, ha: -0.36, hsy: 1.10, hsx: 0.94, oy: 0.10, nh: [0.46, 1.62], fh: [0.74, 1.46], nr: 2.8, fr: 2.8, ns: 1.55, fs: 1.4, yb: 50, yr: 74, yh: 34, nf: [-0.14, -0.05], ff: [0.22, 0.02], eyes: 'wide', mouth: 'yell', ly: -0.9, ear: -0.9, trunk: 'up' });
def('lobWatch', '', { hy: 0.98, hx: 0.02, ha: -0.30, nh: [0.54, 0.92], fh: [0.34, 0.50], nr: 1.5, eyes: 'open', ly: -1, lx: 0.8, mouth: 'smallo' });

def('skidBack', '', { px: -0.24, py: 0.84, cx: -0.26, hx: -0.34, hy: 0.88, ha: -0.16, oy: 0.03, nh: [-0.66, 0.84], fh: [0.20, 1.04], nr: 1.5, fr: 1.6, nf: [-0.30, 0], ff: [0.36, 0.26], yb: 36, yr: 64, eyes: 'manic', mouth: 'grin', ear: -0.4 });
def('skid', '', { px: -0.18, py: 0.44, cx: -0.32, hx: -0.46, hy: 0.52, ha: -0.18, nh: [-0.96, 0.60], fh: [-0.40, 1.02], nr: 1.7, fr: 1.8, nf: [0.78, 0.10], ff: [0.94, 0.30], yb: 44, yr: 58, yh: 34, eyes: 'happy', mouth: 'grin', ear: 1.3, cheek: 1.18, legFront: false, trunk: 'back' });
def('skidEnd', 'skid', { px: -0.06, py: 0.42, hx: -0.02, hy: 0.62, cx: -0.02, ha: 0.1, nh: [-0.36, 0.06], fh: [0.38, 0.10], nf: [0.62, 0.03], ff: [0.76, 0.12], eyes: 'open', mouth: 'wobble', ear: -0.4 });

def('grabOpen', '', { px: -0.06, py: 0.94, cx: -0.02, hx: 0.0, hy: 0.98, ha: -0.08, nh: [-0.10, 1.02], fh: [0.72, 1.12], nr: 1.7, fr: 1.8, ns: 1.35, fs: 1.35, yb: 30, yr: 62, yh: 36, nf: [-0.40, 0.08], ff: [0.36, 0], eyes: 'manic', mouth: 'grin', ear: -0.3 });
def('grabShut', '', { px: 0.12, py: 0.86, cx: 0.26, hx: 0.34, hy: 0.86, nh: [1.06, 0.46], fh: [1.00, 0.70], nr: 2.1, fr: 2.1, ns: 1.35, fs: 1.35, yb: 66, yr: 82, yh: 44, nf: [-0.46, 0], ff: [0.46, 0], eyes: 'angry', mouth: 'grit', ear: 0.6 });
def('grabMiss', 'grabShut', { nh: [0.46, 0.40], fh: [0.58, 0.56], nr: 1.3, fr: 1.3, hx: 0.42, hy: 0.80, eyes: 'wide', mouth: 'smallo', ear: 0 });
def('rubDown', '', { px: -0.02, py: 0.70, cx: 0.26, hx: 0.34, hy: 0.64, ha: 0.26, nh: [0.96, 0.24], fh: [0.98, 0.34], nr: 2.0, fr: 2.0, ns: 1.3, fs: 1.3, yb: 70, yr: 84, yh: 40, nf: [-0.50, 0], ff: [0.44, 0], eyes: 'manic', mouth: 'grin', ear: 0.2 });
def('rubLift', 'rubDown', { py: 0.86, hy: 0.86, hx: 0.16, cx: 0.10, nh: [0.90, 0.66], fh: [0.92, 0.80], eyes: 'angry', mouth: 'grit' });
def('dust', '', { hx: 0.02, hy: 1.0, ha: -0.14, nh: [0.40, 0.56], fh: [0.52, 0.50], ns: 1.1, fs: 1.1, yb: 20, yr: 56, yh: 6, eyes: 'smug', mouth: 'smug' });
def('noseDown', '', { px: -0.06, py: 1.06, cx: 0.26, hx: 0.42, hy: 0.0, ha: 0.7, bt: 0.55, cheek: 1.12, nh: [0.10, 0.10], fh: [0.72, 0.36], nr: 1.5, fr: 1.5, nf: [-0.40, 0.02], ff: [-0.10, 0.10], yb: 84, yr: 104, yh: 62, eyes: 'squeeze', mouth: 'tongue', ear: -0.9, trunk: 'droop' });
def('noseUp', 'noseDown', { hy: 0.24, hx: 0.34, py: 0.98, nh: [-0.44, 0.40], fh: [0.80, 0.60], eyes: 'wide', mouth: 'yell', ff: [-0.20, 0.34], ear: 0.6 });
def('swung', '', { px: 0.0, py: 1.1, cx: -0.40, hx: -0.78, hy: 0.62, oy: 0.86, nh: [-0.80, 1.06], fh: [0.20, 1.10], nr: 1.7, fr: 1.8, nf: [0.62, 0.52], ff: [0.80, 0.30], yb: 40, yr: 66, yh: 24, eyes: 'bulge', mouth: 'yell', ear: -1, legFront: true, trunk: 'up' });
def('flat', '', { px: 0.02, py: 0.40, cx: -0.42, hx: -0.86, hy: 0.0, ha: -0.20, nh: [-0.62, 0.05], fh: [-0.30, 0.36], nr: 1.5, fr: 1.5, nf: [0.64, 0.04], ff: [0.76, 0.14], yb: 26, yr: 56, yh: 10, eyes: 'dizzy', mouth: 'tongue', ear: -0.7, legFront: true, trunk: 'droop' });
def('satOn', 'flat', { fat: 1.26, hsx: 1.14, hsy: 0.80, nh: [-0.80, 0.42], fh: [-0.10, 0.62], nf: [0.62, 0.36], ff: [0.80, 0.44], eyes: 'bulge', mouth: 'yell', nr: 2, fr: 2 });
def('swingUp', '', { px: 0.0, py: 0.96, cx: 0.0, hx: 0.0, hy: 0.94, ha: -0.2, nh: [0.30, 1.42], fh: [0.12, 1.50], nr: 2.6, fr: 2.6, ns: 1.3, fs: 1.3, yb: 10, yr: 40, yh: 10, nf: [-0.34, 0], ff: [0.36, 0], eyes: 'squeeze', mouth: 'grit', ear: -0.2, red: 0.4 });
def('swingDown', '', { px: -0.06, py: 0.80, cx: -0.20, hx: -0.26, hy: 0.74, nh: [-1.04, 0.30], fh: [-0.92, 0.44], nr: 2.4, fr: 2.6, ns: 1.3, fs: 1.3, yb: -40, yr: 10, yh: -20, nf: [-0.36, 0], ff: [0.36, 0], eyes: 'angry', mouth: 'yell', ear: 0.5 });
def('hopUp', '', { px: -0.34, py: 1.0, cx: -0.16, hx: -0.06, hy: 1.0, oy: 0.46, nh: [-0.64, 1.00], fh: [0.56, 1.02], nr: 1.6, fr: 1.6, nf: [-0.10, 0.10], ff: [0.34, 0.16], yb: 40, yr: 74, yh: 16, cheek: 1.3, eyes: 'happy', mouth: 'grin', ear: -0.8 });
def('seat', '', { px: -0.92, py: 0.94, cx: -0.80, hx: -0.70, hy: 0.92, bt: -0.3, cheek: 1.24, rump: 1.06, nh: [-1.06, 0.74], fh: [-0.24, 0.66], nr: 1.6, fr: 1.6, nf: [-0.42, 0], ff: [-0.22, 0], yb: 40, yr: 60, yh: 14, eyes: 'smug', mouth: 'smug', hsy: 0.94, hsx: 1.05 });
def('seatDown', 'seat', { py: 0.74, hy: 0.76, cheek: 1.50, hsy: 0.84, hsx: 1.14, eyes: 'squeeze', mouth: 'grin', fat: 1.08 });

def('shiver', '', { px: 0, py: 0.86, cx: 0.0, hx: 0.04, hy: 0.84, nh: [-0.44, 0.44], fh: [0.50, 0.44], yb: 6, yr: 20, yh: 10, eyes: 'squeeze', mouth: 'grit', nf: [-0.30, 0], ff: [0.30, 0], ear: -0.4, shake: 0.6 });
def('whirl', '', { px: 0, py: 0.90, cx: 0, hx: 0, hy: 0.90, nh: [-0.92, 0.66], fh: [0.92, 0.66], nr: 2, fr: 2, yb: 0, yr: 0, yh: 0, nf: [-0.34, 0], ff: [0.34, 0], eyes: 'squeeze', mouth: 'wobble', legFront: true });
def('woozy', '', { hx: 0.04, hy: 0.92, ha: 0.1, nh: [-0.28, 0.30], fh: [0.46, 0.30], eyes: 'dizzy', mouth: 'tongue', yb: 20, yr: 50, yh: 12, ear: -0.4 });

def('uhoh', '', { px: 0, py: 0.98, cx: 0.02, hx: 0.04, hy: 1.02, nh: [0.02, 0.40], fh: [0.30, 0.42], yb: 14, yr: 30, yh: 8, eyes: 'wide', mouth: 'wobble', fat: 1.10, nf: [-0.10, 0], ff: [0.12, 0], ear: 0.5, ly: 0.6 });
def('brew', 'uhoh', { py: 0.84, hy: 0.84, fat: 1.34, hsx: 1.12, hsy: 0.92, red: 0.8, sweat: 1.6, shake: 1.6, eyes: 'bulge', mouth: 'cheeks', steam: true, nh: [-0.22, 0.36], fh: [0.34, 0.36], nf: [-0.28, 0], ff: [0.30, 0] });
def('load', 'strain', { px: -0.30, py: 0.82, cheek: 1.75, rump: 1.20, fat: 1.20, bt: 0.55, red: 1, shake: 2.4, sweat: 1.6, eyes: 'bulge', steam: true, hx: -0.80, hy: 0.28, nf: [0.30, 0], ff: [-0.28, 0] });
def('hose', 'fire', { px: 0.30, py: 1.16, cheek: 1.95, rump: 1.26, hx: -0.90, hy: 0.62, ha: -0.5, nh: [-0.74, 0.12], fh: [-1.42, 0.18], nr: 2.2, fr: 2.4, shake: 2.6, eyes: 'bulge', mouth: 'yell', nf: [0.08, 0.03], ff: [-0.42, 0] });
def('empty', '', { px: 0.0, py: 0.80, cx: 0.06, hx: 0.16, hy: 0.76, ha: 0.24, fat: 0.80, rump: 0.86, cheek: 0.80, nh: [-0.10, 0.08], fh: [0.36, 0.06], eyes: 'dizzy', mouth: 'tongue', yb: 26, yr: 56, yh: 14, ear: -0.9, trunk: 'droop' });

/* ───────── being hit ───────── */
def('snap', '', { px: 0.06, py: 0.94, cx: -0.12, hx: -0.50, hy: 0.86, ha: -0.70, hsx: 0.86, hsy: 1.12, nh: [0.52, 0.72], fh: [0.72, 0.84], nr: 1.7, fr: 1.7, nf: [-0.30, 0], ff: [0.40, 0.14], yb: 26, yr: 60, yh: 6, eyes: 'squeeze', mouth: 'tongue', ear: 1.3, trunk: 'up', fat: 0.94 });
def('reel', '', { px: -0.14, py: 0.88, cx: -0.18, hx: -0.28, hy: 0.88, ha: -0.24, nh: [-0.62, 0.62], fh: [0.56, 0.70], nr: 1.5, fr: 1.5, nf: [-0.46, 0], ff: [0.14, 0.10], yb: 22, yr: 54, yh: 10, eyes: 'wince', mouth: 'wobble', ear: -0.5, brow: -0.6 });
def('gut', '', { px: -0.30, py: 0.92, cx: -0.02, hx: 0.34, hy: 0.70, ha: 0.44, fat: 0.80, hsx: 1.1, hsy: 0.92, nh: [0.92, 0.42], fh: [1.00, 0.56], nr: 2, fr: 2, nf: [0.02, 0.05], ff: [0.34, 0.12], oy: 0.05, yb: 60, yr: 84, yh: 26, eyes: 'bulge', mouth: 'yell', ear: 0.9 });
def('shins', '', { px: -0.10, py: 0.94, cx: 0.10, hx: 0.36, hy: 0.80, ha: 0.30, oy: 0.09, nh: [-0.44, 0.74], fh: [0.80, 0.70], nr: 1.7, fr: 1.7, nf: [-0.52, 0.18], ff: [-0.14, 0.26], yb: 50, yr: 80, yh: 22, eyes: 'wide', mouth: 'yell', ear: -0.7 });
def('faceful', 'snap', { hx: -0.40, hsx: 1.18, hsy: 0.80, ha: -0.4, nh: [0.40, 0.96], fh: [0.56, 1.00], mouth: 'o' });
def('wipe', '', { px: -0.10, cx: -0.08, hx: -0.06, hy: 0.88, ha: 0.12, nh: [0.26, 0.78], fh: [0.42, 0.80], nr: 1.3, fr: 1.3, eyes: 'squeeze', mouth: 'frown', yb: 24, yr: 56, yh: 12, ear: -0.4 });
def('bonked', '', { px: 0, py: 0.66, cx: 0.02, hx: 0.06, hy: 0.52, ha: 0.1, hsx: 1.30, hsy: 0.64, nh: [-0.62, 0.56], fh: [0.72, 0.58], nr: 1.7, fr: 1.7, nf: [-0.40, 0], ff: [0.40, 0], yb: 26, yr: 56, yh: 10, eyes: 'bulge', mouth: 'tongue', ear: -1, fat: 1.12 });
def('flung', '', { px: -0.02, py: 1.12, cx: -0.34, hx: -0.66, hy: 0.82, ha: -0.60, oy: 0.26, nh: [0.40, 1.02], fh: [0.70, 1.14], nr: 1.9, fr: 2, nf: [0.52, 0.52], ff: [0.76, 0.34], yb: 34, yr: 64, yh: 12, eyes: 'bulge', mouth: 'yell', ear: 1.4, legFront: true, fat: 0.88, hsx: 0.92, hsy: 1.10, trunk: 'up' });
def('splatDown', 'flat', { fat: 1.18, hsx: 1.12, hsy: 0.82, nf: [0.56, 0.46], ff: [0.76, 0.56], nh: [-0.70, 0.36], fh: [-0.20, 0.60], eyes: 'squeeze', mouth: 'yell' });
def('sitUp', '', { px: -0.06, py: 0.42, cx: -0.12, hx: -0.12, hy: 0.58, ha: 0.12, nh: [-0.50, 0.04], fh: [0.24, 0.16], nf: [0.58, 0.02], ff: [0.70, 0.06], yb: 26, yr: 54, yh: 10, eyes: 'dizzy', mouth: 'tongue', ear: -0.6, legFront: true, trunk: 'droop' });
def('getUp', 'crouch', { hx: 0.20, hy: 0.52, ha: 0.24, nh: [0.40, 0.03], fh: [0.62, 0.10], eyes: 'angry', mouth: 'grit' });
def('prone', '', { px: -0.20, py: 0.52, cx: 0.26, hx: 0.62, hy: 0.0, ha: 0.3, bt: 0.5, nh: [0.30, 0.03], fh: [0.90, 0.10], nf: [-0.62, 0.03], ff: [-0.50, 0.10], yb: 70, yr: 96, yh: 40, eyes: 'dizzy', mouth: 'tongue', ear: -0.9, trunk: 'droop' });
def('limp', '', { px: 0.02, py: 0.84, cx: 0.08, hx: 0.22, hy: 0.76, ha: 0.26, nh: [-0.02, 0.08], fh: [0.40, 0.06], eyes: 'dizzy', mouth: 'tongue', yb: 26, yr: 60, yh: 14, ear: -0.9, trunk: 'droop' });

/* ───────── off the floor (round 2). Heights are from his own feet, and the rules lift the whole of him: a foot at 0.3 is one he has pulled up ───────── */
def('squat', 'crouch', { px: -0.06, py: 0.56, cx: 0.0, hx: 0.08, hy: 0.52, ha: 0.12, nh: [-0.80, 0.30], fh: [0.82, 0.30], nr: 1.5, fr: 1.6, eyes: 'manic', mouth: 'grit', ear: 0.4 });
def('leap', '', { px: 0.0, py: 1.10, cx: 0.06, hx: 0.12, hy: 1.10, ha: -0.12, hsy: 1.06, hsx: 0.96, nh: [-0.56, 1.02], fh: [0.70, 1.16], nr: 1.6, fr: 1.7, nf: [-0.30, 0.0], ff: [0.06, 0.12], yb: 36, yr: 62, yh: 30, eyes: 'manic', mouth: 'grin', ear: 0.9, trunk: 'droop' });
def('tuck', '', { px: -0.02, py: 1.02, cx: 0.04, hx: 0.10, hy: 1.0, nh: [-0.62, 0.72], fh: [0.70, 0.80], nr: 1.5, fr: 1.5, nf: [-0.24, 0.24], ff: [0.34, 0.30], yb: 36, yr: 62, yh: 30, eyes: 'manic', mouth: 'grin', ear: 0.0 });
def('drop', '', { px: -0.02, py: 1.02, cx: 0.0, hx: 0.06, hy: 1.02, ha: 0.08, nh: [-0.70, 1.10], fh: [0.74, 1.16], nr: 1.7, fr: 1.7, nf: [-0.30, 0.06], ff: [0.34, 0.12], yb: 30, yr: 58, yh: 26, eyes: 'open', mouth: 'smallo', ear: -1.0, trunk: 'up' });
def('landed', 'crouch', { px: -0.04, py: 0.54, cx: 0.02, hx: 0.12, hy: 0.46, ha: 0.16, hsx: 1.08, hsy: 0.90, fat: 1.08, nh: [-0.60, 0.26], fh: [0.80, 0.28], nr: 1.5, fr: 1.5, nf: [-0.40, 0], ff: [0.42, 0], eyes: 'squeeze', mouth: 'grit', ear: 0.5 });
def('mailBack', 'tuck', { cx: -0.10, hx: -0.12, hy: 1.02, ha: -0.24, nh: [-0.58, 1.28], fh: [0.74, 0.90], nr: 1.8, ns: 1.25, hold: 1.5, yb: 6, yr: 50, yh: 32, eyes: 'bulge', mouth: 'grit', ear: -0.6, trunk: 'up' });
def('mailHit', 'tuck', { px: -0.04, py: 1.06, cx: 0.26, hx: 0.42, hy: 0.86, ha: 0.44, nh: [1.18, 0.12], fh: [-0.50, 0.86], nr: 2.8, fr: 1.6, ns: 1.6, yb: 82, yr: 88, yh: 46, nf: [-0.60, 0.44], ff: [-0.28, 0.24], eyes: 'angry', mouth: 'yell', ear: 1.0, trunk: 'fwd' });
def('mailOut', 'mailHit', { nh: [0.66, 0.10], nr: 1.7, ns: 1.1, hx: 0.36, hy: 0.88, mouth: 'grin', nf: [-0.44, 0.26], ff: [0.10, 0.20] });
def('dustAim', '', { px: 0.0, py: 0.98, cx: 0.02, hx: 0.10, hy: 0.96, ha: 0.10, bt: -0.55, cheek: 1.3, nh: [-0.58, 0.66], fh: [0.72, 0.72], nr: 1.5, fr: 1.5, nf: [0.30, 0.26], ff: [0.56, 0.36], yb: 36, yr: 52, yh: 26, red: 0.6, sweat: 1, eyes: 'squeeze', mouth: 'cheeks', ear: 0.4, legFront: true });
def('dustGo', 'dustAim', { hy: 1.04, ha: -0.14, cheek: 1.6, bt: -0.8, nh: [-0.82, 1.00], fh: [0.80, 1.10], nr: 1.8, fr: 1.8, red: 0.2, sweat: 0, eyes: 'happy', mouth: 'grin', ear: 0.8, nf: [0.38, 0.34], ff: [0.66, 0.42] });
def('bombTuck', '', { px: -0.02, py: 1.0, cx: 0.06, hx: 0.12, hy: 0.86, ha: 0.24, oy: 0.10, bt: -0.6, cheek: 1.4, fat: 1.12, nh: [0.50, 0.42], fh: [0.70, 0.44], nr: 1.4, fr: 1.4, nf: [0.26, 0.40], ff: [0.46, 0.46], yb: 36, yr: 52, yh: 24, red: 0.7, shake: 1.2, sweat: 1, eyes: 'bulge', mouth: 'cheeks', ear: 0.3, legFront: true });
def('bombDrop', '', { px: 0.0, py: 0.80, cx: -0.08, hx: -0.10, hy: 0.94, ha: -0.20, hsy: 1.10, hsx: 0.94, bt: -1.1, cheek: 1.85, rump: 1.18, nh: [-0.72, 1.36], fh: [0.52, 1.44], nr: 2.2, fr: 2.2, nf: [0.62, 0.66], ff: [0.84, 0.76], yb: 24, yr: 34, yh: 16, eyes: 'manic', mouth: 'yell', ear: -1.4, legFront: true, trunk: 'up' });
def('bombSplat', '', { px: 0.0, py: 0.40, cx: 0.0, hx: 0.0, hy: 0.36, hsx: 1.24, hsy: 0.76, fat: 1.24, cheek: 1.7, rump: 1.2, bt: -0.5, nh: [-0.88, 0.36], fh: [0.90, 0.44], nr: 1.7, fr: 1.7, nf: [0.62, 0.28], ff: [0.84, 0.36], yb: 24, yr: 34, yh: 12, eyes: 'bulge', mouth: 'yell', ear: -1.0, legFront: true });
def('bombOw', 'bombSplat', { hy: 0.54, hsx: 1, hsy: 1, fat: 1.04, cheek: 1.3, rump: 1.04, nh: [-0.62, 0.06], fh: [0.60, 0.10], nf: [0.58, 0.03], ff: [0.76, 0.08], eyes: 'dizzy', mouth: 'wobble', ear: -0.4, hx: 0.06, ha: 0.14 });
def('twirlIn', '', { px: 0, py: 1.0, cx: 0, hx: 0.02, hy: 0.94, nh: [0.42, 0.62], fh: [0.56, 0.50], nr: 1.3, fr: 1.3, nf: [-0.12, 0.26], ff: [0.18, 0.28], yb: 70, yr: 70, yh: 40, eyes: 'squeeze', mouth: 'cheeks', ear: 0.2, red: 0.4 });
def('twirl', '', { px: 0, py: 1.0, cx: 0, hx: 0, hy: 1.0, nh: [-1.10, 0.74], fh: [1.10, 0.74], nr: 2.4, fr: 2.4, ns: 1.3, fs: 1.3, cheek: 1.5, nf: [-0.48, 0.30], ff: [0.48, 0.30], yb: 0, yr: 0, yh: 0, eyes: 'squeeze', mouth: 'yell', legFront: true, ear: 0.2 });
def('jetAim', '', { px: 0.0, py: 0.90, cx: 0.0, hx: 0.04, hy: 0.80, ha: 0.16, bt: -0.9, cheek: 1.5, fat: 1.1, nh: [-0.66, 0.50], fh: [0.72, 0.52], nr: 1.5, fr: 1.5, nf: [-0.44, 0.24], ff: [0.46, 0.26], yb: 14, yr: 20, yh: 8, red: 0.8, shake: 1.2, sweat: 1, eyes: 'squeeze', mouth: 'cheeks', ear: 0.4, legFront: true });
def('jetFire', '', { px: 0.0, py: 1.14, cx: 0.0, hx: 0.0, hy: 1.18, ha: -0.10, hsy: 1.12, hsx: 0.92, bt: -1.2, cheek: 1.8, rump: 1.12, nh: [-0.46, 1.52], fh: [0.50, 1.56], nr: 2.5, fr: 2.5, nf: [-0.60, 0.46], ff: [0.62, 0.48], yb: 10, yr: 16, yh: 6, shake: 1.2, eyes: 'bulge', mouth: 'yell', ear: 1.2, legFront: true, trunk: 'droop' });
def('hatReach', '', { px: 0.02, py: 1.0, cx: 0.06, hx: 0.12, hy: 1.02, bt: -0.6, cheek: 1.4, nh: [-0.80, 1.02], fh: [0.86, 1.10], nr: 1.9, fr: 1.9, nf: [-0.46, 0.30], ff: [0.56, 0.34], yb: 26, yr: 46, yh: 20, eyes: 'manic', mouth: 'grin', ear: -0.8, legFront: true });
def('hatSit', '', { px: 0.0, py: 0.86, cx: 0.0, hx: 0.04, hy: 0.88, bt: -0.5, cheek: 1.30, rump: 1.06, nh: [-0.60, 0.62], fh: [0.62, 0.66], nr: 1.5, fr: 1.5, nf: [-0.42, 0.10], ff: [0.46, 0.12], yb: 16, yr: 24, yh: 8, eyes: 'smug', mouth: 'smug', legFront: true });
def('hatDown', 'hatSit', { py: 0.66, hy: 0.68, hsx: 1.14, hsy: 0.84, cheek: 1.60, fat: 1.10, nh: [-0.76, 0.86], fh: [0.78, 0.92], eyes: 'squeeze', mouth: 'grin' });
def('hatted', 'bonked', { hsx: 1.14, hsy: 0.84, py: 0.80, hy: 0.62, nh: [-0.96, 0.74], fh: [1.00, 0.78], eyes: 'squeeze', mouth: 'yell', fat: 1.04 });
def('hattedLow', 'bonked', { py: 0.58, hy: 0.42, nh: [-1.04, 0.44], fh: [1.08, 0.50], eyes: 'bulge', mouth: 'tongue' });
def('geyBack', 'crouch', { px: 0.0, py: 0.60, cx: -0.04, hx: 0.0, hy: 0.58, nh: [-0.86, 0.14], fh: [0.88, 0.16], nr: 1.6, fr: 1.6, yb: 6, yr: 10, yh: 12, fat: 1.08, eyes: 'wide', mouth: 'cheeks', red: 0.5, sweat: 1, ear: 0.3 });
def('gey', '', { px: 0.12, py: 1.20, cx: -0.14, hx: -0.40, hy: 0.10, ha: -0.40, bt: 1.25, cheek: 1.8, rump: 1.14, nh: [0.34, 0.34], fh: [0.10, 0.30], nr: 1.7, fr: 1.8, yb: -70, yr: -84, yh: -8, nf: [0.22, 0.02], ff: [-0.10, 0], red: 0.5, shake: 1.6, eyes: 'bulge', mouth: 'yell', ear: -1.0, trunk: 'droop' });
def('geyOut', 'gey', { py: 1.08, cheek: 1.2, bt: 0.8, hy: 0.20, eyes: 'relief', mouth: 'o', shake: 0 });
def('fizzle', 'bend', { px: 0.06, cheek: 0.94, rump: 0.94, bt: 0.16, hx: -0.56, hy: 0.54, eyes: 'wide', mouth: 'wobble', red: 0, sweat: 1.2, ear: -0.9, yh: 4, nh: [-0.34, 0.20], fh: [-0.56, 0.20] });

/* ───────── before and after ───────── */
def('ready', '', { px: -0.04, py: 0.86, cx: 0.0, hx: 0.06, hy: 0.86, nh: [-0.52, 0.28], fh: [0.64, 0.34], yb: 18, yr: 40, yh: 20, nf: [-0.36, 0], ff: [0.36, 0], eyes: 'angry', mouth: 'grit', ear: 0.1 });
def('cheer', '', { px: 0, py: 1.02, cx: 0, hx: 0.02, hy: 1.04, nh: [-0.72, 1.12], fh: [0.72, 1.12], nr: 1.8, fr: 1.8, yb: 4, yr: 20, yh: 4, nf: [-0.22, 0], ff: [0.22, 0], eyes: 'happy', mouth: 'grin', legFront: true, trunk: 'up' });
def('wag', 'bend', { px: 0.0, py: 1.0, hx: -0.50, hy: 0.62, cheek: 1.2, eyes: 'happy', mouth: 'grin', red: 0, sweat: 0, yh: 10, nh: [-0.30, 0.26], fh: [-0.56, 0.24] });
def('sulk', '', { px: 0, py: 0.42, cx: 0.0, hx: 0.06, hy: 0.50, ha: 0.34, nh: [-0.16, 0.04], fh: [0.30, 0.06], nf: [0.44, 0], ff: [0.60, 0.02], eyes: 'sad', mouth: 'frown', ly: 0.7, yb: 16, yr: 40, yh: 6, ear: -0.9, brow: -1, trunk: 'droop', flies: true, legFront: true });
def('heap', '', { px: 0, py: 0.62, cx: 0, hx: 0.02, hy: 0.54, ha: 0.04, nh: [-0.44, 0.20], fh: [0.46, 0.20], nf: [-0.32, 0], ff: [0.32, 0], eyes: 'wide', mouth: 'wobble', yb: 6, yr: 20, yh: 4, ear: -0.6, flies: true, legFront: true, trunk: 'droop' });
export const POSES = made;
