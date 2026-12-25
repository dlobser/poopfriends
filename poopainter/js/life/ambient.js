// The air over the painting: faint wisps wherever it smells. It remembers roughly what colour lies
// where, so a wisp is tinted by the paint under it.
import { FX, EV } from '../core/consts.js';
import { clamp, lerp, num } from './util.js';

const TW = 24, TH = 24;
const SICK = [0.52, 0.6, 0.2];

export function createAmbient(app, rng) {
  const tint = new Float32Array(TW * TH * 3);
  const dye = { wisp: [0, 0, 0, 0] };
  const c = [0, 0, 0];
  let wait = 0, look = 0, puffs = 0;

  const cell = (x, y) => (clamp((y / app.doc.h * TH) | 0, 0, TH - 1) * TW + clamp((x / app.doc.w * TW) | 0, 0, TW - 1)) * 3;
  function clear() { for (let i = 0; i < tint.length; i++) tint[i] = SICK[i % 3]; }
  clear();

  /** colours lean sickly green; amount stays small, this runs for hours */
  function wisp(x, y, vx, vy, radius, color, amount, sick = 0.4) {
    const w = dye.wisp;
    for (let i = 0; i < 3; i++) w[i] = lerp(Math.max(color[i], 0.12), SICK[i], sick);
    w[3] = amount;
    app.gas.splat(x, y, vx, vy, radius, dye);
  }
  function tintAt(x, y) { const k = cell(x, y); c[0] = tint[k]; c[1] = tint[k + 1]; c[2] = tint[k + 2]; return c; }

  return {
    wisp, clear,
    update(dt) {
      puffs = 0;
      const sim = app.sim, n = sim.n | 0;
      if (n && sim.x && (look -= dt) <= 0) {
        look = 0.05;
        for (let i = 0; i < 5; i++) {
          const j = (rng.next() * n) | 0, x = sim.x[j], y = sim.y[j];
          if (!(x >= 0 && y >= 0 && x <= app.doc.w && y <= app.doc.h) || sim.z[j] > 0) continue;
          const k = cell(x, y);
          tint[k] = lerp(tint[k], sim.cr[j], 0.4); tint[k + 1] = lerp(tint[k + 1], sim.cg[j], 0.4); tint[k + 2] = lerp(tint[k + 2], sim.cb[j], 0.4);
          // hot stuff steams while it is fresh: pale, quick and straight up
          if ((sim.fx[j] & FX.STEAM) && sim.age[j] < 9 && rng.next() < 0.3) {
            c[0] = 0.86; c[1] = 0.88; c[2] = 0.84;
            wisp(x, y, rng.signed() * 15, -rng.range(50, 100), rng.range(9, 18), c, 0.05 * (1 - sim.age[j] / 10), 0.12);
          }
        }
      }
      if ((wait -= dt) > 0) return;
      wait = rng.range(0.16, 0.4);
      let best = 0, bx = 0, by = 0;
      for (let i = 0; i < 5; i++) {
        const x = rng.next() * app.doc.w, y = rng.next() * app.doc.h, s = num(app.smell.at(x, y), 0) * rng.range(0.3, 1);
        if (s > best) { best = s; bx = x; by = y; }
      }
      if (best < 0.07) return;
      wisp(bx, by, rng.signed() * 22, -rng.range(15, 50), rng.range(14, 34), tintAt(bx, by), clamp(0.012 + best * 0.014, 0, 0.045));
    },
    /** a big wet landing burps a little */
    land(ev, o) {
      if (puffs < 2 && ev[o] === EV.LAND && ev[o + 3] > 0.65 && rng.next() < 0.12) {
        puffs++;
        const x = ev[o + 1], y = ev[o + 2];
        wisp(x, y, rng.signed() * 40, -rng.range(20, 70), 12 + ev[o + 3] * 14, tintAt(x, y), 0.05);
      }
    },
  };
}
