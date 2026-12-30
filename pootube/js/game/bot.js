// A simple pair of hands: for the tests (every course can be done by them) and for ?auto. It knows only what the rim shows: what lands next, and the pool.
//   late: seconds after one lot has landed before it sees where to go for the next; blur: how far off it judges a place (radians)
import { TUNE as T, TAU, THINGS, wrap } from '../core/catalog.js';
import { createPlanner, PN, PC, DU } from './plan.js';
const N = 240, C = TAU / N, LOOK = 2.2;
export function createBot({ late = 0, blur = 0, greedy = false, seed = 7 } = {}) {
  const bad = new Uint8Array(N); let fresh = true, row = -1, group = -1, seen = false, from = 0, off = 0, s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  /* In the stomach (Round 2) it looks 2.2 s ahead, as far as the rings that are plain to see (the acid too), but at what is made on the rim itself only once it is marked. It tries
     "stand still", then "go that way for a while and stop", the shortest first; if nothing so simple does, any way that comes through at all. */
  let plan = null, of = null, again = 0, dir = 0, held = 0; const near = [];
  function stomach(run, p) {
    const q = run.players[p], S = run.state, all = run.course.things; if (of !== run) { of = run; plan = createPlanner(run.course, 0.9); again = 0; } if (S.time < again && again - S.time < 0.2) { run.turn(p, dir); return; } again = S.time + 0.05;
    near.length = 0; let next = -1; for (let i = Math.max(0, run.debug.head - 30); i < all.length && all[i].t <= S.time + LOOK; i++) { const th = all[i]; if (th.t > S.time + run.warn + (th.lead || 0) && (th.fall || THINGS[th.kind].rim)) continue; if (th.fam === 'pick' || th.t + (th.last || 0) < S.time) continue; if (th.t > S.time) { if (next < 0) { next = th.group; if (next !== group) { group = next; from = S.time + late; off = rnd() * 2 * blur; } } if (S.time < from) break; } near.push(th); }
    const n = Math.floor(LOOK / DU), k0 = q.held > 0 ? Math.ceil(q.held / DU) : 0, V = T.spin * DU * 0.95; plan.lay(S.time, n, near, off, 3, 0.06); const dry = plan.dry, me = q.a + q.v * T.ease / 1.6, lag = T.spin * T.ease / 1.6; // me: where letting go now would leave it
    const clear = (g, go) => { let a = me; for (let k = 0; k <= n; k++) { if (!dry[k][plan.cell(a)] || (k > k0 && k <= k0 + go + 1 && !dry[k][plan.cell(a - g * lag)])) return k; const b = run.course.shove(S.time + k * DU, S.time + k * DU + DU); if (k >= k0) a += b * 1 + (k < k0 + go ? g * V : g || k < k0 ? 0 : -b); } return 99; };
    const braced = run.course.push(S.time), still = clear(0, 0); if (!braced) held = me; if (still === 99) { dir = braced && wrap(me - held) * braced > 0 ? Math.sign(braced) : 0; if (greedy && !braced) for (let j = run.debug.head; j < all.length && all[j].t < S.time + 1; j++) if (all[j].fam === 'pick' && !all[j].acid) { const d = wrap(all[j].a - me), g = d > 0 ? 1 : -1; if (Math.abs(d) > 0.06 && clear(g, Math.ceil(Math.abs(d) / V)) === 99) dir = -g; break; } run.turn(p, dir); return; }
    let best = 0, most = still, way = 0, far = 0; for (let go = 1; go < 26 && !way; go++) for (const g of dir > 0 ? [-1, 1] : [1, -1]) { const c = clear(g, go); if (c === 99) { way = g; far = go; break; } if (c > most) { most = c; best = g; } }
    held = me; if (far > 6) { plan.lay(S.time, n, near, off, 2); if (clear(0, 0) === 99) way = 2; } // a long way to more room, when there is just enough here
    for (let i = 0; i < 3 && !way; i++) { if (i) plan.lay(S.time, n, near, off, i === 1 ? 2 : 0); if (i === 1 && clear(0, 0) === 99) { way = 2; break; } plan.solve(i < 2 ? 0.72 : 0.95); const c = plan.cell(q.a), l = plan.live[1]; for (let k = 0; k <= 4 && !way; k++) for (const g of [1, -1]) if (l[(c + g * k + PN) % PN]) { way = k ? g : 2; break; } }
    if (!way) way = best;
    dir = way === 2 ? 0 : -way; run.turn(p, dir);
  }
  return function think(run, p) {
    const q = run.players[p], S = run.state, all = run.course.things; if (S.phase !== 'run' || q.gone || q.fly >= 0) { run.turn(p, 0); return; }
    if (S.zone === 1 || (S.zone === 0 && S.time > run.course.zones[0].to - 0.6)) { stomach(run, p); row = -1; return; }
    let i = run.debug.head; while (i < all.length && all[i].fam === 'pick') i++; const th = all[i], t = th ? th.t : 1e9;
    if (t !== row) { if (!th || th.group !== group) from = S.time + late; row = t; group = th ? th.group : -1; off = rnd() * 2 * blur; fresh = true; }
    if (S.time < from) { fresh = true; return; }      // still going wherever it was going
    const see = t < S.time + 2.4;
    if (fresh || see !== seen) { fresh = false; seen = see; bad.fill(0); if (see) for (let j = i; j < all.length && all[j].t < t + 0.001; j++) { const o = all[j]; if (o.fam === 'pick') continue; const w = o.w + T.hit + 0.05; for (let c = 0; c < N; c++) if (Math.abs(wrap(c * C - o.a - off)) < w) bad[c] = 1; } }
    const me = ((Math.round(q.a / C) % N) + N) % N, ok = (c) => !bad[c], deep = (c) => { for (let k = -2; k <= 2; k++) if (!ok((c + k + N) % N)) return false; return true; };
    if (deep(me)) { let dir = 0; if (greedy) for (let j = run.debug.head; j < all.length && all[j].t < Math.min(t + 0.01, S.time + 1.2); j++) if (all[j].fam === 'pick') { const d = wrap(all[j].a - q.a); let clear = true; const n = Math.round(Math.abs(d) / C), g = d < 0 ? -1 : 1; for (let k = 0; k <= n; k++) if (!deep((me + g * k + N) % N)) clear = false; if (clear && Math.abs(d) > 0.06) dir = d > 0 ? -1 : 1; if (clear) break; } run.turn(p, dir); return; }
    for (let k = 1; k <= N; k++) for (const g of [1, -1]) { // the nearest good place
      const c = (me + g * k + N * 2) % N; if (!deep(c)) continue; run.turn(p, g > 0 ? -1 : 1); return; }
    run.turn(p, 0);
  };
}
