// Angry Poop: a small 2D rigid-body engine (see ../../CONTRACT.md, section 3). No DOM, no dependencies, deterministic.
//
// y is DOWN, angles are positive clockwise on screen, mass = density x area (a wood square: 0.75 x 56 x 56 = 2352), so
// impulses are mass x units/s: divide `contact.impulse` by a body's mass to get the change of speed it felt.
//
// How a step goes: broad phase (sweep and prune on x; chains in groups of 8 segments) -> manifolds -> wake what is touched ->
// velocities (sequential impulses, warm started, two-point contacts solved as a block) -> positions (non-linear Gauss-Seidel) ->
// fast bodies are swept and stopped at the first thing they would have gone through -> report contacts -> put quiet islands to sleep.
//
// Things worth knowing when calling it:
// - body.x, y is the origin the shape was given about; vx, vy is the velocity of the centre of MASS (differs only for a 'poly').
// - Kinematic bodies are moved by their vx, vy, av. Set those, not x, y: only a velocity carries what stands on the body.
// - friction mixes as sqrt(a * b), restitution as max(a, b). Below 60 units/s nothing bounces.
// - `contacts`: a chain is always `b`, and all its segments with about the same normal are ONE contact. Rolling from segment to segment
//   does not begin a new contact; running into a wall of the same chain does.
// Beyond the contract:
//   def.rolling (0.01): rolling resistance of a circle, as a fraction of its radius. The default only stops the endless rocking in a dip;
//     0.05 .. 0.1 brings a rolling poo to rest in a few seconds; 0 rolls for ever
//   def.canSleep (true); addChain({ oneSided: true }): solid on the right-hand side as you walk along the points (ground listed left to
//     right is solid below): sturdier for dirt than two-sided, because a body can never be taken to be on the wrong side
//   joint def.collide (rope true, others false); hinge joint.angle; joint.force (last step); joint.broken; joint.alive
//   phys.setDensity(body, d), phys.setType(body, type), phys.gravity (writable)
// V2 (CONTRACT.md 14.6):
//   shape 'compound', parts [{ shape, w, h, r, pts, x, y, a }]: one body of several convex pieces. Its origin is the parts' own origin; body.parts
//     is the list as given; w, h are its box. Pieces may touch or overlap (an overlap weighs twice). One contact is reported per pair of
//     pieces, and it names the body
//   body.surface (static and kinematic, writable at any time): the skin runs at this speed, clockwise on screen when positive, so the top of a
//     level belt carries to the right and its underside to the left
//   joint 'pulley' { a, b, ax, ay, bx, by, wx, wy, wx2, wy2, ratio = 1, stop = 22 }: one rope over two fixed wheels. lenA + ratio * lenB may not
//     exceed joint.total (writable; wake a body after). No anchor gets nearer to its wheel than `stop`. After each step: joint.lenA,
//     lenB, atEnd ('' | 'a' | 'b': the side that has been pulled up to its wheel), force. Ropes and pulleys: joint.xa, ya, xb, yb, the anchors now
//   phys.calm (0, writable, 0 .. 3): brings a level to rest sooner once its story is over. At 1 round things stop rolling on the flat, everything
//     loses about 60% of its speed a second, and what creeps slower than 12 units/s may fall asleep. 0 changes nothing at all
//   phys.save() -> snapshot, phys.load(snapshot): put everything back to the last bit, bodies added or removed since included

const SLOP = 0.3;             // overlap left alone, so resting contacts persist
const MARGIN = 0.5;           // contacts are made this far ahead of touching
const BOUNCE = 60;            // closing speed under which restitution is ignored
const BAUM = 0.2, MAXCORR = 8;
const ANG_SLOP = 0.035;
const SLEEP_T = 0.5, SLEEP_V2 = 4 * 4, SLEEP_W = 0.06;
const MAXV = 9000;
const SS = 11;                // stride of the solver's body array: vx vy w cx cy a im ii cos sin, speed gained from gravity in this step
const CS = 37, PS = 10;       // strides of the contact arrays

const now = typeof performance !== 'undefined' ? () => performance.now() : () => 0;
const num = (v, d) => (typeof v === 'number' && v === v ? v : d);


class Body {
  constructor(id) {
    this.id = id; this.shape = 'box'; this.r = 0; this.w = 0; this.h = 0; this.pts = null;
    this.x = 0.5; this.y = 0.5; this.a = 0.5; this.vx = 0.5; this.vy = 0.5; this.av = 0.5;
    this.mass = 0.5; this.invMass = 0.5; this.inertia = 0.5; this.invInertia = 0.5;
    this.type = 'dynamic'; this.sensor = false; this.bullet = false; this.fixedRotation = false; this.canSleep = true;
    this.friction = 0.5; this.restitution = 0.1; this.rolling = 0.5; this.gravityScale = 0.5; this.density = 0.5;
    this.linearDamping = 0.5; this.angularDamping = 0.5;
    this.cat = 1; this.mask = 0xffff; this.asleep = false; this.alive = true; this.user = null;
    // private
    this._dyn = true; this._kin = false; this._act = true; this._fresh = true; this._still = 0.5; this._slot = 0;
    this._lx = 0.5; this._ly = 0.5;                       // centre of mass about the origin
    this._cx = 0.5; this._cy = 0.5; this._cos = 0.5; this._sin = 0.5;
    this._px = NaN; this._py = NaN; this._pa = NaN;       // the pose the cached numbers belong to
    this._x0 = 0.5; this._y0 = 0.5; this._x1 = 0.5; this._y1 = 0.5;
    this._n = 0; this._vx = null; this._vy = null; this._ex = null; this._ey = null;      // local vertices (about the centre of mass), normals
    this._wx = null; this._wy = null; this._wnx = null; this._wny = null;                 // the same in the world
    this._R = 0.5; this._in = 0.5;                        // outer and inner radius about the centre of mass
    this._cs = []; this._js = []; this._rep = -1;
    this.surface = 0.5; this._surf = 0.5;                 // speed of its skin; the one its neighbours have been told of
    // The narrow phase works on convex pieces. A plain body is its own piece; a compound has several, each a Body whose _own is the compound.
    this.parts = null; this._own = this; this._ps = null; this._ox = 0.5; this._oy = 0.5;      // the piece's middle about the body's centre of mass
  }
}

class Contact {
  constructor() {
    this.A = null; this.B = null; this.FA = null; this.FB = null; this.chain = null; this.seg = -1; this.side = 0; this.sensor = false; this.mark = 0; this.live = false;
    this.n = 0; this.type = 0; this.touching = false; this.was = false; this.began = false; this.speed = 0.5;
    this.nx = 0.5; this.ny = 0.5; this.ox = 0.5; this.oy = 0.5;
    this.x0 = 0.5; this.y0 = 0.5; this.s0 = 0.5; this.x1 = 0.5; this.y1 = 0.5; this.s1 = 0.5;
    this.id0 = 0; this.id1 = 0; this.jn0 = 0.5; this.jt0 = 0.5; this.jn1 = 0.5; this.jt1 = 0.5; this.jr = 0.5;
    this.lnx = 0.5; this.lny = 0.5; this.lpx = 0.5; this.lpy = 0.5; this.p0x = 0.5; this.p0y = 0.5; this.p1x = 0.5; this.p1y = 0.5; this.rad = 0.5;
    this.ci = -1;
  }
}
const CONTACT_KEYS = Object.keys(new Contact());

/* ---------------------------------------------------------------- manifolds: results land in these */
// (in a typed array, because a number with a fraction written to an outer variable is a new object every time)
const M = new Float64Array(14);
const NX = 0, NY = 1, PX = 2, PY = 3, RR = 4;                    // the face's normal, a point on it, the radius of the round side
const Q0X = 5, Q0Y = 6, Q1X = 7, Q1Y = 8;                        // the other side's points
const DNX = 9, DNY = 10;                                         // distance(): from the first shape to the second
let mT = 0, qi0 = 0, qi1 = 0;                                    // 0 points, 1 face of A, 2 face of B; names of the points
const SEP = 11, RX = 12, RY = 13;                                // maxSep's answer; the far end of the reference face

/** The face of A that B is furthest outside of; how far goes to M[SEP]. */
function maxSep(A, B) {
  const nx = A._wnx, ny = A._wny, ax = A._wx, ay = A._wy, bx = B._wx, by = B._wy, na = A._n, nb = B._n;
  let best = -Infinity, e = 0;
  for (let i = 0; i < na; i++) {
    const x = nx[i], y = ny[i];
    let m = Infinity;
    for (let j = 0; j < nb; j++) { const d = x * bx[j] + y * by[j]; if (d < m) m = d; }
    m -= x * ax[i] + y * ay[i];
    if (m > best) { best = m; e = i; if (m > MARGIN) break; }
  }
  M[SEP] = best; return e;
}

/** Cut the segment Q0 Q1 to the reference face P-R with outward normal N (all in M); keep what is near or inside. */
function clip(base) {
  const ax = M[PX], ay = M[PY], bx = M[RX], by = M[RY], nx = M[NX], ny = M[NY];
  const tx = -ny, ty = nx;
  let lo = tx * ax + ty * ay, hi = tx * bx + ty * by;
  if (lo > hi) { const t = lo; lo = hi; hi = t; }
  const d0 = tx * M[Q0X] + ty * M[Q0Y], d1 = tx * M[Q1X] + ty * M[Q1Y];
  if ((d0 < lo && d1 < lo) || (d0 > hi && d1 > hi)) return 0;
  const x0 = M[Q0X], y0 = M[Q0Y], x1 = M[Q1X], y1 = M[Q1Y];
  qi0 = base; qi1 = base + 1;
  if (d0 < lo) { const f = (lo - d0) / (d1 - d0); M[Q0X] = x0 + (x1 - x0) * f; M[Q0Y] = y0 + (y1 - y0) * f; qi0 = base + 2; }
  else if (d0 > hi) { const f = (hi - d0) / (d1 - d0); M[Q0X] = x0 + (x1 - x0) * f; M[Q0Y] = y0 + (y1 - y0) * f; qi0 = base + 3; }
  if (d1 < lo) { const f = (lo - d0) / (d1 - d0); M[Q1X] = x0 + (x1 - x0) * f; M[Q1Y] = y0 + (y1 - y0) * f; qi1 = base + 2; }
  else if (d1 > hi) { const f = (hi - d0) / (d1 - d0); M[Q1X] = x0 + (x1 - x0) * f; M[Q1Y] = y0 + (y1 - y0) * f; qi1 = base + 3; }
  const s0 = nx * (M[Q0X] - ax) + ny * (M[Q0Y] - ay), s1 = nx * (M[Q1X] - ax) + ny * (M[Q1Y] - ay);
  M[RR] = 0;
  if (s0 <= MARGIN) return s1 <= MARGIN ? 2 : 1;
  if (s1 <= MARGIN) { M[Q0X] = M[Q1X]; M[Q0Y] = M[Q1Y]; qi0 = qi1; return 1; }
  return 0;
}

/** The face of Q that looks most against the normal N goes to Q0 Q1. */
function incident(Q) {
  const nx = M[NX], ny = M[NY], ex = Q._wnx, ey = Q._wny; let e = 0, m = Infinity;
  for (let i = 0; i < Q._n; i++) { const d = ex[i] * nx + ey[i] * ny; if (d < m) { m = d; e = i; } }
  const k = e + 1 < Q._n ? e + 1 : 0;
  M[Q0X] = Q._wx[e]; M[Q0Y] = Q._wy[e]; M[Q1X] = Q._wx[k]; M[Q1Y] = Q._wy[k];
  return e;
}

function polyPoly(A, B) {
  const eA = maxSep(A, B), sA = M[SEP]; if (sA > MARGIN) return 0;
  const eB = maxSep(B, A), sB = M[SEP]; if (sB > MARGIN) return 0;
  const flip = sB > sA + 0.05, P = flip ? B : A, Q = flip ? A : B, i = flip ? eB : eA, j = i + 1 < P._n ? i + 1 : 0;
  M[NX] = P._wnx[i]; M[NY] = P._wny[i]; M[PX] = P._wx[i]; M[PY] = P._wy[i]; M[RX] = P._wx[j]; M[RY] = P._wy[j];
  const e = incident(Q);
  mT = flip ? 2 : 1;
  return clip((((flip ? 16 : 0) + i) * 16 + e) * 4);
}

function pointCircle(px, py, B, id) {
  const dx = B._cx - px, dy = B._cy - py, d2 = dx * dx + dy * dy, m = B.r + MARGIN;
  if (d2 > m * m) return 0;
  mT = 0; M[PX] = px; M[PY] = py; M[RR] = B.r; M[Q0X] = B._cx; M[Q0Y] = B._cy; qi0 = id; return 1;
}

function polyCircle(A, B) {
  const x = B._cx, y = B._cy, n = A._n; let best = -Infinity, e = 0;
  for (let i = 0; i < n; i++) {
    const s = A._wnx[i] * (x - A._wx[i]) + A._wny[i] * (y - A._wy[i]);
    if (s > best) { best = s; e = i; if (s > B.r + MARGIN) return 0; }
  }
  const k = e + 1 < n ? e + 1 : 0, ax = A._wx[e], ay = A._wy[e], bx = A._wx[k], by = A._wy[k];
  if (best > 1e-6) {
    if ((x - ax) * (bx - ax) + (y - ay) * (by - ay) <= 0) return pointCircle(ax, ay, B, 100 + e);
    if ((x - bx) * (ax - bx) + (y - by) * (ay - by) <= 0) return pointCircle(bx, by, B, 100 + k);
  }
  mT = 1; M[NX] = A._wnx[e]; M[NY] = A._wny[e]; M[PX] = ax; M[PY] = ay; M[RR] = B.r; M[Q0X] = x; M[Q0Y] = y; qi0 = 1; return 1;
}

