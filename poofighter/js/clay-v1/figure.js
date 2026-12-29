// From the rig to the clay: strings a figure together every frame. Limbs, neck, trunk and tail are hoses:
// no elbows and no knees, one smooth bend that gets deeper the closer the two ends come.
import { clamp, num, hash } from '../art/util.js';
import { poseRig } from '../art/poses.js';
import { standInButt } from '../art/butt.js';
import { C, LOOK, yawOf } from './cast.js';
import { MAT, basis, turn, dot, cross, unit, at, add } from './lumps.js';
import { sculptHead } from './heads.js';
const S = Math.sin, K = Math.cos, PI = Math.PI;

/* ───────── follow-through ─────────
   The rig jumps from pose to pose. Clay cannot: every number glides to its new value in about three frames,
   and loose parts (head, ears, tail, belly) lag behind the body on a spring. One memory per fighter. */
const KEYS = ['cx', 'cy', 'hx', 'hy', 'ha', 'hsx', 'hsy', 'ear', 'wing', 'cheek', 'fat', 'rump', 'knee', 'red', 'lx', 'ly', 'brow'];
const memory = new WeakMap();
const B = { x: 0, y: 0, dx: 0, dy: 0 };
const FLAPS = new Set(['fly', 'gust', 'win']);

function recall(p, r, T) {
  const yaw = yawOf(p.pose), W = p.char.size[0], H = p.char.size[1], f = p.facing < 0 ? -1 : 1;
  let b = p.butt; if (!b || !Number.isFinite(b.x + b.y + b.dx + b.dy) || !(b.dx || b.dy)) b = standInButt(p, B);
  const want = [...KEYS.map((k) => r[k]), ...r.nf, ...r.ff, ...r.nh, ...r.fh, ...yaw, (b.x - p.x) * f, p.y - b.y, b.dx * f, -b.dy];
  let m = memory.get(p); const dt = m ? T - m.T : -1;
  if (!m || dt < 0 || dt > 0.25 || m.id !== p.char.id || p.pose === 'squashed' || m.pose === 'squashed') {
    m = { v: want, T, f, id: p.char.id, ux: num(p.vx), uy: num(p.vy), wx: 0, wy: 0, turn: 0, pose: p.pose }; memory.set(p, m);
  } else if (dt > 0) {
    const q = 1 - Math.exp(-dt * (FLAPS.has(p.pose) ? 60 : 36)), qb = 1 - Math.exp(-dt * 60), n = want.length;
    for (let i = 0; i < n; i++) m.v[i] += (want[i] - m.v[i]) * (i >= n - 4 ? qb : q);
    if (m.f !== f) { m.turn = 1; m.f = f; }             // turning round: he comes through facing us
    m.turn *= Math.exp(-dt * 15);
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 120) {   // a wobbly spring that follows the speed
      const h = Math.min(left, 1 / 120), vx = clamp(num(p.vx), -900, 900), vy = clamp(num(p.vy), -1100, 1100);
      m.wx += ((vx - m.ux) * 520 - m.wx * 17) * h; m.wy += ((vy - m.uy) * 620 - m.wy * 17) * h; m.ux += m.wx * h; m.uy += m.wy * h;
    }
    m.T = T; m.pose = p.pose;
  }
  const v = m.v; let i = 0; const o = {};
  for (const k of KEYS) o[k] = v[i++];
  o.nf = [v[i++], v[i++]]; o.ff = [v[i++], v[i++]]; o.nh = [v[i++], v[i++]]; o.fh = [v[i++], v[i++]];
  o.yb = v[i++]; o.yr = v[i++]; o.yh = v[i++]; o.bx = v[i++]; o.by = v[i++]; o.dx = v[i++]; o.dy = v[i++];
  // where the loose parts are, compared with the body: units
  o.lagX = clamp((m.ux - num(p.vx)) * 0.026, -13, 13) * f; o.lagY = clamp(-(m.uy - num(p.vy)) * 0.022, -14, 14);
  o.turn = m.turn; o.f = f; o.W = W; o.H = H;
  for (const k of ['eyes', 'mouth', 'trunk', 'sweat', 'shake', 'legFront', 'spin', 'flies', 'steam', 'blow']) o[k] = r[k];
  return o;
}

