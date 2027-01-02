// The rules without a browser: node poowars/dev/rules-test.mjs [maps a shape = 5] [matches a shape = 6] [pairs a level step = 42] [even duels a shape = 0] [only these shapes, a,b,c]
//  1. the same seed and shots give the same match
//  2. every shape, both sides, three winds: does a scan of shots find ones that hurt the other player / hit the stall; are stalls and people at rest where they were put
//  3. planks tear off, a stall can be flattened, nobody sinks into the ground
//  4. the computer against itself: every match ends, how many turns, how long, does any turn break the caps (CONTRACT.md section 2)
//  5. with a fourth number n: n duels a shape between equals (same animal, same skill): does the left or the right do better, or whoever begins
//  6. Steady beats Sleepy, Sharp beats Steady
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { warsMap, check } from '../js/levels/index.js';
import { WARS, ANIMAL_IDS, LAND_IDS as ALL } from '../js/core/catalog.js';
import { createWorld } from '../js/game/index.js';

const DT = 1 / 60, men = (a, b, c, d) => [{ animal: a, name: 'P1', cpu: c }, { animal: b, name: 'P2', cpu: d }];
const CAP = { flight: WARS.airMax + 0.5, settle: WARS.settleMax + 0.5 };
function sunk(w) { for (const m of w.sim.men) if (!m.out && !m.air && w.terrain.solid(m.x, m.y - 40) && w.terrain.solid(m.x, m.y - 90)) return true; return false; }
function match({ land, seed, a = 'rabbit', b = 'penguin', lv = [2, 2], wins = 2, cards = true }) {
  const w = createWorld({ level: warsMap(seed, land), seed, players: men(a, b, ...lv), wins, cards }), st = w.state; let n = 0, turns = 0, last = '', since = 0, bad = '', t0 = -1, longest = 0, levelUps = 0, begun = -1, slow = 0, first = -1, out = 0, picks = 0, hash = 0; const turnT = [], worst = {}, roundTurns = []; let rt = 0;
  for (; n < 60 * 60 * 40 && !st.done; n++) {
    const q0 = performance.now(); w.step(DT); slow = Math.max(slow, performance.now() - q0); if (st.phase !== last) { last = st.phase; since = 0; } since += DT; if (!(w.between > 0)) worst[st.phase] = Math.max(worst[st.phase] || 0, since);
    for (const e of w.events) {
      if (e.type === 'turn') { if (begun < 0) begun = e.player; if (t0 >= 0) { turnT.push(n * DT - t0); longest = Math.max(longest, n * DT - t0); } t0 = n * DT; turns++; rt++; }
      if (e.type === 'roundover') { roundTurns.push(rt); rt = 0; t0 = -1; } if (e.type === 'levelup') levelUps++; if (e.type === 'card') picks++; if (e.type === 'fall') out++;
      if (e.type === 'hurt' && first < 0) first = turns;
    }
    if (n % 30 === 0 && !bad && sunk(w)) bad = `somebody is inside the ground at ${(n * DT).toFixed(1)} s`;
  }
  for (const m of w.sim.men) hash = (hash * 31 + Math.round(m.x * 1000) + m.hp) | 0; for (const e of w.sim.blocks) if (e.b) hash = (hash * 31 + Math.round(e.b.x * 1000)) | 0;
  if (!st.done) bad = `never ended (phase ${st.phase})`; for (const k in CAP) if (worst[k] > CAP[k]) bad = bad || `${k} took ${worst[k].toFixed(1)} s`;
  return { land, seed, bad, winner: st.winner, secs: n * DT, turns, roundTurns, turnT, longest, levelUps, picks, out, first, hash, lv, begun, slow, left: w.sim.blocks.filter((e) => e.stall < 0 && !e.gone).length / (w.sim.blocks.filter((e) => e.stall < 0).length || 1) };
}
function reach({ land, seed }) {
  const L = warsMap(seed, land), out = check(L), share = [], w = createWorld({ level: L, seed, players: men('rabbit', 'rabbit', 0, 0), clock: 0 }); w.starts(0); w.toAim(); const S = w.sim;
  for (let k = 0; k < 120; k++) w.step(DT);
  L.blocks.forEach((o, i) => { const b = S.blocks[i].b, d = b ? Math.hypot(b.x - o.x, b.y - o.y) : 999; if (d > 4) out.push(`${o.m}.${o.s} moved ${d.toFixed(1)}`); });
  S.men.forEach((m, i) => { if (Math.abs(m.y - L.spawns[i].y) > 14 || Math.abs(m.x - L.spawns[i].x) > 80) out.push(`figure ${i} is not at his place`); });
  for (const me of [0, 1]) {
    if (me) { w.pass(); w.toAim(); if (w.state.turn !== 1) out.push('the turn did not pass'); }
    for (const wind of [0, WARS.windMax, -WARS.windMax]) {
      S.wind = wind; let hurt = 0, stall = 0, own = 0, all = 0; for (let a = -0.05; a <= 1.42; a += 0.07) for (let p = 0.4; p <= 1.001; p += 0.05) { all++; const r = w.debug.simulate(me ? -(Math.PI - a) : -a, p, { quick: true }); if (r.damage[1 - me] > 0) hurt++; if (r.wreck > 0) stall++; if (r.damage[me] > 0) own++; }
      share.push({ me, wind, hurt: hurt / all, stall: stall / all, own: own / all }); if (!stall) out.push(`player ${me} cannot hit the other stall in wind ${wind}`);
    }
  }
  // flatten a stall: the best of a scan, again and again
  let shots = 0; w.debug.toAim?.(); const foe = 1 - w.state.turn;
  while (shots < 14 && S0(w).standing(foe) > 0.3 && w.toAim()) { if (w.state.turn === foe) { w.pass(); continue; } let best = null; for (let a = 0.1; a <= 1.4; a += 0.09) for (let p = 0.4; p <= 1; p += 0.06) { const g = foe ? -a : -(Math.PI - a), r = w.debug.simulate(g, p, { quick: true }); if (!best || r.wreck + r.damage[foe] > best.v) best = { v: r.wreck + r.damage[foe], a: g, p }; } w.debug.fire(best.a, best.p); w.debug.run(15); shots++; if (w.sim.men.some((m) => m.hp <= 0)) break; }
  return { land, seed, out, share, shots, left: S0(w).standing(foe) };
}
const S0 = (w) => w.sim;
const JOB = { match, reach };
if (!isMainThread) parentPort.on('message', (j) => { let r; try { r = JOB[j.kind](j); } catch (e) { r = { error: e.stack }; } parentPort.postMessage({ ...r, kind: j.kind, tag: j.tag }); });
else {
  const [maps = 5, each = 6, pairs = 42, even = 0] = process.argv.slice(2, 6).map(Number), LAND_IDS = process.argv[6] ? process.argv[6].split(',') : ALL, jobs = [], got = []; let id = 0;
  for (const land of LAND_IDS) { for (let s = 1; s <= maps; s++) jobs.push({ kind: 'reach', land, seed: s * 7 }); for (let s = 1; s <= each; s++) { jobs.push({ kind: 'match', tag: 'full', land, seed: 100 + s, a: ANIMAL_IDS[id % 8], b: ANIMAL_IDS[(id * 3 + 1) % 8] }); id++; } for (let s = 1; s <= 2; s++) jobs.push({ kind: 'match', tag: 'quick', land, seed: 300 + s, wins: 1, cards: false }); }
  for (let k = 0; k < pairs; k++) for (const [t, x] of [['2>1', 1], ['3>2', 2]]) { const lv = k % 2 ? [x, x + 1] : [x + 1, x]; jobs.push({ kind: 'match', tag: t, land: LAND_IDS[k % LAND_IDS.length], seed: 500 + (k >> 1), lv, wins: 1 }); }
  for (const land of LAND_IDS) for (let k = 0; k < even; k++) { const a = ANIMAL_IDS[k % 8]; jobs.push({ kind: 'match', tag: 'even', land, seed: 9000 + k, a, b: a, lv: [3 - (k >> 3) % 2, 3 - (k >> 3) % 2], wins: 1 }); }
  for (let k = 0; k < 2; k++) jobs.push({ kind: 'match', tag: 'same', land: 'towers', seed: 77 });
  let left = jobs.length; const total = left;
  await new Promise((ok) => { for (let k = 0; k < Math.min(left, Math.max(2, (cpus().length >> 1))); k++) { const w = new Worker(fileURLToPath(import.meta.url)), more = () => (jobs.length ? w.postMessage(jobs.shift()) : w.terminate()); w.on('message', (m) => { got.push(m); more(); if (!--left) ok(); }); w.on('error', (e) => { console.log(e); if (!--left) ok(); }); more(); } });
  let fails = 0; const fail = (s) => { fails++; console.log('FAIL', s); }, avg = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1), pc = (x) => (100 * x).toFixed(1) + '%', max = (l) => l.reduce((a, b) => Math.max(a, b), 0);
  for (const g of got) if (g.error) fail(`${g.kind}: ${g.error}`); const M = (t) => got.filter((g) => g.kind === 'match' && g.tag === t && !g.error), R = got.filter((g) => g.kind === 'reach' && !g.error);
  for (const r of R) for (const o of r.out) fail(`${r.land} ${r.seed}: ${o}`); for (const m of got) if (m.kind === 'match' && m.bad) fail(`${m.tag} ${m.land} ${m.seed}: ${m.bad}`);
  const same = M('same'); if (same.length !== 2 || same[0].hash !== same[1].hash || same[0].turns !== same[1].turns) fail('the same seed gave two different matches');
  for (const land of LAND_IDS) {
    const r = R.filter((q) => q.land === land), calm = r.flatMap((q) => q.share.filter((s) => !s.wind)), F = M('full').filter((q) => q.land === land), rt = F.flatMap((q) => q.roundTurns);
    console.log(`${land.padEnd(8)} ${r.length} maps; still air, shots of a scan that touch the stall ${pc(avg(calm.map((s) => s.stall)))}, that hurt at once ${pc(avg(calm.map((s) => s.hurt)))}; shots to flatten a stall ${avg(r.map((q) => q.shots)).toFixed(1)} (left ${pc(avg(r.map((q) => q.left)))}) | ${F.length} matches: turns a round ${avg(rt).toFixed(1)} (most ${max(rt)}), left won ${F.filter((q) => q.winner === 0).length}, first blood on turn ${avg(F.map((q) => q.first)).toFixed(1)}, fell off ${F.reduce((n, q) => n + q.out, 0)}`);
  }
  if (even) for (const land of LAND_IDS) { const F = M('even').filter((q) => q.land === land && q.winner >= 0); console.log(`even ${land.padEnd(8)} ${F.length} duels ended: left won ${pc(F.filter((q) => q.winner === 0).length / F.length)}, whoever began ${pc(F.filter((q) => q.winner === q.begun).length / F.length)}; turns ${avg(F.map((q) => q.turns)).toFixed(1)} (most ${max(F.map((q) => q.turns))}), of what stood between ${pc(avg(F.map((q) => q.left)))} is left; slowest step ${max(F.map((q) => q.slow)).toFixed(0)} ms`); }
  for (const t of ['full', 'quick']) { const F = M(t); console.log(`${t}: ${F.length} matches ended; ${(avg(F.map((q) => q.secs)) / 60).toFixed(1)} min on average (longest ${(max(F.map((q) => q.secs)) / 60).toFixed(1)}), ${avg(F.map((q) => q.turns)).toFixed(1)} turns, ${avg(F.flatMap((q) => q.turnT)).toFixed(1)} s a turn (longest ${max(F.map((q) => q.longest)).toFixed(1)}), cards ${avg(F.map((q) => q.picks)).toFixed(1)}`); if (t === 'quick' && F.some((q) => q.picks)) fail('cards in a quick duel'); }
  for (const t of ['2>1', '3>2']) { const F = M(t), n = F.filter((q) => q.winner === (q.lv[0] > q.lv[1] ? 0 : 1)).length; console.log(`computer ${t}: the better one won ${n} of ${F.length}`); if (n * 2 <= F.length) fail(`${t} does not win more often than not`); }
  console.log(`${total} jobs, ${fails ? fails + ' FAILED' : 'all good'}`); process.exit(fails ? 1 : 0);
}
