// Plays the course and says how honest its pars are.   node dev/course-solve.mjs [--seeds 1,2,3] [--to 150] [--step 1] [--animals rabbit,wombat,elephant] [--cheap] [--hand 1] [--jobs 3] [--list]
// The player tries a net of strokes in the real world (world.debug.simulate) from where he stands, takes the one that leaves him best placed
// allowing for a shaky hand, and then plays it with a shaky hand: --hand 1 is a decent player (his pull is off by about 3.5 %, his aim by 1.7 degrees).
// --cheap uses the planner's own ball instead of the world: only for building the course. Runs in several processes, writes one line per hole.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hole, expected } from '../js/course/index.js';
import { Table, plan } from '../js/course/plan.js';
import { dice } from '../js/course/rng.js';
import { PHYS } from '../js/core/catalog.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, has = (k) => process.argv.includes('--' + k);
const HAND = +arg('hand', 1.6), CHEAP = has('cheap'), MAX = 14;
const speed = (p) => PHYS.minLaunch + (PHYS.maxLaunch - PHYS.minLaunch) * p;

async function play(seed, n, animal, rep = 0) {
  const t0 = performance.now(), L = hole(seed, n), ms = performance.now() - t0, D = dice(seed, n, 99, animal.length, rep), P = plan(L);
  let shot;
  if (CHEAP) { const T = new Table(L); shot = (x, y, a, p) => { const e = T.shoot(x, y, a, speed(p)); return { x: e.x, y: e.y, holed: e.code === 'cup', out: e.code === 'far' || e.code === 'water' || e.code === 'lost' ? e.code : null }; }; }
  else {
    const { createWorld } = await import('../js/game/index.js');
    let w = createWorld({ level: L, animal, seed: 1, arrive: 'pop' }); for (let k = 0; k < 400 && w.state.phase !== 'aim'; k++) w.step(1 / 60);
    shot = (x, y, a, p) => { const r = w.debug.simulate(a, p, { from: { x, y } }); return { x: r.end.x, y: r.end.y, holed: r.holed, out: r.out === 'stuck' ? null : r.out }; };
    shot.real = (x, y, a, p) => {          // the stroke itself, really played: what it knocks over stays knocked over
      w.debug.place(x, y); w.debug.fire(a, p, {}); for (let k = 0; k < 1500 && w.state.phase !== 'flight'; k++) w.step(1 / 60);
      for (let k = 0; k < 1500 && w.state.phase !== 'aim' && w.state.phase !== 'holed' && w.state.phase !== 'done'; k++) w.step(1 / 60);
      const s = w.state; return { x: s.lie.x, y: s.lie.y, holed: s.phase === 'holed' || s.phase === 'done', out: s.last === 'stuck' ? null : s.last, set: true };
    };
  }
  const worth = (x, y) => { let b = 9, m = 1e9; for (const l of P.lies) { const d = Math.hypot(l.x - x, 2 * (l.y - y)); if (d < m) { m = d; b = l.v; } } return b + Math.min(1, m / 900); };
  let x = L.tee.x, y = L.tee.y, strokes = 0, holed = false; const log = [];
  const been = [], again = (x, y) => Math.min(2.5, been.reduce((s, b) => s + (Math.abs(b[0] - x) < 130 && Math.abs(b[1] - y) < 90 ? 0.25 : 0), 0) ** 1.5);      // he does not go on doing what did not help
  const cost = (e) => (e.holed ? 0 : e.out === 'far' ? P.lies[0].v + 0.8 + again(L.tee.x, L.tee.y) : e.out ? worth(x, y) + again(x, y) + 0.8 : worth(e.x, e.y) + again(e.x, e.y));
  const tried = [], stale = (a, p) => tried.reduce((s, t) => s + (Math.hypot(t.x - x, t.y - y) < 60 && Math.abs(t.a - a) < 0.2 && Math.abs(t.p - p) < 0.15 ? 0.7 : 0), 0);      // nor try the same stroke from the same spot for ever
  while (strokes < MAX && !holed) {
    been.push([x, y]);
    const side = P.lies.length && L.toilets[L.cup].x >= x ? 0 : Math.PI, list = [];
    const near = Math.abs(L.toilets[L.cup].x - x) < 900;
    for (const back of [0, 1]) for (const u of back ? [0.2, 0.6, 1.2] : [0.12, 0.35, 0.58, 0.8, 1.0, 1.2, 1.38]) for (let k = 0; k < (back ? 5 : 14); k++) {
      let p = back ? k / 5 : near ? (k / 13) ** 1.5 : (k + 1) / 14; const a = (side ? 1 : 0) ^ back ? Math.PI + u : -u; list.push({ a, p, u, c: cost(shot(x, y, a, p)) + stale(a, p) });
    }
    // round the best few: again, a little to each side, as a shaky hand would play them
    for (let round = 0; round < 2; round++) {
      list.sort((q, r) => (q.m ?? q.c + 0.4) - (r.m ?? r.c + 0.4));
      for (const s of list.slice(0, round ? 5 : 9)) {
        const tries = round ? [[0.5, 1], [-0.5, 1]] : [[0, 0.02], [0, -0.02], [0, 0.045], [0, -0.045]];
        for (const [da, dp] of tries) { const a = s.a + da * 0.03, p = Math.max(0, Math.min(1, s.p + (round ? 0 : dp))); const e = shot(x, y, a, p), c = cost(e); s.t = (s.t ?? s.c) + c; s.k = (s.k ?? 1) + 1; s.m = s.t / s.k; if (!round) list.push({ a, p, c }); }
      }
    }
    for (const s of list) if (s.m != null) s.m += stale(s.a, s.p); list.sort((q, r) => (q.m ?? 99) - (r.m ?? 99)); const s = list[0]; tried.push({ x, y, a: s.a, p: s.p });
    const g = () => D.R() + D.R() + D.R() + D.R() - 2, a = s.a + g() * 1.73 * 0.03 * HAND, p = Math.max(0, Math.min(1, s.p * (1 + g() * 1.73 * 0.035 * HAND) + g() * 1.73 * 0.006 * HAND));
    const e = shot.real ? shot.real(x, y, a, p) : shot(x, y, a, p); strokes++; log.push(`${(a * 57.3).toFixed(0)}/${p.toFixed(2)}->${e.holed ? 'cup' : (e.out || '') + Math.round(e.x) + ',' + Math.round(e.y)}`);
    if (e.holed) holed = true; else if (e.set) { x = e.x; y = e.y; } else if (e.out === 'far') { x = L.tee.x; y = L.tee.y; } else if (!e.out) { x = e.x; y = e.y; }
  }
  return { seed, n, animal, par: L.par, strokes, holed, plan: +P.strokes.toFixed(2), exp: +expected(L, P).toFixed(2), cup: L.toilets[L.cup].t, ideas: L.ideas, ms: Math.round(ms), log: log.join('  ') };
}

