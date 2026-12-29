// Poop Quest: what the body does in every pose of catalog.POSES, as numbers. From the story studio's poses.js (the springs and the way of writing a pose down come from
// Backed Up and Poofighter), by way of Skid Marks (waddle, down, rise and `strain`, which goes on top of any of them); jump, swim and the heavier walk of a full gut (`fat`) are this game's.
//
// A pose is written in the body's OWN frame, as if he faced right: f = forward, y = up from the ground, l = toward his left. Where forward points in the
// picture is `phi` (0 = to us, 90 = right, 180 = away), and figure.js turns the whole of him round by it at the very end, after the springs, so he turns on the
// spot like a person and never shrinks to a card on the way. Facing left is `mirror` (left and right limbs change jobs) and phi negative.
// "n" is the hand and foot on the side toward us when he faces right (his right one), "f" the other. The f hand is the one that waves, points and holds things.
// A pose fills two rigs: `q`, where every number should come to rest (it goes there on a spring), and `a`, what moves on top (steps, breath, shakes).
import { TRUNK } from './heads.js';
import { PLAYER } from '../core/catalog.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, RAD = PI / 180, abs = Math.abs, max = Math.max, min = Math.min;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mod = (a, n) => ((a % n) + n) % n;
/** there and back: up over [a, b], down over [c, d] */
const hump = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));

/* pf py pl pelvis, cf cy cl chest, hf hy hl head: middles. tilt: the bum looks down (-) or up (+). yr yb: rump and chest turned from where he faces; yh: where the FACE
   looks in the picture (0 = to us). ha: head tipped over the way he faces, hr: toward his left, hp: nose down. bow: chest turned to the ground (0 upright, PI/2 bent double,
   -PI/2 on his back). puff: air in the cheeks of his face. tup: the tail held up. n / f: hand and foot (a = toes' turn, p = toes' pitch). nw nX nY nZ: that hand is
   on the head instead: in head radii, X to his left, Y up, Z out of the face. oy: the whole of him off the ground. of: the whole of him moved forward. phi: extra turns. */
export const KEYS = ('pf py pl tilt cf cy cl hf hy hl ha hr hp hsx hsy yr yb yh nff nfy nfl nfa nfp fff ffy ffl ffa ffp nhf nhy nhl fhf fhy fhl nw nX nY nZ fw fX fY fZ ' +
  'bow puff tup ear cheek fat red lx ly brow sweat shake oy sink of phi t0 t1 t2 t3 t4 t5 t6 t7 t8 t9 t10 t11').split(' ');
const NEG = ['pl', 'cl', 'hl', 'ha', 'hr', 'yr', 'yb', 'yh', 'nfl', 'nfa', 'ffl', 'ffa', 'nhl', 'fhl', 'nX', 'fX', 'ear', 'lx', 'phi', 't0', 't3', 't6', 't9'];
const PAIR = [['nff', 'fff'], ['nfy', 'ffy'], ['nfl', 'ffl'], ['nfa', 'ffa'], ['nfp', 'ffp'], ['nhf', 'fhf'], ['nhy', 'fhy'], ['nhl', 'fhl'], ['nw', 'fw'], ['nX', 'fX'], ['nY', 'fY'], ['nZ', 'fZ']];
export function mirror(r) { for (const k of NEG) r[k] = -r[k]; for (const [a, b] of PAIR) { const v = r[a]; r[a] = r[b]; r[b] = v; } }
export const blank = () => Object.fromEntries(KEYS.map((k) => [k, 0]));

/** Units he should travel for every second of poseT in a gait, at scale 1. The feet are worked out from these, so everybody's stay put, whatever their legs.
    At PLAYER.tall / 150 and PLAYER.speed this is as good as one second of poseT a second. */
export const STRIDE = Object.freeze({ waddle: 380 });
/** `swim`: how far the water comes up him, units at scale 1. Draw him with y = the water + SWIM.deep * scale and clip = the water. */
export const SWIM = Object.freeze({ deep: 50 });

const q = blank(), a = blank();
/** What a pose cannot put in numbers. own: this pose's eyes and head go where the pose says, not where `look` does. free: `mood` may choose the face, and a held thing the hand.
    flat: lying down; peek: with his back to us, how far he looks round over his shoulder; turn: this pose will not be seen from anywhere else. */
