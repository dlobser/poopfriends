// What the body does in every pose, as numbers. The idea is poofighter/js/art/poses.js; the numbers and the springs are this game's (Angry Poop's, then Poo Golf's).
// Everything is written as if he faced right (+x = the way he faces) in the model's own units, y up from the ground; `mirror` turns it round.
// A pose fills two rigs: `q`, where every number should come to rest (it goes there on a spring), and `a`, what moves on top (steps, breath, kicks).
import { TRUNK } from './heads.js';
import { GOLF } from '../core/catalog.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, RAD = PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* p pelvis, c chest, h head: middles. tilt: the bum looks down (-) or up (+). yr yb yh: rump, chest, face turned in depth (0 = to us, 90 = where he faces).
   bow: how far the front of him is turned to the ground (0 upright, PI/2 bent double). puff: air in the cheeks of his face. tup: the tail held up out of the way.
   n / f: the hand and foot nearer to us / further away (x y z, a = toes' turn, p = toes' pitch). nw nX nY nZ: that hand is held against the head instead, in head radii.
   oy: the whole of him off the ground. side: which way he faces, -1..1. t0..t11: the trunk. */
export const KEYS = ('px py tilt cx cy hx hy ha hp hsx hsy yr yb yh nfx nfy nfz nfa nfp ffx ffy ffz ffa ffp nhx nhy nhz fhx fhy fhz nw nX nY nZ fw fX fY fZ ' +
  'bow puff tup ear cheek fat red lx ly brow sweat shake oy side t0 t1 t2 t3 t4 t5 t6 t7 t8 t9 t10 t11').split(' ');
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

/** Tip all of him forward by th about his middle: what stood up straight ends on its head. */
function over(th) {
  if (th < 1e-3) return; const c = K(th), s = S(th), X = q.px, Y = D.H * 0.5;
  for (const [x, y] of [['px', 'py'], ['cx', 'cy'], ['hx', 'hy'], ['nfx', 'nfy'], ['ffx', 'ffy'], ['nhx', 'nhy'], ['fhx', 'fhy']]) { const dx = q[x] - X, dy = q[y] - Y; q[x] = X + dx * c + dy * s; q[y] = Y - dx * s + dy * c; }
  q.tilt += th; q.bow += th; q.nfp += th; q.ffp += th; q.ha += th / 0.85; q.hp -= Math.abs(q.ha) * 0.2;
}
/** Bent over with the bum toward f.el: the numbers `bend` and `poop` share. The middle of the bum is put on the line the poo will fly along (it starts at
    GOLF.butt), as near to that start as his size and his legs allow: so whatever the animal, the poo comes out of the right place. */
function bent(f, p) {
  const el = f.el, c = K(el), s = S(el), e = clamp(el / (PI / 2), 0, 1), u = f.unit || D.u, B = GOLF.butt || {}, bx = -num(B.back, 30) / u, by = num(B.up, 58) / u;
  // turned a little to us (`to`), so that both cheeks show, while the PICTURE of it still points along el: straight up, he moons us with the crack upright
  const to = mix(0.60, 0.50, e), k = Math.sqrt(1 - to * to); q.yr = PI - Math.atan2(c * k, to); q.tilt = Math.asin(s * k);
  const reach = D.rr * 1.05, ox = -S(q.yr) * K(q.tilt) * reach, oy = S(q.tilt) * reach, low = mix(D.rr * 0.92, Math.max(D.rr * 1.26, D.H * 0.46), clamp(s * 2, 0, 1)), ahead = mix(D.W * 0.10, bx, e * e);
  const out = clamp(Math.max((bx - ox - ahead) / Math.max(c, 0.4), (low - by + oy) / Math.max(s, 0.4)), 0, D.rr * 2.4);
  q.px = bx - c * out - ox; q.py = Math.max(low, by + s * out - oy);
  const phi = mix(0.10, 0.85, e), l = D.rr * 0.55 + D.cr * 0.75; q.cx = q.px + K(phi) * l; q.cy = Math.max(D.cr, q.py - S(phi) * l);
  const goose = D.id === 'goose', hl = D.hr * 0.95 + D.cr * 0.45 + (goose ? D.H * 0.16 : 0), h = mix(0.42, 0.10, e) - 0.12 * p;
  q.hx = q.cx + K(h) * hl; q.hy = Math.max(D.hr * 1.0, q.cy + S(h) * hl + (goose ? D.H * 0.10 : 0)); q.ha = mix(0.06, -0.10, e); q.hp = mix(0, -0.22, e);
  q.yb = mix(80, 96, e) * RAD; q.yh = mix(-34, -40, e) * RAD; q.bow = mix(1.2, 2.2, e);
  const mid = q.px + D.W * 0.10; q.nfx = mid + D.W * 0.12; q.ffx = mid - D.W * 0.14; q.nfy = q.ffy = 0; toes(0.95, 0, 1.15, 0);
  q.nhx = q.nfx + D.W * 0.13; q.nhy = D.H * mix(0.20, 0.06, e); q.fhx = q.nfx + D.W * 0.26; q.fhy = D.H * mix(0.17, 0.03, e); q.nhz = Math.max(D.cr * 0.8, D.rr * 0.7) + 3;
  set({ ear: 0.75, tup: 0.7, lx: -0.9, ly: -0.15 - 0.6 * e }); trunk('curl');
}

