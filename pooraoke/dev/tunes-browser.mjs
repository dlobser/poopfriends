// Two checks from outside:   node dev/tunes-browser.mjs      (the dev server must be running)
// 1. a browser's own decoder puts each mp3 at the same place in time as ffmpeg's      2. the songs module's measuring (js/songs/measure.js), told nothing, finds the tempo and the beats the score has
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SONGS } from './tunes-score.mjs';
import { SR } from './tunes-synth.mjs';
import { OUT, decode } from './tunes-build.mjs';
import { open } from './browser.mjs';
const all = SONGS.map((s) => ({ s, c: decode(join(OUT, s.id + '.mp3')), p: JSON.parse(readFileSync(join(OUT, s.id + '.pulse.json'), 'utf8')) })), AT = 30 * SR, N = 4000; const b = await open({ prefix: 'tunes-' });
try {
  await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/pooraoke/songs/index.json' }); await b.until(`location.pathname.endsWith('index.json') && document.readyState === 'complete'`);
  for (const { s, c } of all) { const r = await b.run(`const x = await (await fetch('./${s.id}.mp3')).arrayBuffer(), d = await new OfflineAudioContext(2, 100, ${SR}).decodeAudioData(x), a = new Audio('./${s.id}.mp3'); await new Promise((y, n) => { a.onloadedmetadata = y; a.onerror = () => n(new Error('no audio')); }); return { n: d.length, dur: a.duration, x: Array.from(d.getChannelData(0).subarray(${AT - 2400}, ${AT + N + 2400})) }`); let best = -1, at = 0; for (let k = 0; k <= 4800; k++) { let q = 0; for (let i = 0; i < N; i += 2) q += c[0][AT + i] * r.x[k + i]; if (q > best) { best = q; at = k - 2400; } } console.log(`${s.id}: browser ${(r.n / SR).toFixed(3)} s (audio element ${r.dur.toFixed(3)}), ffmpeg ${(c[0].length / SR).toFixed(3)} s, apart by ${(at / SR * 1000).toFixed(2)} ms`); }
} finally { await b.close(); }
const { measure, mono } = await import('../js/songs/measure.js').catch(() => ({})); if (measure) for (const { s, c, p } of all) { try { const m = measure(mono(c), SR), off = Array.from(m.beats).filter((t) => t < p.duration - 3).map((t) => (t - p.beats.reduce((a, q) => (Math.abs(q - t) < Math.abs(a - t) ? q : a), -9)) * 1000).sort((x, y) => x - y); console.log(`${s.id}: the songs module finds ${m.bpm.toFixed(2)} bpm (score ${s.bpm}), sure ${m.sure.toFixed(2)}, bar ${m.bar}, its beats ${off[off.length >> 1].toFixed(0)} ms from the score's in the middle, ${off[Math.floor(off.length * .05)].toFixed(0)} to ${off[Math.floor(off.length * .95)].toFixed(0)} for nine in ten`); } catch (e) { console.log(s.id + ': the songs module: ' + e.message); } }
