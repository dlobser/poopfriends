// From the rig to the clay: strings a figure together every frame. Limbs, neck, trunk and tail are hoses:
// no elbows and no knees, one smooth bend that gets deeper the closer the two ends come.
// The body, the wings and the arms that go round it are the Studio's (poostudio/js/figure/figure.js); the rig, the bum point and the turning are this game's own.
// Lengths are fractions of H, the height of his hit box: from the floor to the top of the hood. Ears, horns and crest stick out of it.
import { clamp, num, hash } from '../art/util.js';
import { poseRig } from '../art/poses.js';
import { standInButt } from '../art/butt.js';
import { C, LOOK, yawOf } from './cast.js';
import { MAT, basis, turn, qmul, qrot, dot, cross, unit, at, add } from './lumps.js';
import { sculptHead, TRUNK } from './heads.js';
const S = Math.sin, K = Math.cos, PI = Math.PI;

/* ───────── follow-through ─────────
   The rig jumps from pose to pose. Clay cannot: every number glides to its new value in about three frames,
   and loose parts (head, ears, tail, belly) lag behind the body on a spring. One memory per fighter. */
const KEYS = ['cx', 'cy', 'hx', 'hy', 'ha', 'hsx', 'hsy', 'ear', 'wing', 'cheek', 'fat', 'rump', 'knee', 'red', 'lx', 'ly', 'brow', 'own', 'hang'];
const memory = new WeakMap();
const B = { x: 0, y: 0, dx: 0, dy: 0 };
/* Where nothing comes out of him the pelvis need not be where the game keeps the bum: he stands on his legs as he was designed. How much. */
const OWN = { idle: 1, run: 0.6, jump: 0.8, fall: 0.8, land: 0.6, hit: 1, stun: 0.8, buried: 1, eat: 1, win: 0.8, gust: 1, honk: 1, trunk: 1 };
const FLAPS = new Set(['fly', 'gust', 'win']);

function recall(p, r, T) {
  const yaw = yawOf(p.pose), W = p.char.size[0], H = p.char.size[1], f = p.facing < 0 ? -1 : 1;
  let b = p.butt; if (!b || !Number.isFinite(b.x + b.y + b.dx + b.dy) || !(b.dx || b.dy)) b = standInButt(p, B);
  r.own = Object.hasOwn(OWN, p.pose) ? OWN[p.pose] : 0; r.hang = p.pose === 'idle' ? 1 : 0;
  const want = [...KEYS.map((k) => r[k]), ...r.nf, ...r.ff, ...r.nh, ...r.fh, ...yaw, (b.x - p.x) * f, p.y - b.y, b.dx * f, -b.dy];
  let m = memory.get(p); const dt = m ? T - m.T : -1;
  if (!m || dt < 0 || dt > 0.25 || m.id !== p.char.id || p.pose === 'squashed' || m.pose === 'squashed') {
    m = { v: want, T, f, id: p.char.id, ux: num(p.vx), uy: num(p.vy), wx: 0, wy: 0, turn: 0, pose: p.pose, due: 9, arms: {}, tk: null }; memory.set(p, m);
  } else if (dt > 0) {
    const q = 1 - Math.exp(-dt * (FLAPS.has(p.pose) ? 60 : 36)), qb = 1 - Math.exp(-dt * 60), n = want.length;
    for (let i = 0; i < n; i++) m.v[i] += (want[i] - m.v[i]) * (i >= n - 4 ? qb : q);
    if (m.f !== f) { m.turn = 1; m.f = f; }             // turning round: he comes through facing us
    m.turn *= Math.exp(-dt * 15);
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 120) {   // a wobbly spring that follows the speed
      const h = Math.min(left, 1 / 120), vx = clamp(num(p.vx), -900, 900), vy = clamp(num(p.vy), -1100, 1100);
      m.wx += ((vx - m.ux) * 520 - m.wx * 17) * h; m.wy += ((vy - m.uy) * 620 - m.wy * 17) * h; m.ux += m.wx * h; m.uy += m.wy * h;
    }
    m.T = T; m.pose = p.pose; m.due += dt;
  }
  const v = m.v; let i = 0; const o = {};
  for (const k of KEYS) o[k] = v[i++];
  o.nf = [v[i++], v[i++]]; o.ff = [v[i++], v[i++]]; o.nh = [v[i++], v[i++]]; o.fh = [v[i++], v[i++]];
  o.yb = v[i++]; o.yr = v[i++]; o.yh = v[i++]; o.bx = v[i++]; o.by = v[i++]; o.dx = v[i++]; o.dy = v[i++];
  // where the loose parts are, compared with the body: units
  o.lagX = clamp((m.ux - num(p.vx)) * 0.026, -13, 13) * f; o.lagY = clamp(-(m.uy - num(p.vy)) * 0.022, -14, 14);
  o.turn = m.turn; o.f = f; o.W = W; o.H = H; o.m = m; m.arms.due = m.due;
  // the trunk swings from one place to the next
  const tk = TRUNK[r.trunk] || TRUNK.rest; if (!m.tk || dt < 0) m.tk = [...tk]; else if (dt > 0) { const e = 1 - Math.exp(-dt * 22); for (let j = 0; j < 12; j++) m.tk[j] += (tk[j] - m.tk[j]) * e; }
  o.trunk = m.tk; o.trunkName = r.trunk; o.eo = o.mo = 1;
  for (const k of ['eyes', 'mouth', 'sweat', 'shake', 'legFront', 'spin', 'flies', 'steam', 'blow']) o[k] = r[k];
  return o;
}

/** Bow of a hose whose ends are d apart: it keeps its length by bending. */
const bow = (len, d) => 0.62 * Math.sqrt(Math.max(0, len * len - d * d));

