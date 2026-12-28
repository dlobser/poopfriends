// node dev/audio-test.mjs            every take of every effect: clicks, peak, loudness, length (no browser needed)
// node dev/audio-test.mjs --wav DIR  also writes the first take of each as a .wav
import { writeFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { SR, clicks, finish, loudest, rngFrom } from '../js/audio/dsp.js';
import { NAMES, clip, setClip } from '../js/audio/recordings.js';
import { SOUNDS, LOOPS, STROKE, COURSE } from '../js/audio/sounds.js';
// the recordings: as they are in the game, and, for the table below, each by itself, trimmed and faded
const DIR = new URL('../sounds/', import.meta.url); for (const n of NAMES) { const b = readFileSync(new URL(n + '.wav', DIR)); setClip(n, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
const used = new Set([...STROKE, ...COURSE].flat().flatMap((x) => x.filter((v) => typeof v === 'string'))), files = readdirSync(DIR).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -4)); for (const f of files) if (!used.has(f)) console.log('not used by any sound:', f); for (const f of used) if (!files.includes(f)) console.log('MISSING:', f);
const RAW = Object.fromEntries(NAMES.map((n) => ['rec ' + n, [() => finish(clip(n).slice(), .18, .72, .06), 1, 1]]));
const at = process.argv.indexOf('--wav'), dir = at > 0 ? process.argv[at + 1] : null; if (dir) mkdirSync(dir, { recursive: true });
/** what it sounds like in numbers: 20 bands x 6 slices of its first 0.6 s, in dB under its loudest */
function print(x) { const N = 2048, out = []; for (let k = 0; k < 6; k++) { const at = Math.floor(k * .1 * SR), P = new Float64Array(20); for (let b = 0; b < 20; b++) { const f = 90 * Math.pow(70, b / 19); for (const g of [.94, 1.06]) { let a = 0, c = 0; for (let i = 0; i < N * 2; i++) { const w = .5 - .5 * Math.cos(Math.PI * i / N), v = (x[at + i] || 0) * w, p = 2 * Math.PI * f * g * i / SR; a += v * Math.cos(p); c += v * Math.sin(p); } P[b] += a * a + c * c; } } out.push(...P); } const top = Math.max(...out); return out.map((v) => Math.max(-45, 10 * Math.log10(v / top + 1e-9))); }
const wav = (chs) => { const n = chs[0].length, c = chs.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(chs[k][i] * 32000), 44 + (i * c + k) * 2); return b; };
/** seconds until it has fallen 40 dB under its loudest 10 ms for good */
export const length = (x) => { const w = SR / 100, e = []; for (let i = 0; i + w <= x.length; i += w) { let s = 0; for (let j = 0; j < w; j++) s += x[i + j] ** 2; e.push(s); } const top = Math.max(...e); let i = e.length - 1; while (i > 0 && e[i] < top * 1e-4) i--; return (i + 1) / 100; };
const centroid = (x) => { let a = 0, b = 0; for (let i = 1; i < x.length; i++) { a += (x[i] - x[i - 1]) ** 2; b += x[i] ** 2; } return Math.sqrt(a / b) * SR / 2 / Math.PI; };
const LOUD = {}, PEAK = {}; let bad = 0, total = 0, secs = 0, ms = 0;
console.log('sound           step takes  peak  loud(40ms)  length  bright Hz  steps>.15  worst  corner  ends');
for (const [name, [make, takes, steps]] of Object.entries({ ...RAW, ...SOUNDS, ...Object.fromEntries(Object.entries(LOOPS).map(([k, f]) => ['~' + k, [f, 1, 1]])) })) for (let s = 0; s < steps; s++) {
  const m = { peak: 0, loud: 9, len: 9, steps: 0, worst: 0, lone: 0, ends: 0, hz: 0 }, n = Math.max(takes, name === 'boost' ? 15 : 4);
  for (let i = 0; i < n; i++) {
    const t0 = performance.now(), chs = make(rngFrom(1000 * i + 17 * s + name.length), s, i); ms += performance.now() - t0; secs += chs[0].length / SR; total++;
    if (chs.some((c) => c.some((v) => !Number.isFinite(v)))) { console.log(name, s, 'NOT A NUMBER'); bad++; }
    const c = clicks(chs); m.steps += c.steps; for (const k of ['peak', 'worst', 'lone', 'ends']) m[k] = Math.max(m[k], c[k]); m.loud = Math.min(m.loud, loudest(chs[0])); m.len = Math.min(m.len, length(chs[0])); m.hz += centroid(chs[0]) / n; if (dir && !i) writeFileSync(`${dir}/${name.replace('~', 'loop-')}-${s}.wav`, wav(chs));
    if (name[0] === '~') { const x = chs[0]; m.ends = Math.abs(x[0] - x[x.length - 1]); if (m.ends > .05) bad++; }      // a loop: the step over its seam
  }
  if (m.steps || (name[0] !== '~' && m.ends > 1e-4) || m.loud < .02 || m.lone > 9) bad++;
  LOUD[`${name} ${s}`] = m.loud; PEAK[`${name} ${s}`] = m.peak;
  console.log(name.padEnd(16), String(s).padStart(2), String(takes).padStart(4), m.peak.toFixed(2).padStart(7), m.loud.toFixed(3).padStart(9), m.len.toFixed(2).padStart(9), String(Math.round(m.hz)).padStart(9), String(m.steps).padStart(9), m.worst.toFixed(3).padStart(9), m.lone.toFixed(0).padStart(6), m.ends.toFixed(4).padStart(8));
}
// round 2: every new sound is there, does not clip, and is no louder than the two things that were loudest in a race before it (a trip and a slip), nor lost under a jump
const REF = { jump: LOUD['jump 0'], trip: LOUD['trip 0'], slip: LOUD['slip 0'] }; console.log(`round 2, next to jump ${REF.jump.toFixed(3)}, trip ${REF.trip.toFixed(3)}, slip ${REF.slip.toFixed(3)}:`);
for (const n of ['warn', 'splat', 'miss', 'whistle', 'fly', '~roll', '~spray']) for (let s = 0; s < (SOUNDS[n] ? SOUNDS[n][2] : 1); s++) { const v = LOUD[`${n} ${s}`], ok = v && PEAK[`${n} ${s}`] < .75 && v <= REF.slip * 1.25 && v >= REF.jump * .6; if (!ok) bad++; console.log(' ', n.padEnd(9), s, v ? `${v.toFixed(3)}  ${(20 * Math.log10(v / REF.trip)).toFixed(1)} dB against a trip` : 'MISSING', ok ? 'ok' : 'WRONG'); }
console.log(`${total} takes, ${secs.toFixed(0)} s of sound in ${ms.toFixed(0)} ms; ${bad} problems`); process.exitCode = bad ? 1 : 0;

