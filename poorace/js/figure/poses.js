// What the body does in every pose, as numbers. The idea is poofighter/js/art/poses.js; the numbers and the springs come from Poo Golf by way of Backed Up; the poses here are The Runs'.
// Where they come from: run: poofighter's run (counter-swing, the head late), its weight on the beat from pootoones/js/band/moves.js (shuffle, snap) and the lean of flushed/climb;
// jump: Backed Up's hop; trip, slip, down: poofighter's fall, slip and stun, turned right over; boost: poofighter's jet; accident: Backed Up's worry and strain.
// Everything is written as if he faced right (+x = the way he faces) in the model's own units, y up from the ground; `mirror` turns it round.
// A pose fills two rigs: `q`, where every number should come to rest (it goes there on a spring), and `a`, what moves on top (steps, breath, kicks).
import { TRUNK } from './heads.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, RAD = PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* p pelvis, c chest, h head: middles. tilt: the bum looks down (-) or up (+). yr yb yh: rump, chest, face turned in depth (0 = to us, 90 = where he faces).
   bow: how far the front of him is turned to the ground (0 upright, PI/2 bent double). puff: air in the cheeks of his face. tup: the tail held up out of the way.
   n / f: the hand and foot nearer to us / further away (x y z, a = toes' turn, p = toes' pitch). nw nX nY nZ: that hand is held against the head instead, in head radii.
   oy: the whole of him off the ground. roll: the whole of him turned in the picture about his middle, + = head over heels forward; whatever is lowest then lies on the ground. side: which way he faces, -1..1. t0..t11: the trunk. */
export const KEYS = ('px py tilt cx cy hx hy ha hp hsx hsy yr yb yh nfx nfy nfz nfa nfp ffx ffy ffz ffa ffp nhx nhy nhz fhx fhy fhz nw nX nY nZ fw fX fY fZ ' +
  'bow puff tup ear cheek fat red lx ly brow sweat shake oy sink roll side t0 t1 t2 t3 t4 t5 t6 t7 t8 t9 t10 t11').split(' ');
const NEG = ['px', 'cx', 'hx', 'ha', 'yr', 'yb', 'yh', 'nfx', 'nfa', 'ffx', 'ffa', 'nhx', 'fhx', 'nX', 'fX', 'ear', 'lx', 'roll', 'side', 't0', 't3', 't6', 't9'];
const PAIR = [['nfx', 'ffx'], ['nfy', 'ffy'], ['nfz', 'ffz'], ['nfa', 'ffa'], ['nfp', 'ffp'], ['nhx', 'fhx'], ['nhy', 'fhy'], ['nhz', 'fhz'], ['nw', 'fw'], ['nX', 'fX'], ['nY', 'fY'], ['nZ', 'fZ']];
export function mirror(r) { for (const k of NEG) r[k] = -r[k]; for (const [a, b] of PAIR) { const v = r[a]; r[a] = r[b]; r[b] = v; } }

export const blank = () => Object.fromEntries(KEYS.map((k) => [k, 0]));
const q = blank(), a = blank();
/** What a pose cannot put in numbers: faces, how stiff the springs are, whether steam or flies are about him. */
const M = { eyes: 'open', mouth: 'smile', w: 21, z: 0.62, flies: false, steam: false, blink: true };
let D = null;      // this figure's measurements

const set = (o) => Object.assign(q, o), meta = (o) => Object.assign(M, o);
const trunk = (name) => { const t = TRUNK[name]; for (let i = 0; i < 12; i++) q['t' + i] = t[i]; };
const pelvis = (x, y, tilt) => { q.px = x * D.W; q.py = D.rr * 0.8 + y * (D.H - 1.6 * D.rr); if (tilt !== undefined) q.tilt = tilt; };
const chest = (x, y) => { q.cx = x * D.W; q.cy = Math.max(D.cr + y * (D.H - 2 * D.cr) * 0.9, D.cr * 0.95); };
const head = (x, y, ha = 0, hp = 0) => { q.hx = x * D.W; q.hy = D.hr + y * (D.H - 2 * D.hr); q.ha = ha; q.hp = hp; };
const yaw = (rump, body, face) => { q.yr = rump * RAD; q.yb = body * RAD; q.yh = face * RAD; };
const feet = (nx, ny, fx, fy) => { q.nfx = nx * D.W; q.nfy = ny * D.H; q.ffx = fx * D.W; q.ffy = fy * D.H; };
const toes = (na, np, fa, fp) => { q.nfa = na; q.nfp = np; q.ffa = fa; q.ffp = fp; };
const hands = (nx, ny, fx, fy) => { q.nhx = nx * D.W; q.nhy = ny * D.H; q.fhx = fx * D.W; q.fhy = fy * D.H; };
const onHead = (nw, nX, nY, nZ, fw, fX, fY, fZ) => { set({ nw, nX, nY, nZ, fw, fX, fY, fZ }); };

