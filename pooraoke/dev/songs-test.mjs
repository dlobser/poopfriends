// node pooraoke/dev/songs-test.mjs [--page]     the measuring, the clock made from it, file names and pairing; --page: also the library in a
// headless browser (folders in the browser's own private file system stand in for a visitor's). Every name here is made up.
import { readFileSync, existsSync } from 'node:fs';
import { measure } from '../js/songs/measure.js';
import { createPulse, packPulse, readPulse } from '../js/songs/pulse.js';
import { readName, readTags, pair } from '../js/songs/names.js';
import { createSongs } from '../js/songs/index.js';
import * as M from './songs-made.mjs';
let bad = 0, n = 0; const ok = (yes, what) => { n++; if (!yes) { bad++; console.log('  FAIL ' + what); } }, r1 = (v) => v.toFixed(1);
const nearest = (list, t) => { let b = 1e9; for (const x of list) if (Math.abs(x - t) < Math.abs(b)) b = x - t; return b; };

function song(name, x, beats, bpm, { one, within = 30 } = {}) {
  const d = measure(x, M.SR), ratio = bpm ? d.bpm / bpm : 1, times = [1, 2, 0.5].find((k) => Math.abs(ratio / k - 1) < 0.01);
  // found at half speed: the found beats must fall on ours; else ours must all have been found
  const e = (times === 0.5 ? Array.from(d.beats).filter((t) => t >= beats[0] - 0.1 && t <= beats[beats.length - 1] + 0.1).map((t) => -nearest(beats, t)) : beats.map((t) => nearest(d.beats, t))).map((v) => Math.abs(v * 1000)).sort((a, b) => a - b), far = e[e.length - 1];
  console.log(`${name.padEnd(30)} ${d.bpm.toFixed(2)}${times === 0.5 ? ' (half)' : times === 2 ? ' (double)' : ''}  beats off by ${r1(e[e.length >> 1])} ms, at most ${r1(far)}  sure ${d.sure.toFixed(2)}`);
  ok(times, `${name}: tempo ${d.bpm} for ${bpm}`); ok(far <= within, `${name}: a beat is ${r1(far)} ms off`);
  if (one !== undefined && times === 1) { const i = beats.findIndex((t) => Math.abs(t - d.beats[d.bar]) < 0.1); ok(i < 0 ? ((d.beats.length, true)) : (i - one) % 4 === 0, `${name}: the one is on beat ${i}, wanted ${one}`); }
  return d;
}
for (const bpm of [70, 96, 120, 128, 150, 174]) { const c = M.clock(Math.round(bpm * 1.2), bpm); song(`clicks at ${bpm}`, M.clicks(c), c, bpm); song(`drums at ${bpm}`, M.band(c, { chords: false, voice: true }), c, bpm, { one: 0 }); song(`a band at ${bpm}, two beats early`, M.band(c, { one: 2 }), c, bpm, { one: 2 }); }
let c = M.clock(180, (u) => 100 + 40 * u); song('speeds up from 100 to 140', M.band(c), c, 0); song('clicks, 100 to 140', M.clicks(c), c, 0);
c = M.clock(180, (u) => 104 + 4 * Math.sin(u * 25)); song('a drummer who wanders', M.band(c, { voice: true }), c, 0);
c = M.clock(128, 120); song('a silent bar', M.band(c, { skip: (i) => i >= 60 && i < 64 }), c, 120, { one: 0 });
{ // fast, a loud kick on every beat (counted at half speed once); slow, with eighths on the hat
  c = M.clock(200, 150); const x = M.band(c, { chords: false }); for (const t of c) M.kick(x, t); const d = song('150, a kick on every beat', x, c, 150); ok(Math.abs(d.bpm - 150) < 1.5, 'a fast song at half speed');
  c = M.clock(90, 72); const y = song('72, eighths on the hat', M.band(c, { voice: true }), c, 72); ok(Math.abs(y.bpm - 72) < 1, 'a slow song at double speed');
}
{ // quiet, loud, quiet
  c = M.clock(192, 118); const d = measure(M.band(c, { gain: (i) => (i < 64 || i >= 128 ? 0.25 : 1) }), M.SR), av = (a, b) => { let s = 0, k = 0; for (let i = Math.round(c[a] * 20); i < c[b] * 20; i++) { s += d.energy[i]; k++; } return s / k; }, e = [av(4, 60), av(68, 124), av(132, 188)];
  console.log('energy, quiet / loud / quiet:', e.map(Math.round).join(' / ')); ok(e[0] < 100 && e[2] < 100 && e[1] > 180, 'energy'); c = M.clock(160, 118); const f = measure(M.band(c), M.SR), m = f.energy.reduce((a, b) => a + b) / f.energy.length; ok(m > 100 && m < 160, 'a song all of one kind is usual: ' + m);
}
for (const [what, x] of [['silence', new Float32Array(M.SR * 20)], ['nothing', new Float32Array(0)], ['a blink', new Float32Array(500).fill(0.1)], ['noise', Float32Array.from({ length: M.SR * 20 }, () => Math.random() - 0.5)], ['broken samples', Float32Array.from({ length: M.SR * 8 }, (_, i) => (i % 5000 ? 0 : NaN))]]) {
  const d = measure(x, M.SR); ok(Number.isFinite(d.bpm) && Array.from(d.beats).every(Number.isFinite) && d.energy.every(Number.isFinite), what + ' gives numbers'); if (what === 'noise') ok(d.sure < 0.5, 'noise is not sure: ' + d.sure);
}
// our own songs, against their scores
const own = new URL('../songs/', import.meta.url);
if (existsSync(new URL('index.json', own))) for (const s of JSON.parse(readFileSync(new URL('index.json', own), 'utf8'))) {
  try { const { measureFile } = await import('./songs-measure.mjs'), { fileURLToPath } = await import('node:url'), d = await measureFile(fileURLToPath(new URL(s.file, own))), t = readPulse(JSON.parse(readFileSync(new URL(s.pulse, own), 'utf8'))), e = Array.from(t.beats, (b) => Math.abs(nearest(d.beats, b) * 1000)).sort((a, b) => a - b);
    console.log(`own: ${s.id.padEnd(25)} ${d.bpm.toFixed(2)} (score ${t.bpm.toFixed(2)})  beats off by ${r1(e[e.length >> 1])} ms, nineteen in twenty within ${r1(e[Math.floor(e.length * 0.95)])}`); ok(Math.abs(d.bpm / t.bpm - 1) < 0.01, s.id + ' tempo'); ok(e[Math.floor(e.length * 0.95)] < 30, s.id + ' beats'); } catch (e) { console.log('own: ' + s.id + ' not checked: ' + e.message); }
}

