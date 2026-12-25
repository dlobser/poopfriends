// Particle storage: struct of arrays, swap-remove, stable ids for tube links, stain and event queues.
//
// Links (tube springs) must survive removal of any particle. Each slot owns an id (idOf is always a
// permutation of 0..max-1, slotOf its inverse) and each id a generation that goes up when its particle
// is removed. A link stores id + generation, so a dead link is recognised in O(1) and nothing has to be
// patched when slots move.
import { PSTRIDE, P, EVSTRIDE } from '../core/consts.js';

export const EV_CAP = 256;
export const HITSTRIDE = 8;
export const HIT_CAP = 512;
const COLS = {
  x: Float32Array, y: Float32Array, vx: Float32Array, vy: Float32Array,
  r: Float32Array, r0: Float32Array,          // radius now, and before it started to shrink
  cr: Float32Array, cg: Float32Array, cb: Float32Array, a: Float32Array, seed: Float32Array,
  age: Float32Array,
  lie: Float32Array, life: Float32Array,      // seconds it has lain about, and how many it may
  rho: Float32Array,                          // density at the last solve
  sup: Float32Array,                          // 0..1 how well the pile (or ledge) under it carries it
  ft: Float32Array,                           // seconds since it was made fresh
  warp: Float32Array,                         // how much faster its clock runs while its tube closes up
  lr1: Float32Array, lr2: Float32Array, lk1: Int32Array, lg1: Int32Array, lk2: Int32Array, lg2: Int32Array,
  tb1: Int32Array, tb2: Int32Array, tt1: Float32Array, tt2: Float32Array, // the last two bodies it touched, and when
  ign: Int32Array,                            // body it still passes through, or -1
  shot: Int32Array, owner: Int8Array,
  mat: Uint8Array, fx: Uint8Array, still: Uint8Array,
  fresh: Uint8Array,                          // thrown and not landed yet: it can score
  air: Uint8Array,                            // has touched nothing yet: a tube still reels itself in
  die: Uint8Array,                            // 1 = shrinking away, 2 = quickly (no room)
};

export function createParticles(max) {
  const S = { max, n: 0 };
  for (const k in COLS) S[k] = new COLS[k](max);
  const columns = Object.keys(COLS).map((k) => S[k]);
  const idOf = (S.idOf = new Int32Array(max));
  const slotOf = (S.slotOf = new Int32Array(max));
  const gen = (S.gen = new Int32Array(max));
  for (let i = 0; i < max; i++) { idOf[i] = i; slotOf[i] = i; }

  S.bakeBuf = new Float32Array(PSTRIDE * max);
  S.bakeCount = 0;
  S.events = new Float32Array(EVSTRIDE * EV_CAP);
  S.eventCount = 0;
  S.hits = new Float32Array(HITSTRIDE * HIT_CAP);
  S.hitCount = 0;

  /** slot for a new particle, every column zeroed, or -1 when full */
  S.alloc = () => {
    if (S.n >= max) return -1;
    const i = S.n++;
    for (let c = 0; c < columns.length; c++) columns[c][i] = 0;
    S.lk1[i] = S.lk2[i] = S.tb1[i] = S.tb2[i] = S.ign[i] = S.owner[i] = -1;
    return i;
  };

  S.remove = (i) => {
    const last = --S.n;
    const dead = idOf[i];
    gen[dead]++;
    if (i !== last) {
      for (let c = 0; c < columns.length; c++) { const col = columns[c]; col[i] = col[last]; }
      const moved = idOf[last];
      idOf[i] = moved; slotOf[moved] = i;
      idOf[last] = dead; slotOf[dead] = last;
    }
  };

  S.removeAll = () => {
    for (let i = 0; i < S.n; i++) gen[idOf[i]]++;
    S.n = 0;
  };

  S.link = (i, which, j, rest) => {
    const id = idOf[j];
    if (which === 1) { S.lk1[i] = id; S.lg1[i] = gen[id]; S.lr1[i] = rest; }
    else { S.lk2[i] = id; S.lg2[i] = gen[id]; S.lr2[i] = rest; }
  };

  function write(out, o, i, r, a) {
    out[o + P.X] = S.x[i]; out[o + P.Y] = S.y[i]; out[o + P.Z] = 0; out[o + P.R] = r;
    out[o + P.CR] = S.cr[i]; out[o + P.CG] = S.cg[i]; out[o + P.CB] = S.cb[i];
    out[o + P.MAT] = S.mat[i]; out[o + P.FX] = S.fx[i]; out[o + P.SEED] = S.seed[i];
    out[o + P.VX] = S.vx[i]; out[o + P.VY] = S.vy[i]; out[o + P.A] = a;
    out[o + P.AGE] = S.age[i]; out[o + P.VZ] = 0; out[o + P.SPARE] = S.owner[i] + 1;
  }

  /** Its time is over: queue a thin stain of about the size it once was. The caller removes it. */
  S.stain = (i) => {
    const o = S.bakeCount * PSTRIDE;
    if (o + PSTRIDE > S.bakeBuf.length) return; // nobody is emptying the queue
    write(S.bakeBuf, o, i, S.r0[i] * 0.85, 0.3 * S.a[i]);
    S.bakeCount++;
  };

  /** lead: seconds of motion the fixed step has not covered yet, so slow motion looks even */
  S.pack = (out, lead) => {
    const n = Math.min(S.n, (out.length / PSTRIDE) | 0);
    const { vx, vy, r, a } = S;
    for (let i = 0, o = 0; i < n; i++, o += PSTRIDE) {
      write(out, o, i, r[i], a[i]);
      const u = vx[i], v = vy[i];
      if (lead > 0 && u * u + v * v > 900) { out[o] += u * lead; out[o + 1] += v * lead; }
    }
    return n;
  };

  S.event = (type, x, y, intensity, mat) => {
    if (S.eventCount >= EV_CAP) return;
    const o = S.eventCount++ * EVSTRIDE, e = S.events;
    e[o] = type; e[o + 1] = x; e[o + 2] = y;
    e[o + 3] = intensity > 1 ? 1 : intensity; e[o + 4] = mat;
  };

  /** Old poo that somebody wades into must not crowd out the hits that score. */
  S.hit = (body, i, x, y, speed) => {
    const c = S.hitCount;
    if (c >= HIT_CAP || (!S.fresh[i] && c >= HIT_CAP * 0.6)) return;
    const o = c * HITSTRIDE, h = S.hits;
    h[o] = body; h[o + 1] = S.owner[i]; h[o + 2] = S.shot[i]; h[o + 3] = S.mat[i];
    h[o + 4] = x; h[o + 5] = y; h[o + 6] = speed; h[o + 7] = S.fresh[i];
    S.hitCount = c + 1;
  };
  return S;
}
