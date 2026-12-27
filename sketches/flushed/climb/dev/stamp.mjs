// node sketches/flushed/climb/dev/stamp.mjs      RUN THIS BEFORE EVERY PUSH that changes a file in this folder.
// The site's files are kept by browsers for four hours each, so after a push a phone can hold old and new modules at once, and they do
// not fit together (2026-12-26: an old consts.js under a new world.js gave a black screen and "stand-in world"). This writes a short
// fingerprint of every module and of touch.css into index.html; the page then asks for `world.js?v=<fingerprint>`, through an import
// map, so a changed file has a new address and an unchanged one stays cached. Only index.html itself can be stale (a reload fixes it).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('..', import.meta.url)), page = dir + 'index.html';
const files = readdirSync(dir).filter(f => (/\.js$/.test(f) && !/\.(next|tmp|old|rtest)\./.test(f)) || f === 'touch.css').sort();
const stamp = {}; for (const f of files) stamp[f] = createHash('sha1').update(readFileSync(dir + f)).digest('hex').slice(0, 10);
let html = readFileSync(page, 'utf8'); const re = /(\/\*stamp\*\/)[^\n]*(\/\*stamp\*\/)/;
if (!re.test(html)) throw new Error('index.html has no /*stamp*/ ... /*stamp*/ line');
const next = html.replace(re, `$1${JSON.stringify(stamp)}$2`);
if (next !== html) writeFileSync(page, next);
console.log(`${next !== html ? 'stamped' : 'no change'}: ${files.length} files`);