const M = { eyes: 'open', mouth: 'smile', w: 21, z: 0.62, blink: true, free: false, own: false, flat: false, peek: 0, turn: null, talk: '', steam: false };
let D = null, PHI = 0, SIDE = 1;      // this figure's measurements; where forward points now (as if facing right); 1 = side-on .. 0 to or from us

const set = (o) => Object.assign(q, o), meta = (o) => Object.assign(M, o);
const trunk = (name) => { const t = TRUNK[name]; for (let i = 0; i < 12; i++) q['t' + i] = t[i]; };
const pelvis = (f, y, tilt, l = 0) => { q.pf = f * D.W; q.py = D.rr * 0.8 + y * (D.H - 1.6 * D.rr); q.pl = l * D.W; if (tilt !== undefined) q.tilt = tilt; };
const chest = (f, y, l = 0) => { q.cf = f * D.W; q.cy = max(D.cr + y * (D.H - 2 * D.cr) * 0.9, D.cr * 0.95); q.cl = l * D.W; };
const head = (f, y, ha = 0, hp = 0, l = 0) => { q.hf = f * D.W; q.hy = D.hr + y * (D.H - 2 * D.hr); q.ha = ha; q.hp = hp; q.hl = l * D.W; };
const twist = (rump, body) => { q.yr = rump * RAD; q.yb = body * RAD; };
const feet = (nf, ny, ff, fy, w = 0.62) => { q.nff = nf * D.W; q.nfy = ny * D.H; q.fff = ff * D.W; q.ffy = fy * D.H; q.nfl = -w * D.rr; q.ffl = w * D.rr; };
const toes = (na, np, fa, fp) => { q.nfa = -na; q.nfp = np; q.ffa = fa; q.ffp = fp; };      // na, fa: splayed outward
const hands = (nf, ny, ff, fy, nl = 0.44, fl = nl) => { q.nhf = nf * D.W; q.nhy = ny * D.H; q.fhf = ff * D.W; q.fhy = fy * D.H; q.nhl = -nl * D.W; q.fhl = fl * D.W; };
const near = (f, y, l) => { q.nhf = f * D.W; q.nhy = y * D.H; q.nhl = -l * D.W; }, farH = (f, y, l) => { q.fhf = f * D.W; q.fhy = y * D.H; q.fhl = l * D.W; };
const nHead = (x, y, z, w = 1) => set({ nw: w, nX: -x, nY: y, nZ: z }), fHead = (x, y, z, w = 1) => set({ fw: w, fX: x, fY: y, fZ: z });      // x: outward
/** How far above the pelvis chest and head are when he stands: a body that sits or squats keeps its length. (A fat one's chest is inside his belly: that is how they are made.) */
const risen = () => { const p = D.rr * 0.8 + 0.34 * (D.H - 1.6 * D.rr); return [D.cr + 0.27 * (D.H - 2 * D.cr) - p, D.H - D.hr - p]; };

/** Standing about, the way every pose starts out. */
function stand() {
  for (const k of KEYS) { q[k] = 0; a[k] = 0; }
  pelvis(0, 0.34, -0.22); chest(0.05, 0.30); head(0.09, 1); feet(-0.12, 0, 0.12, 0); toes(0.35, 0, 0.35, 0); hands(0.05, 0.27, 0.16, 0.28);
  set({ hsx: 1, hsy: 1, cheek: 1, fat: 1 }); nHead(0.3, -0.6, 1.05, 0); fHead(0.3, -0.6, 1.05, 0); trunk('rest');
  meta({ eyes: 'open', mouth: 'smile', w: 21, z: 0.62, blink: true, free: false, own: false, flat: false, peek: 0.6, turn: null, talk: '', steam: false });
}
const breathe = (T, n = 1) => { const b = S(T * 3.2); a.cy += b * 0.9 * n; a.hy += b * 1.3 * n; a.fat += b * 0.012 * n; a.cheek += -b * 0.01; a.ear += 0.04 * S(T * 2.1); };