const POSE = {
  idle(t, T, f) {
    breathe(T);
    a.px = S(T * 1.6) * D.W * 0.012; a.hx = S(T * 1.6 + 0.6) * D.W * 0.02;
    q.lx = S(T * 0.7) > 0.75 ? -0.5 : 0.3;
    const itch = (t % 7.5) - 5.6;                   // now and then: an itch
    if (itch > 0 && itch < 1.5) {
      q.nhx = -D.W * 0.36; q.nhy = q.py + S(T * 17) * 2.4; q.nhz = D.rr * 0.7; yaw(84, 40, 20); a.cheek = S(T * 17) * 0.03; meta({ eyes: 'relief', mouth: 'smile', blink: false }); set({ ha: -0.1, lx: 0 });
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
  eat(t, T) {
    const inn = t < 0.28, gulp = t > 0.95, m = S(T * 22) * (gulp ? 0 : 1), g = gulp ? Math.exp(-(t - 0.95) * 4) : 0;
    yaw(70, 28, 16); chest(0.07, 0.31); feet(-0.18, 0, 0.22, 0);
    if (inn) { head(0.08, 1.02, -0.1, -0.2); onHead(1, 0.05, -0.60, 1.45, 1, 0.40, -0.66, 1.30); set({ hsy: 1.06, ear: 0.3 }); meta({ eyes: 'wide', mouth: 'yell', w: 26 }); trunk('up'); }
    else if (!gulp) { head(0.12, 0.98, 0.02); onHead(1, -0.02, -0.80, 1.06, 1, 0.42, -0.80, 0.98); a.hsx = 0.03 + m * 0.045; a.hsy = -m * 0.035; a.nY = m * 0.05; a.fY = -m * 0.05; a.ear = m * 0.06; trunk('curl'); meta({ eyes: 'happy', mouth: 'cheeks', w: 26 }); }
    else { head(0.12, 1.03, 0, -0.1); hands(-0.02, 0.32, 0.30, 0.32); set({ fat: 1.05, hsx: 0.97, hsy: 1.05, red: 0.35 * g }); a.fat = 0.10 * g; a.cy = g * 3; a.hy = -S((t - 0.95) * 22) * 4 * g; trunk('rest'); meta({ eyes: g > 0.4 ? 'bulge' : 'manic', mouth: g > 0.4 ? 'smallo' : 'grin', z: 0.42 }); }
  },
  /* The picture of this game. f.el: the angle the poo will leave at, up from flat, behind him. */
  bend(t, T, f) {
    const p = clamp(num(f.pull), 0, 1); bent(f, p);
    const j = clamp((p - 0.15) / 0.85, 0, 1), jj = j * j, w = S(T * 57);
    set({ puff: ease(p * 1.25), red: clamp(p * 1.15 - 0.2, 0, 0.9), sweat: clamp(p * 1.9 - 0.8, 0, 1.1), shake: 0.12 * j + 1.7 * jj, cheek: 1 + 0.12 * p, fat: 1 + 0.03 * p, brow: 0.4 * p, hsx: 1 + 0.05 * p });
    a.cheek = w * 0.035 * jj + S(T * 2.6) * 0.012; a.hx = S(T * 51) * 1.3 * jj; a.hy = S(T * 3.2) * 1.0 * (1 - p) + w * 1.1 * jj; a.ha = S(T * 43) * 0.035 * jj; a.py = S(T * 49) * 0.7 * jj; a.cy = a.py; a.ear = S(T * 47) * 0.05 * jj;
    a.yr = S(T * 3.4) * 0.07 * (1 - p); a.puff = S(T * 13) * 0.07 * p;       // a waggle while he takes his time
    meta({ w: 20, z: 0.72, eyes: p < 0.12 ? 'open' : p < 0.6 ? 'angry' : p < 0.9 ? 'squeeze' : 'bulge', mouth: p < 0.08 ? 'smug' : 'puff', blink: p < 0.5, steam: p > 0.93 });
  },
  /* The shot: thrown forward off his own bum, a stagger, and then the look on his face. */
  poop(t, T, f) {
    const pw = 0.45 + 0.55 * clamp(num(f.pull, 0.6), 0, 1), jolt = S(clamp(t / 0.07, 0, 1) * PI / 2) * Math.exp(-Math.max(0, t - 0.07) * 5.5) * pw, c = K(f.el), v = t - 0.38, up = ease(v / 0.5);
    bent(f, 0); const o = f.el > 0.9 ? (f.el - 0.9) * 0.9 : 0;
    a.px = jolt * D.W * 0.17 * (0.35 + c); a.cx = jolt * D.W * 0.23 * (0.35 + c); a.hx = jolt * D.W * 0.32 * (0.35 + c); a.py = -jolt * D.H * 0.13 * o; a.cy = a.py + jolt * D.H * 0.03 * c; a.hy = jolt * D.H * 0.07 * c + a.py;
    a.ha = jolt * 0.35; a.oy = S(clamp(t / 0.24, 0, 1) * PI) * D.H * 0.06 * pw; a.nfx = -jolt * D.W * 0.10; a.nfy = jolt * D.H * 0.10; a.nfp = jolt * 0.7; a.nhy = jolt * D.H * 0.20; a.fhy = jolt * D.H * 0.24; a.nhx = jolt * D.W * 0.12; a.fhx = jolt * D.W * 0.16;
    const wob = S(t * 34) * Math.exp(-t * 4) * pw; a.cheek = wob * 0.16; a.tup = jolt * 0.5;
    set({ red: 0.8 * Math.exp(-t * 4), ear: 0.9 - 0.7 * up, hsy: 1 + 0.07 * jolt, hsx: 1 - 0.05 * jolt, cheek: 1.02 });
    if (v < 0) { meta({ w: 30, z: 0.5, eyes: 'wide', mouth: t < 0.2 ? 'yell' : 'o', blink: false }); return; }
    // relief: half way up again, one long breath out
    q.hy += up * D.hr * 0.45; q.cy += up * D.cr * 0.35; q.ha = q.ha * (1 - up) - 0.10 * up; q.bow *= 1 - 0.35 * up; q.hp -= 0.12 * up; set({ lx: -0.3 }); a.ha += S(T * 4) * 0.035; a.hy += S(T * 3.2) * 1.4 * up; a.puff = 0.25 * Math.exp(-v * 5);
    trunk('up'); meta({ w: 14, z: 0.55, eyes: 'relief', mouth: v < 0.35 ? 'o' : 'grin', blink: false });
  },
  /* Out of the pipe: nothing to hold on to. */
  drop(t, T) {
    const w = S(T * 24), v = S(T * 19 + 1), y = S(T * 21 + 2);
    pelvis(-0.02, 0.36, 0.15); chest(0.03, 0.38); head(0.08, 1.02, 0.08); yaw(74, 30, 10); feet(-0.30, 0.08, 0.34, 0.12); toes(0.4, 0.5, 1, -0.4); hands(-0.52, 0.96, 0.64, 0.96); if (D.wing) hands(-0.66, 0.74, 0.76, 0.74);
    a.nfy = w * D.H * 0.08; a.ffy = -w * D.H * 0.08; a.nfx = v * D.W * 0.10; a.ffx = -v * D.W * 0.10; a.nfp = w * 0.4; a.ffp = -w * 0.4; a.nhy = v * D.H * 0.16; a.fhy = y * D.H * 0.16; a.nhx = y * D.W * 0.06; a.fhx = w * D.W * 0.06; a.ha = S(T * 9) * 0.12; a.cheek = w * 0.05;
    set({ ear: -0.4, ly: 0.7, brow: -0.7, hsy: 1.04, hsx: 0.97 }); trunk('up'); meta({ eyes: 'wide', mouth: 'yell', w: 26, z: 0.5, blink: false });
  },
  /* Splat, and up again like a jelly. */
  land(t, T) {
    const k = t < 0.09 ? ease(t / 0.09) : Math.exp(-(t - 0.09) * 6.5) * K((t - 0.09) * 17), sq = Math.max(-0.35, k), low = Math.max(0, sq);
    pelvis(0, 0.34 - 0.5 * low, -0.2); chest(0.06, 0.3 - 0.4 * low); head(0.10, 1 - 0.55 * low, 0.04); yaw(72, 32, 16); feet(-0.18 - 0.16 * low, 0, 0.22 + 0.16 * low, 0); toes(0.45, 0, 0.95, 0); hands(-0.36 - 0.12 * low, 0.32 - 0.26 * low, 0.50 + 0.14 * low, 0.32 - 0.26 * low);
    q.py = Math.max(q.py, D.rr * 0.86);
    set({ hsx: 1 + 0.17 * sq, hsy: 1 - 0.17 * sq, fat: 1 + 0.10 * sq, cheek: 1 + 0.24 * sq, ear: -0.5 * low, brow: -0.4 }); if (t < 0.3) a.shake = 0.6 * (1 - t / 0.3);
    if (t > 0.55) breathe(T, ease((t - 0.55) * 2)); trunk(t < 0.35 ? 'droop' : 'rest');
    meta({ w: t < 0.4 ? 42 : 20, z: 0.66, eyes: t < 0.28 ? 'squeeze' : t < 0.6 ? 'wide' : 'happy', mouth: t < 0.28 ? 'grit' : t < 0.6 ? 'smallo' : 'grin', blink: false });
  },
  /* A crouch, a hop with both arms up, and over he goes: from 0.55 s on he hangs head down, his feet the last of him. The world moves him; this turns him. */
  dive(t, T) {
    const cr = t < 0.16 ? ease(t / 0.12) : 0, k = ease((t - 0.20) / 0.36), th = PI * k, hop = t < 0.16 ? 0 : S(clamp((t - 0.16) / 0.40, 0, 1) * PI);
    pelvis(0, 0.34 - 0.3 * cr, -0.1); chest(0.06, 0.32 - 0.24 * cr); head(0.09, 1 - 0.3 * cr); yaw(mix(72, 84, k), mix(34, 70, k), mix(20, 24, k)); q.nhx = -D.W * mix(0.3, 0.05, k); q.nhy = D.H * (t < 0.16 ? 0.2 : 1.02); q.fhx = D.W * mix(0.5, 0.22, k); q.fhy = q.nhy; q.nhz *= 0.8;
    q.nfx = -D.W * mix(0.16, 0.10, k); q.ffx = D.W * mix(0.2, 0.12, k); q.nfp = q.ffp = 0.9 * k; const kick = S(T * 24) * D.W * 0.10 * k; q.nfx += kick; q.ffx -= kick;
    over(th); q.oy = hop * D.H * 0.16;
    set({ hsx: 1 + 0.08 * cr, hsy: 1 - 0.08 * cr, ear: -0.4 - 0.4 * k, lx: 0.3, cheek: 1.06 }); a.cheek = S(T * 24) * 0.07 * k; trunk(k > 0.3 ? 'up' : 'rest');
    meta({ w: t < 0.16 ? 34 : 46, z: 0.9, eyes: t < 0.16 ? 'manic' : k < 0.95 ? 'happy' : 'wide', mouth: t < 0.16 ? 'grin' : 'yell', blink: false });
  },
};

const MOOD = { angry: ['angry', 'smug'], happy: ['happy', 'grin'], smug: ['smug', 'smug'], sad: ['sad', 'frown'], scared: ['wide', 'wobble'], manic: ['manic', 'grin'] };

/** f: { pose, poseT, pull, el, unit (world units a model unit), lookY, mood, i }, d: the figure's measurements. Returns { q, a, M }, reused. */
export function strike(f, d, T) {
  D = d; stand();
  (Object.hasOwn(POSE, f.pose) ? POSE[f.pose] : POSE.idle)(Math.max(0, num(f.poseT)), T, f);
  if (f.pose === 'idle' && M.blink && Object.hasOwn(MOOD, f.mood)) [M.eyes, M.mouth] = MOOD[f.mood];
  if (M.blink && (M.eyes === 'open' || M.eyes === 'angry') && (T * 0.31 + num(f.i) * 0.37) % 1 < 0.035) M.eyes = 'blink';
  return RIG;
}
const RIG = { q, a, M };