/** Standing about, the way every pose starts out. */
function stand() {
  for (const k of KEYS) { q[k] = 0; a[k] = 0; }
  pelvis(0, 0.34, -0.25); chest(0.07, 0.3); head(0.12, 1); yaw(72, 34, 24); feet(-0.16, 0, 0.2, 0); toes(0.75, 0, 0.95, 0); hands(-0.12, 0.3, 0.36, 0.3);
  set({ nfz: D.rr * 0.42, ffz: -D.rr * 0.42, nhz: Math.max(D.cr * 0.9 + 3, D.rr * 1.06 + 1), fhz: D.cr * 0.45 + 2, hsx: 1, hsy: 1, cheek: 1, fat: 1, lx: 0.25, side: 1 });
  onHead(0, 0.1, -0.6, 1.1, 0, 0.5, -0.6, 0.95); trunk('rest');
  meta({ eyes: 'open', mouth: 'smile', w: 21, z: 0.62, flies: false, steam: false, blink: true });
}
const breathe = (T, n = 1) => { const b = S(T * 3.2); a.cy = b * 0.9 * n; a.hy = b * 1.3 * n; a.fat = b * 0.012 * n; a.cheek = -b * 0.01; a.ear = 0.04 * S(T * 2.1); };

/** Facing us: the numbers most of the standing ones start from. */
function boxed(look) {
  yaw(16 + 10 * look, 8 + 16 * look, 40 * look); pelvis(0, 0.34, -0.15); chest(0.01 + 0.02 * look, 0.31); head(0.02 + 0.06 * look, 1, 0.03 * look); feet(-0.20, 0, 0.20, 0); toes(-0.45, 0, 0.5, 0);
  hands(-0.40, 0.27, 0.42, 0.27); q.nhz = q.fhz = D.cr * 0.5 + 3; q.nfz = q.ffz = 2; set({ side: 0, lx: look * 0.9 }); trunk('rest');
}

/** Two feet going round, t in beats: the nearer one strikes at 0, the other at a half. reach, lift: how far and how high (of his size); stay: the part of a beat a foot is down.
    While it is down it goes back at one speed: the floor's. Everything lands in `a`: no spring may smear it. -> p: the angle, dip: 1 when the weight is on a leg, twice a beat */
function legs(t, reach, lift, stay) {
  t += 0.035; const one = (n, u) => {       // 0.035: what the follow-up of `a` loses, about 18 ms
    u -= Math.floor(u); let x, y = 0, p = 0; if (u < stay) x = 1 - 2 * u / stay; else { const v = (u - stay) / (1 - stay), m = v * v * (3 - 2 * v), sp = 2 * (1 - stay) / stay; x = -1 + 2 * m - sp * v * (1 - v) * (1 - 2 * v) * 0.55; y = S(PI * v) ** 1.15 * (1.15 - 0.35 * v); p = 1.25 * S(PI * Math.min(1, v * 1.25)) - 0.50 * S(PI * clamp((v - 0.55) / 0.45, 0, 1)); }
    a[n + 'fx'] = x * reach * D.W; a[n + 'fy'] = y * lift * D.H; a[n + 'fp'] = p * Math.min(1, reach * 3 + 0.35); };
  one('n', t); one('f', t + 0.5); return { p: t * 2 * PI, dip: 0.5 + 0.5 * K(4 * PI * (t - stay * 0.5)) - 0.5 };
}

