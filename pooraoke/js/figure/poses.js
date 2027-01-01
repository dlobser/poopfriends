// What the body does in every pose of catalog.POSES, as numbers.
// The springs and the way of writing a pose down come from Backed Up (poopuzzle/js/figure/poses.js) and Poofighter; the dances are PooToones' (pootoones/js/band/moves.js:
// bounce, point, twerk, floss, moonwalk, worm), rewritten for this body; hit, hurt, slip and throw began as poofighter/js/art/poses.js.
//
// A pose is written in the body's OWN frame, as if he faced right: f = forward, y = up from the ground, l = toward his left. Where forward points in the
// picture is `phi` (0 = to us, 90 = right, 180 = away), and figure.js turns the whole of him round by it at the very end, after the springs, so he turns on the
// spot like a person and never shrinks to a card on the way. Facing left is `mirror` (left and right limbs change jobs) and phi negative.
// "n" is the hand and foot on the side toward us when he faces right (his right one), "f" the other. The f hand is the one that waves, points and holds things.
// A pose fills two rigs: `q`, where every number should come to rest (it goes there on a spring), and `a`, what moves on top (steps, breath, shakes).
import { TRUNK } from './heads.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, RAD = PI / 180, abs = Math.abs, max = Math.max, min = Math.min;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mod = (a, n) => ((a % n) + n) % n;
/** there and back: up over [a, b], down over [c, d] */
const hump = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));

/* pf py pl pelvis, cf cy cl chest, hf hy hl head: middles. tilt: the bum looks down (-) or up (+). yr yb: rump and chest turned from where he faces; yh: where the FACE
   looks in the picture (0 = to us). ha: head tipped over the way he faces, hr: toward his left, hp: nose down. nel fel: that elbow (the bow of the hose) held up, 0 hanging .. 1 level. knk: knees together. bow: chest turned to the ground (0 upright, PI/2 bent double,
   -PI/2 on his back). puff: air in the cheeks of his face. tup: the tail held up. n / f: hand and foot (a = toes' turn, p = toes' pitch). nw nX nY nZ: that hand is
   on the head instead: in head radii, X to his left, Y up, Z out of the face. oy: the whole of him off the ground. of: the whole of him moved forward. phi: extra turns. */
export const KEYS = ('pf py pl tilt cf cy cl hf hy hl ha hr hp hsx hsy yr yb yh nff nfy nfl nfa nfp fff ffy ffl ffa ffp nhf nhy nhl fhf fhy fhl nw nX nY nZ fw fX fY fZ nel fel knk ' +
  'bow puff tup ear cheek fat red lx ly brow sweat shake oy sink of phi t0 t1 t2 t3 t4 t5 t6 t7 t8 t9 t10 t11').split(' ');
const NEG = ['pl', 'cl', 'hl', 'ha', 'hr', 'yr', 'yb', 'yh', 'nfl', 'nfa', 'ffl', 'ffa', 'nhl', 'fhl', 'nX', 'fX', 'ear', 'lx', 'phi', 't0', 't3', 't6', 't9'];
const PAIR = [['nff', 'fff'], ['nfy', 'ffy'], ['nfl', 'ffl'], ['nfa', 'ffa'], ['nfp', 'ffp'], ['nhf', 'fhf'], ['nhy', 'fhy'], ['nhl', 'fhl'], ['nw', 'fw'], ['nX', 'fX'], ['nY', 'fY'], ['nZ', 'fZ'], ['nel', 'fel']];
export function mirror(r) { for (const k of NEG) r[k] = -r[k]; for (const [a, b] of PAIR) { const v = r[a]; r[a] = r[b]; r[b] = v; } }
export const blank = () => Object.fromEntries(KEYS.map((k) => [k, 0]));

/** Units he should travel for every second of poseT in a gait, at scale 1. The feet are worked out from these, so everybody's stay put, whatever their legs. */
export const STRIDE = Object.freeze({ walk: 225, run: 500, sneak: 150, hop: 280, waddle: 180 });
/** When it happens, in seconds of poseT: the hand reaches the thing, lets go, lands. (jump: of 0..1) */
export const MOMENTS = Object.freeze({ take: 0.38, throw: 0.36, hit: 0.24, shove: 0.22, kick: 0.24, slip: 0.42, faint: 0.95, fart: 0.22, jump: 0.88, spin: 0.85, bow: 0.35, hit8: 0.12, drop: 0.17 });

const q = blank(), a = blank();
/** What a pose cannot put in numbers. own: this pose's eyes and head go where the pose says, not where `look` does. free: `mood` may choose the face, and a held thing the hand.
    flat: lying down; peek: with his back to us, how far he looks round over his shoulder; turn: this pose will not be seen from anywhere else. */
const M = { eyes: 'open', mouth: 'smile', w: 21, z: 0.62, blink: true, free: false, own: false, flat: false, peek: 0, turn: null, talk: '', how: '', mic: false, steam: false };
let D = null, PHI = 0, SIDE = 1;      // this figure's measurements; where forward points now (as if facing right); 1 = side-on .. 0 to or from us

const set = (o) => Object.assign(q, o), meta = (o) => Object.assign(M, o);
const trunk = (name) => { const t = TRUNK[name]; for (let i = 0; i < 12; i++) q['t' + i] = t[i]; };
const pelvis = (f, y, tilt, l = 0) => { q.pf = f * D.W; q.py = D.rr * 0.8 + y * D.hip * (D.H - 1.6 * D.rr); q.pl = l * D.W; if (tilt !== undefined) q.tilt = tilt; };
const chest = (f, y, l = 0) => { q.cf = f * D.W; q.cy = max(D.cr + y * D.up * (D.H - 2 * D.cr) * 0.9, D.cr * 0.95); q.cl = l * D.W; };
const head = (f, y, ha = 0, hp = 0, l = 0) => { q.hf = f * D.W; q.hy = D.hr + y * (D.H - 2 * D.hr); q.ha = ha; q.hp = hp; q.hl = l * D.W; };
const twist = (rump, body) => { q.yr = rump * RAD; q.yb = body * RAD; };
const feet = (nf, ny, ff, fy, w = 0.62) => { q.nff = nf * D.W; q.nfy = ny * D.H; q.fff = ff * D.W; q.ffy = fy * D.H; w *= w < 0.8 ? D.stand : max(1, D.stand * 0.8); q.nfl = -w * D.rr; q.ffl = w * D.rr; };
const toes = (na, np, fa, fp) => { q.nfa = -na; q.nfp = np; q.ffa = fa; q.ffp = fp; };      // na, fa: splayed outward
const hands = (nf, ny, ff, fy, nl = 0.44, fl = nl) => { q.nhf = nf * D.W; q.nhy = ny * D.H; q.fhf = ff * D.W; q.fhy = fy * D.H; q.nhl = -nl * D.W * D.side; q.fhl = fl * D.W * D.side; };
const near = (f, y, l) => { q.nhf = f * D.W; q.nhy = y * D.H; q.nhl = -l * D.W; }, farH = (f, y, l) => { q.fhf = f * D.W; q.fhy = y * D.H; q.fhl = l * D.W; };
const nHead = (x, y, z, w = 1) => set({ nw: w, nX: -x, nY: y, nZ: z }), fHead = (x, y, z, w = 1) => set({ fw: w, fX: x, fY: y, fZ: z });      // x: outward
/** The f hand to a place in the PICTURE: x to the way he faces, z toward us. For pointing: a finger at somebody must read from the side whatever way he stands. */
const aim = (x, y, z) => { q.fhf = (x * S(PHI) + z * K(PHI)) * D.W; q.fhl = (x * K(PHI) - z * S(PHI)) * D.W; q.fhy = y * D.H; };

/** How far above the pelvis chest and head are when he stands: a body that sits or squats keeps its length. (A fat one's chest is inside his belly: that is how they are made.) */
const risen = () => { const p = D.rr * 0.8 + 0.34 * D.hip * (D.H - 1.6 * D.rr); return [D.cr + 0.27 * D.up * (D.H - 2 * D.cr) - p, D.H - D.hr - p]; };

/** Standing about, the way every pose starts out. */
function stand() {
  for (const k of KEYS) { q[k] = 0; a[k] = 0; }
  pelvis(0, 0.34, -0.22); chest(0.05, 0.30); head(0.09, 1); feet(-0.12, 0, 0.12, 0); toes(0.35, 0, 0.35, 0); hands(0.05, 0.27, 0.16, 0.28);
  set({ hsx: 1, hsy: 1, cheek: 1, fat: 1 }); nHead(0.3, -0.6, 1.05, 0); fHead(0.3, -0.6, 1.05, 0); trunk('rest');
  meta({ eyes: 'open', mouth: 'smile', w: 21, z: 0.62, blink: true, free: false, own: false, flat: false, peek: 0.6, turn: null, talk: '', how: '', mic: false, steam: false });
}
const breathe = (T, n = 1) => { const b = S(T * 3.2); a.cy += b * 0.9 * n; a.hy += b * 1.3 * n; a.fat += b * 0.012 * n; a.cheek += -b * 0.01; a.ear += 0.04 * S(T * 2.1); };

/** Tip the whole of him over backward (forward if negative) by th about his heels at f0: what fainting, lying and slipping are made of. */
function tip(th, f0 = -0.1) {
  const c = K(th), s = S(th), F0 = f0 * D.W; for (const [f, y] of [['pf', 'py'], ['cf', 'cy'], ['hf', 'hy'], ['nhf', 'nhy'], ['fhf', 'fhy']]) { const x = q[f] - F0, h = q[y]; q[f] = F0 + x * c - h * s; q[y] = h * c + x * s; }
  q.tilt -= th; q.bow -= th; q.ha -= th / 0.85; q.nfp -= th; q.ffp -= th;
}

/* ------------------------------------------------------------------ walking */
/** One foot of a gait. p: where in its cycle (0 = touches down), duty: how much of the cycle it is on the ground, A: how far ahead it lands, up: how high it swings. */
function pace(k, p, duty, A, up, heel = 0.4, push = 0.75) {
  p = mod(p, 1); let f, y = 0, t;
  if (p < duty) { const u = p / duty; f = A - 2 * A * u; t = -heel * (1 - ease(u * 6)) + push * ease((u - 0.72) / 0.28); y = t > 0 ? D.footL * D.m * 0.45 * t : 0; }
  else { const u = (p - duty) / (1 - duty), e = mix(u, ease(u), 0.7); f = -A + 2 * A * e; y = up * S(PI * u) ** 0.8 + D.footL * D.m * 0.45 * push * (1 - ease(u * 3)); t = mix(push, -heel, ease(u * 1.15)); }
  a[k + 'ff'] = f - q[k + 'ff']; a[k + 'fy'] = y; a[k + 'fp'] = t; return f / A;
}
/** cycles gone by: STRIDE says how fast the ground goes by, A and duty how much of it a cycle covers */
const cycle = (gait, t, A, duty) => t * STRIDE[gait] / D.u * duty / (2 * A);

/* ------------------------------------------------------------------ pooping */
/** The caller has put him on something. */
const onSeat = (f) => num(f.seat) / D.u > 4;
/** Down on his haunches, the bum out behind. d: how deep (the effort). Seen from the side the rump is turned a little to us, or there would be nothing to laugh at. */
function haunches(d) {
  const [dc, dh] = risen();
  pelvis(-0.10 - 0.05 * d, 0, 0.02 + 0.20 * d); q.py = D.rr * (1.34 - 0.20 * d); twist(46 * SIDE, 8 * SIDE); q.bow = 0.42 + 0.10 * d;
  q.cf = q.pf + D.rr * 0.62 + D.cr * 0.25; q.cy = q.py + dc + D.rr * (0.42 - 0.12 * d); q.hf = q.cf + D.cr * 0.45 + D.hr * 0.42; q.hy = max(D.hr * 1.05, q.py + dh * (0.94 - 0.12 * d)); q.ha = 0.10 + 0.05 * d;
  feet(0.10, 0, 0.14, 0, 1.12); toes(0.62, 0, 0.62, 0); const kn = (q.py + D.rr * 0.25) / D.H; hands(0.26, kn, 0.32, kn, 0.36); if (D.wing) hands(0.05, kn + 0.06, 0.10, kn + 0.06, 0.62);
  if (SIDE < 0.5) { q.hf = q.cf * SIDE; q.cf *= 0.6; }      // from behind: head over the bum, not hidden by it
  set({ tup: D.id === 'cow' || D.id === 'elephant' ? 0.6 : 0.95, ear: 0.2 }); M.peek = 1; trunk('back');
}

