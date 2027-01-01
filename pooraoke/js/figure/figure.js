// From the pose to the clay: puts every number of the pose on a spring, turns the whole of him to where he faces, then strings a figure together, every frame.
// The modelling is poofighter/js/clay/figure.js by way of Backed Up (limbs, neck, trunk and tail are hoses: no elbows, no knees, one smooth bend). New here: the
// springs work in the body's own frame and the turn comes after them, about a real upright axis, so pelvis, chest and head have a depth and he can be seen from anywhere.
import { C, LOOK, SIZE, UNIT } from './cast.js';
import { MAT, basis, turn, qmul, qrot, dot, cross, unit, at, add } from './lumps.js';
import { sculptHead, LIPS } from './heads.js';
import { strike, blank, KEYS, clamp, num } from './poses.js';
const S = Math.sin, K = Math.cos, PI = Math.PI, N = KEYS.length;

/* ------------------------------------------------------------------ measurements */
const DIMS = {};
export function dims(id) {
  if (!Object.hasOwn(LOOK, id)) id = 'rabbit';
  if (DIMS[id]) return DIMS[id];
  const L = LOOK[id], [W, H] = SIZE[id], rr = L.rr * H, cr = L.cr * H, long = L.long || [0, 0];
  // stand, hip, chest: what the poses' own numbers are multiplied by so that he stands as cast.js says; legL: a leg's rest length, in heights
  return (DIMS[id] = { id, L, W, H, m: H, u: UNIT[id], hr: L.head * H, cr, rr, wing: L.kind === 'bird' || L.kind === 'flipper', hy0: (L.chest + 0.02) * H, hy1: (1 - (L.sit || 0)) * H, lip: LIPS[id][0], gape: LIPS[id][1], stand: L.stance / (0.62 * L.rr), side: L.spread * H / (0.44 * W), hip: (L.hip - 0.8 * L.rr) / (0.34 * (1 - 1.6 * L.rr)), up: (L.chest - L.cr) / (0.27 * (1 - 2 * L.cr)),
    legL: Math.max(0.17, (L.hip - L.rr * 0.35 - L.sole * 0.7) * 1.05), footL: L.sole * 1.62, longH: long[0] * H, longC: long[1] * H });
}

/* ------------------------------------------------------------------ springs */
// loose ends come after the body: ears, trunk, head; feet and pelvis lead
const LOOSE = KEYS.map((k) => (k === 'ear' ? 0.7 : /^t\d/.test(k) ? 0.55 : /^y/.test(k) ? 0.7 : /^h|^[nf][XYZ]$/.test(k) ? 0.86 : /^n[hw]|^f[hw]/.test(k) ? 0.95 : k === 'red' || k === 'sweat' || k === 'tup' ? 0.45 : 1));
const DEAD = new Set(['red', 'sweat', 'shake', 'nw', 'fw', 'yr', 'yb', 'yh', 'fat']);       // these must not overshoot
const CRIT = KEYS.map((k) => DEAD.has(k)), ROUND = KEYS.map((k) => k === 'yh'), iPHI = KEYS.indexOf('phi'), iYH = KEYS.indexOf('yh'), TAU = 2 * PI;

const LATE = 0.035;      // seconds
export function memory(id) { return { id, T: null, v: new Float32Array(N), s: new Float32Array(N), a: new Float32Array(N), p: blank(), r: {}, x: 0, vx: 0, y: 0, vy: 0, eyes: '', mouth: '', eo: 1, mo: 1, hold: 0, pose: '', phi: 0, sp: 0, side: 1, talk: 0, on: 0, beat: NaN, rate: 2, mess: 0, mc: [0.13, 0.06, 0.02], ux: 0, uy: 0, wx: 0, wy: 0, hx: 0, hy: 0 }; }
const wrap = (v) => v - TAU * Math.round(v / TAU);

