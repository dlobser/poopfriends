// Copies the site's files into an app: node android/bundle.mjs flushed|arcade
// The site is only read. The copy goes to android/app/src/<flavour>/assets/site and is made afresh every time.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------- what goes in
const APPS = {
  // The game's folder, and outside it only the modules the game's own reach for (found by following their imports, see follow()).
  flushed: { start: 'sketches/flushed/climb/index.html', folders: ['sketches/flushed/climb'], follow: true, tool: 'sketches/flushed/climb/music.js' },
  // Everything the site serves, but for:
  arcade: {
    start: 'index.html', folders: [''],
    out: [
      'android',
      'radio',            // the main page's radio songs (150 MB): the apps have no radio (menu/arcade.js, window.IN_APP)
      'mp3',              // 75 MB, nothing on the site links to it, and its pages need the internet (p5.js from a CDN)
      'characters',       // 11 MB of clayCraft model sheets: no game loads them and nothing on the site links to them
      'poofighter-v1',    // the version before; nothing links to it
      'sketches',         // but for the two in `folders2`
    ],
    folders2: ['sketches/flushed/climb', 'sketches/menu'],
  },
};
// Never, in any app: folders and files by name.
const NO_FOLDER = /^(dev|node_modules|\..*)$/;
const NO_FILE = /^(\..*|CNAME|desktop\.ini|Thumbs\.db|.*\.md|.*\.(next|tmp|bak|orig|old)(\..*)?|.*~)$/i;

// ----------------------------------------------------------------
const HERE = dirname(fileURLToPath(import.meta.url)), SITE = dirname(HERE), name = process.argv[2], app = APPS[name];
if (!app) { console.error('node android/bundle.mjs ' + Object.keys(APPS).join('|')); process.exit(1); }
const DEST = join(HERE, 'app', 'src', name, 'assets', 'site'), files = new Set(), notes = [];

function walk(folder, out = []) {
  for (const e of readdirSync(join(SITE, folder), { withFileTypes: true })) {
    const p = posix.join(folder, e.name);
    if (e.isDirectory()) { if (!NO_FOLDER.test(e.name) && !out.includes(p)) walk(p, out); }
    else if (e.isFile() && !NO_FILE.test(e.name)) files.add(p);
  }
}
/** Is it there, spelled exactly so? (Windows does not mind capitals, the app and GitHub Pages do.) */
const listed = new Map();
function there(p) { const d = posix.dirname(p); if (!listed.has(d)) { let l = []; try { l = readdirSync(join(SITE, d)); } catch { /* no such folder */ } listed.set(d, new Set(l)); } return listed.get(d).has(posix.basename(p)); }
/** Somebody may be saving the file at this very moment: ask again for a second. */
function read(p) { for (let i = 0; ; i++) try { return readFileSync(join(SITE, p)); } catch (e) { if (i === 10) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); } }

const IMPORT = /(?:\bfrom|\bimport)\s*(['"])((?:\.{1,2})?\/[^'"\n]+)\1/g, LOAD = /(?:\bimport\s*\(|\bnew\s+URL\s*\(|\bimportScripts\s*\()\s*(['"`])(\.{1,2}\/[^'"`\n$]+)\1/g;
/** Every module that `todo` leads to. One that an import names and that is not there is an error; the looser ways to name a file only get a note. */
function follow(todo) {
  const seen = new Set();
  while (todo.length) {
    const p = todo.pop(); if (seen.has(p)) continue; seen.add(p); files.add(p);
    if (!/\.m?js$/.test(p)) continue;
    const text = read(p).toString();
    for (const [re, sure] of [[IMPORT, true], [LOAD, false]]) for (const m of text.matchAll(re)) {
      const url = m[2].replace(/[?#].*$/, ''), to = url[0] === '/' ? url.slice(1) : posix.join(posix.dirname(p), url);
      if (to.endsWith('/') || seen.has(to)) continue;
      if (there(to)) todo.push(to); else if (sure) throw new Error(`${p} imports ${m[2]}, which is not there`); else notes.push(`${p} names ${m[2]}, which is not there`);
    }
  }
}

for (const f of app.folders) walk(f, app.out);
for (const f of app.folders2 || []) walk(f);
if (app.tool) {   // Scraggle Band makes the game's music: music.js reads the build folder out of /music/index.html and imports a few modules from it, the at('...') ones
  const page = 'music/index.html', build = read(page).toString().match(/<script[^>]*\bsrc="([^"]+)\/js\/main\.js"/), mods = [...read(app.tool).toString().matchAll(/\bat\('([^']+)'\)/g)].map(m => m[1]);
  if (!build || !mods.length) throw new Error('cannot tell what ' + app.tool + ' loads from /music/');
  files.add(page); follow(mods.map(m => posix.join('music', build[1], 'js', m)));
}
if (app.follow) follow([...files]);
for (const p of [...files]) { const v = p.match(/^.*\/vendor\/[^/]+\//); if (v) for (const l of ['LICENSE', 'COPYING']) if (there(v[0] + l)) files.add(v[0] + l); }    // other people's code goes with its licence
if (!files.has(app.start)) throw new Error('the start page is missing: ' + app.start);

rmSync(DEST, { recursive: true, force: true });
let size = 0; const parts = new Map();
for (const p of [...files].sort()) {
  const data = read(p), to = join(DEST, p); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, data); size += data.length;
  const k = app.folders[0] && p.startsWith(app.folders[0] + '/') ? app.folders[0] : p.includes('/') ? p.split('/')[0] : '(top)', a = parts.get(k) || [0, 0]; a[0]++; a[1] += data.length; parts.set(k, a);
}
const mb = n => (n / 1048576).toFixed(2) + ' MB';
for (const n of notes) console.log('note: ' + n);
for (const [k, [n, s]] of parts) console.log(`  ${k.padEnd(26)} ${String(n).padStart(5)} files ${mb(s).padStart(10)}`);
console.log(`${name}: ${files.size} files, ${mb(size)} -> ${DEST}`);
