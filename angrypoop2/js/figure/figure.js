// From the pose to the clay: puts every number of the pose on a spring, then strings a figure together from them, every frame.
// The modelling is poofighter/js/clay/figure.js (limbs, neck, trunk and tail are hoses: no elbows, no knees, one smooth bend), rebuilt so that
// he can turn right round: x is the picture's own right, and facing left is simply other numbers for the same springs.
import { C, LOOK, SIZE, SCALE, BACK } from './cast.js';
import { MAT, basis, turn, dot, cross, unit, at, add } from './lumps.js';
import { sculptHead } from './heads.js';
import { strike, mirror, blank, KEYS, clamp, num } from './poses.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, N = KEYS.length;

/* ------------------------------------------------------------------ measurements */
const DIMS = {};
export function dims(id) {
  if (!Object.hasOwn(LOOK, id)) id = 'rabbit';
  if (DIMS[id]) return DIMS[id];
  const L = LOOK[id], [W, H] = SIZE[id], m = Math.min(W, H);
  return (DIMS[id] = { id, L, W, H, m, u: SCALE[id], back: BACK[id], hr: L.head * m, cr: L.chest * m, rr: L.rump * m, step: W * 0.2, wing: L.kind === 'bird' });
}

/* ------------------------------------------------------------------ springs */
// loose ends come after the body: ears, trunk, head; feet and pelvis lead
const LOOSE = KEYS.map((k) => (k === 'ear' ? 0.7 : /^t\d/.test(k) ? 0.55 : k === 'side' || k[0] === 'y' ? 0.62 : /^h|^[nf][XYZ]/.test(k) ? 0.86 : /^n[hw]|^f[hw]/.test(k) ? 0.95 : k === 'red' || k === 'sweat' ? 0.4 : 1));
const DEAD = new Set(['red', 'sweat', 'shake', 'side', 'nw', 'fw', 'yr', 'yb', 'yh']);       // these must not overshoot
const CRIT = KEYS.map((k) => DEAD.has(k));

export function memory(id) { return { id, T: null, v: new Float32Array(N), s: new Float32Array(N), a: new Float32Array(N), r: blank(), grip: 0, gx: 0, gy: 0, phase: 0, x: 0, vx: 0, eyes: '', mouth: '', eo: 1, mo: 1, hold: 0, pose: '', ux: 0, uy: 0, wx: 0, wy: 0, hx: 0, hy: 0 }; }

/** Where the pouch hangs when nobody says: world units from his feet, ahead and up. */
export const REST = { x: 62, y: 118, pull: 190 };
const F = { u: [1, 0], G: [0, 0], seat: null };

