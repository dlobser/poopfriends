// Measures sound files under node (ffmpeg decodes them) and writes their pulse.json: what the built-in songs carry beside them.
//   node pooraoke/dev/songs-measure.mjs song.mp3 [out.pulse.json]      no second name: only says what it found
// From a script: import { measureFile, decode } from './songs-measure.mjs'; import { packPulse } from '../js/songs/pulse.js';
//   const d = await measureFile('song.mp3', { beats: [...], bar: 0 })   // beats: optional, from your score: then they are taken as they are
//   writeFileSync('song.pulse.json', JSON.stringify(packPulse(d)))
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { measure } from '../js/songs/measure.js';
import { packPulse } from '../js/songs/pulse.js';
const FFMPEG = process.env.FFMPEG || ['C:/_Main/batch/ffmpeg.exe'].find(existsSync) || 'ffmpeg';
export function decode(file, rate = 22050) {
  return new Promise((ok, no) => {
    const p = spawn(FFMPEG, ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }), parts = []; let err = '';
    p.stdout.on('data', (b) => parts.push(b)); p.stderr.on('data', (b) => { err += b; }); p.on('error', no);
    p.on('close', (code) => { if (code) return no(new Error('ffmpeg: ' + err.trim())); const b = Buffer.concat(parts), n = Math.floor(b.length / 4), out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = b.readFloatLE(i * 4); ok({ samples: out, rate }); });
  });
}
export async function measureFile(file, opts) { const { samples, rate } = await decode(file); return measure(samples, rate, opts); }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, out] = process.argv.slice(2);
  if (!file) { console.log('node songs-measure.mjs song.mp3 [out.pulse.json]'); process.exit(1); }
  const d = await measureFile(file); if (out) writeFileSync(out, JSON.stringify(packPulse(d)));
  console.log(`${d.duration.toFixed(1)} s, ${d.bpm.toFixed(2)} a minute, ${d.beats.length} beats from ${d.beats[0]?.toFixed(3)} s, the one is number ${d.bar}, ${d.hits.length} strong hits, sure ${d.sure.toFixed(2)}`);
}
