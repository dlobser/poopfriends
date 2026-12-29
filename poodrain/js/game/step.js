// Round the Bend, the rules: one fixed step of one poop in the drain. Shared by the race and the planner, line for line.
import { TUNE } from './tune.js';
import { move, where, speedOf } from './swim.js';
import { gapTo, jetPush, setThing } from './things.js';

export const HZ = TUNE.hz, H = 1 / TUNE.hz;
export const HIT = { th: null, gap: 0, jet: null };      // what the last advance() found: the nearest solid thing, how far, and the jet it is in

function things(q, D, list, i, t, r) {
  const g = list.g; let th, d;
  for (let c = 0; c < list.length; c++) {
    th = list[c]; if (th.state !== 'there' || th.pick) continue;
    d = (th.i0 - i) * g.ds; if (d > th.reach + (th.move === 2 ? th.span * g.ds : 0) || d < -th.reach) continue;
    if (th.move) setThing(th, D.segs, t);
    if (th.solid) { const e = gapTo(th, q.x, q.y, r); if (e < HIT.gap) { HIT.gap = e; HIT.th = th; } }
    else if (th.soft === 'slow') { if (gapTo(th, q.x, q.y, 0) < 0) q.slow = true; }
    else { const p = jetPush(th, q.x, q.y); if (p > 0) { HIT.jet = th; q.x += Math.cos(th.a) * p * TUNE.push * H; q.y += Math.sin(th.a) * p * TUNE.push * H; } }
  }
}
/** Swim one step. `t`: the race's time at the end of it; `r`: the poop's radius; `mul`: chili. Returns how far it is from the nearest wall or solid thing (below 0: a hit). */
export function advance(q, D, by, t, r, mul) {
  move(q, speedOf(D.segs[q.seg].zone) * (q.slow ? TUNE.slow : 1) * mul, H);
  q.slow = false; HIT.th = null; HIT.gap = 1e9; HIT.jet = null;
  things(q, D, by[q.seg], q.i, t, r); if (q.alt >= 0) things(q, D, by[q.alt], q.k2, t, r);
  where(q, D);
  const wall = q.room - r;
  if (HIT.gap < wall) return HIT.gap;
  HIT.th = null; return wall;
}
/** The things of each pipe, with the pipe itself on the list. */
export function listThings(D, all) { const by = D.segs.map((g) => { const l = []; l.g = g; return l; }); for (const th of all) by[th.seg].push(th); return by; }
