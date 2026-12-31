// From the pose to the clay: puts every number of the pose on a spring, turns the whole of him to where he faces, then strings a figure together, every frame.
// The modelling is poofighter/js/clay/figure.js by way of Backed Up (limbs, neck, trunk and tail are hoses: no elbows, no knees, one smooth bend). New here: the
// springs work in the body's own frame and the turn comes after them, about a real upright axis, so pelvis, chest and head have a depth and he can be seen from anywhere.
import { C, LOOK, SIZE, UNIT } from './cast.js';
import { MAT, basis, turn, qrot, dot, cross, unit, at, add } from './lumps.js';
import { sculptHead } from './heads.js';
import { strike, blank, KEYS, clamp, num } from './poses.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, N = KEYS.length;
/** How far above us the camera stands, as for everything the art bakes (js/art/index.js): the floor is seen from above, so a foot put forward is a foot further down the picture. */
export const PITCH = 22 * PI / 180, EASE = 0.45;      // EASE: how much of that he makes up for by lifting his face to us (Kengo more: his face is to fill the hood, as in the drawings)

/* ------------------------------------------------------------------ measurements */
const DIMS = {};
export function dims(id) {
  if (!Object.hasOwn(LOOK, id)) id = 'rabbit';
  if (DIMS[id]) return DIMS[id];
  const L = LOOK[id], [W, H] = SIZE[id], m = Math.min(W, H);
  return (DIMS[id] = { id, L, W, H, m, u: UNIT[id], hr: L.head * m, cr: L.chest * m, rr: L.rump * m, wing: L.kind === 'bird' });
}

/* ------------------------------------------------------------------ springs */
// loose ends come after the body: ears, trunk, head; feet and pelvis lead
const LOOSE = KEYS.map((k) => (k === 'ear' ? 0.7 : /^t\d/.test(k) ? 0.55 : /^y/.test(k) ? 0.7 : /^h|^[nf][XYZ]$/.test(k) ? 0.86 : /^n[hw]|^f[hw]/.test(k) ? 0.95 : k === 'red' || k === 'sweat' || k === 'tup' ? 0.45 : 1));
const DEAD = new Set(['red', 'sweat', 'shake', 'nw', 'fw', 'yr', 'yb', 'yh', 'fat']);       // these must not overshoot
const CRIT = KEYS.map((k) => DEAD.has(k)), ROUND = KEYS.map((k) => k === 'yh'), iPHI = KEYS.indexOf('phi'), iYH = KEYS.indexOf('yh'), TAU = 2 * PI;

export function memory(id) { return { id, T: null, v: new Float32Array(N), s: new Float32Array(N), a: new Float32Array(N), p: blank(), r: {}, x: 0, vx: 0, y: 0, vy: 0, eyes: '', mouth: '', eo: 1, mo: 1, hold: 0, pose: '', phi: 0, sp: 0, side: 1, talk: 0, on: 0, mess: 0, full: 0, mc: [0.13, 0.06, 0.02], ux: 0, uy: 0, wx: 0, wy: 0, hx: 0, hy: 0 }; }
const wrap = (v) => v - TAU * Math.round(v / TAU);

