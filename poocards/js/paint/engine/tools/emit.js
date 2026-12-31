// The one place that calls sim.emit. Fill in the public fields, then fire(): it makes every symmetry
// copy, stays inside the pointer's particle budget, and thins out as the sim fills up.
import { FX, MAT, BASE_R } from '../core/consts.js';
import { MATERIALS, bristolToMat } from '../core/catalog.js';
import { clampR, rMul } from './sizes.js';
import { cornColor, gasTint, pickColor, seedColor } from './color.js';
import { clamp, sat } from './util.js';

/** particles per second one pointer may emit, all symmetry copies together */
export const RATE_CAP = 1300;
/** what it may save up while idle, so a sudden fast stroke does not start dotted */
export const BURST = 200;

export function createEmitter(app, sym) {
  const o = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: BASE_R, color: [0, 0, 0], a: 1, mat: 0, fx: 0, strand: 0 };
  const wisp = { wisp: [0, 0, 0, 0] };
  const tint = [0, 0, 0];
  let stroke = null, turn = 0;

  const em = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: BASE_R, a: 1, mat: 0, fx: 0,
    color: o.color,
    /** properties of the current brush, refreshed by begin() */
    brush: null, brushMat: MAT.B4, m: MATERIALS[MAT.B4], baseR: BASE_R, brushFx: 0,
    total: 0,

    /** call at the top of a tool's step: reads the live brush and points the budget at this stroke */
    begin(s) {
      stroke = s;
      const b = app.store.state.brush;
      em.brush = b;
      em.brushMat = bristolToMat(b.consistency);
      em.m = MATERIALS[em.brushMat];
      em.baseR = BASE_R * em.m.size * rMul(sat(b.size));
      em.brushFx = (b.glow ? FX.GLOW : 0) | (b.sparkle ? FX.SPARKLE : 0) | (b.steam ? FX.STEAM : 0);
      em.a = 1;
    },

    /** 1 = plenty of room in the sim ... 0 = full. Slows feeding long before emit() starts failing. */
    room() {
      const max = app.sim.max | 0;
      if (!max) return 1;
      const free = (max - (app.sim.n | 0)) / max;
      return free < 0.006 ? 0 : 0.12 + 0.88 * sat((free - 0.03) / 0.22);
    },
    /** how many more particles fit right now */
    space() {
      const max = app.sim.max | 0;
      return max ? Math.max(0, max - (app.sim.n | 0) - 16) : 1e6;
    },
    /** most fires per second for one copy */
    capPerCopy() { return (RATE_CAP * em.room()) / sym.n; },
    /** wanted fires per second for a single brush -> fires per second for each symmetry copy.
     *  Copies share: 12-fold symmetry costs about what 6 brushes would, and never beats the cap. */
    share(rate) {
      const n = sym.n;
      return Math.min((rate * (1 + 0.5 * (n - 1))) / n * em.room(), em.capPerCopy());
    },

    tint(along, lane, shade = 0) {
      pickColor(em.brush, em.color, along, lane, app.rng.signed(), 1, shade);
    },

    /** maybe turn what is about to be fired into a kernel or a seed. true = it was swapped. */
    corn(scale = 1) {
      const c = em.brush.corn;
      if (!(c > 0)) return false;
      const k = app.rng.next();
      if (k < c * 0.13 * scale) {
        em.mat = MAT.CORN;
        cornColor(em.color, app.rng.signed());
      } else if (k < c * 0.17 * scale) {
        em.mat = MAT.SEED;
        seedColor(em.color, app.rng.next());
      } else return false;
      // kernels are kernel-sized whatever the brush, or a big brush would spit out corn on the cob
      em.r = BASE_R * MATERIALS[em.mat].size * app.rng.range(0.95, 1.3) * clamp(0.8 + em.brush.size * 0.5, 0.8, 1.2);
      em.fx = em.brushFx & FX.SPARKLE;
      return true;
    },

    /**
     * Emit one particle per symmetry copy.
     * @param {Int32Array} [strands] strand ids, one per copy starting at `base`
     * @param {boolean} [free] do not charge the budget (one-off gobs that sized themselves with space())
     * @returns {boolean} false when the budget is spent
     */
    fire(strands, base = 0, free = false) {
      const n = sym.n;
      if (!free) {
        if (stroke.tokens < n) return false;
        stroke.tokens -= n;
      }
      const sim = app.sim;
      o.z = Math.max(0, em.z); o.vz = em.vz; o.r = clampR(em.r); o.a = em.a; o.mat = em.mat; o.fx = em.fx;
      for (let i = 0; i < n; i++) {
        sym.map(i, em.x, em.y); sym.vec(i, em.vx, em.vy);
        o.x = sym.x; o.y = sym.y; o.vx = sym.vx; o.vy = sym.vy;
        o.strand = strands ? strands[base + i] : 0;
        sim.emit(o);
      }
      em.total += n;
      return true;
    },

    /** a faint whiff off fresh paint, and a little smell for the flies. Call every step; it paces itself. */
    whiff(s, dt, x, y, strength) {
      s.whiffT -= dt;
      if (s.whiffT > 0) return;
      s.whiffT = 0.075;
      const b = em.brush, runny = MATERIALS[em.brushMat].runny;
      // one copy per whiff, taking turns: a dozen splats at once would cost more than it shows
      turn = (turn + 1) % sym.n;
      sym.map(turn, x, y);
      gasTint(b.color, tint);
      const w = wisp.wisp;
      w[0] = tint[0]; w[1] = tint[1]; w[2] = tint[2];
      w[3] = clamp((0.035 + 0.07 * runny + (b.steam ? 0.16 : 0)) * strength, 0, 0.4);
      const px = sym.x, py = sym.y;
      sym.vec(turn, s.vx, s.vy);
      app.gas.splat(px, py, clamp(sym.vx * 0.12, -160, 160) + app.rng.signed() * 26,
        clamp(sym.vy * 0.12, -160, 160) - 34 - (b.steam ? 40 : 0), 20 + 36 * b.size, wisp);
      for (let i = 0; i < sym.n; i++) { sym.map(i, x, y); app.smell.add(sym.x, sym.y, 0.022 * strength / Math.sqrt(sym.n)); }
    },
    /** a one-off puff of gas in a given colour */
    puff(x, y, vx, vy, radius, color, a) {
      const w = wisp.wisp;
      w[0] = color[0]; w[1] = color[1]; w[2] = color[2]; w[3] = a;
      app.gas.splat(x, y, vx, vy, radius, wisp);
    },
  };
  return em;
}
