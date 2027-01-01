// node dev/audio-test.mjs            every take of every effect (clicks, loudness, how soon it is heard), the clock, the voice finder. No browser.
// node dev/audio-test.mjs --wav DIR  also writes the first take of each as a .wav
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { SR, clicks, loudest, rngFrom } from '../js/audio/dsp.js';
import { NAMES as RECS, setClip } from '../js/audio/recordings.js';
import { SOUNDS, SWELLS } from '../js/audio/sounds.js';
import { ALSO, FROM, NAMED, NAMES } from '../js/audio/named.js';
import { createClock } from '../js/audio/clock.js';
import { Hear } from '../js/audio/hear.js';
import { band, rms, room, singer } from './audio-signals.mjs';
let bad = 0; const ok = (c, what) => { if (!c) { bad++; console.log('  FAILED: ' + what); } };
const DIR = new URL('../sounds/', import.meta.url); for (const n of RECS) { const b = readFileSync(new URL(n + '.wav', DIR)); setClip(n, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
const src = readFileSync(new URL('../js/audio/sounds.js', import.meta.url), 'utf8'); for (const f of readdirSync(DIR)) ok(src.includes(`'${f.slice(0, -4)}'`), 'no sound uses the recording ' + f);
for (const [n, [s, q]] of Object.entries(FROM)) ok(SOUNDS[s] && (q.step ?? 0) < SOUNDS[s][2], 'name ' + n); for (const [a, n] of Object.entries(ALSO)) ok(NAMES.includes(n), 'other name ' + a); for (const n of ['applause', 'cheer', 'flush', 'drumroll', 'rimshot', 'ding']) ok(NAMES.includes(n), n);

// ---- 1 the effects
const at = process.argv.indexOf('--wav'), dir = at > 0 ? process.argv[at + 1] : null; if (dir) mkdirSync(dir, { recursive: true });
const wav = (chs) => { const n = chs[0].length, c = chs.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(chs[k][i] * 32000), 44 + (i * c + k) * 2); return b; };
/** ms until it is 20 dB under its loudest 5 ms */
const onset = (x) => { const w = 240, e = []; for (let i = 0; i + w <= x.length; i += 48) { let s = 0; for (let j = 0; j < w; j++) s += x[i + j] ** 2; e.push(s); } const top = Math.max(...e); return e.findIndex((s) => s > top * .01) + 5; };
let total = 0, ms = 0, len = 0; console.log('sound           step takes  peak   loud  secs  ms to be heard  steps>.15  worst  corner');
for (const [name, [make, takes, steps]] of Object.entries(SOUNDS)) for (let s = 0; s < steps; s++) {
  const m = { peak: 0, loud: 9, len: 0, steps: 0, worst: 0, lone: 0, ends: 0, on: 0 };
  for (let i = 0; i < Math.max(takes, 3); i++) { const t0 = performance.now(), chs = make(rngFrom(1000 * i + 17 * s + name.length), s, i); ms += performance.now() - t0; total++; len += chs[0].length / SR; ok(chs.every((c) => c.every(Number.isFinite)), name + ' is not a number'); const c = clicks(chs); m.steps += c.steps; for (const k of ['peak', 'worst', 'lone', 'ends']) m[k] = Math.max(m[k], c[k]); m.loud = Math.min(m.loud, loudest(chs[0])); m.len = Math.max(m.len, chs[0].length / SR); m.on = Math.max(m.on, onset(chs[0])); if (dir && !i) writeFileSync(`${dir}/${name.replace(/[* ]+/g, '_')}-${s}.wav`, wav(chs)); }
  ok(!m.steps && m.ends < 1e-4 && m.loud > .015 && m.lone < 9, `${name} ${s}: a click, an open end or too soft`); if (!SWELLS.has(name)) ok(m.on <= 25, `${name} ${s} is heard only after ${m.on} ms`);
  console.log(name.padEnd(16), String(s).padStart(2), String(takes).padStart(4), m.peak.toFixed(2).padStart(7), m.loud.toFixed(3).padStart(6), m.len.toFixed(1).padStart(5), (m.on + (SWELLS.has(name) ? ' (swells)' : '')).padStart(12), String(m.steps).padStart(9), m.worst.toFixed(3).padStart(9), m.lone.toFixed(1).padStart(6));
}
console.log(`${total} takes, ${len.toFixed(0)} s of sound, made in ${ms.toFixed(0)} ms`);

// ---- 2 the clock, beside made-up players: the truth is known here. step: how often the player's number changes; jitter: how wrongly it says it
for (const [who, step, jitter, drift] of [['smooth, 1 ms wrong', 0, .001, 0], ['steps of 10 ms', .01, 0, 0], ['steps of 40 ms', .04, .002, 0], ['steps of 23 ms, fast by 300 in a million', .023, 0, 3e-4], ['steps of 100 ms', .1, 0, 0]]) for (const hz of [60, 24]) {
  const c = createClock(), r = rngFrom(3); c.hold(0); let worst = 0, sum = 0, n = 0, back = 0, was = 0, rough = 0; const start = .2;
  for (let t = 0; t < 60; t += 1 / hz * (.8 + .4 * r())) { const true_ = Math.max(0, (t - start) * (1 + drift)), raw = true_ <= 0 ? 0 : (step ? Math.floor(true_ / step) * step : true_) - jitter * r(), h = c.at(Math.max(0, raw), t); if (h < was - 1e-9) back++; if (t > 1.5) { const e = h - true_; worst = Math.max(worst, Math.abs(e)); sum += e; n++; rough = Math.max(rough, Math.abs(h - was - (true_ - wasT))); } was = h; var wasT = true_; }
  console.log(`clock: ${who}, read ${hz} a second: off by ${(sum / n * 1000).toFixed(1)} ms on average, ${(worst * 1000).toFixed(1)} at worst; unevenness from one frame to the next ${(rough * 1000).toFixed(2)} ms`); ok(!back && worst < Math.max(.02, step * .6) && rough < .004, 'clock ' + who);
}
{ // a stall of a second in the middle, a pause, a seek back
  const c = createClock(); c.hold(0); let was = 0, back = 0, over = 0, true_ = 0, raw = 0; for (let t = 0; t < 12; t += 1 / 60) { const stuck = t > 5 && t < 6; if (!stuck) true_ += 1 / 60; raw = Math.floor(true_ / .02) * .02; const h = c.at(raw, t); if (h < was - 1e-9) back++; over = Math.max(over, h - true_); was = h; }
  console.log(`clock: the player sticks for a second and nobody says so: runs on ${(over * 1000).toFixed(0)} ms too far, never back (${back}); at the end off by ${((was - true_) * 1000).toFixed(1)} ms`); ok(!back && over < .35 && Math.abs(was - true_) < .02, 'clock: a stall');
  const p = c.at(raw, 13, false); ok(c.at(raw, 14, false) === p, 'clock: stands while paused'); c.hold(3); ok(c.at(3, 15) === 3 && c.at(3.02, 15.02) === 3.02, 'clock: a seek is at once'); ok(c.stats.leaps === 0, 'clock: no leaps');
}

// ---- 3 the voice finder: a loud band out of the loudspeakers in a room, a singer, a little hiss
const S = 40, song = band(S), ph = [[6, 10], [12, 15], [18, 22], [25, 29], [32, 36]], sung = singer(S, ph);
console.log('voice against the song at the microphone (dB) | mouth open (> 0.25) while sung | while only the band plays | level sung | ms from a note to open (middle one)');
for (const [ms_, rt, ref] of [[60, .4, true], [200, .7, true], [60, .4, false]]) { const inRoom = room(song, { ms: ms_, rt }), g = .1 / rms(inRoom);
  for (const snr of [null, 12, 9, 6, 3, 0, -3]) {
    const k = snr === null ? 0 : .1 / .16 * 10 ** (snr / 20), r = rngFrom(8), mic = inRoom.map((x, i) => x * g + k * sung.x[i] + .001 * (r() - .5)), h = new Hear(SR), out = []; const t0 = performance.now(); for (let i = 0; i < mic.length; i += 128) h.push(mic.subarray(i, i + 128), ref ? song.subarray(i, i + 128) : null, (v) => out.push(v)); const cost = (performance.now() - t0) / S / 10;
    let a = 0, an = 0, b = 0, bn = 0, lv = 0; out.forEach((v, i) => { const t = i / 100; if (t < 4) return; if (sung.notes.some(([p, q]) => t >= p + .04 && t < q - .02)) { an++; lv += v; if (v > .25) a++; } else if (!ph.some(([p, q]) => t > p - .05 && t < q + .25)) { bn++; if (v > .25) b++; } });
    const wait = ph.map(([p]) => { const i = out.findIndex((v, j) => j >= p * 100 && v > .25); return i < 0 ? 999 : i * 10 - p * 1000 + 10; }).sort((x, y) => x - y)[2];
    console.log(`  room ${ms_} ms late, echo ${rt} s, ${ref ? 'song known  ' : 'song unknown'} | ${snr === null ? 'nobody' : String(snr).padStart(6)} | ${(a / an * 100).toFixed(0).padStart(3)}% | ${(b / bn * 100).toFixed(1).padStart(5)}% | ${(lv / an).toFixed(2)} | ${wait}   (${cost.toFixed(1)}% of one processor core)`);
    if (ref) { ok(b / bn < .03, 'the band alone opens the mouth'); if (snr >= 9) ok(a / an > .85 && wait <= 90, 'a clear voice is missed or late'); if (snr === null) ok(a / an < .03, 'the band alone opens the mouth'); }
  }
}
{ const h = new Hear(SR), out = [], r = rngFrom(2), mic = sung.x.map((v) => v * .4 + .001 * (r() - .5)); for (let i = 0; i < mic.length; i += 128) h.push(mic.subarray(i, i + 128), null, (v) => out.push(v)); let a = 0, n = 0, b = 0, m = 0; out.forEach((v, i) => { const t = i / 100; if (t < 2) return; if (sung.notes.some(([p, q]) => t >= p + .04 && t < q - .02)) { n++; if (v > .25) a++; } else if (!ph.some(([p, q]) => t > p - .05 && t < q + .25)) { m++; if (v > .25) b++; } }); console.log(`  no song at all, somebody sings in a quiet room: open ${(a / n * 100).toFixed(0)}% of the notes, ${(b / m * 100).toFixed(1)}% of the silence`); ok(a / n > .85 && b / m < .02, 'a voice in a quiet room'); }
console.log(bad ? bad + ' problems' : 'all good'); process.exitCode = bad ? 1 : 0;
