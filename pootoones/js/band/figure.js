// The rig: a set of numbers (a Pose) in the figure's own measures, and `sculpt`, which strings the clay together from them.
// Nobody has elbows or knees: arms and legs are hoses with one smooth bend. The figure is modelled facing us; `yaw` turns him right round,
// `pitch` and `roll` tip him over, `ox oy oz` take him off his spot, so feet can leave the floor, a head can be stood on and a belly slid on.
// Measures, so that one move fits the elephant and the bird: heights are shares of the hip's height, a foot's x is in stances (1 = where it
// stands), hands are in arm's lengths from the shoulder (o outward, u up, f forward), the head's shifts are in head radii. Angles are radians.
import { C, LOOK, HEADS, TAILS, BODY, FACE } from './look.js';
import { MAT, basis, turn, dot, cross, unit, at, add, qmul, qrot, lin } from './lumps.js';
import { sculptFace } from './face.js';
const S = Math.sin, K = Math.cos, PI = Math.PI;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** name: [value at rest, the channel that swaps with it in a mirror (or itself), sign in a mirror] */
const DEF = {};
const def = (names, rest, sign = 1) => names.split(' ').forEach((n) => { DEF[n] = [rest, n, sign]; });
const pair = (names, rest, sign = 1) => names.split(' ').forEach((n) => { DEF[n + 'L'] = [rest, n + 'R', sign]; DEF[n + 'R'] = [rest, n + 'L', sign]; });
def('ox yaw roll', 0, -1); def('oy oz pitch piv', 0);             // the whole figure; piv: what he turns about, 0 the floor, 1 his hips, 2 the top of his head
def('hx hw hr', 0, -1); def('hy hz hp', 0);                        // hips: shift, twist, roll; height (-1 = on the floor), forward, tip (+ = bum up and out)
def('lx tw', 0, -1); def('lz st', 0);                              // spine: lean to the right, twist; bend forward, stretch
def('nx ny nr', 0, -1); def('nu nz np', 0);                        // head: shift, turn, tip to the right; up, forward, nod
pair('fx', 1); pair('fy fz fp', 0); pair('fw', 0.35);              // feet: x in stances, up, forward, toes down; turned out
pair('ao', 0.42); pair('au', -0.86); pair('af', 0.2); pair('cl', 0); // hands: out, up, forward; closed 0..1
def('ck fat', 1); def('ear tk sq red sweat', 0); def('wag', 0, -1); def('spin', 0, -1);  // cheeks, belly; ears back, trunk, squash, flushed, sweat; tail
def('lookx', 0, -1); def('looky', 0);
export const KEYS = Object.keys(DEF);
export const ANGLES = new Set(['yaw', 'pitch', 'roll', 'spin']);
export const rest = (p = {}) => { for (const k of KEYS) p[k] = DEF[k][0]; p.eyes = 'open'; p.mouth = 'smile'; return p; };
export function mirror(p) {
  for (const k of KEYS) { const [, other, sg] = DEF[k]; if (other === k) { if (sg < 0) p[k] = -p[k]; } else if (k.endsWith('L')) { const v = p[k]; p[k] = p[other]; p[other] = v; } }
  return p;
}
const TOP = { rabbit: 1.78, kengo: 2.65, elephant: 1.0, monkey: 1.55, cow: 1.38, sponge: 1.3, bubble: 1.4, duck: 1.4, bird: 1.35 };
const DIMS = {};
/** This one's measurements. tall: to the very top of ears, horns and hats. */
export function dims(id) {
  if (!Object.hasOwn(LOOK, id)) id = 'sponge';
  if (DIMS[id]) return DIMS[id];
  const L = LOOK[id], torso = L.chestY - L.hipY;
  return (DIMS[id] = { id, L, torso, shY: L.chestY + L.chest * 0.34, shX: L.chest * 0.80, H: L.headY + L.head * 0.95, tall: L.headY + L.head * (TOP[id] || 1.05), W: Math.max(L.rump, L.head) * 2 + L.armL });
}
export const TALL = Math.max(...Object.keys(LOOK).map((id) => dims(id).tall));