const POSE = {
  idle(t, T, f) { boxed(f.look); breathe(T); a.px = S(T * 1.6) * D.W * 0.012; a.hx = S(T * 1.6 + 0.6) * D.W * 0.02; },
  cheer(t, T) {
    const w = 8.4, s = S(t * w), c = Math.abs(S(t * w)), land = 1 - ease(c * 2.2);
    pelvis(0, 0.36); chest(0.06, 0.34); head(0.10, 1.03, 0); yaw(66, 22, 6); feet(-0.24, 0, 0.28, 0); toes(0.2, 0, 0.9, 0); hands(-0.46, 1.02, 0.60, 1.02);
    a.oy = c * D.H * 0.17; const sd = Math.sign(s) || 1, h = c * sd;
    a.nfy = Math.max(0, h) * D.H * 0.10; a.ffy = Math.max(0, -h) * D.H * 0.10; a.nfp = Math.max(0, h) * 0.7; a.ffp = Math.max(0, -h) * 0.7; a.nfx = -Math.max(0, h) * D.W * 0.10; a.ffx = Math.max(0, -h) * D.W * 0.1;
    a.py = -land * D.H * 0.055; a.cy = -land * D.H * 0.07; a.hy = -land * D.H * 0.09; a.hsx = land * 0.06; a.hsy = -land * 0.05; a.cheek = land * 0.12; a.fat = land * 0.03;
    a.ha = h * 0.20; a.hx = h * D.W * 0.06; a.nhy = h * D.H * 0.14; a.fhy = -h * D.H * 0.14; a.nhx = -c * 3; a.fhx = c * 3; a.ear = h * 0.3;
    if (D.wing) hands(-0.62, 0.86, 0.74, 0.86);
    trunk('up'); meta({ eyes: 'happy', mouth: 'grin', w: 26, z: 0.5 });
  },
  /* poseT is in beats: the nearer foot strikes on the beat, the other half way. */
  run(t, T, f) {
    const g = f.full, w = legs(t, 0.56, 0.32, 0.34), c = K(w.p), s2 = S(2 * w.p - 0.7), late = K(2 * w.p - 2.5);
    pelvis(-0.02, 0.36, -0.12); chest(0.13, 0.33); head(0.29, 0.97, 0.13); yaw(80, 62, 30); feet(-0.03, 0, 0.03, 0); toes(1.35, 0, 1.45, 0); q.bow = 0.16; q.nfz = D.rr * 0.40; q.ffz = -D.rr * 0.40; q.nhz = D.rr * 1.0 + 3; q.fhz = -D.cr * 0.3;
    const reach = D.wing ? 0.44 : 0.54; hands(0.10, 0.35, 0.20, 0.38); a.nhx = -c * reach * D.W; a.fhx = c * reach * D.W; a.nhy = (0.09 * -c + 0.05 * c * c) * D.H; a.fhy = (0.09 * c + 0.05 * c * c) * D.H;
    a.py = -w.dip * D.H * 0.055; a.cy = -w.dip * D.H * 0.06; a.hy = late * D.H * 0.034; a.hx = s2 * D.W * 0.018; a.ha = -late * 0.035; a.yb = c * 0.26; a.yr = -c * 0.20; a.hsy = -late * 0.022; a.hsx = late * 0.018;
    a.cheek = 0.07 * K(2 * w.p - 1.9); a.fat = 0.022 * K(2 * w.p - 1.5); set({ ear: 0.45, lx: 0.5 + 0.2 * f.look, tup: 0.25 }); trunk('back');
    if (f.look < -0.3) { const e = clamp(-f.look, 0, 1); q.yh = -0.95 * e; q.ha -= 0.10 * e; q.lx = -0.7 * e; }      // a look over the shoulder
    if (g > 0.55) { const e = ease((g - 0.55) / 0.35); q.nhx = mix(q.nhx, -D.W * 0.30, e); q.nhy = mix(q.nhy, q.py - D.rr * 0.1, e); q.nhz = mix(q.nhz, -D.rr * 0.1, e); a.nhx *= 1 - 0.85 * e; a.nhy *= 1 - 0.8 * e; q.cx -= 0.08 * D.W * e; q.hx -= 0.08 * D.W * e; q.tilt = mix(q.tilt, 0.10, e); }      // one hand keeps it shut
    meta({ eyes: 'open', mouth: 'grin', w: 26, z: 0.7 });
  },
  /* On the line: jogging on the spot, on the beat. */
  wait(t, T, f) {
    const w = legs(t, 0.05, 0.17, 0.50), c = K(w.p), late = K(2 * w.p - 2.3); pelvis(0, 0.34, -0.2); chest(0.07, 0.33); head(0.15, 0.98, 0.04); yaw(66, 44, 20); q.nfx = -D.W * 0.13; q.ffx = D.W * 0.17; toes(0.95, 0, 1.1, 0); hands(-0.04, 0.29, 0.42, 0.31); q.nhz = D.rr + 3;
    a.nhy = -c * D.H * 0.09; a.fhy = c * D.H * 0.09; a.nhx = -c * D.W * 0.05; a.fhx = c * D.W * 0.05; a.py = -w.dip * D.H * 0.03; a.cy = -w.dip * D.H * 0.035; a.hy = late * D.H * 0.024; a.px = c * D.W * 0.03; a.hx = -c * D.W * 0.02; a.ha = -c * 0.05; a.yb = c * 0.12; a.cheek = 0.05 * K(2 * w.p - 1.9);
    set({ ear: 0.1, lx: 0.4 + 0.5 * Math.max(-1, f.look), ly: Number.isFinite(f.lookY) ? f.lookY : 0 }); if (f.lookY < 0) q.hp = f.lookY * 0.3; trunk('rest'); meta({ eyes: 'open', mouth: 'grin', w: 24, z: 0.7 });
  },
  /* t: 0..1 across it: a crouch, both arms up, knees to the chest, feet first. */
  jump(t, T, f) {
    t = clamp(t, 0, 1); const cr = 1 - ease(t / 0.13), up = ease((t - 0.06) / 0.14) * (1 - ease((t - 0.30) / 0.2)), tuck = ease((t - 0.20) / 0.2) * (1 - ease((t - 0.68) / 0.18)), out = ease((t - 0.70) / 0.18), sit = ease((t - 0.92) / 0.08), k = S(T * 24);
    pelvis(-0.02, 0.36 - 0.20 * cr - 0.10 * sit, -0.15 + 0.25 * tuck); chest(0.12, 0.35 - 0.16 * cr - 0.08 * sit); head(0.24, 1 - 0.20 * cr + 0.04 * up - 0.08 * sit, 0.08 + 0.10 * tuck, -0.08 * up); yaw(80, 58, 28);
    feet(-0.26 - 0.18 * up + 0.24 * tuck + 0.10 * out, 0.27 * tuck, 0.20 + 0.14 * up + 0.12 * tuck + 0.08 * out, 0.30 * tuck); toes(1.3, 0.9 * up - 0.45 * out * (1 - sit), 1.4, 0.4 * up - 0.45 * out * (1 - sit));
    q.nhx = -D.W * mix(mix(0.30, 0.42, up), 0.34, cr); q.fhx = D.W * mix(0.60, 0.26, cr); q.nhy = D.H * mix(mix(0.62, 0.92, up), 0.16, cr); q.fhy = D.H * mix(mix(0.72, 0.96, up), 0.18, cr); q.nhz = D.rr + 3; a.nhy = k * D.H * 0.03 * tuck; a.fhy = -a.nhy; if (D.wing) { a.nhy *= 3; a.fhy = a.nhy; }
    set({ hsx: 1 + 0.07 * cr - 0.04 * up + 0.05 * sit, hsy: 1 - 0.07 * cr + 0.06 * up - 0.05 * sit, ear: 0.6 * up - 0.5 * out, cheek: 1.03 }); trunk(up > 0.3 || tuck > 0.4 ? 'up' : 'back');
    meta({ w: 38, z: 0.68, eyes: tuck > 0.4 ? 'happy' : 'open', mouth: cr > 0.5 ? 'grit' : 'grin', blink: false });
  },
  /* 0..1: a foot is caught, the rest of him goes on. */
  trip(t, T) {
    t = clamp(t, 0, 1); const e = ease(t / 0.85), k = S(T * 34); pelvis(0, 0.36, 0.05); chest(0.12, 0.36); head(0.24, 1.0, 0.05 - 0.35 * e, -0.1); yaw(82, 60, 26); q.roll = 0.15 + 1.55 * e;
    feet(-0.34, 0.10 * e, 0.02 - 0.16 * e, 0.24 * e); toes(1.3, 0.9 * e, 1.4, 1.2 * e); hands(0.52, 0.74 + 0.28 * e, 0.60, 0.70 + 0.32 * e); q.nhz = D.rr + 3; a.nfx = k * D.W * 0.10 * e; a.ffx = -a.nfx; a.nhy = k * D.H * 0.07; a.fhy = -a.nhy; a.nhx = K(T * 34) * D.W * 0.07; a.fhx = -a.nhx;
    set({ ear: -0.5 - 0.3 * e, brow: -0.5, sweat: 0.4 * e, hsy: 1 + 0.04 * e }); trunk('up'); meta({ w: 34, z: 0.75, eyes: 'wide', mouth: 'yell', blink: false });
  },
  /* 0..1: the feet have gone on ahead. */
  slip(t, T) {
    t = clamp(t, 0, 1); const e = ease(t / 0.8), k = S(T * 36); pelvis(0, 0.36, -0.1); chest(0.02, 0.36); head(0.04, 1.0, 0.10 + 0.30 * e, 0.05); yaw(76, 48, 20); q.roll = -1.52 * e;
    feet(0.10 + 0.40 * e, 0.06 + 0.12 * e, 0.24 + 0.38 * e, 0.02 + 0.26 * e); toes(1.3, -0.6 * e, 1.4, -0.5 * e); hands(-0.40, 0.84, 0.60, 0.92); q.nhz = D.rr + 3; a.nfy = k * D.H * 0.05; a.ffy = -k * D.H * 0.05; a.nhy = k * D.H * 0.10; a.fhy = -a.nhy; a.nhx = K(T * 36) * D.W * 0.10; a.fhx = a.nhx;
    set({ ear: 0.7, brow: -0.6, hsy: 1 + 0.05 * S(e * PI) }); trunk('up'); meta({ w: 34, z: 0.75, eyes: 'wide', mouth: e > 0.85 ? 'grit' : 'yell', blink: false });
  },
  /* Flat: on his front after a trip, bum in the air; on his back after a slip, feet in the air. */
  down(t, T, f) {
    const back = f.from === 'slip', s = S(T * 5), tw = Math.max(0, S(T * 3.1)) ** 6 * S(T * 38); pelvis(0, 0.36, back ? -0.1 : 0.35); yaw(80, 58, 22);
    if (back) { q.roll = -1.52; chest(0.02, 0.36); head(0.05, 1.0, 0.40 + 0.04 * s, 0.05); feet(0.44, 0.22, 0.60, 0.34); toes(1.3, -0.5, 1.4, -0.4); hands(-0.12, 0.98, 0.52, 0.86); a.nfy = tw * 2.5; a.ffx = 2 * s; }
    else { q.roll = 1.55; chest(0.08, 0.34); head(0.12, 1.0, -0.42 + 0.04 * s, 0.05); feet(-0.18, 0.02, 0.02, 0.05); toes(1.3, 1.3, 1.4, 1.2); hands(0.30, 1.06, 0.24, 0.86); a.nfx = tw * 3; a.cheek = tw * 0.06; }
    q.nhz = D.rr + 3; set({ ear: -0.7, cheek: 1.05 }); a.ha = 0.05 * S(T * 5); trunk('droop'); meta({ w: 26, z: 0.6, eyes: 'dizzy', mouth: 'tongue', blink: false });
  },
  /* 0..1: hands down, bum first, then the rest, and a shake of the head. */
  getup(t, T) {
    t = clamp(t, 0, 1); const e = ease(t / 0.62), h = S(e * PI), sh = ease((t - 0.45) / 0.2) * (1 - ease((t - 0.85) / 0.15)); pelvis(-0.04, mix(0.24, 0.35, e), 0.3 * h); chest(0.14 + 0.14 * h, mix(0.20, 0.33, e)); head(0.24 + 0.14 * h, 0.97 - 0.22 * h, 0.10 + 0.2 * h, 0.05); yaw(80, 60, 26);
    feet(-0.24, 0, 0.18, 0); toes(1.3, 0, 1.4, 0); hands(mix(0.36, 0.10, e), mix(0.05, 0.40, e), mix(0.52, 0.24, e), mix(0.05, 0.40, e)); q.nhz = D.rr + 3; q.bow = 0.16 + 0.4 * h; a.yh = S(T * 40) * 0.4 * sh; a.ha = K(T * 40) * 0.05 * sh; set({ ear: -0.3, red: 0.35 * e, brow: 0.2 }); trunk('rest');
    meta({ w: 24, z: 0.72, eyes: t < 0.35 ? 'dizzy' : 'angry', mouth: 'grit', blink: false });
  },
  /* The bum is the engine: flat out on it, arms ahead, cheeks flapping in the blast. */
  boost(t, T) {
    const k = S(T * 62), j = S(T * 9), r = 1.18; pelvis(0, 0.36, -0.95); chest(0.05, 0.36); head(0.10, 1.0, -0.52, -0.12); yaw(84, 60, 24); q.roll = r; feet(-0.34, 0.02, -0.12, 0.10); toes(1.3, 1.3, 1.4, 1.3); hands(0.34, 1.12, 0.20, 1.20); q.nhz = D.cr + 3; if (D.wing) hands(-0.45, 0.72, 0.60, 0.95);
    a.roll = 0.05 * j; a.nfx = S(T * 31) * D.W * 0.07; a.ffx = -a.nfx; a.cheek = k * 0.13; a.fat = k * 0.012; a.hx = S(T * 57) * 0.7; a.hy = k * 0.6; a.ear = S(T * 40) * 0.12; a.nhx = S(T * 21) * 1.5; if (D.wing) { a.nhy = S(T * 34) * D.H * 0.12; a.fhy = -a.nhy; }
    set({ cheek: 1.26, tup: 1, ear: 1.05, hsx: 0.96, hsy: 1.05, red: 0.15, lx: 0.6 }); trunk('back'); meta({ w: 26, z: 0.62, eyes: 'manic', mouth: 'grin', blink: false });
  },
  /* poseT in beats, two blows a beat, each landing on it. */
  knock(t, T) {
    const u = (t * 2) % 1, n = Math.floor(t * 2) & 1, hit = u < 0.55 ? 1 - ease(u / 0.5) : ease((u - 0.62) / 0.36) ** 2, b = Math.exp(-u * 7), jig = S(t * PI * 2); pelvis(-0.02, 0.29, -0.1); chest(0.10, 0.30); head(0.18, 0.96, 0.05, -0.10); yaw(80, 62, 40); feet(-0.02, 0, 0.12, 0); toes(1.0, 0, 1.6, 0); q.nfz = D.rr * 0.2; q.ffz = -D.rr * 0.2;
    const X = mix(0.26, 0.66, hit), Y = mix(0.98, 0.80, hit), o = [0.22, 0.86]; if (n) hands(o[0], o[1], X, Y); else hands(X, Y, o[0] + 0.14, o[1]); q.nhz = D.rr + 3; q.fhz = D.cr * 0.2; a.hx = b * D.W * 0.035; a.cx = b * D.W * 0.03; a.px = jig * D.W * 0.025; a.py = -Math.abs(jig) * D.H * 0.02; a.ha = b * 0.07; a.cheek = b * 0.08;
    set({ ear: -0.4, brow: -0.7, sweat: 0.8, shake: 0.3, lx: 0.8, ly: -0.3, red: 0.3 }); trunk('up'); meta({ w: 40, z: 0.8, eyes: 'wide', mouth: 'yell', blink: false });
  },
  /* 0..1: crossed legs and a dance until .45; then it happens: a stare, bliss, and shame. */
  accident(t, T) {
    const go = ease((t - 0.44) / 0.07), bliss = ease((t - 0.52) / 0.10), sad = ease((t - 0.80) / 0.12), w = 1 - go, j = S(T * 21) * w, h = Math.abs(S(T * 10.5)) * w; boxed(0.15); pelvis(0, mix(0.26, 0.24, go), mix(0.1, -0.35, go)); chest(0.02, mix(0.26, 0.24, go)); head(0.04, mix(0.94, 0.90, bliss) - 0.10 * sad, 0.02 + 0.10 * sad, mix(0.02, -0.12, bliss) + 0.30 * sad); yaw(mix(24, 34, go), 14, 10);
    feet(mix(0.12, -0.26, go), 0, mix(-0.12, 0.26, go), 0); toes(mix(0.3, -0.4, go), 0, mix(-0.3, 0.5, go), 0); q.nfz = mix(D.rr * 0.55, 2, go); q.ffz = mix(-D.rr * 0.1, 2, go);      // crossed, the nearer one in front
    q.nhx = mix(-D.W * 0.05, -D.W * 0.36, bliss); q.fhx = mix(D.W * 0.09, D.W * 0.36, bliss); q.nhy = mix(q.py - D.rr * 0.35, D.H * 0.12, bliss); q.fhy = q.nhy; q.nhz = q.fhz = mix(D.rr * 1.25 + 3, D.rr * 0.5, bliss);
    a.px = j * D.W * 0.055; a.hx = -j * D.W * 0.05; a.ha = j * 0.10; a.yr = j * 0.25; a.nfy = Math.max(0, j) * D.H * 0.05; a.ffy = Math.max(0, -j) * D.H * 0.05; a.py = -h * 2; a.hy = -h * 1.5; a.cheek = go * (1 - sad) * S(T * 50) * 0.05;
    set({ side: 0.15, shake: 0.9 * w + 0.5 * go * (1 - bliss), sweat: 1.1 * w, red: 0.55 * w + 0.75 * sad, puff: 0.8 * w, cheek: 1 + 0.08 * w, ear: -0.4 * w - 0.9 * sad, lx: 0.6 * sad, ly: 0.9 * sad, brow: -0.6 }); trunk(sad > 0.5 || w > 0.5 ? 'curl' : 'droop');
    meta({ w: go > 0.5 ? 15 : 26, z: 0.7, eyes: t < 0.45 ? (T % 1.1 < 0.6 ? 'squeeze' : 'bulge') : t < 0.54 ? 'bulge' : t < 0.80 ? 'relief' : 'sad', mouth: t < 0.45 ? 'puff' : t < 0.56 ? 'o' : t < 0.80 ? 'wobble' : 'frown', blink: false });
  },
  /* On the throne, in seconds: down, a push, bliss, and swinging feet. */
  squat(t, T) {
    const c = t % 5, p = ease((c - 0.25) / 0.3) * (1 - ease((c - 1.15) / 0.25)), w = S(T * 55) * p, s = S(T * 3.2) * (1 - p); boxed(0); breathe(T); pelvis(0, 0.30, -0.3); chest(0.0, 0.32 - 0.05 * p); head(0.01, 0.97 - 0.07 * p, 0.03 * s, 0.05 * p); yaw(6, 0, 4); feet(-0.21, 0.07, 0.21, 0.07); toes(-0.35, -0.3, 0.35, -0.3); q.nfz = q.ffz = D.rr * 1.1;
    hands(-0.24, 0.32, 0.24, 0.32); q.nhz = q.fhz = D.rr * 1.2 + 2; q.bow = 0.15 + 0.2 * p; a.nfy = s * D.H * 0.03; a.ffy = -a.nfy; a.hx = w * 0.9; a.hy = -w * 0.7; a.cheek = w * 0.04; set({ puff: p, red: 0.8 * p, sweat: 0.7 * p, shake: 1.1 * p, ear: 0.3 - 0.5 * p, side: 0 }); trunk(p > 0.4 ? 'up' : 'rest'); meta({ w: 22, z: 0.7, eyes: p > 0.3 ? 'squeeze' : 'relief', mouth: p > 0.3 ? 'puff' : 'grin', blink: false, steam: p > 0.8 });
  },
  /* First the arms, then the back view: a win is no use if nobody is annoyed by it. */
  win(t, T, f) {
    const c = t % 4.2; if (c < 2.25) { POSE.cheer(c, T); q.yr *= 0.4; q.side = 0; return; }
    const v = c - 2.25, w = S(v * 15), e = ease(v / 0.25); boxed(0); pelvis(0, 0.24, 0.05); chest(0.02, 0.28); head(0.05, 0.94, 0.05); yaw(180, 150, 24); q.bow = 0.35; feet(0.24, 0, -0.24, 0); toes(PI + 0.7, 0, PI - 0.7, 0);
    q.nhx = D.W * 0.40; q.nhy = q.py + D.rr * 0.2; q.fhx = -q.nhx; q.fhy = q.nhy; q.nhz = q.fhz = D.rr * 0.5; set({ side: 0, tup: D.id === 'cow' || D.id === 'elephant' ? 0.55 : 1, lx: 0, ly: 0.1, cheek: 1.08 }); a.px = w * D.W * 0.075 * e; a.cx = w * D.W * 0.02 * e; a.yr = w * 0.28 * e; a.cheek = S(v * 30) * 0.05; a.hx = -w * D.W * 0.02;
    trunk('up'); meta({ eyes: 'smug', mouth: 'tongue', w: 24, z: 0.6, blink: false });
  },
  lose(t, T) {
    const s = S(T * 1.5); boxed(0); breathe(T, 1.6); pelvis(0, 0.20, -0.1); chest(0.02, 0.14); head(0.03, 0.70, 0.12, 0.16); yaw(14, 6, 6); feet(-0.24, 0, 0.24, 0); hands(-0.34, 0, 0.38, 0); q.nhz = q.fhz = D.rr * 0.7; q.bow = 0.35; set({ ear: -0.9, lx: 0.1, ly: 0.8, brow: -0.6 });
    a.nhx = s * D.W * 0.03; a.fhx = s * D.W * 0.03; a.hx = s * D.W * 0.015; a.ha = s * 0.04; trunk('droop'); meta({ eyes: 'sad', mouth: 'frown', w: 11, z: 0.7 });
  },
};
const FACED = new Set(['idle', 'run', 'wait']);              // these wear the mood they are told
const MOOD = { angry: ['angry', 'grit'], happy: ['open', 'grin'], smug: ['smug', 'smug'], sad: ['sad', 'frown'], scared: ['wide', 'wobble'], manic: ['manic', 'grin'] };

