// sim: the poo. CPU particle physics in the plane of the screen: a viscoelastic fluid, hard lumps, tubes,
// the level (solids.js), fighters and boulders (bodies.js), and the coarse map the game reads (field.js).
// See solver.js for one step of it, pairs.js for what neighbours do to each other, params.js for how a
// material becomes numbers.
import { FX, MAT } from '../core/consts.js';
import { buildParams, DT, LIFE, CEILING } from './params.js';
import { createParticles, HITSTRIDE, HIT_CAP } from './particles.js';
import { createSolver } from './solver.js';
import { createSolids } from './solids.js';
import { createField } from './field.js';
import { createForces } from './forces.js';
import { TUBE, AIR_BREAK } from './pairs.js';

export { HITSTRIDE, HIT_CAP };
const MAX = 5000;
const MAX_SUBSTEPS = 5;
const BUDGET_MS = 13;        // a slow machine gets slow motion, not a frozen tab
const MAX_STRANDS = 256;
const fin = (v, d) => (typeof v === 'number' && v - v === 0 ? v : d);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function init(app) {
  const S = createParticles(MAX);
  const rng = app.rng;
  const prm = buildParams();
  const doc = app.doc || { w: 1600, h: 900 };
  const solids = createSolids(doc.w, doc.h);
  const lifeOf = Float64Array.from(LIFE);
  const strands = new Map(); // id -> last three particles, as particle id + generation
  let strandId = 0, acc = 0;
  let cost = 0, long = false; // smoothed ms per substep

  const sim = {
    max: S.max,
    get n() { return S.n; },
    time: 0,
    x: S.x, y: S.y, vx: S.vx, vy: S.vy, r: S.r,
    cr: S.cr, cg: S.cg, cb: S.cb, a: S.a, mat: S.mat, fx: S.fx, seed: S.seed, age: S.age, rho: S.rho,
    owner: S.owner, shot: S.shot, fresh: S.fresh, sup: S.sup,
    bakeBuf: S.bakeBuf,
    get bakeCount() { return S.bakeCount; }, set bakeCount(v) { S.bakeCount = v; },
    events: S.events,
    get eventCount() { return S.eventCount; }, set eventCount(v) { S.eventCount = v; },
    hits: S.hits, HITSTRIDE,
    get hitCount() { return S.hitCount; }, set hitCount(v) { S.hitCount = v; },
    bodies: [],
    wind: null,
    doc,
    stats: { stepMs: 0, substeps: 0, pairs: 0 },
  };
  const solver = createSolver(S, sim, prm, solids, rng);
  const map = createField(S, prm, solids);
  Object.assign(sim, createForces(S, rng));
  sim.field = map.field;
  sim.densAt = map.densAt; sim.sample = map.sample; sim.boxFill = map.boxFill; sim.pileTop = map.pileTop;

  /** Make room: the oldest things lying about start to go, quickly. */
  const ageHist = new Int32Array(64);
  function relieve(target) {
    let need = S.n - target, top = 1e-3;
    if (need <= 0) return;
    for (let i = 0; i < S.n; i++) { if (S.die[i] === 2) need--; else if (S.lie[i] > top) top = S.lie[i]; }
    if (need <= 0) return;
    ageHist.fill(0);
    const k = 63 / top;
    for (let i = 0; i < S.n; i++) if (S.die[i] !== 2) ageHist[(S.lie[i] * k) | 0]++;
    let b = 63;
    for (let c = 0; b > 0; b--) { c += ageHist[b]; if (c >= need) break; }
    for (let i = 0; i < S.n && need > 0; i++) {
      if (S.die[i] !== 2 && S.lie[i] > 0 && ((S.lie[i] * k) | 0) >= b) { S.die[i] = 2; S.still[i] = 0; need--; }
    }
  }
  /** No slot left at all: what is already going goes now. */
  function evict() {
    let c = 0;
    for (let i = S.n - 1; i >= 0 && c < 60; i--) if (S.die[i]) { S.stain(i); S.remove(i); c++; }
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
    if (p >= 0) {
      const sum = S.r[i] + S.r[p], sp = Math.hypot(S.vx[i], S.vy[i]);
      if (sp > 250 && S.air[p]) {
        // several leave in one step from the same spot: line them up, or the tube is born crumpled
        const ux = S.vx[i] / sp, uy = S.vy[i] / sp, lead = (S.x[p] - S.x[i]) * ux + (S.y[p] - S.y[i]) * uy;
        const back = Math.min(16, sum * 0.95 - lead);
        if (back > 0) { const C = solids.move(S.x[i], S.y[i], S.x[i] - ux * back, S.y[i] - uy * back, S.r[i]); S.x[i] = C.x; S.y[i] = C.y; }
      }
      const d = Math.hypot(S.x[i] - S.x[p], S.y[i] - S.y[p]);
      if (d < (S.air[p] ? AIR_BREAK * 0.95 : 1.6 * sum)) {
        const rest = Math.min(1.02 * sum, Math.max(TUBE * sum, d));
        S.link(i, 1, p, rest);
        // a second spring to the third one back gives the tube its stiffness against bending
        if (q >= 0) {
          const e = Math.hypot(S.x[i] - S.x[q], S.y[i] - S.y[q]);
          if (e < AIR_BREAK * 2) S.link(i, 2, q, d > rest * 0.7 ? 2.9 * rest : Math.max(e, 1.9 * rest));
        }
      } else t.id[0] = t.id[1] = t.id[2] = -1; // too far: a new piece starts here
    }
    for (let k = 2; k > 0; k--) { t.id[k] = t.id[k - 1]; t.gen[k] = t.gen[k - 1]; }
    t.id[0] = S.idOf[i]; t.gen[0] = S.gen[S.idOf[i]];
  }

  sim.newStrand = () => ++strandId;
  sim.endStrand = (id) => { strands.delete(id); };

  /** @returns the slot of the new particle (valid until the next step), or -1 */
  sim.emit = (o) => {
    if (!o) return -1;
    let x = fin(o.x, NaN), y = fin(o.y, NaN);
    if (!(x > -100 && x < doc.w + 100 && y > CEILING && y < doc.h + 100)) return -1;
    if (S.n >= S.max) { relieve((S.max * 0.97) | 0); evict(); if (S.n >= S.max) return -1; }
    const m = o.mat >= 0 && o.mat < MAT.COUNT ? o.mat | 0 : MAT.B4;
    const i = S.alloc(), c = o.color;
    const r = Math.min(20, Math.max(0.8, fin(o.r, prm.r[m])));
    const C = solids.eject(x, y, r);
    const cap = (v) => Math.min(2600, Math.max(-2600, fin(v, 0)));
    S.x[i] = C.x; S.y[i] = C.y; S.vx[i] = cap(o.vx); S.vy[i] = cap(o.vy);
    S.r[i] = S.r0[i] = r;
    S.cr[i] = c ? clamp01(fin(c[0], 0.36)) : 0.36;
    S.cg[i] = c ? clamp01(fin(c[1], 0.22)) : 0.22;
    S.cb[i] = c ? clamp01(fin(c[2], 0.11)) : 0.11;
    S.a[i] = clamp01(fin(o.a, 1));
    S.mat[i] = m;
    S.fx[i] = (o.fx | 0) & 255 & ~FX.STRAND;
    S.seed[i] = rng.next();
    S.owner[i] = o.owner === 0 || o.owner === 1 ? o.owner : -1;
    S.shot[i] = fin(o.shot, 0) | 0;
    S.ign[i] = fin(o.ignore, -1) | 0;
    S.life[i] = Math.max(0.05, fin(o.life, lifeOf[m])) * (0.85 + 0.3 * S.seed[i]);
    S.fresh[i] = o.fresh === false ? 0 : 1; S.air[i] = 1;
    if (o.strand) { S.fx[i] |= FX.STRAND; joinStrand(o.strand, i); }
    return i;
  };

  sim.setSolids = (rects) => {
    solids.set(rects); map.level();
    for (let i = 0; i < S.n; i++) {
      const C = solids.eject(S.x[i], S.y[i], S.r[i]);
      S.x[i] = C.x; S.y[i] = C.y; S.still[i] = 0;
    }
  };

  /** seconds by material id (array or object); for what is emitted from now on */
  sim.setLife = (byMat) => { for (let m = 0; m < MAT.COUNT; m++) { const v = fin(byMat && byMat[m], 0); if (v > 0) lifeOf[m] = v; } };
  /** everything lying about is gone within about this many seconds, a bit at a time */
  sim.settleAll = (seconds) => {
    seconds = Math.max(0, fin(seconds, 0));
    for (let i = 0; i < S.n; i++) S.life[i] = Math.min(S.life[i], S.lie[i] + seconds * (0.4 + 0.6 * S.seed[i]));
  };

  sim.step = (dt, env) => {
    if (!(dt > 0)) return;
    const t0 = performance.now();
    solver.readEnv(env);
    acc += Math.min(dt, 0.1);
    // Too much going on for this machine: half as many steps of twice the length. A little squashier,
    // but in real time. The gap between the two limits keeps it from flickering.
    if (cost > 5.5) long = true; else if (cost < 3.5) long = false;
    const dts = long ? DT * 2 : DT;
    const want = Math.min(MAX_SUBSTEPS, Math.floor((acc + 1e-7) / dts));
    solver.bodies.begin(sim.bodies, want);
    let k = 0, pairs = 0;
    while (k < want) {
      if (S.n > S.max * 0.9) relieve((S.max * 0.88) | 0);
      const t = performance.now();
      pairs = solver.substep(dts, k / want, (k + 1) / want, (k & 1) === 0);
      const now = performance.now();
      cost += (Math.min(20, now - t) - cost) * 0.04;
      acc -= dts; k++; sim.time += dts;
      if (now - t0 > BUDGET_MS) break;
    }
    if (acc < 0) acc = 0;
    if (acc >= dts) acc %= dts; // time we cannot afford is dropped
    if (k) { solver.bodies.end(); map.refresh(); sim.stats.pairs = pairs; }
    sim.stats.substeps = k;
    sim.stats.stepMs = performance.now() - t0;
  };

  sim.pack = (out) => S.pack(out, acc);

  sim.clear = () => {
    S.removeAll();
    S.bakeCount = 0; S.eventCount = 0; S.hitCount = 0; acc = 0;
    strands.clear(); solver.bodies.clear(); map.clear();
  };
  return sim;
}