/** The camera looks down on the stage a little: enough to see which foot is in front. */
const TIP = 0.13, CAM = turn(TIP, 0, 0);

const SUITS = new Map();
/** The same look with another suit: hue 0..360. Shades of the suit (hands, feet that are suit) go with it. */
export function dressed(id, hue) {
  const L = dims(id).L; if (hue === null || hue === undefined || !Number.isFinite(hue)) return L;
  const h = ((Math.round(hue) % 360) + 360) % 360, key = id + h; if (SUITS.has(key)) return SUITS.get(key);
  const hsl = (l, s) => { const a = s * Math.min(l, 1 - l), f = (n) => { const q = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(q - 3, 9 - q, 1))); }; return lin([f(0), f(8), f(4)]); };
  const suit = hsl(0.56, 0.74), dark = hsl(0.36, 0.62), N = { ...L, suit }; for (const q of ['hand', 'foot']) if (L[q] === L.suit) N[q] = suit; else if (id === 'wombat') N[q] = dark;
  if (L.trim === L.suit) N.trim = suit; if (L.skin === L.suit || L.film) { N.skin = L.film ? hsl(0.76, 0.7) : suit; N.bum = N.skin; } if (id === 'elephant') N.tuft = dark;
  if (SUITS.size > 60) SUITS.clear(); SUITS.set(key, N); return N;
}