/** Hose from a to b, bowed toward `side`; stretched, it gets thin. */
function hose(k, a, b, len, side, r0, r1, col, o, bend) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, q = Math.max(bow(len, L), len * 0.13), thin = clamp(Math.sqrt(len / L), 0.70, 1.12);
  const t = dot(side, d) / (L * L), n = unit([side[0] - d[0] * t, side[1] - d[1] * t, side[2] - d[2] * t]);
  const c = [(a[0] + b[0]) / 2 + n[0] * q, (a[1] + b[1]) / 2 + n[1] * q, (a[2] + b[2]) / 2 + n[2] * q];
  if (bend) bend(c, (r0 + r1) * 0.35 * thin);
  k.coil(a, c, b, r0 * thin, r1 * thin, col, o); return c;
}

function foot(k, id, L, m, pos, pitch, yaw, out) {
  const w = L.sole * m;      // half its width: everything is measured in that
  k.on(pos, turn(pitch, yaw, 0));
  if (L.kind === 'bird') {
    const big = id === 'goose', r = big ? 0.29 : 0.27; for (const [x, z] of big ? [[-0.78, 1.12], [0.10, 1.42], [0.86, 0.98]] : [[-0.70, 0.95], [0, 1.25], [0.70, 0.95]]) k.coil([0, w * 0.40, -w * 0.10], [x * w * out * 0.55, w * 0.42, z * w * 0.5], [x * w * out, w * r, z * w], w * (big ? 0.36 : 0.30), w * r, L.foot, { k: w * (big ? 0.30 : 0.12) });
  } else if (L.kind === 'hoof') {
    for (const s of [-1, 1]) k.ball([s * w * 0.46, w * 0.46, w * 0.45], [w * 0.54, w * 0.48, w * 0.86], L.foot, { k: 0.3 });
  } else if (L.kind === 'flipper') {
    for (const [x, z] of [[-0.62, 0.62], [0.62, 0.62], [0, 0.78]]) k.ball([x * w, w * 0.36, z * w], [w * 0.40, w * 0.36, w * 0.62], L.foot, { k: 0.5 });
  } else {
    k.ball([0, w * 0.52, w * 0.28], [w * 0.98, w * 0.62, w * 1.08], L.foot, { k: 3 });
    for (const x of [-1, 0, 1]) k.ball([x * w * 0.60, w * 0.37, w * (1.24 - Math.abs(x) * 0.14)], [w * 0.335, w * 0.37, w * 0.34], L.toe, { k: 0.15 });
  }
  k.on();
}

/** What a sleeve ends in. mitt: a cream or brown hand looking out of it, three round nubs; paw: the same clay as the arm, three fingers apart; hoof: two halves. */
function hand(k, L, m, p, dir) {
  const r = L.arm[1] * m, d = unit(dir), s = unit(cross(d, [0, 0, 1])), P = (a, b, z = 0) => [p[0] + (d[0] * a + s[0] * b) * r, p[1] + (d[1] * a + s[1] * b) * r, p[2] + (d[2] * a + z) * r];
  if (L.kind === 'hoof') { for (const b of [-0.46, 0.46]) k.coil(P(0.35, b), P(0.6, b * 1.06, 0.05), P(0.92, b * 1.05, 0.05), r * 0.62, r * 0.55, L.hand, { k: 0.4 }); return; }
  if (L.kind === 'paw') { k.ball(P(0.15, 0), r * 1.10, L.hand, { k: 1.5 }); for (const [a, b] of L.snug ? [[1.35, -0.78], [1.62, 0], [1.35, 0.78]] : [[1.45, -1.0], [1.85, 0.02], [1.40, 1.02]]) k.coil(P(0.25, b * 0.35), P(a * 0.6, b * 0.75, 0.1), P(a, b, 0.12), r * 0.62, r * 0.50, L.hand, { k: 0.5 }); return; }
  k.ball(P(0.62, 0), r * 0.90, L.hand, { k: 0.2 }); for (const b of [-0.62, 0, 0.62]) k.coil(P(0.75, b * 0.9, 0.05), P(1.0, b * 1.02, 0.12), P(1.34 - Math.abs(b) * 0.16, b * 1.02, 0.10), r * 0.40, r * 0.40, L.hand, { k: 0.25 });
}

