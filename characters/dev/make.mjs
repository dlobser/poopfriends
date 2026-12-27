// node characters/dev/make.mjs [id ...] [--force]     writes ../<id>.claycraft for everybody (or only those named), ../sheet.claycraft, ../creatures.claycraft and ../cast.json.
// A file somebody has edited in clayCraft is theirs: it is left alone and named, unless --force.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { serialize, parse } from '../../claycraft/js/io/project.js';
import { CAST, SMALL } from './cast.mjs';
import { characterDoc, lineupDoc, creaturesDoc } from './build.mjs';

const args = process.argv.slice(2), force = args.includes('--force'), only = args.filter((a) => !a.startsWith('-')), here = (f) => fileURLToPath(new URL('../' + f, import.meta.url));
const known = new Set([...CAST.map((e) => e.id), 'sheet', 'creatures']); for (const o of only) if (!known.has(o)) { console.error(`Nobody is called ${o}. Known: ${[...known].join(', ')}`); process.exit(1); }
const sum = (d) => createHash('sha1').update(JSON.stringify({ ...d, builtFrom: 0 })).digest('hex'); let refused = 0;
function write(id, { doc }) {
  const file = here(id + '.claycraft');
  if (existsSync(file) && !force) {
    let old = null; try { old = parse(readFileSync(file, 'utf8')).doc; } catch { console.error(`${id}.claycraft cannot be read. Look at it first; --force replaces it.`); refused++; return; }
    if (old.builtFrom !== sum(old)) { console.error(`${id}.claycraft has been edited in clayCraft since it was built: left alone. --force replaces it.`); refused++; return; }
  }
  const made = { ...doc, builtFrom: '' }; made.builtFrom = sum(made); const text = serialize({ doc: made, paint: new Map(), assets: new Map() }), back = parse(text);
  if (sum(back.doc) !== made.builtFrom || back.doc.builtFrom !== made.builtFrom) throw new Error(id + ': the file does not read back as it was written');
  writeFileSync(file, text); console.log(`${id}.claycraft  ${doc.canvas.w} x ${doc.canvas.h}, ${doc.layers.map((l) => `${l.name} ${l.items.length}`).join(', ')}, ${doc.materials.length} materials, ${(text.length / 1024).toFixed(0)} KB`);
}
const page = [];
for (const e of CAST) { if (only.length && !only.includes(e.id) && !only.includes('sheet')) continue; const d = characterDoc(e); if (!only.length || only.includes(e.id)) write(e.id, d); page.push({ id: e.id, name: e.name, animal: e.animal, who: e.who, poses: d.info, colours: d.doc.materials.map((m) => [m.name, m.color]) }); }
if (!only.length || only.includes('creatures')) write('creatures', creaturesDoc(SMALL));
if (!only.length || only.includes('sheet')) { const s = lineupDoc(CAST); write('sheet', s); writeFileSync(here('cast.json'), JSON.stringify({ cast: page, small: SMALL.map((e) => e.id), heights: s.info }, null, 1)); }
process.exitCode = refused ? 1 : 0;