/* ---- the clock */
{
  const c = M.clock(120, (u) => 100 + 40 * u), d = measure(M.band(c), M.SR), p = createPulse(d), o = {}; let last = -1, back = 0, worst = 0, slope = null, hits = 0;
  for (let t = 0; t < d.duration + 3; t += 1 / 60) { p.at(t, o); if (o.beat < last) back++; if (last >= 0) { const s = o.beat - last; if (slope !== null) worst = Math.max(worst, Math.abs(s / slope - 1)); slope = s; } last = o.beat; if (o.hit) hits++; ok(o.level >= 0 && o.level <= 1 && o.bass >= 0 && o.bass <= 1 && o.energy >= 0 && o.energy <= 2 && o.bpm > 60 && o.bpm < 200 && o.measured, 'numbers at ' + t); }
  ok(back === 0, 'the beat ran backward'); ok(worst < 0.03, 'the beat jerks: ' + worst); ok(Math.abs(hits - d.hits.length) <= 1, `hits ${hits} of ${d.hits.length}`); ok(Math.abs(p.at(d.beats[d.bar]).beat % 4) < 1e-6, 'a one is not on a multiple of four'); ok(p.at(0).beat >= 0, 'starts below nought'); ok(Math.abs(p.beatAt(p.timeOf(33.5)) - 33.5) < 0.01, 'timeOf');
  const j = createPulse(JSON.parse(JSON.stringify(d))), k = createPulse(JSON.parse(JSON.stringify(packPulse(d)))), s = createPulse(structuredClone(d)); for (const t of [0, 3.3, 40]) for (const q of [j, k, s]) ok(Math.abs(q.at(t).beat - p.at(t).beat) < 0.002 && Math.abs(q.at(t).energy - p.at(t).energy) < 1e-6, 'through JSON');
  const g = createPulse(null), a = g.at(1.25, {}); ok(a.beat === 2.5 && a.bpm === 120 && a.level === 0.5 && a.energy === 1 && a.measured === false && a.hit === 0, 'the guess'); for (const junk of [{}, { beats: [] }, { beats: [1] }, 'x', 7, { beats: [NaN, 1, 1, 0] }]) ok(createPulse(junk).at(1).measured === false, 'junk');
  console.log(`the clock: never backward, speed changes at most ${(worst * 100).toFixed(2)}% from frame to frame`);
}

