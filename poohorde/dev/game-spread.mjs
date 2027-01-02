// How far the bots get, where they fall, to whom, and whether what they carry can keep up with what comes.
//   node dev/game-spread.mjs [runs, default 40] [who, default 1,2,3,4; add "two" as a 3rd argument for two players] [solo|two] [folder of another js/ to measure, default ../js]
// Bot 4 stands for an ordinary person: it sees late, turns late and now and then walks the wrong way (js/game/bots.js). It was set so that in the
// game as it was before 2027 it fell where the owner fell: wave 4 at best, mostly.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const N = Number(process.argv[2]) || 40, WHO = (process.argv[3] || '1,2,4,3').split(',').map(Number), TWO = process.argv[4] === 'two', DIR = process.argv[5] ? pathToFileURL(resolve(process.argv[5]) + '/').href : new URL('../js/', import.meta.url).href;
const { createRun } = await import(DIR + 'game/index.js'), C = await import(DIR + 'core/catalog.js');
const { makeBot, stepBot } = await import(new URL('../js/game/bots.js', import.meta.url).href); void makeBot; void stepBot;
const pad = (v, n = 6) => String(v).padStart(n), avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), pc = (a, b) => (b ? Math.round(100 * a / b) + '%' : '-');
const dealtOf = (r) => { const T = r.tallyAll; return Object.values(T.byWeapon).reduce((a, b) => a + b, 0) + T.mess + T.big; };
export function play(friends, skill, seed) {
  const run = createRun({ players: friends.map((friend) => ({ friend })), seed }); friends.forEach((_, i) => run.debug.bot(i, skill));
  const rows = []; let ph = '', q = null, top = 0; const hurt = {};
  for (let n = 0; n < 60 * 60 * 40; n++) {
    run.step(1 / 60); const S = run.state;
    if (S.phase !== ph) { ph = S.phase; if (ph === 'wave') { q = { wave: run.wave, come: 0, was: dealtOf(run), t0: run.time, most: 0, low: 1, sum: 0, n: 0 }; rows.push(q); top = 0; for (const k in hurt) delete hurt[k]; } else if (q && ph !== 'intro' && !q.secs) { q.secs = run.time - q.t0; q.did = dealtOf(run) - q.was; q.level = S.level; } if (ph === 'won' || ph === 'lost') break; }
    if (ph !== 'wave') continue;
    for (const e of run.events) if (e.type === 'hurt') hurt[e.enemy || '?'] = (hurt[e.enemy || '?'] || 0) + e.dmg;
    let seen = top; for (let i = 0; i < run.enemyN; i++) { const e = run.enemies[i]; if (e.uid > top) { if (!e.boss) q.come += e.hpMax; if (e.uid > seen) seen = e.uid; } } top = seen; q.most = Math.max(q.most, run.enemyN); q.sum += run.enemyN; q.n++; for (const p of run.players) q.low = Math.min(q.low, p.hp / p.hpMax);
  }
  return { won: ph === 'won', wave: run.wave + 1, rows, by: { ...hurt }, left: run.enemyN, time: run.tallyAll.time };
}
for (const s of WHO) {
  const res = []; for (let i = 0; i < N; i++) res.push(play(TWO ? [C.ANIMAL_IDS[i % 8], C.ANIMAL_IDS[(i * 3 + 1) % 8 === i % 8 ? (i + 1) % 8 : (i * 3 + 1) % 8]] : [C.ANIMAL_IDS[i % 8]], s, 3000 + i * 31 + s));
  const fell = Array(13).fill(0), by = {}; for (const r of res) if (!r.won) { fell[r.wave]++; for (const k in r.by) by[k] = (by[k] || 0) + r.by[k]; } const tot = Object.values(by).reduce((a, b) => a + b, 0), ways = res.map((r) => r.won ? 13 : r.wave).sort((a, b) => a - b);
  console.log(`\nBot ${s}${TWO ? ', two together' : ', alone'}: ${N} runs, finished ${pc(res.filter((r) => r.won).length, N)}, middle run ${ways[N >> 1] > 12 ? 'finished' : 'fell in wave ' + ways[N >> 1]}`);
  const line = (l, f) => console.log('  ' + l.padEnd(22) + Array.from({ length: 12 }, (_, w) => f(w)).join('')); line('wave', (w) => pad(w + 1)); line('reached it', (w) => pad(pc(res.filter((r) => r.wave > w).length, N))); line('fell in it', (w) => pad(fell[w + 1] || '.'));
  const R = (w, f) => { const a = res.flatMap((r) => r.rows.filter((q) => q.wave === w)); return pad(a.length ? f(a) : '-'); };
  line('health coming / s', (w) => R(w, (a) => Math.round(avg(a.map((q) => q.come / q.secs))))); line('damage done / s', (w) => R(w, (a) => Math.round(avg(a.map((q) => q.did / q.secs))))); line('cleaners there, mean', (w) => R(w, (a) => Math.round(avg(a.map((q) => q.sum / q.n))))); line('cleaners there, most', (w) => R(w, (a) => Math.round(avg(a.map((q) => q.most))))); line('lowest health', (w) => R(w, (a) => pc(avg(a.map((q) => q.low)), 1))); line('corn level', (w) => R(w, (a) => avg(a.map((q) => q.level)).toFixed(1)));
  console.log('  in the wave they fell in, hurt by: ' + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${pc(v, tot)}`).join(', ') + `; cleaners about when they fell: ${Math.round(avg(res.filter((r) => !r.won).map((r) => r.left)))}`);
}
