// Round the Bend, the rules: the planner. It swims a drain with nothing but the two leans, changing its mind only every TICK steps
// (0.125 s), in the race's own arithmetic, and goes back on its choices when they end at a wall. What it returns can be played back.
import { advance, listThings, HZ } from './step.js';
import { steerErr } from './pilot.js';
import { setThing } from './things.js';
import { TUNE } from './tune.js';

export const TICK = 15, F = 15;      // F numbers to remember a poop by
export function newSwimmer(D, side = 0) { const g = D.segs[0]; return { x: g.x[0] + g.ty[0] * side, y: g.y[0] - g.tx[0] * side, a: Math.atan2(g.ty[0], g.tx[0]), v: TUNE.speed, turn: 0, steer: 1, seg: 0, k: 0, k2: 0, alt: -1, i: 0, s: 0, side, slow: false, w: g.w[0], room: g.w[0] }; }
const save = (q, B, o) => { B[o] = q.x; B[o + 1] = q.y; B[o + 2] = q.a; B[o + 3] = q.v; B[o + 4] = q.turn; B[o + 5] = q.steer; B[o + 6] = q.seg; B[o + 7] = q.k; B[o + 8] = q.k2; B[o + 9] = q.alt; B[o + 10] = q.i; B[o + 11] = q.s; B[o + 12] = q.side; B[o + 13] = q.slow ? 1 : 0; };
const back = (q, B, o) => { q.x = B[o]; q.y = B[o + 1]; q.a = B[o + 2]; q.v = B[o + 3]; q.turn = B[o + 4]; q.steer = B[o + 5]; q.seg = B[o + 6]; q.k = B[o + 7]; q.k2 = B[o + 8]; q.alt = B[o + 9]; q.i = B[o + 10]; q.s = B[o + 11]; q.side = B[o + 12]; q.slow = B[o + 13] === 1; };

/**
 * plan(D, things, { arm: 0 | 1 (which arm of every fork) or arms, margin (units kept from every wall and thing), t0, from (a poop to start from), until (course distance), budget })
 * -> { ok, s (how far it got), time, room (the least room it had), leans (one a tick), steps }
 */
export function plan(D, all, o = {}) {
  const by = o.by || listThings(D, all), arms = o.arms || new Int8Array(D.segs.length).fill(o.arm ? 1 : 0), margin = o.margin || 0, r = TUNE.r + margin, t0 = o.t0 || 0, until = o.until || D.length - 0.5, tick = o.tick || TICK;
  const law = { arms, look: o.look || 105, lead: 0.045, r, picks: false, wise: false, off: 0 };
  const q = newSwimmer(D, o.side || 0); if (o.from) for (const k in q) q[k] = o.from[k]; if (o.steer) q.steer = o.steer;
  const cap = 2400, B = new Float64Array(cap * F), leans = new Int8Array(cap), tried = new Uint8Array(cap), low = new Float64Array(cap + 1), dead = new Set();
  let n = 0, steps = 0, budget = o.budget || 60000, far = q.s, ok = false; low[0] = 1e9; save(q, B, 0); tried[0] = 0;
  const key = () => ((((q.seg * 1024 + (q.i | 0)) * 64 + ((q.side + 160) / 5 | 0)) * 64 + (((q.a % 6.2832) + 6.2832) / 0.2 | 0)) * 32 + ((q.turn + 6) * 2.5 | 0));
  while (steps < budget) {
    if (n >= cap - 1) break;
    back(q, B, n * F);
    if (tried[n] === 3) { dead.add(key()); if (--n < 0) break; continue; }      // neither lean works from here
    let lean;
    if (!tried[n]) lean = steerErr(q, D, by, t0 + n * tick / HZ, law) > 0 ? -1 : 1; else lean = tried[n] === 1 ? 1 : -1;
    tried[n] |= lean < 0 ? 1 : 2; q.steer = lean; leans[n] = lean;
    let min = low[n], hit = false, done = false;
    for (let c = 1; c <= tick; c++) {
      steps++;
      const e = advance(q, D, by, t0 + (n * tick + c) / HZ, r, 1); if (e < min) min = e;
      if (e < 0) { hit = true; break; }
      if (q.s >= until) { done = true; break; }
    }
    if (q.s > far) far = q.s;
    if (hit) continue;
    n++; low[n] = min;
    if (done) { ok = true; break; }
    save(q, B, n * F); tried[n] = 0;
    if (dead.size && dead.has(key())) tried[n] = 3;
  }
  for (const th of all) if (th.move) setThing(th, D.segs, 0);
  return { ok, s: far, time: n * tick / HZ, room: ok ? low[n] + margin : 0, leans: leans.slice(0, n), tick, steps };
}