/** One figure of the world's list, dt later. Returns the numbers to sculpt from (reused). */
export function recall(m, f, i, T, dt, snap = false) {
  const D = dims(m.id), u = D.u * num(f.scale, 1), face = f.face < 0 ? -1 : 1, aim = num(f.aim);
  dt = clamp(num(dt), 0, 0.1); m.side = m.T === null || snap ? face : m.side + (face - m.side) * (1 - Math.exp(-dt * 9));
  const x = num(f.x) - D.back * num(f.scale, 1) * m.side;       // where his feet really are
  const first = m.T === null || snap || Math.abs(x - m.x) > 260;
  const dx = first ? 0 : x - m.x; if (dt > 0) m.vx += (dx / dt - m.vx) * (1 - Math.exp(-dt * 20)); if (first) m.vx = 0;
  let pose = f.pose || 'idle'; if (pose === 'idle' && Math.abs(m.vx) > 14) pose = 'walk';       // shuffling along in Poo Wars
  m.phase += Math.abs(dx) > 0.02 ? dx * face / (u * D.step * 4) * 2 * PI : pose === 'walk' ? dt * 9 : 0;
  // the pouch, in his own units, as if he faced right
  F.u[0] = K(aim) * face; F.u[1] = -S(aim);
  const g = f.grip, known = g && Number.isFinite(g.x + g.y), pull = clamp(num(f.pull), 0, 1);
  F.G[0] = known ? (g.x - x) * face / u : (REST.x - F.u[0] * pull * REST.pull) / u; F.G[1] = known ? (num(f.y) - g.y) / u : Math.max(10, REST.y - F.u[1] * pull * REST.pull) / u;
  F.seat = known && f.seat !== false ? seat(D, F.G) : null;
  F.pose = pose; F.poseT = f.poseT; F.poseD = f.poseD; F.pull = f.pull; F.mood = f.mood; F.lookY = f.lookY; F.i = i; F.near = f.near !== false && (pose === 'idle') && !f.away;
  const { q, a, M } = strike(F, D, T, m), way = face * M.flip;
  if (way < 0) { mirror(q); mirror(a); }
  const v = m.v, s = m.s, o = m.a;
  if (first) {
    KEYS.forEach((k, j) => { v[j] = q[k]; s[j] = 0; o[j] = a[k]; });
    m.grip = M.grip; m.gx = F.G[0] * face; m.gy = F.G[1]; m.eyes = M.eyes; m.mouth = M.mouth; m.eo = m.mo = 1; m.ux = m.uy = m.wx = m.wy = 0; m.hx = q.hx + x / u; m.hy = q.hy;
  } else if (dt > 0) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, fast = 1 - Math.exp(-dt * 55);
    for (let j = 0; j < N; j++) {
      const w = M.w * LOOSE[j], c = 2 * w * (CRIT[j] ? 1 : M.z), goal = q[KEYS[j]]; let p = v[j], sp = s[j];
      for (let e = 0; e < n; e++) { sp += ((goal - p) * w * w - sp * c) * h; p += sp * h; }
      v[j] = p; s[j] = sp; o[j] += (a[KEYS[j]] - o[j]) * fast;
    }
    m.grip += (M.grip - m.grip) * (1 - Math.exp(-dt * (M.grip ? 16 : 45)));
    if (M.grip) { m.gx = F.G[0] * face; m.gy = F.G[1]; }
    // a face changes through a blink, and not more than ten times a second
    m.hold += dt;
    if (m.hold > 0.09 || pose !== m.pose) {
      if (M.eyes !== m.eyes) { if (M.eyes !== 'blink' && m.eyes !== 'blink') m.eo = 0.2; m.eyes = M.eyes; m.hold = 0; }
      if (M.mouth !== m.mouth) { m.mouth = M.mouth; m.mo = 0.25; m.hold = 0; }
    }
    m.eo += (1 - m.eo) * (1 - Math.exp(-dt * 24)); m.mo += (1 - m.mo) * (1 - Math.exp(-dt * 20));
  }
  const r = m.r; for (let j = 0; j < N; j++) r[KEYS[j]] = v[j] + o[j];
  if (!first && dt > 0) {      // ears, trunk, tail and belly trail behind the head on a wobbly spring
    const X = x / u + r.hx, Y = r.hy + r.oy, vx = clamp((X - m.hx) / dt, -700, 700), vy = clamp((Y - m.hy) / dt, -700, 700); m.hx = X; m.hy = Y;
    for (let left = dt; left > 1e-5; left -= 1 / 120) { const h = Math.min(left, 1 / 120); m.wx += ((vx - m.ux) * 520 - m.wx * 17) * h; m.wy += ((vy - m.uy) * 620 - m.wy * 17) * h; m.ux += m.wx * h; m.uy += m.wy * h; }
    r.lagX = clamp((m.ux - vx) * 0.03, -13, 13); r.lagY = clamp((vy - m.uy) * -0.026, -14, 14);
  } else r.lagX = r.lagY = 0;
  m.T = T; m.x = x; m.pose = pose;
  r.grip = m.grip; r.gx = m.gx; r.gy = m.gy; r.eyes = m.eyes; r.mouth = m.mouth; r.eo = m.eo; r.x = x; r.mo = m.mo; r.steam = M.steam; r.flies = M.flies;
  r.trunk = r.trunk || new Float32Array(12); for (let j = 0; j < 12; j++) r.trunk[j] = r['t' + j];
  return r;
}
/** Squatting: the pelvis that puts the bum over the pouch, as near as his legs let him. */
function seat(D, G) { return [clamp(-(G[0] - D.rr * 0.9), -D.W * 0.42, D.W * 0.05), clamp(G[1] - D.rr * 0.45, D.rr, D.H * 0.70)]; }

/* ------------------------------------------------------------------ limbs */
/** Bow of a hose whose ends are d apart: it keeps its length by bending. */
const bow = (len, d) => 0.62 * Math.sqrt(Math.max(0, len * len - d * d));