if (process.argv.includes('--alike')) {      // which two are closest to each other? (mean dB apart; two takes of one sound are the yardstick)
  const apart = (a, b) => { let t = 0, n = 0; a.forEach((v, i) => { if (Math.max(v, b[i]) > -35) { t += Math.abs(Math.max(v, -40) - Math.max(b[i], -40)); n++; } }); return t / n; };
  const P = [], own = []; for (const [name, [make, , steps]] of Object.entries(SOUNDS)) for (const s of steps > 3 || steps === 2 ? Array.from({ length: steps }, (_, i) => i) : [steps - 1]) { const a = print(make(rngFrom(5), s)[0]), b = print(make(rngFrom(77), s)[0]); own.push(apart(a, b)); P.push([name, s, a]); }
  const D = []; for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) if (P[i][0] !== P[j][0] ) D.push([apart(P[i][2], P[j][2]), `${P[i][0]} ${P[i][1]}`, `${P[j][0]} ${P[j][1]}`]); D.sort((a, b) => a[0] - b[0]); console.log('two takes of one sound differ by', (own.reduce((a, b) => a + b) / own.length).toFixed(1), 'dB; the closest pairs:'); for (const d of D.slice(0, 22)) console.log(d[0].toFixed(1), d[1], '|', d[2]);
}
