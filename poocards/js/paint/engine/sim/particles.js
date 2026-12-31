// Particle storage: struct of arrays, swap-remove, stable ids for tube links, bake and event queues.
//
// Links (tube springs) must survive removal of any particle. Each slot owns an id (idOf is always a
// permutation of 0..max-1, slotOf its inverse) and each id a generation that goes up when its particle
// is removed. A link stores id + generation, so a dead link is recognised in O(1) and nothing has to be
// patched when slots move.
import { PSTRIDE, P, EVSTRIDE, MAT } from '../core/consts.js';

export const EV_CAP = 256;
const F32 = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'r', 'cr', 'cg', 'cb', 'a', 'seed', 'age',
  'wet',     // 0..1 watered down: behaves runnier until it wears off
  'rho',     // density at the last solve = local thickness
  'rest',    // seconds it has lain still
  'trail',   // distance slid since the last mark it left
  'sup',     // 0..1 how well the pile (or floor) under it carries it
  'held',    // 0..1 carried by a finger: the sheet has less hold on it (fades in a few substeps)
  'gx', 'gy', // cached n-body acceleration
  'lr1', 'lr2'];
const U8 = ['mat', 'fx', 'still', 'run'];
const I32 = ['lk1', 'lg1', 'lk2', 'lg2'];
/** what a saved painting needs (links are handled apart) */
const KEEP = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'r', 'cr', 'cg', 'cb', 'a', 'seed', 'age', 'wet', 'rho',
  'rest', 'trail', 'sup', 'lr1', 'lr2', 'mat', 'fx', 'run'];

