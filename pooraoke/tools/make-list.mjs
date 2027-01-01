// Makes a Pooraoke song list from a folder WITHOUT the browser: for a big library on a slow drive.
//   node pooraoke/tools/make-list.mjs "<your songs folder>" ["<where to write the list>"]
// Why: a browser asks the drive about every single file while it reads a folder (on the owner's network drive: about a second a song,
// over an hour for 4,800 songs); this only asks for the names (under a minute there). It writes "<folder>.pooraoke.json" next to where
// it is run (or where the second argument says). In Pooraoke: "Open a saved list", pick that file, then "Choose its folder" and pick the
// same folder: the songs are there at once. It reads names only, changes nothing in the folder, and sends nothing anywhere.
import { readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { matters, pair, readName } from '../js/songs/names.js';

const root = process.argv[2]; if (!root) { console.error('Say which folder:  node make-list.mjs "D:\\Karaoke"'); process.exit(1); }
const top = resolve(root), name = basename(top) || 'songs', files = []; let dirs = 0; const t0 = Date.now();
const walk = (dir, rel, deep) => {
  let list; try { list = readdirSync(dir, { withFileTypes: true }); } catch { return; } dirs++;
  for (const e of list) {
    if (e.isDirectory()) { if (deep < 12 && !e.name.startsWith('.')) walk(join(dir, e.name), rel + '/' + e.name, deep + 1); }
    else if (matters(e.name)) files.push({ name: e.name, dir: rel });
  }
  if (dirs % 10 === 0) process.stdout.write(`\r${dirs} folders, ${files.length} files ...`);
};
walk(top, '', 0);
const at = (f) => ((f.dir || '') + '/' + f.name).replace(/^\/+/, ''), order = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const rows = pair(files).map((p) => { const n = readName(p.sound.name); return [at(p.sound), p.words ? at(p.words) : '', n.title, n.artist]; }).sort((a, b) => order.compare(a[3], b[3]) || order.compare(a[2], b[2]));
if (!rows.length) { console.error(`\nNo songs found in ${top}`); process.exit(1); }
const out = resolve(process.argv[3] || '.', name.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.pooraoke.json');
writeFileSync(out, `{"app":"pooraoke","what":"song list","v":1,"folder":${JSON.stringify(name)},"saved":${Date.now()},"partial":false,"songs":[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`);
console.log(`\r${rows.length} songs (${rows.filter((r) => r[1]).length} with words) from ${dirs} folders in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log(`The list is in: ${out}`);