/* ------------------------------------------------------------------ walking */
/** One foot of a gait. p: where in its cycle (0 = touches down), duty: how much of the cycle it is on the ground, A: how far ahead it lands, up: how high it swings. */
function pace(k, p, duty, A, up, heel = 0.4, push = 0.75) {
  p = mod(p, 1); let f, y = 0, t;
  if (p < duty) { const u = p / duty; f = A - 2 * A * u; t = -heel * (1 - ease(u * 6)) + push * ease((u - 0.72) / 0.28); y = t > 0 ? D.L.footL * D.m * 0.45 * t : 0; }
  else { const u = (p - duty) / (1 - duty), e = mix(u, ease(u), 0.7); f = -A + 2 * A * e; y = up * S(PI * u) ** 0.8 + D.L.footL * D.m * 0.45 * push * (1 - ease(u * 3)); t = mix(push, -heel, ease(u * 1.15)); }
  a[k + 'ff'] = f - q[k + 'ff']; a[k + 'fy'] = y; a[k + 'fp'] = t; return f / A;
}
/** cycles gone by: STRIDE says how fast the ground goes by, A and duty how much of it a cycle covers */
const cycle = (gait, t, A, duty) => t * STRIDE[gait] / D.u * duty / (2 * A);

/* ------------------------------------------------------------------ pooping */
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
  /* From side to side, the bum low and out behind and never still; the weight goes right over the foot he stands on. */
  waddle(t, T) {
    const A = D.H * 0.25, dut = 0.56, p = cycle('waddle', t, A, dut), w = 2 * PI * p, s = -S(w); meta({ w: 26, free: true });
    pelvis(-0.07, 0.24, 0.20); chest(0.06, 0.25); head(0.13, 0.95, 0.05); q.bow = 0.16; feet(0, 0, 0, 0, 0.74); toes(0.42, 0, 0.42, 0); hands(-0.10, 0.27, 0.0, 0.27, 0.66); pace('n', p, dut, A, D.H * 0.13, 0.25, 0.6); pace('f', p + 0.5, dut, A, D.H * 0.13, 0.25, 0.6);
    a.pl = s * D.rr * 0.36; a.cl = s * D.rr * 0.10; a.hl = -s * D.rr * 0.16; a.hr = -s * 0.24; a.ha = s * 0.07 * SIDE; a.hf = s * D.W * 0.03; a.yr = -K(w) * 0.46; a.yb = K(w) * 0.22; a.py = -K(2 * w - 0.5) * D.H * 0.024; a.cy = -K(2 * w - 0.7) * D.H * 0.018; a.hy = -K(2 * w - 1.0) * D.H * 0.026; a.tilt = s * 0.08;
    a.nhy = s * D.H * 0.08; a.fhy = -s * D.H * 0.08; a.nhf = -K(w) * D.W * 0.12; a.fhf = K(w) * D.W * 0.12; a.cheek = K(2 * w - 1.2) * 0.10; a.ear = s * 0.14; q.fat = 1.02; q.tup = 0.6; if (D.wing) { q.nhy = q.fhy = D.H * 0.36; q.nhl *= 1.2; q.fhl *= 1.2; }
  },
  /* Out of it: on the floor with his legs out, bawling, a fist in his eye now and then. He turns to us for it. (The puddle is the stage's.) */
  down(t, T, f) {
    POSE.sit(t, T, f); const s = S(t * 14), c = mod(t, 3.0), wipe = hump(c, 1.7, 1.9, 2.6, 2.8), slump = 1 - ease(t / 0.3); if (M.turn === null) M.turn = max(0.6, num(f.turn)); q.hy -= D.H * 0.04 * wipe + D.H * 0.10 * slump; q.ha = mix(-0.16, 0.08, wipe); q.hp = mix(-0.16, 0.12, wipe); a.hl = 0; hands(0.02, 0.03, 0.08, 0.03, 0.58); if (D.wing) hands(0, 0.08, 0.05, 0.08, 0.7);
    nHead(0.40, -0.02, 1.02, wipe); fHead(0.40, -0.02, 1.02, wipe); a.nX = S(t * 20) * 0.08 * wipe; a.fX = -a.nX; a.hy = -max(0, s) * D.H * 0.035; a.cy = -max(0, s) * D.H * 0.022; a.hsy = s * 0.02; a.nfa = S(t * 7) * 0.12; a.ffa = -a.nfa; set({ ear: -0.85, red: 0.3, brow: -0.8 }); trunk('droop');
    meta({ w: 20, z: 0.7, eyes: wipe > 0.5 ? 'squeeze' : 'sob', mouth: wipe > 0.5 ? 'wobble' : 'wail', blink: false, free: false });
  },
  /* Up again: hands down, a heave, a hop to his feet with his arms up, and he is all right. A second, about. */
  rise(t, T) {
    if (t < 0.22) { pelvis(-0.08, 0.06, 0.1); chest(0.10, 0.13); head(0.20, 0.62, 0.2); q.bow = 0.6; feet(-0.02, 0, 0.12, 0, 0.8); hands(0.30, 0.02, 0.36, 0.02, 0.40); set({ red: 0.3 }); meta({ eyes: 'squeeze', mouth: 'puff' }); }
    else { const k = 1 - ease((t - 0.62) / 0.3), u = clamp((t - 0.24) / 0.34, 0, 1), l = hump(t, 0.56, 0.60, 0.62, 0.8), hh = mix(mix(0.27, 0.96, k), 0.05, 1 - ease((t - 0.20) / 0.2)); pelvis(0, 0.35 - 0.10 * l); chest(0.03, 0.32 - 0.10 * l); head(0.07, 1 - 0.13 * l); feet(-0.08, 0, 0.08, 0, 0.7); toes(0.4, 0.5 * S(PI * u), 0.4, 0.5 * S(PI * u)); hands(0.0, hh, 0.08, hh, 0.52); if (D.wing) hands(0, min(hh, 0.82), 0.05, min(hh, 0.82), 0.74);
      a.oy = 4 * u * (1 - u) * D.H * 0.16; set({ hsx: 1 + 0.07 * l, hsy: 1 - 0.07 * l }); trunk(k > 0.4 ? 'up' : 'rest'); breathe(T, 1 - k); meta({ eyes: k > 0.3 ? 'happy' : 'open', mouth: 'grin', free: t > 1 }); }
    M.w = 30; M.z = 0.6; M.blink = false;
  },
  cheer(t, T) {
    const w = 8.4, s = S(t * w), c = abs(s), l = 1 - ease(c * 2.2), h = c * (Math.sign(s) || 1); pelvis(0, 0.36); chest(0.02, 0.34); head(0.04, 1.03); feet(-0.05, 0, 0.05, 0, 0.80); toes(0.4, 0, 0.4, 0); hands(0.0, 1.03, 0.08, 1.03, 0.50); if (D.wing) hands(0, 0.86, 0.05, 0.86, 0.74);
    a.oy = c * D.H * 0.17; a.nfy = max(0, h) * D.H * 0.10; a.ffy = max(0, -h) * D.H * 0.10; a.nfp = max(0, h) * 0.7; a.ffp = max(0, -h) * 0.7; a.nff = -max(0, h) * D.W * 0.10; a.fff = -max(0, -h) * D.W * 0.10; a.py = -l * D.H * 0.055; a.cy = -l * D.H * 0.07; a.hy = -l * D.H * 0.09; a.hsx = l * 0.06; a.hsy = -l * 0.05; a.cheek = l * 0.12; a.fat = l * 0.03;
    a.hr = h * 0.16; a.ha = h * 0.10 * SIDE; a.hl = h * D.W * 0.05; a.nhy = h * D.H * 0.12; a.fhy = -h * D.H * 0.12; a.ear = h * 0.3; trunk('up'); meta({ eyes: 'happy', mouth: 'grin', w: 26, z: 0.5, blink: false });
  },
  /* On the floor with his legs out. With `seat` (units above his y) on something: knees over the edge, feet swinging. */
  sit(t, T, f) {
    breathe(T); const sw = S(T * 3.1), up = num(f.seat) / D.u, [dc, dh] = risen(); M.free = true;
    if (up > 4) { const lg = D.L.legL * D.H * 0.95, fy = max(0, up - lg) / D.H; pelvis(0, 0, -0.35); q.py = up + D.rr * 0.62; q.pf = -D.rr * 0.1; q.cf = 0; q.cy = q.py + dc + D.rr * 0.12; q.hf = D.W * 0.05; q.hy = q.py + dh; feet(0, fy, 0, fy, 0.7); q.nff = q.fff = D.rr * 1.25; toes(0.25, 0, 0.25, 0); if (fy > 0.02) { a.nff = sw * D.W * 0.07; a.fff = -a.nff; a.nfp = -sw * 0.25; a.ffp = sw * 0.25; } hands(0, 0, 0, 0, 0.42); q.nhf = q.fhf = D.rr * 0.9; q.nhy = q.fhy = up + D.rr * 0.30; }
    else { pelvis(-0.10, 0, -0.45); q.py = D.rr * 0.92; q.cf = q.pf + D.W * 0.02; q.cy = q.py + dc + D.rr * 0.12; q.hf = q.pf + D.W * 0.09; q.hy = max(q.py + dh, D.hr * 1.2); feet(0, 0, 0, 0, 0.72 + 0.35 * (1 - SIDE)); q.nff = q.pf + D.rr * 1.95; q.fff = q.nff + D.W * 0.05; q.nfy = q.ffy = D.L.footL * D.m * 0.35; toes(0.35, -1.15, 0.35, -1.15); a.nfa = sw * 0.14; a.ffa = -sw * 0.14; hands(-0.16, 0, -0.06, 0, 0.46); if (D.wing) hands(-0.05, 0.05, 0, 0.05, 0.62); }
    trunk('rest'); a.hl = S(T * 1.5) * D.W * 0.015;
  },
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
    const c = S(t * 24), bite = max(0, S(t * 12)); breathe(T); const low = D.id === 'kengo' ? 0.22 : 0; head(0.10, 0.98, 0.06, 0.05); fHead(0.10, -0.62 - low, 1.24); nHead(0.36, -0.66 - low, 1.08); a.hsx = c * 0.035; a.hsy = -c * 0.035; a.hy += -bite * D.H * 0.018; a.fZ = -bite * 0.12; a.nZ = -bite * 0.08; a.fat = bite * 0.02; set({ ear: -0.1 }); a.ear = c * 0.06; trunk('up'); meta({ w: 26, eyes: 'happy', mouth: 'cheeks', blink: false });
  },
  /* A hop: knees up, arms out, and a little give as he lands. How high he is belongs to the stage: his body stays where it is and his feet come up to it. */
  jump(t, T) {
    const d = PLAYER.jump.secs, u = t / d, k = hump(u, -0.05, 0.2, 0.72, 1), l = hump(t, d - 0.03, d + 0.03, d + 0.05, d + 0.22); pelvis(-0.02, 0.34 - 0.10 * l, 0.12 * k); chest(0.05, 0.31 - 0.10 * l); head(0.09, 1 - 0.12 * l, -0.12 * k, -0.08 * k); feet(mix(-0.12, 0.04, k), 0.17 * k, mix(0.12, 0.20, k), 0.22 * k, 0.62 + 0.4 * k); toes(0.35 + 0.3 * k, 0.45 * k, 0.35 + 0.3 * k, 0.25 * k);
    const hh = 0.27 + 0.36 * k; hands(0.03, hh, 0.10, hh + 0.02 * k, 0.44 + 0.55 * k); set({ hsx: 1 + 0.06 * l, hsy: 1 - 0.06 * l, ear: 0.35 * k, tup: 0.8 * k }); a.nhy = a.fhy = S(T * 26) * D.H * 0.03 * k; trunk(k > 0.4 ? 'up' : 'rest'); meta({ w: 42, z: 0.62, mouth: k > 0.3 ? 'o' : 'smile', blink: false });
  },
  /* A dog paddle, chest deep: the head up, hand over hand on top of the water, the bum trailing. What is under the water the stage cuts off (SWIM). */
  swim(t, T) {
    const w = t * 7.5, s = S(w), c = K(w); M.free = true; pelvis(-0.30, 0.20, 0.35); chest(0.0, 0.31); head(0.12, 0.98, -0.04); q.bow = 0.55; feet(-0.52, 0.06, -0.44, 0.06, 0.6); toes(0.2, 0.9, 0.2, 0.9); hands(0.36, 0.40, 0.36, 0.40, 0.46); if (D.wing) hands(0.22, 0.42, 0.26, 0.42, 0.72);
    a.nhf = c * D.W * 0.17; a.fhf = -a.nhf; a.nhy = s * D.H * 0.075; a.fhy = -a.nhy; a.nfy = -s * D.H * 0.05; a.ffy = -a.nfy; a.hr = s * 0.07; a.pl = s * D.rr * 0.10; a.hy = K(2 * w) * D.H * 0.012; a.cy = a.hy * 0.7; a.yb = c * 0.16; a.ear = s * 0.08; set({ ear: 0.15, tup: 0.9 }); trunk('up'); meta({ w: 24, eyes: 'open', mouth: 'smile' });
  },
  /* Knocked back, one leg off the floor; then both hands to the sore place and stars. */
  hurt(t, T) {
    const k = Math.exp(-t * 4.5), n = ease((t - 0.38) / 0.2), s = S(T * 6), j = S(T * 50) * k; pelvis(-0.10 * k, 0.30, -0.15); chest(-0.10 * k + 0.01, 0.28); head(mix(-0.24, 0.02, 1 - k), 0.90, -0.50 * k); feet(-0.16, 0, 0.16 + 0.16 * k, 0.16 * k, 0.7); toes(0.3, 0, 0.3, -0.6 * k); hands(-0.20, 0.66, 0.42, 0.62, 0.62); nHead(0.46, 0.66, 0.62, n); fHead(0.46, 0.66, 0.62, n);
    a.hl = s * D.W * 0.05 * n; a.hr = s * 0.14 * n; a.hf = j; set({ hsx: 1 + 0.12 * k, hsy: 1 - 0.10 * k, ear: 0.6 * k - 0.6 * n, brow: -0.6 }); trunk(n > 0.5 ? 'droop' : 'up'); meta({ w: 34, z: 0.48, eyes: t < 0.35 ? 'squeeze' : 'dizzy', mouth: t < 0.35 ? 'yell' : 'wobble', blink: false });
  },
};
/** The gut's weight (`fat`): feet and hands further apart round the belly, and a walk that goes right over from side to side and thumps. */
function heavy(g, walking) {
  for (const k of ['nfl', 'ffl', 'nhl', 'fhl']) q[k] *= 1 + 0.26 * g;
  if (!walking) return; a.pl *= 1 + 0.7 * g; a.cl *= 1 + 1.4 * g; a.hr *= 1 + 0.35 * g; a.py *= 1 + 0.9 * g; a.cy *= 1 + 0.8 * g; a.hy *= 1 + 0.5 * g; a.cheek *= 1 + 0.8 * g; a.yr *= 1 - 0.2 * g; a.nfy *= 1 - 0.3 * g; a.ffy *= 1 - 0.3 * g;
}
/** The gut is full, k of the way (`strain`): cheeks out, both ends; a wobble; he goes red, sweats, and has to bite on it. On top of whatever he is doing. */
function strained(k, T) {
  const w = S(T * 13), h = 0.5 + 0.5 * S(T * 5.5), j = k * k; q.fat += 0.07 * k; q.puff = max(q.puff, k * (0.55 + 0.3 * h)); q.red = max(q.red, 0.75 * j); q.sweat = max(q.sweat, k > 0.6 ? 0.8 * j : 0); q.shake = max(q.shake, 0.9 * j); a.cheek += k * (0.12 + 0.07 * w); a.pl += w * D.rr * 0.07 * k; a.hr += S(T * 6.5) * 0.05 * k; a.fat += 0.025 * w * k;
  if (M.free) { if (k > 0.35) M.mouth = h > 0.8 && k > 0.7 ? 'grit' : 'puff'; if (k > 0.75) M.eyes = mod(T, 1.7) < 0.35 ? 'squeeze' : mod(T, 3.4) > 2.9 ? 'bulge' : M.eyes; }
}