/** Hose from a to b, bowed toward `side`; stretched, it gets thin. */
function hose(k, a, b, len, side, r0, r1, col, o) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, q = Math.max(bow(len, L), len * 0.13), thin = clamp(Math.sqrt(len / L), 0.70, 1.12);
  const t = dot(side, d) / (L * L), n = unit([side[0] - d[0] * t, side[1] - d[1] * t, side[2] - d[2] * t]);
  const c = [(a[0] + b[0]) / 2 + n[0] * q, (a[1] + b[1]) / 2 + n[1] * q, (a[2] + b[2]) / 2 + n[2] * q];
  k.coil(a, c, b, r0 * thin, r1 * thin, col, o); return c;
}

function foot(k, L, m, pos, pitch, yaw) {
  const l = L.footL * m;
  k.on(pos, turn(pitch, yaw, 0));
  if (L.kind === 'bird') {
    for (const x of [-0.42, 0, 0.42]) k.coil([0, l * 0.16, -l * 0.15], [x * l * 0.5, l * 0.24, l * 0.4], [x * l * 1.25, l * 0.12, l * (0.98 - Math.abs(x) * 0.3)], l * 0.17, l * 0.13, L.foot, { k: 1.6 });
  } else if (L.kind === 'hoof') {
    k.ball([0, l * 0.5, l * 0.1], [l * 0.72, l * 0.62, l * 0.82], L.foot, { k: 1, mat: MAT.wet }).ball([0, l * 0.3, l * 1.02], [l * 0.09, l * 0.6, l * 0.4], C.ink, { cut: 1, k: 0.8 });
  } else {
    k.ball([0, l * 0.36, l * 0.22], [l * 0.62, l * 0.42, l * 0.86], L.foot, { k: 3 });
    for (const x of [-1, 0, 1]) k.ball([x * l * 0.36, l * 0.26, l * (1.02 - Math.abs(x) * 0.13)], [l * 0.19, l * 0.2, l * 0.2], L.toe, { k: 0.4 });
  }
  k.on();
}

/** shut 0..1: fingers closed round the pouch */
function hand(k, L, m, p, dir, shut) {
  const r = Math.max(2.6, L.arm * m * 1.35), d = unit(dir), s = unit(cross(d, [0, 0, 1]));
  if (L.kind === 'hoof') { k.ball(p, [r * 1.05, r * 1.05, r], L.hand, { k: 0.8, mat: MAT.wet }); return; }
  k.ball(p, r, L.hand, { k: 2.2 });
  const l = 1.25 - 0.55 * shut, z = 0.25 + 0.65 * shut;
  for (const q of [-0.75, 0.1, 0.9]) { const e = l - Math.abs(q) * 0.25; k.ball([p[0] + (d[0] * e + s[0] * q) * r, p[1] + (d[1] * e + s[1] * q) * r, p[2] + r * z], r * 0.52, L.hand, { k: 1.2 }); }
}

