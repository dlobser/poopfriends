// node dev/audio-test.mjs            (Poop Quest) every take of every effect: clicks, peak, loudness, length (no browser needed)
// node dev/audio-test.mjs --wav DIR  also writes the first take of each as a .wav
import { writeFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { SR, clicks, finish, loudest, rngFrom } from '../js/audio/dsp.js';
import { NAMES, clip, setClip } from '../js/audio/recordings.js';
import { SOUNDS } from '../js/audio/sounds.js';
import { createAudio } from '../js/audio/index.js';
import { TUNES } from '../js/audio/music.js';
import { AREAS } from '../js/core/catalog.js';
// the recordings: as they are in the game, and, for the table below, each by itself, trimmed and faded
const DIR = new URL('../sounds/', import.meta.url); for (const n of NAMES) { const b = readFileSync(new URL(n + '.wav', DIR)); setClip(n, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
// is every recording used by some sound? (looked up in the source)
const src = readFileSync(new URL('../js/audio/sounds.js', import.meta.url), 'utf8'), files = readdirSync(DIR).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -4)); for (const f of files) if (!src.includes(`'${f}'`)) console.log('not used by any sound:', f); for (const f of NAMES) if (!files.includes(f)) console.log('MISSING:', f);
const RAW = Object.fromEntries(NAMES.map((n) => ['rec ' + n, [() => finish(clip(n).slice(), .18, .72, .06), 1, 1]]));
const at = process.argv.indexOf('--wav'), dir = at > 0 ? process.argv[at + 1] : null; if (dir) mkdirSync(dir, { recursive: true });
function print(x) { const N = 2048, out = []; for (let k = 0; k < 6; k++) { const at = Math.floor(k * .1 * SR), P = new Float64Array(20); for (let b = 0; b < 20; b++) { const f = 90 * Math.pow(70, b / 19); for (const g of [.94, 1.06]) { let a = 0, c = 0; for (let i = 0; i < N * 2; i++) { const w = .5 - .5 * Math.cos(Math.PI * i / N), v = (x[at + i] || 0) * w, p = 2 * Math.PI * f * g * i / SR; a += v * Math.cos(p); c += v * Math.sin(p); } P[b] += a * a + c * c; } } out.push(...P); } const top = Math.max(...out); return out.map((v) => Math.max(-45, 10 * Math.log10(v / top + 1e-9))); }
const wav = (chs) => { const n = chs[0].length, c = chs.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(chs[k][i] * 32000), 44 + (i * c + k) * 2); return b; };
/** seconds until it has fallen 40 dB under its loudest 10 ms for good */
export const length = (x) => { const w = SR / 100, e = []; for (let i = 0; i + w <= x.length; i += w) { let s = 0; for (let j = 0; j < w; j++) s += x[i + j] ** 2; e.push(s); } const top = Math.max(...e); let i = e.length - 1; while (i > 0 && e[i] < top * 1e-4) i--; return (i + 1) / 100; };
const centroid = (x) => { let a = 0, b = 0; for (let i = 1; i < x.length; i++) { a += (x[i] - x[i - 1]) ** 2; b += x[i] ** 2; } return Math.sqrt(a / b) * SR / 2 / Math.PI; };
let bad = 0, total = 0, secs = 0, ms = 0;
console.log('sound           step takes  peak  loud(40ms)  length  bright Hz  steps>.15  worst  corner  ends');
for (const [name, [make, takes, steps]] of Object.entries({ ...RAW, ...SOUNDS })) for (let s = 0; s < steps; s++) {
  const m = { peak: 0, loud: 9, len: 9, steps: 0, worst: 0, lone: 0, ends: 0, hz: 0 }, n = Math.max(takes, 3);
  for (let i = 0; i < n; i++) {
    const t0 = performance.now(), chs = make(rngFrom(1000 * i + 17 * s + name.length), s, i); ms += performance.now() - t0; secs += chs[0].length / SR; total++;
    if (chs.some((c) => c.some((v) => !Number.isFinite(v)))) { console.log(name, s, 'NOT A NUMBER'); bad++; }
    const c = clicks(chs); m.steps += c.steps; for (const k of ['peak', 'worst', 'lone', 'ends']) m[k] = Math.max(m[k], c[k]); m.loud = Math.min(m.loud, loudest(chs[0])); m.len = Math.min(m.len, length(chs[0])); m.hz += centroid(chs[0]) / n; if (dir && !i) writeFileSync(`${dir}/${name.replace(/ +/g, '_')}-${s}.wav`, wav(chs));
  }
  if (m.steps || m.ends > 1e-4 || m.loud < .015 || m.lone > 9) bad++;
  console.log(name.padEnd(16), String(s).padStart(2), String(takes).padStart(4), m.peak.toFixed(2).padStart(7), m.loud.toFixed(3).padStart(9), m.len.toFixed(2).padStart(9), String(Math.round(m.hz)).padStart(9), String(m.steps).padStart(9), m.worst.toFixed(3).padStart(9), m.lone.toFixed(0).padStart(6), m.ends.toFixed(4).padStart(8));
}
// every event of the contract (3.6, and the stage's step) has a line, and handle() swallows anything
const EVENTS = 'fire splat plunk hit daze wake stomp alert wind lob squirt bite flee jump land hurt out home hungry burn pickup corn give plant shake tip ripe area deliver eat full bake tap buy nope sew wear strip friend bus blown step gas smash outhouse travel heal fuel liftoff cauldron seamstress stir brew fling pit light end'.split(' ');
const audio = createAudio({ context: {} }), miss = EVENTS.filter((e) => !audio.events.includes(e)), more = audio.events.filter((e) => !EVENTS.includes(e)); if (miss.length || more.length) { bad++; console.log('events without a sound:', miss, 'sounds for no event:', more); }
for (const id of Object.keys(AREAS)) if (!TUNES[AREAS[id].tune || id]) { bad++; console.log('no tune for', id); } for (const n in TUNES) if (!readdirSync(new URL('../songs/', import.meta.url)).includes(n + '.scraggle')) { bad++; console.log('no song file for', n); }
audio.handle([{ type: 'fire' }, null, 3], null, null); audio.handle(null); audio.music('area', 'moon'); audio.play('nonsense'); audio.setVolume('fx', NaN);
console.log(`${total} takes, ${secs.toFixed(0)} s of sound in ${ms.toFixed(0)} ms; ${bad} problems`); process.exitCode = bad ? 1 : 0;