/** Bow of a hose whose ends are d apart: it keeps its length by bending. */
const bow = (len, d) => 0.62 * Math.sqrt(Math.max(0, len * len - d * d));

/** Hose from a to b, bowed toward `side`; stretched, it gets thin. */
function hose(k, a, b, len, side, r0, r1, col, o) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, q = Math.max(bow(len, L), len * 0.13), thin = clamp(Math.sqrt(len / L), 0.72, 1.12);
  const t = dot(side, d) / (L * L), n = unit([side[0] - d[0] * t, side[1] - d[1] * t, side[2] - d[2] * t]);
  const c = [(a[0] + b[0]) / 2 + n[0] * q, (a[1] + b[1]) / 2 + n[1] * q, (a[2] + b[2]) / 2 + n[2] * q];
  k.coil(a, c, b, r0 * thin, r1 * thin, col, o); return c;
}

function foot(k, L, m, pos, pitch, yaw, far) {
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
  void far; k.on();
}

function hand(k, L, m, p, dir, near) {
  const r = Math.max(2.6, L.arm * m * 1.35), d = unit(dir), s = unit(cross(d, [0, 0, 1]));
  if (L.kind === 'hoof') { k.ball(p, [r * 1.05, r * 1.05, r], L.hand, { k: 0.8, mat: MAT.wet }); return; }
  k.ball(p, r, L.hand, { k: 2.2 });
  for (const q of [-0.75, 0.1, 0.9]) { const e = [p[0] + (d[0] * (1.25 - Math.abs(q) * 0.25) + s[0] * q) * r, p[1] + (d[1] * (1.25 - Math.abs(q) * 0.25) + s[1] * q) * r, p[2] + r * 0.25]; k.ball(e, r * 0.52, L.hand, { k: 1.2 }); }
  void near;
}

/** Wing arms: one fat hose with three fingers of feathers; w 0 = folded, 1 = up and out. */
function wing(k, id, L, m, sh, w, near, bend) {
  const a = near ? -2.02 - w * 1.5 : -1.05 + w * 1.6, len = m * (id === 'goose' ? 0.46 : id === 'penguin' ? 0.42 : 0.50) * (1 + 0.32 * clamp(w, 0, 1)), r = L.arm * m;
  const c = K(a), s = S(a), z = near ? r * 0.5 : -r * 0.3, up = near ? 1 : -1;
  const p = (u, v, d = 0) => [sh[0] + c * len * u - s * len * v * up, sh[1] + s * len * u + c * len * v * up, sh[2] + z + d];
  const mid = p(0.5, 0.14 + bend), tip = p(1, -0.04 - bend);
  if (id === 'penguin') { k.coil(sh, mid, tip, r * 0.95, r * 0.55, L.suit, { k: 3 }); return; }
  k.coil(sh, mid, tip, r, r * 0.62, L.suit, { k: 3.5 });
  for (const [u, v, q] of [[0.98, -0.22, 0.8], [0.8, -0.36, 0.72], [0.6, -0.42, 0.62]]) k.coil(p(0.36, 0.02), p(u * 0.75, v * 0.35), p(u, v - bend), r * 0.8, r * 0.34 * (0.7 + q * 0.4), id === 'bird' && q < 0.75 && q > 0.7 ? C.mint : L.suit, { k: 1.6 });
}