/** Into a lane change, over whatever he is doing. l: -1 away from us .. 1 toward us: he turns that way, sets his feet against it and throws his arms out. */
function leaning(l) { const e = Math.abs(l); q.yr -= 0.50 * l; q.yb -= 0.65 * l; q.yh -= 0.55 * l; q.roll += 0.13 * l; q.cx -= 0.07 * D.W * e; q.hx -= 0.09 * D.W * e; q.py -= 0.05 * D.H * e; q.cy -= 0.05 * D.H * e; q.hy -= 0.05 * D.H * e; q.nhy += 0.22 * D.H * e; q.fhy += 0.22 * D.H * e; q.nhx -= 0.14 * D.W * e; q.fhx += 0.14 * D.W * e; q.ear += 0.3 * l; if (M.blink) M.mouth = 'o'; }
/** The gut is full, g: 0..1, over whatever he is doing: round, red, cheeks puffed, and nothing holds still. */
function bursting(g, T, pose) {
  const w = S(T * 27), v = S(T * 33 + 1); q.fat *= 1 + 0.15 * g; q.cheek *= 1 + 0.20 * g; q.puff = Math.max(q.puff, g); q.red = Math.max(q.red, 0.75 * g * g); q.sweat = Math.max(q.sweat, 0.8 * g * g); q.hsx *= 1 + 0.05 * g; a.fat += 0.03 * w * g; a.cheek += 0.06 * v * g; a.hx += v * 0.9 * g; a.px += w * 0.9 * g; a.ha += w * 0.025 * g; a.puff += 0.12 * w * g;
  if (FACED.has(pose)) { if (g > 0.3) M.mouth = 'puff'; if (g > 0.75) { M.eyes = T % 1.6 < 1.05 ? 'bulge' : 'squeeze'; M.blink = false; M.steam = true; } else if (g > 0.4 && M.eyes === 'open') M.eyes = 'wide'; }
}

