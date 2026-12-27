// Cleans the owner's recordings and writes them to pootoones/sounds/ with a table of what they are (sounds/index.js).
//   node dev/sounds-import.mjs "C:/Users/.../poopfriends_fartSounds"
// The folder is only read. Each file becomes 48 kHz mono 16 bit: cut to where the sound really starts, a 2 ms fade in,
// cut and faded where it has died away, its peak at 0.9. Pitched ones also get their pitch, 100 times a second (`track`),
// so that the player can hold them on a note (js/audio/voices.js).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = process.argv[2], to = join(dirname(fileURLToPath(import.meta.url)), '..', 'sounds');
if (!from) { console.error('usage: node dev/sounds-import.mjs <folder of recordings>'); process.exit(1); }

// start of the file's name -> plain name. near: about where its pitch is, for those that have one. max: seconds kept.
// on: how loud (share of the peak) counts as the start: high for one that has a noise of its own before the hit.
const LIST = [
  ['thunderous_fart_#1', 'thunder-1', { near: 87 }], ['thunderous_fart_#2', 'thunder-2', { near: 88 }],
  ['thunderous_fart_#3', 'thunder-3', { near: 84 }], ['thunderous_fart_#4', 'thunder-4', { near: 83 }],
  ['deep_wet_fart_#1', 'deep-wet-1', { max: 1.3 }], ['deep_wet_fart_#3', 'deep-wet-3', { max: 1.2 }],
  ['explosive_fart_poop__#1', 'explosive-1', {}], ['explosive_fart_poop__#2', 'explosive-2', {}],
  ['poop_with_splatter_o_#3', 'splatter', { max: 0.9 }], ['giant_wet_plunger_pl_#4', 'plunger', { on: 0.3 }],
  ['fart_#1', 'fart-1', { near: 116 }], ['fart_#2', 'fart-2', { near: 110 }],
  ['fart_#4-1798341979535', 'fart-4a', { near: 121 }], ['fart_#4-1798341996267', 'fart-4b', { near: 120 }],
  ['petite_fart_#2', 'petite', {}], ['tiny_little_fart_#1', 'tiny-1', { near: 113 }], ['tiny_little_fart_#2', 'tiny-2', { near: 104 }],
];

function readWav(file) {
  const b = readFileSync(file);
  let at = 12, fmt = null;
  while (at + 8 <= b.length) {
    const id = b.toString('latin1', at, at + 4), n = b.readUInt32LE(at + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) };
    if (id === 'data') {
      if (fmt.bits !== 16 || fmt.rate !== 48000) throw new Error(`${file}: wanted 48 kHz, 16 bit`);
      const frames = Math.floor(Math.min(n, b.length - at - 8) / 2 / fmt.ch), x = new Float32Array(frames);
      for (let i = 0; i < frames; i++) for (let c = 0; c < fmt.ch; c++) x[i] += b.readInt16LE(at + 8 + 2 * (i * fmt.ch + c)) / 32768 / fmt.ch;
      return { x, rate: fmt.rate };
    }
    at += 8 + n + (n & 1);
  }
  throw new Error(file + ': no sound in it');
}

function writeWav(file, x, rate) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + 2 * i);
  writeFileSync(file, b);
  return createHash('sha1').update(b).digest('hex').slice(0, 8);
}

// The pitch every 10 ms: the best path through how well each lag repeats, one that does not jump.
function pitchTrack(x, rate, near) {
  const hop = rate / 100, win = Math.round(rate * 0.036), lo = Math.floor(rate / (near * 1.4)), hi = Math.ceil(rate / (near / 1.4)), step = 3;
  const lags = []; for (let l = lo; l <= hi; l += step) lags.push(l);
  const frames = Math.max(1, Math.floor(x.length / hop)), score = [];
  for (let f = 0; f < frames; f++) {
    // the window and its echo one lag later, centred on the frame
    score.push(lags.map((l) => {
      const a = Math.round(f * hop - (win + l) / 2);
      let xy = 0, xx = 1e-9, yy = 1e-9;
      for (let i = Math.max(0, a); i < a + win && i + l < x.length; i += 2) { xy += x[i] * x[i + l]; xx += x[i] * x[i]; yy += x[i + l] * x[i + l]; }
      return xy / Math.sqrt(xx * yy);
    }));
  }
  const best = [score[0].slice()], back = [];
  for (let f = 1; f < frames; f++) {
    const row = [], b = [];
    for (let j = 0; j < lags.length; j++) {
      let top = -1e9, k = j;
      for (let i = Math.max(0, j - 8); i <= Math.min(lags.length - 1, j + 8); i++) { const s = best[f - 1][i] - 12 * Math.abs(Math.log2(lags[i] / lags[j])); if (s > top) { top = s; k = i; } }
      row.push(top + score[f][j]); b.push(k);
    }
    best.push(row); back.push(b);
  }
  let j = best[frames - 1].indexOf(Math.max(...best[frames - 1]));
  const hz = new Array(frames), sure = new Array(frames);
  for (let f = frames - 1; f >= 0; f--) {
    const s = score[f], p = s[j - 1] ?? s[j], q = s[j + 1] ?? s[j], d = p - 2 * s[j] + q, off = d < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (p - q) / d)) : 0;
    hz[f] = rate / (lags[j] + off * step); sure[f] = s[j];
    if (f) j = back[f - 1][j];
  }
  const smooth = hz.map((_, f) => { let a = 0, w = 0; for (let k = -2; k <= 2; k++) if (hz[f + k]) { const g = (3 - Math.abs(k)) * Math.max(0.02, sure[f + k]); a += g * hz[f + k]; w += g; } return a / w; });
  return { hz: smooth, sure };
}