function tail(k, id, L, r, o, V, up, rr, T, wag, m) {
  const root = add(add(V, o, -rr * 0.55), up, rr * 1.0), q = rr;
  const P = (a, b, z = 0) => [root[0] + o[0] * a * q + up[0] * b * q, root[1] + o[1] * a * q + up[1] * b * q, root[2] + (o[2] * a + up[2] * b + z) * q];
  if (id === 'rabbit') { k.ball(P(0.12, 0.05), q * 0.42, L.trim, { k: 1 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + wag * 0.2; k.ball(P(0.2 + K(a) * 0.26, 0.1 + S(a) * 0.26, 0.12), q * 0.24, L.trim, { k: 1.5 }); } return; }
  if (id === 'cow' || id === 'elephant') {
    const w = wag * 0.35, e = P(0.75, 1.15 + 0.1 * w, w); k.rope([root, P(0.75, 0.0, w * 0.3), P(1.15, 0.6, w * 0.7), e], q * 0.12, q * 0.085, L.suit, { k: 1.5 });
    for (const a of [-0.35, 0, 0.35]) k.coil(e, P(0.72 + a * 0.6, 1.4, w), P(0.66 + a, 1.62, w * 1.2), q * 0.15, q * 0.05, id === 'cow' ? L.trim : C.tealD, { k: 1.2 }); return;
  }
  if (id === 'hippo') {
    if (r.spin) { const c = add(V, up, q * 0.55); for (let i = 0; i < 3; i++) { const a = T * 38 + i * 2.094, d = [K(a) * q * 0.95, S(a) * q * 0.95, 0]; k.coil(c, [c[0] + d[0] * 0.5, c[1] + d[1] * 0.5, c[2] + q * 0.5], [c[0] + d[0], c[1] + d[1], c[2] + q * 0.4], q * 0.12, q * 0.24, L.trim, { k: 1 }); } k.ball([c[0], c[1], c[2] + q * 0.4], q * 0.2, C.gold); return; }
    const e = P(0.55, 0.55, wag * 0.2); k.coil(root, P(0.35, 0.05), e, q * 0.15, q * 0.12, L.suit, { k: 2 });
    for (const s of [-1, 1]) k.ball([e[0] + s * q * 0.24, e[1] + q * 0.14, e[2]], [q * 0.27, q * 0.15, q * 0.12], L.trim, { k: 1.2, rot: turn(0, 0, s * (0.5 + 0.2 * wag)) }); return;
  }
  if (id === 'wombat') { k.ball(P(0.1, 0.0), q * 0.17, L.suit, { k: 2 }); return; }
  const n = id === 'penguin' ? 0.7 : id === 'goose' ? 1.05 : 1.35;
  for (const a of [-0.32, 0, 0.32]) k.coil(P(-0.25, -0.2), P(0.3 * n, 0.1 + a * 0.4, a * 0.3), P(0.78 * n, (0.42 + a * 0.75 + wag * 0.05) * n, a * 0.7), q * 0.24, q * (id === 'goose' ? 0.09 : 0.15), a && id === 'bird' ? L.trim : L.suit, { k: 1.8 });
}

function extras(k, p, r, T, head, hr) {
  if (r.sweat > 0) for (let i = 0; i < 4; i++) {
    const u = (T * 1.7 + i * 0.27) % 1, a = PI * (0.12 + 0.25 * i), d = hr * (1.12 + u * 0.85), x = head[0] + K(a) * d, y = head[1] + S(a) * d - u * u * hr * 0.6, q = hr * 0.14 * (1.15 - u) * Math.min(1.3, 0.6 + r.sweat * 0.5);
    if (q > 0.7) k.coil([x, y, 6], [x + K(a) * q, y + S(a) * q, 6], [x + K(a) * q * 2.6, y + S(a) * q * 2.6, 6], q, q * 0.2, C.sweat, { mat: MAT.wet });
  }
  if (r.steam) for (let i = 0; i < 4; i++) {
    const u = (T * 2.2 + i * 0.25) % 1, q = hr * 0.24 * S(PI * Math.min(1, u * 0.9 + 0.12)), s = i % 2 ? 1 : -1, x = head[0] + hr * (0.95 + u * 0.7) * s, y = head[1] + hr * (0.15 + u * 0.8);
    k.ball([x, y, 4], q, C.steam, { mat: MAT.matte }).ball([x + s * q * 0.8, y + q * 0.5, 5], q * 0.7, C.steam, { k: 1, mat: MAT.matte });
  }
  if (r.flies) for (let i = 0; i < 3; i++) {
    const a = T * (3 + i) + i * 2.1, x = head[0] + K(a) * hr * 1.3, y = head[1] + hr * 1.0 + S(a * 1.7) * hr * 0.42, w = S(T * 60 + i) * 0.7;
    k.ball([x, y, hr], [3, 2.5, 2.5], C.fly, { mat: MAT.wet }); for (const s of [-1, 1]) k.ball([x + s * 2.4, y + 2.9, hr], [1.5, 2.9 + w, 1], C.white, { rot: turn(0, 0, s * -0.7), mat: MAT.wet });
  }
  const sl = clamp(num(p.slime), 0, 1);
  if (sl > 0.12) for (let i = 0; i < 1 + sl * 4; i++) {
    const u = (T * (0.5 + hash(i + 3) * 0.4) + hash(i)) % 1, x = (hash(i * 7 + 1) - 0.5) * r.W * 0.85, y = r.H * (0.75 - u * 0.7), q = 2.7 * (1 - u * 0.4);
    k.coil([x, y, r.W * 0.36], [x, y + q, r.W * 0.36], [x, y + q * 2.8, r.W * 0.34], q, q * 0.25, C.muck, { mat: MAT.wet });
  }
}

/** Flattened: a rug with popped eyes. */
function rug(k, p, r, L, m, T) {
  const W = r.W, t = Math.max(7, r.H * 0.15), wob = 1 + 0.25 * S(num(p.poseT) * 30) * Math.exp(-num(p.poseT) * 6), hr = L.head * m;
  for (const s of [-1, 1]) { foot(k, L, m, [s * W * 0.82 - W * 0.06, 0, 4], 0, s * 1.35, false); k.coil([s * W * 0.3, t * 0.6, 6], [s * W * 0.55, t * 1.0, 8], [s * W * 0.72 + W * 0.05, t * 0.5, 10], L.arm * m, L.arm * m * 1.1, L.suit, { k: 3 }); }
  k.ball([0, t * 0.55, 0], [W * 0.72, t * 0.72 * wob, W * 0.36], L.suit, { k: 3 });
  for (const s of [-1, 1]) k.ball([-W * 0.50 + s * t * 0.55, t * 0.85, W * 0.20], [t * 0.80, t * 0.95, t * 0.8], L.bum, { k: 0.6 });
  k.on([W * 0.2, t * 1.15 * wob, W * 0.16], turn(0, 0.15, 0), [hr * 1.45, hr * 0.42, hr * 0.9]);
  sculptHead(k, p.char.id, L, r, T, { flat: true });
  k.on();
  return [W * 0.2, t * 2, 0];
}

/** Sculpt p into k. Returns { f, tint, wet, flash, peek } for the camera; `extra` false leaves out sweat, flies and drips. */
export function sculpt(k, p, T, extra = true) {
  k.reset();
  const id = Object.hasOwn(LOOK, p.char.id) ? p.char.id : 'rabbit', L = LOOK[id], r = recall(p, poseRig(p, T), T);
  const W = r.W, H = r.H, m = Math.min(W, H), hr = L.head * m;
  const jit = r.shake ? S(T * 95) * r.shake * 0.7 : 0, wag = S(T * (p.pose === 'win' ? 16 : p.pose === 'run' ? 11 : 3));
  let head;
  if (p.pose === 'squashed') head = rug(k, p, r, L, m, T);
  else {
    const spin = r.turn * 1.2, yb = r.yb - spin * Math.sign(r.yb || 1) * 0.6, yh = r.yh * (1 - r.turn), yr = r.yr + (p.pose === 'idle' || p.pose === 'run' ? -r.turn * 0.7 : 0);
    const full = 1 + 0.16 * clamp((p.gut ? p.gut.length : 0) / (p.char.gut || 4), 0, 1);
    const rr = L.rump * m * (0.5 + 0.5 * r.rump) * (0.9 + 0.1 * r.fat), cr = L.chest * m * r.fat;
    const side = p.pose === 'slip' && r.dx > 0 ? -1 : 1;      // lying down, the head goes to the other end

    /* pelvis: which way the cheeks look, and which way they part */
    const lat = [K(yr), 0, -S(yr)], dl = Math.hypot(r.dx, r.dy) || 1, dx = r.dx / dl, dy = r.dy / dl, dd = dx * lat[0];
    let o = unit([dx - lat[0] * dd, dy, -lat[2] * dd]); if (Math.hypot(o[0], o[1]) < 0.3) o = unit([dx, dy, 0.5]);
    let up = unit(cross(o, lat)); if (up[1] < -0.05 || (Math.abs(up[1]) <= 0.05 && up[0] > 0)) up = [-up[0], -up[1], -up[2]];
    const V = [r.bx + jit, r.by, o[2] * rr * 1.05], R = [V[0] - o[0] * rr * 1.05, Math.max(V[1] - o[1] * rr * 1.05, rr * 0.8), 0];
    /* chest, with the head's inertia passed down the spine */
    const X = [r.cx * W * side + jit + r.lagX * 0.35, 0, 0]; X[1] = Math.max(cr + r.cy * (H - 2 * cr) * 0.9, cr * 0.9) + r.lagY * 0.3;
    if (id === 'goose' && p.pose !== 'slide') X[1] = Math.min(X[1], H * 0.37);
    head = [r.hx * W * side + jit + r.lagX, hr + r.hy * (H - 2 * hr) * (id === 'goose' ? 1.17 : 1) + r.lagY, hr * 0.12];
    const ax = [X[0] - R[0], X[1] - R[1], 0], al = Math.hypot(ax[0], ax[1]) || 1;
    // a fat one's chest sits inside his belly: then up is up, whatever the two centres say
    const axis = unit([ax[0], ax[1] + rr * 1.5 * clamp(1.35 - al / rr, 0, 1), 0]);
    const fwd = [S(yb), 0, K(yb)], fd = dot(fwd, axis), n = unit([fwd[0] - axis[0] * fd, fwd[1] - axis[1] * fd, fwd[2]]);

    /* the suit's body */
    if (id === 'wombat') {   // a brick
      const c = at(R, X, 0.5); k.box(c, [rr * 1.0, al * 0.5 + rr * 0.86, rr * 0.92], rr * 0.42, L.suit, { rot: basis(axis, n), k: 3 });
    } else {
      const arch = add(at(R, X, 0.5), up, al * 0.14);
      k.ball(R, [rr * (1 + 0.04 * (full - 1)), rr, rr], L.suit).ball(X, cr, L.suit, { k: rr * 0.3 }).coil(R, arch, X, rr * 0.86, cr * 0.9, L.suit, { k: rr * 0.3 });
    }
    if (id === 'cow') { k.ball(add(R, [-rr * 0.38, rr * 0.72, rr * 0.38]), [rr * 0.46, rr * 0.36, rr * 0.46], L.trim, { k: 0.6 }).ball(add(X, [cr * 0.62, cr * 0.30, cr * 0.52]), [cr * 0.44, cr * 0.46, cr * 0.5], L.trim, { k: 0.6 }); }

    /* belly: bare, round, and it fills up as he eats */
    const bc = add(at(R, X, id === 'penguin' ? 0.40 : 0.26), n, rr * 0.45), nb = add(bc, axis, -rr * 0.10), bq = basis(axis, n), gx = full * r.fat;
    if (id === 'penguin') k.ball(add(at(R, X, 0.5), n, rr * 0.40), [rr * 0.82, rr * 0.8 + al * 0.42, rr * 0.63], L.trim, { rot: bq, k: 0.8 });
    k.ball(nb, [rr * 0.72 * gx, (rr * 0.66 + al * 0.22) * gx, rr * 0.63 * gx], L.skin, { rot: bq, k: 0.7 });
    const nav = add(add(nb, n, rr * 0.60 * gx), axis, -rr * 0.20); k.ball(nav, [rr * 0.055, rr * 0.075, rr * 0.10], C.navel, { rot: bq, cut: 1, k: 1 });
    if (id === 'cow') { const u = add(add(nb, n, rr * 0.48), axis, -rr * 0.56); k.ball(u, [rr * 0.3, rr * 0.24, rr * 0.26], C.flush, { k: 1.6 }); for (const s of [-1, 1]) k.ball(add(add(u, bodyX(bq), s * rr * 0.15), axis, -rr * 0.22), [rr * 0.08, rr * 0.14, rr * 0.08], C.flush, { k: 0.8 }); }

    /* the seat of the suit is open: two bare cheeks, the crease ending exactly at the bum point */
    const q = rr * 0.65 * r.cheek, seat = add(V, o, -q * 0.86);
    if (id === 'wombat') for (const s of [-1, 1]) k.box(add(seat, lat, s * q * 0.72), [q * 0.72, q * 0.92, q * 0.80], q * 0.24, L.bum, { rot: basisX(lat, up, o), k: 0.5 });
    else for (const s of [-1, 1]) k.ball(add(seat, lat, s * q * 0.60), [q * 0.86, q * 0.96, q * 0.90], L.bum, { rot: basisX(lat, up, o), k: 0.6 });
    k.ball(add(V, o, -q * 0.05), [q * 0.06, q * 0.7, q * 0.42], C.hole, { rot: basisX(lat, up, o), cut: 1, k: 1.2 });
    if (!r.spin) tail(k, id, L, r, o, V, up, rr, T, wag, m);

    /* legs: near one first. Seen from behind, his left and right change places */
    const swap = K(yr) < -0.12 && !r.legFront, legR = L.leg * m, near = [-lat[0], 0, -lat[2]];
    for (const s of [1, -1]) {
      const t = (s > 0) !== swap ? r.nf : r.ff, fx = t[0] * W * side + (id === 'bird' || id === 'goose' || id === 'penguin' ? 0 : 0), fy = Math.max(0, t[1] * H);
      const hip = [R[0] + near[0] * s * rr * 0.5 + axis[0] * rr * 0.1, R[1] - rr * 0.35, near[2] * s * rr * 0.52], air = fy > H * 0.13;
      const fz = s * rr * (r.legFront ? 0.5 : 0.42), lx = fx - hip[0], ly = fy - hip[1], a = air ? Math.atan2(ly, Math.abs(lx)) : 0;
      const pitch = air ? clamp(-0.75 - a * 0.7, -1.4, 0.9) : 0, fyaw = air ? (lx < 0 ? -0.7 : 0.9) : r.legFront ? s * -0.5 : p.pose === 'squat' || p.pose === 'mega' || p.pose === 'lay' ? (fx < 0 ? -0.6 : 0.8) : 0.85;
      const ankle = [fx - (air ? S(fyaw) * L.footL * m * 0.1 : 0), fy + L.footL * m * 0.42, fz];
      hose(k, hip, ankle, L.legL * H, [lx < 0 ? -1 : 1, 0.25, 0.35], legR * (L.kind === 'bird' ? 1.35 : 1.18), legR * (L.kind === 'bird' ? 1 : 0.92), L.kind === 'bird' ? L.foot : L.suit, { k: L.kind === 'bird' ? 1 : 4 });
      foot(k, L, m, [fx, fy, fz], pitch, fyaw, s < 0);
    }
    if (r.spin) tail(k, id, L, r, o, V, up, rr, T, wag, m);

    /* neck */
    if (id === 'goose') {
      const e = add(head, [-hr * 0.1, -hr * 0.4, -hr * 0.2]), s = [X[0] + cr * 0.2, X[1] + cr * 0.3, 0], d = Math.hypot(e[0] - s[0], e[1] - s[1]), b = bow(H * 0.5, d) + m * 0.05;
      const nx = (e[1] - s[1]) / (d || 1), ny = -(e[0] - s[0]) / (d || 1);
      k.rope([s, [s[0] + (e[0] - s[0]) * 0.3 + nx * b, s[1] + (e[1] - s[1]) * 0.3 + ny * b, 2], [s[0] + (e[0] - s[0]) * 0.72 - nx * b * 0.75, s[1] + (e[1] - s[1]) * 0.72 - ny * b * 0.75, 0], e], m * 0.092, m * 0.078, L.suit, { k: 3.5 });
      k.on([s[0] + (e[0] - s[0]) * 0.13 + nx * b * 0.35, s[1] + (e[1] - s[1]) * 0.13 + ny * b * 0.35, 0], basis([0, 0.35, 0.93], unit([e[0] - s[0] + nx * b, e[1] - s[1] + ny * b, 0.01]))); k.ring([0, 0, 0], m * 0.10, m * 0.046, L.trim, { k: 0.6 }); k.on();
    } else {
      k.coil(X, at(X, head, 0.5), add(head, [0, -hr * 0.3, -hr * 0.1]), cr * 0.8, Math.min(cr * 0.8, hr * 0.6), L.suit, { k: 5 });
      if (id === 'bird') { k.on(add(at(X, head, 0.36), [0, 0, 0]), basis([0, 0.4, 0.9], unit([head[0] - X[0], head[1] - X[1], 0.01]))); k.ring([0, 0, 0], cr * 0.80, m * 0.05, C.mint, { k: 1.2 }).ring([0, 0, -m * 0.075], cr * 0.90, m * 0.042, C.plum, { k: 1.2 }); k.on(); }
    }

    /* arms */
    const la = [K(yb), 0, -S(yb)], low = p.pose === 'slide' || p.pose === 'flop';
    for (const s of [1, -1]) {
      const sh = add(add(X, la, -s * cr * 0.78), axis, cr * 0.34), t = s > 0 ? r.nh : r.fh;
      if (L.kind === 'bird') { wing(k, id, L, m, sh, r.wing, s > 0, 0.05 * S(T * 5) + clamp(r.lagY * 0.012, -0.2, 0.2)); continue; }
      const h = [t[0] * W * side + r.lagX * 0.3, Math.max(t[1] * H + L.arm * m, L.arm * m), s > 0 ? cr * (low ? 1.2 : 0.9) + 3 : cr * 0.45 + 2];
      if (p.pose === 'eat') { const b = S(T * 22 + s) * hr * 0.06; h[0] = head[0] + hr * (s > 0 ? 0.10 : 0.62); h[1] = head[1] - hr * 0.66 + b; h[2] = hr * (s > 0 ? 1.12 : 0.95); }   // both hands to the mouth
      const e = [h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]], far = L.reach * H * 1.35 / (Math.hypot(e[0], e[1], e[2]) || 1); if (far < 1) for (let i = 0; i < 3; i++) h[i] = sh[i] + e[i] * far;   // rubber, but not endless
      const c = hose(k, sh, h, L.reach * H, [-s * 0.9, -0.75, 0.25], L.arm * m * 1.12, L.arm * m * 0.92, L.suit, { k: 3 });
      hand(k, L, m, h, [h[0] - c[0], h[1] - c[1], 0], s > 0);
    }

    /* head: a big round hood, turned to us */
    const ha = r.ha * side - clamp(r.lagX * 0.012, -0.2, 0.2), st = clamp(-r.lagY * 0.006, -0.08, 0.08);
    k.on(head, turn(ha * 0.35 + (r.dy > 0.3 && r.cy > 0.3 && !r.legFront ? -0.05 : 0), yh * side, -ha * 0.85), [hr * r.hsx * (1 + st), hr * r.hsy * (1 - st), hr]);
    sculptHead(k, id, L, r, T, {});
    k.on();
  }
  if (extra) extras(k, p, r, T, head, hr);

  let tint = [0, 0, 0, 0], flash = 0;
  if (num(p.gross) > 0) tint = [0.16, 0.42, 0.05, 0.62 + 0.1 * S(T * 9)];
  if (num(p.hitFlash) > 0) flash = 0.78; else if (num(p.invuln) > 0 && S(T * 40) > 0) flash = 0.5;
  return { f: r.f, tint, flash, wet: num(p.slime) > 0.05 ? clamp(p.slime, 0, 1) : 0, peek: head[1] - hr * 0.2, reach: hr * 2.6, head: { x: head[0], y: head[1], r: hr } };
}
/** x, y, z axes given outright. */
function basisX(x, y, z) { return basis(y, dot(cross(x, y), z) > 0 ? z : [-z[0], -z[1], -z[2]]); }
const bodyX = (q) => [1 - 2 * (q[1] * q[1] + q[2] * q[2]), 2 * (q[0] * q[1] + q[2] * q[3]), 2 * (q[0] * q[2] - q[1] * q[3])];
