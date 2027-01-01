// The joints a toy hangs on (CONTRACT.md 7.2), tried with one made-up toy: node dev/toy-joints.mjs
globalThis.JOINTS_TOY = true;
const { TOYS } = await import('../js/shaft/toys/index.js'); const { Sim, CAT, RUN } = await import('../js/shaft/sim.js');
const seen = { make: 0, reset: 0, step: 0, touch: 0, after: 0, blocked: 0 };
TOYS.joints = {
  make(sim, d) { seen.make++; const t = { ...d, box: [d.x - 80, d.y - 80, d.x + 80, d.y + 80], has: null, t: 0 }; t.b = sim.phys.addBody({ shape: 'circle', r: d.r, x: d.x, y: d.y, type: 'static', restitution: 0.4, cat: CAT.KNOB, user: { toy: t, kind: 'toy', part: 'knob' } }); return t; },
  reset() { seen.reset++; }, step(sim, t, dt) { seen.step++; if (t.has) { t.t += dt; t.has.b.x = t.x; t.has.b.y = t.y - 60; if (t.t > 0.4) { sim.release(t.has, 200, -500); t.has = null; t.cool = 1; } } else if (t.cool > 0) t.cool -= dt; },
  touch(sim, t, ball, h) { seen.touch++; if (h.began && h.part === 'knob' && !t.has && !(t.cool > 0)) { sim.good(100, h.x, h.y, 'joints', ball); sim.seize(ball, t); t.has = ball; t.t = 0; } },
  after() { seen.after++; }, blocked(sim, t, x, y, r) { seen.blocked++; return Math.hypot(x - t.x, y - t.y) < r + t.r; },
};
const level = (await import('../js/shaft/lab/joints.js')).default; let bad = 0; const ok = (c, what) => { console.log((c ? '  ok  ' : '  NO  ') + what); if (!c) bad++; };
const run = (seed) => { const sim = new Sim({ seed, level }), q = sim.table(0, 'rabbit'), ev = {}; let n = 0, held = 0; while (q.alive && q.table === 0 && q.mode !== 'ride' && n < 20000) { if (n % 90 === 0) sim.hold('L', n % 180 === 0), sim.hold('R', n % 180 !== 0); sim.step(); for (const e of sim.events) ev[e.type] = (ev[e.type] || 0) + 1; sim.events.length = 0; if (q.mode === 'held') held++; n++; } return { q, sim, ev, n, held }; };
let goods = 0, helds = 0, ends = 0; const a = run(5), b = run(5); for (let s = 1; s <= 30; s++) { const r = run(s); goods += r.ev.good || 0; helds += r.held; if (r.n < 20000) ends++; }
ok(seen.make === 32 && seen.reset >= 32, `made once a game, reset for every poo (${seen.make}, ${seen.reset})`); ok(seen.step > 1000 && seen.after > 1000, `stepped, and asked after the physics (${seen.step}, ${seen.after})`);
ok(seen.touch > 0 && goods > 0 && helds > 0, `touched ${seen.touch} times, ${goods} good things, held for ${helds} steps in 30 drops`); ok(ends === 30, `every drop left the table: ${ends} of 30`);
ok(JSON.stringify([a.q.b.x, a.q.extra, a.n]) === JSON.stringify([b.q.b.x, b.q.extra, b.n]), 'the same seed twice is the same drop'); ok(level.lamps.length === 3 && level.toys.length === 1 && level.toys[0].y > 2000, 'the kit put the toy and the lamps where the table is');
process.exitCode = bad ? 1 : 0;