function segCircle(ch, s, B, c) {
  const X = ch._x, Y = ch._y, m = ch._m, i2 = s + 1 < m ? s + 1 : 0;
  const ax = X[s], ay = Y[s], bx = X[i2], by = Y[i2], x = B._cx, y = B._cy, ex = bx - ax, ey = by - ay;
  if ((x - ax) * ex + (y - ay) * ey <= 0) {          // before the first end
    if (ch.loop || s > 0) { const i0 = s > 0 ? s - 1 : m - 1; if ((ax - X[i0]) * (ax - x) + (ay - Y[i0]) * (ay - y) > 0) return 0; }
    return pointCircle(ax, ay, B, 2);
  }
  if ((x - bx) * ex + (y - by) * ey >= 0) {          // past the second end: the next segment owns that corner
    if (ch.loop || s < ch._n - 1) return 0;
    return pointCircle(bx, by, B, 3);
  }
  let nx = ch._nx[s], ny = ch._ny[s], d = nx * (x - ax) + ny * (y - ay);
  const side = ch.oneSided ? 1 : c.n > 0 && c.side !== 0 ? c.side : d >= 0 ? 1 : -1;
  if (side < 0) { nx = -nx; ny = -ny; d = -d; }
  if (d > B.r + MARGIN || d < -B.r) return 0;
  c.side = side;
  mT = 1; M[NX] = nx; M[NY] = ny; M[PX] = ax; M[PY] = ay; M[RR] = B.r; M[Q0X] = x; M[Q0Y] = y; qi0 = 1; return 1;
}

/**
 * Which side of a two-sided chain is a body on? The side it already touches; else the side its middle is on, judged at the nearest point
 * of the chain. (Judging by the line of each segment alone goes wrong for a long slab across a hump: it is behind the lines of the far ones.)
 */
function sideOf(ch, B) {
  const l = B._own._cs;
  for (let i = 0; i < l.length; i++) { const d = l[i]; if (d.chain === ch && d.n > 0 && d.side !== 0) return d.side; }
  const X = ch._x, Y = ch._y, bb = ch._bb, x = B._cx, y = B._cy;
  let best = Infinity, side = 1;
  for (let s = 0; s < ch._n; s++) {
    const o = s * 4, ox = bb[o] > x ? bb[o] - x : x > bb[o + 2] ? x - bb[o + 2] : 0, oy = bb[o + 1] > y ? bb[o + 1] - y : y > bb[o + 3] ? y - bb[o + 3] : 0;
    if (ox * ox + oy * oy > best) continue;
    const k = s + 1 < ch._m ? s + 1 : 0, ex = X[k] - X[s], ey = Y[k] - Y[s];
    let t = ((x - X[s]) * ex + (y - Y[s]) * ey) / (ex * ex + ey * ey), nx = ch._nx[s], ny = ch._ny[s];
    if (t <= 0) { t = 0; if (ch.loop || s > 0) { const p = s > 0 ? s - 1 : ch._n - 1; nx += ch._nx[p]; ny += ch._ny[p]; } }
    else if (t >= 1) { t = 1; if (ch.loop || s < ch._n - 1) { const p = s + 1 < ch._n ? s + 1 : 0; nx += ch._nx[p]; ny += ch._ny[p]; } }
    const dx = x - X[s] - ex * t, dy = y - Y[s] - ey * t, d = dx * dx + dy * dy;
    if (d < best) { best = d; side = dx * nx + dy * ny >= 0 ? 1 : -1; }
  }
  return side;
}

/** Segment against polygon. Normals the neighbours would not allow are skipped, so inner corners never catch (after Box2D's edge shape). */
function segPoly(ch, s, B, c) {
  const X = ch._x, Y = ch._y, m = ch._m, i2 = s + 1 < m ? s + 1 : 0, N = ch._n;
  const ax = X[s], ay = Y[s], bx = X[i2], by = Y[i2], n1x = ch._nx[s], n1y = ch._ny[s];
  const has0 = ch.loop || s > 0, has3 = ch.loop || s < N - 1, s0 = s > 0 ? s - 1 : N - 1, s3 = s + 1 < N ? s + 1 : 0;
  const cv1 = has0 && ch._cv[s] === 1, cv2 = has3 && ch._cv[s3] === 1;
  const front = ch.oneSided || (c.n > 0 && c.side !== 0 ? c.side : sideOf(ch, B)) > 0;
  const f = front ? 1 : -1, nx = n1x * f, ny = n1y * f;
  // the cone of allowed normals
  let lx, ly, ux, uy;
  if (front) {
    if (!has0) { lx = -n1x; ly = -n1y; } else if (cv1) { lx = ch._nx[s0]; ly = ch._ny[s0]; } else { lx = n1x; ly = n1y; }
    if (!has3) { ux = -n1x; uy = -n1y; } else if (cv2) { ux = ch._nx[s3]; uy = ch._ny[s3]; } else { ux = n1x; uy = n1y; }
  } else {
    if (!has3) { lx = n1x; ly = n1y; } else if (cv2) { lx = -n1x; ly = -n1y; } else { lx = -ch._nx[s3]; ly = -ch._ny[s3]; }
    if (!has0) { ux = n1x; uy = n1y; } else if (cv1) { ux = -n1x; uy = -n1y; } else { ux = -ch._nx[s0]; uy = -ch._ny[s0]; }
  }
  const wx = B._wx, wy = B._wy, n = B._n;
  let es = Infinity;
  for (let i = 0; i < n; i++) { const d = nx * (wx[i] - ax) + ny * (wy[i] - ay); if (d < es) es = d; }
  if (es > MARGIN || (ch.oneSided && es < -2 * B._R)) return 0;
  let ps = -Infinity, pe = -1;
  for (let i = 0; i < n; i++) {
    const x = -B._wnx[i], y = -B._wny[i];
    const d1 = x * (wx[i] - ax) + y * (wy[i] - ay), d2 = x * (wx[i] - bx) + y * (wy[i] - by), d = d1 < d2 ? d1 : d2;
    if (d > MARGIN) return 0;
    if (x * -ny + y * nx >= 0) { if ((x - ux) * nx + (y - uy) * ny < -ANG_SLOP) continue; }
    else if ((x - lx) * nx + (y - ly) * ny < -ANG_SLOP) continue;
    if (d > ps) { ps = d; pe = i; }
  }
  c.side = f;
  if (pe >= 0 && ps > 0.98 * es + 0.05) {
    const k = pe + 1 < n ? pe + 1 : 0;
    M[Q0X] = ax; M[Q0Y] = ay; M[Q1X] = bx; M[Q1Y] = by; mT = 2;
    M[NX] = B._wnx[pe]; M[NY] = B._wny[pe]; M[PX] = wx[pe]; M[PY] = wy[pe]; M[RX] = wx[k]; M[RY] = wy[k];
    return clip((16 + pe) * 4);
  }
  M[NX] = nx; M[NY] = ny; M[PX] = ax; M[PY] = ay; M[RX] = bx; M[RY] = by;
  const e = incident(B);
  mT = 1;
  return clip(e * 4 + (front ? 0 : 1024));
}

/* ---------------------------------------------------------------- distance and time of impact, for fast bodies */
const DX = new Float64Array(32), DY = new Float64Array(32), EX = new Float64Array(32), EY = new Float64Array(32);

function satD(X, Y, n, U, V, m, best, sign) {
  const last = n === 2 ? 2 : n;
  for (let i = 0; i < last; i++) {
    const k = i + 1 < n ? i + 1 : 0; let x = Y[k] - Y[i], y = X[i] - X[k]; const l = Math.sqrt(x * x + y * y); if (l < 1e-9) continue; x /= l; y /= l;
    let s = Infinity;
    for (let j = 0; j < m; j++) { const d = x * (U[j] - X[i]) + y * (V[j] - Y[i]); if (d < s) s = d; }
    if (s > best) { best = s; M[DNX] = x * sign; M[DNY] = y * sign; }
  }
  return best;
}
function vertEdge(X, Y, n, U, V, m, best2, sign) {      // points X against edges U
  const last = m <= 2 ? 1 : m;
  for (let j = 0; j < last; j++) {
    const k = m === 1 ? 0 : j + 1 < m ? j + 1 : 0, ex = U[k] - U[j], ey = V[k] - V[j], l2 = ex * ex + ey * ey;
    for (let i = 0; i < n; i++) {
      let t = l2 > 0 ? ((X[i] - U[j]) * ex + (Y[i] - V[j]) * ey) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const x = U[j] + ex * t - X[i], y = V[j] + ey * t - Y[i], d = x * x + y * y;
      if (d < best2) { best2 = d; M[DNX] = x * sign; M[DNY] = y * sign; }
    }
  }
  return best2;
}
/** Distance between two convex sets of points (1, 2 or more, positive winding); negative when they overlap. */
function distance(n, m) {
  if (n > 2 || m > 2 || (n === 2 && m === 2)) {
    let s = -Infinity;
    if (n > 1) s = satD(DX, DY, n, EX, EY, m, s, 1);
    if (m > 1) s = satD(EX, EY, m, DX, DY, n, s, -1);
    if (s <= 0) return s;
  }
  let b = vertEdge(DX, DY, n, EX, EY, m, Infinity, 1);
  b = vertEdge(EX, EY, m, DX, DY, n, b, -1);
  b = Math.sqrt(b);
  if (b > 1e-9) { M[DNX] /= b; M[DNY] /= b; }
  return b;
}