/** One figure of the stage's list, dt later. Returns the numbers to sculpt from (reused). */
export function recall(m, f, i, T, dt, snap = false) {
  const D = dims(m.id), u = D.u * (f.scale > 0 ? f.scale : 1), pose = f.pose || 'idle', face = f.face < 0 ? -1 : 1;
  dt = clamp(num(dt), 0, 0.1); const x = num(f.x), y = num(f.y), first = m.T === null || snap || Math.abs(x - m.x) > 260 * Math.max(1, num(f.scale, 1));
  const dx = first ? 0 : x - m.x, dy = first ? 0 : y - m.y; if (dt > 0) { m.vx += (dx / dt - m.vx) * (1 - Math.exp(-dt * 20)); m.vy += (dy / dt - m.vy) * (1 - Math.exp(-dt * 20)); } if (first) m.vx = m.vy = 0;
  for (const k of TAKES) F[k] = f[k]; if (F.seat > 0 && f.scale > 0) F.seat /= f.scale; F.i = i; F.pose = pose; const { q, a, M, phi, side } = strike(F, D, T, face), v = m.v, s = m.s, o = m.a;
  if (f.lift === false) a.oy = 0;
  if (first) {
    KEYS.forEach((k, j) => { v[j] = q[k]; s[j] = 0; o[j] = a[k]; }); m.phi = phi; m.sp = 0; m.side = side; m.talk = num(f.talk); m.on = M.talk || m.talk > 0.02 ? 1 : 0; m.mess = clamp(num(f.mess), 0, 1); m.full = clamp(num(f.fat), 0, 1);
    m.eyes = M.eyes; m.mouth = M.mouth; m.eo = m.mo = 1; m.ux = m.uy = m.wx = m.wy = 0; m.hx = NaN; m.hold = 0; m.ease = 1; m.how = null;
  } else if (dt > 0) {
    // whole turns he has made in a spin are forgotten when it is over: he does not unwind
    for (const j of [iPHI, iYH]) { const d = o[j] - a[KEYS[j]]; if (Math.abs(d) > PI) o[j] -= TAU * Math.round(d / TAU); }
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, fast = 1 - Math.exp(-dt * (pose !== m.pose ? 25 : 55)), soft = m.ease = pose !== m.pose ? 0 : Math.min(1, (m.ease ?? 1) + dt * 6);
    for (let j = 0; j < N; j++) {
      const w = Math.min(M.w, 34 + 40 * soft) * (0.66 + 0.34 * soft) * LOOSE[j], c = 2 * w * (CRIT[j] ? 1 : M.z), p0 = v[j], goal = ROUND[j] ? p0 + wrap(q[KEYS[j]] - p0) : q[KEYS[j]]; let p = p0, sp = s[j];
      for (let e = 0; e < n; e++) { sp += ((goal - p) * w * w - sp * c) * h; p += sp * h; }
      v[j] = p; s[j] = sp; o[j] += (a[KEYS[j]] - o[j]) * fast * (0.35 + 0.65 * soft);
    }
    // turning on the spot: the short way round, in about a quarter of a second, a little past and back
    { const w = 15, goal = m.phi + wrap(phi - m.phi + (Math.abs(Math.abs(wrap(phi - m.phi)) - PI) < 0.02 ? -0.05 * face : 0)); for (let e = 0; e < n; e++) { m.sp += ((goal - m.phi) * w * w - m.sp * 2 * w * 0.8) * h; m.phi += m.sp * h; } }
    // a face changes through a blink, and not more than ten times a second
    m.hold += dt;
    if (m.hold > 0.09 || pose !== m.pose) {
      if (M.eyes !== m.eyes) { if (M.eyes !== 'blink' && m.eyes !== 'blink') m.eo = 0.2; m.eyes = M.eyes; m.hold = 0; }
      if (M.mouth !== m.mouth) { m.mouth = M.mouth; m.mo = 0.25; m.hold = 0; }
    }
    m.eo += (1 - m.eo) * (1 - Math.exp(-dt * 24)); m.mo += (1 - m.mo) * (1 - Math.exp(-dt * 20));
    const tk = clamp(num(f.talk), 0, 1); m.talk += (tk - m.talk) * (1 - Math.exp(-dt * 45)); if (M.talk || tk > 0.02) m.on = Math.min(1, m.on + dt * 12); else m.on = Math.max(0, m.on - dt * 5);
    m.mess += (clamp(num(f.mess), 0, 1) - m.mess) * (1 - Math.exp(-dt * 7)); m.full += (clamp(num(f.fat), 0, 1) - m.full) * (1 - Math.exp(-dt * 6));
  }
  // out of his own frame and into the picture: x right, y up, z to us
  const p = m.p, r = m.r; for (let j = 0; j < N; j++) p[KEYS[j]] = v[j] + o[j]; for (const k of SAME) r[k] = p[k];
  const base = m.phi, ph = base + p.phi, s0 = S(ph), c0 = K(ph), ox = p.of * S(base), oz = p.of * K(base), side1 = Math.abs(s0) ** 1.5 * (c0 > -0.5 ? 1 : 0.3); r.phi = ph; r.side = s0;
  for (const [f0, l0, X, Z] of PTS) { r[X] = p[f0] * s0 + p[l0] * c0 + ox; r[Z] = p[f0] * c0 - p[l0] * s0 + oz; }
  // side-on the chest comes round to us a little, and nothing of the far arm is lost behind him: this is a cheat, and every drawn film does it
  r.yr = ph + p.yr; r.yb = ph + p.yb - 0.62 * s0 * Math.max(0, 1 - Math.abs(c0) * 1.2); r.nfa += ph; r.ffa += ph; r.yh = p.yh;
  for (const g of ['n', 'f']) { const z = g + 'hz'; if (r[z] < 0 && c0 > -0.3) r[z] *= 1 - 0.75 * side1; r[z] += side1 * D.cr * 0.55; r[g + 'hx'] += p[g + 'hl'] * 0.55 * side1; r[g + 'fx'] += p[g + 'fl'] * 0.2 * side1; }
  if (!first && dt > 0) {      // ears, trunk, tail and belly trail behind the head on a wobbly spring
    const X = x / u + r.hx, Y = -y / u + r.hy + r.oy; if (!Number.isFinite(m.hx)) { m.hx = X; m.hy = Y; } const vx = clamp((X - m.hx) / dt, -700, 700), vy = clamp((Y - m.hy) / dt, -700, 700); m.hx = X; m.hy = Y;
    for (let left = dt; left > 1e-5; left -= 1 / 120) { const h = Math.min(left, 1 / 120); m.wx += ((vx - m.ux) * 520 - m.wx * 17) * h; m.wy += ((vy - m.uy) * 620 - m.wy * 17) * h; m.ux += m.wx * h; m.uy += m.wy * h; }
    r.lagX = clamp((m.ux - vx) * 0.03, -13, 13); r.lagY = clamp((vy - m.uy) * -0.026, -14, 14);
  } else r.lagX = r.lagY = 0;
  if (dt > 0 || first) { m.T = T; m.x = x; m.y = y; m.pose = pose; }
  r.eyes = m.eyes; r.mouth = m.mouth; r.eo = m.eo; r.x = x; r.mo = m.mo; r.face = face; r.talk = m.talk; r.on = m.on * m.on * (3 - 2 * m.on); if (M.talk) m.how = M.talk; else if (m.on < 0.05) m.how = 'talk'; r.how = m.how || 'talk'; r.mess = m.mess; r.full = m.full;
  if (f.messColor && f.messColor.length >= 3) { const c = f.messColor, k = Math.max(c[0], c[1], c[2]) > 1.001 ? 1 / 255 : 1; for (let j = 0; j < 3; j++) m.mc[j] = Math.pow(clamp(num(c[j]) * k, 0, 1), 2.2); } r.mc = m.mc;
  r.trunk = r.trunk || new Float32Array(12); for (let j = 0; j < 12; j++) r.trunk[j] = p['t' + j];
  return r;
}
const TAKES = ['pose', 'poseT', 'look', 'lookY', 'turn', 'talk', 'mood', 'holding', 'seat', 'strain', 'fat'], F = {};
const PTS = [['pf', 'pl', 'px', 'pz'], ['cf', 'cl', 'cx', 'cz'], ['hf', 'hl', 'hx', 'hz'], ['nff', 'nfl', 'nfx', 'nfz'], ['fff', 'ffl', 'ffx', 'ffz'], ['nhf', 'nhl', 'nhx', 'nhz'], ['fhf', 'fhl', 'fhx', 'fhz']];
const SAME = KEYS.filter((k) => !/^(p|c|h|nf|ff|nh|fh)[fl]$|^t\d|^y|^phi$|^of$|^hr$/.test(k));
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

