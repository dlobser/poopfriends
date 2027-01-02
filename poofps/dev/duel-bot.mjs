// node poofps/dev/duel-bot.mjs <arena | all> [matches] [level] [to] [minutes] : two bots play each other, by steps, without a picture. CONTRACT.md section 20.
// Says for every arena: how the matches end, whether anybody is stuck, which things are taken, and how somebody fares in the first seconds after coming in.
import { loadLevel } from '../js/map/index.js';
import { createDuel } from '../js/duel/index.js';
import { createDuelBot } from '../js/duel/bot.js';
import { WHO } from '../js/duel/rules.js';
import { DT, WEAPONS } from '../js/core/catalog.js';
import { ARENAS } from '../js/levels/index.js';
import { sight } from '../js/map/index.js';
const [id = 'all', n = 6, level = 2, to = 10, minutes = 5] = process.argv.slice(2), list = id === 'all' ? ARENAS.map((a) => a.id) : id.split(','); let bad = 0;
for (const a of list) {
  const sum = { time: 0, steps: 0, ms: 0, ends: [], wins: [0, 0, 0], score: [0, 0], scoreless: 0, taken: new Map(), idle: 0, most: 0, soon: 0, in: 0, seenIn: 0, own: 0, life: [], by: {}, cells: new Set(), all: 0, squeezes: 0 }; let lines = [];
  for (let m = 0; m < +n; m++) {
    const map = await loadLevel(a), who = [WHO[m % WHO.length], WHO[(m * 3 + 1) % WHO.length]], g = createDuel({ map, seed: 100 + m * 37, who, to: +to, minutes: +minutes }), bots = [0, 1].map((s) => createDuelBot(g, s, { level: +level, seed: m * 13 + 5 })), T0 = performance.now();
    if (!m) { // how far it is between the places to come in at, by the shortest way, at a run
      const W = g.ways, d = []; for (const s of g.spawns) { const S = g.as(0, () => W.search(W.here(s.x, s.y))); for (const q of g.spawns) if (q !== s) d.push(S.dist[W.here(q.x, q.y)] / 520); } d.sort((x, y) => x - y); sum.way = [d[0], d[d.length >> 1], d[d.length - 1]]; let far = 0; const S = g.as(0, () => W.search(W.here(g.spawns[0].x, g.spawns[0].y))); for (const v of S.dist) if (v < Infinity) far = Math.max(far, v); sum.far = far / 520; sum.all = W.cells.length; }
    const since = [0, 0], spot = g.players.map((p) => [p.x, p.y]), moved = [0, 0], last = [null, null];
    while (g.state !== 'done' && g.time < 60 * 30) {
      g.step(bots.map((b) => b.input()));
      for (const e of g.events) { if (e.type === 'teleport') { since[e.seat] = g.time; sum.in++; const o = g.players[1 - e.seat], p = g.players[e.seat]; if (sight(map, o.x, o.y, o.z + 44, p.x, p.y, p.z + 40)) sum.seenIn++; } if (e.type === 'fire') last[e.seat] = e.weapon; if (e.type === 'score') { const l = g.time - since[e.of]; sum.life.push(l); if (since[e.of] && l < 3) sum.soon++; if (e.own) sum.own++; else { const w = WEAPONS[last[e.by]] ? WEAPONS[last[e.by]].key : '?'; sum.by[w] = (sum.by[w] || 0) + 1; } } } g.events.length = 0;
      g.players.forEach((p, i) => { if (p.out || g.state !== 'play') { moved[i] = g.time; return; } sum.cells.add(Math.round(p.x / 64) + ':' + Math.round(p.y / 64)); if (Math.hypot(p.x - spot[i][0], p.y - spot[i][1]) > 48) { spot[i] = [p.x, p.y]; moved[i] = g.time; } const s = g.time - moved[i]; if (s > sum.most) { sum.most = s; sum.mostAt = `${Math.round(p.x)},${Math.round(p.y)} ${bots[i].goal && (bots[i].goal.it ? bots[i].goal.it.type : 'foe')}`; } if (s > 4) sum.idle += DT; });
    }
    sum.ms += performance.now() - T0; sum.steps += g.steps; sum.time += g.time; const s = g.players.map((p) => p.score); sum.score[0] += s[0]; sum.score[1] += s[1]; if (!s[0] || !s[1]) sum.scoreless++; if (g.state !== 'done') sum.ends.push('never'); else sum.ends.push(s[0] >= +to || s[1] >= +to ? 'score' : g.over ? 'last one' : 'time'); sum.wins[g.winner < 0 ? 2 : g.winner]++;
    for (const it of g.all) { const k = `${it.type}@${it.x},${it.y}`; sum.taken.set(k, (sum.taken.get(k) || 0) + g.takes.get(it.id)); } lines.push(`${who.join(' v ')} ${s.join(':')} in ${Math.round(g.time)} s`);
  }
  const never = [...sum.taken].filter(([, v]) => !v).map(([k]) => k), life = sum.life.sort((x, y) => x - y), wrong = sum.ends.includes('never') || sum.scoreless > +n / 4 || sum.idle > 20 || never.length; if (wrong) bad++;
  console.log(`${a}: ${lines.join(', ')}`);
  console.log(`  ends by ${[...new Set(sum.ends)].map((e) => `${e} ${sum.ends.filter((x) => x === e).length}`).join(', ')}; one side never scored in ${sum.scoreless} of ${n}; wins ${sum.wins[0]} : ${sum.wins[1]}, draws ${sum.wins[2]}; a flopping every ${(sum.time / (sum.score[0] + sum.score[1])).toFixed(1)} s, half of them within ${life[life.length >> 1]?.toFixed(1)} s of coming in; own poop ${sum.own}`);
  console.log(`  between the places to come in at ${sum.way.map((v) => v.toFixed(1)).join(' / ')} s at a run (nearest, middle, furthest); the furthest corner ${sum.far.toFixed(1)} s; longest anybody stood still ${sum.most.toFixed(1)} s (${sum.mostAt}), ${sum.idle.toFixed(0)} s over 4 s in all`);
  console.log(`  came in ${sum.in} times, ${sum.seenIn} in sight of the other, ${sum.soon} flopped within 3 s; flopped by ${Object.entries(sum.by).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`  ${never.length ? 'NEVER TAKEN ' + never.join(' ') : `all ${sum.taken.size} things taken (least ${Math.min(...sum.taken.values())} times)`}; ${(sum.ms / sum.steps).toFixed(3)} ms a step with both bots`);
}
process.exit(bad ? 1 : 0);
