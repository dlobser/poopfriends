// node sketches/flushed/climb/dev/make-kit.mjs [sump | boiler | laundry | drain | bath] [--force]   writes ../kit.claycraft from ../kitdoc.js, or that stage's: ../kit-<stage>.claycraft from ../kitdoc-<stage>.js.
// CAREFUL: this replaces the file, including anything changed in it with clayCraft. A changed file is only replaced with --force.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildKit } from '../kitdoc.js';
import { buildSumpKit } from '../kitdoc-sump.js';
import { buildBoilerKit } from '../kitdoc-boiler.js';
import { buildLaundryKit } from '../kitdoc-laundry.js';
import { buildDrainKit } from '../kitdoc-drain.js';
import { buildBathKit } from '../kitdoc-bath.js';
import { serialize, parse } from '../../../../claycraft/js/io/project.js';

const [name, build] = process.argv.includes('laundry') ? ['kit-laundry.claycraft', buildLaundryKit] : process.argv.includes('drain') ? ['kit-drain.claycraft', buildDrainKit] : process.argv.includes('bath') ? ['kit-bath.claycraft', buildBathKit] : process.argv.includes('sump') ? ['kit-sump.claycraft', buildSumpKit] : process.argv.includes('boiler') ? ['kit-boiler.claycraft', buildBoilerKit] : ['kit.claycraft', buildKit], file = fileURLToPath(new URL('../' + name, import.meta.url)), sum = d => createHash('sha1').update(JSON.stringify({ ...d, builtFrom: 0 })).digest('hex');
if (existsSync(file) && !process.argv.includes('--force')) {
  let old = null; try { old = parse(readFileSync(file, 'utf8')).doc; } catch { /* damaged: replace it */ }
  if (old && old.builtFrom !== sum(old)) { console.error(name + ' has been edited in clayCraft since it was built. Use --force to replace it anyway.'); process.exit(1); }
}
const { doc, paint } = build(), made = { ...doc, builtFrom: '' }; made.builtFrom = sum(made);
const text = serialize({ doc: made, paint, assets: new Map() }), back = parse(text);
if (sum(back.doc) !== made.builtFrom) throw new Error('the file does not read back as it was written');
writeFileSync(file, text);
let n = 0; for (const s of paint.values()) n += s.n;
console.log(`${name}: ${(text.length / 1024).toFixed(0)} KB, ${doc.layers.length} layers, ${doc.layers.reduce((a, l) => a + l.items.length, 0)} items, ${n} paint blobs, ${doc.lights.length} lights, ${doc.materials.length} materials`);
