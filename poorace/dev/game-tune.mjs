// Races between made-up people and the computer, for tuning js/game/tune.js:  node poorace/dev/game-tune.mjs [races=60] [what=people,equal,cpu] [song]
import { createRace, defaultTrack } from '../js/game/index.js';
import { SONG_IDS } from '../js/core/catalog.js';
let real = {}; try { real = (await import('../js/audio/tracks.js')).TRACKS || {}; } catch { /* not there yet */ }
export const trackOf = (id) => real[id] || defaultTrack(id);
// People: out = how far their presses are from the beat (seconds), blind = how often a thing catches them out altogether, react to a dropped poo,
// boost / drop = the chance each half-beat that they use what they have.
export const PEOPLE = {
  novice: { see: 2.5, out: 0.15, blind: 0.3, wall: 0.36, react: 0.9, greed: 0.4, boost: 0.07, save: 0, drop: 0.04, quick: 1, aim: false, band: 0 },
  child:  { see: 3, out: 0.12, blind: 0.2, wall: 0.24, react: 0.7, greed: 0.5, boost: 0.1, save: 0, drop: 0.04, quick: 1, aim: false, band: 0 },
  casual: { see: 4, out: 0.08, blind: 0.1, wall: 0.1, react: 0.5, greed: 0.7, boost: 0.2, save: 0, drop: 0.08, quick: 1, aim: false, band: 0 },
  good:   { see: 5, out: 0.05, blind: 0.035, wall: 0.035, react: 0.35, greed: 1, boost: 0.4, save: 0, drop: 0.12, quick: 1, aim: false, band: 0 },
  expert: { see: 6, out: 0.03, blind: 0.008, wall: 0.008, react: 0.28, greed: 1.2, boost: 1, save: 10, drop: 0.5, quick: 1, aim: true, band: 0 },
};
export function races(n, a, b, song, seed0 = 500) {
  const S = { n, wins: 0, gaps: [], leads: [], lateLead: 0, trips: [0, 0], slips: [0, 0], splats: [0, 0], hits: [0, 0], boosts: [0, 0], drops: [0, 0], cleans: [0, 0], presses: [0, 0], finish: [], maxGap: 0, carried: 0, ms: 0, steps: 0, unfinished: 0, moved: 0 };
  for (let k = 0; k < n; k++) {
    const T = trackOf(song), r = createRace({ track: T, players: [{ friend: 'rabbit' }, { friend: 'cow' }], seed: seed0 + k }), L0 = r.length, flip = k & 1;
    r.debug.auto(flip, a); r.debug.auto(1 - flip, b);
    let leads = 0, at75 = -1, i = 0;
    for (; i < 60 * 240 && r.state.phase !== 'over'; i++) {
      const t = performance.now(); r.step(1 / 60); S.ms += performance.now() - t; S.steps++;
      for (const e of r.events) { const w = e.p ^ flip; if (e.type === 'lead') leads++; else if (e.type === 'boost') S.boosts[w]++; else if (e.type === 'drop') S.drops[w]++; }
      if (at75 < 0 && r.beat > r.length * 0.75) at75 = r.state.leader < 0 ? 2 : r.state.leader;
      S.maxGap = Math.max(S.maxGap, r.state.gap); if (r.runners[0].carried || r.runners[1].carried) if (r.state.phase === 'run') S.carried++;
    }
    if (r.state.phase !== 'over') S.unfinished++;
    if ((r.state.winner ^ flip) === 0) S.wins++; if (at75 !== r.state.winner) S.lateLead++; S.moved = Math.max(S.moved, Math.abs(r.length - L0));
    S.gaps.push(r.state.gap); S.leads.push(leads); S.finish.push(r.runners[r.state.winner].finishBeat - L0);
    r.runners.forEach((q, p) => { const w = p ^ flip; S.trips[w] += q.trips / n; S.slips[w] += q.slips / n; S.splats[w] += (q.splats || 0) / n; S.hits[w] += (q.hits || 0) / n; S.cleans[w] += q.clean / n; });
  }
  for (const k of ['gaps', 'leads', 'finish']) S[k].sort((x, y) => x - y);
  return S;
}
const q = (a, f) => a[Math.round(f * (a.length - 1))], f1 = (a) => a.map((x) => x.toFixed(1)).join(' / ');
export function line(name, S) {
  console.log(`${name.padEnd(24)} won ${(100 * S.wins / S.n).toFixed(0).padStart(3)}% | gap 25/50/75/90% ${[.25, .5, .75, .9].map((f) => q(S.gaps, f).toFixed(0)).join(' ')} | lead changes median ${q(S.leads, .5)} (${q(S.leads, .1)}..${q(S.leads, .9)}) | not the leader at 75%: ${(100 * S.lateLead / S.n).toFixed(0)}% | trips ${f1(S.trips)} splats ${f1(S.splats)} boosts ${f1(S.boosts.map((x) => x / S.n))} throws ${f1(S.drops.map((x) => x / S.n))} of which hit ${f1(S.hits)} clean ${f1(S.cleans)} | first home at line ${q(S.finish, .05).toFixed(0)}..${q(S.finish, .95).toFixed(0)}, moved up to ${S.moved}, carried ${S.carried ? 'yes' : 'no'}, stuck ${S.unfinished}, ${(1000 * S.ms / S.steps).toFixed(1)} us a step`);
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('game-tune.mjs')) {
  const n = +process.argv[2] || 60, what = process.argv[3] || 'people,equal,cpu';
  for (const song of process.argv[4] ? [process.argv[4]] : SONG_IDS) {
    console.log('== ' + song + (real[song] ? '' : ' (stand-in track)'));
    if (what.includes('people')) for (const who in PEOPLE) for (const lv of [1, 2, 3]) line(`${who} v cpu ${lv}`, races(n, PEOPLE[who], lv, song));
    if (what.includes('equal')) for (const who in PEOPLE) line(`${who} v ${who}`, races(n, PEOPLE[who], PEOPLE[who], song));
    if (what.includes('cpu')) for (const [a, b] of [[1, 1], [2, 2], [3, 3], [2, 1], [3, 2]]) line(`cpu ${a} v cpu ${b}`, races(n, a, b, song));
  }
}