const fin = (v, d) => (Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createParticles(max) {
  const S = { max, n: 0 };
  for (const k of F32) S[k] = new Float32Array(max);
  for (const k of U8) S[k] = new Uint8Array(max);
  for (const k of I32) S[k] = new Int32Array(max);
  const columns = [...F32, ...U8, ...I32].map((k) => S[k]);
  const idOf = (S.idOf = new Int32Array(max));
  const slotOf = (S.slotOf = new Int32Array(max));
  const gen = (S.gen = new Int32Array(max));
  for (let i = 0; i < max; i++) { idOf[i] = i; slotOf[i] = i; }

  S.bakeBuf = new Float32Array(PSTRIDE * (max + 4096));
  S.bakeCount = 0;
  S.events = new Float32Array(EVSTRIDE * EV_CAP);
  S.eventCount = 0;

  /** slot for a new particle, every column zeroed, or -1 when full */
  S.alloc = () => {
    if (S.n >= max) return -1;
    const i = S.n++;
    for (let c = 0; c < columns.length; c++) columns[c][i] = 0;
    S.lk1[i] = S.lk2[i] = -1;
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

  const write = (out, o, i, r, a, Q = S) => {
    out[o + P.X] = Q.x[i]; out[o + P.Y] = Q.y[i]; out[o + P.Z] = Q.z[i]; out[o + P.R] = r;
    out[o + P.CR] = Q.cr[i]; out[o + P.CG] = Q.cg[i]; out[o + P.CB] = Q.cb[i];
    out[o + P.MAT] = Q.mat[i]; out[o + P.FX] = Q.fx[i]; out[o + P.SEED] = Q.seed[i];
    out[o + P.VX] = Q.vx[i]; out[o + P.VY] = Q.vy[i]; out[o + P.A] = a;
    out[o + P.AGE] = Q.age[i]; out[o + P.VZ] = Q.vz[i]; out[o + P.SPARE] = 0;
  };

  /** Queue slot i for the painting. The buffer grows instead of dropping (e.g. painting while paused). */
  S.bake = (i, r = S.r[i], a = S.a[i]) => queue(S, i, r, a);
  /** the same from a dump, for particles that never got a slot */
  S.bakeFrom = (d, i) => queue(d, i, d.r[i], d.a[i]);
  function queue(from, i, r, a) {
    const o = S.bakeCount * PSTRIDE;
    if (o + PSTRIDE > S.bakeBuf.length) {
      const b = new Float32Array(S.bakeBuf.length * 2);
      b.set(S.bakeBuf); S.bakeBuf = b;
    }
    write(S.bakeBuf, o, i, r, a, from);
    S.bakeBuf[o + P.Z] = 0; S.bakeBuf[o + P.VZ] = 0;
    S.bakeCount++;
  }

  /** lead: seconds of motion the fixed step has not covered yet, so movement looks even */
  S.pack = (out, lead) => {
    const n = Math.min(S.n, (out.length / PSTRIDE) | 0);
    const { z, vx, vy, vz, r, a } = S;
    for (let i = 0, o = 0; i < n; i++, o += PSTRIDE) {
      write(out, o, i, r[i], a[i]);
      const u = vx[i], v = vy[i];
      if (z[i] > 0) {
        out[o] += u * lead; out[o + 1] += v * lead;
        out[o + 2] = Math.max(0, z[i] + vz[i] * lead);
      } else if (u * u + v * v > 900) { out[o] += u * lead; out[o + 1] += v * lead; }
    }
    return n;
  };

  S.event = (type, x, y, intensity, mat) => {
    if (S.eventCount >= EV_CAP) return;
    const o = S.eventCount++ * EVSTRIDE, e = S.events;
    e[o] = type; e[o + 1] = x; e[o + 2] = y;
    e[o + 3] = intensity > 1 ? 1 : intensity; e[o + 4] = mat;
  };

  const linkSlot = (lk, lg, i) => (lk[i] >= 0 && gen[lk[i]] === lg[i] ? slotOf[lk[i]] : -1);

  /** Copy of the first n entries only. Links are stored as slot numbers. */
  S.dump = () => {
    const n = S.n, o = { n };
    for (const k of KEEP) o[k] = S[k].slice(0, n);
    const l1 = (o.l1 = new Int32Array(n)), l2 = (o.l2 = new Int32Array(n));
    for (let i = 0; i < n; i++) { l1[i] = linkSlot(S.lk1, S.lg1, i); l2[i] = linkSlot(S.lk2, S.lg2, i); }
    // not normally pending, but painting while time is frozen can leave some
    o.bakes = S.bakeCount ? S.bakeBuf.slice(0, S.bakeCount * PSTRIDE) : null;
    return o;
  };

  /** Trusted data (our own dump): straight copy. */
  S.load = (o) => {
    S.removeAll();
    S.eventCount = 0; S.bakeCount = 0;
    if (o.bakes && o.bakes.length) {
      if (o.bakes.length > S.bakeBuf.length) S.bakeBuf = new Float32Array(o.bakes.length * 2);
      S.bakeBuf.set(o.bakes);
      S.bakeCount = (o.bakes.length / PSTRIDE) | 0;
    }
    const n = Math.min(o.n, max);
    for (const k of KEEP) S[k].set(n === o.n ? o[k] : o[k].subarray(0, n));
    S.gx.fill(0, 0, n); S.gy.fill(0, 0, n); S.held.fill(0, 0, n); S.still.fill(0, 0, n);
    S.n = n;
    for (let i = 0; i < n; i++) {
      S.lk1[i] = S.lk2[i] = -1;
      if (o.l1[i] >= 0 && o.l1[i] < n) S.link(i, 1, o.l1[i], S.lr1[i]);
      if (o.l2[i] >= 0 && o.l2[i] < n) S.link(i, 2, o.l2[i], S.lr2[i]);
    }
  };

  /** Data from a file: any array type, maybe short, maybe damaged, maybe more than fits. */
  S.sanitize = (o) => {
    const n = Math.max(0, Math.floor(fin(Number(o && o.n), 0)));
    const d = { n };
    const num = (k, i, def, lo, hi) => {
      const v = o[k] ? Number(o[k][i]) : NaN;
      return clamp(fin(v, def), lo, hi);
    };
    for (const k of KEEP) d[k] = new (U8.includes(k) ? Uint8Array : Float32Array)(n);
    for (let i = 0; i < n; i++) {
      for (const k of ['x', 'y']) d[k][i] = num(k, i, 0, -1e4, 1e4);
      for (const k of ['vx', 'vy', 'vz']) d[k][i] = num(k, i, 0, -4000, 4000);
      for (const k of ['cr', 'cg', 'cb', 'wet', 'sup']) d[k][i] = num(k, i, 0, 0, 1);
      for (const k of ['rho', 'rest', 'trail', 'lr1', 'lr2']) d[k][i] = num(k, i, 0, 0, 1e3);
      d.z[i] = num('z', i, 0, 0, 5000);
      d.r[i] = num('r', i, 4, 0.5, 24);
      d.a[i] = num('a', i, 1, 0, 1);
      d.seed[i] = num('seed', i, 0.5, 0, 1);
      d.age[i] = num('age', i, 0, 0, 1e7);
      d.mat[i] = num('mat', i, 3, 0, MAT.COUNT - 1);
      d.fx[i] = num('fx', i, 0, 0, 255);
      d.run[i] = num('run', i, 0, 0, 1);
    }
    for (const k of ['l1', 'l2']) {
      d[k] = new Int32Array(n);
      for (let i = 0; i < n; i++) {
        const j = o[k] ? Math.floor(fin(Number(o[k][i]), -1)) : -1;
        d[k][i] = j >= 0 && j < n && j !== i ? j : -1;
      }
    }
    d.bakes = o && o.bakes && o.bakes.length
      ? Float32Array.from(o.bakes, (v) => fin(Number(v), 0)).subarray(0, o.bakes.length - (o.bakes.length % PSTRIDE)) : null;
    return d;
  };
  return S;
}
