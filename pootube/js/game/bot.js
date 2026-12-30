// A simple pair of hands: for the tests (every course can be done by them) and for ?auto. It knows only what the rim shows: what lands next, and the pool.
//   late: seconds after one lot has landed before it sees where to go for the next; blur: how far off it judges a place (radians)
import { TUNE as T, TAU, wrap } from '../core/catalog.js';
const N = 240, C = TAU / N;
export function createBot({ late = 0, blur = 0, greedy = false, seed = 7 } = {}) {
  const bad = new Uint8Array(N), wall = new Uint8Array(N); let fresh = true, soaked = false, row = -1, group = -1, seen = false, from = 0, off = 0, s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  return function think(run, p) {
    const q = run.players[p], S = run.state, all = run.course.things; if (S.phase !== 'run' || q.gone || q.fly >= 0) { run.turn(p, 0); return; }
    let i = run.debug.head; while (i < all.length && all[i].fam === 'pick') i++; const th = all[i], t = th ? th.t : 1e9;
    if (t !== row) { if (!th || th.group !== group) from = S.time + late; row = t; group = th ? th.group : -1; off = rnd() * 2 * blur; fresh = true; }
    if (S.time < from) { fresh = true; return; }      // still going wherever it was going
    let wet = 0; if (S.zone < 2 && S.zone + S.time > 1) for (let e = Math.min(t, S.time + 2.4) + 1.25, u = S.time; ; u = Math.min(e, u + 0.1)) { wet = Math.max(wet, run.course.pool(u)); if (u >= e) break; }
    const see = t < S.time + 2.4; if (wet > 0.02) { for (let c = 0; c < N; c++) wall[c] = Math.abs(wrap(c * C)) < wet + 0.12 ? 1 : 0; soaked = true; } else if (soaked) { wall.fill(0); soaked = false; }
    if (fresh || see !== seen) { fresh = false; seen = see; bad.fill(0); if (see) for (let j = i; j < all.length && all[j].t < t + 0.001; j++) { const o = all[j]; if (o.fam === 'pick') continue; const w = o.w + T.hit + 0.05; for (let c = 0; c < N; c++) if (Math.abs(wrap(c * C - o.a - off)) < w) bad[c] = 1; } }
    const me = ((Math.round(q.a / C) % N) + N) % N, ok = (c) => !bad[c] && !wall[c], deep = (c) => { for (let k = -2; k <= 2; k++) if (!ok((c + k + N) % N)) return false; return true; };
    if (deep(me)) { let dir = 0; if (greedy) for (let j = run.debug.head; j < all.length && all[j].t < Math.min(t + 0.01, S.time + 1.2); j++) if (all[j].fam === 'pick') { const d = wrap(all[j].a - q.a); let clear = true; const n = Math.round(Math.abs(d) / C), g = d < 0 ? -1 : 1; for (let k = 0; k <= n; k++) if (!deep((me + g * k + N) % N)) clear = false; if (clear && Math.abs(d) > 0.06) dir = d > 0 ? -1 : 1; if (clear) break; } run.turn(p, dir); return; }
    for (let k = 1; k <= N; k++) for (const g of [1, -1]) { // the nearest good place, not through the pool unless it stands in it
      const c = (me + g * k + N * 2) % N; if (!deep(c)) continue; let through = false; for (let m = 1, left = !wall[me]; m < k; m++) { const e = (me + g * m + N * 2) % N; if (!wall[e]) left = true; else if (left || e === 0) { through = true; break; } } if (through) continue; run.turn(p, g > 0 ? -1 : 1); return; }
    run.turn(p, 0);
  };
}