/** Wing arms: one fat hose that ends in three fingers of feathers, and goes where a hand would. */
function wing(k, id, L, m, sh, h, out, len) {
  const r = L.arm * m, d = [h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, D = [d[0] / l, d[1] / l, d[2] / l];
  // the feathers hang on the lower edge, or outward when the wing points straight up or down
  let v = [-D[1] * D[0] + out[0] * 0.55, 1e-3 - (1 - D[1] * D[1]) * 0.9, out[2] * 0.35]; const t = dot(v, D); v = unit([v[0] - D[0] * t, v[1] - D[1] * t, v[2] - D[2] * t]);
  const p = (u, w) => [sh[0] + d[0] * u + v[0] * w * len, sh[1] + d[1] * u + v[1] * w * len, sh[2] + d[2] * u + v[2] * w * len], b = -0.10 - 0.5 * bow(len, l) / len, q = clamp(Math.sqrt(len / l), 0.72, 1.12);
  if (id === 'penguin') { k.coil(sh, p(0.5, b), p(1.02, 0), r * 0.95 * q, r * 0.58 * q, L.suit, { k: 3 }); return; }
  k.coil(sh, p(0.5, b), p(1.03, -0.02), r * q, r * 0.62 * q, L.suit, { k: 3.5 });
  for (const [u, w, z] of [[1.0, 0.17, 0.8], [0.84, 0.30, 0.72], [0.64, 0.36, 0.62]]) k.coil(p(0.36, b * 0.6), p(u * 0.75, w * 0.35 + b * 0.4), p(u, w), r * 0.8 * q, r * 0.34 * (0.7 + z * 0.4) * q, id === 'bird' && z < 0.75 && z > 0.7 ? C.mint : L.suit, { k: 1.6 });
}

function tail(k, id, L, r, o, V, up, lat, rr, wag) {
  const root = add(add(V, o, -rr * 0.55), up, rr * 1.0), q = rr, lx = r.lagX * 0.03, ly = r.lagY * 0.03;
  const P = (a, b, z = 0) => [root[0] + (o[0] * a + up[0] * b - lat[0] * z + lx * b) * q, root[1] + (o[1] * a + up[1] * b + ly * b) * q, root[2] + (o[2] * a + up[2] * b - lat[2] * z) * q];
  if (id === 'rabbit') { k.ball(P(0.12, 0.05), q * 0.42, L.trim, { k: 1 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + wag * 0.2; k.ball(P(0.2 + K(a) * 0.26, 0.1 + S(a) * 0.26, 0.12), q * 0.24, L.trim, { k: 1.5 }); } return; }
  if (id === 'cow' || id === 'elephant') {
    const w = wag * 0.35, e = P(0.75, 1.15 + 0.1 * w, w); k.rope([root, P(0.75, 0.0, w * 0.3), P(1.15, 0.6, w * 0.7), e], q * 0.12, q * 0.085, L.suit, { k: 1.5 });
    for (const a of [-0.35, 0, 0.35]) k.coil(e, P(0.72 + a * 0.6, 1.4, w), P(0.66 + a, 1.62, w * 1.2), q * 0.15, q * 0.05, id === 'cow' ? L.trim : C.tealD, { k: 1.2 }); return;
  }
  if (id === 'hippo') {
    const e = P(0.55, 0.55, wag * 0.2); k.coil(root, P(0.35, 0.05), e, q * 0.15, q * 0.12, L.suit, { k: 2 });
    for (const s of [-1, 1]) k.ball([e[0] + s * q * 0.24, e[1] + q * 0.14, e[2]], [q * 0.27, q * 0.15, q * 0.12], L.trim, { k: 1.2, rot: turn(0, 0, s * (0.5 + 0.2 * wag)) }); return;
  }
  if (id === 'wombat') { k.ball(P(0.30, -0.55), q * 0.17, L.suit, { k: 2 }); return; }
  const n = id === 'penguin' ? 0.7 : id === 'goose' ? 1.05 : 1.35;
  for (const a of [-0.32, 0, 0.32]) k.coil(P(-0.25, -0.2), P(0.3 * n, 0.1 + a * 0.4, a * 0.3), P(0.78 * n, (0.42 + a * 0.75 + wag * 0.05) * n, a * 0.7), q * 0.24, q * (id === 'goose' ? 0.09 : 0.15), a && id === 'bird' ? L.trim : L.suit, { k: 1.8 });
}

function extras(k, r, T, H, hr) {
  if (r.sweat > 0.04) for (let i = 0; i < 4; i++) {
    const u = (T * 1.7 + i * 0.27) % 1, a = PI * (0.12 + 0.25 * i), d = hr * (1.12 + u * 0.85), x = H[0] + K(a) * d, y = H[1] + S(a) * d - u * u * hr * 0.6, q = hr * 0.14 * (1.15 - u) * Math.min(1.3, r.sweat * 1.2) * Math.min(1, u * 6);
    if (q > 0.6) k.coil([x, y, 6], [x + K(a) * q, y + S(a) * q, 6], [x + K(a) * q * 2.6, y + S(a) * q * 2.6, 6], q, q * 0.2, C.sweat, { mat: MAT.wet });
  }
  if (r.steam) for (let i = 0; i < 4; i++) {
    const u = (T * 2.2 + i * 0.25) % 1, q = hr * 0.24 * S(PI * Math.min(1, u * 0.9 + 0.12)), s = i % 2 ? 1 : -1, x = H[0] + hr * (0.95 + u * 0.7) * s, y = H[1] + hr * (0.15 + u * 0.8);
    k.ball([x, y, 4], q, C.steam, { mat: MAT.matte }).ball([x + s * q * 0.8, y + q * 0.5, 5], q * 0.7, C.steam, { k: 1, mat: MAT.matte });
  }
  if (r.flies) for (let i = 0; i < 3; i++) {
    const a = T * (3 + i) + i * 2.1, x = H[0] + K(a) * hr * 1.3, y = H[1] + hr * 1.0 + S(a * 1.7) * hr * 0.42, w = S(T * 60 + i) * 0.7;
    k.ball([x, y, hr], [3, 2.5, 2.5], C.fly, { mat: MAT.wet }); for (const s of [-1, 1]) k.ball([x + s * 2.4, y + 2.9, hr], [1.5, 2.9 + w, 1], C.white, { rot: turn(0, 0, s * -0.7), mat: MAT.wet });
  }
}

/* ------------------------------------------------------------------ the figure */
/** Sculpt the numbers r into the lump list k. Returns { head: [x, y, radius], bum: [x, y] } in the model's units. */
export function sculpt(k, id, r, T, extra = true) {
  k.reset();
  const D = dims(id), { L, W, H, m, hr } = D; id = D.id;
  const jit = r.shake > 0.01 ? S(T * 95) * r.shake * 0.7 : 0, wag = S(T * 3) + clamp(r.lagX * 0.12, -1, 1), side = r.side, lift = Math.max(0, r.oy);
  const rr = D.rr * (0.9 + 0.1 * r.fat), cr = D.cr * r.fat;

  /* pelvis: which way the cheeks look (o), which way they part (lat) */
  const lat = [K(r.yr), 0, -S(r.yr)], ct = K(r.tilt), st = S(r.tilt), o = [-S(r.yr) * ct, st, -K(r.yr) * ct], up = [S(r.yr) * st, ct, K(r.yr) * st], ahead = [S(r.yr), 0, K(r.yr)];
  const R = [r.px + jit, Math.max(r.py, rr * 0.86) + lift, 0], V = add(R, o, rr * 1.05);
  const X = [r.cx + jit, Math.max(r.cy, cr * 0.95) + lift, 0];
  if (id === 'goose') X[1] = Math.min(X[1], H * 0.40 + lift);
  const head = [r.hx + jit, Math.max(id === 'goose' ? hr + (r.hy - hr) * 1.17 : r.hy, hr * 0.96) + lift, hr * 0.12];
  const ax = [X[0] - R[0], X[1] - R[1], 0], al = Math.hypot(ax[0], ax[1]) || 1;
  // a fat one's chest sits inside his belly: then up is up, whatever the two centres say
  const axis = unit([ax[0], ax[1] + rr * 1.5 * clamp(1.35 - al / rr, 0, 1), 0]);
  const fwd = [S(r.yb), 0, K(r.yb)], fd = dot(fwd, axis), n = unit([fwd[0] - axis[0] * fd, fwd[1] - axis[1] * fd, fwd[2] - axis[2] * fd]);
  const la = [K(r.yb), 0, -S(r.yb)], body = (c, a, b, d) => [c[0] + a * la[0] + d * fwd[0], c[1] + b, c[2] + a * la[2] + d * fwd[2]], hips = (a, b, d) => [R[0] + (a * lat[0] + d * ahead[0]) * rr, R[1] + b * rr, R[2] + (a * lat[2] + d * ahead[2]) * rr];

  /* the suit's body */
  const mid = at(R, X, 0.5); if (id === 'wombat') mid[1] = Math.max(mid[1], lift + Math.abs(axis[0]) * (al * 0.5 + rr * 0.72) + Math.abs(axis[1]) * rr * 0.80);
  if (id === 'wombat') k.box(mid, [rr * 1.0, al * 0.5 + rr * 0.86, rr * 0.92], rr * 0.42, L.suit, { rot: basis(axis, n), k: 3 });      // a brick
  else k.ball(R, rr, L.suit).ball(X, cr, L.suit, { k: rr * 0.3 }).coil(R, add(at(R, X, 0.5), up, al * 0.14), X, rr * 0.86, cr * 0.9, L.suit, { k: rr * 0.3 });
  if (id === 'cow') k.ball(hips(-0.48, 0.72, -0.24), [rr * 0.46, rr * 0.36, rr * 0.46], L.trim, { k: 0.6 }).ball(body(X, 0.22 * cr, 0.30 * cr, 0.78 * cr), [cr * 0.44, cr * 0.46, cr * 0.5], L.trim, { k: 0.6 });

  /* belly: bare and round */
  const nb = add(add(at(R, X, id === 'penguin' ? 0.40 : 0.26), n, rr * 0.45), axis, -rr * 0.10), bq = basis(axis, n), gx = r.fat;
  if (id === 'penguin') k.ball(add(at(R, X, 0.5), n, rr * 0.40), [rr * 0.82, rr * 0.8 + al * 0.42, rr * 0.63], L.trim, { rot: bq, k: 0.8 });
  k.ball(nb, [rr * 0.72 * gx, (rr * 0.66 + al * 0.22) * gx, rr * 0.63 * gx], L.skin, { rot: bq, k: 0.7 });
  k.ball(add(add(nb, n, rr * 0.60 * gx), axis, -rr * 0.20), [rr * 0.055, rr * 0.075, rr * 0.10], C.navel, { rot: bq, cut: 1, k: 1 });
  if (id === 'cow') { const u = add(add(nb, n, rr * 0.48), axis, -rr * 0.56); k.ball(u, [rr * 0.3, rr * 0.24, rr * 0.26], C.flush, { k: 1.6 }); for (const s of [-1, 1]) k.ball(add(add(u, bodyX(bq), s * rr * 0.15), axis, -rr * 0.22), [rr * 0.08, rr * 0.14, rr * 0.08], C.flush, { k: 0.8 }); }

  /* the seat of the suit is open: two bare cheeks */
  const q = rr * 0.65 * r.cheek, bum = add(V, o, -q * 0.86), sit = basis(up, o);
  if (id === 'wombat') for (const s of [-1, 1]) k.box(add(bum, lat, s * q * 0.72), [q * 0.72, q * 0.92, q * 0.80], q * 0.24, L.bum, { rot: sit, k: 0.5 });
  else for (const s of [-1, 1]) k.ball(add(bum, lat, s * q * 0.60), [q * 0.86, q * 0.96, q * 0.90], L.bum, { rot: sit, k: 0.6 });
  k.ball(add(V, o, -q * 0.05), [q * 0.06, q * 0.7, q * 0.42], C.hole, { rot: sit, cut: 1, k: 1.2 });
  tail(k, id, L, r, o, V, up, lat, rr, wag);

  /* legs */
  const legR = L.leg * m, bird = L.kind === 'bird';
  for (const s of [1, -1]) {
    const g = s > 0 ? 'nf' : 'ff', fx = r[g + 'x'], fy = Math.max(0, r[g + 'y']) + lift, fz = r[g + 'z'];
    const hip = [R[0] - lat[0] * s * rr * 0.5 + axis[0] * rr * 0.1, R[1] - rr * 0.35, -lat[2] * s * rr * 0.52], lx = fx - hip[0], ankle = [fx, fy + Math.max(L.footL * m * 0.42, legR * 0.90), fz];
    hose(k, hip, ankle, L.legL * H, [lx / (Math.abs(lx) + 5) + side * 0.35, 0.25, 0.4], legR * (bird ? 1.35 : 1.18), legR * (bird ? 1 : 0.92), bird ? L.foot : L.suit, { k: bird ? 1 : 4 });
    foot(k, L, m, [fx, fy, fz], r[g + 'p'], r[g + 'a']);
  }

  /* neck */
  if (id === 'goose') {
    const e = add(head, [-hr * 0.1 * side, -hr * 0.4, -hr * 0.2]), s = [X[0] + cr * 0.2 * side, X[1] + cr * 0.3, 0], d = Math.hypot(e[0] - s[0], e[1] - s[1]), b = (bow(H * 0.5, d) + m * 0.05) * side;
    const nx = (e[1] - s[1]) / (d || 1), ny = -(e[0] - s[0]) / (d || 1), th = clamp(Math.sqrt(H * 0.42 / (d || 1)), 0.75, 1);
    k.rope([s, [s[0] + (e[0] - s[0]) * 0.3 + nx * b, s[1] + (e[1] - s[1]) * 0.3 + ny * b, 2], [s[0] + (e[0] - s[0]) * 0.72 - nx * b * 0.75, s[1] + (e[1] - s[1]) * 0.72 - ny * b * 0.75, 0], e], m * 0.092 * th, m * 0.078 * th, L.suit, { k: 3.5 });
    k.on([s[0] + (e[0] - s[0]) * 0.13 + nx * b * 0.35, s[1] + (e[1] - s[1]) * 0.13 + ny * b * 0.35, 0], basis([0, 0.35, 0.93], unit([e[0] - s[0] + nx * b, e[1] - s[1] + ny * b, 0.01]))); k.ring([0, 0, 0], m * 0.10, m * 0.046, L.trim, { k: 0.6 }); k.on();
  } else {
    k.coil(X, at(X, head, 0.5), add(head, [0, -hr * 0.3, -hr * 0.1]), cr * 0.8, Math.min(cr * 0.8, hr * 0.6), L.suit, { k: 5 });
    if (id === 'bird') { k.on(at(X, head, 0.36), basis([0, 0.4, 0.9], unit([head[0] - X[0], head[1] - X[1], 0.01]))); k.ring([0, 0, 0], cr * 0.80, m * 0.05, C.mint, { k: 1.2 }).ring([0, 0, -m * 0.075], cr * 0.90, m * 0.042, C.plum, { k: 1.2 }); k.on(); }
  }

  /* arms: from the shoulder to the hand, or to the head, or to the pouch */
  for (const s of [1, -1]) {
    const g = s > 0 ? 'n' : 'f', out = [-la[0] * s, 0, -la[2] * s], sh = add(add(X, out, cr * 0.78), axis, cr * 0.34), w = clamp(r[g + 'w'], 0, 1);
    const h = [r[g + 'hx'], Math.max(r[g + 'hy'], 0) + L.arm * m + lift, r[g + 'hz']], b = r.grip;
    if (w > 0.001) { h[0] += (head[0] + r[g + 'X'] * hr - h[0]) * w; h[1] += (head[1] + r[g + 'Y'] * hr - h[1]) * w; h[2] += (r[g + 'Z'] * hr - h[2]) * w; }
    if (b > 0.001) { h[0] += (r.gx - side * 2 - h[0]) * b; h[1] += (r.gy + (out[2] > 0 ? -2 : 3) - h[1]) * b; h[2] += (out[2] * 11 + 5 - h[2]) * b;
      const over = b * clamp(1.5 - Math.hypot(r.gx - R[0], r.gy - R[1]) / rr, 0, 1); h[2] += (rr * (1.12 + out[2] * 0.08) + 4 - h[2]) * over; }      // the pouch hangs in front of a big belly, not in it
    // rubber, but not endless
    const e = [h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]], far = L.reach * H * (1.35 + 1.0 * b) / (Math.hypot(e[0], e[1], e[2]) || 1); if (far < 1) for (let i = 0; i < 3; i++) h[i] = sh[i] + e[i] * far;
    if (bird) { wing(k, id, L, m, sh, h, out, L.reach * H * 0.86); continue; }
    const c = hose(k, sh, h, L.reach * H, [out[0] * 0.9, -0.75, out[2] * 0.4 + 0.25], L.arm * m * 1.12, L.arm * m * 0.92, L.suit, { k: 3 });
    hand(k, L, m, h, [h[0] - c[0], h[1] - c[1], 0], b);
  }

  /* head: a big round hood, turned to us */
  const ha = r.ha - clamp(r.lagX * 0.010, -0.16, 0.16), stc = clamp(-r.lagY * 0.006, -0.08, 0.08);
  k.on(head, turn(Math.abs(ha) * 0.2 + r.hp, r.yh, -ha * 0.85), [hr * r.hsx * (1 + stc), hr * r.hsy * (1 - stc), hr]);
  sculptHead(k, id, L, r, T, {});
  k.on();
  if (extra) extras(k, r, T, head, hr);
  return { head: [head[0], head[1], hr], bum: [V[0], V[1]] };
}
const bodyX = (q) => [1 - 2 * (q[1] * q[1] + q[2] * q[2]), 2 * (q[0] * q[1] + q[2] * q[3]), 2 * (q[0] * q[2] - q[1] * q[3])];
