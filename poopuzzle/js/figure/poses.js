// What the body does in every pose, as numbers. The idea is poofighter/js/art/poses.js; the numbers and the springs come from Poo Golf; the poses here are Backed Up's.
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
   oy: the whole of him off the ground. sink: how far his seat may go below where it would touch the floor (over an edge). side: which way he faces, -1..1. t0..t11: the trunk. */
export const KEYS = ('px py tilt cx cy hx hy ha hp hsx hsy yr yb yh nfx nfy nfz nfa nfp ffx ffy ffz ffa ffp nhx nhy nhz fhx fhy fhz nw nX nY nZ fw fX fY fZ ' +
  'bow puff tup ear cheek fat red lx ly brow sweat shake oy sink side t0 t1 t2 t3 t4 t5 t6 t7 t8 t9 t10 t11').split(' ');
const NEG = ['px', 'cx', 'hx', 'ha', 'yr', 'yb', 'yh', 'nfx', 'nfa', 'ffx', 'ffa', 'nhx', 'fhx', 'nX', 'fX', 'ear', 'lx', 'side', 't0', 't3', 't6', 't9'];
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

/** Back to us, squatting on an edge with the seat out over it: `perch` and `push`. d: how much lower (the effort). */
function squat(d) {
  const y = D.rr * (0.62 - 0.16 * d), goose = D.id === 'goose', bird = D.wing; q.px = 0; q.py = y; q.sink = D.rr * 0.7; q.tilt = -0.34 - 0.16 * d; yaw(180, 172, 34); q.bow = 0.28 + 0.12 * d;
  q.cx = D.W * 0.015; q.cy = y + D.rr * 0.62 + D.cr * (0.78 - 0.14 * d); q.hx = D.W * 0.05; q.hy = q.cy + D.hr * (0.92 - 0.12 * d) + D.cr * 0.42 + (goose ? D.H * 0.10 : 0); q.ha = 0.05; q.hp = 0.20;
  const w = Math.max(D.rr * 1.12, D.W * 0.30); q.nfx = w; q.ffx = -w; q.nfy = q.ffy = 0; q.nfz = q.ffz = -D.rr * 0.15; toes(PI + 0.75, 0, PI - 0.75, 0);
  q.nhx = w + D.rr * (bird ? 0.75 : 0.58); q.fhx = -q.nhx; q.nhy = q.fhy = bird ? D.rr * 0.35 : 0; q.nhz = q.fhz = D.rr * 0.35; set({ side: 0, tup: D.id === 'cow' || D.id === 'elephant' ? 0.55 : 0.9, lx: 0.15, ly: 0.9, ear: 0.1 }); trunk('back');
}
/** Facing us in his box: the numbers most of the others start from. */
function boxed(look) {
  yaw(16 + 10 * look, 8 + 16 * look, 40 * look); pelvis(0, 0.34, -0.15); chest(0.01 + 0.02 * look, 0.31); head(0.02 + 0.06 * look, 1, 0.03 * look); feet(-0.20, 0, 0.20, 0); toes(-0.45, 0, 0.5, 0);
  hands(-0.40, 0.27, 0.42, 0.27); q.nhz = q.fhz = D.cr * 0.5 + 3; q.nfz = q.ffz = 2; set({ side: 0, lx: look * 0.9 }); trunk('rest');
}

