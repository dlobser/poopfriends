// The balance tables: whole runs played by the game's own bots. Bots are not people; read these as "which way is harder", not "how hard".
//   node dev/game-tune.mjs [runs per friend, default 6] [skills, default 1,2,3] [solo|two|weapons|bosses|all]
import { createRun } from '../js/game/index.js';
import * as C from '../js/core/catalog.js';

const N = Number(process.argv[2]) || 6, SK = (process.argv[3] || '1,2,3').split(',').map(Number), WHAT = process.argv[4] || 'all';
const pad = (v, n) => String(v).padStart(n), avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), pc = (a, b) => (b ? Math.round(100 * a / b) + '%' : '-');
export function play(friends, skill, seed, o = {}) {
  const run = createRun({ players: friends.map((friend) => ({ friend })), seed, upright: !!o.upright }); friends.forEach((_, i) => run.debug.bot(i, skill)); if (o.only) run.players[0].bot.only = true;
  const rows = []; let ph = '', most = 0, low = 1, start = 0; const cap = 60 * 60 * 40;
  for (let n = 0; n < cap; n++) {
    run.step(1 / 60); most = Math.max(most, run.enemyN); for (const p of run.players) low = Math.min(low, p.hp / p.hpMax);
    if (run.state.phase === ph) continue; ph = run.state.phase; if (ph === 'wave') { most = 0; low = 1; start = run.time; }
    if (ph === 'break' || ph === 'won' || ph === 'lost') rows.push({ wave: run.wave, secs: run.time - start, most, low, level: run.state.level, kills: run.state.tally ? run.state.tally.kills : 0, covered: run.mess.covered });
    if (ph === 'won' || ph === 'lost') break;
  }
  return { won: ph === 'won', wave: run.wave + 1, time: run.tallyAll.time, level: run.state.level, rows, run, stuck: ph !== 'won' && ph !== 'lost' };
}
function report(name, res) {
  const fell = Array(13).fill(0); for (const r of res) if (!r.won) fell[r.wave]++; const won = res.filter((r) => r.won);
  console.log(`\n${name}: ${res.length} runs, won ${pc(won.length, res.length)}, wave reached (mean) ${avg(res.map((r) => r.wave)).toFixed(1)}, a won run ${(avg(won.map((r) => r.time)) / 60).toFixed(1)} min${res.some((r) => r.stuck) ? ', STUCK ' + res.filter((r) => r.stuck).length : ''}`);
  console.log('  fell in wave   ' + fell.slice(1).map((v, i) => pad(i + 1, 3) + ':' + pad(v, 2)).join(' '));
  const rows = C.WAVES.map((_, w) => res.flatMap((r) => r.rows.filter((q) => q.wave === w)));
  const line = (label, f) => console.log('  ' + label.padEnd(15) + rows.map((r) => (r.length ? pad(f(r), 6) : '     -')).join(' ')); line('secs', (r) => Math.round(avg(r.map((q) => q.secs)))); line('most at once', (r) => Math.round(avg(r.map((q) => q.most)))); line('kills', (r) => Math.round(avg(r.map((q) => q.kills)))); line('lowest health', (r) => pc(avg(r.map((q) => q.low)), 1)); line('level', (r) => avg(r.map((q) => q.level)).toFixed(1)); line('covered', (r) => pc(avg(r.map((q) => q.covered)), 1));
}
if (WHAT === 'all' || WHAT === 'solo') for (const s of SK) {
  const res = []; const by = {}; for (const f of C.ANIMAL_IDS) { by[f] = []; for (let i = 0; i < N; i++) { const r = play([f], s, 1000 + i * 17 + s); res.push(r); by[f].push(r); } }
  report(`Bot ${s}, alone`, res); console.log('  by friend: ' + C.ANIMAL_IDS.map((f) => `${f} ${pc(by[f].filter((r) => r.won).length, N)} (${avg(by[f].map((r) => r.wave)).toFixed(1)})`).join(', '));
  if (s > 1) { const W = {}; for (const r of res) { const T = r.run.tallyAll, tot = Object.values(T.byWeapon).reduce((a, b) => a + b, 0) + T.mess + T.big; for (const w of r.run.players[0].weapons) { const q = W[w.id] || (W[w.id] = { n: 0, won: 0, share: 0, lv: 0 }); q.n++; q.lv += w.level; if (r.won) q.won++; q.share += (T.byWeapon[w.id] || 0) / tot; } W.mess = W.mess || { n: 0, won: 0, share: 0, lv: 0 }; W.mess.n++; W.mess.share += T.mess / tot; } console.log('  carried: ' + Object.entries(W).map(([k, q]) => `${k} ${q.n}x won ${pc(q.won, q.n)} share ${pc(q.share, q.n)}`).join('; ')); }
}
if (WHAT === 'all' || WHAT === 'two') for (const s of SK.filter((s) => s > 1)) { const res = []; for (let i = 0; i < N * 4; i++) res.push(play([C.ANIMAL_IDS[i % 8], C.ANIMAL_IDS[(i * 3 + 1) % 8]], s, 500 + i * 13)); report(`Two bots ${s} together`, res); }
if (WHAT === 'all' || WHAT === 'single') { console.log('\nBot 3 with its first weapon and foods only, never a second weapon (does any weapon win by itself?):'); for (const f of C.ANIMAL_IDS) { const res = []; for (let i = 0; i < N; i++) res.push(play([f], 3, 2000 + i * 7, { only: true })); console.log(`  ${C.ANIMALS[f].start.padEnd(10)} won ${pc(res.filter((r) => r.won).length, N)}, wave ${avg(res.map((r) => r.wave)).toFixed(1)}`); } }
/* each weapon alone at each level, in a middling crowd: how much damage a second it really does */
if (WHAT === 'all' || WHAT === 'weapons') {
  console.log('\nOne weapon alone, damage a second (a walking bot 2, wave 8 crowd, 42 s; it cannot be hurt):'); console.log('  ' + 'weapon'.padEnd(12) + [1, 2, 3, 4, 5].map((l) => pad('lv ' + l, 7)).join(''));
  for (const w of C.WEAPON_IDS) { let s = '  ' + w.padEnd(12); for (let l = 1; l <= 5; l++) { let d = 0; for (let k = 0; k < 3; k++) { const run = createRun({ players: [{ friend: 'hippo' }], seed: 40 + k }); run.debug.setWave(7, true); const p = run.players[0]; p.weapons.length = 0; for (let i = 0; i < l; i++) run.debug.give(0, w); run.debug.bot(0, 2); for (let n = 0; n < 60 * 45; n++) { p.safe = 9; run.step(1 / 60); } d += (run.tallyAll.byWeapon[w] || 0) / 42; } s += pad((d / 3).toFixed(0), 7); } console.log(s); }
}
/* the bosses inside whole runs, so with builds earned the normal way; a fallen run still counts for the bosses it met */
if (WHAT === 'all' || WHAT === 'bosses') {
  console.log('\nThe bosses, met in whole runs with builds earned on the way: secs to beat, the slowest, health lost, fights lost (each friend twice; bots 1 rarely get far, so they are also sent straight there)');
  const row = {}, meet = (run, s, tag) => { let w = -1, t = 0, hurt = 0, n = 0; while (n++ < 60 * 2400) { const was = run.state.phase; run.step(1 / 60); const ph = run.state.phase; if (ph === 'wave' && was !== 'wave') { w = run.wave; t = hurt = 0; } if (ph === 'wave') { t += 1 / 60; for (const e of run.events) if (e.type === 'hurt') hurt += e.dmg; } if (was === 'wave' && ph !== 'wave' && C.WAVES[w].boss) { const q = row[tag + C.WAVES[w].boss] || (row[tag + C.WAVES[w].boss] = { t: [], hurt: 0, n: 0, lost: 0 }); q.n++; q.hurt += hurt; if (ph === 'lost') q.lost++; else q.t.push(t); if (tag.includes('sent')) return; } if (ph === 'won' || ph === 'lost') return; } };
  for (const s of [1, 2, 3]) for (let i = 0; i < 16; i++) { const run = createRun({ players: [{ friend: C.ANIMAL_IDS[i % 8] }], seed: 700 + i }); run.debug.bot(0, s); meet(run, s, `bot ${s} `); }
  for (const w of [2, 5, 8, 11]) for (let i = 0; i < 8; i++) for (const bare of [false, true]) { const run = createRun({ players: [{ friend: C.ANIMAL_IDS[i] }], seed: 700 + i }); run.debug.setWave(w, bare); run.debug.bot(0, bare ? 3 : 1); meet(run, 1, bare ? 'bot 3 sent, bare level 1 weapon ' : 'bot 1 sent, usual build '); }
  for (const k in row) { const q = row[k]; console.log(`  ${k.padEnd(42)} met ${pad(q.n, 2)}  beaten in ${pad(avg(q.t).toFixed(0), 4)} s (slowest ${Math.round(Math.max(0, ...q.t))})  health lost ${pad((q.hurt / q.n).toFixed(0), 4)}  lost ${q.lost}`); }
}
