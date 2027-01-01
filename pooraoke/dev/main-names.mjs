// How well do file names give artists? Reads only the NAMES under a folder (node, read only) and prints numbers, never a name.
//   node dev/main-names.mjs <folder>
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pair, readName, plain, matters } from '../js/songs/names.js';
const root = process.argv[2], files = []; let dirs = 0; const t0 = Date.now();
const walk = (d, rel, deep) => { let list; try { list = readdirSync(d, { withFileTypes: true }); } catch { return; } dirs++;
  for (const e of list) { if (e.isDirectory()) { if (deep < 12) walk(join(d, e.name), rel + '/' + e.name, deep + 1); } else if (matters(e.name)) files.push({ name: e.name, dir: rel }); } };
walk(root, '', 0);
const songs = pair(files).map((p) => ({ ...readName(p.sound.name), dir: p.sound.dir, kind: p.kind, raw: p.sound.name }));
const key = (a) => plain(a).replace(/ and /g, ' ').replace(/^the (?=.)/, '').replace(/(?<=.) the$/, '');
const by = new Map(); for (const s of songs) { const k = s.artist ? key(s.artist) : ''; by.set(k, (by.get(k) || 0) + 1); }
const titles = new Map(); for (const s of songs) { const k = key(s.title); titles.set(k, (titles.get(k) || 0) + 1); }
const none = by.get('') || 0, arts = [...by].filter(([k]) => k), one = arts.filter(([, n]) => n === 1).length;
// a song looks the wrong way round when its "title" is a name that many other songs have as artist, and its "artist" is nobody else's
let swapped = 0; for (const s of songs) if (s.artist && (by.get(key(s.artist)) || 0) === 1 && (by.get(key(s.title)) || 0) >= 3) swapped++;
// the shapes of the raw names, letters and digits folded away
const shape = (n) => n.replace(/\.[^.]+$/, '').replace(/\p{L}+/gu, 'a').replace(/\d+/g, '9').replace(/(a ?)+/g, 'a').slice(0, 40);
const shapes = new Map(); for (const s of songs) { const k = shape(s.raw); shapes.set(k, (shapes.get(k) || 0) + 1); }
const perDir = new Map(); for (const s of songs) { const d = perDir.get(s.dir) || { n: 0, none: 0 }; d.n++; if (!s.artist) d.none++; perDir.set(s.dir, d); }
console.log(JSON.stringify({ seconds: (Date.now() - t0) / 1000, dirs, files: files.length, songs: songs.length, withWords: songs.filter((s) => s.kind !== 'none').length, noArtist: none, artists: arts.length, artistsWithOneSong: one, biggest: arts.map(([, n]) => n).sort((a, b) => b - a).slice(0, 8), looksSwapped: swapped,
  foldersWhereNoSongHasArtist: [...perDir.values()].filter((d) => d.n > 2 && d.none === d.n).length, folders: perDir.size, shapes: [...shapes].sort((a, b) => b[1] - a[1]).slice(0, 14) }));
