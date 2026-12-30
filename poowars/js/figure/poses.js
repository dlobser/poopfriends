// What the body does in every pose, as numbers. The idea is poofighter/js/art/poses.js; the numbers and the springs are this game's.
// Everything is written as if he faced right (+x = the way he faces) in the model's own units, y up from the ground; `mirror` turns it round.
// A pose fills two rigs: `q`, where every number should come to rest (it goes there on a spring), and `a`, what moves on top (steps, breath, kicks).
import { TRUNK } from './heads.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, RAD = PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* p pelvis, c chest, h head: middles. tilt: the bum looks down (-) or up (+). yr yb yh: rump, chest, face turned in depth (0 = to us, 90 = where he faces).
   n / f: the hand and foot nearer to us / further away (x y z, a = toes' turn, p = toes' pitch). nw nX nY nZ: that hand is held against the head instead, in head radii.
   oy: the whole of him off the ground. side: which way he faces, -1..1. t0..t11: the trunk. */
export const KEYS = ('px py tilt cx cy hx hy ha hp hsx hsy yr yb yh nfx nfy nfz nfa nfp ffx ffy ffz ffa ffp nhx nhy nhz fhx fhy fhz nw nX nY nZ fw fX fY fZ ' +
  'ear cheek fat red lx ly brow sweat shake oy side t0 t1 t2 t3 t4 t5 t6 t7 t8 t9 t10 t11').split(' ');
const NEG = ['px', 'cx', 'hx', 'ha', 'yr', 'yb', 'yh', 'nfx', 'nfa', 'ffx', 'ffa', 'nhx', 'fhx', 'nX', 'fX', 'ear', 'lx', 'side', 't0', 't3', 't6', 't9'];
const PAIR = [['nfx', 'ffx'], ['nfy', 'ffy'], ['nfz', 'ffz'], ['nfa', 'ffa'], ['nfp', 'ffp'], ['nhx', 'fhx'], ['nhy', 'fhy'], ['nhz', 'fhz'], ['nw', 'fw'], ['nX', 'fX'], ['nY', 'fY'], ['nZ', 'fZ']];
export function mirror(r) { for (const k of NEG) r[k] = -r[k]; for (const [a, b] of PAIR) { const v = r[a]; r[a] = r[b]; r[b] = v; } }

export const blank = () => Object.fromEntries(KEYS.map((k) => [k, 0]));
const q = blank(), a = blank();
/** What a pose cannot put in numbers: faces, how stiff the springs are, whether the hands are on the pouch, whether he has his back to the sling. */
const M = { eyes: 'open', mouth: 'smile', w: 21, z: 0.62, grip: 0, flip: 1, flies: false, steam: false, blink: true };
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
  meta({ eyes: 'open', mouth: 'smile', w: 21, z: 0.62, grip: 0, flip: 1, flies: false, steam: false, blink: true });
}
const breathe = (T, n = 1) => { const b = S(T * 3.2); a.cy = b * 0.9 * n; a.hy = b * 1.3 * n; a.fat = b * 0.012 * n; a.cheek = -b * 0.01; a.ear = 0.04 * S(T * 2.1); };

