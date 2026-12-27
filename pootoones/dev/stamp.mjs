// node pootoones/dev/stamp.mjs      RUN THIS BEFORE EVERY PUSH that changes a file under pootoones/.
// The site's files are kept by browsers for hours, so after a push a phone can hold old and new modules at once and they do not fit
// together (this happened to Flushed on 2026-12-26). This writes a short fingerprint of every module and style sheet into index.html;
// the page then asks for `js/x.js?v=<fingerprint>` through an import map, so a changed file has a new address and an unchanged one
// stays cached. Only index.html itself can be stale (a reload fixes it). Workers, the worklet and the vendor folder keep plain addresses.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('..', import.meta.url)), page = dir + 'index.html';
const walk = (d, out = []) => { for (const f of readdirSync(dir + d)) { const p = d + f; if (statSync(dir + p).isDirectory()) walk(p + '/', out); else out.push(p); } return out; };
const skip = /\.(next|tmp|old|rtest)\.|(^|\/)vendor\/|-worker\.js$|-worklet\.js$/;
const files = [...walk('js/'), ...walk('css/'), ...walk('sounds/')].filter(f => /\.(js|css)$/.test(f) && !skip.test(f)).sort();
const stamp = {}; for (const f of files) stamp[f] = createHash('sha1').update(readFileSync(dir + f)).digest('hex').slice(0, 10);
let html = readFileSync(page, 'utf8'); const re = /(\/\*stamp\*\/)[^\n]*(\/\*stamp\*\/)/;
if (!re.test(html)) throw new Error('index.html has no /*stamp*/ ... /*stamp*/ line');
const next = html.replace(re, `$1${JSON.stringify(stamp)}$2`);
if (next !== html) writeFileSync(page, next);
console.log(`${next !== html ? 'stamped' : 'no change'}: ${files.length} files`);
