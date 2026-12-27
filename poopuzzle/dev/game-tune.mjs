// The computer against itself, for tuning js/game/tune.js:  node poopuzzle/dev/game-tune.mjs [matches=40] [levels=3v3,2v2,1v1,3v2,3v1,2v1] [friendA,friendB]
import { createMatch } from '../js/game/index.js';
import { ANIMAL_IDS } from '../js/core/catalog.js';
export function playMatches(n, la, lb, friends, seed0 = 1000) {
  const r = { wins: [0, 0], rounds: [], roundWins: [0, 0], draws: 0, poured: 0, flushed: 0, dried: 0, evaporated: 0, wetPoured: 0, chains: [{}, {}], stuck: 0, steps: 0, ms: 0, worst: 0, pairs: 0, sent: 0, sinceFive: [] };
  for (let k = 0; k < n; k++) {
    const f = friends || [ANIMAL_IDS[k % 8], ANIMAL_IDS[(k * 3 + (k >> 3) + 1) % 8]], flip = k & 1;
    const lv = flip ? [lb, la] : [la, lb];
    const m = createMatch({ players: [{ friend: f[0], cpu: lv[0] }, { friend: f[1], cpu: lv[1] }], seed: seed0 + k });
    let five = [null, null];
    for (let i = 0; i < 60 * 1800 && m.state.phase !== 'over'; i++) {
      const t = performance.now(); m.step(1 / 60); const d = performance.now() - t;
      r.ms += d; r.steps++; if (d > r.worst) r.worst = d;
      for (const e of m.events) {
        if (e.type === 'chainend') { const c = r.chains[e.p ^ flip]; c[e.steps] = (c[e.steps] || 0) + 1; if (e.steps >= 5 && five[e.p] === null) five[e.p] = m.state.time; }
        if (e.type === 'pour' && e.kind === 'wet') r.wetPoured += e.units;
        if (e.type === 'roundover') {
          r.rounds.push(m.state.time); r.pairs += m.state.pairs; r.sent += m.boards[0].sent + m.boards[1].sent;
          if (e.winner < 0) r.draws++; else r.roundWins[e.winner ^ flip]++;
          for (const p of [0, 1]) if (five[p] !== null) r.sinceFive.push([m.state.time - five[p], e.winner === p]);
          five = [null, null];
        }
      }
      if (m.state.phase === 'roundover') m.next();
    }
    if (m.state.phase !== 'over') r.stuck++; else r.wins[m.state.champion ^ flip]++;
    for (const s of m.stats) { r.poured += s.poured; r.flushed += s.flushed; r.dried += s.dried; r.evaporated += s.evaporated; }
  }
  r.rounds.sort((a, b) => a - b);
  return r;
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('game-tune.mjs')) {
  const n = +process.argv[2] || 40, list = (process.argv[3] || '3v3,2v2,1v1,3v2,3v1,2v1').split(','), fr = process.argv[4] && process.argv[4].split(',');
  for (const v of list) {
    const [a, b] = v.split('v').map(Number), r = playMatches(n, a, b, fr), q = (f) => r.rounds[Math.floor(f * (r.rounds.length - 1))].toFixed(0), pc = (x) => (100 * x / (r.wetPoured || 1)).toFixed(0) + '%';
    const won = r.sinceFive.filter((x) => x[1]);
    console.log(`${v}: matches ${r.wins} rounds ${r.roundWins} draws ${r.draws} stuck ${r.stuck} | round s: 5% ${q(0.05)} median ${q(0.5)} 95% ${q(0.95)} max ${q(1)} pairs ${(r.pairs / r.rounds.length).toFixed(0)}`);
    console.log(`   liquid ${r.wetPoured}: flushed ${pc(r.flushed)} dried ${pc(r.dried)} worn away ${pc(r.evaporated)} | sent a round ${(r.sent / r.rounds.length).toFixed(0)} | chains ${r.chains.map((c) => JSON.stringify(c)).join(' ')}`);
    console.log(`   after a 5+ chain: won ${won.length}/${r.sinceFive.length}, median ${won.map((x) => x[0]).sort((x, y) => x - y)[won.length >> 1]?.toFixed(0)} s later | step avg ${(r.ms / r.steps * 1000).toFixed(1)} us worst ${r.worst.toFixed(2)} ms`);
  }
}