function hand(k, L, m, p, dir) {
  const r = Math.max(2.6, L.arm * m * 1.35), d = unit(dir), s = unit(cross(d, [0, 0, 1]));
  if (L.kind === 'hoof') { k.ball(p, [r * 1.05, r * 1.05, r], L.hand, { k: 0.8, mat: MAT.wet }); return; }
  k.ball(p, r, L.hand, { k: 2.2 });
  const l = 1.25, z = 0.25;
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
  const root = add(add(V, o, -rr * (0.55 + (id === 'rabbit' ? 0.45 : 0.15) * r.tup)), up, rr * (1 + (id === 'rabbit' ? 0.12 : 0) * r.tup)), q = rr, lx = r.lagX * 0.03, ly = r.lagY * 0.03;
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
  if (id === 'dino') { k.coil(root, P(0.7, -0.25, wag * 0.15), P(1.35, 0.05, wag * 0.5), q * 0.42, q * 0.10, L.suit, { k: 2 }); return; }
  const n = id === 'penguin' ? 0.7 : id === 'goose' ? 1.05 : 1.35;
  for (const a of [-0.32, 0, 0.32]) k.coil(P(-0.25, -0.2), P(0.3 * n, 0.1 + a * 0.4, a * 0.3), P(0.78 * n, (0.42 + a * 0.75 + wag * 0.05) * n, a * 0.7), q * 0.24, q * (id === 'goose' ? 0.09 : 0.15), a && id === 'bird' ? L.trim : L.suit, { k: 1.8 });
}