const POSE = {
  idle(t, T) {
    breathe(T); a.pl = S(T * 1.6) * D.W * 0.016; a.hl = S(T * 1.6 + 0.6) * D.W * 0.022; a.hf = S(T * 1.1) * D.W * 0.012; a.ha = S(T * 1.6 + 1) * 0.018; M.free = true;
    const itch = mod(t, 9.5) - 7.6; if (itch > 0 && itch < 1.2) { near(-0.34, 0, 0.34); q.nhy = q.py - D.rr * 0.1 + S(T * 17) * 2.2; a.cheek += S(T * 17) * 0.03; meta({ eyes: 'relief', blink: false }); }      // now and then: an itch, behind
  },

  /* ---------------------------------------------------------------- getting about */
  walk(t, T) {
    const A = D.H * 0.30, dut = 0.60, p = cycle('walk', t, A, dut), w = 2 * PI * p; meta({ w: 24, free: true });
    pelvis(0, 0.35, -0.12); chest(0.05, 0.32); head(0.10, 1); feet(0, 0, 0, 0, 0.5); toes(0.12, 0, 0.12, 0); hands(0.08, 0.27, 0.08, 0.27, 0.40);
    const n = pace('n', p, dut, A, D.H * 0.11), b = K(2 * w - 0.5), sw = K(w); pace('f', p + 0.5, dut, A, D.H * 0.11); void n;
    a.py = -b * D.H * 0.020; a.cy = -b * D.H * 0.026; a.hy = -K(2 * w - 1.0) * D.H * 0.030; a.hf = K(2 * w - 1.4) * D.W * 0.018; a.ha = K(2 * w - 1.4) * 0.03; a.yr = -sw * 0.24; a.yb = sw * 0.26; a.pl = -S(w) * D.rr * 0.14; a.cl = -S(w) * D.rr * 0.08; a.hr = -S(w) * 0.05;
    a.nhf = -sw * D.W * 0.34; a.fhf = sw * D.W * 0.34; a.nhy = abs(sw) * D.H * 0.05 + max(0, -sw) * D.H * 0.05; a.fhy = abs(sw) * D.H * 0.05 + max(0, sw) * D.H * 0.05; a.cheek = K(2 * w - 1) * 0.05; a.ear = K(2 * w - 1.6) * 0.10; q.ear = 0.12;
  },
  run(t, T) {
    const A = D.H * 0.29, dut = 0.42, p = cycle('run', t, A, dut), w = 2 * PI * p; meta({ w: 26, free: true, mouth: 'grin' });
    pelvis(-0.04, 0.36, 0.02); chest(0.12, 0.33); head(0.26, 0.95, 0.14, 0); q.bow = 0.20; feet(0, 0, 0, 0, 0.42); toes(0.06, 0, 0.06, 0); hands(0.06, 0.31, 0.10, 0.34, 0.36);
    pace('n', p, dut, A, D.H * 0.24, 0.25, 1.15); pace('f', p + 0.5, dut, A, D.H * 0.24, 0.25, 1.15); const sw = K(w + 0.2), b = K(2 * w - 0.9);
    a.oy = max(0, -b) * D.H * 0.055; a.py = -max(0, b) * D.H * 0.035; a.cy = -max(0, b) * D.H * 0.05; a.hy = -K(2 * w - 1.5) * D.H * 0.035; a.ha = K(2 * w - 1.8) * 0.05; a.yr = -sw * 0.32; a.yb = sw * 0.40; a.hsy = -max(0, b) * 0.04; a.hsx = max(0, b) * 0.04;
    a.nhf = -sw * D.W * 0.48; a.fhf = sw * D.W * 0.48; a.nhy = -sw * D.H * 0.09; a.fhy = sw * D.H * 0.12; a.cheek = K(2 * w - 1) * 0.08; a.ear = K(2 * w - 1.6) * 0.14; q.ear = 0.62; trunk('back'); if (D.wing) { q.nhy = q.fhy = D.H * 0.46; q.nhl *= 1.5; q.fhl *= 1.5; }
  },
  /* Tiptoe: knees up, wrists hanging, and a look about on every second step. */
  sneak(t, T, f) {
    const A = D.H * 0.32, dut = 0.66, p = cycle('sneak', t, A, dut), w = 2 * PI * p; meta({ w: 20, free: true, mouth: 'smug', eyes: 'smug' });
    pelvis(-0.06, 0.27, 0.0); chest(0.08, 0.23); head(0.22, 0.86, 0.10); q.bow = 0.35; feet(0, 0, 0, 0, 0.45); toes(0.1, 0, 0.1, 0); hands(0.42, 0.44, 0.52, 0.50, 0.16, 0.20);
    pace('n', p, dut, A, D.H * 0.20, -0.7, 0.9); pace('f', p + 0.5, dut, A, D.H * 0.20, -0.7, 0.9); const b = K(2 * w - 0.4);
    a.nfp += 0.30; a.ffp += 0.30; a.py = -b * D.H * 0.035; a.cy = -b * D.H * 0.045; a.hy = -K(2 * w - 0.8) * D.H * 0.055; a.hf = -K(2 * w + 0.5) * D.W * 0.03; a.yr = -K(w) * 0.2; a.yb = K(w) * 0.2; a.nhy = K(w) * D.H * 0.05; a.fhy = -K(w) * D.H * 0.05; a.nhf = -S(w) * D.W * 0.04; a.fhf = S(w) * D.W * 0.04;
    q.ear = 0.45; if (!Number.isFinite(f.lookX)) { q.lx = S(w) > 0 ? 0.9 : -0.9; a.yh = S(w) > 0 ? 0.08 : -0.34; } trunk('curl');
  },
  /* Both feet at once, like a rabbit in a hurry. poseT in seconds; he lifts himself. */
  hop(t, T) {
    const A = D.H * 0.165, dut = 0.40, p = mod(cycle('hop', t, A, dut), 1), g = p < dut ? p / dut : 0, u = p < dut ? 0 : (p - dut) / (1 - dut), air = 4 * u * (1 - u), sq = p < dut ? S(PI * g) ** 0.8 : 0; meta({ w: 26, free: true, mouth: 'grin' });
    pelvis(-0.02, 0.36, 0); chest(0.08, 0.33); head(0.14, 1); feet(0, 0, 0, 0, 0.55); toes(0.15, 0, 0.15, 0); hands(0.16, 0.34, 0.26, 0.38, 0.44); pace('n', p, dut, A, D.H * 0.05, 0.2, 0.9); pace('f', p, dut, A, D.H * 0.05, 0.2, 0.9);
    a.oy = air * D.H * 0.20; a.nfy += air * D.H * 0.05; a.ffy += air * D.H * 0.05; a.py = -sq * D.H * 0.09; a.cy = -sq * D.H * 0.13; a.hy = -sq * D.H * 0.17 + air * D.H * 0.02; a.hsx = sq * 0.07 - air * 0.03; a.hsy = -sq * 0.07 + air * 0.04; a.ha = (sq - air) * 0.08; a.fat = sq * 0.04;
    a.nhy = (air - sq) * D.H * 0.12; a.fhy = a.nhy; a.cheek = sq * 0.10; a.ear = (air - 0.3) * -0.4; if (D.wing) { q.nhl *= 1.6; q.fhl *= 1.6; a.nhy *= 2; a.fhy *= 2; } trunk('back');
  },
  /* From side to side, bum first. */
  waddle(t, T) {
    const A = D.H * 0.17, dut = 0.60, p = cycle('waddle', t, A, dut), w = 2 * PI * p, s = -S(w); meta({ w: 22, free: true });
    pelvis(-0.03, 0.29, 0.06); chest(0.02, 0.28); head(0.05, 0.97); feet(0, 0, 0, 0, 0.70); toes(0.55, 0, 0.55, 0); hands(-0.08, 0.26, 0.0, 0.26, 0.66); pace('n', p, dut, A, D.H * 0.09, 0.1, 0.35); pace('f', p + 0.5, dut, A, D.H * 0.09, 0.1, 0.35);
    a.pl = s * D.rr * 0.30; a.cl = s * D.rr * 0.10; a.hl = -s * D.rr * 0.18; a.hr = -s * 0.24; a.ha = s * 0.09 * SIDE; a.hf = s * D.W * 0.035; a.yr = -K(w) * 0.42; a.yb = K(w) * 0.20; a.py = -K(2 * w - 0.5) * D.H * 0.018; a.hy = -K(2 * w - 1.0) * D.H * 0.02; a.tilt = s * 0.06;
    a.nhy = s * D.H * 0.07; a.fhy = -s * D.H * 0.07; a.cheek = K(2 * w) * 0.06; a.ear = s * 0.12; q.fat = 1.02;
  },
  /* Falling. poseT 0..1 or seconds, it is all arms and legs. */
  fall(t, T) {
    const w = S(T * 26), v = K(T * 21); pelvis(-0.05, 0.34, -0.1); chest(0.0, 0.36); head(0.03, 1.02, -0.06, 0.12); feet(-0.18, 0.12, 0.22, 0.14, 1.0); toes(0.4, 0.5, 0.4, 0.3); hands(-0.06, 0.98, 0.12, 0.98, 0.62); if (D.wing) hands(0, 0.76, 0.1, 0.76, 0.85);
    a.nff = w * D.W * 0.18; a.fff = -w * D.W * 0.18; a.nfy = v * D.H * 0.05; a.ffy = -v * D.H * 0.05; a.nhf = v * D.W * 0.16; a.fhf = -v * D.W * 0.16; a.nhy = w * D.H * 0.10; a.fhy = -w * D.H * 0.10; a.ha = v * 0.05; set({ ear: -0.4, ly: 0.8, hsy: 1.05, hsx: 0.97 }); a.ear = w * 0.12;
    trunk('up'); meta({ w: 30, eyes: 'wide', mouth: 'yell', blink: false });
  },
  land(t, T) {
    const k = Math.exp(-t * 5.5), c = K(t * 15) * Math.exp(-t * 6); pelvis(0, 0.34 - 0.30 * k, -0.1); chest(0.03, 0.30 - 0.24 * k); head(0.07, 1 - 0.42 * k); feet(-0.14, 0, 0.14, 0, 0.62 + 0.45 * k); toes(0.4 + 0.3 * k, 0, 0.4 + 0.3 * k, 0); hands(0.05, mix(0.27, 0.12, k), 0.16, mix(0.27, 0.12, k), 0.44 + 0.30 * k);
    set({ hsx: 1 + 0.14 * k, hsy: 1 - 0.15 * k, fat: 1 + 0.10 * k, cheek: 1 + 0.12 * k, ear: -0.5 * k }); a.hy = -c * D.H * 0.03; trunk(k > 0.3 ? 'droop' : 'rest'); meta({ w: 44, z: 0.5, free: t > 0.45, eyes: t < 0.22 ? 'squeeze' : t < 0.6 ? 'wide' : 'open', mouth: t < 0.3 ? 'grit' : 'smile', blink: t > 0.6 });
  },
  /* Up through the floor: arms first, stretched, and a bounce at the top. */
  rise(t, T) {
    const k = 1 - ease((t - 0.35) / 0.4), w = S(T * 9) * 0.03 * k; pelvis(0, 0.34 + 0.05 * k); chest(0, 0.30 + 0.08 * k); head(0.03, 1 + 0.06 * k, 0, -0.12 * k); feet(-0.06, 0, 0.06, 0, 0.45); hands(0.02, mix(0.27, 0.98, k), 0.08, mix(0.27, 0.98, k), mix(0.44, 0.40, k)); toes(0.2, 0.5 * k, 0.2, 0.5 * k); if (D.wing) { q.nhy = q.fhy = mix(0.27, 0.84, k) * D.H; q.nhl *= 1.5; q.fhl *= 1.5; }
    set({ hsx: 1 - 0.05 * k, hsy: 1 + 0.06 * k, ear: 0.2 * k, ly: -0.5 * k }); a.nhy = w * D.H; a.fhy = -w * D.H; trunk(k > 0.4 ? 'up' : 'rest'); meta({ w: 26, z: 0.5, eyes: k > 0.4 ? 'wide' : 'open', mouth: k > 0.4 ? 'smallo' : 'grin', blink: false, free: k < 0.2 });
  },

  /* ---------------------------------------------------------------- acts */
  wave(t, T) {
    breathe(T); const w = S(t * 15), k = ease(t / 0.16); q.fw = 0; aim(0.62 * k, 1.04 * k + 0.27 * (1 - k), 0.35); if (D.wing) aim(0.80 * k, 0.86 * k, 0.35); a.fhf = w * D.W * 0.20 * S(PHI); a.fhl = w * D.W * 0.20 * K(PHI); a.fhy = -abs(w) * D.H * 0.04;
    head(0.05, 1.01, -0.06); q.hr = 0.10; chest(0.03, 0.32); pelvis(-0.03, 0.35); a.ha = w * 0.03; a.hy += abs(w) * D.H * 0.012; meta({ w: 26, z: 0.5, eyes: 'happy', mouth: 'grin', blink: false }); trunk('up'); q.ear = -0.1;
  },
  /* An arm out as long as it goes, and the eyes along it. `look` says which way; lookY how high. */
  point(t, T, f) {
    const d = f.look < -0.05 ? -1 : 1, k = ease((t - 0.10) / 0.12), b = 1 - ease(t / 0.12) , jab = max(0, S(t * 9)) ** 3 * (t > 0.4 ? 1 : 0), v = clamp(num(f.lookY), -1, 1); breathe(T, 0.6);
    aim(d * mix(0.15, 0.98 + 0.05 * jab, k), mix(0.36, 0.56 - 0.38 * v, k), d < 0 ? 0.30 + 0.55 * SIDE : 0.30); pelvis(-0.05 * SIDE, 0.33); chest(0.04 + 0.05 * k * SIDE, 0.31, 0.05 * k * d * (1 - SIDE)); head(0.10 + 0.05 * k * SIDE, 1, 0.05 * k * d); near(-0.02, 0.36, 0.46); nHead(0, 0, 0, 0); q.py -= b * D.H * 0.03; feet(-0.20, 0, 0.18, 0);
    set({ brow: 0.4, ear: 0.2 }); meta({ w: 32, z: 0.48, eyes: 'open', mouth: t < 0.5 ? 'o' : 'grin', free: false }); trunk('fwd');
  },
  /* Bent double, holding his belly, then thrown back, and round again. */
  laugh(t, T) {
    const j = abs(S(t * 13)), c = mod(t, 2.0), back = hump(c, 0.0, 0.18, 0.75, 1.0); pelvis(-0.05, 0.27, -0.1); chest(mix(0.12, -0.04, back), mix(0.20, 0.30, back)); head(mix(0.24, -0.10, back), mix(0.80, 0.98, back), mix(0.26, -0.32 * (0.35 + 0.65 * SIDE), back)); q.bow = mix(0.45, -0.2, back);
    near(0.30, 0.24, 0.20); farH(0.36, 0.22, 0.14); a.cy = -j * D.H * 0.035; a.hy = -j * D.H * 0.055; a.fat = j * 0.04; a.cheek = j * 0.08; a.ha = j * 0.05; if (back > 0.5) { farH(0.42, 0.10, 0.3); a.fhy = abs(S(t * 13 + 1)) * D.H * 0.14; } set({ ear: -0.3, red: 0.35 }); a.ear = j * 0.15;
    trunk(back > 0.5 ? 'up' : 'curl'); meta({ w: 26, z: 0.55, eyes: j > 0.85 && back < 0.5 ? 'squeeze' : 'happy', mouth: 'yell', blink: false });
  },
  /* Bawling: head back, mouth like a letterbox, fists at the eyes now and then. */
  cry(t, T) {
    const s = S(t * 15), c = mod(t, 2.4), wipe = hump(c, 1.2, 1.4, 2.1, 2.3); pelvis(0, 0.24, -0.1); chest(0.02, 0.22); head(mix(0.0, 0.10, wipe), mix(0.90, 0.84, wipe), mix(-0.20, 0.10, wipe), mix(-0.12, 0.12, wipe)); feet(-0.08, 0, 0.08, 0, 0.5); toes(-0.4, 0, -0.4, 0); hands(0.05, 0.10, 0.10, 0.10, 0.42);
    nHead(0.40, -0.02, 1.02, wipe); fHead(0.40, -0.02, 1.02, wipe); a.nX = S(t * 20) * 0.08 * wipe; a.fX = -a.nX; a.hy = -max(0, s) * D.H * 0.03; a.cy = -max(0, s) * D.H * 0.022; a.hsy = s * 0.02; a.nhy = s * D.H * 0.02; a.fhy = -a.nhy; set({ ear: -0.85, red: 0.25, brow: -0.8 }); trunk('droop');
    meta({ w: 18, z: 0.7, eyes: wipe > 0.5 ? 'squeeze' : 'sob', mouth: wipe > 0.5 ? 'wobble' : 'wail', blink: false });
  },
  gasp(t, T) {
    const k = Math.exp(-t * 9), j = S(T * 50) * 0.6; pelvis(-0.05, 0.40 - 0.2 * k, -0.05); chest(-0.05, 0.38 - 0.12 * k); head(-0.07, 1.05 - 0.12 * k, -0.12); feet(-0.06, 0, 0.06, 0, 0.42); toes(-0.1, 0.45, -0.1, 0.45); nHead(0.74, -0.42, 0.82); fHead(0.74, -0.42, 0.82); a.nfy = a.ffy = D.footL * D.m * 0.2;
    set({ hsy: 1.07, hsx: 0.96, ear: 0.15, brow: -1 }); a.hf = j * 0.4; a.nX = a.fX = j * 0.01; a.ear = j * 0.05; trunk('up'); meta({ w: 34, z: 0.42, eyes: t < 0.55 ? 'bulge' : 'wide', mouth: 'gape', blink: false });
  },
  cheer(t, T) {
    const w = 8.4, s = S(t * w), c = abs(s), l = 1 - ease(c * 2.2), h = c * (Math.sign(s) || 1); pelvis(0, 0.36); chest(0.02, 0.34); head(0.04, 1.03); feet(-0.05, 0, 0.05, 0, 0.80); toes(0.4, 0, 0.4, 0); hands(0.0, 1.03, 0.08, 1.03, 0.50); if (D.wing) hands(0, 0.86, 0.05, 0.86, 0.74);
    a.oy = c * D.H * 0.17; a.nfy = max(0, h) * D.H * 0.10; a.ffy = max(0, -h) * D.H * 0.10; a.nfp = max(0, h) * 0.7; a.ffp = max(0, -h) * 0.7; a.nff = -max(0, h) * D.W * 0.10; a.fff = -max(0, -h) * D.W * 0.10; a.py = -l * D.H * 0.055; a.cy = -l * D.H * 0.07; a.hy = -l * D.H * 0.09; a.hsx = l * 0.06; a.hsy = -l * 0.05; a.cheek = l * 0.12; a.fat = l * 0.03;
    a.hr = h * 0.16; a.ha = h * 0.10 * SIDE; a.hl = h * D.W * 0.05; a.nhy = h * D.H * 0.12; a.fhy = -h * D.H * 0.12; a.ear = h * 0.3; trunk('up'); meta({ eyes: 'happy', mouth: 'grin', w: 26, z: 0.5, blink: false });
  },
  wince(t, T) {
    if (t < 0.70) {      // cannot look
      const j = S(T * 44) * Math.exp(-t * 4); pelvis(-0.05, 0.28); chest(-0.05, 0.27); head(-0.09, 0.86, -0.18); feet(-0.08, 0, 0.14, 0.10); toes(0.2, 0, 0.1, -0.4); nHead(0.52, -0.40, 0.95); fHead(0.52, -0.40, 0.95);
      set({ hsx: 1.08, hsy: 0.92, ear: -0.7, red: 0.12, brow: 0.6 }); a.ha = j * 0.06; trunk('curl'); meta({ eyes: 'squeeze', mouth: 'grit', w: 30, z: 0.5, blink: false });
    } else { pelvis(0, 0.28); chest(0.03, 0.24); head(0.08, 0.88, 0.08); hands(0.05, 0.12, 0.12, 0.12, 0.36); set({ ear: -0.8, brow: -0.8 }); breathe(T, 1.4); trunk('droop'); meta({ eyes: 'wince', mouth: 'grit', w: 14, blink: false }); }
  },
  /* Shoulders to the ears, hands out: who knows. */
  shrug(t, T) {
    const k = hump(t, 0, 0.16, 0.85, 1.15), j = S(t * 9) * 0.02 * k; pelvis(0, 0.34 - 0.03 * k); chest(0.03, 0.30 + 0.07 * k); head(0.04, 1 - 0.06 * k, 0.12 * k); q.hr = 0.20 * k; hands(mix(0.05, 0.20, k), mix(0.27, 0.50, k), mix(0.16, 0.24, k), mix(0.27, 0.50, k), mix(0.44, 0.86, k)); if (D.wing) { q.nhy += D.H * 0.10 * k; q.fhy += D.H * 0.10 * k; }
    a.nhy = j * D.H; a.fhy = j * D.H; set({ ear: -0.4 * k, brow: -0.7 * k, lx: 0.2 }); trunk(k > 0.5 ? 'back' : 'rest'); meta({ w: 27, z: 0.5, eyes: k > 0.4 ? 'relief' : 'open', mouth: 'flat', blink: false });
  },
  nod(t, T) { breathe(T); const k = 1 - ease((t - 0.85) / 0.3), w = 0.5 - 0.5 * K(t * 15); a.hp = w * 0.50 * k; a.ha = w * 0.16 * SIDE * k; a.hy = -w * D.H * 0.055 * k; a.hf = w * D.W * 0.05 * k; a.cy += -w * D.H * 0.014 * k; a.ear += -w * 0.2 * k; meta({ eyes: 'happy', mouth: 'smile', own: true, blink: false }); },
  shake(t, T) { breathe(T); const k = 1 - ease((t - 1.0) / 0.3), w = S(t * 14); a.yh = w * 0.72 * k; a.hl = w * D.W * 0.03 * k; a.yb = -w * 0.12 * k; a.ear += -w * 0.25 * k; a.lx = w * 0.5; q.brow = 0.5; q.yh = 0; head(0.06, 0.98, 0.02, 0.06); meta({ eyes: 'relief', mouth: 'flat', blink: false }); },
  bow(t, T) {
    const k = hump(t, 0, 0.35, 1.0, 1.4); pelvis(mix(0, -0.16, k), 0.34, mix(-0.22, 0.35, k)); chest(mix(0.05, 0.22, k), mix(0.30, 0.26, k)); head(mix(0.09, 0.52, k), mix(1, 0.52, k), 0.62 * k, 0.35 * k); q.bow = 1.15 * k; near(mix(0.05, 0.26, k), mix(0.27, 0.22, k), mix(0.44, 0.02, k)); farH(mix(0.16, -0.46, k), mix(0.28, 0.62, k), mix(0.44, 0.40, k)); feet(-0.14, 0, 0.16, 0);
    set({ ear: 0.6 * k, tup: 0.6 * k }); trunk(k > 0.4 ? 'droop' : 'rest'); meta({ w: 20, z: 0.7, eyes: k > 0.4 ? 'relief' : 'happy', mouth: 'smug', blink: false, own: k > 0.5 });
  },
  /* A jump on the spot. poseT 0..1 (seconds do as well): a crouch, a stretch, knees up, and feet first. */
  jump(t, T) {
    t = clamp(t, 0, 1.4); const cr = 1 - ease((t - 0.10) / 0.10), up = hump(t, 0.12, 0.24, 0.36, 0.52), tuck = hump(t, 0.34, 0.5, 0.66, 0.84), ld = hump(t, 0.86, 0.90, 0.92, 1.12), u = clamp((t - 0.16) / 0.72, 0, 1), k = S(T * 26), d = max(cr * ease(t / 0.08), ld);
    pelvis(0, 0.36 - 0.26 * d, -0.1); chest(0.03, 0.34 - 0.22 * d); head(0.06, 1 - 0.30 * d + 0.05 * up, 0.04, -0.12 * up); feet(-0.06 - 0.06 * up, 0.18 * tuck, 0.06, 0.22 * tuck, 0.62 + 0.25 * tuck); toes(0.3, 0.9 * up, 0.3, 0.9 * up); const hh = mix(0.98, 0.14, d) * (1 - ease((t - 1) / 0.25)) + 0.27 * ease((t - 1) / 0.25); hands(-0.05, hh, 0.12, hh, 0.52); if (D.wing) { q.nhy = q.fhy = min(hh, 0.8) * D.H; q.nhl *= 1.4; q.fhl *= 1.4; }
    a.oy = 4 * u * (1 - u) * D.H * 0.55; a.nhy = k * D.H * 0.04 * tuck; a.fhy = -a.nhy; set({ hsx: 1 + 0.09 * d - 0.04 * up, hsy: 1 - 0.10 * d + 0.06 * up, fat: 1 + 0.06 * d, ear: 0.4 * up - 0.4 * tuck, cheek: 1 + 0.1 * d }); trunk(d > 0.5 ? 'droop' : 'up'); meta({ w: 38, z: 0.55, eyes: d > 0.5 ? 'squeeze' : 'happy', mouth: d > 0.5 ? 'smug' : 'yell', blink: false });
  },
  /* Wind up, twice round on one toe, and a stagger. */
  spin(t, T) {
    const wind = hump(t, 0, 0.12, 0.13, 0.24), g = clamp((t - 0.13) / 0.72, 0, 1), go = hump(t, 0.13, 0.25, 0.70, 0.90), st = ease((t - 0.85) / 0.1) * Math.exp(-max(0, t - 0.9) * 2.5); a.phi = -0.6 * wind + 4 * PI * (0.75 * ease(g) + 0.25 * g); pelvis(0, 0.36 - 0.12 * wind); chest(0.02, 0.34 - 0.08 * wind); head(0.03, 1.02 - 0.08 * wind);
    feet(0, 0, 0.0, 0.17 * go, mix(0.62, 0.12, go)); q.ffl = mix(0.62, 0.7, go) * D.rr; toes(0.3, 0.55 * go, 0.3, 0.8 * go); q.nfy = go * D.footL * D.m * 0.2; hands(0.0, mix(0.27, 0.56, go), 0.05, mix(0.27, 0.56, go), mix(0.44, 0.90, go)); a.hl = S(T * 9) * D.W * 0.08 * st; a.hr = S(T * 9) * 0.25 * st; a.pl = -S(T * 9) * D.W * 0.03 * st;
    set({ ear: 0.25 * go, fat: 1 - 0.03 * go }); trunk('fwd'); meta({ w: 30, eyes: st > 0.2 ? 'dizzy' : 'happy', mouth: st > 0.2 ? 'wobble' : 'o', blink: false, own: true });
  },
  tremble(t, T) {
    const s = S(T * 46), g = S(T * 2.2); pelvis(0, 0.25, -0.15); chest(0.01, 0.23); head(0.03, 0.90, 0.03 * g, 0.05); feet(-0.03, 0, 0.03, 0, 0.50); toes(-0.65, 0, -0.65, 0); nHead(0.22, -0.66, 1.04); fHead(0.22, -0.66, 1.04); set({ shake: 1.3, ear: -0.65, brow: -0.8, sweat: 0.6, hsy: 0.98 }); a.nY = s * 0.03; a.fY = -s * 0.03; a.hy = s * 0.7; a.nff = s * 0.7; a.fff = -s * 0.7; a.lx = 0.5 * Math.sign(S(T * 3.1));
    trunk('curl'); meta({ eyes: 'wide', mouth: 'wobble', w: 20, z: 0.6, blink: false });
  },
  /* The back of a hand to the brow, a sway, and over he goes like a plank. */
  faint(t, T) {
    const s = S(t * 7) * 0.05, over = clamp((t - 0.50) / 0.45, 0, 1), th = over * over * 1.5, b = t > 0.95 ? abs(S((t - 0.95) * 14)) * Math.exp(-(t - 0.95) * 8) : 0; pelvis(0, 0.36, -0.1); chest(-0.02, 0.34); head(-0.05 - s, 1.02, -0.14 - s); feet(-0.06, 0, 0.06, 0, 0.5); toes(0.3, 0, 0.3, 0); hands(0.0, 0.30, 0.1, 0.3, 0.44);
    fHead(0.20, 0.42, 1.0, 1 - ease((t - 0.55) / 0.2)); set({ ear: -0.4, brow: -0.8 }); trunk('droop');
    if (th > 0) { const lie = ease((t - 0.92) / 0.2); tip(th, -0.05); laid(lie); } a.oy = b * D.H * 0.10; meta({ w: t < 0.5 ? 18 : 40, z: 0.75, eyes: t < 0.25 ? 'wide' : t < 0.95 ? 'relief' : 'dizzy', mouth: t < 0.95 ? 'smallo' : 'tongue', blink: false, flat: true, own: true });
  },
  /* On his back, out cold: arms anywhere, toes up. */
  down(t, T) { meta({ w: 26, z: 0.8, eyes: 'dizzy', mouth: 'tongue', blink: false, flat: true, own: true }); pelvis(0, 0.36, -0.1); chest(-0.02, 0.34); head(-0.05, 1.02, -0.1); feet(0, 0, 0, 0, 0.62); hands(0, 0.3, 0.1, 0.3, 0.44); tip(1.5, -0.05); laid(1); breathe(T, 0); a.cy = S(T * 2.2) * 1.0; a.fat = S(T * 2.2) * 0.02; },
  /* Up again from wherever he was: onto his bum, hands down, and a heave. */
  getup(t, T) {
    if (t < 0.24) { pelvis(-0.08, 0, -0.5); q.py = D.rr * 0.9; chest(-0.02, 0.16); head(0.04, 0.66, 0.05); feet(0.26, 0, 0.34, 0.02, 0.7); toes(0.3, -0.5, 0.3, -0.5); hands(-0.20, 0, -0.10, 0, 0.5); meta({ eyes: 'squeeze', mouth: 'grit' }); }
    else if (t < 0.50) { pelvis(-0.08, 0.08, 0.05); chest(0.10, 0.14); head(0.22, 0.62, 0.2); q.bow = 0.6; feet(-0.02, 0, 0.12, 0, 0.75); hands(0.30, 0.02, 0.36, 0.02, 0.36); meta({ eyes: 'squeeze', mouth: 'puff' }); set({ red: 0.2 }); }
    else { breathe(T); const k = 1 - ease((t - 0.65) / 0.3); hands(-0.02, mix(0.27, 0.34, k), 0.10, mix(0.28, 0.34, k), 0.44); a.nhf = S(T * 24) * D.W * 0.08 * k; a.fhf = -a.nhf; head(0.08, 1, 0.02); meta({ eyes: 'open', mouth: 'flat', free: t > 0.8 }); }      // dusts himself off
    M.w = 24; M.z = 0.7; M.blink = false;
  },
  /* On the floor with his legs out. With `seat` (units above his y) on something: knees over the edge, feet swinging. */
  sit(t, T, f) {
    breathe(T); const sw = S(T * 3.1), up = num(f.seat) / D.u, [dc, dh] = risen(); M.free = true;
    if (up > 4) { const lg = D.legL * D.H * 0.95, fy = max(0, up - lg) / D.H; pelvis(0, 0, -0.35); q.py = up + D.rr * 0.62; q.pf = -D.rr * 0.1; q.cf = 0; q.cy = q.py + dc + D.rr * 0.12; q.hf = D.W * 0.05; q.hy = q.py + dh; feet(0, fy, 0, fy, 0.7); q.nff = q.fff = D.rr * 1.25; toes(0.25, 0, 0.25, 0); if (fy > 0.02) { a.nff = sw * D.W * 0.07; a.fff = -a.nff; a.nfp = -sw * 0.25; a.ffp = sw * 0.25; } hands(0, 0, 0, 0, 0.42); q.nhf = q.fhf = D.rr * 0.9; q.nhy = q.fhy = up + D.rr * 0.30; }
    else { pelvis(-0.10, 0, -0.45); q.py = D.rr * 0.92; q.cf = q.pf + D.W * 0.02; q.cy = q.py + dc + D.rr * 0.12; q.hf = q.pf + D.W * 0.09; q.hy = max(q.py + dh, D.hr * 1.2); feet(0, 0, 0, 0, 0.72 + 0.35 * (1 - SIDE)); q.nff = q.pf + D.rr * 1.95; q.fff = q.nff + D.W * 0.05; q.nfy = q.ffy = D.footL * D.m * 0.35; toes(0.35, -1.15, 0.35, -1.15); a.nfa = sw * 0.14; a.ffa = -sw * 0.14; hands(-0.16, 0, -0.06, 0, 0.46); if (D.wing) hands(-0.05, 0.05, 0, 0.05, 0.62); }
    trunk('rest'); a.hl = S(T * 1.5) * D.W * 0.015;
  },
  /* On his side with his cheek on his hands, the belly going up and down like bread. */
  sleep(t, T) {
    const b = S(T * 2.0), k = 0.5 + 0.5 * b; pelvis(-0.22, 0, -0.5); q.py = D.rr * 0.92; twist(-20, -18); q.cf = q.pf + D.rr * 0.75 + D.cr * 0.55 + D.longC; q.cy = D.cr * 1.02; q.hf = q.cf + D.cr * 0.5 + D.hr * 0.95 + D.longH - D.longC; q.hy = D.hr * 0.98; q.ha = 1.42; q.bow = 1.1; q.yh = 0.10;
    q.tilt = -0.1; feet(0, 0, 0, 0, 0.5); q.nff = q.pf + D.rr * 0.55; q.fff = q.pf + D.rr * 1.0; q.ffy = D.rr * 0.25; toes(0.2, 0.2, 0.2, 0.2); nHead(0.30, -0.86, 0.72); fHead(-0.02, -0.98, 0.60); a.fat = k * 0.09; a.cy = k * D.cr * 0.16; a.py = k * D.rr * 0.05; a.hsy = k * 0.015; a.cheek = k * 0.03;
    set({ ear: -0.5 }); trunk('curl'); meta({ w: 13, z: 0.8, eyes: 'asleep', mouth: k > 0.55 ? 'smallo' : 'flat', blink: false, flat: true, own: true });
  },
  /* Hand to chin, the other under the elbow. */
  ponder(t, T) { breathe(T); const p = max(0, S(t * 7)) ** 2; pelvis(-0.02, 0.33); chest(0.01, 0.29); head(0.03, 0.98, 0.05, -0.08); q.hr = -0.14; fHead(0.12, -0.80, 0.86); farH(0.2, 0.3, 0.2); near(0.24, 0.30, 0.02); a.fX = S(t * 5) * 0.05; a.ffp = -p * 0.45; a.ffy = 0; set({ brow: -0.5, lx: 0.5, ly: -0.8 }); trunk('curl'); meta({ eyes: 'open', mouth: 'smug', w: 18, own: true }); },
  /* Neck out, three quick ones, and what was that. */
  sniff(t, T) {
    const s = max(0, S(t * 19)) * (t % 1.5 < 1.0 ? 1 : 0), late = t % 1.5 > 1.05; pelvis(-0.12, 0.30, 0.25); chest(0.12, 0.28); head(0.38, late ? 0.86 : 0.78, late ? -0.05 : 0.14, late ? -0.1 : 0.05); q.bow = 0.55; near(-0.30, 0.30, 0.30); farH(-0.26, 0.32, 0.30); feet(-0.16, 0, 0.14, 0);
    a.hy = s * D.H * 0.030; a.hf = s * D.W * 0.05; a.ha = -s * 0.07; a.hsx = -s * 0.03; a.puff = s * 0.3; set({ ear: 0.1, tup: 0.6 }); a.ear = -s * 0.15; trunk('fwd'); a.t6 = s * 0.2; meta({ w: 24, eyes: late ? 'wince' : 'relief', mouth: late ? 'wobble' : 'smallo', blink: false });
  },
  /* Trying, and nothing comes. */
  strain(t, T, f) {
    const p = ease(t / 0.4), h = 0.5 - 0.5 * K(t * 10), w = S(T * 57), j = p * (0.4 + 0.6 * h);
    if (onSeat(f)) { POSE.sit(t, T, f); M.free = false; const e = p * (0.7 + 0.3 * h); q.cf += D.W * 0.10 * e; q.hf += D.W * 0.17 * e; q.hy -= D.H * 0.05 * e; q.ha = 0.16 * e; q.bow += 0.25 * e; a.nff = a.fff = a.nfp = a.ffp = 0; }      // on the toilet: bent over his knees, holding on
    else { haunches(0.45 * p + 0.3 * h * p); q.py += D.rr * 0.12; hands(0.18, 0.30, 0.24, 0.30, 0.30); if (D.wing) hands(0.1, 0.34, 0.14, 0.34, 0.6); }
    set({ red: 0.95 * p, puff: 0.5 * p + 0.5 * j, sweat: j, shake: 1.5 * j, cheek: 1 + 0.08 * h, brow: 0.6, ear: 0.7 * p, hsx: 1 + 0.07 * j, hsy: 1 - 0.05 * j }); a.hy = w * 0.9 * j; a.hf = S(T * 51) * 1.1 * j; a.ha = S(T * 43) * 0.035 * j; a.nhy = w * j; a.fhy = -w * j; trunk('curl');
    meta({ w: 26, z: 0.7, eyes: t < 0.25 ? 'angry' : t % 1.6 > 1.15 ? 'bulge' : 'squeeze', mouth: t % 1.3 > 0.85 ? 'grit' : 'puff', blink: false });
  },
  /* One leg up like a dog, the bum out, and an innocent face. The gas is out at MOMENTS.fart. */
  fart(t, T) {
    const k = hump(t, 0, 0.18, 0.62, 0.95), o = t > 0.20 ? Math.exp(-(t - 0.20) * 3.2) : 0, w = S(T * 70) * o, up = t > 1.0 && t < 1.7 ? 1 : 0; pelvis(-0.16 * k, 0.33 - 0.06 * k, 0.34 * k); chest(0.10 * k + 0.03, 0.29 - 0.03 * k); head(0.12 + 0.12 * k, 0.96, 0.12 * k); q.bow = 0.40 * k; twist(26 * SIDE * k, 0); feet(-0.12 - 0.34 * k, 0.17 * k, 0.10, 0, 0.62 + 0.35 * k); toes(0.35 + 0.2 * k, 0.9 * k, 0.3, 0); hands(0.16, 0.30, 0.30, 0.34, 0.36);
    a.cheek = w * 0.13 + o * 0.08 * (t > 0.2 ? 1 : 0); a.pf = o * D.W * 0.06 * (t > 0.2 ? 1 : 0); a.hy = w * 0.5; if (up) { a.nff = S(T * 30) * D.W * 0.12; a.fff = -a.nff; a.ffy = D.H * 0.06; } set({ tup: k, ear: 0.4 * k, red: 0.35 * k, lx: -0.4 }); trunk(k > 0.4 ? 'up' : 'rest'); M.peek = 1;
    meta({ w: 30, z: 0.5, eyes: t < 0.2 ? 'squeeze' : t < 0.75 ? 'relief' : 'smug', mouth: t < 0.2 ? 'puff' : t < 0.55 ? 'o' : 'grin', blink: false });
  },
  /* Hands together at the cheek, one foot up behind, swooning. */
  love(t, T) {
    const s = S(t * 4.2); pelvis(-0.02, 0.35); chest(0.03, 0.33); head(0.07, 1.0, 0.10); q.hr = 0.22; nHead(-0.62, -0.86, 0.74); fHead(0.84, -0.78, 0.66); feet(-0.24, 0.17, 0.08, 0, 0.45); toes(0.1, 1.1, 0.2, 0); a.hr = s * 0.10; a.hl = s * D.W * 0.05; a.pl = -s * D.W * 0.03; a.ha = s * 0.05 * SIDE; a.hf = s * D.W * 0.03 * SIDE; a.hy = abs(s) * D.H * 0.015; a.nff = S(t * 8) * D.W * 0.04;
    set({ ear: -0.25, red: 0.3 }); a.ear = s * 0.12; trunk('up'); meta({ w: 18, z: 0.6, eyes: 'happy', mouth: 'smile', blink: false });
  },
  /* Fists down, red, and a foot that stamps. */
  angry(t, T) {
    const c = mod(t, 0.42) / 0.42, up = c < 0.6 ? S(c / 0.6 * PI) : 0, hit = c > 0.6 ? Math.exp(-(c - 0.6) * 9) : 0, w = S(T * 60); pelvis(-0.02, 0.32); chest(0.06, 0.32); head(0.15, 0.94, 0.12, 0.10); q.bow = 0.15; feet(-0.14, 0, 0.16, 0, 0.75); toes(0.4, 0, 0.4, 0); hands(-0.04, 0.17, 0.06, 0.17, 0.62); if (D.wing) hands(-0.1, 0.24, 0, 0.24, 0.7);
    a.ffy = up * D.H * 0.13; a.ffp = up * 0.2; a.hy = -hit * D.H * 0.04; a.cy = -hit * D.H * 0.03; a.nhy = hit * D.H * -0.05 + w * 0.6; a.fhy = a.nhy; a.cheek = hit * 0.1; a.hf = w * 0.5; set({ red: 0.95, ear: 0.7, shake: 0.7, brow: 0.6 }); trunk('curl'); meta({ w: 28, z: 0.55, eyes: 'angry', mouth: 'grit', blink: false });
  },
  /* Hands over the eyes. Every few seconds one comes down a little. */
  hide(t, T) {
    const c = mod(t, 3.8), k = hump(c, 2.2, 2.35, 3.1, 3.25); pelvis(0, 0.24, -0.1); chest(0.03, 0.22); head(0.05, 0.86, 0.06, 0.08); feet(-0.03, 0, 0.05, 0, 0.45); toes(-0.4, 0, -0.4, 0); nHead(0.34, 0.0, 1.08); fHead(0.34, mix(0.0, -0.52, k), 1.08); set({ ear: -0.75, shake: 0.35 }); a.hy = S(T * 2.6) * 0.8; trunk('curl');
    meta({ w: 26, z: 0.6, eyes: k > 0.3 ? 'wide' : 'squeeze', mouth: 'wobble', blink: false });
  },
  /* This arm, and that arm, and both. */
  flex(t, T) {
    const n = Math.floor(t / 0.5) % 3, r = n === 0 || n === 2 ? 1 : 0, l = n === 1 || n === 2 ? 1 : 0, u = mod(t, 0.5), p = Math.exp(-u * 7) * S(u * 26), v = S(T * 44) * 0.5; pelvis(0, 0.30); chest(0.02, 0.35); head(0.04, 0.97, 0, -0.05); feet(-0.05, 0, 0.05, 0, 1.0); toes(0.5, 0, 0.5, 0); twist(0, -20 * SIDE);
    near(0.10, mix(0.24, 0.92, r), mix(0.50, 0.66, r)); farH(0.14, mix(0.24, 0.92, l), mix(0.50, 0.66, l)); q.hr = (l - r) * 0.14; q.lx = (l - r) * 0.8; a.nhy = a.fhy = p * D.H * 0.05 + v; a.cy = p * D.H * 0.02; set({ fat: 1.04, brow: 0.5, red: 0.15 }); trunk('up'); meta({ w: 34, z: 0.42, eyes: n === 2 ? 'manic' : 'smug', mouth: n === 2 ? 'grit' : 'smug', blink: false });
  },

  /* ---------------------------------------------------------------- dances. b: beats, two a second unless the caller counts them (`beat`) */
  /* The disco: a finger to the ceiling, a finger to the floor, the hip the other way; four on this side, four on that. */
  dance1(t, T, f) {
    const b = beats(t, f), d = 0.5 + 0.5 * K(2 * PI * b), u = snap(b, [1, 0], 0.42, 0.14), s = snap(b / 4, [1, -1], 0.12, 0), R = clamp((1 - s) / 2, 0, 1), L = 1 - R; if (M.turn === null) M.turn = f.turn < -0.5 ? null : max(0.75, num(f.turn));
    pelvis(0, 0.33 - 0.08 * d, -0.1, -s * mix(-0.12, 0.14, u)); chest(0.02, 0.31 - 0.05 * d, s * mix(-0.02, 0.05, u)); head(0.04, 1 - 0.05 * d, 0, mix(0.14, -0.20, u), s * mix(-0.04, 0.10, u)); q.hr = s * mix(-0.10, 0.20, u); q.yb = s * mix(-0.35, 0.15, u); q.yr = s * mix(0.2, -0.2, u);
    const hy = mix(0.10, 1.10, u), hl = mix(-0.34, 0.80, u), hf = mix(0.40, 0.12, u), hip = 0.33; farH(mix(0.02, hf, L), mix(hip, D.wing ? min(hy, 0.92) : hy, L), mix(0.50, hl, L)); near(mix(0.02, hf, R), mix(hip, D.wing ? min(hy, 0.92) : hy, R), mix(0.50, hl, R)); feet(0, 0, 0, 0, 1.05); toes(0.4 + 0.4 * R, 0, 0.4 + 0.4 * L, 0); a.nfp = -0.35 * R * u; a.ffp = -0.35 * L * u;
    a.cheek = d * 0.10; a.fat = d * 0.02; q.lx = s * (u - 0.4); q.ly = 0.6 - 1.4 * u; a.ear = (0.5 - d) * 0.3; trunk(u > 0.5 ? 'up' : 'fwd'); meta({ w: 40, z: 0.55, eyes: u > 0.6 ? 'happy' : 'smug', mouth: u > 0.6 ? 'grin' : 'smug', blink: false, own: true });
  },
  /* The one with the bum. */
  dance2(t, T, f) {
    const b = beats(t, f), w = b * 2, up = 0.5 - 0.5 * K(2 * PI * w), s = lean(b * 0.5 + 0.25, 1), big = mod(b, 8) > 6 ? 1.35 : 1; M.turn = -0.86; pelvis(-0.13, 0.20, 0, s * 0.10); chest(0.10, 0.27); head(0.16, 0.93); q.bow = 0.62; feet(0, 0, 0, 0, 1.25); toes(0.75, 0, 0.75, 0);
    hands(0.10, 0.27, 0.14, 0.27, 0.42); if (D.wing) hands(0, 0.36, 0, 0.36, 0.72); a.tilt = -0.25 + 0.75 * up * big; a.py = (up - 0.5) * D.H * 0.10 * big; a.pf = -up * D.W * 0.08; a.cheek = 0.10 + 0.16 * S(2 * PI * w - 1.2) * big; a.yr = s * 0.25; a.hy = -(up - 0.5) * D.H * 0.022; a.hr = S(PI * b) * 0.12; a.cy = -(up - 0.5) * D.H * 0.02; q.tup = 1; q.ear = 0.1; a.ear = (up - 0.5) * 0.3; if (SIDE < 0.6) q.hf *= 0.3;
    M.peek = 1; trunk('up'); meta({ w: 34, z: 0.55, eyes: mod(b, 4) < 2 ? 'smug' : 'happy', mouth: big > 1 ? 'tongue' : mod(b, 4) < 2 ? 'smug' : 'grin', blink: false, own: true });
  },
  /* The floss: both straight arms to one side and the hips to the other, one arm behind, then the other. */
  dance3(t, T, f) {
    const b = beats(t, f), s = snap(b * 2, [1, -1], 0.62, 0.05), back = snap(b, [1, -1], 0.5, 0), d = abs(s); if (M.turn === null) M.turn = f.turn < -0.5 ? null : 1; pelvis(0, 0.31, -0.1, -s * 0.19); chest(0.02, 0.31, s * 0.02); head(0.03, 0.99, 0, 0, s * 0.03); q.hr = -s * 0.05; feet(0, 0, 0, 0, 1.0); toes(0.35, 0, 0.35, 0);
    const y = 0.30 - 0.05 * (1 - d); q.nhl = (s * 0.78 - 0.04) * D.W; q.fhl = (s * 0.78 + 0.04) * D.W; q.nhy = q.fhy = y * D.H; if (D.wing) q.nhy = q.fhy = 0.42 * D.H; q.nhf = D.W * (back > 0 ? 0.44 : -0.40); q.fhf = D.W * (back > 0 ? -0.40 : 0.44); q.yr = s * 0.3; q.yb = -s * 0.18; a.cheek = d * 0.08; a.py = (d - 0.5) * D.H * 0.02; a.ear = -s * 0.2;
    trunk('fwd'); meta({ w: 60, z: 0.75, eyes: mod(b, 8) < 5 ? 'open' : 'happy', mouth: mod(b, 8) < 5 ? 'smug' : 'grin', blink: true });
  },
  /* One foot flat and sliding back, the other up on its toe, and they change over. He goes backward for four beats, turns on his heel and does it again. */
  dance4(t, T, f) {
    const b = beats(t, f), leg = mod(b, 8), d = leg < 4 ? 1 : -1, go = mod(b, 4) / 4, w = mod(b, 2), A = D.W * 0.36, foot = (o) => { const p = mod(w + o, 2); return p < 1 ? [mix(A, -A, p), 0, 0] : [mix(-A, A, ease(p - 1)), D.footL * D.m * 0.45, 0.95 * S((p - 1) * PI) ** 0.5]; }, n = foot(0), g = foot(1); M.turn = 0;
    a.phi = -152 * RAD * snap(b / 4, [0, 1], 0.12, 0.03); a.of = (0.5 - go) * d * D.W * 1.1; const tip2 = max(0, K(2 * PI * b)) ** 2; pelvis(-0.04, 0.33, 0.05); chest(0.10, 0.30); head(0.16, 0.95, 0.10, 0.04); q.bow = 0.22; feet(0, 0, 0, 0, 0.42); toes(0.05, 0, 0.05, 0); a.nff = n[0]; a.nfy = n[1] * n[2]; a.nfp = n[2]; a.fff = g[0]; a.ffy = g[1] * g[2]; a.ffp = g[2];
    a.hf = K(2 * PI * b) * D.W * 0.045; a.hy = -tip2 * D.H * 0.02; a.py = -tip2 * D.H * 0.012; hands(0, 0.20, 0.1, 0.2, 0.42); a.nhf = S(PI * b) * D.W * 0.24; fHead(0.45, 0.62, 0.72, 1); if (d < 0) { fHead(0.45, 0.62, 0.72, 0); nHead(0.45, 0.62, 0.72, 1); a.fhf = S(PI * b) * D.W * 0.24; a.nhf = 0; } set({ ear: 0.15 }); trunk('curl');      // the hand at the brim of a hat he does not have
    meta({ w: 34, z: 0.7, eyes: 'smug', mouth: 'smug', blink: false });
  },
  /* On his belly, a wave from the chin to the toes. */
  dance5(t, T, f) {
    const b = beats(t, f), w = PI * b, W = (o) => 0.5 + 0.5 * S(w - o), rr = D.rr, L = rr * 0.7 + D.cr * 0.9, long = D.longH - D.longC; M.turn = 0; meta({ flat: true, own: true }); twist(10, 0); q.yh = 0.45;
    q.pf = -D.W * 0.10; q.py = rr * 0.95; q.cf = q.pf + L * 1.15 + D.longC; q.cy = D.cr * 1.05; q.hf = q.cf + D.cr * 0.6 + D.hr * 0.9 + long; q.hy = D.hr * 1.02; q.bow = 1.45; q.tilt = 1.2; feet(0, 0, 0, 0, 0.55); q.nff = q.fff = q.pf - rr * 1.55 - D.H * 0.10; q.nfp = q.ffp = 1.35; q.nfy = q.ffy = 2; hands(0, 0.02, 0, 0.02, 0.40); q.nhf = q.fhf = q.cf + D.cr * 0.9;
    a.hy = D.H * 0.30 * W(0); a.cy = D.H * 0.20 * W(0.7); a.py = D.H * 0.24 * W(2.1); a.nfy = a.ffy = D.H * 0.26 * W(3.4); a.ha = -0.55 * S(w + 0.4); a.bow = -0.65 * S(w - 0.4); a.tilt = 0.45 * S(w - 2.1); a.hf = -D.W * 0.05 * W(0); a.of = S(w * 0.5) * D.W * 0.16; a.cheek = W(2.4) * 0.12; q.tup = 0.7; q.ear = 0.3; a.ear = S(w - 1) * 0.35;
    trunk('fwd'); meta({ w: 30, z: 0.7, eyes: W(0) > 0.55 ? 'happy' : 'squeeze', mouth: W(0) > 0.5 ? 'grin' : 'o', blink: false });
  },

  /* ---------------------------------------------------------------- the karaoke's dances. Beats 1 and 3 of a round are what a drummer calls 2 and 4 */
  /* Weight from foot to foot, two beats on each: a pendulum with loose arms, and the head goes with it. Follows `turn` and `look`. */
  sway(t, T, f) {
    const b = beats(t, f), s = lean(b / 2, 0.8), d = down(b), far = lean(b / 2 - 0.22, 0.9); meta({ w: 24, z: 0.6, free: true, eyes: 'happy', mouth: 'smile', blink: false }); front(f, 0.3);
    pelvis(0, 0.33, -0.12, s * 0.17); chest(0.04, 0.30, s * 0.21); head(0.07, 0.985, 0, 0, s * 0.30); q.hr = s * 0.24; q.yr = s * 0.14; q.yb = -s * 0.16; feet(0, 0, 0, 0, 1.0); toes(0.45, 0, 0.45, 0);
    q.ffp = max(0, -s) * 0.6; q.nfp = max(0, s) * 0.6; q.ffy = max(0, -s) * D.footL * D.m * 0.25; q.nfy = max(0, s) * D.footL * D.m * 0.25; a.py = -d * D.H * 0.018; a.cy = -d * D.H * 0.022; a.hy = -d * D.H * 0.028;
    hands(0.12, 0.27 + 0.10 * max(0, far), 0.12, 0.27 + 0.10 * max(0, -far), 0.52); q.nhl += far * 0.20 * D.W; q.fhl += far * 0.20 * D.W; if (D.wing) { q.nhy += D.H * 0.06; q.fhy += D.H * 0.06; } a.ear = -s * 0.22; trunk('rest'); q.t3 = q.t6 = q.t9 = -s * 0.25;
  },
  /* The knees give on every beat, the head nods, the forearms go like a train's rods. What a dancer does while he watches somebody else: follows `turn` and `look`. */
  bop(t, T, f) {
    const b = beats(t, f), d = down(b) ** 1.3, s = lean(b, 0.8), p = S(PI * b) ; meta({ w: 30, z: 0.6, free: true, mouth: 'grin' }); front(f, 0.2);
    pelvis(-0.04, 0.36, -0.05, s * 0.05); chest(0.06, 0.33, s * 0.05); head(0.12, 1.0, 0, 0, s * 0.03); feet(0, 0, 0, 0, 0.95); toes(0.45, 0, 0.45, 0); near(0.40, 0.42, 0.40); farH(0.40, 0.42, 0.40); if (D.wing) { near(0.18, 0.44, 0.66); farH(0.18, 0.44, 0.66); }
    a.py = -d * D.H * 0.095; a.cy = -d * D.H * 0.115; a.hy = -d * D.H * 0.150; a.hp = 0.34 * d; a.ha = 0.22 * d * SIDE; a.hf = d * D.W * 0.06; a.hsx = d * 0.04; a.hsy = -d * 0.04; a.fat = d * 0.03; a.cheek = d * 0.10; a.nhy = (s * 0.10 - 0.04 * d) * D.H; a.fhy = (-s * 0.10 - 0.04 * d) * D.H; a.nhf = p * 0.05 * D.W; a.fhf = -a.nhf; a.ear = (0.4 - d) * 0.35; trunk('fwd');
  },
  /* A step to his left and the other foot closes, a step to his right and close; a clap in front of him on every close. */
  steptouch(t, T, f) {
    const b = beats(t, f), h = 0.60 * D.rr * D.stand, A = D.H * 0.13, x = snap(b, [0.55, 1, -0.55, -1], 0.62, 0.05) * A, [l, ly] = walk(b, [A + h, A + h, A + h, h - A], 0.52, 0.10), [r, ry] = walk(b, [-A - h, A - h, -A - h, -A - h], 0.52, 0.10), d = down(b), c = max(0, K(PI * (b - 1))) ** 2.2, o = 1 - c, v = x / A; meta({ w: 34, z: 0.62, eyes: c > 0.4 ? 'happy' : 'open', mouth: c > 0.25 ? 'grin' : 'smile', blink: false }); front(f, 0.75);
    pelvis(0, 0.34, -0.1); chest(0.04, 0.31); head(0.07, 1.0); feet(0, 0, 0, 0); toes(0.35, 0, 0.35, 0); q.pl = x; q.cl = x * 1.04; q.hl = x * 1.08; q.hr = v * 0.15 - S(PI * b / 2) * 0.04; q.ffl = l; q.nfl = r; q.ffy = ly * D.H; q.nfy = ry * D.H; q.ffp = ly * 5; q.nfp = ry * 5;
    a.py = -d * D.H * 0.035; a.cy = -d * D.H * 0.045; a.hy = -d * D.H * 0.055; a.cheek = d * 0.08; const w = D.wing ? 0.86 : 0.66; near(mix(0.24, 0.60, c), mix(0.42, 0.41, c), mix(w, D.wing ? 0.16 : 0.10, c)); farH(mix(0.24, 0.60, c), mix(0.42, 0.41, c), mix(w, D.wing ? 0.16 : 0.10, c)); q.nhl += x * 1.04; q.fhl += x * 1.04; q.nhy += o * 0.02 * D.H; a.ear = -v * 0.2 * o; q.lx = v * 0.4; trunk('fwd');
  },
  /* Hands on his hips, and the hips go round: once in two beats, two rounds one way and two the other. The head stays where it is. */
  hips(t, T, f) {
    const b = beats(t, f), way = snap(b / 4, [1, -1], 0.10, 0), w = PI * b, c = K(w), s = S(w) * way, d = 0.5 + 0.5 * K(2 * w); meta({ w: 30, z: 0.7, eyes: 'smug', mouth: 'smug', own: true, blink: false }); front(f, 0.75, 0.85);
    pelvis(-0.02, 0.28, -0.05); chest(0.03, 0.315); head(0.06, 0.985); feet(0, 0, 0, 0, 1.22); toes(0.6, 0, 0.6, 0); a.pl = c * D.W * 0.23; a.pf = s * D.W * 0.17; a.py = -d * D.H * 0.022; a.tilt = -s * 0.34; a.yr = -c * 0.22; a.cl = -c * D.W * 0.055; a.cf = -s * D.W * 0.03; a.hl = -c * D.W * 0.05; a.hr = c * 0.13; a.fat = 0.02 * s; a.cheek = 0.06 * d;
    onHips(); a.nhl = a.fhl = a.pl; a.nhf = a.fhf = a.pf; q.nel = q.fel = 0.75; a.lx = -c * 0.5; a.ear = c * 0.2; trunk('curl');
  },
  /* Hands together over the head on 1 and 3, wide open and a bounce in between. */
  clap(t, T, f) {
    const b = beats(t, f), c = clamp(snap(b, [0, 1], 0.44, 0.10), -0.1, 1.05), d = down(b), hop = S(PI * mod(b, 1)); meta({ w: 40, z: 0.6, eyes: 'happy', mouth: c > 0.5 ? 'grin' : 'yell', blink: false }); front(f, 0.8);
    pelvis(0, 0.36, -0.12); chest(0.02, 0.34); head(0.05, 1.0, 0, -0.05); feet(0, 0, 0, 0, 1.0); toes(0.4, 0, 0.4, 0); overhead(c, 0.80, 0.80); q.nel = q.fel = -0.7 * clamp(c, 0, 1); q.hy += D.H * 0.02 * clamp(c, 0, 1); a.py = -d * D.H * 0.065; a.cy = -d * D.H * 0.075; a.hy = -d * D.H * 0.085; a.hsx = d * 0.04; a.hsy = -d * 0.04; a.nfp = a.ffp = hop * 0.45; a.nfy = a.ffy = hop * D.footL * D.m * 0.2; a.hr = lean(b / 2 + 0.5, 0.8) * 0.12; a.cheek = d * 0.12; a.fat = d * 0.02; a.ear = (0.5 - d) * 0.4; trunk('up');
  },
  /* The shoulders shake as fast as they go, over toward us on one beat and back on the next. */
  shimmy(t, T, f) {
    const b = beats(t, f), w = S(2 * PI * b * 3), s = lean(b, 0.7), fw = (s + 1) / 2; meta({ w: 28, z: 0.6, eyes: 'happy', mouth: fw > 0.5 ? 'grin' : 'o', own: true, blink: false }); front(f, 0.42, 0.55);
    pelvis(mix(0.10, -0.16, fw), 0.27, mix(-0.3, 0.2, fw)); chest(mix(-0.10, 0.20, fw), mix(0.34, 0.27, fw)); head(mix(-0.16, 0.36, fw), mix(1.0, 0.90, fw), mix(-0.20, 0.14, fw)); q.bow = mix(-0.25, 0.42, fw); feet(-0.12, 0, 0.14, 0, 1.05); toes(0.5, 0, 0.5, 0);
    near(mix(0.02, 0.34, fw), 0.50, 0.74); farH(mix(0.02, 0.34, fw), 0.50, 0.74); if (D.wing) { q.nhl *= 1.12; q.fhl *= 1.12; } a.yb = w * 0.46; a.cl = w * D.W * 0.045; a.nhy = w * D.H * 0.075; a.fhy = -w * D.H * 0.075; a.nhf = -w * D.W * 0.12; a.fhf = w * D.W * 0.12; a.pl = -w * D.W * 0.03; a.cheek = -w * 0.06; a.hr = S(PI * b / 2) * 0.10; a.ear = w * 0.08; q.nel = q.fel = 0.3; trunk(fw > 0.5 ? 'fwd' : 'up');
  },
  /* Little wings, flapped twice a beat; the knees knock, the head pecks and looks the other way every two beats. */
  chicken(t, T, f) {
    const b = beats(t, f), w = 0.5 + 0.5 * K(2 * PI * b * 2), s = lean(b, 0.8), pk = down(b) ** 2, see = snap(b / 2, [1, -1], 0.16, 0); meta({ w: 34, z: 0.6, eyes: 'wide', mouth: pk > 0.5 ? 'smallo' : 'o', own: true, blink: false }); front(f, 0.4, 0.62);
    pelvis(-0.10, 0.22, 0.30, s * 0.10); chest(0.06, 0.28); head(0.10, 0.99); q.bow = 0.28; feet(0, 0, 0, 0, 1.10); toes(-0.55, 0, -0.55, 0); q.knk = 1; q.tup = 1; a.py = -w * D.H * 0.025; a.cy = w * D.H * 0.012; a.pl = s * D.W * 0.03; a.hf = pk * D.W * 0.26; a.hy = -pk * D.H * 0.045; a.ha = pk * 0.16; q.yh = see * 0.55; q.lx = see * 0.5; a.yr = s * 0.22; a.cheek = w * 0.08; a.ear = (w - 0.5) * 0.35;
    a.nfy = max(0, s) * D.H * 0.055; a.ffy = max(0, -s) * D.H * 0.055; a.nfp = max(0, s) * 0.5; a.ffp = max(0, -s) * 0.5;
    if (D.wing) { hands(0.0, 0.50, 0.0, 0.50, 0.80); a.nhy = a.fhy = (w - 0.45) * D.H * 0.44; a.nhl = -(0.5 - abs(w - 0.5)) * D.W * 0.12; a.fhl = -a.nhl; } else { const o = max(D.L.wide * D.hr * 0.98, D.rr * D.L.rx + 0.10 * D.H); q.nhf = q.fhf = q.cf; q.nhy = q.fhy = q.cy - D.H * 0.05 - (D.L.hang - 0.27) * D.H; q.nhl = -o; q.fhl = o; q.nel = q.fel = 1.1; a.nhy = a.fhy = (w - 0.42) * D.H * 0.30; a.nhl = (1 - w) * D.W * 0.08; a.fhl = -a.nhl; } trunk('fwd');
  },
  /* One joint at a time, and dead still in between. */
  robot(t, T, f) {
    const b = beats(t, f), n = (l, lead = 0.17) => snap(b, l, lead, 0.07), wy = D.wing ? 0.80 : 0.92, U = [0.12, wy, 0.80], O = [0.14, 0.56, 0.92], W = [0.12, 0.24, 0.80], G = [0.74, 0.42, 0.36], R = [0.05, 0.27, 0.50]; meta({ w: 60, z: 0.75, eyes: mod(b, 4) < 3 ? 'wide' : 'open', mouth: mod(b, 2) < 1 ? 'flat' : 'smallo', own: true, blink: false }); front(f, 0.8);
    const F8 = [O, U, U, U, W, W, W, G], N8 = [G, G, G, O, O, U, U, U]; farH(...[0, 1, 2].map((i) => n(F8.map((p) => p[i])))); near(...[0, 1, 2].map((i) => n(N8.map((p) => p[i])))); void R;
    q.yh = n([0, 0, 0.75, 0.75, 0, 0, -0.75, 0]); q.lx = q.yh * 0.6; q.yb = n([0, 0, 0, -0.3, -0.3, -0.3, 0.3, 0.3]) * 0.9; const bend = n([0, 0, 0, 0, 0, 1, 0, 0]); q.hr = n([0.16, 0, 0, 0, -0.16, 0, 0, 0.16]) + bend * 0.1;
    pelvis(-0.02 - 0.08 * bend, 0.33); q.py += D.H * n([0, -0.05, 0, 0, -0.05, 0, 0, -0.05]); chest(0.04 + 0.08 * bend, 0.31 - 0.05 * bend, bend * -0.10); head(0.06 + 0.12 * bend, 1.0 - 0.09 * bend, 0.1 * bend, 0.12 * bend, bend * -0.18); feet(0, 0, 0, 0, 0.92); toes(0.1, 0, 0.1, 0); q.nel = 0.55; q.fel = 0.55; q.pl = n([0.07, 0.07, 0, 0, -0.07, -0.07, 0, 0]) * D.W; a.ear = 0; trunk('fwd');
  },
  /* A fist to the sky ON the beat, and off the floor with it; down and coiled in between. The other fist stays at the hip; they change over every four beats. */
  pump(t, T, f) {
    const b = beats(t, f), u = 0.5 + 0.5 * K(2 * PI * b), e = u ** 0.8, lo = (1 - u) ** 2, L = clamp(0.5 + 0.5 * snap(b / 4, [1, -1], 0.10, 0), 0, 1), R = 1 - L, top = D.wing ? 0.95 : 1.14; meta({ w: 46, z: 0.6, eyes: e > 0.5 ? 'happy' : 'angry', mouth: e > 0.45 ? 'yell' : 'grit', own: true, blink: false }); front(f, 0.62, 0.9);
    const y = mix(0.42, top, e), l = mix(0.56, lofty(), e), ff = mix(0.36, 0.10, e), hy = 0.36, hl = 0.52; farH(mix(0.10, ff, L), mix(hy, y, L), mix(hl, l, L)); near(mix(0.10, ff, R), mix(hy, y, R), mix(hl, l, R));
    pelvis(0, 0.35, -0.1); chest(0.03, 0.33); head(0.05, 1.0, 0, -0.16 * e + 0.12 * lo); q.nel = 0.5 * L; q.fel = 0.5 * R; q.hr = (R - L) * 0.10 * e; q.lx = (L - R) * 0.5 * e; q.ly = 0.3 - 1.1 * e; q.yb = (R - L) * 0.30 * (e - 0.4); feet(0, 0, 0, 0, 0.95); toes(0.4, 0, 0.4, 0);
    const air = max(0, u - 0.42) / 0.58; a.oy = air * D.H * 0.105; a.nfp = a.ffp = air * 0.85; a.py = -lo * D.H * 0.10; a.cy = -lo * D.H * 0.12; a.hy = -lo * D.H * 0.15; a.hsx = lo * 0.06 - air * 0.03; a.hsy = -lo * 0.06 + air * 0.04; a.fat = lo * 0.03; a.cheek = lo * 0.12; a.ear = -air * 0.4 + lo * 0.2; trunk(e > 0.5 ? 'up' : 'curl');
  },
  /* Both arms up and over to one side for two beats, then the other, like weed in a stream. */
  skyarms(t, T, f) {
    const b = beats(t, f), s = lean(b / 2, 0.9), late = lean(b / 2 - 0.12, 0.95), d = down(b), y = D.wing ? 0.94 : 1.12, o = lofty() - 0.02; meta({ w: 24, z: 0.62, eyes: 'happy', mouth: 'grin', blink: false }); front(f, 0.85);
    pelvis(0, 0.34, -0.1, -s * 0.14); chest(0.02, 0.33, -s * 0.02); head(0.05, 1.0, 0, -0.10, s * 0.09); q.hr = s * 0.20; feet(0, 0, 0, 0, 1.12); toes(0.45, 0, 0.45, 0); q.nfp = max(0, -s) * 0.0 + max(0, s) * 0.0; q.ffp = max(0, s) * 0.5; q.nfp = max(0, -s) * 0.5;
    near(0.08, y - 0.16 * max(0, -late), o); farH(0.08, y - 0.16 * max(0, late), o); q.nhl += late * D.W * 0.30; q.fhl += late * D.W * 0.30; q.nel = -0.5 * max(0, late); q.fel = -0.5 * max(0, -late); q.yb = -s * 0.16; a.py = -d * D.H * 0.03; a.cy = -d * D.H * 0.035; a.hy = -d * D.H * 0.04; a.ear = -s * 0.3; a.cheek = d * 0.06; trunk('up'); q.t9 = late * 0.5; q.t6 = late * 0.3;
  },
  /* The running man: a knee comes up as the other foot slides back under him, and he gets nowhere. */
  runman(t, T, f) {
    const b = beats(t, f), h = mod(b, 2), A = D.W * 0.40, leg = (o) => { const u = mod(h + o, 2); if (u < 0.42) { const k = ease(u / 0.42); return [mix(0.62, 0.95, k) * A, (1 - k) * 0.30, mix(0.30, -0.1, k)]; } if (u < 1.42) return [mix(0.95, -1.15, u - 0.42) * A, 0, max(0, u - 1.1) * 1.6]; const k = ease((u - 1.42) / 0.58); return [mix(-1.15, 0.62, k) * A, k * 0.30, mix(0.5, 0.30, k) + S(PI * k) * 0.5]; }, l = leg(0), r = leg(1), sw = K(PI * b), d = down(b + 0.42); meta({ w: 38, z: 0.65, eyes: 'open', mouth: 'grin', blink: false }); M.turn = 0.12;
    pelvis(-0.04, 0.36, -0.05); chest(0.10, 0.335); head(0.18, 0.99, 0.06); q.bow = 0.24; feet(0, 0, 0, 0, 0.55); toes(0.1, 0, 0.1, 0); a.fff = l[0]; a.ffy = l[1] * D.H; a.ffp = l[2]; a.nff = r[0]; a.nfy = r[1] * D.H; a.nfp = r[2]; a.py = -d * D.H * 0.055; a.cy = -d * D.H * 0.06; a.hy = -d * D.H * 0.075; a.hf = d * D.W * 0.05; a.ha = d * 0.07; a.yr = sw * 0.22; a.yb = -sw * 0.34;
    near(0.16, 0.38, 0.52); farH(0.20, 0.40, 0.52); if (D.wing) { near(0.08, 0.48, 0.70); farH(0.08, 0.48, 0.66); } a.nhf = sw * D.W * 0.38; a.fhf = -sw * D.W * 0.38; a.nhy = sw * D.H * 0.07; a.fhy = -sw * D.H * 0.09; a.cheek = d * 0.10; a.ear = (d - 0.5) * 0.35; q.ear = 0.2; trunk('fwd');
  },
  /* The chorus line: a knee, a high kick, the other knee, the other kick; arms out along the neighbours' shoulders. */
  kicks(t, T, f) {
    const b = beats(t, f), h = mod(b, 4), left = h > 3.5 || h < 1.5, u = mod(h + 0.5, 2), kn = hump(u, 0.08, 0.5, 0.62, 0.95), kk = hump(u, 1.02, 1.5, 1.64, 1.98), g = left ? 'f' : 'n', s = left ? 1 : -1, d = down(b), m = max(kn, kk), hop = S(PI * mod(b + 0.5, 1)); meta({ w: 44, z: 0.65, eyes: 'happy', mouth: kk > 0.4 ? 'yell' : 'grin', blink: false }); front(f, 0.82);
    pelvis(0, 0.36, -0.12 - 0.2 * kk, -s * 0.10 * m); chest(0.0 - 0.05 * kk, 0.34, -s * 0.07 * kk); head(0.02 - 0.04 * kk, 1.0, 0, 0, -s * 0.05 * kk); q.hr = -s * 0.10 * kk + s * 0.05 * kn; feet(0, 0, 0, 0, 0.62); toes(0.4, 0, 0.4, 0); near(0.02, 0.60, 0.98); farH(0.02, 0.60, 0.98); q.nel = q.fel = 0.5; if (D.wing) { q.nhl *= 1.02; q.fhl *= 1.02; }
    a[g + 'fl'] = s * (kn * 0.02 * D.W + kk * D.H * 0.27); a[g + 'ff'] = (kn * 0.34 + kk * 0.42) * D.W; a[g + 'fy'] = (kn * 0.27 + kk * 0.62) * D.H; a[g + 'fp'] = kn * 0.7 - kk * 1.15; a[g + 'fa'] = s * kk * 0.5; a.oy = hop * hop * D.H * 0.035; a.py = -(1 - hop) * D.H * 0.025; a.cy = -(1 - hop) * D.H * 0.03; a.hy = -(1 - hop) * D.H * 0.04; a[(left ? 'n' : 'f') + 'fp'] = hop * 0.35; void d; a.cheek = (1 - hop) * 0.1; a.ear = s * 0.25 * kk; a.nhy = s * 0.05 * kk * D.H; a.fhy = -a.nhy; trunk('up');
  },
  /* Bent right over with his hands on his knees and the bum up high: from side to side twice a beat for three beats, and on beat 3 it goes up and stays there. That is when something comes out. */
  bumshake(t, T, f) {
    const b = beats(t, f), h = mod(b, 4), out = hump(h, 2.72, 3.0, 3.55, 3.95), w = S(2 * PI * b * 2 + 0.5 * PI) * (1 - out), j = S(T * 60) * out, [dc] = risen(); M.turn = -0.70; void dc;
    pelvis(-0.20, 0.46, 0.42 + 0.22 * out); q.py = max(q.py, D.rr * 1.15, D.H * 0.41) + D.H * (0.015 + 0.05 * out); q.cf = q.pf + D.rr * 0.70 + D.cr * 0.55; q.cy = q.py - D.H * 0.01; q.hf = q.cf + D.cr * 0.55 + D.hr * 0.70; q.hy = max(D.hr * 1.3, q.cy + D.hr * 0.55); if (D.id === 'goose') q.hf += D.W * 0.12; q.bow = 1.12; q.ha = 0.18; twist(0, 0); feet(-0.06, 0, -0.02, 0, 1.30); toes(0.6, 0, 0.6, 0); const kn = 0.23 - (D.L.hang - 0.27); hands(0.10, kn, 0.12, kn, 0); q.nhl = q.nfl * 1.05; q.fhl = q.ffl * 1.05; if (D.wing) hands(0.12, kn + 0.05, 0.14, kn + 0.05, 0.62);
    a.pl = w * D.W * 0.13; a.yr = w * 0.46; a.cheek = 0.12 + 0.10 * abs(w) + 0.16 * out + j * 0.05; a.py = -abs(w) * D.H * 0.018; a.cl = -w * D.W * 0.025; a.hl = -w * D.W * 0.02; a.hr = w * 0.06; a.hy = j * 0.4; a.nff = a.fff = 0; a.ear = -w * 0.2; set({ tup: 1, ear: 0.15, red: 0.7 * out, puff: 0.6 * out }); M.peek = 1; trunk('up');
    meta({ w: 34, z: 0.55, eyes: out > 0.4 ? 'squeeze' : h < 2 ? 'smug' : 'happy', mouth: out > 0.4 ? 'grit' : h < 2 ? 'grin' : 'tongue', blink: false });
  },

  /* ---------------------------------------------------------------- accents: once. `poseT` in seconds */
  /* Struck and held: an arm thrown up, the other out, a hip out, a knee in. There at MOMENTS.hit8; it can be held as long as anybody likes. */
  hit8(t, T, f) {
    const k = ease(t / 0.10), e = Math.exp(-max(0, t - 0.10) * 7) * S(max(0, t - 0.10) * 32) * (t > 0.1 ? 1 : 0), top = D.wing ? 0.94 : 1.13; meta({ w: 58, z: 0.5, eyes: t > 0.55 ? 'smug' : 'happy', mouth: t > 0.55 ? 'grin' : 'yell', own: true, blink: false }); front(f, 0.8);
    pelvis(0, 0.36 - 0.07 * k, -0.1, -0.24 * min(1, 62 / D.W) * k); chest(0.03, 0.335, 0.02 * k); head(0.04, 1.0, 0, -0.14 * k, 0.05 * k); q.hr = 0.24 * k; q.yr = -0.3 * k; q.yb = 0.18 * k; farH(mix(0.16, 0.10, k), mix(0.3, top, k), mix(0.5, lofty(), k)); near(mix(0.16, 0.10, k), mix(0.3, 0.60, k), mix(0.5, 1.02, k)); q.nel = 0.7; feet(0, 0, 0.10, 0, 1.0); q.ffl *= 1 + 0.55 * k; toes(0.4, 0, 0.9, -0.42 * k); q.ffy = D.footL * D.m * 0.08 * k;
    a.fhy = e * D.H * 0.07; a.nhy = -e * D.H * 0.05; a.hr = e * 0.10; a.py = e * D.H * 0.02; a.hsy = -e * 0.03; q.lx = 0.6 * k; q.ly = -0.5 * k; a.ear = e * 0.4; q.ear = -0.15 * k; a.cy = S(T * 3.2) * 0.8; trunk('up');
  },
  /* All the way down on the beat (MOMENTS.drop), a hand to the floor, and up again over three, a notch and a wiggle to each beat. Four beats at the tempo of `beat`. */
  drop(t, T, f) {
    const n = t * f.rate, k = ease(t / 0.13), up = n < 1 ? 0 : clamp(snap(n - 1, [0.36, 0.72, 1, 1, 1], 0.5, 0.10) * 1 - 0, 0, 1.03) * ease((n - 0.62) / 0.4), lo = k * (1 - up), e = Math.exp(-max(0, t - 0.13) * 6) * S(max(0, t - 0.13) * 26), s = snap(n, [0, 1, -1, 0, 0], 0.5, 0.1); meta({ w: 48, z: 0.62, eyes: t < 0.3 ? 'squeeze' : lo > 0.3 ? 'smug' : 'happy', mouth: t < 0.3 ? 'grit' : lo > 0.3 ? 'smug' : 'grin', own: true, blink: false }); front(f, 0.7, 0.9);
    const [dc, dh] = risen(); pelvis(-0.06 * lo, 0.35, 0.10 * lo - 0.1); q.py = mix(q.py, D.rr * 1.06, lo); chest(0.05, 0.31); q.cy = mix(q.cy, q.py + dc * 0.92, lo); head(0.08 + 0.05 * lo, 1.0); q.hy = mix(q.hy, max(D.hr * 1.15, q.py + dh * 0.90), lo); q.bow = 0.25 * lo; feet(0, 0, 0, 0, 0.85 + 0.75 * lo); toes(0.4 + 0.5 * lo, 0, 0.4 + 0.5 * lo, 0);
    farH(mix(0.20, 0.42, lo), mix(0.40, 0.02, lo), mix(0.55, 0.30, lo)); near(mix(0.20, 0.02, lo), mix(0.40, 0.62, lo), mix(0.55, 0.98, lo)); if (D.wing) near(0.05, mix(0.42, 0.60, lo), 0.86); a.pl = s * D.W * 0.14; a.yr = s * 0.25; a.hl = -s * D.W * 0.03; q.hr = -s * 0.10; a.hy = -e * D.H * 0.05; a.cy = -e * D.H * 0.035; a.hsx = lo * max(0, e) * 0.10; a.hsy = -lo * max(0, e) * 0.10; a.fat = max(0, e) * 0.05; a.cheek = lo * 0.10; a.ear = -e * 0.5; trunk(lo > 0.5 ? 'curl' : 'up');
  },

  /* ---------------------------------------------------------------- singing. The f hand has the microphone; live.js' point(entry, 'hand') says where, which way it points and how long it may be.
     `talk` opens the mouth. They follow `turn` (0.3 .. 1 is best) and `look`; both windows' worth of audience is in front. */
  /* The usual: the free hand speaks, the weight goes over every two beats, the knees keep time. */
  sing(t, T, f) {
    const b = beats(t, f), v = num(f.talk), s = lean(b / 2, 0.75), d = down(b), say = (l) => snap(b / 2, l, 0.24, 0.10); meta({ w: 24, z: 0.6, how: 'sing', eyes: mod(b, 16) < 11 ? 'open' : 'happy', mouth: 'smile', peek: 0.9 }); front(f, 0.25);
    pelvis(-0.02, 0.34, -0.1, s * 0.12); chest(0.04, 0.315, s * 0.09); head(0.08, 1.0, 0, 0, s * 0.10); q.hr = -0.05 + s * 0.09; feet(-0.05, 0, 0.05, 0, 0.92); toes(0.4, 0, 0.45, 0); q.nfp = max(0, s) * 0.45; a.ffp = -max(0, s) * d * 0.25; mike(0.21, 0.26);
    near(say([0.44, 0.30, 0.52, 0.20]), say([0.46, 0.66, 0.54, 0.40]), say([0.56, 0.78, 0.40, 0.70])); if (D.wing) { q.nhl *= 1.2; q.nhy = max(q.nhy, D.H * 0.44); } a.nhy = (v * 0.045 - d * 0.03) * D.H; q.nel = 0.15;
    a.py = -d * D.H * 0.028; a.cy = -d * D.H * 0.034; a.hy = -d * D.H * 0.042 + v * D.H * 0.012; a.hp = -v * 0.16 + d * 0.05; a.hsy = v * 0.035; a.fat = v * 0.02; a.ear = -s * 0.12; aside(); q.brow = -0.4 * (v > 0.5 ? 1 : 0); void T;
  },
  /* Both hands round it, eyes shut, all of him leaning with the tune. */
  croon(t, T, f) {
    const b = beats(t, f), v = num(f.talk), s = lean(b / 2, 1), late = lean(b / 2 - 0.2, 1); meta({ w: 16, z: 0.75, how: 'croon', eyes: 'relief', mouth: 'smile', blink: false, peek: 0.9 }); front(f, 0.35);
    pelvis(-0.02, 0.30, -0.05, s * 0.13); chest(0.05, 0.285, s * 0.15); head(0.12, 0.965, 0.03, 0.05, late * 0.22); q.hr = 0.12 + late * 0.17; q.bow = 0.10; feet(-0.02, 0, 0.04, 0, 0.62); toes(0.05, 0, 0.05, 0); mike(0.05, 0.32); mike2(0.04, 0.39); q.nfp = max(0, s) * 0.5; q.ffp = max(0, -s) * 0.5;
    a.hp = -v * 0.10; a.hy = v * D.H * 0.012; a.hsy = v * 0.015; set({ red: 0.16, brow: -0.9, ear: -0.35 }); a.ear = -late * 0.12; breathe(T, 0.6); aside();
  },
  /* The big note: feet apart, belly first, leaning back from it with the free arm flung wide, and a mouth like a cave. */
  belt(t, T, f) {
    const b = beats(t, f), v = num(f.talk), k = ease(t / 0.18), e = 0.45 + 0.55 * v, j = S(T * 42) * v, d = down(b), s = lean(b / 2, 0.8); meta({ w: 30, z: 0.55, how: 'belt', eyes: v > 0.25 ? 'squeeze' : 'relief', mouth: 'grin', blink: false, peek: 0.9 }); front(f, 0.25, 0.58);
    pelvis(0.12 * k * e, 0.27, -0.30 * k); chest(-0.05 - 0.05 * k * e, 0.325, s * 0.02); head(-0.12 - 0.12 * k * e, 0.985, -0.20 * k * e, -0.18 * k * e, s * 0.03); q.bow = -0.30 * k * e; q.hr = 0.08 + s * 0.05; feet(-0.24, 0, 0.26, 0, 1.12); toes(0.5, 0, 0.5, 0); mike(0.26, 0.20);
    near(mix(0.10, -0.06, k), mix(0.40, D.wing ? 0.80 : 0.86, k), mix(0.6, 1.05, k)); q.nel = 0.1; a.nhy = j * D.H * 0.012 - d * D.H * 0.03; a.hy = j * 0.55 - d * D.H * 0.015; a.hf = j * 0.35; a.py = -d * D.H * 0.03; a.cy = -d * D.H * 0.02; a.hsy = v * 0.07; a.hsx = v * 0.03; a.fat = v * 0.05; set({ red: 0.22 + 0.30 * v, brow: 0.4, ear: 0.18 }); a.ear = v * 0.15 + j * 0.03; aside();
  },
  /* A step toward the crowd, and the free hand to them: you, and you. The jab is on the beat. */
  singout(t, T, f) {
    const b = beats(t, f), v = num(f.talk), k = ease(t / 0.20), d = down(b), jab = d ** 3, who = snap(b / 2, [0, 1], 0.24, 0.05); meta({ w: 32, z: 0.55, how: 'sing', eyes: 'open', mouth: 'grin', peek: 0.9 }); front(f, 0.35, 0.8);
    pelvis(0.10 * k, 0.30, -0.05); chest(0.16 * k, 0.295); head(0.24 * k, 0.96, 0.06 * k, 0.04); q.bow = 0.22 * k; feet(-0.34 * k, 0, 0.30 * k, 0, 0.80); toes(0.4, 0.55 * k, 0.2, 0); mike(0.21, 0.25); q.yb = 0.28 * k;
    const px = mix(-0.66, -0.98, who), py = mix(0.50, 0.66, who); aimN(px * k * (1 + 0.10 * jab), mix(0.4, py, k), mix(0.3, 0.72 - 0.30 * who, k)); q.nel = 0.2; a.py = -d * D.H * 0.035; a.cy = -d * D.H * 0.04; a.hy = -d * D.H * 0.045 + v * D.H * 0.012; a.hp = -v * 0.14; a.hsy = v * 0.035; a.ffp = -(1 - d) * 0.10; q.brow = -0.5; q.hr = -0.08 + 0.10 * who; a.lx = -0.3; a.ear = d * 0.12; aside();
  },
  /* Nothing to sing: the microphone down by his belly, a nod and a heel to every beat, the free hand on his thigh, and eyes for whoever `look` says. */
  mictap(t, T, f) {
    const b = beats(t, f), d = down(b) ** 1.2, s = lean(b / 4, 0.6), tp = 1 - d; meta({ w: 22, z: 0.62, how: 'sing', eyes: 'open', mouth: mod(b, 16) < 10 ? 'smile' : 'smug', peek: 0.9 }); front(f, 0.2);
    pelvis(-0.02, 0.335, -0.1, -0.09 - 0.03 * s); chest(0.03, 0.305, -0.06); head(0.08, 0.99, 0, 0, -0.03 + 0.03 * s); q.hr = 0.07 + 0.05 * s; feet(-0.04, 0, 0.14, 0, 0.86); toes(0.4, 0, 0.65, 0); a.ffp = -tp * 0.45; farH(0.42, 0.34, 0.34); if (D.wing) farH(0.36, 0.38, 0.52); near(0.10, D.wing ? 0.38 : 0.30, 0.50); q.nel = 0.3; a.nhy = tp * D.H * 0.055; a.nhl = -tp * D.W * 0.05;
    a.hp = 0.26 * d; a.ha = 0.16 * d * SIDE; a.hy = -d * D.H * 0.042; a.hf = d * D.W * 0.035; a.py = -d * D.H * 0.018; a.cy = -d * D.H * 0.022; a.fhy = -d * D.H * 0.018; a.ear = (0.4 - d) * 0.22; breathe(T, 0.5); trunk('rest');
  },

  /* ---------------------------------------------------------------- talking */
  talk(t, T, f) {
    const v = num(f.talk), c = mod(t * 1.15, 4), g = c < 1 ? hump(c, 0, 0.25, 0.6, 1) : 0, h = c > 1.7 && c < 3 ? hump(c, 1.7, 1.95, 2.5, 3) : 0; breathe(T); farH(mix(0.20, 0.40, max(g, h)), mix(0.30, 0.55, max(g, h)), mix(0.40, 0.48, g)); near(mix(0.10, 0.34, h), mix(0.28, 0.50, h), mix(0.42, 0.50, h)); a.fhy = S(T * 11) * D.H * 0.02 * max(g, h);
    a.hy += v * D.H * 0.018; a.ha = S(t * 3.1) * 0.05; a.hr = S(t * 2.3) * 0.06; a.hp = -v * 0.07; a.hf = S(t * 3.1) * D.W * 0.02; a.hsy = v * 0.025; meta({ free: true, talk: 'talk', peek: 0.85 });
  },
  shout(t, T, f) {
    const v = num(f.talk), j = S(T * 60) * v; pelvis(-0.08, 0.30, 0.05); chest(0.08, 0.30); head(0.18, 0.96, 0.02, -0.06); q.bow = 0.22; feet(-0.22, 0, 0.20, 0, 0.8); nHead(0.86, -0.56, 0.80); fHead(0.72, -0.50, 0.92); a.hsx = v * 0.09; a.hsy = v * 0.09; a.hf = v * D.W * 0.06 + j * 0.5; a.hy = j * 0.5; a.cy = v * D.H * 0.01; a.fat = v * 0.04;
    set({ ear: 0.4, red: 0.35, brow: 0.6 }); a.ear = v * 0.3; trunk('up'); meta({ w: 28, z: 0.5, eyes: v > 0.45 ? 'squeeze' : 'angry', mouth: 'grit', blink: false, talk: 'shout', peek: 0.85 });
  },
  /* Behind a hand, with a look over the shoulder. */
  whisper(t, T, f) {
    const v = num(f.talk), g = S(t * 1.6); pelvis(-0.05, 0.25, 0.0); chest(0.10, 0.23); head(0.25, 0.84, 0.10); q.bow = 0.3; feet(-0.10, 0, 0.12, 0, 0.5); fHead(0.62, -0.36, 0.92); near(0.20, 0.30, 0.26); a.hf = g * D.W * 0.012; a.hy = v * 0.8; set({ ear: -0.4 }); if (!Number.isFinite(f.lookX)) a.lx = g > 0.75 ? -1.1 : 0; trunk('curl');
    meta({ w: 17, eyes: 'smug', mouth: 'flat', talk: 'whisper', peek: 0.85 });
  },
  /* Hands behind his back, up on his toes and down again, eyes on the bubble. */
  thinking(t, T, f) { const r = S(t * 2.6), u = max(0, r); breathe(T, 0.7); pelvis(0, 0.35); chest(0.03, 0.32); head(0.05, 1.0, -0.06, -0.10); near(-0.36, 0.28, 0.20); farH(-0.36, 0.28, 0.16); a.nfp = a.ffp = u * 0.55; a.nfy = a.ffy = u * D.footL * D.m * 0.25; a.py = u * D.H * 0.03; a.cy += u * D.H * 0.03; a.hy += u * D.H * 0.03; a.hr = S(t * 1.3) * 0.10; set({ ly: -0.85, lx: 0.5 }); q.brow = -0.4; meta({ own: true, eyes: 'open', mouth: 'flat', free: true, w: 18 }); trunk('back'); },

  /* ---------------------------------------------------------------- pooping */
  /* Getting down to it: a look round, a wiggle, and still. */
  squat(t, T) {
    const g = S(t * 14) * Math.exp(-max(0, t - 0.25) * 3.5) * ease(t / 0.15); haunches(0); breathe(T, 0.6); a.pl = g * D.rr * 0.22; a.yr = g * 0.22; a.hl = -g * D.rr * 0.05; a.cheek += g * 0.05; meta({ w: 22, z: 0.55, eyes: t < 0.35 ? 'open' : 'smug', mouth: t < 0.35 ? 'flat' : 'smug', blink: t > 0.5 });
  },
  /* The effort, in heaves, a little under two a second. The bum is toward the side he does not face. */
  push(t, T) {
    const p = ease(t / 0.28), h = 0.5 - 0.5 * K(t * 11.2), j = p * (0.45 + 0.55 * h), w = S(T * 57); haunches(p * (0.6 + 0.6 * h));
    set({ puff: 0.65 * p + 0.35 * j, red: 0.95 * p, sweat: 0.9 * j, shake: 0.4 + 1.2 * j, cheek: 1 + 0.10 * p + 0.12 * h, hsx: 1 + 0.07 * j, hsy: 1 - 0.06 * j, ear: 0.5 + 0.3 * j, brow: 0.5 }); a.cheek = w * 0.035 * j; a.hf = S(T * 51) * 1.0 * j; a.hy = w * 0.9 * j; a.ha = S(T * 43) * 0.035 * j; a.ear = S(T * 47) * 0.06 * j; trunk('up');
    meta({ w: 30, z: 0.75, eyes: t < 0.18 ? 'angry' : t % 2.6 > 2.0 ? 'bulge' : 'squeeze', mouth: t % 1.7 > 1.15 ? 'grit' : 'puff', blink: false });
  },
  /* Aaah. A shudder from the bum up, a shake to be sure, and a look at the world as if for the first time. */
  relief(t, T) {
    const k = ease(t / 0.5), sh = S(T * 34) * Math.exp(-abs(t - 0.25) * 7), wg = S(t * 19) * hump(t, 0.6, 0.7, 1.0, 1.2); haunches(0); q.py += D.rr * 0.30 * k; q.cy += D.H * 0.09 * k; q.hy += D.H * 0.12 * k; q.hf -= D.W * 0.08 * k; q.ha = 0.10 - 0.26 * k; q.hp = -0.10 * k; q.bow *= 1 - 0.5 * k; if (!D.wing) hands(0.05, 0.22, 0.12, 0.22, 0.44);
    a.pl = wg * D.rr * 0.30; a.yr = wg * 0.25; a.cheek = wg * 0.08 + sh * 0.05; a.hl = sh * 1.2; a.hr = sh * 0.05; set({ red: 0.45 * Math.exp(-t * 2.2), ear: -0.35, tup: 0.8 }); trunk('up'); meta({ w: 15, z: 0.6, eyes: t < 1.3 ? 'relief' : 'happy', mouth: t < 0.75 ? 'o' : t < 1.4 ? 'smile' : 'grin', blink: false });
  },

  /* ---------------------------------------------------------------- with things, and with each other */
  eat(t, T) {
    const c = S(t * 24), bite = max(0, S(t * 12)); breathe(T); head(0.10, 0.98, 0.06, 0.05); fHead(0.10, -0.62, 1.24); nHead(0.36, -0.66, 1.08); a.hsx = c * 0.035; a.hsy = -c * 0.035; a.hy += -bite * D.H * 0.018; a.fZ = -bite * 0.12; a.nZ = -bite * 0.08; a.fat = bite * 0.02; set({ ear: -0.1 }); a.ear = c * 0.06; trunk('up'); meta({ w: 26, eyes: 'happy', mouth: 'cheeks', blink: false });
  },
  /* Down for it, and up with it. In the hand at MOMENTS.take. */
  take(t, T) {
    const k = hump(t, 0, 0.30, 0.42, 0.72); pelvis(-0.14 * k, 0.34 - 0.18 * k, -0.22 + 0.5 * k); chest(0.05 + 0.17 * k, 0.30 - 0.14 * k); head(0.10 + 0.24 * k, 1 - 0.42 * k, 0.34 * k); q.bow = 0.85 * k; feet(-0.16, 0, 0.14, 0, 0.75); farH(mix(0.44, 0.62, k), mix(0.44, 0.03, k), mix(0.40, 0.10, k)); near(-0.08 * k + 0.05, 0.27 + 0.10 * k, 0.44); set({ tup: 0.5 * k, ear: 0.2 * k }); trunk(k > 0.5 ? 'fwd' : 'rest');
    q.ly = 0.8 * k; meta({ w: 26, z: 0.62, eyes: 'open', mouth: k > 0.5 ? 'flat' : 'grin', free: false });
  },
  hold(t, T) { breathe(T); farH(0.46, 0.46, 0.40); a.fhy = S(T * 2.4) * D.H * 0.015; near(0.05, 0.27, 0.44); a.hr = S(T * 1.6) * 0.03; M.free = true; },
  /* Back, further back, and over the top. It leaves the hand at MOMENTS.throw. */
  throw(t, T) {
    const b = hump(t, 0, 0.22, 0.27, 0.37), g = hump(t, 0.27, 0.36, 0.62, 0.95), o = max(b, g); pelvis(mix(0, -0.10, b) + 0.12 * g, 0.34 - 0.07 * o, -0.1); chest(0.05 - 0.17 * b + 0.17 * g, 0.31 - 0.04 * g); head(0.09 - 0.20 * b + 0.24 * g, 1 - 0.09 * o, -0.20 * b + 0.22 * g); q.yb = 0.7 * b - 0.7 * g; q.bow = -0.2 * b + 0.5 * g; feet(-0.18 - 0.05 * o, 0.0, 0.14 + 0.18 * g, 0.12 * b, 0.6); toes(0.3, 0.6 * g, 0.2, -0.4 * b);
    const mid = hump(t, 0.29, 0.33, 0.34, 0.39); farH(0.40 - 1.10 * b + 0.45 * g - 0.10 * mid, 0.36 + 0.66 * b - 0.10 * g + 0.72 * mid, 0.40 - 0.20 * b); near(0.06 + 0.66 * b - 0.30 * g, 0.30 + 0.14 * b, 0.42 - 0.30 * b); set({ ear: -0.4 * b + 0.6 * g }); trunk(b > 0.4 ? 'back' : 'fwd'); meta({ w: 46, z: 0.6, eyes: t < 0.27 ? 'angry' : 'manic', mouth: t < 0.27 ? 'grit' : 'yell', blink: false });
  },
  /* Bonk: both arms... no, the one with the thing in it, over the head and down. Lands at MOMENTS.hit. */
  hit(t, T) {
    const b = hump(t, 0, 0.13, 0.17, 0.25), g = hump(t, 0.17, 0.24, 0.45, 0.8), r = g * Math.exp(-max(0, t - 0.24) * 7) * S((t - 0.24) * 45); pelvis(-0.05 * b + 0.10 * g, 0.36 - 0.12 * g, -0.1); chest(-0.02 * b + 0.17 * g + 0.04, 0.34 - 0.10 * g); head(0.02 + 0.22 * g, 1.02 - 0.14 * g, -0.16 * b + 0.20 * g); q.bow = -0.15 * b + 0.5 * g; feet(-0.18, 0, 0.16 + 0.14 * g, 0.10 * b, 0.62); toes(0.3, 0.55 * g, 0.2, 0);
    farH(0.30 - 0.36 * b + 0.62 * g, 0.36 + 0.78 * b + 0.10 * g, 0.40 - 0.16 * g); near(0.20, 0.40, 0.44); if (D.wing) near(-0.05, 0.5, 0.6); a.fhy = r * D.H * 0.06; a.hy = -r * D.H * 0.02; set({ ear: 0.4 * g - 0.3 * b }); trunk(b > 0.4 ? 'back' : 'fwd'); meta({ w: 52, z: 0.6, eyes: t < 0.2 ? 'manic' : 'squeeze', mouth: t < 0.2 ? 'grin' : 'grit', blink: false });
  },
  /* Knocked back, one leg off the floor; then both hands to the sore place and stars. */
  hurt(t, T) {
    const k = Math.exp(-t * 4.5), n = ease((t - 0.38) / 0.2), s = S(T * 6), j = S(T * 50) * k; pelvis(-0.10 * k, 0.30, -0.15); chest(-0.10 * k + 0.01, 0.28); head(mix(-0.24, 0.02, 1 - k), 0.90, -0.50 * k); feet(-0.16, 0, 0.16 + 0.16 * k, 0.16 * k, 0.7); toes(0.3, 0, 0.3, -0.6 * k); hands(-0.20, 0.66, 0.42, 0.62, 0.62); nHead(0.46, 0.66, 0.62, n); fHead(0.46, 0.66, 0.62, n);
    a.hl = s * D.W * 0.05 * n; a.hr = s * 0.14 * n; a.hf = j; set({ hsx: 1 + 0.12 * k, hsy: 1 - 0.10 * k, ear: 0.6 * k - 0.6 * n, brow: -0.6 }); trunk(n > 0.5 ? 'droop' : 'up'); meta({ w: 34, z: 0.48, eyes: t < 0.35 ? 'squeeze' : 'dizzy', mouth: t < 0.35 ? 'yell' : 'wobble', blink: false });
  },
  hug(t, T) {
    const k = ease((t - 0.12) / 0.22), o = 1 - ease(t / 0.2), sq = k * (0.5 + 0.5 * S(t * 7)), s = S(t * 3.5); pelvis(-0.03, 0.33); chest(0.08 + 0.05 * k, 0.32); head(0.12 + 0.10 * k, 0.99, 0.14 * k); q.hr = 0.12 * k; near(mix(0.42, 0.62, k), mix(0.62, 0.44, k), mix(0.70, 0.16, k)); farH(mix(0.42, 0.66, k), mix(0.62, 0.50, k), mix(0.70, 0.14, k)); feet(-0.18, 0, 0.14, 0, 0.6); toes(0.3, 0.6 * k, 0.2, 0);
    a.nhf = a.fhf = -sq * D.W * 0.07; a.hf = s * D.W * 0.03 * k; a.ha = s * 0.05 * k; a.cy = sq * D.H * 0.01; a.fat = sq * 0.02; void o; set({ ear: -0.3, red: 0.28 * k }); trunk('fwd'); meta({ w: 24, eyes: 'happy', mouth: 'smile', blink: false });
  },
  shove(t, T) {
    const b = hump(t, 0, 0.12, 0.15, 0.22), g = hump(t, 0.14, 0.22, 0.5, 0.85); pelvis(-0.08 * b + 0.06 * g, 0.32 - 0.06 * g, 0); chest(-0.04 * b + 0.18 * g + 0.03, 0.30 - 0.03 * g); head(-0.02 * b + 0.24 * g + 0.06, 0.96 - 0.06 * g, -0.12 * b + 0.18 * g); q.bow = 0.42 * g; const f = 0.22 + 0.72 * g, y = 0.46; near(f, y, 0.30); farH(f + 0.05, y + 0.04, 0.26); feet(-0.20 - 0.14 * g, 0, 0.12 + 0.22 * g, 0, 0.66); toes(0.3, 0.7 * g, 0.2, 0);
    set({ ear: 0.6 * g, red: 0.2, brow: 0.5 }); trunk('fwd'); meta({ w: 48, z: 0.55, eyes: 'angry', mouth: t < 0.16 ? 'smug' : 'grit', blink: false });
  },
  /* Both feet go, a moment with nothing under him, and flat on his back at MOMENTS.slip. */
  slip(t, T) {
    const th = ease(t / 0.34) * 1.42, air = clamp(t / 0.42, 0, 1), b = t > 0.42 ? abs(S((t - 0.42) * 15)) * Math.exp(-(t - 0.42) * 7) : 0, fl = 1 - ease((t - 0.42) / 0.12), w = S(T * 28) * fl; pelvis(0, 0.36, -0.1); chest(-0.02, 0.34); head(-0.05, 1.0, -0.05); feet(0, 0, 0, 0, 0.7); hands(0.1, 0.5, 0.2, 0.5, 0.7); tip(th, 0); laid(1 - fl);
    if (fl > 0) { const e = fl * ease(t / 0.2); q.nff += D.W * 0.40 * e; q.fff += D.W * 0.56 * e; q.nfy += D.H * 0.62 * e; q.ffy += D.H * 0.48 * e; q.nhy += D.H * 0.30 * e; q.fhy += D.H * 0.30 * e; } a.oy = 4 * air * (1 - air) * D.H * 0.34 + b * D.H * 0.09; a.nhy = w * D.H * 0.10; a.fhy = -w * D.H * 0.10; a.nff = w * D.W * 0.08; a.fff = -w * D.W * 0.08; trunk('up');
    meta({ w: 44, z: 0.7, eyes: t < 0.42 ? 'wide' : t < 0.8 ? 'squeeze' : 'dizzy', mouth: t < 0.42 ? 'yell' : t < 0.8 ? 'grit' : 'tongue', blink: false, flat: true, own: true });
  },
  /* two the catalog does not ask for yet: `kicks`, `tickles` */
  kick(t, T) {
    const b = hump(t, 0, 0.12, 0.16, 0.24), g = hump(t, 0.16, 0.24, 0.42, 0.75); pelvis(-0.02, 0.35, -0.1 - 0.35 * g); chest(0.10 * b - 0.10 * g + 0.02, 0.32); head(0.12 * b - 0.12 * g + 0.05, 0.99, 0.1 * b - 0.16 * g); feet(-0.06, 0, 0.05 - 0.42 * b + 0.82 * g, 0.14 * b + 0.34 * g, 0.5); toes(0.4, 0.2 * g, 0.1, 0.9 * b - 0.8 * g); near(0.05 + 0.25 * g, 0.5, 0.55); farH(0.1 - 0.35 * g, 0.5, 0.55);
    trunk('up'); meta({ w: 48, z: 0.55, eyes: 'angry', mouth: g > 0.4 ? 'yell' : 'grit', blink: false });
  },
  tickle(t, T) {
    const w = S(t * 30), v = K(t * 27); pelvis(-0.08, 0.30, 0.1); chest(0.10, 0.28); head(0.22, 0.90, 0.12); q.bow = 0.35; feet(-0.18, 0, 0.14, 0, 0.62); near(0.66, 0.36, 0.24); farH(0.70, 0.50, 0.20); a.nhf = w * D.W * 0.05; a.nhy = v * D.H * 0.05; a.fhf = v * D.W * 0.05; a.fhy = w * D.H * 0.05; a.hy = abs(S(t * 10)) * D.H * 0.02; q.ear = 0.3; trunk('fwd'); meta({ w: 26, eyes: 'manic', mouth: 'grin', blink: false });
  },
};
/** The limbs of somebody on his back: k 0 as they were .. 1 flopped. */
function laid(k) {
  const F0 = q.pf, m2 = (n, v) => { q[n] = mix(q[n], v, k); }; m2('py', D.rr * 0.92); m2('cy', D.cr * 1.0); m2('hy', D.hr * 0.97); m2('nfl', -D.rr * 0.7); m2('ffl', D.rr * 0.7); const leg = D.legL * D.H * 0.85 + D.rr * 0.35; m2('nff', F0 + leg); m2('fff', F0 + leg * 1.02); m2('nfy', D.footL * D.m * 0.5); m2('ffy', D.footL * D.m * 0.5); m2('nfp', -1.35); m2('ffp', -1.35); q.nfa = mix(q.nfa, -0.5, k); q.ffa = mix(q.ffa, 0.5, k);
  m2('nhf', q.cf - D.W * 0.05); m2('nhy', 0); m2('nhl', -D.W * 0.62); m2('fhf', q.cf - D.W * 0.52); m2('fhy', D.H * 0.02); m2('fhl', D.W * 0.55); m2('ear', -0.4); m2('hf', min(q.hf, q.cf - D.cr * 0.55 - D.hr * 0.85)); m2('hl', -D.rr * 0.3); q.of += D.H * 0.22 * k; trunk('fwd'); if (D.wing) { m2('nhy', D.H * 0.09); m2('fhy', D.H * 0.12); }
}
/** 1 on every beat, 0 half way between. */
const down = (b) => 0.5 + 0.5 * K(2 * PI * b);
/** For feet: through a list of places, one a beat, lifted on the way. Returns [place, height]. */
function walk(b, list, lead = 0.45, up = 0.12) {
  const n = list.length, i = Math.floor(b), f = b - i, v = list[mod(i, n)], z = list[mod(i + 1, n)]; if (abs(v - z) < 1e-6 || f < 1 - lead) return [v, 0]; const t = (f - 1 + lead) / lead; return [mix(v, z, ease(t)), S(t * PI) * up];
}
/** This one is made to be seen from the front: `turn` is kept between lo and hi, unless he has his back to us. */
const front = (f, lo, hi = 1) => { if (M.turn === null) M.turn = f.turn < -0.4 ? null : clamp(num(f.turn), lo, hi); };
/** Both hands from wide open (c 0) to together over the head (1). The way there is round the head, not through it. */
function overhead(c, l, y) {
  const w = D.L.wide * D.hr, top = D.hy1 + (D.wing ? 0.02 : 0.07) * D.H, u = clamp(c, 0, 1.1), a0 = Math.atan2(y * D.H - D.hy0, l * D.W), th = mix(a0, PI / 2 - 0.10, u), rx = mix(l * D.W / K(a0), w * 1.12, u), ry = mix((y * D.H - D.hy0) / S(a0 || 0.01), top - D.hy0, u);
  q.nhl = -(q.fhl = rx * K(th)); q.nhy = q.fhy = D.hy0 + ry * S(th) - (D.L.hang - 0.27) * D.H; q.nhf = q.fhf = D.W * 0.10 + u * D.hr * 0.3;
}
/** The f hand's grip on the microphone: so far out and down from the mouth, in heights (a head may be small or huge, a microphone is a microphone). */
const mike = (out, low, w = 1) => { M.mic = true; fHead(...grip(out, low), w); }, mike2 = (out, low, w = 1) => nHead(...grip(out, low), w);
const grip = (out, low) => [out * D.H / D.hr / (1 + (D.L.wide - 1) * 0.75), D.lip - low * D.H / D.hr, 1.05 + 0.10 * D.H / D.hr * 0.5];
/** As `aim`, for the n hand. */
const aimN = (x, y, z) => { q.nhf = (x * S(PHI) + z * K(PHI)) * D.W; q.nhl = (x * K(PHI) - z * S(PHI)) * D.W; q.nhy = y * D.H; };
/** How far out, in body widths, a hand goes up to the sky so that the arm is straight and passes the head. */
const lofty = () => (D.L.wide * D.hr + 0.15 * D.H) / D.W;
/** Both hands on the hips (sculpt() lets them come no nearer than the skin). */
const onHips = () => { const l = D.rr * D.L.rx * 1.02 + (D.wing ? 0.06 : 0.05) * D.H, y = q.py + D.rr * 0.28 - (D.L.hang - 0.27) * D.H; q.nhl = -l; q.fhl = l; q.nhy = q.fhy = y; q.nhf = q.fhf = q.pf + D.rr * 0.15; };
/** The trunk out of the way of an open mouth: up, and over to the side the microphone is not. */
const aside = () => { trunk('up'); q.t0 = -0.08; q.t3 = -0.36; q.t6 = -0.66; q.t9 = -0.92; q.t1 += 0.06; q.t4 += 0.14; q.t7 += 0.10; };
const beats = (t, f) => (Number.isFinite(f.beat) ? f.beat : t * 2);
/** +1 on even beats, -1 on odd ones, lingering there. */
const lean = (b, p = 0.65) => { const c = K(PI * b); return Math.sign(c) * abs(c) ** p; };
/** Through a list of values, one a beat, round and round: leaves late (`lead` of a beat before), arrives on the beat, goes a little too far. From PooToones' moves.js. */
function snap(b, list, lead = 0.42, over = 0.16) {
  const n = list.length, i = Math.floor(b), f = b - i, v0 = list[mod(i, n)], z = list[mod(i + 1, n)], was = list[mod(i - 1, n)]; let v = v0 + (v0 - was) * over * S(f * 10) * Math.exp(-f * 5) * (1 - ease((f - 0.4) * 3));
  if (f > 1 - lead) { const t = (f - 1 + lead) / lead; v += (z - v) * t * t * (3 - 2 * t); } return v;
}

