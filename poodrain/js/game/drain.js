// Round the Bend, the rules: buildDrain. Dig it, dress it, and have the planner swim it down both arms of every fork; take out what
// cannot be passed, and throw the whole thing away if the pipe itself cannot.
import { SIZES } from './tune.js';
import { createRng, mix } from './rng.js';
import { layPipes } from './generator.js';
import { dress } from './dress.js';
import { plan } from './plan.js';

export const MARGIN = 6;      // the planner must get through with this much room to spare everywhere, besides the poop's own size
const SIZE_NO = { short: 1, normal: 2, long: 3 };

export function buildDrain({ seed = 1, size = 'normal' } = {}) {
  if (!SIZES[size]) size = 'normal'; seed = seed | 0;
  let spare = null;
  for (let go = 0; go < 12; go++) {
    const L = layPipes(createRng(mix(seed, SIZE_NO[size], go)), size); if (!L) continue;
    const D = { seed, size, length: L.length, segs: L.segs, bowl: L.bowl, end: L.end, zones: L.zones, things: [], bounds: L.bounds, tries: go + 1, mended: 0, proof: null };
    D.things = dress(L, createRng(mix(seed, SIZE_NO[size], go, 77)));
    if (prove(D)) return D;
    if (!spare) { const keep = D.things; D.things = keep.filter((t) => !t.solid && t.soft !== 'push'); if (prove(D)) spare = D; }
  }
  if (spare) return spare;
  throw new Error(`drain ${seed} (${size}) would not come out`);      // has never been seen: dev/game-test.mjs
}
/** Both arms of every fork, at two different moments of whatever moves. Takes out what is in the way; false if the pipe itself is. */
function prove(D) {
  D.proof = [];
  for (let c = 0; c < 2; c++) {
    for (let mend = 0; ; mend++) {
      const p = plan(D, D.things, { arm: c, margin: MARGIN, t0: c * 1.7, side: c ? 18 : -18, steer: c ? -1 : 1, budget: 40000 });
      if (p.ok) { D.proof.push({ time: p.time, room: p.room }); break; }
      let bad = null; for (const th of D.things) if ((th.solid || th.soft === 'push') && th.s < p.s + 90 + (th.span || 0) * 10 && th.s > p.s - 420 && (!bad || Math.abs(th.s - p.s) < Math.abs(bad.s - p.s))) bad = th;
      if (!bad || mend > 9) return false;
      D.things.splice(D.things.indexOf(bad), 1); D.mended++;
    }
  }
  D.things.forEach((th, i) => { th.id = i; }); return true;
}