/** Beads of sweat flung off the head. (Steam, tears, flies, hearts are the stage's.) */
function extras(k, r, T, H, hr) {
  if (r.sweat > 0.04) for (let i = 0; i < 4; i++) {
    const u = (T * 1.7 + i * 0.27) % 1, a = PI * (0.12 + 0.25 * i), d = hr * (1.12 + u * 0.85), x = H[0] + K(a) * d, y = H[1] + S(a) * d - u * u * hr * 0.6, z = H[2] + 6, q = hr * 0.14 * (1.15 - u) * Math.min(1.3, r.sweat * 1.2) * Math.min(1, u * 6);
    if (q > 0.6) k.coil([x, y, z], [x + K(a) * q, y + S(a) * q, z], [x + K(a) * q * 2.6, y + S(a) * q * 2.6, z], q, q * 0.2, C.sweat, { mat: MAT.wet });
  }
}
/** What landed on him and has not run off: on the shoulders and the belly. The rest is in heads.js (the dollop on the head) and in the shader (smears that stick to the clay). */
function splats(k, r, X, la, cr) {
  const g = clamp(r.mess * 1.6 - 0.35, 0, 1); if (g < 0.05) return; const o = { mat: MAT.wet, k: 1.2 };
  for (const [s, y, w] of [[1, 0.72, 0.52], [-1, 0.62, 0.42]]) { const a = [X[0] + la[0] * s * cr * 0.62, X[1] + cr * y, X[2] + la[2] * s * cr * 0.62 + cr * 0.35], l = cr * (0.4 + 0.9 * g) * (s > 0 ? 1 : 0.7); k.ball(a, [cr * w * g, cr * 0.2 * g, cr * w * g], r.mc, o).coil(a, [a[0] + 0.3, a[1] - l * 0.5, a[2] + cr * 0.42], [a[0], a[1] - l, a[2] + cr * 0.40], cr * 0.13 * g, cr * 0.17 * g, r.mc, o); }
}

