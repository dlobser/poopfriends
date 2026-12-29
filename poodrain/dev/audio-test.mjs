// node dev/audio-test.mjs            every take of every sound, the loops and the tunes: clicks, peak, loudness, length (no browser, no sound)
// node dev/audio-test.mjs --wav DIR  also writes the first take of each as a .wav, for somebody who can listen
import { writeFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { SR, clicks, loudest, rngFrom } from '../js/audio/dsp.js';
import { NAMES, setClip } from '../js/audio/recordings.js';
import { SOUNDS, LOOPS } from '../js/audio/sounds.js';
import { SCORES, TUNES, parse, renderTune } from '../js/audio/tunes.js';
import { ZONES } from '../js/core/catalog.js';
const DIR = new URL('../sounds/', import.meta.url); for (const n of NAMES) { const b = readFileSync(new URL(n + '.wav', DIR)); setClip(n, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
const src = readFileSync(new URL('../js/audio/sounds.js', import.meta.url), 'utf8'); for (const f of readdirSync(DIR)) if (!src.includes(`'${f.replace('.wav', '')}'`)) console.log('not used by any sound:', f);
const at = process.argv.indexOf('--wav'), dir = at > 0 ? process.argv[at + 1] : null; if (dir) mkdirSync(dir, { recursive: true });
const wav = (chs) => { const n = chs[0].length, c = chs.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(chs[k][i] * 32000), 44 + (i * c + k) * 2); return b; };
const bright = (x) => { let a = 0, b = 0; for (let i = 1; i < x.length; i++) { a += (x[i] - x[i - 1]) ** 2; b += x[i] ** 2; } return Math.sqrt(a / b) * SR / 2 / Math.PI; };
let bad = 0, total = 0, all = 0; const wrong = (...a) => { bad++; console.log('  WRONG', ...a); };
for (const z of ZONES) if (!LOOPS[z.id]) wrong('no water for', z.id);
console.log('sound        step takes  peak  loud  length  bright  steps>.15  worst    ends      ms');
const row = (name, s, n, m) => console.log(name.padEnd(12), String(s).padStart(3), String(n).padStart(5), m.peak.toFixed(2).padStart(6), m.loud.toFixed(3).padStart(6), m.len.toFixed(2).padStart(6), String(Math.round(m.hz)).padStart(7), String(m.steps).padStart(8), m.worst.toFixed(3).padStart(9), m.ends.toFixed(5).padStart(9), m.ms.toFixed(0).padStart(6));
const nan = (chs) => chs.some((c) => c.some((v) => !Number.isFinite(v)));
for (const [name, [make, takes, steps]] of Object.entries(SOUNDS)) for (let s = 0; s < steps; s++) {
  const m = { peak: 0, loud: 9, len: 0, steps: 0, worst: 0, ends: 0, hz: 0, ms: 0 }, n = Math.max(takes, name === 'boost' || name === 'throw' || name === 'cork' ? 12 : 4);
  for (let i = 0; i < n; i++) {
    const t0 = performance.now(), chs = make(rngFrom(1000 * i + 17 * s + name.length), s, i), ms = performance.now() - t0; m.ms = Math.max(m.ms, ms); if (i < takes) all += ms; total++; if (nan(chs)) wrong(name, s, 'not a number');
    const c = clicks(chs); m.steps += c.steps; for (const k of ['peak', 'worst', 'ends']) m[k] = Math.max(m[k], c[k]); m.loud = Math.min(m.loud, loudest(chs[0])); m.len = Math.max(m.len, chs[0].length / SR); m.hz += bright(chs[0]) / n; if (dir && !i) writeFileSync(`${dir}/${name}-${s}.wav`, wav(chs));
  }
  row(name, s, takes, m); if (m.steps || m.ends > 1e-3 || m.peak > .8 || m.loud < .015) wrong(name, s);
}
const seam = (c) => Math.abs(c[0] - c[c.length - 1]);
for (const [name, f] of Object.entries(LOOPS)) { const t0 = performance.now(), chs = f(rngFrom(5)), ms = performance.now() - t0, twice = chs.map((c) => { const o = new Float32Array(c.length * 2); o.set(c); o.set(c, c.length); return o; }), c = clicks(twice); all += ms; total++; if (nan(chs)) wrong(name, 'not a number'); row('~' + name, 0, 1, { ...c, ends: Math.max(...chs.map(seam)), loud: loudest(chs[0]), len: chs[0].length / SR, hz: bright(chs[0]), ms }); if (c.steps || Math.max(...chs.map(seam)) > .05) wrong(name, 'seam'); if (dir) writeFileSync(`${dir}/loop-${name}.wav`, wav(twice)); }
for (const name of TUNES) {
  const S = SCORES[name]; for (const k of ['tune', 'reed', 'both', 'chords']) if (S[k] && Math.abs(parse(S[k]).total - S.beats) > 1e-6 && !(S.once && parse(S[k]).total <= S.beats)) wrong(name, k, 'has', parse(S[k]).total, 'beats of', S.beats);
  const t0 = performance.now(), chs = renderTune(name), ms = performance.now() - t0, x = S.once ? chs : chs.map((c) => { const o = new Float32Array(c.length + SR); o.set(c); o.set(c.subarray(0, SR), c.length); return o; }), c = clicks(x); all += ms; total++; if (nan(chs)) wrong(name, 'not a number');
  row('*' + name, 0, 1, { ...c, ends: S.once ? c.ends : Math.max(...chs.map(seam)), loud: loudest(chs[0]), len: chs[0].length / SR, hz: bright(chs[0]), ms }); if (c.steps || (S.once && c.ends > 1e-3)) wrong(name); if (dir) writeFileSync(`${dir}/tune-${name}.wav`, wav(chs));
}
console.log(`${total} pieces, a whole larder takes ${(all / 1000).toFixed(1)} s to make here; ${bad} problems`); process.exitCode = bad ? 1 : 0;