const POSE = {
  idle(t, T, f) {
    breathe(T);
    a.px = S(T * 1.6) * D.W * 0.012; a.hx = S(T * 1.6 + 0.6) * D.W * 0.02;
    q.lx = S(T * 0.7) > 0.75 ? -0.5 : 0.3;
    if (f.near) {                                   // by the pouch: he looks where it will go
      head(0.16, 1, 0.04, -0.06); yaw(74, 44, 34); set({ lx: 0.7, ly: -0.25 }); hands(0.06, 0.34, 0.42, 0.42); meta({ eyes: 'open', mouth: 'smug' });
    }
    const itch = (t % 7.5) - 5.6;                   // now and then: an itch
    if (itch > 0 && itch < 1.5) {
      q.nhx = -D.W * 0.36; q.nhy = q.py + S(T * 17) * 2.4; q.nhz = D.rr * 0.7; yaw(84, 40, 20); a.cheek = S(T * 17) * 0.03; meta({ eyes: 'relief', mouth: 'smile', blink: false }); set({ ha: -0.1, lx: 0 });
    }
  },
  walk(t, T, f, m) {
    // a waddle: the foot on the ground stays where it is, the rest of him rolls over it
    const ph = m.phase, A = D.step, s = S(ph), step = (u) => { u = ((u / (2 * PI)) % 1 + 1) % 1; return u < 0.5 ? [A * (1 - 4 * u), 0, 0] : [A * (4 * u - 3), S((u - 0.5) * 2 * PI), 1]; };
    const [nx, ny] = step(ph + PI / 2), [fx, fy] = step(ph + 1.5 * PI), mid = D.W * 0.03;
    q.nfx = 0; q.ffx = 0; a.nfx = nx + mid; a.nfy = ny * D.H * 0.13; a.ffx = fx + mid * 2; a.ffy = fy * D.H * 0.13; a.nfp = -ny * 0.35 + (nx < 0 && !ny ? 0.1 : 0); a.ffp = -fy * 0.35;
    pelvis(0.0, 0.32); chest(0.1, 0.3); head(0.16, 0.97, 0.02); yaw(70, 42, 30); hands(-0.2, 0.36, 0.42, 0.36);
    a.px = s * D.W * 0.05; a.cx = s * D.W * 0.02; a.hx = -s * D.W * 0.075; a.ha = -s * 0.17; a.yr = s * 0.30; a.yb = -s * 0.22;
    const up = Math.abs(K(ph)); a.py = (up - 0.5) * D.H * 0.03; a.cy = (up - 0.5) * D.H * 0.035; a.hy = (up - 0.5) * D.H * 0.045;
    a.nhx = -s * D.W * 0.16; a.fhx = s * D.W * 0.16; a.nhy = Math.abs(s) * 3; a.fhy = Math.abs(s) * 3; a.ear = s * 0.13; q.ear = 0.18; a.cheek = K(ph * 2) * 0.05;
    set({ lx: 0.5 }); trunk('fwd'); meta({ eyes: 'open', mouth: f.mood === 'angry' ? 'grit' : 'smug', w: 26 });
  },
  /* The comedy of the game. He turns his back on the sling, sticks it out, and looks at us over his shoulder. */
  squat(t, T, f) {
    const L = num(f.poseD, 1.35), u = t / L, go = 0.66, j = S(T * 62), back = ease((u - 0.05) / 0.2);
    M.flip = -1;
    if (u < 0.12) { pelvis(0.02, 0.3, 0); chest(0.1, 0.36); head(0.2, 1); yaw(90, 60, 10); hands(-0.1, 0.4, 0.4, 0.4); meta({ eyes: 'wide', mouth: 'smallo', w: 24 }); return; }
    const k = clamp((u - 0.12) / (go - 0.12), 0, 1), relief = u > go;
    pelvis(-0.10, 0.60 * (0.7 + 0.3 * back), 0.55);
    // the bum over the pouch, if we know where that is
    if (f.seat) { q.px = f.seat[0]; q.py = f.seat[1]; }
    if (!relief) {
      chest(0.30, 0.26); head(0.46, 0.44 - 0.12 * k, 0.24); yaw(140, 112, 4 - 12 * k);
      feet(0.22, 0, -0.16, 0); toes(0.8, 0, 1.0, 0); hands(0.26, 0.12, 0.42, 0.14);
      set({ hsx: 1.04 + 0.05 * k, hsy: 0.97, ear: 0.8, red: 0.25 + 0.75 * k, sweat: 0.3 + 1.1 * k, shake: 0.3 + 1.1 * k, brow: 0.5, cheek: 1.02 + 0.14 * k, lx: -0.7, fat: 1 + 0.03 * k });
      a.cheek = j * 0.035 * k; a.ha = S(T * 41) * 0.03 * k; a.hy = j * 1.2 * k; a.py = -Math.max(0, S(T * 11)) * 2.2 * k; a.cy = a.py;
      trunk('curl'); meta({ eyes: k > 0.86 ? 'bulge' : 'squeeze', mouth: k > 0.86 ? 'yell' : 'grit', w: 24, steam: k > 0.55, blink: false });
    } else {
      const v = t - go * L, puff = Math.exp(-v * 7);
      chest(0.24, 0.32); head(0.40, 0.74, 0.05, -0.12); yaw(128, 100, -4); feet(0.22, 0, -0.16, 0); hands(0.30, 0.30, 0.46, 0.3);
      set({ red: 0.12, cheek: 0.96 + 0.3 * puff, ear: -0.2, lx: -0.3 }); q.py += puff * 9; q.tilt = 0.3;
      a.cheek = S(v * 34) * 0.12 * Math.exp(-v * 4); a.ha = S(T * 5) * 0.04;
      trunk('up'); meta({ eyes: 'relief', mouth: v < 0.35 ? 'o' : 'grin', w: 22, z: 0.42, blink: false });
    }
  },
  /* Feet planted, everything else hangs off the pouch, further back and lower the harder he pulls. G: the pouch, u: the way it will fly. */
  pull(t, T, f) {
    const p = clamp(num(f.pull), 0, 1), [gx, gy] = f.G, bx = -f.u[0], by = -f.u[1], e = ease(p * 1.15), top = D.cr + 0.34 * (D.H - 2 * D.cr);
    const arm = D.H * (0.22 + 0.36 * e) + D.cr * 0.5, low = D.cr * 1.05 + D.H * 0.03;
    let cx = gx + bx * arm, cy = clamp(gy + by * arm + D.H * 0.10 * (1 - e), low, mix(top, top * 1.25, clamp((gy - top) / D.H, 0, 1)));
    cx = Math.min(cx, gx - Math.sqrt(Math.max(arm * arm - (gy - cy) ** 2, (arm * 0.55) ** 2)));
    const Lb = D.H * (0.62 + 0.12 * e) + D.rr * 0.3, span = Math.sqrt(Math.max(Lb * Lb - cy * cy, (Lb * 0.35) ** 2));
    const foot = clamp(D.W * 0.05, cx + span * 0.30, cx + span);          // the feet stay put for as long as his legs reach
    const lx = cx - foot, ly = cy;
    set({ cx, cy, px: foot + lx * 0.52, py: Math.max(D.rr * 0.96, ly * mix(0.62, 0.46, e)), tilt: -0.35 - 0.3 * e });
    let ax = cx - q.px, ay = Math.max(cy - q.py, 1) + D.rr * 0.35; const al = Math.hypot(ax, ay); ax /= al; ay /= al;
    const hl = D.hr * 0.82 + D.cr * 0.62 + (D.id === 'goose' ? D.H * 0.24 : 0);
    q.hx = cx + (ax * 0.95 + 0.10) * hl; q.hy = Math.max(cy + Math.sqrt(Math.max(0.12, 1 - Math.min(ax * ax, 0.86))) * hl * (0.95 - 0.12 * e), D.hr * 1.02);
    q.ha = clamp(-ax * 0.1 + (ax < 0 ? -0.50 * e * -ax * 1.2 : 0), -0.8, 0.3);
    yaw(84, mix(48, 58, e), mix(34, 16, e));
    const w = D.W * 0.13; q.nfx = foot - w + 2; q.ffx = foot + w; toes(0.9, -0.55 * e, 1.05, -0.62 * e); q.nfy = 0; q.ffy = D.H * 0.015 * e;
    set({ nhx: gx - 3, nhy: gy - 2, nhz: 16, fhx: gx - 1, fhy: gy + 3, fhz: -5, ear: 0.15 + 0.5 * e * clamp(-by * 2, -0.6, 1), lx: 0.8, ly: clamp(by, -0.8, 0.6),
      red: clamp(p * 1.3 - 0.45, 0, 0.7), sweat: clamp(p * 2 - 1.1, 0, 1.1), shake: p > 0.55 ? (p - 0.55) * 3.6 : 0, hsx: 1 + 0.05 * e, hsy: 1 - 0.03 * e, cheek: 1 + 0.06 * e, fat: 1 - 0.02 * e });
    breathe(T, 1 - e); const j = clamp((p - 0.6) * 2.5, 0, 1); a.hx = S(T * 57) * 1.1 * j; a.ha = S(T * 43) * 0.035 * j; a.cheek = S(T * 51) * 0.03 * j; a.px = S(T * 49) * 0.7 * j;
    trunk(p > 0.5 ? 'up' : 'back');
    meta({ grip: 1, w: 28, z: 0.72, eyes: p < 0.12 ? 'open' : p < 0.62 ? 'angry' : p < 0.93 ? 'squeeze' : 'bulge', mouth: p < 0.12 ? 'smug' : p < 0.4 ? 'grin' : 'grit', blink: p < 0.5, steam: p > 0.93 });
  },
  fire(t, T, f) {
    const up = clamp(f.u[1], -0.3, 1), pw = 0.55 + 0.45 * clamp(num(f.pull, 1), 0, 1), k = ease(1 - (t - 0.16) / 0.3), w = S(t * 21) * Math.exp(-t * 3.2);
    meta({ w: t < 0.16 ? 31 : 22, z: 0.46, blink: false });
    if (t < 0.2) {        // thrown after it
      pelvis(0.10 * pw, 0.44, -0.1); chest(0.34 * pw, 0.42); head(0.60 * pw, 0.92 + 0.1 * up, 0.30 - 0.3 * up, -0.1); yaw(98, 70, 40);
      feet(-0.52 * pw, 0.34 * pw, 0.18, 0); toes(1.1, 1.0, 1.0, 0.2); hands(0.55, 0.62 + 0.4 * up, 0.86, 0.66 + 0.45 * up);
      set({ ear: 1.1, hsy: 1.08, hsx: 0.95, lx: 0.9, ly: -0.6 * up, cheek: 1.12 }); a.oy = S(clamp(t / 0.2, 0, 1) * PI) * D.H * 0.05 * pw; trunk('fwd'); meta({ eyes: 'wide', mouth: 'yell' });
    } else {              // hopping on one foot, getting his balance back
      const h = Math.abs(S(t * 17)) * k;
      pelvis(0.06, 0.34); chest(0.16 + 0.1 * k, 0.32); head(0.28 + 0.12 * k, 0.99, 0.12 * k); yaw(82, 52, 36); feet(-0.18 - 0.26 * k, 0.24 * k, 0.2, 0); toes(0.9, 0.7 * k, 0.95, 0);
      hands(-0.2 - 0.2 * k, 0.4 + 0.45 * k, 0.5 + 0.2 * k, 0.4 + 0.35 * k);
      a.oy = h * D.H * 0.05; a.ha = w * 0.2; a.nhy = S(T * 24) * D.H * 0.12 * k; a.fhy = -a.nhy; q.ear = -0.3 * k; set({ lx: 0.8, ly: -0.5 }); trunk('up'); meta({ eyes: 'wide', mouth: 'grin' });
    }
  },
  /* Hand over the eyes. f.look: where the poo is, if the caller says so. */
  watch(t, T, f) {
    breathe(T); const s = S(T * 1.1), el = Number.isFinite(f.lookY) ? f.lookY : 0.45 + 0.15 * s, bob = Math.max(0, S(T * 2.3)) ** 6;
    pelvis(0.02, 0.36); chest(0.16, 0.33); head(0.30, 0.98, 0.06 - 0.20 * el, -0.22 * el); yaw(82, 50, 40); feet(-0.18, 0, 0.24, 0);
    onHead(1, 0.42, 0.50, 1.06, 0, 0.5, -0.6, 0.95); q.fhx = -D.W * 0.02; q.fhy = D.H * 0.33;
    if (D.wing) { q.nX = 0.55; q.nY = 0.52; q.nZ = 0.95; }
    a.hy += bob * 3; a.py = bob * 2; set({ lx: 1.0, ly: -0.9 * el, ear: 0.15, brow: -0.4 }); trunk('back'); meta({ eyes: 'open', mouth: el > 0.2 ? 'smallo' : 'smug', w: 19 });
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
  hurt(t, T) {
    const j = S(T * 50) * Math.exp(-t * 3), k = Math.exp(-t * 5);
    pelvis(-0.02 + 0.1 * k, 0.34, 0); chest(-0.04 - 0.06 * k, 0.33); head(-0.16, 0.95, -0.38); yaw(74, 28, 10); feet(-0.12, 0, 0.42, 0.13); toes(0.75, 0, 0.9, -0.8); hands(-0.54, 0.68, 0.6, 0.66);
    set({ ear: 0.7, brow: -0.6, hsx: 0.95, hsy: 1.06 }); a.hx = j * 3; a.ha = j * 0.1; a.nhy = j * 6; a.fhy = -j * 6; a.fat = j * 0.03; trunk('up');
    meta({ eyes: t < 0.18 ? 'bulge' : t < 0.7 ? 'wince' : 'dizzy', mouth: t < 0.18 ? 'yell' : 'tongue', w: 32, z: 0.4, blink: false });
  },
  eat(t, T) {
    const inn = t < 0.28, gulp = t > 0.95, m = S(T * 22) * (gulp ? 0 : 1), g = gulp ? Math.exp(-(t - 0.95) * 4) : 0;
    yaw(70, 28, 16); chest(0.07, 0.31); feet(-0.18, 0, 0.22, 0);
    if (inn) { head(0.08, 1.02, -0.1, -0.2); onHead(1, 0.05, -0.60, 1.45, 1, 0.40, -0.66, 1.30); set({ hsy: 1.06, ear: 0.3 }); meta({ eyes: 'wide', mouth: 'yell', w: 26 }); trunk('up'); }
    else if (!gulp) { head(0.12, 0.98, 0.02); onHead(1, -0.02, -0.80, 1.06, 1, 0.42, -0.80, 0.98); a.hsx = 0.03 + m * 0.045; a.hsy = -m * 0.035; a.nY = m * 0.05; a.fY = -m * 0.05; a.ear = m * 0.06; trunk('curl'); meta({ eyes: 'happy', mouth: 'cheeks', w: 26 }); }
    else { head(0.12, 1.03, 0, -0.1); hands(-0.02, 0.32, 0.30, 0.32); set({ fat: 1.05, hsx: 0.97, hsy: 1.05, red: 0.35 * g }); a.fat = 0.10 * g; a.cy = g * 3; a.hy = -S((t - 0.95) * 22) * 4 * g; trunk('rest'); meta({ eyes: g > 0.4 ? 'bulge' : 'manic', mouth: g > 0.4 ? 'smallo' : 'grin', z: 0.42 }); }
  },
  fall(t, T) {
    const w = S(T * 26), v = S(T * 21 + 1);
    pelvis(-0.02, 0.36, 0.1); chest(0.02, 0.36); head(0.08, 1.0, 0.10); yaw(76, 30, 12); feet(-0.34, 0.12, 0.38, 0.14); toes(0.4, 0.5, 1, -0.4); hands(-0.5, 0.98, 0.64, 0.98);
    a.nfy = w * D.H * 0.07; a.ffy = -w * D.H * 0.07; a.nfx = v * D.W * 0.08; a.ffx = -v * D.W * 0.08; a.nhy = v * D.H * 0.10; a.fhy = w * D.H * 0.10; a.ha = S(T * 9) * 0.08;
    set({ ear: -0.4, ly: 0.7, brow: -0.7 }); trunk('up'); meta({ eyes: 'wide', mouth: 'yell', w: 26, z: 0.5, blink: false });
  },
  lose(t, T) {
    const b = S(T * 2), sob = Math.max(0, S(T * 7)) * Math.max(0, S(T * 0.9));
    pelvis(-0.12, 0.0, -0.1); chest(0.02, 0.06); head(0.10, 0.50, 0.18, 0.16); yaw(80, 40, 20); feet(0.44, 0, 0.60, 0); toes(0.35, -1.0, 1.0, -0.9); hands(0.06, 0.02, 0.42, 0.04);
    a.hy = b * 1.5 + sob * 3; a.cy = b * 0.8 + sob * 2; set({ ear: -0.9, brow: -1, lx: 0.1, ly: 0.7 }); trunk('droop'); meta({ eyes: 'sad', mouth: 'frown', w: 13, flies: true });
  },
  /* waiting in line: sat on the ground, looking up at the sling */
  sit(t, T) {
    breathe(T); pelvis(-0.12, 0.0, -0.1); chest(-0.02, 0.07); head(0.04, 0.60, -0.04, -0.04); yaw(76, 34, 26); feet(0.42, 0, 0.58, 0); toes(0.3, -1.05, 0.95, -0.95); hands(0.12, 0.10, 0.40, 0.12); set({ lx: 0.5, ly: -0.3 });
  },
};
POSE.over = POSE.lose; POSE.win = POSE.cheer;

const MOOD = { angry: ['angry', 'smug'], happy: ['happy', 'grin'], smug: ['smug', 'smug'], sad: ['sad', 'frown'], scared: ['wide', 'wobble'], manic: ['manic', 'grin'] };

/** f: { pose, poseT, pull, u, G, seat, near, lookY, mood }, d: the figure's measurements, m: its memory. Returns { q, a, M }, reused. */
export function strike(f, d, T, m) {
  D = d; stand();
  (Object.hasOwn(POSE, f.pose) ? POSE[f.pose] : POSE.idle)(Math.max(0, num(f.poseT)), T, f, m);
  if (f.pose === 'idle' && M.blink && Object.hasOwn(MOOD, f.mood)) [M.eyes, M.mouth] = MOOD[f.mood];
  if (M.blink && (M.eyes === 'open' || M.eyes === 'angry') && (T * 0.31 + num(f.i) * 0.37) % 1 < 0.035) M.eyes = 'blink';
  return RIG;
}
const RIG = { q, a, M };
