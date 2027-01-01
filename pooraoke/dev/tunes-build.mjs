// Makes everything in songs/ from nothing:   node dev/tunes-build.mjs [id ...]      (TUNES_TMP: where the scratch files go)
// For each song of tunes-score.mjs: <id>.mp3 (played by tunes-synth.mjs, encoded by ffmpeg), <id>.lrc (word times straight from the notes), <id>.pulse.json (CONTRACT section 7), and index.json.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SONGS, layout, LEAD_IN } from './tunes-score.mjs';
import { render, SR } from './tunes-synth.mjs';
export const FF = process.env.FFMPEG || 'C:/_Main/batch/ffmpeg.exe', OUT = fileURLToPath(new URL('../songs/', import.meta.url)), ARTIST = 'The Poop Friends', TARGET = -16;
export const ff = (args, raw) => { const r = spawnSync(FF, ['-hide_banner', '-nostdin', ...args], { maxBuffer: 1 << 29, encoding: raw ? 'buffer' : 'utf8' }); if (r.status !== 0) throw new Error('ffmpeg: ' + String(r.stderr || r.error).slice(-600)); return raw ? r.stdout : r.stderr; };
export const loudness = (args) => { const t = ff([...args, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-']), s = t.slice(t.lastIndexOf('Summary')), g = (re) => +re.exec(s)[1]; return { lufs: g(/I:\s+(-?[\d.]+) LUFS/), range: g(/LRA:\s+(-?[\d.]+) LU/), peak: g(/Peak:\s+(-?[\d.]+) dBFS/) }; };
export const decode = (file) => { const b = ff(['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], true), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = x.length / 2, c = [new Float32Array(n), new Float32Array(n)]; for (let i = 0; i < n; i++) { c[0][i] = x[2 * i]; c[1][i] = x[2 * i + 1]; } return c; };
/** turned up by g and held under `top`: looks 3 ms ahead, lets go over 80 ms */
function limit(chs, g, top) { const n = chs[0].length, look = Math.round(.003 * SR), rel = Math.exp(-1 / (.08 * SR)), need = new Float32Array(n), out = chs.map(() => new Float32Array(n)); let most = 1; for (let i = 0; i < n; i++) need[i] = Math.min(1, top / Math.max(1e-9, Math.abs(chs[0][i]) * g, Math.abs(chs[1][i]) * g));
  const low = new Float32Array(n), q = []; let h = 0; for (let i = 0; i < n + look; i++) { if (i < n) { while (q.length > h && need[q.at(-1)] >= need[i]) q.pop(); q.push(i); } while (q[h] < i - 2 * look) h++; if (i >= look) low[i - look] = need[q[h]]; }      // the least within 3 ms either side
  let e = 1, sum = 0; const w = new Float32Array(look).fill(1); for (let i = 0; i < n; i++) { e = Math.min(low[i], 1 - (1 - e) * rel); const j = i % look; if (i % 65536 < 1) { sum = 0; for (let k = 0; k < look; k++) sum += w[k]; } sum += e - w[j]; w[j] = e; const k = Math.min(need[i], sum / look); most = Math.min(most, k); out[0][i] = chs[0][i] * g * k; out[1][i] = chs[1][i] * g * k; } return { out, most: 20 * Math.log10(most) }; }
const stamp = (t) => { const c = Math.round(t * 100); return `${String(Math.floor(c / 6000)).padStart(2, '0')}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
// a time for every word, one more at the end of a line (where its last note stops), and an empty line that clears the screen before a long wait
export const lrc = (song, M) => [`[ti:${song.title}]`, `[ar:${ARTIST}]`, `[length:${stamp(M.seconds).slice(0, 5)}]`, ...M.lines.flatMap((l, i) => [`[${stamp(l.t)}]` + l.words.map((w) => `<${stamp(w.t)}>${w.text}`).join(' ') + `<${stamp(l.end)}>`, ...((M.lines[i + 1]?.t ?? 1e9) - l.end > 3.5 ? [`[${stamp(l.end + .6)}]`] : [])])].join('\n') + '\n';

/** the measurements: beats, bar and tempo from the score; level, bass, energy and hits from the sound (the decoded mp3) */
export function measure(chs, song, M) {
  const n = chs[0].length, rate = 20, K = 4, sr = SR / K, m = new Float32Array(Math.floor(n / K)); for (let i = 0; i < m.length; i++) { let s = 0; for (let k = 0; k < K; k++) s += chs[0][i * K + k] + chs[1][i * K + k]; m[i] = s / (2 * K); }
  const lowp = (x, f) => { const a = 1 - Math.exp(-2 * Math.PI * f / sr), o = new Float32Array(x.length); let u = 0, v = 0; for (let i = 0; i < x.length; i++) { u += (x[i] - u) * a; v += (u - v) * a; o[i] = v; } return o; }, B = lowp(m, 150), dur = n / SR, frames = Math.ceil(dur * rate);
  const rms = (x, a, b) => { let s = 0; a = Math.max(0, Math.round(a * sr)); b = Math.min(x.length, Math.round(b * sr)); for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); }, pct = (x, p) => [...x].sort((a, b) => a - b)[Math.floor((x.length - 1) * p)];
  const curve = (x) => { const r = Array.from({ length: frames }, (_, i) => rms(x, i / rate - .05, i / rate + .05)), top = pct(r, .95) || 1; return r.map((v) => Math.round(255 * Math.min(1, v / top * .85))); };
  // the part of the song: loudness of each bar in dB against the song's middle bar, smoothed over a bar either side; the song's own quietest and biggest bars go near the ends (but a song that hardly changes is not stretched)
  const bar = 240 / song.bpm, count = Math.ceil((dur - LEAD_IN) / bar), D = Array.from({ length: count }, (_, i) => 20 * Math.log10(rms(m, LEAD_IN + i * bar, LEAD_IN + (i + 1) * bar) + 1e-4)), sm = D.map((v, i) => ((D[i - 1] ?? v) + 2 * v + (D[i + 1] ?? v)) / 4), mid = pct(sm, .5), down = Math.max(4, mid - pct(sm, .06)), up = Math.max(1.5, pct(sm, .95) - mid), E = sm.map((v) => (v < mid ? 127 + (v - mid) / down * 105 : 127 + (v - mid) / up * 112)).map((v) => Math.min(255, Math.max(0, v)));
  const energy = Array.from({ length: frames }, (_, i) => { const b = (i / rate - LEAD_IN) / bar - .5, k = Math.floor(b), f = b - k, g = (j) => E[Math.min(count - 1, Math.max(0, j))]; return Math.round(g(k) * (1 - f) + g(k + 1) * f); });
  // strong onsets: how much the sound rises in 10 ms, over its whole width (what is high counts for more: differences), well over what is usual around it
  const hop = Math.round(sr / 200), hf = m.map((v, i) => v - (m[i - 1] || 0)), P = (x) => Array.from({ length: Math.floor(x.length / hop) }, (_, i) => { let s = 0; for (let k = 0; k < hop; k++) s += x[i * hop + k] ** 2; return Math.log10(1e-6 + s / hop); }), a = P(hf), b = P(B), F = a.map((v, i) => i < 2 ? 0 : Math.max(0, v - Math.max(a[i - 1], a[i - 2])) + Math.max(0, b[i] - b[i - 2])), hits = [], floor = pct(F, .5), strong = floor + (pct(F, .995) - floor) * .55, hs = sr / hop;
  for (let i = 2; i < F.length - 2; i++) if (F[i] > strong && F[i] >= Math.max(...F.slice(Math.max(0, i - 12), i + 13)) && i / hs - (hits.at(-1) ?? -1) > .12 && a[i] > -5) hits.push(+(i / hs).toFixed(3));
  return { v: 1, duration: +dur.toFixed(3), bpm: song.bpm, beats: M.beats.filter((t) => t < dur).map((t) => +t.toFixed(4)), bar: 0, rate, level: curve(m), bass: curve(B), energy, hits, sure: 1 };
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].replace(/\//g, '\\').toLowerCase()) {
  const only = process.argv.slice(2), tmp = process.env.TUNES_TMP || mkdtempSync(join(tmpdir(), 'tunes-')); mkdirSync(tmp, { recursive: true }); mkdirSync(OUT, { recursive: true });
  try {
    for (const song of SONGS) { if (only.length && !only.includes(song.id)) continue; const t0 = Date.now(), r = render(song), n = r.chs[0].length, raw = join(tmp, song.id + '.f32'), out = join(OUT, song.id + '.mp3'), write = (c) => { const x = new Float32Array(n * 2); for (let i = 0; i < n; i++) { x[2 * i] = c[0][i]; x[2 * i + 1] = c[1][i]; } writeFileSync(raw, new Uint8Array(x.buffer)); }, src = ['-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', raw];
      write(r.chs); const was = loudness(src); let gain = TARGET - was.lufs, top = .76, made, l; for (let turn = 0; turn < 5; turn++) { l = limit(r.chs, 10 ** (gain / 20), top); write(l.out); ff(['-y', ...src, '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', String(SR), '-id3v2_version', '3', '-metadata', `title=${song.title}`, '-metadata', `artist=${ARTIST}`, '-metadata', 'album=Pooraoke', out]); made = loudness(['-i', out]); let again = false; if (made.peak > -1) { top *= 10 ** ((-1.15 - made.peak) / 20); again = true; } if (Math.abs(made.lufs - TARGET) > .15) { gain += TARGET - made.lufs; again = true; } if (!again) break; }
      const pulse = measure(decode(out), song, r.map); writeFileSync(join(OUT, song.id + '.lrc'), lrc(song, r.map)); writeFileSync(join(OUT, song.id + '.pulse.json'), JSON.stringify(pulse));
      console.log(`${song.id}: ${pulse.duration} s, ${made.lufs} LUFS (range ${made.range}), peak ${made.peak} dB, limiter at most ${l.most.toFixed(1)} dB, ${(statSync(out).size / 1024).toFixed(0)} KB, ${pulse.hits.length} hits, ${Date.now() - t0} ms`); }
    writeFileSync(join(OUT, 'index.json'), JSON.stringify(SONGS.map((s) => ({ id: s.id, title: s.title, artist: ARTIST, file: s.id + '.mp3', lrc: s.id + '.lrc', pulse: s.id + '.pulse.json', seconds: +layout(s).seconds.toFixed(1) })), null, 1) + '\n');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
