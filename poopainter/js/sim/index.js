// sim: CPU particle physics for everything that comes out. See solver.js for one step of it,
// pairs.js for what neighbours do to each other, params.js for how a material becomes numbers.
import { PSTRIDE, P, FX, MAT } from '../core/consts.js';
import { buildParams, DT, OPEN_MARGIN } from './params.js';
import { createParticles } from './particles.js';
import { createSolver } from './solver.js';
import { createForces } from './forces.js';

const MAX_SUBSTEPS = 5;
const BUDGET_MS = 13;        // a slow machine gets slow motion, not a frozen tab
const MAX_STRANDS = 512;

export function init(app) {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const S = createParticles(coarse ? 7000 : 14000);
  const rng = app.rng;
  const prm = buildParams();
  const strands = new Map(); // id -> last three particles, as particle id + generation
  let strandId = 0, acc = 0;
  let cost = 0, long = false; // smoothed ms per substep
  const fin = (v, d) => (typeof v === 'number' && v - v === 0 ? v : d);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  const sim = {
    max: S.max,
    get n() { return S.n; },
    time: 0,
    x: S.x, y: S.y, z: S.z, vx: S.vx, vy: S.vy, vz: S.vz, r: S.r,
    cr: S.cr, cg: S.cg, cb: S.cb, a: S.a, mat: S.mat, fx: S.fx, seed: S.seed, age: S.age, rho: S.rho,
    get bakeBuf() { return S.bakeBuf; },
    get bakeCount() { return S.bakeCount; }, set bakeCount(v) { S.bakeCount = v; },
    events: S.events,
    get eventCount() { return S.eventCount; }, set eventCount(v) { S.eventCount = v; },
    wells: [],
    wind: null,
    doc: app.doc,
    lastEnv: app.store ? app.store.state.env : null,
    stats: { stepMs: 0, substeps: 0, pairs: 0 },
  };
  const solver = createSolver(S, sim, prm, rng);
  const forces = createForces(S, sim, prm, rng);
  for (const k of Object.keys(forces)) sim[k] = forces[k];

  /** Make room by drying the oldest things on the sheet, slow ones first. */
  const ageHist = new Int32Array(128);
  function relieve(target) {
    for (let pass = 0; pass < 2 && S.n > target; pass++) {
      const v2 = pass ? Infinity : 40 * 40;
      let top = 1e-3;
      for (let i = 0; i < S.n; i++) if (S.z[i] <= 0 && S.age[i] > top) top = S.age[i];
      ageHist.fill(0);
      const k = 127 / top;
      for (let i = 0; i < S.n; i++) {
        if (S.z[i] <= 0 && S.vx[i] * S.vx[i] + S.vy[i] * S.vy[i] < v2) ageHist[(S.age[i] * k) | 0]++;
      }
      let need = S.n - target, b = 127;
      for (let c = 0; b > 0; b--) { c += ageHist[b]; if (c >= need) break; }
      for (let i = S.n - 1; i >= 0 && need > 0; i--) {
        if (S.z[i] <= 0 && S.vx[i] * S.vx[i] + S.vy[i] * S.vy[i] < v2 && ((S.age[i] * k) | 0) >= b) {
          S.bake(i); S.remove(i); need--;
        }
      }
    }
  }

  function joinStrand(id, i) {
    let t = strands.get(id);
    if (!t) {
      // a tube that was never ended must not live forever
      if (strands.size >= MAX_STRANDS) strands.delete(strands.keys().next().value);
      strands.set(id, (t = { id: [-1, -1, -1], gen: [0, 0, 0] }));
    }
    const slot = (k) => (t.id[k] >= 0 && S.gen[t.id[k]] === t.gen[k] ? S.slotOf[t.id[k]] : -1);
    const p = slot(0), q = slot(2);
    const reach = p >= 0 ? 1.3 * (S.r[i] + S.r[p]) : 0;
    const dist = (j) => Math.hypot(S.x[i] - S.x[j], S.y[i] - S.y[j]);
    if (p >= 0 && dist(p) < reach) {
      S.link(i, 1, p, dist(p));
      // a second spring to the third one back gives the tube its stiffness against bending
      if (q >= 0 && dist(q) < reach * 1.8) S.link(i, 2, q, dist(q));
    } else t.id[0] = t.id[1] = t.id[2] = -1; // the pointer jumped: a new piece starts here
    for (let k = 2; k > 0; k--) { t.id[k] = t.id[k - 1]; t.gen[k] = t.gen[k - 1]; }
    t.id[0] = S.idOf[i]; t.gen[0] = S.gen[S.idOf[i]];
  }

  sim.newStrand = () => ++strandId;
  sim.endStrand = (id) => { strands.delete(id); };

  sim.emit = (o) => {
    const x = fin(o.x, NaN), y = fin(o.y, NaN);
    if (!(x > -OPEN_MARGIN && y > -OPEN_MARGIN && x < sim.doc.w + OPEN_MARGIN && y < sim.doc.h + OPEN_MARGIN)) return -1;
    if (S.n >= S.max) { relieve((S.max * 0.95) | 0); if (S.n >= S.max) return -1; }
    const m = o.mat >= 0 && o.mat < MAT.COUNT ? o.mat | 0 : MAT.B4;
    const i = S.alloc(), c = o.color;
    S.x[i] = x; S.y[i] = y;
    S.z[i] = Math.min(3000, Math.max(0, fin(o.z, 0)));
    S.vx[i] = Math.min(4000, Math.max(-4000, fin(o.vx, 0)));
    S.vy[i] = Math.min(4000, Math.max(-4000, fin(o.vy, 0)));
    S.vz[i] = Math.min(4000, Math.max(-4000, fin(o.vz, 0)));
    if (S.vz[i] > 0 && S.z[i] === 0) S.z[i] = 0.01;
    S.r[i] = Math.min(24, Math.max(0.6, fin(o.r, prm.r[m])));
    S.cr[i] = c ? clamp01(fin(c[0], 0.36)) : 0.36;
    S.cg[i] = c ? clamp01(fin(c[1], 0.22)) : 0.22;
    S.cb[i] = c ? clamp01(fin(c[2], 0.11)) : 0.11;
    S.a[i] = clamp01(fin(o.a, 1));
    S.mat[i] = m;
    S.fx[i] = (o.fx | 0) & 255;
    S.seed[i] = rng.next();
    if (o.strand) { S.fx[i] |= FX.STRAND; joinStrand(o.strand, i); }
    return i;
  };

  const tmp = { x: 0, y: 0, r: 0, color: [0, 0, 0], a: 1, mat: 0, fx: 0 };
  sim.emitPacked = (buf, count) => {
    if (!buf) return 0;
    count = Math.min(count | 0, (buf.length / PSTRIDE) | 0);
    let made = 0;
    for (let k = 0, q = 0; k < count; k++, q += PSTRIDE) {
      tmp.x = buf[q + P.X]; tmp.y = buf[q + P.Y]; tmp.r = buf[q + P.R]; tmp.a = buf[q + P.A];
      tmp.color[0] = buf[q + P.CR]; tmp.color[1] = buf[q + P.CG]; tmp.color[2] = buf[q + P.CB];
      tmp.mat = Math.round(buf[q + P.MAT]);
      tmp.fx = buf[q + P.FX] & ~(FX.STRAND | FX.SPLASH);
      const i = sim.emit(tmp);
      if (i < 0) continue;
      const s = buf[q + P.SEED];
      if (s > 0 && s <= 1) S.seed[i] = s;
      made++;
    }
    return made;
  };

  sim.step = (dt, env) => {
    if (!(dt > 0) || !env) return;
    const t0 = performance.now();
    sim.lastEnv = env;
    const E = solver.readEnv(env);
    acc += Math.min(dt, 0.25);
    // Too much going on for this machine: half as many steps of twice the length. A little squashier,
    // but in real time. The gap between the two limits keeps it from flickering.
    if (cost > 5) long = true; else if (cost < 3.8) long = false;
    const dts = long ? DT * 2 : DT;
    let k = 0, pairs = 0;
    while (acc >= dts - 1e-7 && k < MAX_SUBSTEPS) {
      if (S.n > S.max * 0.95) relieve((S.max * 0.94) | 0);
      const t = performance.now();
      pairs = solver.substep(E, dts);
      const now = performance.now();
      cost += (Math.min(20, now - t) - cost) * 0.06;
      acc -= dts; k++; sim.time += dts;
      if (now - t0 > BUDGET_MS) break;
    }
    if (acc < 0) acc = 0;
    if (acc >= dts) acc %= dts; // time we cannot afford is dropped
    sim.stats.stepMs = performance.now() - t0;
    sim.stats.substeps = k;
    if (k) sim.stats.pairs = pairs;
  };

  sim.pack = (out) => S.pack(out, acc);

  sim.clear = () => {
    S.removeAll();
    S.bakeCount = 0; S.eventCount = 0; acc = 0;
    strands.clear();
  };
  sim.setDoc = (doc) => { sim.doc = doc; sim.clear(); };

  // Undo does not turn the clock back: the renderer stamps paint with it, and time that only moves
  // forward keeps every stamp in the past.
  sim.snapshot = () => S.dump();
  sim.restore = (s) => { if (s && s.x) { S.load(s); strands.clear(); } };

  sim.serialize = () => ({ version: 1, time: sim.time, rng: rng.seed, ...S.dump() });
  sim.deserialize = (o) => {
    sim.clear();
    if (!o) return;
    const d = S.sanitize(o);
    S.load(d);
    // a painting from a desktop opened on a phone: what does not fit dries where it is
    for (let k = S.max; k < d.n; k++) S.bakeFrom(d, k);
    sim.time = Math.max(0, fin(o.time, 0));
    if (Number.isFinite(o.rng)) rng.seed = o.rng;
  };

  return sim;
}