if (process.send) { process.on('message', async (m) => { if (!m) process.exit(0); try { process.send(await play(...m)); } catch (e) { process.send({ seed: m[0], n: m[1], animal: m[2], error: e.stack.slice(0, 400) }); } }); process.send('ready'); }
else {
  const seeds = arg('seeds', '1,2,3').split(',').map(Number), to = +arg('to', 150), step = +arg('step', 1), animals = arg('animals', 'rabbit,wombat,elephant').split(','), jobs = [], out = [];
  for (const s of seeds) for (let n = +arg('from', 1); n <= to; n += step) for (let k = 0; k < +arg('reps', 1); k++) jobs.push([s, n, animals[jobs.length % animals.length], k]);
  const total = jobs.length, t0 = Date.now(), limit = +arg('seconds', 1e6);
  await Promise.all(Array.from({ length: +arg('jobs', 3) }, () => new Promise((ok) => {
    const c = fork(fileURLToPath(import.meta.url), process.argv.slice(2)); const next = () => { const j = (Date.now() - t0) / 1000 < limit && jobs.shift(); if (j) c.send(j); else { c.send(null); ok(); } };
    c.on('message', (m) => { if (m !== 'ready') out.push(m); next(); });
  })));
  const bad = out.filter((r) => r.error), R = out.filter((r) => !r.error), avg = (l, f) => l.reduce((s, r) => s + f(r), 0) / (l.length || 1);
  if (has('list')) for (const r of R.sort((a, b) => a.seed - b.seed || a.n - b.n)) console.log(JSON.stringify(r));
  if (arg('json')) (await import('node:fs')).writeFileSync(arg('json'), JSON.stringify(R));
  if (R.length) console.log(`${R.length} of ${total} holes in ${Math.round((Date.now() - t0) / 1000)} s, ${CHEAP ? 'the cheap ball' : 'the real world'}, hand ${HAND}`);
  for (const r of bad.slice(0, 5)) console.log('ERROR', r.seed, r.n, r.animal, r.error);
  const row = (name, l) => l.length && console.log(name.padEnd(16), String(l.length).padStart(4), ' finished', String(l.filter((r) => r.holed).length).padStart(4), ' par', avg(l, (r) => r.par).toFixed(2), ' strokes', avg(l, (r) => r.strokes).toFixed(2), ' against par', avg(l, (r) => r.strokes - r.par).toFixed(2), ' within one', Math.round(100 * avg(l, (r) => +(Math.abs(r.strokes - r.par) <= 1))) + '%', ' aces', l.filter((r) => r.strokes === 1).length);
  row('all', R); for (const [a, b] of [[1, 3], [4, 9], [10, 27], [28, 54], [55, 90], [91, 150]]) row(`holes ${a}-${b}`, R.filter((r) => r.n >= a && r.n <= b));
  for (const a of animals) row(a, R.filter((r) => r.animal === a)); for (let p = 2; p <= 6; p++) row('par ' + p, R.filter((r) => r.par === p));
  if (has('ideas')) for (const i of [...new Set(R.flatMap((r) => r.ideas))]) row(i, R.filter((r) => r.ideas.includes(i)));
  for (const r of R.filter((r) => !r.holed)) console.log('NOT FINISHED', JSON.stringify(r));
}
