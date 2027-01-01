// node poofps/dev/art-test.mjs: every name in the catalog has a picture, every rectangle lies inside its file, frames are whole, things stand on their foot.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TEX, PICKUPS, DECOR, FX, WEAPONS, SKIES } from '../js/core/catalog.js';
import { TEX_AT, THINGS_AT, WEAPONS_AT } from '../js/art/data.js';
const root = fileURLToPath(new URL('../assets/', import.meta.url)), bad = [], size = (f) => { const b = readFileSync(root + f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }, ok = (c, t) => { if (!c) bad.push(t); };
const inside = (n, q, [w, h]) => ok(q.x >= 0 && q.y >= 0 && q.x + q.w <= w && q.y + q.h <= h, n + ' is outside its file');
const A = size('tex/walls.png'); for (const n of [...TEX.walls, ...TEX.flats]) ok(TEX_AT[n], 'no texture ' + n); for (const n in TEX_AT) { const t = TEX_AT[n]; ok([64, 128].includes(t.w) && [64, 128].includes(t.h), n + ' size'); for (const f of [...t.frames, ...(t.glows || [])]) inside(n, { ...f, w: t.w, h: t.h }, A); ok(t.frames.length === 1 || t.fps > 0, n + ' fps'); ok(!t.glows || t.glows.length === t.frames.length, n + ' glows'); }
for (const n of TEX.flats) ok(TEX_AT[n].w === 64 && TEX_AT[n].h === 64, n + ' is not 64 x 64');
const B = size('things/things.png'); for (const n of [...Object.keys(PICKUPS), ...Object.keys(DECOR), ...FX]) ok(THINGS_AT[n], 'no thing ' + n); for (const n in THINGS_AT) inside(n, THINGS_AT[n], B); for (const n in DECOR) ok(THINGS_AT[n].ay === (DECOR[n].hang ? 0 : THINGS_AT[n].h), n + ' anchor');
const W = size('things/weapons.png'); for (const w of WEAPONS.filter(Boolean)) for (const f of ['idle', 'fire0', 'fire1', 'fire2']) ok(WEAPONS_AT[w.key + '_' + f], 'no weapon frame ' + w.key + '_' + f); for (const n in WEAPONS_AT) { inside(n, WEAPONS_AT[n], W); ok(WEAPONS_AT[n].h > WEAPONS_AT[n].ay, n + ' stops at the screen edge'); }
for (const n of SKIES) ok(String(size(`tex/sky_${n}.png`)) === '512,128', 'sky ' + n);
const all = ['tex', 'things'].flatMap((d) => readdirSync(root + d).map((f) => statSync(root + d + '/' + f).size)).reduce((a, b) => a + b, 0); ok(all < 1.5e6, 'too heavy');
console.log(`${Object.keys(TEX_AT).length} textures, ${Object.keys(THINGS_AT).length} things, ${Object.keys(WEAPONS_AT).length} weapon frames, ${Math.round(all / 1024)} KB`); for (const b of bad) console.log('BAD ' + b); process.exitCode = bad.length ? 1 : 0;