/* ================================================================ */
export function createPhys({ gravity = 1400, iterations = 10, positionIterations = 4, sleep = true } = {}) {
  const bodies = [], chains = [], joints = [], cons = [], pool = [], sap = [];
  const G = new Body(0);                     // the world: what chains and one-ended joints hang on
  G.type = 'static'; G._dyn = false; G._act = false; G._cos = 1; G._sin = 0;
  for (const k of ['x', 'y', 'a', 'vx', 'vy', 'av', 'mass', 'invMass', 'inertia', 'invInertia', '_cx', '_cy', '_lx', '_ly', '_R', '_in', '_ox', '_oy', 'surface', '_surf']) G[k] = 0;
  let nextId = 1, stamp = 0, lastDt = 0, stack = [];
  let S = new Float64Array(SS * 256), S0 = new Float64Array(3 * 256), root = new Int32Array(256), quiet = new Float64Array(256);
  let C = new Float64Array(CS * 512), CI = new Int32Array(4 * 512), P = new Float64Array(PS * 512), cc = new Array(512).fill(null), cn = 0;
  let sapDirty = true;

  const phys = {
    gravity, iterations, positionIterations, sleep, calm: 0, bodies, chains, joints,
    contacts: [], contactN: 0, stats: { bodies: 0, awake: 0, contacts: 0, ms: 0 },
    addBody, removeBody, addChain, removeChain, addJoint, removeJoint, step, applyImpulse, wake, sleepAll,
    query, pointBody, raycast, setDensity, setType, save, load,
  };

  /* -------------------------------------------------------------- bodies */
  function setPoly(b, pts) {
    let p = pts.map((q) => [num(q[0], 0), num(q[1], 0)]).filter((q, i, l) => { const o = l[(i + 1) % l.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 1e-6; });
    if (p.length < 3) p = [[-8, -8], [8, -8], [8, 8], [-8, 8]];
    if (p.length > 16) p = p.slice(0, 16);
    let ar = 0, cx = 0, cy = 0, I = 0; const n = p.length;
    for (let i = 0; i < n; i++) { const q = p[(i + 1) % n], k = p[i][0] * q[1] - q[0] * p[i][1]; ar += k / 2; }
    if (ar < 0) { p.reverse(); ar = -ar; }
    for (let i = 0; i < n; i++) {
      const o = p[i], q = p[(i + 1) % n], k = o[0] * q[1] - q[0] * o[1];
      cx += (o[0] + q[0]) * k / 6; cy += (o[1] + q[1]) * k / 6;
      I += k * (o[0] * o[0] + o[0] * q[0] + q[0] * q[0] + o[1] * o[1] + o[1] * q[1] + q[1] * q[1]) / 12;
    }
    ar = Math.max(ar, 1e-3); cx /= ar; cy /= ar;
    if (b.shape === 'box') { cx = 0; cy = 0; }
    b._lx = cx; b._ly = cy; b._n = n;
    for (const k of ['_vx', '_vy', '_ex', '_ey', '_wx', '_wy', '_wnx', '_wny']) b[k] = new Float64Array(n);
    b._R = 0; b._in = Infinity;
    for (let i = 0; i < n; i++) { b._vx[i] = p[i][0] - cx; b._vy[i] = p[i][1] - cy; b._R = Math.max(b._R, Math.hypot(b._vx[i], b._vy[i])); }
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, ex = b._vx[k] - b._vx[i], ey = b._vy[k] - b._vy[i], l = Math.hypot(ex, ey);
      b._ex[i] = ey / l; b._ey[i] = -ex / l; b._in = Math.min(b._in, b._ex[i] * b._vx[i] + b._ey[i] * b._vy[i]);
    }
    b._in = Math.max(b._in, 0.5);
    b._area = ar; b._unitI = I - ar * (cx * cx + cy * cy);
  }
  function setMass(b) {
    if (b._dyn) {
      b.mass = Math.max(b.density * b._area, 1e-3); b.inertia = Math.max(b.density * b._unitI, 1e-3);
      b.invMass = 1 / b.mass; b.invInertia = b.fixedRotation ? 0 : 1 / b.inertia;
    } else { b.mass = 0; b.inertia = 0; b.invMass = 0; b.invInertia = 0; }
  }
  function refresh(b) {
    const c = Math.cos(b.a), s = Math.sin(b.a);
    b._cos = c; b._sin = s; b._px = b.x; b._py = b.y; b._pa = b.a;
    const cx = b.x + c * b._lx - s * b._ly, cy = b.y + s * b._lx + c * b._ly;
    const ps = b._ps;
    b._cx = cx; b._cy = cy;
    if (ps === null) { place(b); return; }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < ps.length; i++) {
      const f = ps[i]; f._cx = cx + c * f._ox - s * f._oy; f._cy = cy + s * f._ox + c * f._oy; place(f);
      if (f._x0 < x0) x0 = f._x0; if (f._x1 > x1) x1 = f._x1; if (f._y0 < y0) y0 = f._y0; if (f._y1 > y1) y1 = f._y1;
    }
    b._x0 = x0; b._x1 = x1; b._y0 = y0; b._y1 = y1;
  }
  /** The outline and box of one piece in the world, from its middle and the turn of its body. (Numbers handed over as arguments would be new objects.) */
  function place(b) {
    const cx = b._cx, cy = b._cy, c = b._own._cos, s = b._own._sin;
    const n = b._n;
    if (n === 0) { const r = b.r + MARGIN; b._x0 = cx - r; b._x1 = cx + r; b._y0 = cy - r; b._y1 = cy + r; return; }
    const vx = b._vx, vy = b._vy, ex = b._ex, ey = b._ey, wx = b._wx, wy = b._wy, nx = b._wnx, ny = b._wny;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = cx + c * vx[i] - s * vy[i], y = cy + s * vx[i] + c * vy[i];
      wx[i] = x; wy[i] = y; nx[i] = c * ex[i] - s * ey[i]; ny[i] = s * ex[i] + c * ey[i];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    b._x0 = x0 - MARGIN; b._x1 = x1 + MARGIN; b._y0 = y0 - MARGIN; b._y1 = y1 + MARGIN;
  }
  const moved = (b) => b.x !== b._px || b.y !== b._py || b.a !== b._pa;

  function addBody(def = {}) {
    const b = new Body(nextId++);
    b._area = 0; b._unitI = 0;
    b.shape = def.shape === 'circle' || def.shape === 'poly' || (def.shape === 'compound' && Array.isArray(def.parts) && def.parts.some((q) => q)) ? def.shape : 'box';
    if (b.shape === 'poly' && !(def.pts && def.pts.length >= 3)) b.shape = 'box';
    b.x = num(def.x, 0); b.y = num(def.y, 0); b.a = num(def.a, 0); b.vx = num(def.vx, 0); b.vy = num(def.vy, 0); b.av = num(def.av, 0);
    b.type = def.type === 'static' || def.type === 'kinematic' ? def.type : 'dynamic';
    b._dyn = b.type === 'dynamic'; b._kin = b.type === 'kinematic';
    b.density = num(def.density, 1); b.friction = num(def.friction, 0.5); b.restitution = num(def.restitution, 0.1); b.rolling = num(def.rolling, 0.01);
    b.sensor = !!def.sensor; b.bullet = !!def.bullet; b.fixedRotation = !!def.fixedRotation; b.canSleep = def.canSleep !== false;
    b.gravityScale = num(def.gravityScale, 1); b.linearDamping = num(def.linearDamping, 0); b.angularDamping = num(def.angularDamping, 0);
    b.cat = num(def.cat, 1); b.mask = num(def.mask, 0xffff); b.user = def.user === undefined ? null : def.user;
    b._still = 0; b._ox = 0; b._oy = 0; b.surface = num(def.surface, 0); b._surf = 0;
    if (b.shape === 'compound') setParts(b, def);
    else if (b.shape === 'circle') {
      const r = b.r = Math.max(num(def.r, 10), 0.5); b.w = b.h = 2 * r; b._lx = 0; b._ly = 0;
      b._R = b._in = r; b._area = Math.PI * r * r; b._unitI = b._area * r * r / 2;
    } else if (b.shape === 'box') {
      const w = b.w = Math.max(num(def.w, 20), 0.5), h = b.h = Math.max(num(def.h, 20), 0.5);
      b.pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]; setPoly(b, b.pts); b.r = b._R;
    } else {
      b.pts = def.pts; setPoly(b, def.pts); b.r = b._R;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of def.pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      b.w = num(def.w, x1 - x0); b.h = num(def.h, y1 - y0);
    }
    setMass(b); refresh(b);
    bodies.push(b); if (b._ps === null) sap.push(b); else for (const f of b._ps) sap.push(f);
    return b;
  }
  function setParts(b, def) {
    b.parts = def.parts; b._ps = [];
    let ar = 0, cx = 0, cy = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of def.parts) {
      if (!q) continue;
      const f = new Body(b.id), x = num(q.x, 0), y = num(q.y, 0), a = num(q.a, 0), c = Math.cos(a), s = Math.sin(a);
      f._own = b; f.a = 0;
      if (q.shape === 'circle') {
        f.shape = 'circle'; const r = f.r = f._R = f._in = Math.max(num(q.r, 10), 0.5);
        f._lx = x; f._ly = y; f._area = Math.PI * r * r; f._unitI = f._area * r * r / 2;
        x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r);
      } else {
        const w = Math.max(num(q.w, 20), 0.5) / 2, h = Math.max(num(q.h, 20), 0.5) / 2, p = q.shape === 'poly' && q.pts && q.pts.length >= 3 ? q.pts : [[-w, -h], [w, -h], [w, h], [-w, h]];
        f.shape = 'poly'; setPoly(f, p.map((v) => [x + c * num(v[0], 0) - s * num(v[1], 0), y + s * num(v[0], 0) + c * num(v[1], 0)])); f.r = f._R;
        for (let i = 0; i < f._n; i++) { const u = f._lx + f._vx[i], v = f._ly + f._vy[i]; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      }
      ar += f._area; cx += f._area * f._lx; cy += f._area * f._ly; b._ps.push(f);
    }
    b._lx = cx / ar; b._ly = cy / ar; b._area = ar; b._unitI = 0; b._R = 0; b._in = Infinity;
    for (const f of b._ps) {
      f._ox = f._lx - b._lx; f._oy = f._ly - b._ly; const d = Math.hypot(f._ox, f._oy);
      b._unitI += f._unitI + f._area * d * d; b._R = Math.max(b._R, d + f._R); b._in = Math.min(b._in, f._in);
    }
    b.r = b._R; b.w = num(def.w, x1 - x0); b.h = num(def.h, y1 - y0);
  }
  function removeBody(b) {
    if (!b || !b.alive || b === G) return;
    wake(b);
    while (b._js.length) removeJoint(b._js[b._js.length - 1]);
    for (let i = cons.length - 1; i >= 0; i--) if (cons[i].A === b || cons[i].B === b) kill(i);
    b.alive = false;
    const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1);
    for (let k = sap.length - 1; k >= 0; k--) if (sap[k]._own === b) sap.splice(k, 1);
  }
  function setDensity(b, d) { b.density = d; setMass(b); wake(b); }
  function setType(b, type) {
    wake(b);
    b.type = type === 'static' || type === 'kinematic' ? type : 'dynamic'; b._dyn = b.type === 'dynamic'; b._kin = b.type === 'kinematic';
    b.asleep = false; b._fresh = true; b._still = 0; setMass(b);
    if (b.type === 'static') { b.vx = 0; b.vy = 0; b.av = 0; }
    for (let i = cons.length - 1; i >= 0; i--) if (cons[i].A === b || cons[i].B === b) kill(i);
  }

  /** Wake a body and everything it touches or is tied to, right through the pile. */
  function wake(b) {
    if (!b || !b._cs) return;
    b._still = 0;
    if (b._dyn) { if (!b.asleep) return; b.asleep = false; b._act = true; } else b._fresh = true;
    stack.push(b);
    while (stack.length) {
      const o = stack.pop();
      for (let i = 0; i < o._cs.length; i++) {
        const c = o._cs[i]; if (c.sensor || !c.touching && c.n === 0) continue;
        const p = c.A === o ? c.B : c.A;
        if (p._dyn && p.asleep) { p.asleep = false; p._act = true; p._still = 0; stack.push(p); }
      }
      for (let i = 0; i < o._js.length; i++) {
        const j = o._js[i], p = j.A === o ? j.B : j.A;
        if (p._dyn && p.asleep) { p.asleep = false; p._act = true; p._still = 0; stack.push(p); }
      }
    }
  }
  function doze(b) { b.asleep = true; b.vx = 0; b.vy = 0; b.av = 0; b._act = false; }
  function sleepAll() {
    stamp++;
    for (let i = 0; i < bodies.length; i++) { const b = bodies[i]; if (moved(b)) refresh(b); b._act = b._dyn || b._fresh; if (b._dyn) b.asleep = false; }
    findPairs(); collide();
    for (let i = cons.length - 1; i >= 0; i--) { const c = cons[i]; if (!c.live) kill(i); else c.touching = c.n > 0 && (c.s0 <= 0 || (c.n > 1 && c.s1 <= 0)); }
    for (let i = 0; i < bodies.length; i++) { const b = bodies[i]; if (b._dyn) doze(b); b._fresh = false; b._surf = 0; }      // (what lies on a running belt is woken by the next step)
  }
  function applyImpulse(b, ix, iy, px, py) {
    if (!b || !b._dyn) return;
    wake(b);
    if (moved(b)) refresh(b);
    b.vx += ix * b.invMass; b.vy += iy * b.invMass;
    if (px !== undefined && py !== undefined) b.av += ((px - b._cx) * iy - (py - b._cy) * ix) * b.invInertia;
  }

  /* -------------------------------------------------------------- chains */
  function addChain(points, opt = {}) {
    const loop = !!opt.loop, p = [];
    for (const q of points || []) { const l = p[p.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.01) p.push([q[0], q[1]]); }
    if (loop && p.length > 1 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) <= 0.01) p.pop();
    for (let i = p.length - 2; i > 0; i--) {         // points in the middle of a straight run only cost time
      const a = p[i - 1], b = p[i], c = p[i + 1], ex = c[0] - a[0], ey = c[1] - a[1], l = Math.hypot(ex, ey);
      if (l > 0.01 && (b[0] - a[0]) * ex + (b[1] - a[1]) * ey > 0 && (c[0] - b[0]) * ex + (c[1] - b[1]) * ey > 0 && Math.abs((b[0] - a[0]) * ey - (b[1] - a[1]) * ex) / l < 0.01) p.splice(i, 1);
    }
    const m = p.length, n = m < 2 ? 0 : loop && m > 2 ? m : m - 1;
    const ch = {
      id: nextId++, chain: true, shape: 'chain', type: 'static', alive: true, sensor: false, asleep: false, points: p, loop: loop && m > 2, oneSided: !!opt.oneSided,
      friction: num(opt.friction, 0.6), restitution: num(opt.restitution, 0.1), cat: num(opt.cat, 1), mask: num(opt.mask, 0xffff),
      user: opt.user === undefined ? null : opt.user, x: 0, y: 0, a: 0, vx: 0, vy: 0, av: 0, mass: 0, invMass: 0,
      _n: n, _m: m, _x: new Float64Array(m), _y: new Float64Array(m), _nx: new Float64Array(n), _ny: new Float64Array(n), _cv: new Uint8Array(n),
      _bb: new Float64Array(4 * n), _gb: new Float64Array(4 * Math.ceil(n / 8)), _all: new Float64Array([Infinity, Infinity, -Infinity, -Infinity]), _new: true,
    };
    for (let i = 0; i < m; i++) { ch._x[i] = p[i][0]; ch._y[i] = p[i][1]; }
    ch._gb.fill(-Infinity); for (let g = 0; g < ch._gb.length; g += 4) { ch._gb[g] = Infinity; ch._gb[g + 1] = Infinity; }
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % m, ex = ch._x[k] - ch._x[i], ey = ch._y[k] - ch._y[i], l = Math.hypot(ex, ey) || 1;
      ch._nx[i] = ey / l; ch._ny[i] = -ex / l;
      const bb = [Math.min(ch._x[i], ch._x[k]), Math.min(ch._y[i], ch._y[k]), Math.max(ch._x[i], ch._x[k]), Math.max(ch._y[i], ch._y[k])], g = (i >> 3) * 4;
      for (let j = 0; j < 4; j++) {
        ch._bb[i * 4 + j] = bb[j]; const f = j < 2 ? Math.min : Math.max;
        ch._gb[g + j] = f(ch._gb[g + j], bb[j]); ch._all[j] = f(ch._all[j], bb[j]);
      }
    }
    for (let i = 0; i < n; i++) {                    // is the corner at the start of segment i convex, seen from the side its normal points to?
      const o = i > 0 ? i - 1 : n - 1; ch._cv[i] = ch._nx[o] * ch._ny[i] - ch._ny[o] * ch._nx[i] >= 0 ? 1 : 0;
    }
    chains.push(ch);
    wakeBox(ch._all[0] - 2, ch._all[1] - 2, ch._all[2] + 2, ch._all[3] + 2, ch);
    return ch;
  }
  function wakeBox(x0, y0, x1, y1, ch) {             // new ground: sleepers lying across one of its segments must notice
    for (const b of bodies) {
      if (!b.asleep || b._x0 > x1 || b._x1 < x0 || b._y0 > y1 || b._y1 < y0) continue;
      for (let i = 0; i < ch._n; i++) { const k = i * 4, B = ch._bb; if (B[k] <= b._x1 && B[k + 2] >= b._x0 && B[k + 1] <= b._y1 && B[k + 3] >= b._y0) { wake(b); break; } }
    }
  }
  function removeChain(ch) {
    if (!ch || !ch.alive) return;
    ch.alive = false;
    for (let i = cons.length - 1; i >= 0; i--) if (cons[i].chain === ch) { const b = cons[i].B; kill(i); wake(b); }
    const i = chains.indexOf(ch); if (i >= 0) chains.splice(i, 1);
  }

  /* -------------------------------------------------------------- broad phase */
  function kill(i) {
    const c = cons[i], l = cons.pop(); if (l !== c) cons[i] = l;
    unlist(c.B, c); if (c.A !== G) unlist(c.A, c);
    c.A = c.B = c.FA = c.FB = c.chain = null; pool.push(c);
  }
  function unlist(b, c) { const l = b._cs, i = l.indexOf(c), e = l.pop(); if (e !== c) l[i] = e; }
  function pair(FA, FB, chain, seg, sensor) {
    const A = FA._own, B = FB._own, l = B._cs.length <= A._cs.length || A === G ? B._cs : A._cs;
    let c = null;
    for (let i = 0; i < l.length; i++) { const k = l[i]; if (k.FA === FA && k.FB === FB && k.chain === chain && k.seg === seg) { c = k; break; } }
    if (c === null) {
      c = pool.length ? pool.pop() : new Contact();
      c.A = A; c.B = B; c.FA = FA; c.FB = FB; c.chain = chain; c.seg = seg; c.began = false; c.side = 0; c.n = 0; c.touching = false; c.speed = 0; c.jr = 0; c.nx = 0; c.ny = 0;
      cons.push(c); B._cs.push(c); if (A !== G) A._cs.push(c);
    }
    c.sensor = sensor; c.mark = stamp;
  }
  function tied(a, b) {
    for (let i = 0; i < a._js.length; i++) { const j = a._js[i]; if (!j.collide && (j.A === b || j.B === b)) return true; }
    return false;
  }
  function findPairs() {
    const n = sap.length;
    for (let i = 1; i < n; i++) {
      const b = sap[i], x = b._x0; let k = i - 1;
      if (sap[k]._x0 <= x) continue;
      while (k >= 0 && sap[k]._x0 > x) { sap[k + 1] = sap[k]; k--; }
      sap[k + 1] = b;
    }
    for (let i = 0; i < n; i++) {
      const fa = sap[i], a = fa._own, x1 = fa._x1, y0 = fa._y0, y1 = fa._y1, act = a._act;
      for (let j = i + 1; j < n; j++) {
        const fb = sap[j];
        if (fb._x0 > x1) break;
        if (fb._y0 > y1 || fb._y1 < y0) continue;
        const b = fb._own;
        if ((!act && !b._act) || a === b) continue;
        const sensor = a.sensor || b.sensor;
        if (!a._dyn && !b._dyn && !(sensor && (a._kin || b._kin))) continue;
        if ((a.cat & b.mask) === 0 || (b.cat & a.mask) === 0) continue;
        if (a._js.length !== 0 && b._js.length !== 0 && tied(a, b)) continue;
        const ca = fa._n === 0, cb = fb._n === 0;       // the polygon first; otherwise the older one
        if (ca === cb ? a.id < b.id : cb) pair(fa, fb, null, -1, sensor); else pair(fb, fa, null, -1, sensor);
      }
    }
    for (let k = 0; k < chains.length; k++) {
      const ch = chains[k], all = ch._all, gb = ch._gb, bb = ch._bb, N = ch._n;
      for (let i = 0; i < n; i++) {
        const f = sap[i], b = f._own;
        if (!b._dyn || !b._act || f._x0 > all[2] || f._x1 < all[0] || f._y0 > all[3] || f._y1 < all[1]) continue;
        if ((ch.cat & b.mask) === 0 || (b.cat & ch.mask) === 0) continue;
        const x0 = f._x0, x1 = f._x1, y0 = f._y0, y1 = f._y1;
        for (let g = 0; g < gb.length; g += 4) {
          if (gb[g] > x1 || gb[g + 2] < x0 || gb[g + 1] > y1 || gb[g + 3] < y0) continue;
          const e = g * 2 + 8 < N ? g * 2 + 8 : N;
          for (let s = g * 2; s < e; s++) {
            const o = s * 4;
            if (bb[o] > x1 || bb[o + 2] < x0 || bb[o + 1] > y1 || bb[o + 3] < y0) continue;
            pair(G, f, ch, s, b.sensor);
          }
        }
      }
    }
  }

  /* -------------------------------------------------------------- narrow phase */
  function collide() {
    for (let i = 0; i < cons.length; i++) {
      const c = cons[i];
      c.was = c.touching; c.ox = c.nx; c.oy = c.ny; c.ci = -1;
      if (c.mark !== stamp) {
        c.live = !(c.A._act || c.B._act);             // boxes came apart; or both sleep and it is kept as it was
        if (!c.live) { c.n = 0; c.touching = false; }
        continue;
      }
      c.live = true;
      const A = c.FA, B = c.FB, ch = c.chain;
      const n = ch !== null ? (B._n === 0 ? segCircle(ch, c.seg, B, c) : segPoly(ch, c.seg, B, c))
        : B._n === 0 ? (A._n === 0 ? circles(A, B) : polyCircle(A, B)) : polyPoly(A, B);
      if (n === 0) { c.n = 0; continue; }
      fill(c, c.A, c.B, n);
    }
  }
  function circles(A, B) {
    const dx = B._cx - A._cx, dy = B._cy - A._cy, r = A.r + B.r + MARGIN;
    if (dx * dx + dy * dy > r * r) return 0;
    mT = 0; M[PX] = A._cx; M[PY] = A._cy; M[RR] = A.r + B.r; M[Q0X] = B._cx; M[Q0Y] = B._cy; qi0 = 0; return 1;
  }
  function fill(c, A, B, n) {
    // carry the last step's impulses over to the points that are still there
    const o = c.n, i0 = c.id0, i1 = c.id1, n0 = c.jn0, t0 = c.jt0, n1 = c.jn1, t1 = c.jt1, ox0 = c.x0, oy0 = c.y0, ox1 = c.x1, oy1 = c.y1;
    c.n = n; c.type = mT; c.rad = M[RR];
    if (mT === 0) {
      let dx = M[Q0X] - M[PX], dy = M[Q0Y] - M[PY]; const l = Math.sqrt(dx * dx + dy * dy);
      if (l > 1e-9) { dx /= l; dy /= l; } else { dx = 0; dy = -1; }
      const ra = c.FA._n === 0 && c.chain === null ? c.FA.r : 0, rb = M[RR] - ra;
      c.nx = dx; c.ny = dy; c.s0 = l - M[RR];
      const k = (ra + l - rb) / 2; c.x0 = M[PX] + dx * k; c.y0 = M[PY] + dy * k; c.id0 = qi0;
      let x = M[PX] - A._cx, y = M[PY] - A._cy; c.lpx = A._cos * x + A._sin * y; c.lpy = -A._sin * x + A._cos * y;
      x = M[Q0X] - B._cx; y = M[Q0Y] - B._cy; c.p0x = B._cos * x + B._sin * y; c.p0y = -B._sin * x + B._cos * y;
    } else {
      const R = mT === 1 ? A : B, Q = mT === 1 ? B : A, f = mT === 1 ? 1 : -1, rc = R._cos, rs = R._sin, qc = Q._cos, qs = Q._sin;
      c.nx = M[NX] * f; c.ny = M[NY] * f;
      c.lnx = rc * M[NX] + rs * M[NY]; c.lny = -rs * M[NX] + rc * M[NY];
      let x = M[PX] - R._cx, y = M[PY] - R._cy; c.lpx = rc * x + rs * y; c.lpy = -rs * x + rc * y;
      let d = (M[Q0X] - M[PX]) * M[NX] + (M[Q0Y] - M[PY]) * M[NY], k = (d + M[RR]) / 2;
      c.s0 = d - M[RR]; c.x0 = M[Q0X] - M[NX] * k; c.y0 = M[Q0Y] - M[NY] * k; c.id0 = qi0;
      x = M[Q0X] - Q._cx; y = M[Q0Y] - Q._cy; c.p0x = qc * x + qs * y; c.p0y = -qs * x + qc * y;
      if (n === 2) {
        d = (M[Q1X] - M[PX]) * M[NX] + (M[Q1Y] - M[PY]) * M[NY]; k = d / 2;
        c.s1 = d; c.x1 = M[Q1X] - M[NX] * k; c.y1 = M[Q1Y] - M[NY] * k; c.id1 = qi1;
        x = M[Q1X] - Q._cx; y = M[Q1Y] - Q._cy; c.p1x = qc * x + qs * y; c.p1y = -qs * x + qc * y;
      }
    }
    c.jn0 = 0; c.jt0 = 0; c.jn1 = 0; c.jt1 = 0;
    if (o === 0) { c.jr = 0; return; }
    let used = 0;
    if (c.id0 === i0) { c.jn0 = n0; c.jt0 = t0; used |= 1; } else if (o === 2 && c.id0 === i1) { c.jn0 = n1; c.jt0 = t1; used |= 2; }
    if (n === 2) { if (!(used & 1) && c.id1 === i0) { c.jn1 = n0; c.jt1 = t0; used |= 5; } else if (!(used & 2) && o === 2 && c.id1 === i1) { c.jn1 = n1; c.jt1 = t1; used |= 6; } }
    // a point whose name changed but which is in the same place (within 2; written out, because numbers handed to a function may become objects)
    if (c.jn0 === 0) { if (!(used & 1) && (c.x0 - ox0) * (c.x0 - ox0) + (c.y0 - oy0) * (c.y0 - oy0) < 4) { c.jn0 = n0; c.jt0 = t0; used |= 1; } else if (o === 2 && !(used & 2) && (c.x0 - ox1) * (c.x0 - ox1) + (c.y0 - oy1) * (c.y0 - oy1) < 4) { c.jn0 = n1; c.jt0 = t1; used |= 2; } }
    if (n === 2 && c.jn1 === 0) { if (!(used & 1) && (c.x1 - ox0) * (c.x1 - ox0) + (c.y1 - oy0) * (c.y1 - oy0) < 4) { c.jn1 = n0; c.jt1 = t0; } else if (o === 2 && !(used & 2) && (c.x1 - ox1) * (c.x1 - ox1) + (c.y1 - oy1) * (c.y1 - oy1) < 4) { c.jn1 = n1; c.jt1 = t1; } }
  }

  /* -------------------------------------------------------------- contacts: velocity */
  function grow(nb, nc) {
    if ((nb + 1) * SS > S.length) { const k = (nb + 1) * 2; S = new Float64Array(k * SS); S0 = new Float64Array(k * 3); root = new Int32Array(k); quiet = new Float64Array(k); }
    if (nc * CS > C.length) { const k = nc * 2; C = new Float64Array(k * CS); CI = new Int32Array(k * 4); P = new Float64Array(k * PS); cc = new Array(k).fill(null); }
  }
  function prepare(dt, ratio) {
    cn = 0;
    const inv = 1 / dt;
    for (let i = 0; i < cons.length; i++) {
      const c = cons[i];
      if (c.n === 0) continue;
      const A = c.A, B = c.B, ia = A._slot * SS, ib = B._slot * SS, ma = S[ia + 6], mb = S[ib + 6], Ia = S[ia + 7], Ib = S[ib + 7];
      const nx = c.nx, ny = c.ny;
      if (!c.was) {                                    // how fast they are coming together, before anything is solved
        const rax = c.x0 - S[ia + 3], ray = c.y0 - S[ia + 4], rbx = c.x0 - S[ib + 3], rby = c.y0 - S[ib + 4];
        let v = -((S[ib] - S[ib + 2] * rby - S[ia] + S[ia + 2] * ray) * nx + (S[ib + 1] + S[ib + 2] * rbx - S[ia + 1] - S[ia + 2] * rax) * ny);
        if (c.n === 2) {
          const sax = c.x1 - S[ia + 3], say = c.y1 - S[ia + 4], sbx = c.x1 - S[ib + 3], sby = c.y1 - S[ib + 4];
          const w = -((S[ib] - S[ib + 2] * sby - S[ia] + S[ia + 2] * say) * nx + (S[ib + 1] + S[ib + 2] * sbx - S[ia + 1] - S[ia + 2] * sax) * ny);
          if (w > v) v = w;
        }
        c.speed = v > 0 ? v : 0;
      }
      if (c.sensor || ma + mb === 0) continue;
      const k = cn++, o = k * CS, q = k * 4, p = k * PS, O = c.chain !== null ? c.chain : A;
      c.ci = k; cc[k] = c;
      CI[q] = ia; CI[q + 1] = ib; CI[q + 2] = c.n; CI[q + 3] = c.type;
      const e = O.restitution > B.restitution ? O.restitution : B.restitution;
      C[o] = nx; C[o + 1] = ny; C[o + 2] = Math.sqrt(O.friction * B.friction); C[o + 3] = 0;
      C[o + 4] = ma; C[o + 5] = Ia; C[o + 6] = mb; C[o + 7] = Ib;
      H[0] = e; H[1] = inv; H[2] = ratio; point(o, 10, c, ia, ib);
      if (c.n === 2) {
        point(o, 19, c, ia, ib);
        const a1 = C[o + 10] * ny - C[o + 11] * nx, b1 = C[o + 12] * ny - C[o + 13] * nx, a2 = C[o + 19] * ny - C[o + 20] * nx, b2 = C[o + 21] * ny - C[o + 22] * nx;
        const k11 = ma + mb + Ia * a1 * a1 + Ib * b1 * b1, k22 = ma + mb + Ia * a2 * a2 + Ib * b2 * b2, k12 = ma + mb + Ia * a1 * a2 + Ib * b1 * b2, det = k11 * k22 - k12 * k12;
        if (k11 * k11 < 1000 * det) {
          C[o + 3] = 1; C[o + 28] = k11; C[o + 29] = k12; C[o + 30] = k22; C[o + 31] = k22 / det; C[o + 32] = -k12 / det; C[o + 33] = k11 / det;
        }
      }
      let roll = 0;                                    // rolling resistance: a small torque against the difference in spin
      const FA = c.FA, FB = c.FB;
      if (FB._n === 0 && B.rolling > 0) roll = B.rolling * FB.r;
      if (c.chain === null && FA._n === 0 && A.rolling * FA.r > roll) roll = A.rolling * FA.r;
      C[o + 36] = (A._dyn ? 0 : A.surface) + (B._dyn ? 0 : B.surface);      // the tangent runs clockwise round either of them, seen from itself
      if (roll > 0 && phys.calm > 0) roll += 0.1 * phys.calm * (FB._n === 0 ? FB.r : FA.r);
      C[o + 34] = roll; C[o + 35] = c.jr * ratio;
      P[p] = c.lnx; P[p + 1] = c.lny; P[p + 2] = c.lpx; P[p + 3] = c.lpy; P[p + 4] = c.p0x; P[p + 5] = c.p0y; P[p + 6] = c.p1x; P[p + 7] = c.p1y; P[p + 8] = c.rad;
    }
    // warm start, after every bounce speed has been read
    for (let k = 0; k < cn; k++) {
      const o = k * CS, ia = CI[k * 4], ib = CI[k * 4 + 1], n = CI[k * 4 + 2], nx = C[o], ny = C[o + 1], ma = C[o + 4], Ia = C[o + 5], mb = C[o + 6], Ib = C[o + 7];
      for (let j = 0, p = o + 10; j < n; j++, p += 9) {
        const jx = C[p + 7] * nx - C[p + 8] * ny, jy = C[p + 7] * ny + C[p + 8] * nx;
        S[ia] -= ma * jx; S[ia + 1] -= ma * jy; S[ia + 2] -= Ia * (C[p] * jy - C[p + 1] * jx);
        S[ib] += mb * jx; S[ib + 1] += mb * jy; S[ib + 2] += Ib * (C[p + 2] * jy - C[p + 3] * jx);
      }
      if (C[o + 34] > 0) { S[ia + 2] -= Ia * C[o + 35]; S[ib + 2] += Ib * C[o + 35]; }
    }
  }
  const H = new Float64Array(3);
  function point(o, at, c, ia, ib) {
    const first = at === 10, x = first ? c.x0 : c.x1, y = first ? c.y0 : c.y1, sep = first ? c.s0 : c.s1, e = H[0], inv = H[1], p = o + at;
    const nx = C[o], ny = C[o + 1], ma = C[o + 4], Ia = C[o + 5], mb = C[o + 6], Ib = C[o + 7];
    const rax = x - S[ia + 3], ray = y - S[ia + 4], rbx = x - S[ib + 3], rby = y - S[ib + 4];
    const an = rax * ny - ray * nx, bn = rbx * ny - rby * nx, sa = rax * nx + ray * ny, bt = rbx * nx + rby * ny;      // tangent = (-ny, nx)
    C[p] = rax; C[p + 1] = ray; C[p + 2] = rbx; C[p + 3] = rby;
    C[p + 4] = 1 / (ma + mb + Ia * an * an + Ib * bn * bn); C[p + 5] = 1 / (ma + mb + Ia * sa * sa + Ib * bt * bt);
    const vn = (S[ib] - S[ib + 2] * rby - S[ia] + S[ia + 2] * ray) * nx + (S[ib + 1] + S[ib + 2] * rbx - S[ia + 1] - S[ia + 2] * rax) * ny;
    C[p + 6] = vn < -BOUNCE ? -e * (vn - (S[ib + 10] - S[ia + 10]) * ny) : sep > 0 ? -sep * inv : 0;
    C[p + 7] = (first ? c.jn0 : c.jn1) * H[2]; C[p + 8] = (first ? c.jt0 : c.jt1) * H[2];
  }
  function solveContacts() {
    const s = S, c = C, ci = CI;
    for (let k = 0; k < cn; k++) {
      const o = k * CS, q = k * 4, ia = ci[q], ib = ci[q + 1], n = ci[q + 2], nx = c[o], ny = c[o + 1], mu = c[o + 2], run = c[o + 36], ma = c[o + 4], Ia = c[o + 5], mb = c[o + 6], Ib = c[o + 7];
      let ax = s[ia], ay = s[ia + 1], aw = s[ia + 2], bx = s[ib], by = s[ib + 1], bw = s[ib + 2];
      if (c[o + 34] > 0) {
        const m = c[o + 34] * c[o + 16 + 1], j = c[o + 35]; let l = j - (bw - aw) / (Ia + Ib || 1);
        l = l > m ? m : l < -m ? -m : l; c[o + 35] = l; aw -= Ia * (l - j); bw += Ib * (l - j);
      }
      for (let j = 0, p = o + 10; j < n; j++, p += 9) {
        const vt = (by + bw * c[p + 2] - ay - aw * c[p]) * nx - (bx - bw * c[p + 3] - ax + aw * c[p + 1]) * ny - run;
        const m = mu * c[p + 7], old = c[p + 8]; let l = old - c[p + 5] * vt; l = l > m ? m : l < -m ? -m : l; c[p + 8] = l;
        const d = l - old, jx = -ny * d, jy = nx * d;
        ax -= ma * jx; ay -= ma * jy; aw -= Ia * (c[p] * jy - c[p + 1] * jx); bx += mb * jx; by += mb * jy; bw += Ib * (c[p + 2] * jy - c[p + 3] * jx);
      }
      if (c[o + 3] === 0) {
        for (let j = 0, p = o + 10; j < n; j++, p += 9) {
          const vn = (bx - bw * c[p + 3] - ax + aw * c[p + 1]) * nx + (by + bw * c[p + 2] - ay - aw * c[p]) * ny;
          const old = c[p + 7]; let l = old - c[p + 4] * (vn - c[p + 6]); if (l < 0) l = 0; c[p + 7] = l;
          const d = l - old, jx = nx * d, jy = ny * d;
          ax -= ma * jx; ay -= ma * jy; aw -= Ia * (c[p] * jy - c[p + 1] * jx); bx += mb * jx; by += mb * jy; bw += Ib * (c[p + 2] * jy - c[p + 3] * jx);
        }
      } else {                                         // both points at once: the four cases of the little complementarity problem
        const p = o + 10, r = o + 19, a1 = c[p + 7], a2 = c[r + 7], k11 = c[o + 28], k12 = c[o + 29], k22 = c[o + 30];
        const v1 = (bx - bw * c[p + 3] - ax + aw * c[p + 1]) * nx + (by + bw * c[p + 2] - ay - aw * c[p]) * ny;
        const v2 = (bx - bw * c[r + 3] - ax + aw * c[r + 1]) * nx + (by + bw * c[r + 2] - ay - aw * c[r]) * ny;
        const b1 = v1 - c[p + 6] - (k11 * a1 + k12 * a2), b2 = v2 - c[r + 6] - (k12 * a1 + k22 * a2);
        let x1 = -(c[o + 31] * b1 + c[o + 32] * b2), x2 = -(c[o + 32] * b1 + c[o + 33] * b2);
        if (!(x1 >= 0 && x2 >= 0)) {
          x1 = -b1 / k11; x2 = 0;
          if (!(x1 >= 0 && k12 * x1 + b2 >= 0)) {
            x1 = 0; x2 = -b2 / k22;
            if (!(x2 >= 0 && k12 * x2 + b1 >= 0)) { if (b1 >= 0 && b2 >= 0) { x1 = 0; x2 = 0; } else { x1 = a1; x2 = a2; } }
          }
        }
        c[p + 7] = x1; c[r + 7] = x2;
        const d1 = x1 - a1, d2 = x2 - a2, jx = nx * (d1 + d2), jy = ny * (d1 + d2);
        ax -= ma * jx; ay -= ma * jy; bx += mb * jx; by += mb * jy;
        aw -= Ia * ((c[p] * ny - c[p + 1] * nx) * d1 + (c[r] * ny - c[r + 1] * nx) * d2);
        bw += Ib * ((c[p + 2] * ny - c[p + 3] * nx) * d1 + (c[r + 2] * ny - c[r + 3] * nx) * d2);
      }
      s[ia] = ax; s[ia + 1] = ay; s[ia + 2] = aw; s[ib] = bx; s[ib + 1] = by; s[ib + 2] = bw;
    }
  }

  /* -------------------------------------------------------------- contacts: position */
  function turn(i, d) { const a = S[i + 5] + d; S[i + 5] = a; S[i + 8] = Math.cos(a); S[i + 9] = Math.sin(a); }
  function solvePositions() {
    const s = S, p = P; let worst = 0;
    for (let k = 0; k < cn; k++) {
      const q = k * 4, o = k * PS, co = k * CS, ia = CI[q], ib = CI[q + 1], n = CI[q + 2], t = CI[q + 3], ma = C[co + 4], Ia = C[co + 5], mb = C[co + 6], Ib = C[co + 7];
      for (let j = 0; j < n; j++) {
        let nx, ny, x, y, sep;
        if (t === 0) {
          const ac = s[ia + 8], as = s[ia + 9], u = s[ia + 3] + ac * p[o + 2] - as * p[o + 3], v = s[ia + 4] + as * p[o + 2] + ac * p[o + 3];
          const bc = s[ib + 8], bs = s[ib + 9];
          nx = s[ib + 3] + bc * p[o + 4] - bs * p[o + 5] - u; ny = s[ib + 4] + bs * p[o + 4] + bc * p[o + 5] - v; const l = Math.sqrt(nx * nx + ny * ny);
          if (l > 1e-9) { nx /= l; ny /= l; } else { nx = 0; ny = -1; }
          sep = l - p[o + 8]; x = u + nx * l * 0.5; y = v + ny * l * 0.5;
        } else {
          const r = t === 1 ? ia : ib, w = t === 1 ? ib : ia, rc = s[r + 8], rs = s[r + 9], wc = s[w + 8], ws = s[w + 9], lx = p[o + 4 + 2 * j], ly = p[o + 5 + 2 * j];
          nx = rc * p[o] - rs * p[o + 1]; ny = rs * p[o] + rc * p[o + 1];
          x = s[w + 3] + wc * lx - ws * ly; y = s[w + 4] + ws * lx + wc * ly;
          sep = (x - s[r + 3] - rc * p[o + 2] + rs * p[o + 3]) * nx + (y - s[r + 4] - rs * p[o + 2] - rc * p[o + 3]) * ny - p[o + 8];
          if (t === 2) { nx = -nx; ny = -ny; }
        }
        if (sep < worst) worst = sep;
        let e = BAUM * (sep + SLOP); if (e >= 0) continue; if (e < -MAXCORR) e = -MAXCORR;
        const an = (x - s[ia + 3]) * ny - (y - s[ia + 4]) * nx, bn = (x - s[ib + 3]) * ny - (y - s[ib + 4]) * nx;
        const l = -e / (ma + mb + Ia * an * an + Ib * bn * bn);
        if (ma > 0) { s[ia + 3] -= ma * l * nx; s[ia + 4] -= ma * l * ny; if (Ia > 0) turn(ia, -Ia * an * l); }
        if (mb > 0) { s[ib + 3] += mb * l * nx; s[ib + 4] += mb * l * ny; if (Ib > 0) turn(ib, Ib * bn * l); }
      }
    }
    return worst > -3 * SLOP;
  }

  /* -------------------------------------------------------------- joints */
  // Inside a joint, A is the caller's b (or the world) and B the caller's a, so angles and speeds read "a relative to b".
  function addJoint(def = {}) {
    const type = def.type === 'rope' || def.type === 'weld' || def.type === 'pulley' ? def.type : 'hinge', line = type === 'rope' || type === 'pulley';
    const B = def.a && def.a !== G && def.a._cs ? def.a : null, A = def.b && def.b._cs ? def.b : G;
    if (!B) return null;
    if (moved(B)) refresh(B); if (A !== G && moved(A)) refresh(A);
    const x = num(def.x, B.x), y = num(def.y, B.y);
    const j = {
      id: nextId++, type, a: B, b: A === G ? null : A, A, B, alive: true, broken: false, collide: def.collide === undefined ? line : !!def.collide,
      min: num(def.min, -Infinity), max: num(def.max, Infinity), motorSpeed: num(def.motorSpeed, 0), maxTorque: num(def.maxTorque, def.motorSpeed ? Infinity : 0),
      length: 0.5, breakForce: num(def.breakForce, Infinity), angle: 0.5, force: 0.5, user: def.user === undefined ? null : def.user, ref: B.a - A.a,
      lax: 0.5, lay: 0.5, lbx: 0.5, lby: 0.5, jx: 0.5, jy: 0.5, jz: 0.5, jl: 0.5, ju: 0.5,
      rax: 0.5, ray: 0.5, rbx: 0.5, rby: 0.5, ux: 0.5, uy: 0.5, m: 0.5, c: 0.5, k: new Float64Array(6), ia: 0, ib: 0, on: false,
      xa: 0.5, ya: 0.5, xb: 0.5, yb: 0.5,                // rope, pulley: where the ends are
      wx: 0.5, wy: 0.5, wx2: 0.5, wy2: 0.5, ratio: Math.max(num(def.ratio, 1), 0.01), total: 0.5, lenA: 0.5, lenB: 0.5, atEnd: '', stopA: 0.5, stopB: 0.5,
      vx: 0.5, vy: 0.5, ma: 0.5, mb: 0.5, ca: 0.5, cb: 0.5,      // the direction of b's side; each side's own mass and how far past its stop it is
    };
    j.jx = j.jy = j.jz = j.jl = j.ju = 0; j.angle = 0; j.force = 0;
    const bx = line ? num(def.ax, x) : x, by = line ? num(def.ay, y) : y, ax = line ? num(def.bx, A.x) : x, ay = line ? num(def.by, A.y) : y;
    j.lax = A._cos * (ax - A._cx) + A._sin * (ay - A._cy); j.lay = -A._sin * (ax - A._cx) + A._cos * (ay - A._cy);
    j.lbx = B._cos * (bx - B._cx) + B._sin * (by - B._cy); j.lby = -B._sin * (bx - B._cx) + B._cos * (by - B._cy);
    j.length = num(def.length, Math.hypot(ax - bx, ay - by));
    j.xa = bx; j.ya = by; j.xb = ax; j.yb = ay;
    j.wx = num(def.wx, bx); j.wy = num(def.wy, by - 100); j.wx2 = num(def.wx2, ax); j.wy2 = num(def.wy2, ay - 100);
    j.lenA = Math.hypot(bx - j.wx, by - j.wy); j.lenB = Math.hypot(ax - j.wx2, ay - j.wy2); j.total = j.lenA + j.ratio * j.lenB;
    const stop = Math.max(num(def.stop, 22), 0); j.stopA = Math.min(stop, j.lenA); j.stopB = Math.min(stop, j.lenB); j.vx = j.vy = j.ma = j.mb = j.ca = j.cb = 0;
    joints.push(j); B._js.push(j); if (A !== G) A._js.push(j);
    wake(B); if (A !== G) wake(A);
    return j;
  }
  function removeJoint(j) {
    if (!j || !j.alive) return;
    j.alive = false; wake(j.B); if (j.A !== G) wake(j.A);
    let i = joints.indexOf(j); if (i >= 0) joints.splice(i, 1);
    i = j.B._js.indexOf(j); if (i >= 0) j.B._js.splice(i, 1);
    i = j.A._js.indexOf(j); if (i >= 0) j.A._js.splice(i, 1);
  }
  // k: the 3x3 symmetric matrix [xx xy yy xz yz zz] of a point and an angle held together
  function matrix(j, ma, mb, Ia, Ib) {
    const k = j.k;
    k[0] = ma + mb + j.ray * j.ray * Ia + j.rby * j.rby * Ib; k[1] = -j.ray * j.rax * Ia - j.rby * j.rbx * Ib; k[2] = ma + mb + j.rax * j.rax * Ia + j.rbx * j.rbx * Ib;
    k[3] = -j.ray * Ia - j.rby * Ib; k[4] = j.rax * Ia + j.rbx * Ib; k[5] = Ia + Ib;
  }
  const Z = new Float64Array(3);                       // answers of solve2 and solve3
  function solve2(k, x, y) { let d = k[0] * k[2] - k[1] * k[1]; d = d !== 0 ? 1 / d : 0; Z[0] = d * (k[2] * x - k[1] * y); Z[1] = d * (k[0] * y - k[1] * x); }
  function solve3(k, x, y, z) {
    if (k[5] === 0) { solve2(k, x, y); Z[2] = 0; return; }
    const a = k[0], b = k[1], c = k[3], d = k[2], e = k[4], f = k[5];
    const A = d * f - e * e, B = c * e - b * f, D = b * e - c * d; let t = a * A + b * B + c * D; t = t !== 0 ? 1 / t : 0;
    const E = a * f - c * c, F = b * c - a * e, H = a * d - b * b;
    Z[0] = t * (A * x + B * y + D * z); Z[1] = t * (B * x + E * y + F * z); Z[2] = t * (D * x + F * y + H * z);
  }
  function arms(j) {
    const ia = j.ia, ib = j.ib, ac = S[ia + 8], as = S[ia + 9], bc = S[ib + 8], bs = S[ib + 9];
    j.rax = ac * j.lax - as * j.lay; j.ray = as * j.lax + ac * j.lay; j.rbx = bc * j.lbx - bs * j.lby; j.rby = bs * j.lbx + bc * j.lby;
  }
  function push(j, x, y, z) {
    const ia = j.ia, ib = j.ib, ma = S[ia + 6], mb = S[ib + 6], Ia = S[ia + 7], Ib = S[ib + 7];
    S[ia] -= ma * x; S[ia + 1] -= ma * y; S[ia + 2] -= Ia * (j.rax * y - j.ray * x + z);
    S[ib] += mb * x; S[ib + 1] += mb * y; S[ib + 2] += Ib * (j.rbx * y - j.rby * x + z);
  }
  // A pulley pulls three ways: the whole rope (jl), and a stop for each side, which is a rope of its own: a may not run out so far that b's
  // end would be in its wheel (jz), and the other way about (ju). All three only pull (<= 0). And the wheels are solid: an end that flies up on a slack
  // rope stops at `stop` (jx for a, jy for b, both >= 0).
  function haul(j, p, q) {                             // p along a's rope, q along b's
    const ia = j.ia, ib = j.ib, x = p * j.ux, y = p * j.uy, u = q * j.vx, v = q * j.vy;
    S[ib] += S[ib + 6] * x; S[ib + 1] += S[ib + 6] * y; S[ib + 2] += S[ib + 7] * (j.rbx * y - j.rby * x);
    S[ia] += S[ia + 6] * u; S[ia + 1] += S[ia + 6] * v; S[ia + 2] += S[ia + 7] * (j.rax * v - j.ray * u);
  }
  function measure(j) {                                // directions, lengths, masses, from the arms
    const ia = j.ia, ib = j.ib; j.xa = S[ib + 3] + j.rbx; j.ya = S[ib + 4] + j.rby; j.xb = S[ia + 3] + j.rax; j.yb = S[ia + 4] + j.ray;
    let x = j.xa - j.wx, y = j.ya - j.wy, l = Math.sqrt(x * x + y * y); j.lenA = l; if (l < 1e-3) { x = 0; y = 0; } else { x /= l; y /= l; } j.ux = x; j.uy = y;
    let c = j.rbx * y - j.rby * x; const ka = S[ib + 6] + S[ib + 7] * c * c;
    x = j.xb - j.wx2; y = j.yb - j.wy2; l = Math.sqrt(x * x + y * y); j.lenB = l; if (l < 1e-3) { x = 0; y = 0; } else { x /= l; y /= l; } j.vx = x; j.vy = y;
    c = j.rax * y - j.ray * x; const kb = S[ia + 6] + S[ia + 7] * c * c, k = ka + j.ratio * j.ratio * kb;
    j.m = k > 0 ? 1 / k : 0; j.ma = ka > 0 ? 1 / ka : 0; j.mb = kb > 0 ? 1 / kb : 0;
    j.c = j.lenA + j.ratio * j.lenB - j.total; j.ca = j.lenA - (j.total - j.ratio * j.stopB); j.cb = j.lenB - (j.total - j.stopA) / j.ratio;
  }
  function solvePulley(j, inv) {
    const ia = j.ia, ib = j.ib, r = j.ratio;
    let va = j.ux * (S[ib] - S[ib + 2] * j.rby) + j.uy * (S[ib + 1] + S[ib + 2] * j.rbx), vb = j.vx * (S[ia] - S[ia + 2] * j.ray) + j.vy * (S[ia + 1] + S[ia + 2] * j.rax);
    let old = j.jl, d = j.jl = Math.min(0, old - j.m * (va + r * vb + (j.c < 0 ? j.c * inv : 0))); d -= old; if (d !== 0) haul(j, d, r * d);
    if (j.ma > 0 && (j.jz < 0 || j.ca > -MAXV / 60)) {
      va = j.ux * (S[ib] - S[ib + 2] * j.rby) + j.uy * (S[ib + 1] + S[ib + 2] * j.rbx);
      old = j.jz; d = j.jz = Math.min(0, old - j.ma * (va + (j.ca < 0 ? j.ca * inv : 0))); d -= old; if (d !== 0) haul(j, d, 0);
    }
    if (j.mb > 0 && (j.ju < 0 || j.cb > -MAXV / 60)) {
      vb = j.vx * (S[ia] - S[ia + 2] * j.ray) + j.vy * (S[ia + 1] + S[ia + 2] * j.rax);
      old = j.ju; d = j.ju = Math.min(0, old - j.mb * (vb + (j.cb < 0 ? j.cb * inv : 0))); d -= old; if (d !== 0) haul(j, 0, d);
    }
    const sa = j.lenA - j.stopA, sb = j.lenB - j.stopB;
    if (j.ma > 0 && (j.jx > 0 || sa < MAXV / 60)) {
      va = j.ux * (S[ib] - S[ib + 2] * j.rby) + j.uy * (S[ib + 1] + S[ib + 2] * j.rbx);
      old = j.jx; d = j.jx = Math.max(0, old - j.ma * (va + (sa > 0 ? sa * inv : 0))); d -= old; if (d !== 0) haul(j, d, 0);
    }
    if (j.mb > 0 && (j.jy > 0 || sb < MAXV / 60)) {
      vb = j.vx * (S[ia] - S[ia + 2] * j.ray) + j.vy * (S[ia + 1] + S[ia + 2] * j.rax);
      old = j.jy; d = j.jy = Math.max(0, old - j.mb * (vb + (sb > 0 ? sb * inv : 0))); d -= old; if (d !== 0) haul(j, 0, d);
    }
  }
  function placePulley(j) {
    let ok = true;
    for (let i = 0; i < 3; i++) {
      if (i > 0) arms(j);
      measure(j);
      const c = Math.min(MAXCORR, i === 0 ? j.c : i === 1 ? j.ca : j.cb), m = i === 0 ? j.m : i === 1 ? j.ma : j.mb;
      if (c <= 0 || m === 0) continue;
      if (c > SLOP) ok = false;
      const p = i === 2 ? 0 : -c * m, q = i === 1 ? 0 : i === 0 ? -c * m * j.ratio : -c * m, ia = j.ia, ib = j.ib, x = p * j.ux, y = p * j.uy, u = q * j.vx, v = q * j.vy;
      if (p !== 0) { S[ib + 3] += S[ib + 6] * x; S[ib + 4] += S[ib + 6] * y; turn(ib, S[ib + 7] * (j.rbx * y - j.rby * x)); }
      if (q !== 0) { S[ia + 3] += S[ia + 6] * u; S[ia + 4] += S[ia + 6] * v; turn(ia, S[ia + 7] * (j.rax * v - j.ray * u)); }
    }
    return ok;
  }
  function prepareJoints(ratio) {
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i], ia = j.ia = j.A._slot * SS, ib = j.ib = j.B._slot * SS, ma = S[ia + 6], mb = S[ib + 6], Ia = S[ia + 7], Ib = S[ib + 7];
      j.on = ma + mb + Ia + Ib > 0; if (!j.on) continue;
      arms(j);
      if (j.type === 'pulley') { measure(j); j.jl *= ratio; j.jz *= ratio; j.ju *= ratio; j.jx *= ratio; j.jy *= ratio; haul(j, j.jl + j.jz + j.jx, j.ratio * j.jl + j.ju + j.jy); continue; }
      if (j.type === 'rope') {
        let x = S[ib + 3] + j.rbx - S[ia + 3] - j.rax, y = S[ib + 4] + j.rby - S[ia + 4] - j.ray; const l = Math.sqrt(x * x + y * y);
        if (l < 1e-3) { x = 0; y = 0; } else { x /= l; y /= l; }
        j.ux = x; j.uy = y; j.c = l - j.length;
        const ca = j.rax * y - j.ray * x, cb = j.rbx * y - j.rby * x, k = ma + mb + Ia * ca * ca + Ib * cb * cb; j.m = k > 0 ? 1 / k : 0;
        j.jl *= ratio; push(j, j.jl * x, j.jl * y, 0); continue;
      }
      matrix(j, ma, mb, Ia, Ib);
      j.jx *= ratio; j.jy *= ratio; j.jz *= ratio; j.jl *= ratio; j.ju *= ratio;
      if (j.type === 'hinge') {
        j.angle = S[ib + 5] - S[ia + 5] - j.ref; j.m = Ia + Ib > 0 ? 1 / (Ia + Ib) : 0;
        if (j.maxTorque === 0) j.jz = 0;
        push(j, j.jx, j.jy, j.jz + j.jl - j.ju);
      } else push(j, j.jx, j.jy, j.jz);
    }
  }
  function solveJoints(dt) {
    const inv = 1 / dt;
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i]; if (!j.on) continue;
      const ia = j.ia, ib = j.ib;
      if (j.type === 'pulley') { solvePulley(j, inv); continue; }
      if (j.type === 'rope') {
        let v = j.ux * (S[ib] - S[ib + 2] * j.rby - S[ia] + S[ia + 2] * j.ray) + j.uy * (S[ib + 1] + S[ib + 2] * j.rbx - S[ia + 1] - S[ia + 2] * j.rax);
        if (j.c < 0) v += j.c * inv;
        const old = j.jl; j.jl = Math.min(0, old - j.m * v); const d = j.jl - old; push(j, d * j.ux, d * j.uy, 0); continue;
      }
      if (j.type === 'hinge') {
        if (j.maxTorque > 0) {
          const m = j.maxTorque * dt, old = j.jz; let l = old - j.m * (S[ib + 2] - S[ia + 2] - j.motorSpeed); l = l > m ? m : l < -m ? -m : l; j.jz = l; push2(j, l - old);
        }
        if (j.min > -Infinity) {
          const c = j.angle - j.min, old = j.jl, l = Math.max(0, old - j.m * (S[ib + 2] - S[ia + 2] + (c > 0 ? c * inv : 0))); j.jl = l; push2(j, l - old);
        }
        if (j.max < Infinity) {
          const c = j.max - j.angle, old = j.ju, l = Math.max(0, old - j.m * (S[ia + 2] - S[ib + 2] + (c > 0 ? c * inv : 0))); j.ju = l; push2(j, old - l);
        }
      }
      const vx = S[ib] - S[ib + 2] * j.rby - S[ia] + S[ia + 2] * j.ray, vy = S[ib + 1] + S[ib + 2] * j.rbx - S[ia + 1] - S[ia + 2] * j.rax;
      if (j.type === 'hinge') { solve2(j.k, -vx, -vy); Z[2] = 0; } else { solve3(j.k, -vx, -vy, S[ia + 2] - S[ib + 2]); j.jz += Z[2]; }
      j.jx += Z[0]; j.jy += Z[1]; push(j, Z[0], Z[1], Z[2]);
    }
  }
  function push2(j, z) { S[j.ia + 2] -= S[j.ia + 7] * z; S[j.ib + 2] += S[j.ib + 7] * z; }
  function shove(j, x, y, z) {
    const ia = j.ia, ib = j.ib, ma = S[ia + 6], mb = S[ib + 6], Ia = S[ia + 7], Ib = S[ib + 7];
    if (ma + Ia > 0) { S[ia + 3] -= ma * x; S[ia + 4] -= ma * y; turn(ia, -Ia * (j.rax * y - j.ray * x + z)); }
    if (mb + Ib > 0) { S[ib + 3] += mb * x; S[ib + 4] += mb * y; turn(ib, Ib * (j.rbx * y - j.rby * x + z)); }
  }
  function jointPositions() {
    let ok = true;
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i]; if (!j.on) continue;
      const ia = j.ia, ib = j.ib;
      if (j.type === 'hinge' && (j.min > -Infinity || j.max < Infinity)) {
        const a = S[ib + 5] - S[ia + 5] - j.ref; let c = 0;
        if (a < j.min) c = a - j.min; else if (a > j.max) c = a - j.max;
        if (c !== 0) { if (Math.abs(c) > ANG_SLOP) ok = false; j.rax = j.ray = j.rbx = j.rby = 0; shove(j, 0, 0, -j.m * (c > 0.2 ? 0.2 : c < -0.2 ? -0.2 : c)); }
      }
      arms(j);
      if (j.type === 'pulley') { if (!placePulley(j)) ok = false; continue; }
      const x = S[ib + 3] + j.rbx - S[ia + 3] - j.rax, y = S[ib + 4] + j.rby - S[ia + 4] - j.ray;
      if (j.type === 'rope') {
        const l = Math.sqrt(x * x + y * y), c = Math.min(MAXCORR, l - j.length);
        if (c <= 0 || l < 1e-3) continue;
        if (c > SLOP) ok = false;
        const ux = x / l, uy = y / l, ca = j.rax * uy - j.ray * ux, cb = j.rbx * uy - j.rby * ux, k = S[ia + 6] + S[ib + 6] + S[ia + 7] * ca * ca + S[ib + 7] * cb * cb;
        if (k > 0) shove(j, -c / k * ux, -c / k * uy, 0);
        continue;
      }
      matrix(j, S[ia + 6], S[ib + 6], S[ia + 7], S[ib + 7]);
      if (x * x + y * y > SLOP * SLOP) ok = false;
      if (j.type === 'hinge') { solve2(j.k, -x, -y); shove(j, Z[0], Z[1], 0); }
      else { const a = S[ib + 5] - S[ia + 5] - j.ref; if (Math.abs(a) > ANG_SLOP) ok = false; solve3(j.k, -x, -y, -a); shove(j, Z[0], Z[1], Z[2]); }
    }
    return ok;
  }

  /* -------------------------------------------------------------- fast bodies */
  let en = 0, er = 0;
  /** When does `b`, shrunk by k, first come within `skin` of shape E on its way through this step? 2 = never, -1 = it starts inside. */
  function impact(b, k, skin) {                        // (b is a piece; the body it belongs to does the moving)
    const own = b._own, whole = own === b, ox = b._ox, oy = b._oy, q = own._slot, x0 = S0[q * 3], y0 = S0[q * 3 + 1], a0 = S0[q * 3 + 2], o = q * SS, dx = S[o + 3] - x0, dy = S[o + 4] - y0, da = S[o + 5] - a0;
    const n = b._n || 1, r = b._n === 0 ? b.r * k : 0, spin = whole ? (b._n === 0 ? 0 : Math.abs(da) * b._R) : Math.abs(da) * (Math.sqrt(ox * ox + oy * oy) + b._R); let t = 0;
    for (let i = 0; i < 24; i++) {
      let x = x0 + dx * t, y = y0 + dy * t;
      if (!whole) { const c = Math.cos(a0 + da * t), s = Math.sin(a0 + da * t); x += c * ox - s * oy; y += s * ox + c * oy; }
      if (b._n === 0) { DX[0] = x; DY[0] = y; } else {
        const c = Math.cos(a0 + da * t) * k, s = Math.sin(a0 + da * t) * k;
        for (let v = 0; v < n; v++) { DX[v] = x + c * b._vx[v] - s * b._vy[v]; DY[v] = y + s * b._vx[v] + c * b._vy[v]; }
      }
      const d = distance(n, en) - r - er - skin;
      if (d < 0.02) return i === 0 ? -1 : t;
      const close = dx * M[DNX] + dy * M[DNY] + spin;
      if (close <= 1e-9) return 2;
      t += (d - 0.01) / close;
      if (t >= 1) return 2;
    }
    return t;
  }
  function stopAt(b, moving, known) {
    const core = impact(b, b._n === 0 ? 0.85 : 0.8, 0);
    if (core === 2) return 2;
    if (core === -1) return moving && !known ? 0 : 2;
    const t = impact(b, 1 - 0.15 / b._in, 0);
    return t >= 0 && t <= core ? t : core;
  }
  function touchingNow(a, b) { for (let i = 0; i < a._cs.length; i++) { const c = a._cs[i]; if (c.n > 0 && (c.A === b || c.B === b)) return true; } return false; }
  const ONE = [null];                                  // the pieces of a plain body: itself
  function lay(f, p) {                                 // piece f of the body in slot offset p, as it stands now, becomes shape E
    const c = S[p + 8], s = S[p + 9], ex = S[p + 3] + c * f._ox - s * f._oy, ey = S[p + 4] + s * f._ox + c * f._oy;
    if (f._n === 0) { en = 1; er = f.r; EX[0] = ex; EY[0] = ey; return; }
    en = f._n; er = 0;
    for (let v = 0; v < en; v++) { EX[v] = ex + c * f._vx[v] - s * f._vy[v]; EY[v] = ey + s * f._vx[v] + c * f._vy[v]; }
  }
  function sweep() {
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]; if (!b._dyn || b.asleep || b.sensor) continue;
      const q = b._slot, o = q * SS, x0 = S0[q * 3], y0 = S0[q * 3 + 1], dx = S[o + 3] - x0, dy = S[o + 4] - y0, da = S[o + 5] - S0[q * 3 + 2];
      const go = Math.sqrt(dx * dx + dy * dy) + (b._n === 0 && b._ps === null ? 0 : Math.abs(da) * b._R);
      if (go < b._in * (b.bullet ? 0.15 : 0.4)) continue;
      const R = b._R, ax = (dx < 0 ? x0 + dx : x0) - R, bx = (dx < 0 ? x0 : x0 + dx) + R, ay = (dy < 0 ? y0 + dy : y0) - R, by = (dy < 0 ? y0 : y0 + dy) + R;
      let best = 2, ps = b._ps; if (ps === null) { ps = ONE; ONE[0] = b; }
      for (let k = 0; k < bodies.length; k++) {
        const e = bodies[k];
        if (e === b || e.sensor || (e._dyn && !b.bullet) || (b.cat & e.mask) === 0 || (e.cat & b.mask) === 0) continue;
        const p = e._slot * SS, ex = S[p + 3], ey = S[p + 4], er2 = e._R;
        if (ex - er2 > bx || ex + er2 < ax || ey - er2 > by || ey + er2 < ay) continue;
        if (b._js.length !== 0 && tied(b, e)) continue;
        const mv = e._dyn || e._kin, known = mv && touchingNow(b, e), es = e._ps, m = es === null ? 1 : es.length;
        for (let h = 0; h < m; h++) { lay(es === null ? e : es[h], p); for (let i = 0; i < ps.length; i++) { const t = stopAt(ps[i], mv, known); if (t < best) best = t; } }
      }
      en = 2; er = 0;
      for (let k = 0; k < chains.length; k++) {
        const ch = chains[k], all = ch._all, gb = ch._gb, bb = ch._bb, N = ch._n;
        if (all[0] > bx || all[2] < ax || all[1] > by || all[3] < ay || (b.cat & ch.mask) === 0 || (ch.cat & b.mask) === 0) continue;
        for (let g = 0; g < gb.length; g += 4) {
          if (gb[g] > bx || gb[g + 2] < ax || gb[g + 1] > by || gb[g + 3] < ay) continue;
          const e = g * 2 + 8 < N ? g * 2 + 8 : N;
          for (let s = g * 2; s < e; s++) {
            const z = s * 4; if (bb[z] > bx || bb[z + 2] < ax || bb[z + 1] > by || bb[z + 3] < ay) continue;
            const w = s + 1 < ch._m ? s + 1 : 0; EX[0] = ch._x[s]; EY[0] = ch._y[s]; EX[1] = ch._x[w]; EY[1] = ch._y[w];
            if (ch.oneSided && dx * ch._nx[s] + dy * ch._ny[s] > 0 && b._n === 0 && b._ps === null) continue;
            for (let i = 0; i < ps.length; i++) { const t = stopAt(ps[i], false, false); if (t < best) best = t; }
          }
        }
      }
      if (best <= 1) { S[o + 1] -= S[o + 10] * (1 - best); S[o + 3] = x0 + dx * best; S[o + 4] = y0 + dy * best; S[o + 5] = S0[q * 3 + 2] + da * best; S[o + 8] = Math.cos(S[o + 5]); S[o + 9] = Math.sin(S[o + 5]); }
    }
  }

  /* -------------------------------------------------------------- the step */
  function step(dt) {
    if (!(dt > 0)) return;
    const t0 = now(), nb = bodies.length;
    stamp++;
    for (let i = 0; i < nb; i++) {
      const b = bodies[i], m = moved(b); if (m) refresh(b);
      if (b.surface !== b._surf) { if (b.surface !== b.surface) b.surface = 0; b._surf = b.surface; if (!b._dyn) wake(b); }
      if (b._dyn) { if (b.asleep && (m || b.vx !== 0 || b.vy !== 0 || b.av !== 0)) wake(b); b._act = !b.asleep; }
      else if (b._kin) { const go = b.vx !== 0 || b.vy !== 0 || b.av !== 0; b._act = go || m || b._fresh; }
      else { if (m) wake(b); b._act = m || b._fresh; }
    }
    // wake() above may have reached bodies already passed over
    for (let i = 0; i < nb; i++) { const b = bodies[i]; if (b._dyn) b._act = !b.asleep; b._fresh = false; b._slot = i + 1; b._rep = -1; }
    findPairs();
    collide();
    for (let i = 0; i < cons.length; i++) {            // something awake has touched something asleep
      const c = cons[i]; if (c.n === 0 || c.sensor || c.mark !== stamp || !(c.A._dyn && c.A.asleep) && !(c.B._dyn && c.B.asleep)) continue;
      if (!(c.s0 <= 0 || (c.n === 2 && c.s1 <= 0) || meeting(c, dt))) continue;
      if (c.A._dyn && c.A.asleep) wakeLater(c.A); if (c.B._dyn && c.B.asleep) wakeLater(c.B);
    }
    for (let i = 0; i < joints.length; i++) {          // or moves something a sleeper is tied to
      const j = joints[i];
      if (j.B._dyn && j.B.asleep && j.A !== G && (j.A._dyn ? !j.A.asleep : j.A._act)) wakeLater(j.B); if (j.A._dyn && j.A.asleep && (j.B._dyn ? !j.B.asleep : j.B._act)) wakeLater(j.A);
    }

    grow(nb, cons.length);
    S.fill(0, 0, SS); S[8] = 1;
    const g = phys.gravity, calm = phys.calm > 0 ? 1 / (1 + dt * phys.calm) : 1;
    let awake = 0;
    for (let i = 0; i < nb; i++) {
      const b = bodies[i], o = (i + 1) * SS, q = (i + 1) * 3, on = b._dyn && !b.asleep;
      if (on) {
        awake++;
        let vx = b.vx, vy = b.vy + g * b.gravityScale * dt, w = b.av;
        if (b.linearDamping > 0) { const k = 1 / (1 + dt * b.linearDamping); vx *= k; vy *= k; }
        if (b.angularDamping > 0) w *= 1 / (1 + dt * b.angularDamping);
        if (calm !== 1) { vx *= calm; vy *= calm; w *= calm; }
        const v2 = vx * vx + vy * vy; if (v2 > MAXV * MAXV) { const k = MAXV / Math.sqrt(v2); vx *= k; vy *= k; }
        S[o] = vx; S[o + 1] = vy; S[o + 2] = b.fixedRotation ? 0 : w; S[o + 6] = b.invMass; S[o + 7] = b.fixedRotation ? 0 : b.invInertia; S[o + 10] = g * b.gravityScale * dt;
      } else { const k = b._kin; S[o] = k ? b.vx : 0; S[o + 1] = k ? b.vy : 0; S[o + 2] = k ? b.av : 0; S[o + 6] = 0; S[o + 7] = 0; S[o + 10] = 0; }
      S0[q] = S[o + 3] = b._cx; S0[q + 1] = S[o + 4] = b._cy; S0[q + 2] = S[o + 5] = b.a; S[o + 8] = b._cos; S[o + 9] = b._sin;
    }
    const ratio = lastDt > 0 ? dt / lastDt : 1; lastDt = dt;
    prepare(dt, ratio);
    prepareJoints(ratio);
    for (let i = 0; i < phys.iterations; i++) { if (joints.length) solveJoints(dt); solveContacts(); }
    for (let k = 0; k < cn; k++) {
      const c = cc[k], o = k * CS; c.jn0 = C[o + 17]; c.jt0 = C[o + 18]; if (c.n === 2) { c.jn1 = C[o + 26]; c.jt1 = C[o + 27]; } c.jr = C[o + 35]; cc[k] = null;
    }
    for (let i = 1; i <= nb; i++) {
      const o = i * SS, w = S[o + 2];
      if (S[o] === 0 && S[o + 1] === 0 && w === 0) continue;
      S[o + 3] += S[o] * dt; S[o + 4] += S[o + 1] * dt;
      if (w !== 0) turn(o, Math.max(-1.5, Math.min(1.5, w * dt)));
    }
    for (let i = 0; i < phys.positionIterations; i++) { const a = solvePositions(), b = joints.length ? jointPositions() : true; if (a && b) break; }
    sweep();
    for (let i = 0; i < nb; i++) {
      const b = bodies[i], o = (i + 1) * SS;
      if (b._dyn ? b.asleep : !b._kin) continue;
      if (b._dyn) { b.vx = S[o]; b.vy = S[o + 1]; b.av = S[o + 2]; } else if (b.vx === 0 && b.vy === 0 && b.av === 0) continue;
      b.a = S[o + 5]; const c = S[o + 8], s = S[o + 9];
      b.x = S[o + 3] - c * b._lx + s * b._ly; b.y = S[o + 4] - s * b._lx - c * b._ly;
      refresh(b);
    }
    report();
    const inv = 1 / dt;
    for (let i = joints.length - 1; i >= 0; i--) {
      const j = joints[i]; if (!j.on) continue;
      if (j.type === 'rope') { arms(j); j.xa = S[j.ib + 3] + j.rbx; j.ya = S[j.ib + 4] + j.rby; j.xb = S[j.ia + 3] + j.rax; j.yb = S[j.ia + 4] + j.ray; }
      else if (j.type === 'pulley') { arms(j); measure(j); j.atEnd = j.lenB <= j.stopB + 1 ? 'b' : j.lenA <= j.stopA + 1 ? 'a' : ''; }
      j.force = (j.type === 'rope' ? -j.jl : j.type === 'pulley' ? Math.max(-j.jl - j.jz, -j.ratio * j.jl - j.ju) : Math.sqrt(j.jx * j.jx + j.jy * j.jy)) * inv;
      if (j.type === 'hinge') j.angle = j.B.a - j.A.a - j.ref;
      if (j.force > j.breakForce) { j.broken = true; removeJoint(j); }
    }
    if (phys.sleep) settle(dt);
    for (let i = cons.length - 1; i >= 0; i--) if (!cons[i].live) kill(i);
    const st = phys.stats; st.bodies = nb; st.awake = awake; st.contacts = phys.contactN; st.ms = now() - t0;
  }
  /** Will the bodies of a contact that is still a hair open close it in this step? (Otherwise the sleeper would take the blow as if it were a wall.) */
  function meeting(c, dt) {
    const A = c.A, B = c.B, nx = c.nx, ny = c.ny, vx = B.vx - A.vx, vy = B.vy - A.vy;
    if (c.s0 + ((vx - B.av * (c.y0 - B._cy) + A.av * (c.y0 - A._cy)) * nx + (vy + B.av * (c.x0 - B._cx) - A.av * (c.x0 - A._cx)) * ny) * dt < 0) return true;
    return c.n === 2 && c.s1 + ((vx - B.av * (c.y1 - B._cy) + A.av * (c.y1 - A._cy)) * nx + (vy + B.av * (c.x1 - B._cx) - A.av * (c.x1 - A._cx)) * ny) * dt < 0;
  }
  function wakeLater(b) { const act = b._act; wake(b); b._act = act; }

  function report() {
    const out = phys.contacts; let n = 0;
    for (let i = 0; i < cons.length; i++) {
      const c = cons[i], A = c.A, B = c.B;
      if (c.n === 0) { c.touching = false; c.began = false; continue; }
      const solved = c.ci >= 0, jn = solved ? c.jn0 + (c.n === 2 ? c.jn1 : 0) : 0;
      if (c.mark === stamp) c.touching = c.s0 <= 0 || (c.n === 2 && c.s1 <= 0) || jn > 0;
      if (!c.touching || !(c.sensor || solved || c.mark === stamp)) { c.began = false; continue; }
      let began = !c.was;
      const ch = c.chain;
      if (began && ch !== null) {                       // only passed from one segment to the next?
        const l = B._cs; for (let k = 0; k < l.length; k++) { const d = l[k]; if (d.chain === ch && d.was && d.ox * c.nx + d.oy * c.ny > 0.9) { began = false; break; } }
      }
      if (began && (A._ps !== null || B._ps !== null)) {      // or from one piece of a compound to the next?
        const l = B._cs; for (let k = 0; k < l.length; k++) { const d = l[k]; if (d !== c && d.A === A && d.B === B && d.chain === ch && (d.was ? d.ox * c.nx + d.oy * c.ny > 0.9 : d.began && d.nx * c.nx + d.ny * c.ny > 0.9)) { began = false; break; } }
      }
      c.began = began;
      const second = c.n === 2 && c.jn1 > c.jn0, x = second ? c.x1 : c.x0, y = second ? c.y1 : c.y0;
      if (ch !== null) {
        let k = B._rep, hit = false;
        while (k >= 0) {
          const r = out[k];
          if (r.b === ch && r.nx * -c.nx + r.ny * -c.ny > 0.9) {
            if (jn > r._top) { r._top = jn; r.x = x; r.y = y; r.nx = -c.nx; r.ny = -c.ny; }
            r.impulse += jn; if (began && !r.began) { r.began = true; r.speed = c.speed; } else if (began && c.speed > r.speed) r.speed = c.speed;
            hit = true; break;
          }
          k = r._next;
        }
        if (hit) continue;
      }
      if (n >= out.length) out.push({ a: null, b: null, x: 0.5, y: 0.5, nx: 0.5, ny: 0.5, impulse: 0.5, began: false, speed: 0.5, sensor: false, _top: 0.5, _next: -1 });
      const r = out[n], f = ch !== null ? -1 : 1;
      r.a = ch !== null ? B : A; r.b = ch !== null ? ch : B; r.x = x; r.y = y; r.nx = c.nx * f; r.ny = c.ny * f;
      r.impulse = c.sensor ? 0 : jn; r.began = began; r.speed = c.speed; r.sensor = c.sensor; r._top = jn; r._next = -1;
      if (ch !== null) { r._next = B._rep; B._rep = n; }
      n++;
    }
    phys.contactN = n;
  }

  /* -------------------------------------------------------------- sleep */
  function find(i) { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; }
  function settle(dt) {
    const nb = bodies.length, k = phys.calm > 0 ? 1 + 2 * phys.calm : 1, V2 = SLEEP_V2 * k * k, W = SLEEP_W * k;
    for (let i = 0; i < nb; i++) {
      const b = bodies[i]; root[i + 1] = i + 1; quiet[i + 1] = Infinity;
      if (!b._dyn || b.asleep) continue;
      if (!b.canSleep || b.vx * b.vx + b.vy * b.vy > V2 || b.av > W || b.av < -W) b._still = 0; else b._still += dt;
    }
    for (let i = 0; i < cons.length; i++) {
      const c = cons[i]; if (!c.touching || c.sensor || c.chain !== null) continue;
      const A = c.A, B = c.B;
      if (A._dyn && B._dyn) { if (!A.asleep && !B.asleep) join(A._slot, B._slot); }
      else { const k = A._dyn ? B : A, d = A._dyn ? A : B; if ((k._kin && (k.vx !== 0 || k.vy !== 0 || k.av !== 0)) || (k.surface !== 0 && d.vx * d.vx + d.vy * d.vy > 0.25)) d._still = 0; }
    }
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i];
      if (j.A._dyn && j.B._dyn) join(j.A._slot, j.B._slot);
      else { const k = j.A._dyn ? j.B : j.A, d = j.A._dyn ? j.A : j.B; if (k._kin && (k.vx !== 0 || k.vy !== 0 || k.av !== 0)) d._still = 0; }
    }
    for (let i = 0; i < nb; i++) { const b = bodies[i]; if (b._dyn && !b.asleep) { const r = find(i + 1); if (b._still < quiet[r]) quiet[r] = b._still; } }
    for (let i = 0; i < nb; i++) { const b = bodies[i]; if (b._dyn && !b.asleep && quiet[find(i + 1)] >= SLEEP_T) doze(b); }
  }
  function join(a, b) { a = find(a); b = find(b); if (a < b) root[b] = a; else root[a] = b; }

  /* -------------------------------------------------------------- questions */
  function query(x0, y0, x1, y1, out = []) {
    if (x0 > x1) { const t = x0; x0 = x1; x1 = t; } if (y0 > y1) { const t = y0; y0 = y1; y1 = t; }
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]; if (moved(b)) { wake(b); refresh(b); b._fresh = true; }
      if (b._x0 + MARGIN <= x1 && b._x1 - MARGIN >= x0 && b._y0 + MARGIN <= y1 && b._y1 - MARGIN >= y0) out.push(b);
    }
    return out;
  }
  function inside(b, x, y) {
    if (b._ps !== null) { for (let i = 0; i < b._ps.length; i++) if (inside(b._ps[i], x, y)) return true; return false; }
    if (b._n === 0) { x -= b._cx; y -= b._cy; return x * x + y * y <= b.r * b.r; }
    for (let i = 0; i < b._n; i++) if (b._wnx[i] * (x - b._wx[i]) + b._wny[i] * (y - b._wy[i]) > 0) return false;
    return true;
  }
  function pointBody(x, y) {
    for (let i = bodies.length - 1; i >= 0; i--) { const b = bodies[i]; if (b.sensor) continue; if (moved(b)) { wake(b); refresh(b); b._fresh = true; } if (inside(b, x, y)) return b; }
    return null;
  }
  /** Sensors are ignored, and so is a body the ray starts inside. */
  function raycast(x0, y0, x1, y1, mask = 0xffff) {
    const dx = x1 - x0, dy = y1 - y0; let best = 1, hit = null, chain = null, nx = 0, ny = 0;
    const lx = Math.min(x0, x1), hx = Math.max(x0, x1), ly = Math.min(y0, y1), hy = Math.max(y0, y1);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]; if (b.sensor || (b.cat & mask) === 0) continue;
      if (moved(b)) { wake(b); refresh(b); b._fresh = true; }
      if (b._x0 > hx || b._x1 < lx || b._y0 > hy || b._y1 < ly) continue;
      if (b._ps !== null && inside(b, x0, y0)) continue;
      for (let i = 0, ps = b._ps, m = ps === null ? 1 : ps.length; i < m; i++) {
        const f = ps === null ? b : ps[i];
        if (f._n === 0) {
          const ox = x0 - f._cx, oy = y0 - f._cy, c = ox * ox + oy * oy - f.r * f.r, a = dx * dx + dy * dy, h = ox * dx + oy * dy, d = h * h - a * c;
          if (c < 0 || a === 0 || d < 0) continue;
          const t = (-h - Math.sqrt(d)) / a; if (t >= 0 && t <= best) { best = t; hit = b; nx = (ox + dx * t) / f.r; ny = (oy + dy * t) / f.r; }
        } else {
          let lo = 0, hi = best, e = -1, ok = true;
          for (let k = 0; k < f._n; k++) {
            const s = f._wnx[k] * (x0 - f._wx[k]) + f._wny[k] * (y0 - f._wy[k]), v = f._wnx[k] * dx + f._wny[k] * dy;
            if (v === 0) { if (s > 0) { ok = false; break; } } else { const t = -s / v; if (v < 0) { if (t >= lo) { lo = t; e = k; } } else if (t < hi) hi = t; if (lo > hi) { ok = false; break; } }
          }
          if (ok && e >= 0) { best = lo; hit = b; nx = f._wnx[e]; ny = f._wny[e]; }
        }
      }
    }
    for (const ch of chains) {
      if ((ch.cat & mask) === 0) continue;
      const B = ch._bb;
      for (let s = 0; s < ch._n; s++) {
        const k = s * 4; if (B[k] > hx || B[k + 2] < lx || B[k + 1] > hy || B[k + 3] < ly) continue;
        const v = ch._nx[s] * dx + ch._ny[s] * dy; if (v === 0) continue;
        const t = (ch._nx[s] * (ch._x[s] - x0) + ch._ny[s] * (ch._y[s] - y0)) / v; if (t < 0 || t > best) continue;
        const w = s + 1 < ch._m ? s + 1 : 0, ex = ch._x[w] - ch._x[s], ey = ch._y[w] - ch._y[s], u = ((x0 + dx * t - ch._x[s]) * ex + (y0 + dy * t - ch._y[s]) * ey) / (ex * ex + ey * ey);
        if (u < -1e-9 || u > 1 + 1e-9) continue;
        best = t; hit = null; chain = ch; const f = v > 0 ? -1 : 1; nx = ch._nx[s] * f; ny = ch._ny[s] * f;
      }
    }
    if (!hit && !chain) return null;
    return hit ? { body: hit, chain: null, x: x0 + dx * best, y: y0 + dy * best, nx, ny, t: best } : { body: null, chain, x: x0 + dx * best, y: y0 + dy * best, nx, ny, t: best };
  }

  /* -------------------------------------------------------------- snapshots */
  // Everything the next step depends on. Objects are put back into the same objects, so references the game holds stay good.
  // Not kept: `user` (the game's own) and the geometry of shapes, which never changes.
  const JKEYS = ['min', 'max', 'motorSpeed', 'maxTorque', 'length', 'breakForce', 'angle', 'force', 'jx', 'jy', 'jz', 'jl', 'ju', 'alive', 'broken', 'collide', 'xa', 'ya', 'xb', 'yb', 'total', 'lenA', 'lenB', 'atEnd', 'stopA', 'stopB', 'ratio', 'wx', 'wy', 'wx2', 'wy2'];
  const BKEYS = Object.keys(G).filter((k) => !['id', 'shape', 'pts', 'user', '_vx', '_vy', '_ex', '_ey', '_wx', '_wy', '_wnx', '_wny', '_cs', '_js', '_n', '_R', '_in', '_own', '_ps', 'parts', '_ox', '_oy'].includes(k));
  const pick = (o, keys) => { const v = new Array(keys.length); for (let i = 0; i < keys.length; i++) v[i] = o[keys[i]]; return v; };
  const put = (o, keys, v) => { for (let i = 0; i < keys.length; i++) o[keys[i]] = v[i]; };
  function save() {
    return {
      nextId, stamp, lastDt, gravity: phys.gravity, calm: phys.calm, bodies: bodies.slice(), sap: sap.slice(), chains: chains.slice(), joints: joints.slice(),
      b: bodies.map((b) => pick(b, BKEYS)), bj: bodies.map((b) => b._js.slice()), j: joints.map((j) => pick(j, JKEYS)), c: cons.map((c) => pick(c, CONTACT_KEYS)),
    };
  }
  function load(s) {
    for (const b of bodies) { b.alive = false; b._cs.length = 0; } for (const c of chains) c.alive = false; for (const j of joints) j.alive = false;
    const set = (l, v) => { l.length = 0; for (const x of v) l.push(x); };
    set(bodies, s.bodies); set(sap, s.sap); set(chains, s.chains); set(joints, s.joints);
    nextId = s.nextId; stamp = s.stamp; lastDt = s.lastDt; phys.gravity = s.gravity; phys.calm = s.calm;
    bodies.forEach((b, i) => {
      put(b, BKEYS, s.b[i]); b._cs.length = 0; set(b._js, s.bj[i]);
      const x = b._px, y = b._py, a = b._pa, now = [b.x, b.y, b.a]; b.x = x; b.y = y; b.a = a; refresh(b); b.x = now[0]; b.y = now[1]; b.a = now[2];
    });
    for (const c of chains) c.alive = true;
    joints.forEach((j, i) => put(j, JKEYS, s.j[i]));
    while (cons.length) { const c = cons.pop(); c.A = c.B = c.chain = null; pool.push(c); }
    for (const v of s.c) { const c = pool.pop() || new Contact(); put(c, CONTACT_KEYS, v); cons.push(c); c.B._cs.push(c); if (c.A !== G) c.A._cs.push(c); }
    phys.contactN = 0;
  }

  return phys;
}