/** The whole of him tipped and squashed, for places (the clay itself: lumps.tip, and the quads in gpu.js). f: the entry; soles: how far his feet are out to either side.
    Tipped, he stands on the foot he tips over, so neither goes into the floor. */
export function bend(f, soles) {
  const a = clamp(num(f.lean), -1.6, 1.6), q = clamp(num(f.squash), -1, 1), sy = Math.exp(0.9 * q);
  return { a, dy: a && soles ? Math.max(0, S(a) * (a > 0 ? soles[1] : soles[0])) : 0, sy, sx: 1 / Math.sqrt(sy) };
}

/* ------------------------------------------------------------------ the figure */
/** Sculpt the numbers r into the lump list k. Returns { head: [x, y, radius], bum: [x, y], eyes: [x, y], top: [x, y] (of the hood: no ears), butt: [x, y] (where it comes out) } in the model's units, y up. */
export function sculpt(k, id, r, T, extra = true, pitch = PITCH) {
  k.reset(); k.camera(pitch); const CY = K(pitch), CZ = S(pitch);
  const D = dims(id), { L, W, H, m, hr } = D; id = D.id;
  const jit = r.shake > 0.01 ? S(T * 95) * r.shake * 0.7 : 0, wag = S(T * 3) + clamp(r.lagX * 0.12, -1, 1), side = r.side, lift = Math.max(0, r.oy);
  // g: how full the gut is (the entry's `fat`; r.fat is the pose's own breath). Belly and rump go out sideways, forward and back, hardly up: his height and his face stay where they are
  const g = r.full || 0, r0 = D.rr * (0.9 + 0.1 * r.fat), rr = r0 * (1 + 0.32 * g), rh = r0 * (1 + 0.08 * g), cr = D.cr * r.fat * (1 + 0.12 * g);

  /* pelvis: which way the cheeks look (o), which way they part (lat) */
  const lat = [K(r.yr), 0, -S(r.yr)], ct = K(r.tilt), st = S(r.tilt), o = [-S(r.yr) * ct, st, -K(r.yr) * ct], up = [S(r.yr) * st, ct, K(r.yr) * st], ahead = [S(r.yr), 0, K(r.yr)];
  const R = [r.px + jit, Math.max(r.py - (id === 'kengo' ? rh * 0.28 : 0), rh * 0.86 - Math.max(0, r.sink)) + lift, r.pz], V = add(R, o, rr * 1.05);
  const X = [r.cx + jit, Math.max(r.cy, cr * 0.95) + lift, r.cz];
  if (id === 'goose') X[1] = Math.min(X[1], Math.max(H * 0.40 + lift, R[1] + cr * 0.4));
  const head = [r.hx + jit, Math.max(id === 'goose' ? r.hy + 0.17 * clamp(r.hy - hr, 0, H * 0.8) : id === 'kengo' ? r.hy + hr * 0.12 : r.hy, hr * 0.96) + lift, r.hz + hr * 0.12];
  const ax = [X[0] - R[0], X[1] - R[1], X[2] - R[2]], al = Math.hypot(ax[0], ax[1], ax[2]) || 1;
  // a fat one's chest sits inside his belly: then up is up (or, bent over, forward is up), whatever the two centres say
  const lean = rr * 1.5 * clamp(1.35 - al / rr, 0, 1), cb = K(r.bow), sb = S(r.bow), axis = unit([ax[0] + lean * sb * S(r.yb), ax[1] + lean * cb, ax[2] + lean * sb * K(r.yb)]);
  const fwd = [S(r.yb) * cb, -sb, K(r.yb) * cb], fd = dot(fwd, axis), n = unit([fwd[0] - axis[0] * fd, fwd[1] - axis[1] * fd, fwd[2] - axis[2] * fd]);
  const la = [K(r.yb), 0, -S(r.yb)], body = (c, a, b, d) => [c[0] + a * la[0] + d * fwd[0], c[1] + b + d * fwd[1], c[2] + a * la[2] + d * fwd[2]], hips = (a, b, d) => [R[0] + (a * lat[0] + d * ahead[0]) * rr, R[1] + b * rr, R[2] + (a * lat[2] + d * ahead[2]) * rr];

  /* the suit's body */
  const mid = at(R, X, 0.5); if (id === 'wombat') mid[1] = Math.max(mid[1], lift + Math.abs(axis[0]) * (al * 0.5 + rr * 0.72) + Math.abs(axis[1]) * rr * 0.80);
  if (id === 'wombat') k.box(mid, [rr * 1.0, al * 0.5 + rh * 0.86, rr * 0.92], rr * 0.42, L.suit, { rot: basis(axis, n), k: 3 });      // a brick
  else k.ball(R, [rr, rh, rr], L.suit).ball(X, cr, L.suit, { k: rr * 0.3 }).coil(R, add(at(R, X, 0.5), up, al * 0.14), X, rh * 0.86, cr * 0.9, L.suit, { k: rr * 0.3 });
  const bent = clamp(r.bow, 0, 1); if (id === 'cow') k.ball(add(add(hips(-0.48, 0.72 * (1 - bent), -0.24), up, rr * 0.72 * bent), o, rr * -0.35 * bent), [rr * 0.46, rr * 0.36, rr * 0.46], L.trim, { k: 0.6 }).ball(body(X, 0.22 * cr, 0.30 * cr, 0.78 * cr), [cr * 0.44, cr * 0.46, cr * 0.5], L.trim, { k: 0.6 });

  /* belly: bare and round */
  const own = id === 'kengo', nb = add(add(at(R, X, own ? 0.45 : id === 'penguin' ? 0.40 : 0.26), n, rr * (own ? 0.60 : 0.45)), axis, -rr * 0.10), bq = basis(axis, n), gx = r.fat;
  if (id === 'penguin') k.ball(add(at(R, X, 0.5), n, rr * 0.40), [rr * 0.82, rr * 0.8 + al * 0.42, rr * 0.63], L.trim, { rot: bq, k: 0.8 });
  k.ball(nb, own ? [rr * 0.62 * gx, rh * 0.68 * gx, rr * 0.62 * gx] : [rr * 0.72 * gx, (rh * 0.66 + al * 0.22) * gx, rr * 0.63 * gx], L.skin, { rot: bq, k: 0.7 });      // Kengo's is a pink spot, and he has no navel
  if (!own) k.ball(add(add(nb, n, rr * 0.60 * gx), axis, -rr * 0.20), [rr * 0.055, rr * 0.075, rr * 0.10], C.navel, { rot: bq, cut: 1, k: 1 });
  if (id === 'cow') { const u = add(add(nb, n, rr * 0.48), axis, -rr * 0.56); u[1] = Math.max(u[1], lift + rr * 0.40); k.ball(u, [rr * 0.3, rr * 0.24, rr * 0.26], C.flush, { k: 1.6 }); for (const s of [-1, 1]) k.ball(add(add(u, bodyX(bq), s * rr * 0.15), axis, -rr * 0.22), [rr * 0.08, rr * 0.14, rr * 0.08], C.flush, { k: 0.8 }); }

  /* the seat of the suit is open: two bare cheeks */
  const q = rr * 0.65 * r.cheek, bum = add(V, o, -q * (0.86 - (id === 'wombat' ? 0.14 + 0.34 * Math.abs(st) : 0) * clamp(r.tup, 0, 1))), sit = basis(up, o);
  if (id === 'wombat') for (const s of [-1, 1]) k.box(add(bum, lat, s * q * 0.72), [q * 0.72, q * 0.92, q * 0.80], q * 0.24, L.bum, { rot: sit, k: 0.5 });
  else for (const s of [-1, 1]) k.ball(add(bum, lat, s * q * 0.60), [q * 0.86, q * 0.96, q * 0.90], L.bum, { rot: sit, k: 0.6 });
  k.ball(add(V, o, -q * 0.05), [q * 0.085, q * 0.78, q * 0.5], C.hole, { rot: sit, cut: 1, k: 1.2 });
  if (id !== 'kengo') tail(k, id, L, r, o, V, up, lat, rr, wag);

  /* legs */
  const legR = L.leg * m, bird = L.kind === 'bird';
  for (const s of [1, -1]) {
    const g = s > 0 ? 'nf' : 'ff', fx = r[g + 'x'], pt = S(r[g + 'p']), fl = L.footL * m, fy = Math.max(0, r[g + 'y'], pt > 0 ? fl * (pt * 0.95 - 0.12) : fl * pt * -0.45) + lift, fz = r[g + 'z'];
    const hip = [R[0] - lat[0] * s * rr * 0.5 - up[0] * rr * 0.35 + axis[0] * rr * 0.1, R[1] - up[1] * rr * 0.35, R[2] - lat[2] * s * rr * 0.52 - up[2] * rr * 0.35], ankle = [fx, fy + Math.max(L.footL * m * 0.42, legR * 0.90), fz];
    hose(k, hip, ankle, L.legL * H, [-o[0] * 0.9 - lat[0] * s * 0.22, Math.max(0.12, -o[1] * 0.9), -o[2] * 0.8 - lat[2] * s * 0.22 + 0.12], legR * (bird ? 1.35 : 1.18), legR * (bird ? 1 : 0.92), bird ? L.foot : L.suit, { k: bird ? 1 : 4 });
    foot(k, L, m, [fx, fy, fz], r[g + 'p'], r[g + 'a']);
  }

  /* neck */
  if (id === 'goose') {
    const e = add(head, [-hr * 0.1 * side, -hr * 0.4, -hr * 0.2]), s = [X[0] + cr * 0.2 * side, X[1] + cr * 0.3, X[2]], d = Math.hypot(e[0] - s[0], e[1] - s[1]), b = (bow(H * 0.5, d) + m * 0.05) * side;
    const nx = (e[1] - s[1]) / (d || 1), ny = -(e[0] - s[0]) / (d || 1), th = clamp(Math.sqrt(H * 0.42 / (d || 1)), 0.75, 1);
    k.rope([s, [s[0] + (e[0] - s[0]) * 0.3 + nx * b, s[1] + (e[1] - s[1]) * 0.3 + ny * b, s[2] + (e[2] - s[2]) * 0.3 + 2], [s[0] + (e[0] - s[0]) * 0.72 - nx * b * 0.75, s[1] + (e[1] - s[1]) * 0.72 - ny * b * 0.75, s[2] + (e[2] - s[2]) * 0.72], e], m * 0.092 * th, m * 0.078 * th, L.suit, { k: 3.5 });
    k.on([s[0] + (e[0] - s[0]) * 0.13 + nx * b * 0.35, s[1] + (e[1] - s[1]) * 0.13 + ny * b * 0.35, s[2]], basis([0, 0.35, 0.93], unit([e[0] - s[0] + nx * b, e[1] - s[1] + ny * b, 0.01]))); k.ring([0, 0, 0], m * 0.10, m * 0.046, L.trim, { k: 0.6 }); k.on();
  } else {
    k.coil(X, at(X, head, 0.5), add(head, [0, -hr * 0.3, -hr * 0.1]), cr * 0.8, Math.min(cr * 0.8, hr * 0.6), L.suit, { k: 5 });
    if (id === 'bird') { k.on(at(X, head, 0.36), basis([0, 0.4, 0.9], unit([head[0] - X[0], head[1] - X[1], 0.01]))); k.ring([0, 0, 0], cr * 0.80, m * 0.05, C.mint, { k: 1.2 }).ring([0, 0, -m * 0.075], cr * 0.90, m * 0.042, C.plum, { k: 1.2 }); k.on(); }
  }

  /* which way the head looks: hands held to it go with it */
  const ha = r.ha - clamp(r.lagX * 0.010, -0.16, 0.16), stc = clamp(-r.lagY * 0.006, -0.08, 0.08), hq = turn(Math.abs(ha) * 0.2 + r.hp - pitch * (id === 'kengo' ? 0.85 : EASE) * Math.max(0.2, K(r.yh)), r.yh, -ha * 0.85), hold = {};

  /* arms: from the shoulder to the hand, or to the head */
  for (const s of [1, -1]) {
    const g = s > 0 ? 'n' : 'f', out = [-la[0] * s, 0, -la[2] * s], sh = add(add(X, out, cr * 0.78), axis, cr * 0.34), w = clamp(r[g + 'w'], 0, 1);
    const h = [r[g + 'hx'], Math.max(r[g + 'hy'] + L.arm * m, L.arm * m * (bird ? 1.2 : L.kind === 'hoof' ? 1.45 : 2.3)) + lift, r[g + 'hz']];
    if (w > 0.001) { const e = qrot(hq, r[g + 'X'] * hr, r[g + 'Y'] * hr, r[g + 'Z'] * hr); for (let i = 0; i < 3; i++) h[i] += (head[i] + e[i] - h[i]) * w; }
    // rubber, but not endless
    const e = [h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]], far = L.reach * H * 1.35 / (Math.hypot(e[0], e[1], e[2]) || 1); if (far < 1) for (let i = 0; i < 3; i++) h[i] = sh[i] + e[i] * far; hold[g] = h;
    if (bird) { wing(k, id, L, m, sh, h, out, L.reach * H * 0.86); continue; }
    const c = hose(k, sh, h, L.reach * H, [out[0] * 0.9, -0.75, out[2] * 0.4 + 0.25], L.arm * m * 1.12, L.arm * m * 0.92, L.suit, { k: 3 });
    hand(k, L, m, h, [h[0] - c[0], h[1] - c[1], 0]);
  }

  /* head: a big round hood, turned to us */
  const ey = qrot(hq, 0, -0.05 * hr * r.hsy, 0.95 * hr), tp = qrot(hq, 0, (id === 'kengo' ? 0.9 : 0.95) * hr * r.hsy, 0), mt = qrot(hq, 0, -0.42 * hr * r.hsy, 0.95 * hr); k.on(head, hq, [hr * r.hsx * (1 + stc), hr * r.hsy * (1 - stc), hr]);
  sculptHead(k, id, L, r, T, {});
  k.on();
  if (r.mess > 0.02) splats(k, r, X, la, cr);
  if (extra) extras(k, r, T, head, hr);
  const hd = hold[r.face < 0 ? 'n' : 'f'];
  const see = (x, y, z) => [x, y * CY - z * CZ];      // where that is in the picture
  return { soles: [Math.min(r.nfx, r.ffx), Math.max(r.nfx, r.ffx)], mouth: see(head[0] + mt[0], head[1] + mt[1], head[2] + mt[2]), hand: see(hd[0], hd[1], hd[2]), feet: see((r.nfx + r.ffx) / 2, Math.max(0, Math.min(r.nfy, r.ffy)) + lift, (r.nfz + r.ffz) / 2), head: [...see(head[0], head[1], head[2]), hr], bum: see(V[0], V[1], V[2]), eyes: see(head[0] + ey[0], head[1] + ey[1], head[2] + ey[2]), top: see(head[0] + tp[0], head[1] + tp[1], head[2] + tp[2]), butt: see(bum[0] + o[0] * q * 0.75, bum[1] + o[1] * q * 0.75, bum[2] + o[2] * q * 0.75) };
}
const bodyX = (q) => [1 - 2 * (q[1] * q[1] + q[2] * q[2]), 2 * (q[0] * q[1] + q[2] * q[3]), 2 * (q[0] * q[2] - q[1] * q[3])];