/* ------------------------------------------------------------------ limbs */
/** Hose from a to b, bowed toward `side`; its ends too near: it bends; too far: it gets thin. */
function hose(k, a, b, len, side, r0, r1, col, o) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, q = Math.max(0.62 * Math.sqrt(Math.max(0, len * len - L * L)), len * 0.06), thin = clamp(Math.sqrt(len / L), 0.74, 1.10);
  const t = dot(side, d) / (L * L), n = unit([side[0] - d[0] * t, side[1] - d[1] * t, side[2] - d[2] * t]), c = [(a[0] + b[0]) / 2 + n[0] * q, (a[1] + b[1]) / 2 + n[1] * q, (a[2] + b[2]) / 2 + n[2] * q];
  k.coil(a, c, b, r0 * thin, r1 * thin, col, o); return c;
}
function foot(k, L, pos, pitch, yaw) {
  const l = L.footL; k.on(pos, turn(pitch, yaw, 0));
  if (L.kind === 'bird') for (const x of [-0.42, 0, 0.42]) k.coil([0, l * 0.16, -l * 0.15], [x * l * 0.5, l * 0.24, l * 0.4], [x * l * 1.25, l * 0.12, l * (0.98 - Math.abs(x) * 0.3)], l * 0.17, l * 0.13, L.foot, { k: 1.6, mat: L.glaze ? MAT.wet : 0 });
  else if (L.kind === 'hoof') k.ball([0, l * 0.5, l * 0.1], [l * 0.72, l * 0.62, l * 0.82], L.foot, { k: 1, mat: MAT.wet }).ball([0, l * 0.3, l * 1.02], [l * 0.09, l * 0.6, l * 0.4], C.ink, { cut: 1, k: 0.8 });
  else if (L.kind === 'foam') for (const [x, y, z, q] of [[-0.3, 0.34, 0.1, 0.42], [0.3, 0.34, 0.1, 0.42], [0, 0.34, 0.55, 0.42], [0, 0.6, 0.1, 0.4]]) k.ball([x * l, y * l, z * l], q * l, L.foot, { k: 1.5, mat: MAT.wet });
  else {
    k.ball([0, l * 0.36, l * 0.22], [l * 0.62, l * 0.42, l * 0.86], L.foot, { k: 3 });
    if (L.kind !== 'mitt') for (const x of [-1, 0, 1]) k.ball([x * l * 0.36, l * 0.26, l * (1.02 - Math.abs(x) * 0.13)], [l * 0.19, l * 0.2, l * 0.2], L.toe, { k: 0.4 });
  }
  k.on();
}
function hand(k, L, p, dir, shut) {
  const r = Math.max(3.4, L.arm * 1.32), d = unit(dir), s = unit(cross(d, [0, 0, 1]));
  if (L.kind === 'hoof') { k.ball(p, r * 1.12, L.hand, { k: 0.8, mat: MAT.wet }); return; }
  if (L.kind === 'foam') { for (const [x, y, z] of [[0, 0, 0.2], [0.55, 0.3, 0], [-0.5, 0.35, 0.1], [0, 0.6, -0.2]]) k.ball([p[0] + x * r, p[1] + y * r, p[2] + z * r], r * 0.75, L.hand, { k: 1, mat: MAT.wet }); return; }
  k.ball(p, r, L.hand, { k: 2.2 });
  const l = 1.12 - 0.6 * shut, z = 0.12 + 0.7 * shut;
  for (const q of [-0.66, 0.02, 0.7]) { const e = l - Math.abs(q) * 0.3; k.ball([p[0] + (d[0] * e + s[0] * q) * r, p[1] + (d[1] * e + s[1] * q) * r, p[2] + r * z], r * (L.kind === 'mitt' ? 0.60 : 0.52), L.hand, { k: r * 0.22 }); }
}
/** Wing arms: one fat hose that ends in three fingers of feathers, and goes where a hand would. */
function wing(k, id, L, sh, h, out, len, back) {
  const r = L.arm, d = [h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, D = [d[0] / l, d[1] / l, d[2] / l], mat = L.glaze ? MAT.wet : 0;
  // the feathers hang on the lower edge, or outward when the wing points straight up or down
  let v = [-D[1] * D[0] + out[0] * 0.55, 1e-3 - (1 - D[1] * D[1]) * 0.9, out[2] * 0.35 - 0.1]; const t = dot(v, D); v = unit([v[0] - D[0] * t, v[1] - D[1] * t, v[2] - D[2] * t]);
  const p = (u, w) => [sh[0] + d[0] * u + v[0] * w * len, sh[1] + d[1] * u + v[1] * w * len, sh[2] + d[2] * u + v[2] * w * len], b = -0.10 - 0.31 * Math.sqrt(Math.max(0, len * len - l * l)) / len, q = clamp(Math.sqrt(len / l), 0.74, 1.1); void back;
  if (id === 'penguin' || id === 'duck') { k.coil(sh, p(0.5, b), p(1.02, 0), r * 0.98 * q, r * 0.62 * q, L.suit, { k: 3, mat }); if (id === 'duck') k.coil(p(0.4, b * 0.4), p(0.7, 0.05), p(0.86, 0.2), r * 0.7 * q, r * 0.42 * q, L.suit, { k: 2, mat }); return; }
  k.coil(sh, p(0.5, b), p(1.03, -0.02), r * q, r * 0.62 * q, L.suit, { k: 3.5 });
  for (const [u, w, z] of [[1.0, 0.17, 0.8], [0.84, 0.30, 0.72], [0.64, 0.36, 0.62]]) k.coil(p(0.36, b * 0.6), p(u * 0.75, w * 0.35 + b * 0.4), p(u, w), r * 0.8 * q, r * 0.34 * (0.7 + z * 0.4) * q, id === 'bird' && z < 0.75 && z > 0.7 ? C.mint : L.suit, { k: 1.6 });
}

/** The head by itself, on whatever frame is set. */
function hood(k, id, L, p, o, H, hq, sq, badge) {
  const hr = L.head, T = o.T || 0, lagX = o.lagX || 0, lagY = o.lagY || 0, film = L.film ? MAT.film : L.glaze ? MAT.wet : 0;
  const sy = clamp(-lagY * 0.005 - sq * 0.10, -0.12, 0.12); k.on(H, hq, [hr * (1 - sy * 0.7), hr * (1 + sy), hr]);
  const gape = { honk: 0.55, yell: 0.45, grin: 0.28, o: 0.26, tongue: 0.24, wobble: 0.10, smallo: 0.12, grit: 0.06, cheeks: 0.1 }[p.mouth] || 0;
  const r = { eyes: p.eyes, mouth: p.mouth, eo: o.eo ?? 1, mo: o.mo ?? 1, lx: p.lookx, ly: p.looky, red: p.red, ear: p.ear, tk: p.tk, gape: gape * (o.mo ?? 1), lagX, lagY, photo: !!o.photo, badge, skin: null };
  k.ball([0, 0.03, -0.06], id === 'goose' ? [0.98, 0.96, 1.0] : id === 'monkey' ? [0.98, 0.95, 0.84] : [1, 0.95, 0.90], L.suit, { k: 0.12, mat: film });
  HEADS[id](k, L, r, T); sculptFace(k, id, L, r, T);
  k.on();
}
/** A head on its own (stickers): its middle at the origin. */
export function badge(k, id, p, o = {}) {
  const D = dims(id), L = o.L || D.L, Q = turn(0.02, 0, 0); k.reset(); k.root([0, 0, 0], Q); hood(k, D.id, L, p, o, [0, 0, 0], turn(p.np, p.ny, -p.nr), 0, true); return { head: { c: [0, 0, 0], q: qmul(Q, turn(p.np, p.ny, -p.nr)), r: L.head } };
}

const spots = () => ({ head: { x: 0, y: 0, r: 0 }, bum: { x: 0, y: 0 }, mouth: { x: 0, y: 0 }, feet: { x: 0, y: 0 }, feetL: { x: 0, y: 0 }, feetR: { x: 0, y: 0 }, back: false });

/** Sculpt pose p. o: { L (dressed look), T (seconds), lagX lagY (head springs), jx jy (rump springs), photo, eo, mo (how far eyes and mouth are open), out (a spots object to fill) }.
    Returns { head: { c, q, r } (picture space, for the photo), spots }. */
export function sculpt(k, id, p, o = {}) {
  const D = dims(id); id = D.id;
  const L = o.L || D.L, T = o.T || 0, hr = L.head, rr0 = L.rump, hip = L.hipY, sq = clamp(p.sq, -0.35, 0.35), film = L.film ? MAT.film : L.glaze ? MAT.wet : 0, body = (b) => ({ k: b, mat: film });
  const rr = rr0 * (1 + 0.12 * sq), cr = L.chest, lagX = o.lagX || 0, lagY = o.lagY || 0, jx = o.jx || 0, jy = o.jy || 0, low = 1 - 0.5 * sq;

  /* the whole figure */
  const RQ = qmul(CAM, turn(p.pitch, p.yaw, -p.roll)), pv = [0, p.piv > 1 ? hip + (D.H - hip) * (p.piv - 1) : hip * p.piv, 0], c = qrot(RQ, pv[0], pv[1], pv[2]), t = qrot(CAM, p.ox * hip + pv[0], p.oy * hip + pv[1], p.oz * hip + pv[2]);
  k.reset(); k.root([t[0] - c[0], t[1] - c[1], t[2] - c[2]], RQ);

  /* hips, spine, head: middles and which way each looks */
  const lying = Math.abs(p.pitch) > 0.9 || Math.abs(p.roll) > 0.9, pq = turn(p.hp, p.hw, -p.hr), cq = turn(p.lz, p.tw, -p.lx);
  const R = [p.hx * L.st, lying ? hip * (1 + p.hy) : Math.max(hip * (1 + p.hy) * low, rr * 0.80), p.hz * hip], cu = qrot(cq, 0, 1, 0), tl = D.torso * (1 + p.st) * low;
  const X = [R[0] + cu[0] * tl, R[1] + cu[1] * tl, R[2] + cu[2] * tl], nl = (L.headY - L.chestY) * (1 + p.st * 0.5), nu = unit([cu[0] * 0.75, cu[1] * 0.75 + 0.25, cu[2] * 0.75]);
  const H = [X[0] + nu[0] * nl + p.nx * hr, X[1] + nu[1] * nl + p.nu * hr, X[2] + nu[2] * nl + p.nz * hr + hr * 0.16], hq = turn(p.np, p.ny, -p.nr - clamp(lagX * 0.006, -0.1, 0.1));
  if (!lying && H[1] < hr * 0.95) H[1] = hr * 0.95;
  const pel = (x, y, z) => { const v = qrot(pq, x * rr, y * rr, z * rr); return [R[0] + v[0], R[1] + v[1], R[2] + v[2]]; }, che = (x, y, z) => { const v = qrot(cq, x * cr, y * cr, z * cr); return [X[0] + v[0], X[1] + v[1], X[2] + v[2]]; };

  /* the suit's body */
  if (id === 'wombat' || id === 'sponge') { const m = at(R, X, 0.45), ax = unit([X[0] - R[0], X[1] - R[1], X[2] - R[2]]), fw = qrot(turn((p.hp * 0.5 + p.lz * 0.5), (p.hw + p.tw) / 2, 0), 0, 0, 1), w = id === 'wombat' ? 1 : 0.92; k.box(m, [rr * w, tl * 0.5 + rr * 0.82, rr * 0.88 * w], rr * 0.40, L.suit, { rot: basis(ax, fw), k: 3 }); }
  else k.ball(R, [rr * (1 + 0.1 * sq), rr * (1 - 0.1 * sq), rr], L.suit, { mat: film }).ball(X, cr, L.suit, body(rr * 0.3)).coil(R, add(at(R, X, 0.5), qrot(pq, 0, 1, 0), tl * 0.1), X, rr * 0.86, cr * 0.94, L.suit, body(rr * 0.3));

  /* belly, bum and tail go with the hips */
  k.on(R, pq, [rr, rr, rr]);
  const B = BODY[id], g = p.fat, bj = clamp(jy * 0.010, -0.10, 0.10), up = tl / rr;
  if (B && B.hips) B.hips(k, L);
  if (id !== 'sponge') k.ball([jx * 0.004, 0.02 + up * 0.18 + bj, 0.45], [0.72 * g, (0.62 + up * 0.20) * g, 0.63 * g], L.belly || L.skin, { k: 0.04, mat: film === MAT.film ? MAT.wet : film }).ball([jx * 0.004, -0.10 + up * 0.18 + bj, 0.45 + 0.61 * g], [0.055, 0.075, 0.10], C.navel, { cut: 1, k: 0.05 });
  else k.ball([0, 0.15 + bj, 0.52], [0.62 * g, 0.62 * g, 0.42 * g], L.skin, { k: 0.05 });
  // the seat of the suit is open: two bare cheeks, on their own spring
  const q = 0.70 * p.ck, cx = clamp(jx * 0.012, -0.16, 0.16), cy = -0.16 - clamp(jy * 0.014, -0.18, 0.18), bm = { k: 0.03, mat: film === MAT.film ? MAT.wet : film };
  if (id === 'wombat') for (const s of [-1, 1]) k.box([s * q * 0.68 + cx, cy, -0.62], [q * 0.68, q * 0.86, q * 0.80], q * 0.26, L.bum, bm);
  else for (const s of [-1, 1]) k.ball([s * q * 0.60 + cx, cy + s * clamp(jx * 0.006, -0.1, 0.1), -0.56], [q * 0.86, q * 0.98, q * 0.92], L.bum, bm);
  k.ball([cx, cy, -0.56 - q * 0.9], [q * 0.065, q * 0.74, q * 0.45], C.hole, { cut: 1, k: 0.06 });
  if (id === 'cow' || id === 'elephant' || id === 'hippo' || TAILS[id]) TAILS[id](k, L, p.wag + 0.25 * S(T * 3) + clamp(-lagX * 0.03 - jx * 0.03, -0.8, 0.8), clamp(-jx * 0.03, -0.4, 0.4), clamp(-jy * 0.03, -0.35, 0.35), T, p.spin);
  k.on();
  if (B && B.chest) { k.on(X, cq, [cr, cr, cr]); B.chest(k, L); k.on(); }

  /* legs */
  const bird = L.kind === 'bird', thin = bird || L.kind === 'mitt' || L.kind === 'foam';
  const feet = [];
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'L' : 'R', fy = lying ? p['fy' + n] * hip : Math.max(0, p['fy' + n] * hip), F = [p['fx' + n] * s * L.st, fy, p['fz' + n] * hip], h = pel(s * 0.52, -0.36, 0.02), pt = p['fp' + n], yw = p['fw' + n] * s; feet.push(F);
    const an = Math.max(L.footL * 0.40, L.leg * 0.86), a = [F[0] - S(yw) * S(pt) * an, F[1] + K(pt) * an, F[2] - S(pt) * an * 0.6];
    hose(k, h, a, hip * 0.86, [s * 0.75, 0.15, 1.0], L.leg * (bird ? 1.3 : 1.12), L.leg * (bird ? 1 : 0.94), thin && !L.film ? L.foot : L.suit, { k: thin ? 1 : 4, mat: film });
    foot(k, L, F, pt, yw);
  }

  /* neck */
  if (L.neck) {
    const e = add(H, qrot(hq, 0, -hr * 0.55, -hr * 0.25)), s = add(X, cu, cr * 0.4), d = [e[0] - s[0], e[1] - s[1], e[2] - s[2]], l = Math.hypot(...d) || 1, b = 0.30 * Math.sqrt(Math.max(0, 1 - Math.min(1, (l / (nl * 0.98)) ** 2))) * nl + 1.2;
    k.rope([s, [s[0] + d[0] * 0.3 - b * 0.5, s[1] + d[1] * 0.3, s[2] + d[2] * 0.3 + b], [s[0] + d[0] * 0.72 + b * 0.5, s[1] + d[1] * 0.72, s[2] + d[2] * 0.72 - b * 0.8], e], hr * 0.36, hr * 0.31, L.suit, { k: 3.5 });
    k.on([s[0] + d[0] * 0.14, s[1] + d[1] * 0.14, s[2] + d[2] * 0.14 + b * 0.3], basis([0, 0.35, 0.93], unit([d[0], d[1], d[2] + 0.01]))); k.ring([0, 0, 0], hr * 0.40, hr * 0.18, L.trim, { k: 0.6 }); k.on();
  } else {
    k.coil(X, at(X, H, 0.5), add(H, qrot(hq, 0, -hr * 0.35, -hr * 0.15)), cr * 0.8, Math.min(cr * 0.8, hr * 0.6), L.suit, body(5));
    if (id === 'bird') { k.on(at(X, H, 0.30), basis([0, 0.4, 0.9], unit([H[0] - X[0], H[1] - X[1], H[2] - X[2] + 0.01]))); k.ring([0, 0, 0], cr * 0.84, 3.0, C.mint, { k: 1.2 }).ring([0, 0, -4.4], cr * 0.95, 2.6, C.plum, { k: 1.2 }); k.on(); }
  }

  /* arms */
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'L' : 'R', sh = che(s * 0.80, 0.34, 0), out = qrot(cq, s, 0, 0), A = L.armL, v = qrot(cq, s * p['ao' + n] * A, p['au' + n] * A, p['af' + n] * A), h = [sh[0] + v[0], sh[1] + v[1], sh[2] + v[2]];
    if (!lying) h[1] = Math.max(h[1], L.arm * 1.3);
    // never through the belly or the head: a hand that would be inside comes out in front (or stays behind)
    const fw = qrot(cq, 0, 0, 1), push = (c0, r0) => { const e = [h[0] - c0[0], h[1] - c0[1], h[2] - c0[2]]; let l = Math.hypot(...e); if (l < r0) { const g = p['af' + n] >= 0 ? r0 - l : l - r0; for (let i = 0; i < 3; i++) e[i] += fw[i] * g * 1.2; l = Math.hypot(...e); const m = r0 / (l || 1); for (let i = 0; i < 3; i++) h[i] = c0[i] + e[i] * m; } };
    push(R, rr * 1.0 + L.arm); push(H, hr * 0.98 + L.arm * 0.6);
    if (L.wing) { wing(k, id, L, sh, h, out, A * 0.96, 0); continue; }
    const m = hose(k, sh, h, A, [out[0] * 0.8, -0.7, out[2] * 0.4 - 0.15], L.arm * 1.10, L.arm * 0.92, L.suit, { k: 3, mat: film });
    hand(k, L, h, [h[0] - m[0], h[1] - m[1], (h[2] - m[2]) * 0.3], p['cl' + n]);
  }

  /* head: a big round hood */
  hood(k, id, L, p, o, H, hq, sq);
  if (p.sweat > 0.04) for (let i = 0; i < 4; i++) {
    const u = (T * 1.7 + i * 0.27) % 1, a = PI * (0.10 + 0.267 * i), d = hr * (1.15 + u * 0.8), x = H[0] + K(a) * d, y = H[1] + S(a) * d - u * u * hr * 0.6, w = hr * 0.14 * (1.15 - u) * Math.min(1.3, p.sweat * 1.2) * Math.min(1, u * 6);
    if (w > 0.6) k.coil([x, y, 6], [x + K(a) * w, y + S(a) * w, 6], [x + K(a) * w * 2.6, y + S(a) * w * 2.6, 6], w, w * 0.2, C.sweat, SHINE);
  }

  /* where things are, in the picture: x right, y up from his feet */
  const w = (v) => k.pt(v), out = o.out || spots(), h = w(H), b = w(pel(0, -0.35, -1.12)), m = w(add(H, qrot(hq, 0, -hr * 0.42, hr * 0.95))), f0 = w(feet[0]), f1 = w(feet[1]);
  out.head.x = h[0]; out.head.y = h[1]; out.head.r = hr; out.bum.x = b[0]; out.bum.y = b[1]; out.back = b[2] > w(R)[2]; out.mouth.x = m[0]; out.mouth.y = m[1];
  out.feetL.x = f0[0]; out.feetL.y = f0[1]; out.feetR.x = f1[0]; out.feetR.y = f1[1]; out.feet.x = (f0[0] + f1[0]) / 2; out.feet.y = Math.min(f0[1], f1[1]);
  return { head: { c: h, q: qmul(RQ, hq), r: hr }, spots: out };
}
const SHINE = { mat: MAT.wet };
/** Roughly where head and rump are (picture space): what the springs follow. */
export function middles(p, id, out) {
  const D = dims(id), L = D.L, hip = L.hipY, Q = turn(p.pitch, p.yaw, -p.roll), py = p.piv > 1 ? hip + (D.H - hip) * (p.piv - 1) : hip * p.piv, c = qrot(turn(p.lz, p.tw, -p.lx), 0, 1, 0), b = qrot(turn(p.hp, p.hw, -p.hr), 0, -0.2 * L.rump, -0.8 * L.rump);
  const R = [p.hx * L.st, hip * (1 + p.hy), p.hz * hip], n = L.headY - hip, h = qrot(Q, R[0] + c[0] * n + p.nx * L.head, R[1] + c[1] * n - py + p.nu * L.head, R[2] + c[2] * n), r = qrot(Q, R[0] + b[0], R[1] + b[1] - py, R[2] + b[2]);
  out[0] = h[0] + p.ox * hip; out[1] = h[1] + p.oy * hip + py; out[2] = r[0] + p.ox * hip; out[3] = r[1] + p.oy * hip + py; return out;
}
export { spots, FACE };
