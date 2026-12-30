// Round the Bend, the rules: is sliding along a wall slower than riding the middle? node poodrain/dev/slide-test.mjs [drains per size, default 100]
// Each bot swims a two-person race with the other poop parked in the bowl, down to the outfall. left / right: one press at GO and never again.
// none: never presses at all. middle: the planner's steering law with a person's hands (a tap no oftener than every 0.125 s), taking no pickups on purpose.
import { buildDrain, createRace } from '../js/game/index.js';
import { steerErr } from '../js/game/pilot.js';
import { listThings } from '../js/game/step.js';
import { TUNE } from '../js/game/tune.js';

const two = [{ friend: 'rabbit' }, { friend: 'cow' }], f = (v, n = 1) => (+v).toFixed(n);
export function swim(drain, bot, diff = 'easy', seed = 1) {
  const r = createRace({ drain, players: two, diff, seed }), q = r.poops[0]; while (r.state.phase === 'count') r.step(1 / 60); r.poops[1].state = 'bowl';
  const by = listThings(drain, r.things), o = { arms: new Int8Array(drain.segs.length), look: 105, lead: 0.045, r: TUNE.r + 6, picks: false, wise: true, off: 0 };
  if (bot === 'left') r.steer(0, -1); else if (bot === 'right') r.steer(0, 1);
  let since = 1, n = 0, hard = 0, soft = 0, wall = 0, stuck = 0;
  while (r.state.phase === 'run' && r.time < 900) {
    if (bot === 'middle' && (since += 1 / 120) >= 0.125 && q.state === 'swim') { const e = steerErr(q, drain, by, r.time, o), d = e > 0 ? -1 : 1; if (d !== q.steer && Math.abs(e) > 0.03) { r.steer(0, d); since = 0; } }
    r.step(1 / 120); n++; if (q.state === 'swim' && q.room - q.r < 2) wall++; for (const e of r.events) if (e.p === 0) { if (e.type === 'hit') { if (e.soft) soft++; else hard++; } else if (e.type === 'stuck') stuck++; }
  }
  return { ok: q.state === 'done', time: q.time, hard, soft, stuck, wall: wall / n };
}
/** -> true when no slider was ever the faster and each took clearly longer on average */
export function slideTest(seeds, say = console.log) {
  let good = true;
  for (const things of [true, false]) for (const diff of things ? ['easy', 'hard'] : ['easy']) for (const size of ['short', 'normal', 'long']) {
    const M = [], B = { left: [], right: [], none: [] };
    for (let s = 1; s <= seeds; s++) { let d = buildDrain({ seed: s, size }); if (!things) d = { ...d, things: [] }; const m = swim(d, 'middle', diff, s); M.push(m); for (const b in B) { const w = swim(d, b, diff, s); w.x = w.time / m.time; w.seed = s; if (!w.ok || !m.ok) { good = false; say(`  FAILED: ${size} ${s} ${b} did not get out`); } B[b].push(w); } }
    const avg = (l, k) => l.reduce((a, e) => a + e[k], 0) / l.length;
    say(`  ${size}, ${diff}, ${things ? 'as built' : 'nothing in the pipes'}: middle ${f(avg(M, 'time'))} s (${f(avg(M, 'hard'), 2)} bumps, ${f(avg(M, 'soft'), 2)} scrapes)`);
    for (const b in B) { const L = B[b], x = L.map((e) => e.x).sort((p, q) => p - q), faster = x.filter((e) => e <= 1).length; if (faster || avg(L, 'x') < 1.3) good = false;
      say(`    ${b.padEnd(5)} ${f(avg(L, 'time'))} s, ${f(100 * avg(L, 'x') - 100, 0)}% longer on average, least ${f(100 * x[0] - 100, 0)}% (drain ${L.find((e) => e.x === x[0]).seed}), most ${f(100 * x[x.length - 1] - 100, 0)}%; faster on ${faster} of ${seeds}; at the wall ${f(100 * avg(L, 'wall'), 0)}% of the time, ${f(avg(L, 'hard'))} bumps, ${f(avg(L, 'soft'))} scrapes`); }
  }
  return good;
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('slide-test.mjs')) { const ok = slideTest(+process.argv[2] || 100); console.log(ok ? 'sliding is always the slower way down' : 'FAILED'); process.exit(ok ? 0 : 1); }