/* ---- names: words that make up bands and songs nobody has */
{
  const A = ['Wet Socks', 'The Damp Towels', 'Gravel Pudding', 'Señor Mop', 'DJ Plunger', 'Nora McBucket', 'Zé Do Balde', 'Bogroll'], T = ['Puddle In The Hallway', 'Who Left This Here', 'Mind My Sandwich', 'Canção Do Ralo', 'It\'s A Leak', 'I\'m Not The Plumber', 'Squeaky Door (Part 2)', '40 Buckets', 'Drip'];
  const camel = (s) => s.replace(/(\p{L})'(?=\p{Ll})/gu, '$1_').replace(/ /g, ''), pad = (i, k) => String(i).padStart(k, '0'); let count = 0, i = 0;
  const is = (file, title, artist) => { count++; const r = readName(file); ok(r.title === title && r.artist === artist, `${file} -> ${r.title} | ${r.artist}`); };
  for (const a of A) for (const t of T) { i++;
    is(`${a} - ${t}.mp3`, t, a); is(`${pad(i, 4)}_${camel(t)}_${camel(a)}.mp3`, t, a);
    is([`SF${100 + i}-0${i % 9 + 1} - ${a} - ${t}.cdg`, `${pad(i % 99, 2)} - ${a} - ${t}.m4a`, `${a} - ${t} [Karaoke].mp3`, `${t} (In the Style of ${a}) [Karaoke Version].mp3`, `SC${7000 + i}-12 ${a} - ${t}.mp3`, `${a} – ${t} (Karaoke Version).ogg`, `${pad(i % 99, 2)}. ${a} - ${t} (Instrumental).flac`][i % 7], t, a);
  }
  is('SFWX055-05 - Worth a Sock to Me.mp3', 'Worth a Sock to Me', ''); is('0059_MindMySandwich-Bogroll.mp3', 'Mind My Sandwich', 'Bogroll'); is('MindMySandwich [Karaoke].mp3', 'Mind My Sandwich', ''); is('Wet_Socks_-_Drip.mp3', 'Drip', 'Wet Socks'); is('40 Buckets - Drip.mp3', 'Drip', '40 Buckets'); is('0071_Oh!...NotAgain_Nora Puddle.mp3', 'Oh!... Not Again', 'Nora Puddle'); is('0072_(ICan_tFindThe)Mop_WetSocks.mp3', '(I Can\'t Find The) Mop', 'Wet Socks'); is('0073_DripBeforeYouHip-Hop_Zed.mp3', 'Drip Before You Hip-Hop', 'Zed'); is('qqq.mp3', 'qqq', ''); is('7.mp3', '7', ''); is('[Karaoke].mp3', '[Karaoke]', '');
  console.log(count + ' names read');
  const g = readTags('\ufeff[ti:Drip]\n[ar: Wet Socks (Karaoke)]\n[00:01.00]x'); ok(g.title === 'Drip' && g.artist === 'Wet Socks', 'tags'); ok(!readTags('[ar:Unknown Artist]\n[ti:]').artist, 'empty tags');
  const f = (name, dir = '') => ({ name, dir }), p = pair([f('A.mp3'), f('a.LRC'), f('a.prompt.LRC'), f('B.mp3', 'x'), f('b.cdg', 'y'), f('b.lrc', 'x'), f('C.wav'), f('C.mp3'), f('d.prompts.lrc'), f('d.ogg'), f('notes.txt'), f('._A.mp3'), f('E.mp3', '1'), f('E.mp3', '2'), f('e.lrc', '1'), f('E.lrc', '2')]);
  ok(p.map((s) => s.sound.dir + s.sound.name + ':' + (s.words ? s.words.dir + s.words.name : '-')).join(' ') === 'A.mp3:a.LRC xB.mp3:yb.cdg C.mp3:- d.ogg:- 1E.mp3:1e.lrc 2E.mp3:2E.lrc', 'pairs: ' + JSON.stringify(p));
}
/* ---- the library, as far as node goes */
{
  const s = createSongs({ onChange() {} }), F = (name, body = 'x') => new File([body], name), g = s.addFiles([F('Señor Mop - Canção.mp3'), F('señor mop - canção.lrc', '[ti:Canção Do Ralo]\n[00:01.00]la'), F('Bogroll - Drip.mp3'), F('read me.txt')], 'A bag'); await g.ready;
  ok(g.count === 2 && s.list.map((x) => x.title).join() === 'Drip,Canção Do Ralo', 'dropped files: ' + JSON.stringify(s.list)); ok(s.search('ralo senor').length === 1 && s.search('').length === 2 && !s.search('zebra').length, 'search'); ok(s.addFiles([F('x.txt')]) === null, 'nothing dropped');
  const o = await s.open(s.search('ralo')[0]); ok(o.words?.kind === 'lrc' && /la$/.test(o.words.text) && o.url.startsWith('blob:'), 'open'); o.release(); o.release();
  const seen = new Set(); await s.addFiles(Array.from({ length: 30 }, (_, i) => F(`Bogroll - Song ${i}.mp3`)), 'More').ready; for (let i = 0; i < 32; i++) seen.add(s.random()); ok(seen.size === 32, 'every song a turn: ' + seen.size); await s.remove(g.id); ok(s.groups.length === 1 && s.list.length === 30, 'remove');
}

if (process.argv.includes('--page')) await (await import('./songs-page.mjs')).default(ok);
console.log(bad ? `${bad} of ${n} checks FAILED` : `all ${n} checks passed`); process.exitCode = bad ? 1 : 0;
