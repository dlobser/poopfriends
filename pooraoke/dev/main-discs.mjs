// Real discs, read only: do .mp3 and .cdg files pair up, do the words come out, is the beat found?  node dev/main-discs.mjs <folder> [how many] [from which subfolder]
// Prints numbers only: never a file name, a title or a word of a song (the contract's rule about the owner's library).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createLyrics } from '../js/lyrics/index.js';
import { measureFile } from './songs-measure.mjs';
const root = process.argv[2], want = +(process.argv[3] || 6), from = +(process.argv[4] || 0);
const t0 = Date.now(), subs = readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
console.log(`subfolders ${subs.length} (${Date.now() - t0} ms)`);
let done = 0, pairsSeen = 0, lone = 0;
for (let k = from; k < subs.length && done < want; k += Math.max(1, Math.floor((subs.length - from) / want))) {
  const dir = join(root, subs[k]); let names = []; try { names = readdirSync(dir); } catch { console.log(`subfolder ${k}: cannot be read`); continue; }
  const low = new Map(names.map((n) => [n.toLowerCase(), n])), cdgs = names.filter((n) => /\.cdg$/i.test(n)), mp3s = names.filter((n) => /\.mp3$/i.test(n));
  const pairs = cdgs.filter((n) => low.has(n.toLowerCase().replace(/\.cdg$/, '.mp3'))); pairsSeen += pairs.length; lone += cdgs.length - pairs.length;
  console.log(`subfolder ${k}: ${names.length} files, mp3 ${mp3s.length}, cdg ${cdgs.length}, pairs ${pairs.length}, zip ${names.filter((n) => /\.zip$/i.test(n)).length}, folders inside ${names.filter((n) => !/\.\w{2,4}$/.test(n)).length}`);
  if (!pairs.length) continue;
  const name = pairs[Math.floor(pairs.length / 2)], cdg = join(dir, name), mp3 = join(dir, low.get(name.toLowerCase().replace(/\.cdg$/, '.mp3')));
  try {
    const bytes = readFileSync(cdg), L = createLyrics(); L.load({ kind: 'cdg', bytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
    const o = {}, secs = bytes.length / 24 / 75; let sung = 0, opens = 0, was = 0, first = -1, last = 0, has = false;
    for (let t = 0; t < secs; t += 0.05) { L.at(t, o); has = has || o.hasWords; if (o.singing) { sung += 0.05; if (first < 0) first = t; last = t; } if (o.mouth > 0.5 && was <= 0.5) opens++; was = o.mouth; }
    const m1 = Date.now(), d = await measureFile(mp3), ms = Date.now() - m1;
    console.log(`  song ${done}: cdg ${(bytes.length / 1e6).toFixed(2)} MB = ${secs.toFixed(0)} s, mp3 ${(statSync(mp3).size / 1e6).toFixed(1)} MB; words ${has}, sung ${sung.toFixed(0)} s (from ${first.toFixed(1)} to ${last.toFixed(1)}), mouth opens ${opens}; sound ${d.duration.toFixed(0)} s, bpm ${d.bpm.toFixed(1)}, sure ${(d.sure ?? 0).toFixed(2)}, beats ${d.beats.length}, measured in ${ms} ms`);
  } catch (err) { console.log(`  song ${done}: FAILED ${String(err && err.message || err).slice(0, 160)}`); }
  done++;
}
console.log(`pairs seen ${pairsSeen}, cdg without mp3 ${lone}, songs tried ${done}`);
