// Poo Wars maps in the real world: node angrypoop/dev/levels-wars.mjs [maps = 48] [matches a shape = 12]
// 1. every map: blocks rest, figures stand at their spawns, and from both spawns, in still air and in the strongest wind either way, a scan of
//    shots finds ones that hurt the other player. 2. computer against computer (level 2, the same animal on both sides) on each land shape:
//    (--right: the right-hand player shoots first) does the match end, how long does it take, which side wins.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { warsMap, SHAPES_OF_LAND, LAND_NAMES } from '../js/levels/wars.js';
import { WARS, ANIMAL_IDS } from '../js/core/catalog.js';
import { createWorld } from '../js/game/index.js';

const men = (a, b, cpu) => [a, b].map((animal, i) => ({ animal, name: 'P' + i, cpu }));
function reach(seed) {
  const L = warsMap(seed), out = [], share = [];
  const w = createWorld({ level: L, mode: 'wars', players: men('rabbit', 'rabbit', 0), seed }); w.starts(0);   // the match seed tosses for who starts; this check needs player 1 to
  for (let k = 0; k < 400; k++) w.step(1 / 60);
  const S = w.debug.sim();
  L.blocks.forEach((o, i) => { const b = S.blocks[i].b, d = b ? Math.hypot(b.x - o.x, b.y - o.y) : 999; if (d > 4) out.push(`${o.m}.${o.s} moved ${d.toFixed(1)}`); });
  S.men.forEach((m, i) => { const dx = Math.abs(m.x - L.spawns[i].x), dy = Math.abs(m.y - L.spawns[i].y); if (dx > 80 || dy > 14 || m.hp <= 0) out.push(`figure ${i} is ${Math.round(dx)}, ${Math.round(dy)} off its spawn`); });      // he stands about 62 behind the spot, so that his sling is on it
  for (const me of [0, 1]) {
    if (me) {                       // pass the turn with a dud
      w.debug.fire(-Math.PI / 2 - 0.35, 0.02); for (let k = 0; k < 60 * 30 && !(w.state.turn === 1 && w.state.phase === 'aim'); k++) w.step(1 / 60);
      if (w.state.turn !== 1 || w.state.phase !== 'aim') { out.push('the turn never passed'); break; }
    }
    for (const wind of [0, WARS.windMax, -WARS.windMax]) {
      w.debug.sim().wind = wind; let hit = 0, good = 0, all = 0;
      for (let a = 0.2; a <= 1.42; a += 0.06) for (let p = 0.3; p <= 1.001; p += 0.05) {
        all++; const d = w.debug.simulate(me ? -(Math.PI - a) : -a, p, { quick: true }).damage[1 - me]; if (d > 0) hit++; if (d >= 15) good++;
      }
      share.push({ me, wind, hit: hit / all, good: good / all }); if (!hit) out.push(`player ${me} cannot hurt the other in wind ${wind}`);
    }
  }
  return { seed, name: L.name, out, share };
}
function match(seed, a, b, starts = 0) {
  const L = warsMap(seed), w = createWorld({ level: L, mode: 'wars', players: men(a, b, 2), seed }); w.starts(starts); let k = 0, first = null, shots = 0; const cap = 60 * 60 * 20;
  while (!w.state.done && k++ < cap) { w.step(1 / 60); for (const e of w.events) { if (e.type === 'fire') shots++; if (e.type === 'hurt' && first == null) first = shots; } }
  return { seed, name: L.name, done: !!w.state.done, winner: w.state.winner, min: k / 3600, shots, first, rounds: w.state.round };
}
if (!isMainThread) parentPort.on('message', (j) => { let r; try { r = j.kind === 'reach' ? reach(j.seed) : match(j.seed, j.a, j.b, j.starts); } catch (e) { r = { seed: j.seed, error: e.stack }; } parentPort.postMessage({ ...r, kind: j.kind }); });
else {
  const maps = +process.argv[2] || 48, each = +process.argv[3] || 12, jobs = [], got = [];
  for (let s = 1; s <= maps; s++) jobs.push({ kind: 'reach', seed: s });
  for (const k of SHAPES_OF_LAND) for (let s = 1, n = 0; n < each && s < 5000; s++) if (warsMap(s).name === LAND_NAMES[k]) { const id = ANIMAL_IDS[n % ANIMAL_IDS.length]; jobs.push({ kind: 'match', seed: s, a: id, b: id, starts: process.argv.includes('--right') ? 1 : 0 }); n++; }
  let left = jobs.length;
  await new Promise((ok) => { for (let k = 0; k < Math.min(left, Math.max(1, cpus().length - 16)); k++) { const w = new Worker(fileURLToPath(import.meta.url)), more = () => (jobs.length ? w.postMessage(jobs.shift()) : w.terminate()); w.on('message', (m) => { got.push(m); more(); if (!--left) ok(); }); w.on('error', (e) => { console.log(e); if (!--left) ok(); }); more(); } });
  for (const g of got) if (g.error) console.log(g.kind, g.seed, g.error);
  const R = got.filter((g) => g.kind === 'reach' && !g.error), M = got.filter((g) => g.kind === 'match' && !g.error), pc = (x) => (x * 100).toFixed(1) + '%', mid = (l) => l.sort((p, q) => p - q)[l.length >> 1];
  for (const r of R) if (r.out.length) console.log(`map ${r.seed} ${r.name}: ${r.out.join('; ')}`);
  const calm = R.flatMap((r) => r.share.filter((s) => !s.wind).map((s) => ({ ...s, seed: r.seed, name: r.name }))), low = calm.reduce((p, q) => (q.hit < p.hit ? q : p));
  console.log(`${R.length} maps, ${R.filter((r) => r.out.length).length} with problems. Still air, share of scanned shots that hurt: least ${pc(low.hit)} (map ${low.seed} ${low.name}, player ${low.me}), middle ${pc(mid(calm.map((s) => s.hit)))}; that do 15 or more: middle ${pc(mid(calm.map((s) => s.good)))}`);
  for (const k of SHAPES_OF_LAND) {
    const l = M.filter((m) => m.name === LAND_NAMES[k]), t = l.map((m) => m.min).sort((p, q) => p - q);
    console.log(`${LAND_NAMES[k].padEnd(18)} ${l.length} matches, ended ${l.filter((m) => m.done).length}; left won ${l.filter((m) => m.winner === 0).length}, right ${l.filter((m) => m.winner === 1).length}, drawn ${l.filter((m) => m.winner === -1).length}; minutes middle ${mid(t).toFixed(1)}, longest ${t[t.length - 1].toFixed(1)}, over 4: ${t.filter((x) => x > 4).length}; shots middle ${mid(l.map((m) => m.shots))}, first blood on shot ${mid(l.map((m) => m.first ?? 99))}`);
  }
}
