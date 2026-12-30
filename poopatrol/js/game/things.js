// What falls and how it goes: one function moves a thing, the real one and the one that is only imagined to know where it will come down (foresee).
//   t = { kind, K, x, y, vx, vy, age, ph, floors, hops, by, ... };   moveThing(t, dt, W, ev) -> '' | 'in' (t.at: which toilet) | 'floor' | 'gone'
import { KINDS, BOWL } from '../core/catalog.js';

export const newThing = (kind, x, y, vx, vy, ph) => ({ id: 0, kind, K: KINDS[kind], x, y, vx, vy, age: 0, ph, a: ph, w: 0, floors: 0, hops: 0, at: -1, by: -1, chained: false, juggles: 0, jugT: 0, rest: 0, hit: 0, ringT: 0, buzz: 0, gone: 0, state: 'air', seen: { fate: '', x: 0, y: 0, t: 0, at: -1, n: 0, px: new Float32Array(9), py: new Float32Array(9) }, seenT: 0 });
const TAU = Math.PI * 2;
/** W: { room, bowls: [{ x, n }], fall }. ev(type, t, strength): only for the real one */
export function moveThing(t, dt, W, ev) {
  const K = t.K, R = W.room, want = K.fall * W.fall * R.fall; t.age += dt;
  t.vy += (want - t.vy) * (1 - Math.exp(-K.k * dt)); t.vx *= Math.exp(-K.drag * dt); if (K.flutter) t.vx += K.flutter[0] * Math.cos(t.age * K.flutter[1] * TAU * 0.5 + t.ph) * dt;
  t.x += t.vx * dt; t.y += t.vy * dt;
  if (t.x < -70 || t.x > R.W + 70) return 'gone';
  const rim = R.floor - BOWL.rim;
  if (t.y > rim - K.r - 20) for (let i = 0; i < W.bowls.length; i++) {
    const b = W.bowls[i], dx = t.x - b.x, ax = Math.abs(dx); if (ax > BOWL.side + K.r) continue; const shut = b.n >= BOWL.full && t.kind !== 'plunger';
    if (ax < BOWL.mouth && (shut ? t.y > rim - K.r * 0.6 : t.y > rim + 3)) { t.at = i; return shut ? 'floor' : 'in'; }
    for (let s = -1; s < 2; s += 2) {      // the two ends of the rim
      const ex = t.x - (b.x + s * BOWL.end), ey = t.y - rim, d = Math.hypot(ex, ey), q = K.r + BOWL.thick; if (d >= q || d < 0.01) continue;
      const nx = ex / d, ny = ey / d, vn = t.vx * nx + t.vy * ny; t.x += nx * (q - d); t.y += ny * (q - d); if (Math.abs(t.vx) < 90 && Math.abs(t.vy) < 130 && (t.rest += dt) > 0.45) return 'floor';      // balanced on a rim, or wedged between two toilets: it stays there
      if (vn < 0) { const e = 1 + Math.max(0.25, K.bounce); t.vx -= vn * e * nx; t.vy -= vn * e * ny; t.w += (nx > 0 ? 1 : -1) * Math.min(6, -vn / 60); if (ev && vn < -60) ev('tick', t, -vn); }
    }
    if (t.y > rim + 12 && ax > BOWL.mouth && ax < BOWL.side + K.r * 0.7) { const s = dx < 0 ? -1 : 1; t.x = b.x + s * (BOWL.side + K.r * 0.7); if (t.vx * s < 40) t.vx = s * 40; }      // down along its outside
  }
  if (t.y > R.floor - K.r * 0.8) {
    t.y = R.floor - K.r * 0.8; t.floors++;
    if (K.floors && t.floors < K.floors) { t.vy = -Math.max(300, Math.abs(t.vy) * K.bounce) * (R.fall > 1 ? 1.1 : 1) * (t.floors > 1 ? 1.7 : 2.4); if (ev) ev('bounce', t, 300); return ''; }
    if (K.hops && t.hops < K.hops) {      // back to the nearest toilet that still works
      let b = null; for (const q of W.bowls) if (q.n < BOWL.full && (!b || Math.abs(q.x - t.x) < Math.abs(b.x - t.x))) b = q;
      if (b && Math.abs(b.x - t.x) < 420) { t.hops++; t.vy = -hopUp(K, want); t.vx = clamp1((b.x - t.x) / hopTime(K, want), 330); if (ev) ev('hop', t, 200); return ''; }
    }
    return 'floor';
  }
  return '';
}
const clamp1 = (v, m) => (v < -m ? -m : v > m ? m : v);
const hopUp = () => 640, hopCache = new Map();
/** how long a hop is in the air before it is back down at the height of a rim */
function hopTime(K, want) { const key = want | 0; let r = hopCache.get(key); if (r) return r; let y = 0, vy = -hopUp(), t = 0; while (t < 4) { vy += (want - vy) * (1 - Math.exp(-K.k / 60)); y += vy / 60; t += 1 / 60; if (vy > 0 && y > -(BOWL.rim - K.r)) break; } r = t * 0.92; hopCache.set(key, r); return r; }

const G = newThing('sock', 0, 0, 0, 0, 0);
/** where it comes down if nobody touches it: fills t.seen { fate, at, x, y, t, and nine points of the way there } */
export function foresee(t, W) {
  const S = t.seen, dt = 1 / 60;      // the same steps as the real one: the mark is exact
  G.kind = t.kind; G.K = t.K; G.x = t.x; G.y = t.y; G.vx = t.vx; G.vy = t.vy; G.age = t.age; G.ph = t.ph; G.floors = t.floors; G.hops = t.hops; G.rest = t.rest; G.at = -1; G.w = 0;
  let fate = '', T = 0, i = 0; S.n = 0; while (T < 14 && !fate) { fate = moveThing(G, dt, W, null); T += dt; if (++i % 18 === 0 && S.n < 9) { S.px[S.n] = G.x; S.py[S.n++] = G.y; } }
  S.fate = fate || 'gone'; S.at = fate === 'in' ? G.at : -1; S.x = G.x; S.y = fate === 'in' ? W.room.floor - BOWL.rim : G.y; S.t = T; return S;
}
/** how far sideways a new thing goes on its way down to the rims, so that it can be aimed */
export function drift(kind, vx, vy, y, ph, W) { const K = KINDS[kind], rim = W.room.floor - BOWL.rim; G.kind = kind; G.K = K; G.x = 0; G.y = y; G.vx = vx; G.vy = vy; G.age = 0; G.ph = ph; G.floors = G.hops = G.rest = 0; const bowls = NOBOWLS; bowls.fall = W.fall; FREE.floor = W.room.floor; FREE.fall = W.room.fall; bowls.room = FREE; const x0 = 5e5; G.x = x0; let T = 0; while (G.y < rim && T < 16) { moveThing(G, 1 / 60, bowls, null); T += 1 / 60; } return G.x - x0; }
const NOBOWLS = { room: null, bowls: [], fall: 1 }, FREE = { W: 1e6, floor: 0, fall: 1 };