const MOOD = { angry: ['angry', 'smug'], happy: ['happy', 'grin'], smug: ['smug', 'smug'], sad: ['sad', 'frown'], scared: ['wide', 'wobble'], manic: ['manic', 'grin'], gross: ['wince', 'yuck'] };
const has = (n) => Object.hasOwn(POSE, n);
export const poseOf = (n) => (has(n) ? n : 'idle');

/** Where forward points, as if he faced right, for a `turn` of -1 .. 1. Side-on is not quite in profile: these faces have no profile. */
const heading = (turn) => (turn >= 0 ? mix(76, 0, turn) : mix(76, 180, -turn)) * RAD;

/** f: an entry of stage.figures (see index.js), d: the figure's measurements, face: 1 | -1. Returns { q, a, M, phi }, reused, already mirrored if he faces left. */
export function strike(f, d, T, face = 1) {
  D = d; const name = poseOf(f.pose), t = max(0, num(f.poseT)); let turn = clamp(num(f.turn), -1, 1);
  const go = () => { const ab = abs(turn); SIDE = 1 - ab; PHI = heading(turn); stand(); POSE[name](t, T, F); };
  F.look = Number.isFinite(f.look) ? clamp(f.look, -1, 1) * face : 0.45; F.lookX = Number.isFinite(f.look) ? F.look : undefined; F.lookY = f.lookY; F.talk = f.talk; F.turn = turn; F.seat = f.seat; F.strain = f.strain; F.fat = f.fat;
  go(); const want = M.flat ? clamp(turn, -0.25, 0.25) : M.turn === null ? turn : M.turn; if (abs(want - turn) > 1e-3) { turn = want; const keep = M.turn; go(); M.turn = keep; }      // this one is only made to be seen from there
  const back = turn < 0 ? -turn : 0, L = F.look;
  // the face: it follows `look`, and never goes quite where the body does, because an eye and half a mouth are not a face
  if (!M.own || !(q.yh || a.yh)) {
    const front = 12 * RAD * SIDE + L * mix(46, 34, SIDE) * RAD; let y = front;
    // antlers edge-on are one blade: going away from us Kengo's head goes round quickly past the profile and stays turned well away
    const horned = D.id === 'kengo' && M.peek < 1, far = horned ? ease((back - 0.25) / 0.25) : back, peek = horned ? 0 : M.peek;
    if (back > 0) { const s = L < 0 ? -1 : 1, away = PI - (horned ? s * clamp(abs(L), 0.65, 0.75) : L) * 1.1, over = s * mix(58, 40, abs(L)) * RAD; let b = mix(away, over + (s < 0 ? 2 * PI : 0), peek); b = front + Math.atan2(S(b - front), K(b - front)); if (b < front - 0.2 && s > 0) b += 2 * PI; y = mix(front, b, far); }
    q.yh += y;
  }
  if (!M.own) { q.lx += L * 0.9; if (Number.isFinite(f.lookY)) { const v = clamp(f.lookY, -1, 1); q.ly = v; q.hp += 0.30 * v; } }
  if (M.free && f.mood && Object.hasOwn(MOOD, f.mood)) { [M.eyes, M.mouth] = MOOD[f.mood]; if (f.mood === 'sad' || f.mood === 'scared') q.ear -= 0.6; if (f.mood === 'angry') q.red = 0.35; }
  if (f.holding && M.free && !q.fw) { q.fhf = mix(q.fhf, D.W * 0.46, 0.9); q.fhy = max(q.fhy, D.H * 0.42); a.fhf *= 0.25; a.fhy *= 0.5; }
  if (f.fat > 0) heavy(clamp(f.fat, 0, 1), name === 'waddle');
  if (f.strain > 0) strained(clamp(f.strain, 0, 1), T);
  if (M.blink && (M.eyes === 'open' || M.eyes === 'angry' || M.eyes === 'smug') && (T * 0.31 + num(f.i) * 0.37) % 1 < 0.035) M.eyes = 'blink';
  // a head tipped over the way he goes is tipped toward us once he comes toward us (or away): the same nod, seen from there
  q.hp += q.ha * (1 - S(PHI)) * 0.8; q.ha *= S(PHI); a.hp += a.ha * (1 - S(PHI)) * 0.8; a.ha *= S(PHI); q.ha += q.hr * (0.35 + 0.65 * abs(K(PHI))) * (K(PHI) < -0.2 ? -1 : 1); a.ha += a.hr * (0.25 + 0.75 * abs(K(PHI))) * (K(PHI) < -0.2 ? -1 : 1); q.hr = a.hr = 0;
  if (face < 0) { mirror(q); mirror(a); }
  RIG.phi = PHI * face; RIG.side = SIDE; return RIG;
}
const RIG = { q, a, M, phi: 0, side: 1 }, F = {};
export const POSES = Object.keys(POSE);