/** f: { pose, poseT, from (the pose before this one), look (-1..1 of the picture), lookY, mood, lean, full, i }, d: the figure's measurements. Returns { q, a, M }, reused.
    Every pose is written for somebody who faces right; `face` -1 mirrors it, so `look` is turned round here to stay the picture's. */
export function strike(f, d, T, face = 1) {
  D = d; stand(); F.pose = f.pose; F.from = f.from; F.look = clamp(num(f.look, 0.35 * face), -1, 1) * face; F.lookY = f.lookY; F.full = clamp(num(f.full), 0, 1);
  (Object.hasOwn(POSE, f.pose) ? POSE[f.pose] : POSE.idle)(Math.max(0, num(f.poseT)), T, F);
  if (FACED.has(f.pose) && Object.hasOwn(MOOD, f.mood)) [M.eyes, M.mouth] = MOOD[f.mood];
  const l = clamp(num(f.lean), -1, 1); if (l) leaning(l); if (F.full > 0.02) bursting(F.full, T, f.pose);
  if (M.blink && (M.eyes === 'open' || M.eyes === 'angry') && (T * 0.31 + num(f.i) * 0.37) % 1 < 0.035) M.eyes = 'blink';
  return RIG;
}
const RIG = { q, a, M }, F = {};
export const POSES = Object.keys(POSE);