/** One figure of the stage's list, dt later. Returns the numbers to sculpt from (reused). */
export function recall(m, f, i, T, dt, snap = false) {
  const D = dims(m.id), u = D.u * (f.scale > 0 ? f.scale : 1), pose = f.pose || 'idle', face = f.face < 0 ? -1 : 1;
  dt = clamp(num(dt), 0, 0.1); const x = num(f.x), y = num(f.y), first = m.T === null || snap || Math.abs(x - m.x) > 260 * Math.max(1, num(f.scale, 1));
  const dx = first ? 0 : x - m.x, dy = first ? 0 : y - m.y; if (dt > 0) { m.vx += (dx / dt - m.vx) * (1 - Math.exp(-dt * 20)); m.vy += (dy / dt - m.vy) * (1 - Math.exp(-dt * 20)); } if (first) m.vx = m.vy = 0;
  for (const k of TAKES) F[k] = f[k]; if (F.seat > 0 && f.scale > 0) F.seat /= f.scale; F.i = i; F.pose = pose;
  // how fast the beats go by: for moves that are so many beats long, and because what hangs on a spring arrives LATE behind its goal: the dances look that far ahead, and land on time
  if (Number.isFinite(f.beat)) { const v = dt > 0 ? (f.beat - m.beat) / dt : NaN; if (v > 0.3 && v < 6) m.rate += (v - m.rate) * (1 - Math.exp(-dt * 6)); if (Math.abs(f.beat - m.beat) > 0.6) m.cut = true; m.beat = f.beat; F.rate = m.rate; F.beat = f.beat + (v > 0.05 && v < 6 ? m.rate * LATE : 0); } else F.rate = 2;
  const { q, a, M, phi, side } = strike(F, D, T, face), v = m.v, s = m.s, o = m.a;
  if (f.lift === false) a.oy = 0;
  if (first) {
    KEYS.forEach((k, j) => { v[j] = q[k]; s[j] = 0; o[j] = a[k]; }); m.phi = phi; m.sp = 0; m.side = side; m.talk = num(f.talk); m.on = M.talk || m.talk > 0.02 ? 1 : 0; m.mess = clamp(num(f.mess), 0, 1);
    m.eyes = M.eyes; m.mouth = M.mouth; m.eo = m.mo = 1; m.ux = m.uy = m.wx = m.wy = 0; m.hx = NaN; m.hold = 0; m.ease = 1; m.how = null;
  } else if (dt > 0) {
    // whole turns he has made in a spin are forgotten when it is over: he does not unwind
    for (const j of [iPHI, iYH]) { const d = o[j] - a[KEYS[j]]; if (Math.abs(d) > PI) o[j] -= TAU * Math.round(d / TAU); }
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, fast = 1 - Math.exp(-dt * (pose !== m.pose ? 25 : 55)), soft = m.ease = pose !== m.pose || m.cut ? 0 : Math.min(1, (m.ease ?? 1) + dt * 6);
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
    const tk = clamp(num(f.talk), 0, 1); m.talk += (tk - m.talk) * (1 - Math.exp(-dt * 45)); if (M.talk || tk > 0.02) m.on = Math.min(1, m.on + dt * 12); else m.on = Math.max(0, m.on - dt * (M.how ? 2.2 : 5));      // (between two words a singer's mouth does not go back to its smile)
    m.cut = false; m.mess += (clamp(num(f.mess), 0, 1) - m.mess) * (1 - Math.exp(-dt * 7));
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
  r.due = first ? 9 : (r.due || 0) + dt; if (dt > 0 || first) { m.T = T; m.x = x; m.y = y; m.pose = pose; }
  r.eyes = m.eyes; r.mouth = m.mouth; r.eo = m.eo; r.x = x; r.mo = m.mo; r.face = face; r.talk = m.talk; r.on = m.on * m.on * (3 - 2 * m.on); if (M.talk || M.how) m.how = M.talk || M.how; else if (m.on < 0.05) m.how = 'talk'; r.how = m.how || 'talk'; m.mic = (m.mic || 0) + ((M.mic ? 1 : 0) - (m.mic || 0)) * (first ? 1 : 1 - Math.exp(-dt * 12)); r.mic = m.mic; r.mess = m.mess;
  if (f.messColor && f.messColor.length >= 3) { const c = f.messColor, k = Math.max(c[0], c[1], c[2]) > 1.001 ? 1 / 255 : 1; for (let j = 0; j < 3; j++) m.mc[j] = Math.pow(clamp(num(c[j]) * k, 0, 1), 2.2); } r.mc = m.mc;
  r.trunk = r.trunk || new Float32Array(12); for (let j = 0; j < 12; j++) r.trunk[j] = p['t' + j];
  return r;
}
const TAKES = ['pose', 'poseT', 'look', 'lookY', 'turn', 'talk', 'mood', 'holding', 'seat', 'beat'], F = {};
const PTS = [['pf', 'pl', 'px', 'pz'], ['cf', 'cl', 'cx', 'cz'], ['hf', 'hl', 'hx', 'hz'], ['nff', 'nfl', 'nfx', 'nfz'], ['fff', 'ffl', 'ffx', 'ffz'], ['nhf', 'nhl', 'nhx', 'nhz'], ['fhf', 'fhl', 'fhx', 'fhz']];
const SAME = KEYS.filter((k) => !/^(p|c|h|nf|ff|nh|fh)[fl]$|^t\d|^y|^phi$|^of$|^hr$/.test(k));
/* ------------------------------------------------------------------ limbs */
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

function tail(k, id, L, r, o, V, up, lat, rr, wag) {
  const root = add(add(V, o, -rr * (0.55 + (id === 'rabbit' ? 0.45 : 0.15) * r.tup)), up, rr * (1 + (id === 'rabbit' ? 0.12 : 0) * r.tup)), q = rr, lx = r.lagX * 0.03, ly = r.lagY * 0.03;
  const P = (a, b, z = 0) => [root[0] + (o[0] * a + up[0] * b - lat[0] * z + lx * b) * q, root[1] + (o[1] * a + up[1] * b + ly * b) * q, root[2] + (o[2] * a + up[2] * b - lat[2] * z) * q];
  if (id === 'rabbit') { k.ball(P(0.12, 0.05), q * 0.42, L.trim, { k: 1 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + wag * 0.2; k.ball(P(0.2 + K(a) * 0.26, 0.1 + S(a) * 0.26, 0.12), q * 0.24, L.trim, { k: 1.5 }); } return; }
  if (id === 'cow' || id === 'elephant') {
    if (id === 'elephant') { const w = wag * 0.3, e = P(0.62, 0.30, w); k.coil(root, P(0.62, 0.35, w * 0.4), e, q * 0.10, q * 0.075, L.suit, { k: 1.5 }); for (const a of [-0.2, 0, 0.2]) k.coil(e, P(0.70 + a * 0.4, 0.12, w), P(0.70 + a, -0.10, w * 1.2), q * 0.11, q * 0.05, C.tealD, { k: 1.2 }); return; }
    const w = wag * 0.35, e = P(0.75, 1.15 + 0.1 * w, w); k.rope([root, P(0.75, 0.0, w * 0.3), P(1.15, 0.6, w * 0.7), e], q * 0.12, q * 0.085, L.suit, { k: 1.5 });
    for (const a of [-0.35, 0, 0.35]) k.coil(e, P(0.72 + a * 0.6, 1.4, w), P(0.66 + a, 1.62, w * 1.2), q * 0.15, q * 0.05, L.trim, { k: 1.2 }); return;
  }
  if (id === 'hippo') {
    const e = P(0.55, 0.55, wag * 0.2); k.coil(root, P(0.35, 0.05), e, q * 0.15, q * 0.12, L.suit, { k: 2 });
    for (const s of [-1, 1]) k.ball([e[0] + s * q * 0.24, e[1] + q * 0.14, e[2]], [q * 0.27, q * 0.15, q * 0.12], L.trim, { k: 1.2, rot: turn(0, 0, s * (0.5 + 0.2 * wag)) }); return;
  }
  if (id === 'wombat') { k.ball(P(0.30, -0.55), q * 0.17, L.suit, { k: 2 }); return; }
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
export function sculpt(k, id, r, T, extra = true) {
  k.reset();
  const D = dims(id), { L, W, H, m, hr } = D; id = D.id;
  const jit = r.shake > 0.01 ? S(T * 95) * r.shake * 0.7 : 0, wag = S(T * 3) + clamp(r.lagX * 0.12, -1, 1), side = r.side, lift = Math.max(0, r.oy);
  const rr = D.rr * (0.9 + 0.1 * r.fat), cr = D.cr * r.fat;

  /* pelvis: which way the cheeks look (o), which way they part (lat) */
  const lat = [K(r.yr), 0, -S(r.yr)], ct = K(r.tilt), st = S(r.tilt), o = [-S(r.yr) * ct, st, -K(r.yr) * ct], up = [S(r.yr) * st, ct, K(r.yr) * st], ahead = [S(r.yr), 0, K(r.yr)];
  const R = [r.px + jit, Math.max(r.py, rr * L.ry * 0.95 - Math.max(0, r.sink)) + lift, r.pz], V = add(R, o, rr * 1.05);
  const X = [r.cx + jit, Math.max(r.cy, cr * 0.95) + lift, r.cz];
  const head = [r.hx + jit, Math.max(r.hy, hr * 0.96) + lift, r.hz + hr * 0.12];
  if (L.sit) { const u = unit([head[0] - X[0], head[1] - X[1], head[2] - X[2]]); for (let i = 0; i < 3; i++) head[i] -= u[i] * L.sit * H; }      // no neck: it sits right on him
  const ax = [X[0] - R[0], X[1] - R[1], X[2] - R[2]], al = Math.hypot(ax[0], ax[1], ax[2]) || 1;
  // a fat one's chest sits inside his belly: then up is up (or, bent over, forward is up), whatever the two centres say
  const lean = rr * 1.5 * clamp(1.35 - al / rr, 0, 1), cb = K(r.bow), sb = S(r.bow), axis = unit([ax[0] + lean * sb * S(r.yb), ax[1] + lean * cb, ax[2] + lean * sb * K(r.yb)]);
  const fwd = [S(r.yb) * cb, -sb, K(r.yb) * cb], fd = dot(fwd, axis), n = unit([fwd[0] - axis[0] * fd, fwd[1] - axis[1] * fd, fwd[2] - axis[2] * fd]);
  const la = [K(r.yb), 0, -S(r.yb)], body = (c, a, b, d) => [c[0] + a * la[0] + d * fwd[0], c[1] + b + d * fwd[1], c[2] + a * la[2] + d * fwd[2]], hips = (a, b, d) => [R[0] + (a * lat[0] + d * ahead[0]) * rr, R[1] + b * rr, R[2] + (a * lat[2] + d * ahead[2]) * rr];

  /* the suit's body: an egg for a rump, a ball for a chest, and what is between */
  const bq = basis(axis, n), gx = r.fat, bx = rr * L.rx, by = rr * L.ry, bz = rr * L.rz, thick = rr * Math.min(0.86, L.ry * 0.92, L.rz * 0.9);
  k.ball(R, [bx, by, bz], L.suit, { rot: bq }).ball(X, cr, L.suit, { k: rr * 0.3 }).coil(R, add(at(R, X, 0.5), up, al * 0.14), X, thick, cr * 0.9, L.suit, { k: rr * 0.3 });
  if (id !== 'goose') k.coil(X, at(X, head, 0.5), add(head, [0, -hr * 0.3, -hr * 0.1]), cr * 0.85, Math.min(cr * 0.8, hr * 0.5), L.suit, { k: 1.2 });      // the neck, before the belly is let in, or it would hide the top of a tall one
  if (id === 'penguin') k.ball(add(R, axis, -by * 0.42), [bx * 0.98, by * 0.60, bz], L.suit, { rot: bq, k: rr * 0.3 });      // a skittle: widest low down, hardly any leg
  /** A place on the front of him, `a` to his left and `b` up from the rump's middle, as fractions of H: on the surface of rump or chest, whichever stands out further there; and which way that looks. */
  const side1 = bodyX(bq), skin = (a, b) => {
    a *= H; b *= H; const e = 1 - (a / bx) ** 2 - (b / by) ** 2, f = cr * cr - a * a - (b - al) ** 2, t = clamp(b / al, 0, 1), w = thick + (cr * 0.9 - thick) * t, g = w * w - a * a, z = Math.max(e > 0 ? bz * Math.sqrt(e) : 0, f > 0 ? Math.sqrt(f) : 0, g > 0 && b > 0 && b < al ? Math.sqrt(g) : 0);
    return add(add(add(R, side1, a), axis, b), n, z); };
  if (id === 'cow') for (const [a, b, w, h, yaw] of [[-0.082, 0.098, 0.052, 0.070, -0.50], [0.050, 0.172, 0.052, 0.068, 0.40], [0.112, 0.070, 0.046, 0.066, 0.80]]) k.ball(add(skin(a, b), n, -H * 0.008), [H * w, H * h, H * 0.034], L.trim, { rot: qmul(bq, [0, S(yaw / 2), 0, K(yaw / 2)]), k: 0.25 });

  let tum = null, neck = null;
  /* belly: bare, and let into the suit with a line round it, like the face */
  if (L.tum) {
    const [tw, th, ty] = L.tum, w = tw * H * gx, h = th * H * gx, deep = (a, b) => dot(add(skin(a, b), R, -1), n), zt = deep(0, ty + th * 0.92), zb = deep(0, ty - th * 0.92), zs = deep(tw * 0.96, ty), lean = Math.atan2(zb - zt, h * 1.84), z = (zt + zb) * 0.30 + zs * 0.40, dz = Math.max(deep(0, ty) - z, H * 0.04) + H * 0.016;
    const nb = add(add(R, axis, ty * H), n, z), tq = qmul(bq, [S(-lean / 2), 0, 0, K(-lean / 2)]), g = H * 0.007;      // it lies the way his front slopes
    k.ball(nb, [w + g, h + g, dz + H * 0.09], L.groove, { rot: tq, cut: 1, k: 0.3 }).ball(nb, [w, h, dz], L.belly, { rot: tq, k: 0.15 }); tum = [nb, tq, w, h, dz];
    k.ball(add(add(nb, n, dz), axis, -h * 0.05), [H * 0.015, H * 0.017, H * 0.020], C.navel, { rot: bq, cut: 1, k: 0.4 });
  }
  if (id === 'cow') {      // the udder: a pink cushion low on the belly, two teats on it and three below
    const u = skin(0, -0.035); u[1] = Math.max(u[1], lift + rr * 0.45); const T0 = (a, b, z) => add(add(add(u, side1, a * H), axis, b * H), n, z * H);
    k.ball(u, [H * 0.084, H * 0.074, H * 0.060], C.udder, { rot: bq, k: 0.3 }); for (const s of [-1, 1]) k.ball(T0(s * 0.043, 0.006, 0.050), H * 0.0175, C.udder, { k: 0.3 }).ball(T0(s * 0.043, -0.058, 0.030), H * 0.020, C.udder, { k: 0.3 }); k.ball(T0(0, -0.076, 0.030), H * 0.017, C.udder, { k: 0.3 });
  }
  if (id === 'bird') {      // the band: a ring round him, high in front
    const t = 0.62, f = add(n.map((v) => v * -S(t)), axis, K(t)), w = rr * 1.10; k.on(add(R, axis, -H * 0.02), basis(n.map((v, i) => v * K(t) + axis[i] * S(t)), f)); k.ring([0, 0, 0], w, H * 0.030, C.band, { k: 0.2 }); k.on();
  }

  /* the seat of the suit is open: two bare cheeks */
  const q = rr * 0.65 * r.cheek, bum = add(V, o, -q * 0.86), sit = basis(up, o);
  for (const s of [-1, 1]) k.ball(add(bum, lat, s * q * 0.60), [q * 0.86, q * 0.96, q * 0.90], L.bum, { rot: sit, k: 0.6 });
  k.ball(add(V, o, -q * 0.05), [q * 0.085, q * 0.78, q * 0.5], C.hole, { rot: sit, cut: 1, k: 1.2 });
  if (id !== 'kengo') tail(k, id, L, r, o, V, up, lat, rr, wag);

  /* legs */
  const thin = L.kind === 'bird', legC = thin ? L.foot : L.suit;
  for (const s of [1, -1]) {
    const g = s > 0 ? 'nf' : 'ff', fx = r[g + 'x'], pt = S(r[g + 'p']), fl = D.footL * m, fy = Math.max(0, r[g + 'y'], pt > 0 ? fl * (pt * 0.95 - 0.12) : fl * pt * -0.45) + lift, fz = r[g + 'z'], l0 = L.leg[0] * m, l1 = L.leg[1] * m;
    const hip = [R[0] - lat[0] * s * D.L.stance * H * 0.62 - up[0] * rr * 0.35 + axis[0] * rr * 0.1, R[1] - up[1] * rr * 0.35, R[2] - lat[2] * s * D.L.stance * H * 0.62 - up[2] * rr * 0.35], ankle = [fx, fy + Math.max(L.sole * m * 0.7, l1 * 0.8), fz];
    for (let i = 0; i < 3; i++) hip[i] -= ahead[i] * H * 0.045 * Math.max(0, ct);
    const kn = 0.22 - 1.5 * clamp(r.knk, 0, 1), kt = id === 'goose' ? 0.62 : 0.5, c = hose(k, hip, ankle, D.legL * H, [-o[0] * 0.9 - lat[0] * s * kn, Math.max(0.12, -o[1] * 0.9), -o[2] * 0.8 - lat[2] * s * kn + 0.12], l0, l1, legC, { k: thin ? 1 : 3 });
    if (L.knee) k.ball([0, 1, 2].map((i) => hip[i] * (1 - kt) ** 2 + 2 * c[i] * kt * (1 - kt) + ankle[i] * kt * kt + ahead[i] * H * 0.022), [L.knee * m, L.knee * m * 0.88, L.knee * m], legC, { k: 0.8 });
    if (id === 'cow') k.coil([fx, fy + H * 0.13, fz], [fx, fy + H * 0.10, fz + 0.3], [fx, fy + H * 0.075, fz + H * 0.02], l1, H * 0.066, L.suit, { k: 1.5 });
    foot(k, id, L, m, [fx, fy, fz], r[g + 'p'], r[g + 'a'], s * -1);
  }

  /* neck */
  if (id === 'goose') {
    const e = add(head, [-hr * 0.1 * side, -hr * 0.55, -hr * 0.1]), s = [X[0], X[1] + cr * 0.35, X[2]], d = Math.hypot(e[0] - s[0], e[1] - s[1]), b = (bow(H * 0.35, d) + m * 0.035) * side;
    const nx = (e[1] - s[1]) / (d || 1), ny = -(e[0] - s[0]) / (d || 1), th = clamp(Math.sqrt(H * 0.36 / (d || 1)), 0.75, 1.1), J = (t, w) => [s[0] + (e[0] - s[0]) * t + nx * b * w, s[1] + (e[1] - s[1]) * t + ny * b * w, s[2] + (e[2] - s[2]) * t];
    k.coil(s, J(0.16, 0.4), J(0.34, 0.8), H * 0.058 * th, H * 0.040 * th, L.suit, { k: 7 }).rope([J(0.2, 0.6), J(0.42, 1), J(0.72, -0.75), e], H * 0.040 * th, H * 0.030 * th, L.suit, { k: 2.5 }); neck = [J(0.25, 0.5), J(0.5, 0.45), J(0.75, -0.3)];
    const a = 0.045; k.coil(add(skin(-a, 0.090), n, H * 0.024), add(skin(0, 0.118), n, H * 0.040), add(skin(a, 0.090), n, H * 0.024), H * 0.028, H * 0.028, L.trim, { k: 0.2 });
  }

  /* which way the head looks: hands held to it go with it */
  const ha = r.ha - clamp(r.lagX * 0.010, -0.16, 0.16), stc = clamp(-r.lagY * 0.006, -0.08, 0.08), palm = {}, hq = turn(Math.abs(ha) * 0.2 + r.hp, r.yh, -ha * 0.85 - (L.roll || 0) * Math.max(0, K(r.yh))), hold = {};

  /* head: a big round hood, turned to us. Before the arms: the bed of the face is cut out of whatever is there already */
  const ey = qrot(hq, 0, -0.05 * hr * r.hsy, 0.95 * hr), tp = qrot(hq, 0, 0.95 * hr * r.hsy, 0), mt = qrot(hq, 0, -0.42 * hr * r.hsy, 0.95 * hr); k.on(head, hq, [hr * r.hsx * (1 + stc), hr * r.hsy * (1 - stc), hr]);
  sculptHead(k, id, L, r, T);
  k.on();

  /* what an arm must not go through: rump, chest, what is between them, belly, head, and the goose's neck */
  k.solids = SOLIDS; SOLIDS.length = 0; solid(R, bq, bx, by, bz); solid(X, bq, cr, cr, cr); solid(add(at(R, X, 0.5), up, al * 0.07), bq, (thick + cr * 0.9) / 2, al * 0.5, (thick + cr * 0.9) / 2); if (tum) solid(...tum);
  solid(head, hq, hr * L.wide * r.hsx, hr * r.hsy, hr * L.deep); if (neck) for (const p of neck) solid(p, bq, H * 0.040, H * 0.075, H * 0.040);
  k.arms = [];

  /* arms: from the shoulder to the hand, or to the head */
  const bird = D.wing;
  for (const s of [1, -1]) {
    const g = s > 0 ? 'n' : 'f', out = [-la[0] * s, 0, -la[2] * s], sh = add(add(X, out, cr * (L.yoke || 0.78)), axis, cr * 0.34), wide = 1 + (L.wide - 1) * 0.75, w = clamp(r[g + 'w'], 0, 1);
    const h = [r[g + 'hx'], Math.max(r[g + 'hy'] + (L.hang - 0.27) * H, L.arm[1] * m * (bird ? 1.2 : L.kind === 'hoof' ? 1.5 : 2.0)) + lift, r[g + 'hz']];
    if (w > 0.001) { const e = qrot(hq, r[g + 'X'] * hr * wide, r[g + 'Y'] * hr, r[g + 'Z'] * hr); for (let i = 0; i < 3; i++) h[i] += (head[i] + e[i] - h[i]) * w; }
    // rubber, but not endless
    const e = [h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]], far = Math.max(L.reach * 1.35, 0.52) * H / (Math.hypot(e[0], e[1], e[2]) || 1); if (far < 1) for (let i = 0; i < 3; i++) h[i] = sh[i] + e[i] * far;
    // the poses were made for other bodies: his hand stops at his skin, and the arm goes round him. Both are eased, for the odd time the way out changes
    const front = clamp(((h[0] - X[0]) * fwd[0] + (h[2] - X[2]) * fwd[2]) / (cr * 0.8), -1, 1), way = [out[0] * 0.55 + fwd[0] * 0.5, 0, out[2] * 0.55 + fwd[2] * 0.5], elbow = [out[0] * 0.8 + fwd[0] * 0.45 * front, 0, out[2] * 0.8 + fwd[2] * 0.45 * front];
    const rh = L.arm[1] * m * 0.8, u = unit([h[0] - sh[0], h[1] - sh[1], h[2] - sh[2]]), ahead1 = bird ? 0 : L.arm[1] * m * 0.9, h1 = clear(h, rh, way), tip = [h1[0] + u[0] * ahead1, h1[1] + u[1] * ahead1, h1[2] + u[2] * ahead1], t1 = bird ? tip : clear(tip, rh, way);
    follow(r, g + 'P', h, [h1[0] + t1[0] - tip[0] - h[0], h1[1] + t1[1] - tip[1] - h[1], h1[2] + t1[2] - tip[2] - h[2]]); h[1] = Math.max(h[1], rh);
    const bend = (c, ra) => { const c1 = around(sh, c, h, ra, elbow); for (let i = 0; i < 3; i++) { c[i] = (sh[i] + h[i]) / 2; c1[i] -= c[i]; } follow(r, g + 'B', c, c1); }, free = (key, p, r1) => { const q = clear(p, r1, way); for (let i = 0; i < 3; i++) q[i] -= p[i]; follow(r, g + key, p, q); return p; };
    hold[g] = h; k.arms.push([sh, k.n, 0]);
    if (bird) { wing(k, id, L, m, sh, h, out, L.reach * H, bend, way, free); k.arms[k.arms.length - 1][2] = k.n; continue; }
    const c = hose(k, sh, h, L.reach * H, [out[0] * 0.9, -0.75 + 1.15 * clamp(r[g + 'el'], -0.8, 1.3), out[2] * 0.4 + 0.25], L.arm[0] * m, L.arm[1] * m, L.suit, { k: 1.6 }, bend);
    { const a = [h[0] - c[0], h[1] - c[1], (h[2] - c[2]) * 0.4]; if (a[1] < 0) a[1] -= Math.abs(a[0]) * 0.7; hand(k, L, m, h, a); const d = unit(a), e = L.arm[1] * m * (L.kind === 'mitt' ? 0.75 : 0.45); palm[g] = [h[0] + d[0] * e, h[1] + d[1] * e]; }      // a hanging hand hangs from the wrist
    k.arms[k.arms.length - 1][2] = k.n;
    if (id === 'cow' && s > 0) k.ball([(sh[0] + 2 * c[0] + h[0]) / 4 + out[0] * H * 0.012, (sh[1] + 2 * c[1] + h[1]) / 4, (sh[2] + 2 * c[2] + h[2]) / 4 + H * 0.022], [H * 0.044, H * 0.068, H * 0.044], L.trim, { rot: turn(0, 0, Math.atan2(sh[0] - h[0], h[1] - sh[1]) + PI), k: 0.25 });
  }

  r.due = 0;

  if (r.mess > 0.02) splats(k, r, X, la, cr);
  if (extra) extras(k, r, T, head, hr);
  const hd = palm[r.face < 0 ? 'n' : 'f'] || hold[r.face < 0 ? 'n' : 'f'];      // the middle of the fist, or the end of a wing
  // which way a microphone points: at his mouth when he sings into it, otherwise up and a little away from him
  const lips = [head[0] + mt[0], head[1] + mt[1]], sings = r.mic > 0.5, dx = lips[0] - hd[0], dy = lips[1] - hd[1], far = Math.hypot(dx, dy), out1 = (hd[0] > head[0] ? 1 : -1) * 0.35, mic = [sings ? Math.atan2(dx, dy) : out1, sings ? Math.max(0, far - hr * D.gape) : 0];
  return { mic, soles: [Math.min(r.nfx, r.ffx), Math.max(r.nfx, r.ffx)], mouth: [head[0] + mt[0], head[1] + mt[1]], hand: [hd[0], hd[1]], feet: [(r.nfx + r.ffx) / 2, Math.max(0, Math.min(r.nfy, r.ffy)) + lift], head: [head[0], head[1], hr], bum: [V[0], V[1]], eyes: [head[0] + ey[0], head[1] + ey[1]], top: [head[0] + tp[0], head[1] + tp[1]], butt: [bum[0] + o[0] * q * 0.75, bum[1] + o[1] * q * 0.75] };
}
const bodyX = (q) => [1 - 2 * (q[1] * q[1] + q[2] * q[2]), 2 * (q[0] * q[1] + q[2] * q[3]), 2 * (q[0] * q[2] - q[1] * q[3])];