/** Wing arms go where a hand would. The penguin's is a flipper, a paddle; the others' end in three fingers of feathers, which hang on the lower edge, or outward when the wing points up or down. */
function wing(k, id, L, m, sh, h, out, len, bend, way, free) {
  const [r0, r1] = L.arm, d = [h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, D = [d[0] / l, d[1] / l, d[2] / l], q = clamp(Math.sqrt(len / l), 0.75, 1.12);
  const e = Math.max(0, Math.abs(D[1]) - 0.85) * 5; let v = [D[1] * D[0] + out[0] * e, 1e-3 - 1 + D[1] * D[1], D[1] * D[2] + out[2] * e]; const t = dot(v, D); v = unit([v[0] - D[0] * t, v[1] - D[1] * t, v[2] - D[2] * t]);
  if (id === 'penguin') { hose(k, sh, h, len, [out[0] * 0.9, -0.3, out[2] * 0.4 + 0.2], r0 * m, r1 * m, L.suit, { k: 2 }, bend); return; }
  const p = (u, w, z = 0) => { const o = u < 1 ? 2 * u * (1 - u) : 0; return [sh[0] + d[0] * u + v[0] * w * m + B[0] * o, sh[1] + d[1] * u + v[1] * w * m + B[1] * o, sh[2] + d[2] * u + v[2] * w * m + z * m + B[2] * o]; }, b = -0.03 - 0.3 * bow(len, l) / m, B = [0, 0, 0];
  // the whole wing goes round him with its leading edge (B), and then each feather sees to its own tip
  const edge = (a, c, e, r) => { const c0 = [c[0], c[1], c[2]]; bend(c, r); for (let i = 0; i < 3; i++) B[i] = c[i] - c0[i]; return c; }, feather = (a, c, e, ra, rb, o, n) => { free(n, e, rb * 0.7); k.coil(a, around(a, c, e, (ra + rb) * 0.35, way), e, ra, rb, L.suit, o); };
  if (id === 'goose') {      // an arched shoulder, and four fat feathers fanned out under it
    const e = p(1.02, 0.0); k.coil(sh, edge(sh, p(0.56, -0.062), e, (r0 + r1) * 0.35 * m * q), e, r0 * m * q, r1 * m * q, L.suit, { k: 2 });
    for (const [u, w, c] of [[0.98, 0.066, 0.56], [0.86, 0.124, 0.46], [0.68, 0.166, 0.36]]) feather(p(c * 0.5, -0.01), p(c + 0.14, w * 0.34 - 0.02, 0.01), p(u, w, 0.018), r0 * m * 0.62 * q, r1 * m * q, { k: 0.45 }, u);
    return;
  }
  const e1 = p(0.76, 0.012); k.coil(sh, edge(sh, p(0.38, b), e1, (r0 + r1) * 0.35 * m * q), free('E', e1, r1 * m * 0.7), r0 * m * q, r1 * m * q, L.suit, { k: 3 });
  for (const [u, w] of [[1.10, 0.0], [1.02, 0.068], [0.84, 0.112]]) feather(free('S' + u, p(0.60, w * 0.25), r1 * m * 0.5), p(0.60 + (u - 0.60) * 0.55, w * 0.60), p(u, w, 0.01), r1 * m * 0.66 * q, r1 * m * 0.62 * q, { k: 0.45 }, u);
}

function tail(k, id, L, r, o, V, up, lat, rr, wag, T) {
  const root = add(add(V, o, -rr * 0.55), up, rr), q = rr, lx = r.lagX * 0.03, ly = r.lagY * 0.03;
  const P = (a, b, z = 0) => [root[0] + (o[0] * a + up[0] * b - lat[0] * z + lx * b) * q, root[1] + (o[1] * a + up[1] * b + ly * b) * q, root[2] + (o[2] * a + up[2] * b - lat[2] * z) * q];
  if (id === 'rabbit') { k.ball(P(0.12, 0.05), q * 0.42, L.trim, { k: 1 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + wag * 0.2; k.ball(P(0.2 + K(a) * 0.26, 0.1 + S(a) * 0.26, 0.12), q * 0.24, L.trim, { k: 1.5 }); } return; }
  if (id === 'cow' || id === 'elephant') {
    if (id === 'elephant') { const w = wag * 0.3, e = P(0.62, 0.30, w); k.coil(root, P(0.62, 0.35, w * 0.4), e, q * 0.10, q * 0.075, L.suit, { k: 1.5 }); for (const a of [-0.2, 0, 0.2]) k.coil(e, P(0.70 + a * 0.4, 0.12, w), P(0.70 + a, -0.10, w * 1.2), q * 0.11, q * 0.05, C.tealD, { k: 1.2 }); return; }
    const w = wag * 0.35, e = P(0.75, 1.15 + 0.1 * w, w); k.rope([root, P(0.75, 0.0, w * 0.3), P(1.15, 0.6, w * 0.7), e], q * 0.12, q * 0.085, L.suit, { k: 1.5 });
    for (const a of [-0.35, 0, 0.35]) k.coil(e, P(0.72 + a * 0.6, 1.4, w), P(0.66 + a, 1.62, w * 1.2), q * 0.15, q * 0.05, L.trim, { k: 1.2 }); return;
  }
  if (id === 'hippo') {
    if (r.spin) { const c = add(V, up, q * 0.55); for (let i = 0; i < 3; i++) { const a = T * 38 + i * 2.094, d = [K(a) * q * 0.95, S(a) * q * 0.95, 0]; k.coil(c, [c[0] + d[0] * 0.5, c[1] + d[1] * 0.5, c[2] + q * 0.5], [c[0] + d[0], c[1] + d[1], c[2] + q * 0.4], q * 0.12, q * 0.24, L.trim, { k: 1 }); } k.ball([c[0], c[1], c[2] + q * 0.4], q * 0.2, C.yolk); return; }
    const e = P(0.55, 0.55, wag * 0.2); k.coil(root, P(0.35, 0.05), e, q * 0.15, q * 0.12, L.suit, { k: 2 });
    for (const s of [-1, 1]) k.ball([e[0] + s * q * 0.24, e[1] + q * 0.14, e[2]], [q * 0.27, q * 0.15, q * 0.12], L.trim, { k: 1.2, rot: turn(0, 0, s * (0.5 + 0.2 * wag)) }); return;
  }
  if (id === 'wombat') { k.ball(P(0.30, -0.55), q * 0.17, L.suit, { k: 2 }); return; }
  const n = id === 'penguin' ? 0.7 : id === 'goose' ? 1.05 : 1.35;
  for (const a of [-0.32, 0, 0.32]) k.coil(P(-0.25, -0.2), P(0.3 * n, 0.1 + a * 0.4, a * 0.3), P(0.78 * n, (0.42 + a * 0.75 + wag * 0.05) * n, a * 0.7), q * 0.24, q * (id === 'goose' ? 0.09 : 0.15), a && id === 'bird' ? L.trim : L.suit, { k: 1.8 });
}

function extras(k, p, r, T, head, hr, low) {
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
    k.ball([x, y, hr], [3, 2.5, 2.5], C.fly, { mat: MAT.wet }); for (const s of [-1, 1]) k.ball([x + s * 2.4, y + 2.9, hr], [1.5, 2.9 + w, 1], C.steam, { rot: turn(0, 0, s * -0.7), mat: MAT.wet });
  }
  const sl = clamp(num(p.slime), 0, 1);
  if (sl > 0.12) for (let i = 0; i < 1 + sl * 4; i++) {
    // from his face down to his belly, on the front of whichever is there
    const u = (T * (0.5 + hash(i + 3) * 0.4) + hash(i)) % 1, b = low || [head[0], head[1] * 0.4, 0, hr * 0.7, hr * 0.7], w = hr + (b[3] - hr) * u, e = (hash(i * 7 + 1) - 0.5) * 1.3, x = head[0] + (b[0] - head[0]) * u + e * w, y = head[1] + (b[1] - head[1]) * u - hr * 0.2, q = 2.7 * (1 - u * 0.4), z = head[2] * (1 - u) + (hr * 0.85 * (1 - u) + b[4] * u) * Math.sqrt(1 - e * e);
    k.coil([x, y, z], [x, y + q, z], [x, y + q * 2.8, z - 1], q, q * 0.25, C.muck, { mat: MAT.wet });
  }
}

/* The big lumps of whoever is being modelled, as ellipsoids: middle, the three axes, the three radii. */
const SOLIDS = [];
const solid = (c, q, rx, ry, rz) => SOLIDS.push({ c, x: qrot(q, 1, 0, 0), y: qrot(q, 0, 1, 0), z: qrot(q, 0, 0, 1), rx, ry, rz, far: Math.max(rx, ry, rz) });
/** p, moved until something r thick there only touches them. The deeper it is, the more it leans to `way` (his own side, and forward), so that it never has to change its mind about which side to come out of. */
function clear(p, r, way) {
  let x = p[0], y = p[1], z = p[2];
  for (let pass = 0; pass < 2; pass++) for (const s of SOLIDS) {
    const dx = x - s.c[0], dy = y - s.c[1], dz = z - s.c[2], R = s.far + r; if (dx * dx + dy * dy + dz * dz > R * R) continue;
    const X = s.x, Y = s.y, Z = s.z, A = s.rx + r, B = s.ry + r, C = s.rz + r; let a = (dx * X[0] + dy * X[1] + dz * X[2]) / A, b = (dx * Y[0] + dy * Y[1] + dz * Y[2]) / B, c = (dx * Z[0] + dy * Z[1] + dz * Z[2]) / C; const f = Math.sqrt(a * a + b * b + c * c); if (f >= 1) continue;
    const g = 1 - f; a += (way[0] * X[0] + way[1] * X[1] + way[2] * X[2]) * g; b += (way[0] * Y[0] + way[1] * Y[1] + way[2] * Y[2]) * g; c += (way[0] * Z[0] + way[1] * Z[1] + way[2] * Z[2]) * g;
    const l = 1 / (Math.sqrt(a * a + b * b + c * c) || 1); a *= l * A; b *= l * B; c *= l * C;
    x = s.c[0] + X[0] * a + Y[0] * b + Z[0] * c; y = s.c[1] + X[1] * a + Y[1] * b + Z[1] * c; z = s.c[2] + X[2] * a + Y[2] * b + Z[2] * c;
  }
  return [x, y, z];
}
/** The middle of a hose from a to b, moved until the hose goes round them instead of through. Its first quarter is left alone: that is the shoulder, and a shoulder is in the body. */
function around(a, c, b, r, way) {
  c = [c[0], c[1], c[2]];
  for (let pass = 0; pass < 2; pass++) for (const t of ROUND_AT) {
    const u = 1 - t, m = 2 * u * t, p = [u * u * a[0] + m * c[0] + t * t * b[0], u * u * a[1] + m * c[1] + t * t * b[1], u * u * a[2] + m * c[2] + t * t * b[2]], q = clear(p, t < 0.3 ? r * 0.6 : r, way), w = (t < 0.3 ? 0.8 : 1) / Math.max(0.42, m);
    c[0] += (q[0] - p[0]) * w; c[1] += (q[1] - p[1]) * w; c[2] += (q[2] - p[2]) * w;
  }
  return c;
}
/** Add d to p, a little behind time and never faster than an arm can swing: r keeps where it had got to. */
function follow(r, key, p, d) {
  const o = r[key] || (r[key] = [d[0], d[1], d[2]]), x = d[0] - o[0], y = d[1] - o[1], z = d[2] - o[2], e = Math.min(1 - Math.exp(-r.due * 45), 420 * r.due / (Math.sqrt(x * x + y * y + z * z) + 1e-6));
  o[0] += x * e; o[1] += y * e; o[2] += z * e; p[0] += o[0]; p[1] += o[1]; p[2] += o[2];
}
const ROUND_AT = [0.82, 0.62, 0.42, 0.26];


/** Flattened: a rug with popped eyes. */
function rug(k, p, r, id, L, T) {
  const W = r.W, H = r.H, t = Math.max(7, H * 0.15), wob = 1 + 0.25 * S(num(p.poseT) * 30) * Math.exp(-num(p.poseT) * 6), hr = L.head * H, wide = 1.45 / Math.sqrt(L.wide);
  for (const s of [-1, 1]) { foot(k, id, L, H, [s * W * 0.82 - W * 0.06, 0, 4], 0, s * 1.35, s); k.coil([s * W * 0.3, t * 0.6, 6], [s * W * 0.55, t * 1.0, 8], [s * W * 0.72 + W * 0.05, t * 0.5, 10], L.arm[0] * H, L.arm[1] * H, L.suit, { k: 3 }); }
  k.ball([0, t * 0.55, 0], [W * 0.72, t * 0.72 * wob, W * 0.36], L.suit, { k: 3 });
  for (const s of [-1, 1]) k.ball([-W * 0.50 + s * t * 0.55, t * 0.85, W * 0.20], [t * 0.80, t * 0.95, t * 0.8], L.bum, { k: 0.6 });
  k.on([W * 0.2, t * 1.15 * wob, W * 0.16], turn(0, 0.15, 0), [hr * wide, hr * 0.46, hr * 0.9]);
  sculptHead(k, id, L, r, T, true);
  k.on();
  return [W * 0.2, t * 2, 0];
}

/** Sculpt p into k. Returns { f, tint, wet, flash, peek } for the camera; `extra` false leaves out sweat, flies and drips. */
export function sculpt(k, p, T, extra = true) {
  k.reset(); k.solids = SOLIDS; SOLIDS.length = 0; k.arms = [];
  const id = Object.hasOwn(LOOK, p.char.id) ? p.char.id : 'rabbit', L = LOOK[id], r = recall(p, poseRig(p, T), T);
  const W = r.W, H = r.H, hr = L.head * H, hw = hr * L.wide;      // half his head's height, and its width
  const jit = r.shake ? S(T * 95) * r.shake * 0.7 : 0, wag = S(T * (p.pose === 'win' ? 16 : p.pose === 'run' ? 11 : 3));
  let head, tub = null;
  if (p.pose === 'squashed') head = rug(k, p, r, id, L, T);
  else {
    const spin = r.turn * 1.2, yb = r.yb - spin * Math.sign(r.yb || 1) * 0.6, yh = r.yh * (1 - r.turn), yr = r.yr + (p.pose === 'idle' || p.pose === 'run' ? -r.turn * 0.7 : 0);
    const full = 1 + 0.12 * clamp((p.gut ? p.gut.length : 0) / (p.char.gut || 4), 0, 1), gx = full * r.fat;      // the belly fills up as he eats
    const rr = L.rr * H * (0.5 + 0.5 * r.rump) * (0.9 + 0.1 * r.fat), cr = L.cr * H * r.fat;
    const side = p.pose === 'slip' && r.dx > 0 ? -1 : 1;      // lying down, the head goes to the other end

    /* pelvis: which way the cheeks look, and which way they part. The crease ends exactly at the bum point, wherever something is coming out of it */
    const lat = [K(yr), 0, -S(yr)], dl = Math.hypot(r.dx, r.dy) || 1, dx = r.dx / dl, dy = r.dy / dl, dd = dx * lat[0];
    let o = unit([dx - lat[0] * dd, dy, -lat[2] * dd]); if (Math.hypot(o[0], o[1]) < 0.3) o = unit([dx, dy, 0.5]);
    let up = unit(cross(o, lat)); if (up[1] < -0.05 || (Math.abs(up[1]) <= 0.05 && up[0] > 0)) up = [-up[0], -up[1], -up[2]];
    const bx = rr * L.rx * full, by = rr * L.ry * full, bz = rr * L.rz * full;
    const R = [r.bx + jit - o[0] * rr * 1.05, r.by - o[1] * rr * 1.05, 0]; R[0] += (r.cx * W * side * 0.4 - R[0]) * r.own * 0.45; R[1] += (L.hip * H - R[1]) * r.own; R[1] = Math.max(R[1], by * 0.9);
    const V = add(R, o, rr * 1.05), ahead = [S(yr), 0, K(yr)];
    /* head, then the chest on the way from one to the other, as he was designed */
    head = [r.hx * W * side + jit + r.lagX, Math.max(hr * 0.9, hr + r.hy * (H - 2 * hr) + r.lagY), hr * 0.12];
    const tc = (L.chest - L.hip) / (1 - L.head - L.hip), X = [r.cx * W * side + jit + r.lagX * 0.35, Math.max(R[1] + (head[1] - R[1]) * tc + r.lagY * 0.1, cr * 0.95), 0];
    if (L.sit) { const u = unit([head[0] - X[0], head[1] - X[1], 0]); head[0] -= u[0] * L.sit * H; head[1] -= u[1] * L.sit * H; }      // no neck: it sits right on him
    const ax = [X[0] - R[0], X[1] - R[1], 0], al = Math.hypot(ax[0], ax[1]) || 1;
    // a fat one's chest sits inside his belly: then up is up, whatever the two centres say
    const axis = unit([ax[0], ax[1] + rr * 1.5 * clamp(1.35 - al / rr, 0, 1), 0]);
    const fwd = [S(yb), 0, K(yb)], fd = dot(fwd, axis), n = unit([fwd[0] - axis[0] * fd, fwd[1] - axis[1] * fd, fwd[2]]);
    // bent double, his face comes out over his own belly instead of sinking into it
    for (const [c, a, b] of [[R, (bx + by) / 2, Math.max(bx, bz)], [X, cr, cr]]) { const d = Math.max(0, Math.hypot(head[0] - c[0], head[1] - c[1]) - hr * 0.6) / a; if (d < 1) head[2] = Math.max(head[2], b * Math.sqrt(1 - d * d) - hr * L.deep * 0.45); }

    tub = [R[0], R[1], R[2], bx, bz];
    /* the suit's body: an egg for a rump, a ball for a chest, and what is between */
    const bq = basis(axis, n), thick = rr * Math.min(0.86, L.ry * 0.92, L.rz * 0.9);
    k.ball(R, [bx, by, bz], L.suit, { rot: bq }).ball(X, cr, L.suit, { k: rr * 0.3 }).coil(R, add(at(R, X, 0.5), up, al * 0.14), X, thick, cr * 0.9, L.suit, { k: rr * 0.3 });
    if (id !== 'goose') k.coil(X, at(X, head, 0.5), add(head, [0, -hr * 0.3, -hr * 0.1]), cr * 0.85, Math.min(cr * 0.8, hr * 0.5), L.suit, { k: 1.2 });      // the neck, before the belly is let in
    if (id === 'penguin') k.ball(add(R, axis, -by * 0.42), [bx * 0.98, by * 0.60, bz], L.suit, { rot: bq, k: rr * 0.3 });      // a skittle: widest low down
    /** A place on the front of him, `a` to his left and `b` up from the rump's middle, as fractions of H: on the surface of rump or chest, whichever stands out further there. */
    const side1 = bodyX(bq), skin = (a, b) => {
      a *= H; b *= H; const e = 1 - (a / bx) ** 2 - (b / by) ** 2, f = cr * cr - a * a - (b - al) ** 2, t = clamp(b / al, 0, 1), w = thick + (cr * 0.9 - thick) * t, g = w * w - a * a, z = Math.max(e > 0 ? bz * Math.sqrt(e) : 0, f > 0 ? Math.sqrt(f) : 0, g > 0 && b > 0 && b < al ? Math.sqrt(g) : 0);
      return add(add(add(R, side1, a), axis, b), n, z); };
    if (id === 'cow') for (const [a, b, w, h, yaw] of [[-0.082, 0.098, 0.052, 0.070, -0.50], [0.050, 0.172, 0.052, 0.068, 0.40], [0.112, 0.070, 0.046, 0.066, 0.80]]) k.ball(add(skin(a, b), n, -H * 0.008), [H * w, H * h, H * 0.034], L.trim, { rot: qmul(bq, [0, S(yaw / 2), 0, K(yaw / 2)]), k: 0.25 });

    let tum = null, neck = null;
    /* belly: bare, and let into the suit with a line round it, like the face */
    if (L.tum) {
      const [tw, th, ty] = L.tum, w = tw * H * gx, h = th * H * gx, deep = (a, b) => dot(add(skin(a, b), R, -1), n), zt = deep(0, ty + th * 0.92), zb = deep(0, ty - th * 0.92), zs = deep(tw * 0.96, ty), lean = Math.atan2(zb - zt, h * 1.84), z = (zt + zb) * 0.30 + zs * 0.40, dz = Math.max(deep(0, ty) - z, H * 0.04) + H * 0.016;
      const nb = add(add(R, axis, ty * H), n, z), tq = qmul(bq, [S(-lean / 2), 0, 0, K(-lean / 2)]), g = H * 0.007;
      k.ball(nb, [w + g, h + g, dz + H * 0.09], L.groove, { rot: tq, cut: 1, k: 0.3 }).ball(nb, [w, h, dz], L.belly, { rot: tq, k: 0.15 }); tum = [nb, tq, w, h, dz];
      k.ball(add(add(nb, n, dz), axis, -h * 0.05), [H * 0.015, H * 0.017, H * 0.020], C.navel, { rot: bq, cut: 1, k: 0.4 });
    }
    if (id === 'cow') {      // the udder: a pink cushion low on the belly, two teats on it and three below
      const u = skin(0, -0.035); u[1] = Math.max(u[1], rr * 0.45); const T0 = (a, b, z) => add(add(add(u, side1, a * H), axis, b * H), n, z * H);
      k.ball(u, [H * 0.084, H * 0.074, H * 0.060], C.udder, { rot: bq, k: 0.3 }); for (const s of [-1, 1]) k.ball(T0(s * 0.043, 0.006, 0.050), H * 0.0175, C.udder, { k: 0.3 }).ball(T0(s * 0.043, -0.058, 0.030), H * 0.020, C.udder, { k: 0.3 }); k.ball(T0(0, -0.076, 0.030), H * 0.017, C.udder, { k: 0.3 });
    }
    if (id === 'bird') {      // the band: a ring round him, high in front
      const t = 0.62, f = add(n.map((v) => v * -S(t)), axis, K(t)); k.on(add(R, axis, -H * 0.02), basis(n.map((v, i) => v * K(t) + axis[i] * S(t)), f)); k.ring([0, 0, 0], rr * 1.10 * full, H * 0.030, C.band, { k: 0.2 }); k.on();
    }

    /* the seat of the suit is open: two bare cheeks, the crease ending exactly at the bum point */
    const q = rr * 0.65 * r.cheek, bum = add(V, o, -q * 0.86), sit = basisX(lat, up, o);
    for (const s of [-1, 1]) k.ball(add(bum, lat, s * q * 0.60), [q * 0.86, q * 0.96, q * 0.90], L.bum, { rot: sit, k: 0.6 });
    k.ball(add(V, o, -q * 0.05), [q * 0.085, q * 0.78, q * 0.5], C.hole, { rot: sit, cut: 1, k: 1.2 });
    if (!r.spin) tail(k, id, L, r, o, V, up, lat, rr, wag, T);

    /* legs: near one first. Seen from behind, his left and right change places */
    const swap = K(yr) < -0.12 && !r.legFront, thin = L.kind === 'bird', legC = thin ? L.foot : L.suit, legL = Math.max(0.17, (L.hip - L.rr * 0.35 - L.sole * 0.7) * 1.05) * H, l0 = L.leg[0] * H, l1 = L.leg[1] * H;
    for (const s of [1, -1]) {
      const t = (s > 0) !== swap ? r.nf : r.ff, fx = t[0] * W * side, fy = Math.max(0, t[1] * H), fz = s * L.stance * H * (r.legFront ? 0.75 : 0.62);
      const hip = [R[0] - lat[0] * s * L.stance * H * 0.62 + axis[0] * rr * 0.1, R[1] - rr * 0.35, -lat[2] * s * L.stance * H * 0.62], air = fy > H * 0.13, lx = fx - hip[0], ly = fy - hip[1], a = air ? Math.atan2(ly, Math.abs(lx)) : 0;
      const pitch = air ? clamp(-0.75 - a * 0.7, -1.4, 0.9) : 0, fyaw = air ? (lx < 0 ? -0.7 : 0.9) : r.legFront ? s * -0.5 : p.pose === 'squat' || p.pose === 'mega' || p.pose === 'lay' ? (fx < 0 ? -0.6 : 0.8) : 0.85;
      const ankle = [fx, fy + Math.max(L.sole * H * 0.7, l1 * 0.8), fz], kt = id === 'goose' ? 0.62 : 0.5, c = hose(k, hip, ankle, legL, [lx < 0 ? -1 : 1, 0.25, 0.35], l0, l1, legC, { k: thin ? 1 : 3 });
      if (L.knee) k.ball([0, 1, 2].map((i) => hip[i] * (1 - kt) ** 2 + 2 * c[i] * kt * (1 - kt) + ankle[i] * kt * kt + ahead[i] * H * 0.022), [L.knee * H, L.knee * H * 0.88, L.knee * H], legC, { k: 0.8 });
      if (id === 'cow' && !air) k.coil([fx, fy + H * 0.13, fz], [fx, fy + H * 0.10, fz + 0.3], [fx, fy + H * 0.075, fz + H * 0.02], l1, H * 0.066, L.suit, { k: 1.5 });
      foot(k, id, L, H, [fx, fy, fz], pitch, fyaw, s * -1);
    }
    if (r.spin) tail(k, id, L, r, o, V, up, lat, rr, wag, T);

    /* neck */
    if (id === 'goose') {
      const e = add(head, [-hr * 0.1, -hr * 0.55, -hr * 0.1]), s = [X[0], X[1] + cr * 0.35, X[2]], d = Math.hypot(e[0] - s[0], e[1] - s[1]), b = (bow(H * 0.35, d) + H * 0.035) * 0.8;
      const nx = (e[1] - s[1]) / (d || 1), ny = -(e[0] - s[0]) / (d || 1), th = clamp(Math.sqrt(H * 0.36 / (d || 1)), 0.75, 1.1), J = (t, w) => [s[0] + (e[0] - s[0]) * t + nx * b * w, s[1] + (e[1] - s[1]) * t + ny * b * w, s[2] + (e[2] - s[2]) * t];
      k.coil(s, J(0.16, 0.4), J(0.34, 0.8), H * 0.058 * th, H * 0.040 * th, L.suit, { k: 7 }).rope([J(0.2, 0.6), J(0.42, 1), J(0.72, -0.75), e], H * 0.040 * th, H * 0.030 * th, L.suit, { k: 2.5 }); neck = [J(0.25, 0.5), J(0.5, 0.45), J(0.75, -0.3)];
      const a = 0.045; k.coil(add(skin(-a, 0.090), n, H * 0.024), add(skin(0, 0.118), n, H * 0.040), add(skin(a, 0.090), n, H * 0.024), H * 0.028, H * 0.028, L.trim, { k: 0.2 });
    }

    /* head: a big round hood, turned to us. Before the arms: the bed of the face is cut out of whatever is there already */
    const ha = r.ha * side - clamp(r.lagX * 0.012, -0.2, 0.2), sq = clamp(-r.lagY * 0.006, -0.08, 0.08), hq = turn(ha * 0.35 + (r.dy > 0.3 && r.cy > 0.3 && !r.legFront ? -0.05 : 0), yh * side, -ha * 0.85 - (L.roll || 0) * Math.max(0, K(yh)));
    k.on(head, hq, [hr * r.hsx * (1 + sq), hr * r.hsy * (1 - sq), hr]); sculptHead(k, id, L, r, T); k.on();

    /* what an arm must not go through: rump, chest, what is between them, belly, head, and the goose's neck */
    solid(R, bq, bx, by, bz); solid(X, bq, cr, cr, cr); solid(add(at(R, X, 0.5), up, al * 0.07), bq, (thick + cr * 0.9) / 2, al * 0.5, (thick + cr * 0.9) / 2); if (tum) solid(...tum);
    solid(head, hq, hw * r.hsx, hr * r.hsy, hr * L.deep); if (neck) for (const c of neck) solid(c, bq, H * 0.040, H * 0.075, H * 0.040);

    /* arms: from the shoulder to the hand; both hands to the mouth when he eats */
    const la = [K(yb), 0, -S(yb)], bird = L.kind === 'bird' || L.kind === 'flipper', mem = r.m.arms, stoop = clamp((0.86 - axis[1]) / 0.3, 0, 1), low = p.pose === 'slide' || p.pose === 'flop', beat = 0.05 * S(T * 5) + clamp(r.lagY * 0.012, -0.2, 0.2), wide = 1 + (L.wide - 1) * 0.75;
    for (const s of [1, -1]) {
      const g = s > 0 ? 'n' : 'f', out = [-la[0] * s, 0, -la[2] * s], sh = add(add(X, out, cr * (L.yoke || 0.78)), axis, cr * 0.34), t = s > 0 ? r.nh : r.fh, len = L.reach * H; let h;
      if (stoop > 0) {      // bent over, his head hangs in front of his shoulder: the arm starts further back along him, or it would come out of his mouth
        const A = hw * r.hsx + L.arm[0] * H, B = hr * r.hsy + L.arm[0] * H, ex = (sh[0] - head[0]) / A, ey = (sh[1] - head[1]) / B, ux = -axis[0] / A, uy = -axis[1] / B, c = ex * ex + ey * ey - 1;
        if (c < 0) { const a2 = ux * ux + uy * uy, b2 = ex * ux + ey * uy, l = Math.min((Math.sqrt(b2 * b2 - a2 * c) - b2) / a2, al * 0.62) * stoop; for (let i = 0; i < 3; i++) sh[i] -= axis[i] * l; const low1 = l * 0.25; sh[1] -= low1; }
      }
      if (bird) {      // where the wing points: w 0 = folded, 1 = up and out
        const w = r.wing, a = s > 0 ? -2.02 - w * 1.5 : -1.05 + w * 1.6, l = len * (0.92 + 0.22 * clamp(w, 0, 1)); h = [sh[0] + K(a) * l, sh[1] + (S(a) + beat * 1.6) * l, sh[2] + (s > 0 ? L.arm[0] * H * 0.5 : -L.arm[0] * H * 0.3)];
      } else h = [t[0] * W * side + r.lagX * 0.3, t[1] * H + L.arm[1] * H * 0.7, s > 0 ? cr * (low ? 1.2 : 0.9) + 3 : cr * 0.45 + 2];
      if (r.hang > 0.001) { const w = r.hang, a = [X[0] + out[0] * L.spread * H + r.lagX * 0.3, L.hang * H + S(T * 3.2 + s) * H * 0.006, out[2] * L.spread * H * 0.7 + H * 0.03]; for (let i = 0; i < 3; i++) h[i] += (a[i] - h[i]) * w; }      // standing about, they hang at his sides
      if (p.pose === 'eat') { const e = qrot(hq, -s * 0.26 * hr * wide, -0.66 * hr + S(T * 22 + s) * hr * 0.07, hr * (L.deep + 0.12)); h = add(head, e); }
      h[1] = Math.max(h[1], L.arm[1] * H * (bird ? 1.2 : L.kind === 'hoof' ? 1.4 : 1.7));
      const e = [h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]], far = Math.max(L.reach * 1.35, 0.52) * H / (Math.hypot(e[0], e[1], e[2]) || 1); if (far < 1) for (let i = 0; i < 3; i++) h[i] = sh[i] + e[i] * far;   // rubber, but not endless
      // the poses were made for other bodies: his hand stops at his skin, and the arm goes round him. Both are eased, for the odd time the way out changes
      const front = clamp(((h[0] - X[0]) * fwd[0] + (h[2] - X[2]) * fwd[2]) / (cr * 0.8), -1, 1), way = [out[0] * 0.55 + fwd[0] * 0.5, 0, out[2] * 0.55 + fwd[2] * 0.5], elbow = [out[0] * 0.8 + fwd[0] * 0.45 * front, 0, out[2] * 0.8 + fwd[2] * 0.45 * front];
      const rh = L.arm[1] * H * 0.8, u = unit([h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]]), ahead1 = bird ? 0 : L.arm[1] * H * 0.9, h1 = clear(h, rh, way), tip = [h1[0] + u[0] * ahead1, h1[1] + u[1] * ahead1, h1[2] + u[2] * ahead1], t1 = bird ? tip : clear(tip, rh, way);
      follow(mem, g + 'P', h, [h1[0] + t1[0] - tip[0] - h[0], h1[1] + t1[1] - tip[1] - h[1], h1[2] + t1[2] - tip[2] - h[2]]); h[1] = Math.max(h[1], rh);
      const bend = (c, ra) => { const c1 = around(sh, c, h, ra, elbow); for (let i = 0; i < 3; i++) { c[i] = (sh[i] + h[i]) / 2; c1[i] -= c[i]; } follow(mem, g + 'B', c, c1); }, free = (key, c, r1) => { const v = clear(c, r1, way); for (let i = 0; i < 3; i++) v[i] -= c[i]; follow(mem, g + key, c, v); return c; };
      k.arms.push([sh, k.n, 0]);
      if (bird) wing(k, id, L, H, sh, h, out, len, bend, way, free);
      else {
        const c = hose(k, sh, h, len, [out[0] * 0.9, -0.75, out[2] * 0.4 + 0.25], L.arm[0] * H, L.arm[1] * H, L.suit, { k: 1.6 }, bend), a = [h[0] - c[0], h[1] - c[1], (h[2] - c[2]) * 0.4]; if (a[1] < 0) a[1] -= Math.abs(a[0]) * 0.7; hand(k, L, H, h, a);
        if (id === 'cow' && s > 0) k.ball([(sh[0] + 2 * c[0] + h[0]) / 4 + out[0] * H * 0.012, (sh[1] + 2 * c[1] + h[1]) / 4, (sh[2] + 2 * c[2] + h[2]) / 4 + H * 0.022], [H * 0.044, H * 0.068, H * 0.044], L.trim, { rot: turn(0, 0, Math.atan2(sh[0] - h[0], h[1] - sh[1]) + PI), k: 0.25 });
      }
      k.arms[k.arms.length - 1][2] = k.n;
    }
    r.m.due = mem.due = 0;
  }
  if (extra) extras(k, p, r, T, head, hr * (0.5 + L.wide * 0.5), tub);

  let tint = [0, 0, 0, 0], flash = 0;
  if (num(p.gross) > 0) tint = [0.16, 0.42, 0.05, 0.62 + 0.1 * S(T * 9)];
  if (num(p.hitFlash) > 0) flash = 0.78; else if (num(p.invuln) > 0 && S(T * 40) > 0) flash = 0.5;
  return { f: r.f, tint, flash, wet: num(p.slime) > 0.05 ? clamp(p.slime, 0, 1) : 0, peek: head[1] - hr * 0.2, reach: hr * (id === 'elephant' ? 3.3 : 1.7 + L.wide), head: { x: head[0], y: head[1], r: p.pose === 'squashed' ? Math.max(7, H * 0.15) * 2.4 : hr * (0.35 + 0.65 * L.wide) } };
}
/** x, y, z axes given outright. */
function basisX(x, y, z) { return basis(y, dot(cross(x, y), z) > 0 ? z : [-z[0], -z[1], -z[2]]); }
const bodyX = (q) => [1 - 2 * (q[1] * q[1] + q[2] * q[2]), 2 * (q[0] * q[1] + q[2] * q[3]), 2 * (q[0] * q[2] - q[1] * q[3])];