const files = readdirSync(from), table = {};
let bytes = 0;
for (const [start, name, o] of LIST) {
  const file = files.find((f) => f.startsWith(start) && f.toLowerCase().endsWith('.wav'));
  if (!file) { console.error('missing: ' + start); continue; }
  const { x, rate } = readWav(join(from, file));
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  // the start: the first sample that is a real part of the sound, and 2 ms before it for the fade
  let a = x.findIndex((v) => Math.abs(v) > peak * (o.on || 0.08));
  a = Math.max(0, a - Math.round(rate * 0.002));
  // the end: the last 20 ms that are louder than 5 % of the loudest 20 ms
  const w = rate / 50, loud = [];
  for (let i = a; i < x.length; i += w) { let s = 0; for (let k = i; k < Math.min(x.length, i + w); k++) s += x[k] * x[k]; loud.push(Math.sqrt(s / w)); }
  const top = Math.max(...loud);
  let last = loud.length - 1;
  while (last > 0 && loud[last] < top * 0.05) last--;
  // (a plop in the distance long after is not worth the bytes: a fifth of a second of quiet ends it)
  for (let i = 0, quiet = 0; i <= last; i++) { quiet = loud[i] < top * 0.045 ? quiet + 1 : 0; if (quiet > 10) { last = i - 10; break; } }
  const n = Math.min(x.length - a, Math.round(Math.min((last + 2) * w, (o.max || 9) * rate))), y = x.slice(a, a + n);
  // no hum and no slow drift under it
  const c = Math.exp(-2 * Math.PI * 35 / rate); let px = 0, py = 0;
  for (let i = 0; i < n; i++) { const v = y[i]; py = c * (py + v - px); px = v; y[i] = py; }
  const fin = Math.round(rate * 0.002), fout = Math.min(n, Math.round(rate * (o.max ? 0.12 : 0.03)));
  for (let i = 0; i < fin; i++) y[i] *= i / fin;
  for (let i = 0; i < fout; i++) y[n - 1 - i] *= i / fout;
  peak = 0; for (const v of y) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < n; i++) y[i] *= 0.9 / peak;
  let sum = 0, best = 0; const win = rate / 10;
  for (let i = 0; i < n; i++) { sum += y[i] * y[i]; if (i >= win) sum -= y[i - win] * y[i - win]; best = Math.max(best, sum); }
  const e = { seconds: +(n / rate).toFixed(3), peak: 0.9, rms: +Math.sqrt(best / win).toFixed(3) };
  if (o.near) {
    const t = pitchTrack(y, rate, o.near), good = t.hz.filter((_, i) => t.sure[i] > 0.5).sort((p, q) => p - q), all = good.length ? good : t.hz.slice().sort((p, q) => p - q);
    const mid = all[all.length >> 1];
    e.hz = +mid.toFixed(1);
    e.steady = +(good.length / t.hz.length).toFixed(2);                               // share of it that clearly has a pitch
    e.wander = Math.round(1200 * Math.log2(all[Math.floor(all.length * 0.9)] / all[Math.floor(all.length * 0.1)]));   // cents between its low and high parts
    e.track = t.hz.map((v) => +v.toFixed(1));
  }
  table[name] = e;
  e.v = writeWav(join(to, name + '.wav'), y, rate);          // (in its address, so that a changed file is fetched anew)
  bytes += 44 + 2 * n;
  console.log(name.padEnd(12), `cut at ${(a / rate).toFixed(3)} s, ${e.seconds} s, rms ${e.rms}`, e.hz ? `${e.hz} Hz, clear ${e.steady}, wanders ${e.wander} cents` : '', '<-', file);
}
writeFileSync(join(to, 'index.js'), `// Written by dev/sounds-import.mjs from the owner's recordings: do not edit.
// seconds; peak and rms (loudest tenth of a second); hz: its pitch in the middle, steady: share of it with a clear pitch, wander: cents
// between its low and high parts, track: the pitch 100 times a second. v: fingerprint of the file.
export const RECORDINGS = {
${Object.entries(table).map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`).join('\n')}
};
`);
console.log(`${Object.keys(table).length} files, ${(bytes / 1e6).toFixed(2)} MB`);