const MOOD = { angry: ['angry', 'smug'], happy: ['happy', 'grin'], smug: ['smug', 'smug'], sad: ['sad', 'frown'], scared: ['wide', 'wobble'], manic: ['manic', 'grin'], gross: ['wince', 'yuck'] };
/** Other names these poses go by in the games the renderer came from. */
const ALSO = { box: 'idle', perch: 'squat', worry: 'tremble', dunked: 'wince', sunk: 'gasp', win: 'cheer', lose: 'cry', stand: 'getup', dance: 'dance1' };
const has = (n) => Object.hasOwn(POSE, n);
export const poseOf = (n) => (has(n) ? n : Object.hasOwn(ALSO, n) ? ALSO[n] : 'idle');

/** Where forward points, as if he faced right, for a `turn` of -1 .. 1. Side-on is not quite in profile: these faces have no profile. */
const heading = (turn) => (turn >= 0 ? mix(76, 0, turn) : mix(76, 180, -turn)) * RAD;

/** f: an entry of stage.figures (see index.js), d: the figure's measurements, face: 1 | -1. Returns { q, a, M, phi }, reused, already mirrored if he faces left. */
export function strike(f, d, T, face = 1) {
  D = d; const name = poseOf(f.pose), t = max(0, num(f.poseT)); let turn = clamp(num(f.turn), -1, 1);
  const go = () => { const ab = abs(turn); SIDE = 1 - ab; PHI = heading(turn); stand(); POSE[name](t, T, F); };
  F.look = Number.isFinite(f.look) ? clamp(f.look, -1, 1) * face : 0.45; F.lookX = Number.isFinite(f.look) ? F.look : undefined; F.lookY = f.lookY; F.talk = f.talk; F.turn = turn; F.seat = f.seat; F.beat = f.beat; F.rate = f.rate > 0 ? f.rate : 2;
  go(); const want = M.flat ? clamp(turn, -0.25, 0.25) : M.turn === null ? turn : M.turn; if (abs(want - turn) > 1e-3) { turn = want; const keep = M.turn; go(); M.turn = keep; }      // this one is only made to be seen from there
  const back = turn < 0 ? -turn : 0, L = F.look;
  // the face: it follows `look`, and never goes quite where the body does, because an eye and half a mouth are not a face
  if (!M.own || !(q.yh || a.yh)) {
    const front = 12 * RAD * SIDE + L * mix(46, 34, SIDE) * RAD; let y = front;
    if (back > 0) { const s = L < 0 ? -1 : 1, away = PI - L * 1.1, over = s * mix(58, 40, abs(L)) * RAD; let b = mix(away, over + (s < 0 ? 2 * PI : 0), M.peek); b = front + Math.atan2(S(b - front), K(b - front)); if (b < front - 0.2 && s > 0) b += 2 * PI; y = mix(front, b, back); }
    q.yh += y; if (name === 'dance4') a.yh = -2 * y * clamp(a.phi / (-152 * RAD), 0, 1);
  }
  if (!M.own) { q.lx += L * 0.9; if (Number.isFinite(f.lookY)) { const v = clamp(f.lookY, -1, 1); q.ly = v; q.hp += 0.30 * v; } }
  if (a.phi && name === 'spin') a.yh += a.phi;
  if (M.free && f.mood && Object.hasOwn(MOOD, f.mood)) { [M.eyes, M.mouth] = MOOD[f.mood]; if (f.mood === 'sad' || f.mood === 'scared') q.ear -= 0.6; if (f.mood === 'angry') q.red = 0.35; }
  if (f.holding && M.free && !q.fw) { q.fhf = mix(q.fhf, D.W * 0.46, 0.9); q.fhy = max(q.fhy, D.H * 0.42); a.fhf *= 0.25; a.fhy *= 0.5; }
  if (M.blink && (M.eyes === 'open' || M.eyes === 'angry' || M.eyes === 'smug') && (T * 0.31 + num(f.i) * 0.37) % 1 < 0.035) M.eyes = 'blink';
  // a head tipped over the way he goes is tipped toward us once he comes toward us (or away): the same nod, seen from there
  q.hp += q.ha * (1 - S(PHI)) * 0.8; q.ha *= S(PHI); a.hp += a.ha * (1 - S(PHI)) * 0.8; a.ha *= S(PHI); q.ha += q.hr * (0.35 + 0.65 * abs(K(PHI))) * (K(PHI) < -0.2 ? -1 : 1); a.ha += a.hr * (0.25 + 0.75 * abs(K(PHI))) * (K(PHI) < -0.2 ? -1 : 1); q.hr = a.hr = 0;
  if (face < 0) { mirror(q); mirror(a); }
  RIG.phi = PHI * face; RIG.side = SIDE; return RIG;
}
const RIG = { q, a, M, phi: 0, side: 1 }, F = {};
export const POSES = Object.keys(POSE);