const POSE = {
  idle(t, T, f) { boxed(f.look); breathe(T); a.px = S(T * 1.6) * D.W * 0.012; a.hx = S(T * 1.6 + 0.6) * D.W * 0.02; },
  /* Watching the wells. f.look: which way, -1 the left of the picture .. 1 the right */
  box(t, T, f) {
    boxed(f.look); breathe(T); a.px = S(T * 1.5) * D.W * 0.014; a.cx = S(T * 1.5 + 0.3) * D.W * 0.016; a.hx = S(T * 1.5 + 0.6) * D.W * 0.022; a.ha = S(T * 1.5 + 1) * 0.02; q.ly = 0.25 + 0.25 * S(T * 0.9);
    const itch = (t % 8.5) - 6.4; if (itch > 0 && itch < 1.3) { q.nhx = -D.W * 0.42; q.nhy = q.py - D.rr * 0.2 + S(T * 17) * 2.2; q.nhz = -D.rr * 0.3; a.px += S(T * 17) * 0.7; meta({ eyes: 'relief', blink: false }); }      // now and then: an itch, behind
  },
  /* The stack is high: biting his nails, knees together. */
  worry(t, T, f) {
    boxed(f.look); const s = S(T * 23), g = S(T * 2.2);
    pelvis(0, 0.26, -0.15); chest(0.01, 0.24); head(0.02 + 0.03 * f.look, 0.92, 0.04 * g, 0.05); feet(-0.11, 0, 0.11, 0); toes(0.5, 0, -0.5, 0);
    onHead(1, -0.24, -0.70, 1.06, 1, 0.24, -0.70, 1.06); set({ shake: 0.55, ear: -0.55, brow: -0.8, sweat: 0.55, ly: -0.2, hsy: 0.98 }); a.nY = s * 0.03; a.fY = -s * 0.03; a.hy = s * 0.5; a.lx = 0.5 * Math.sign(S(T * 3.1)); if (Number.isFinite(f.lookY)) { const v = clamp(f.lookY, -1, 1); q.ly = v; q.hp = 0.05 + 0.34 * v; if (v < 0) { q.hy -= v * D.hr * 0.06; a.lx *= 1 + v; } } trunk('curl');
    meta({ eyes: 'wide', mouth: 'wobble', w: 20, z: 0.6, blink: false });
  },
  /* An attack is leaving: half round, down on his haunches, red to the ears, and then the look on his face. */
  strain(t, T, f) {
    const p = ease(t / 0.45), done = ease((t - 0.95) / 0.35), w = S(T * 57), j = p * p * (1 - done), s = f.look > 0.05 ? 1 : -1;      // the bum toward the well it is meant for: away from where he looks
    pelvis(-0.02, 0.05 + 0.08 * (1 - p), -0.05); chest(0.05, 0.16 + 0.06 * done); head(0.09, 0.80 + 0.10 * done, 0.05, 0.05); yaw(112, 62, 10); feet(-0.12, 0, 0.26, 0); toes(0.8, 0, 1.0, 0); q.nfz = D.rr * 0.5; q.ffz = -D.rr * 0.4;
    q.nhx = D.W * 0.06; q.nhy = D.H * 0.17; q.fhx = D.W * 0.38; q.fhy = D.H * 0.17; q.nhz = D.rr * 0.95 + 3; q.bow = 0.30; set({ side: 1, puff: p * (1 - done), red: 0.85 * p * (1 - 0.7 * done), sweat: 1.0 * j, shake: 1.5 * j, cheek: 1 + 0.12 * p, tup: 0.8, ear: 0.6, lx: 0.1, ly: 0, hsx: 1 + 0.05 * j });
    a.cheek = w * 0.04 * j; a.hx = S(T * 51) * 1.1 * j; a.hy = w * 0.9 * j; a.ha = S(T * 43) * 0.03 * j; trunk(done > 0.5 ? 'up' : 'curl'); if (s > 0) flip();
    meta({ w: 24, z: 0.7, eyes: done > 0.2 ? 'relief' : p < 0.7 ? 'angry' : 'squeeze', mouth: done > 0.2 ? (t < 1.4 ? 'o' : 'grin') : 'puff', blink: false, steam: j > 0.9 });
  },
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
  wince(t, T) {
    if (t < 0.75) {      // cannot look
      const j = S(T * 44) * Math.exp(-t * 4);
      pelvis(-0.02, 0.28); chest(-0.02, 0.27); head(-0.03, 0.86, -0.20); yaw(66, 26, -16); feet(-0.12, 0, 0.16, 0.1); toes(0.75, 0, 0.6, -0.4);
      onHead(1, -0.50, -0.42, 1.02, 1, 0.56, -0.40, 0.98); set({ hsx: 1.08, hsy: 0.92, ear: -0.7, red: 0.12, brow: 0.6, lx: -0.5 }); a.ha = j * 0.06; trunk('curl');
      meta({ eyes: 'squeeze', mouth: 'grit', w: 30, z: 0.5, blink: false });
    } else {             // one eye open, then the shoulders go
      const s = S(t * 5.2) * Math.exp(-(t - 0.75) * 0.7); pelvis(0, 0.28); chest(0.08, 0.24); head(0.14, 0.88, 0.14); yaw(70, 34, 18); hands(0.02, 0.06, 0.34, 0.06);
      set({ ear: -0.8, brow: -0.8, lx: 0.3, ly: 0.5 }); a.yh = s * 0.45; a.ha = s * 0.06; breathe(T, 1.4); trunk('droop'); meta({ eyes: t < 1.25 ? 'wince' : 'sad', mouth: t < 1.25 ? 'grit' : 'frown', w: 13 });
    }
  },
  /* Through the air. t: 0..1 across the arc: a crouch, a stretch with both arms up, knees to the chest, and feet first. */
  hop(t, T) {
    t = clamp(t, 0, 1); const cr = 1 - ease(t / 0.14), up = ease((t - 0.10) / 0.14) * (1 - ease((t - 0.34) / 0.2)), tuck = ease((t - 0.32) / 0.2) * (1 - ease((t - 0.72) / 0.18)), out = ease((t - 0.74) / 0.2), k = S(T * 26);
    pelvis(0, 0.36 - 0.24 * cr, -0.2); chest(0.08, 0.34 - 0.2 * cr); head(0.12, 1 - 0.26 * cr + 0.05 * up, 0.04, -0.10 * up); yaw(66, 40, 22); feet(-0.18 - 0.16 * up, 0.16 * tuck, 0.20 - 0.06 * up + 0.10 * tuck, 0.22 * tuck); toes(0.7, 0.9 * up - 0.4 * out, 0.9, 0.9 * up - 0.4 * out);
    q.nhx = -D.W * mix(0.42, 0.30, cr); q.fhx = D.W * 0.56; q.nhy = q.fhy = D.H * mix(0.96, 0.18, cr); a.nfx = k * D.W * 0.05 * tuck; a.ffx = -k * D.W * 0.05 * tuck; a.nhy = k * D.H * 0.05 * (1 - cr); a.fhy = -a.nhy; if (D.wing) { q.nhy = q.fhy = D.H * mix(0.80, 0.18, cr); a.nhy *= 3; a.fhy = a.nhy; }
    set({ hsx: 1 + 0.08 * cr - 0.04 * up, hsy: 1 - 0.08 * cr + 0.06 * up, fat: 1 + 0.05 * cr, ear: 0.5 * up - 0.4 * out, cheek: 1.04 }); a.cheek = k * 0.05; trunk(up > 0.3 ? 'up' : 'back');
    meta({ w: cr > 0.3 ? 36 : 30, z: 0.6, eyes: 'manic', mouth: cr > 0.5 ? 'smug' : 'grin', blink: false });
  },
  /* On the top edge of the other one's box, back to us, seat out over the edge, looking down past it at what is about to happen. */
  perch(t, T, f) {
    squat(0); breathe(T, 0.8); const g = S(T * 5.2) * (f.from === 'push' ? 0 : 1) * Math.exp(-Math.max(0, t - 2) * 0.8); a.yr = g * 0.16; a.px = g * D.W * 0.03; a.hx = -g * D.W * 0.015;      // a wiggle to settle in
    const rel = f.from === 'push' && t < 1.5; set({ red: rel ? 0.5 * Math.exp(-t * 2) : 0 }); a.lx = 0.35 * S(T * 1.3);
    if (rel) { q.hy += D.hr * 0.10; q.hp = -0.10; a.cheek = S(t * 30) * Math.exp(-t * 4) * 0.12; meta({ eyes: 'relief', mouth: t < 0.7 ? 'o' : 'grin', w: 16, blink: false }); } else meta({ eyes: 'smug', mouth: f.from === 'push' ? 'grin' : 'smug', w: 20, z: 0.55 });
  },
  /* The effort. It comes in heaves, a little under two a second. */
  push(t, T) {
    const p = ease(t / 0.30), h = 0.5 - 0.5 * K(t * 11.2), j = p * (0.45 + 0.55 * h), w = S(T * 57); squat(p * (0.55 + 0.45 * h));
    set({ puff: 0.65 * p + 0.35 * j, red: 0.9 * p, sweat: 0.9 * j, shake: 0.4 + 1.2 * j, cheek: 1 + 0.10 * p + 0.10 * h, hsx: 1 + 0.06 * j, hsy: 1 - 0.05 * j, ear: 0.5 + 0.3 * j, tup: q.tup + 0.1 * j, brow: 0.4 });
    a.cheek = w * 0.035 * j; a.hx = S(T * 51) * 1.0 * j; a.hy = w * 0.9 * j; a.ha = S(T * 43) * 0.035 * j; a.ear = S(T * 47) * 0.06 * j; trunk('up');
    meta({ w: 30, z: 0.75, eyes: t < 0.18 ? 'angry' : t % 2.6 > 2.0 ? 'bulge' : 'squeeze', mouth: t % 1.7 > 1.15 ? 'grit' : 'puff', blink: false, steam: t > 0.5 });
  },
  /* It lands on his head. He cannot believe it, then he can. From 1 s on his eyes go down with the drips, one side, then the other. */
  dunked(t, T, f) {
    const hit = Math.exp(-t * 5.5) * K(t * 15), plop = Math.max(0, S(T * 9.3)) ** 4;
    if (t < 0.95) {
      const e = ease(t / 0.08); boxed(0); pelvis(0, 0.22, -0.15); chest(0, 0.20); head(0, 0.80, -0.05, 0.12); feet(-0.24, 0, 0.24, 0); yaw(10, 0, -4);
      if (D.wing) hands(-0.62, 0.62, 0.62, 0.62); else hands(-0.52, 0.66, 0.52, 0.66); a.nhy = S(T * 40) * 1.4 * e; a.fhy = -a.nhy; set({ hsx: 1 + 0.12 * Math.max(-0.4, hit), hsy: 0.96 - 0.13 * Math.max(-0.4, hit), ear: -0.9, brow: 0.6, shake: 0.7 * (1 - t) }); trunk('droop');
      meta({ eyes: 'squeeze', mouth: 'grit', w: 38, z: 0.55, blink: false }); return;
    }
    const v = t - 0.95, n = Math.floor(v / 1.35), u = v / 1.35 - n, s = (n & 1 ? -1 : 1), down = clamp((u - 0.12) / 0.62, 0, 1), sag = ease(v / 0.6);
    boxed(0); breathe(T, 1.2); pelvis(0, 0.30, -0.15); chest(0, 0.26 - 0.03 * sag); head(0.01 * s, 0.88, 0.05 * s, 0.03); yaw(8, 2, 9 * s * ease(u * 3)); hands(-0.36, 0.06, 0.36, 0.06); q.nhz = q.fhz = D.cr * 0.4 + 2;
    set({ ear: -0.75, lx: s * (0.75 + 0.25 * down), ly: -1.0 + 2.1 * down }); if (Number.isFinite(f.lookX)) { q.lx = clamp(f.lookX, -1, 1); q.ly = clamp(num(f.lookY), -1, 1); }
    a.hsy = -0.035 * plop; a.hsx = 0.03 * plop; a.hy = -plop * 1.6; trunk('droop'); meta({ eyes: u > 0.90 ? 'blink' : u < 0.12 ? 'open' : 'smug', mouth: 'flat', w: 13, z: 0.8, blink: false });
  },
  /* Up to the eyes in it: on his toes, chin up, holding his breath. */
  sunk(t, T, f) {
    const s = S(T * 1.9); boxed(0); pelvis(0, 0.40, -0.1); chest(0, 0.40); head(0, 1.05, 0.03 * s, -0.10); yaw(6, 0, 10 * S(T * 0.8)); hands(-0.50, 0.62 + 0.03 * s, 0.50, 0.62 - 0.03 * s); if (D.wing) hands(-0.6, 0.55, 0.6, 0.55);
    set({ puff: 0.75, ear: -0.35, brow: -0.6, lx: 0.9 * Math.sign(S(T * 1.15)), ly: -0.15 }); a.hy = s * 1.6; a.cy = s; a.puff = 0.1 * S(T * 4); trunk('up'); const b = t % 1.9;
    meta({ eyes: b > 0.9 && b < 1.0 || b > 1.14 && b < 1.24 ? 'blink' : t < 0.6 ? 'wide' : 'open', mouth: 'puff', w: 14, z: 0.7, blink: false });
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
/** turn the pose round where it stands, whichever way he faces */
const flip = () => { mirror(q); mirror(a); };

const MOOD = { angry: ['angry', 'smug'], happy: ['happy', 'grin'], smug: ['smug', 'smug'], sad: ['sad', 'frown'], scared: ['wide', 'wobble'], manic: ['manic', 'grin'] };

/** f: { pose, poseT, from (the pose before this one), look (-1..1 of the picture), lookX, lookY, mood, i }, d: the figure's measurements. Returns { q, a, M }, reused.
    Every pose is written for somebody who faces right; `face` -1 mirrors it, so `look` is turned round here to stay the picture's. */
export function strike(f, d, T, face = 1) {
  D = d; stand(); F.pose = f.pose; F.from = f.from; F.look = clamp(num(f.look, 0.35 * face), -1, 1) * face; F.lookX = f.lookX * face; F.lookY = f.lookY;
  (Object.hasOwn(POSE, f.pose) ? POSE[f.pose] : POSE.idle)(Math.max(0, num(f.poseT)), T, F);
  if ((f.pose === 'idle' || f.pose === 'box') && M.blink && Object.hasOwn(MOOD, f.mood)) [M.eyes, M.mouth] = MOOD[f.mood];
  if (M.blink && (M.eyes === 'open' || M.eyes === 'angry') && (T * 0.31 + num(f.i) * 0.37) % 1 < 0.035) M.eyes = 'blink';
  return RIG;
}
const RIG = { q, a, M }, F = {};
export const POSES = Object.keys(POSE);
