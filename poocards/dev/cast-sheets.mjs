// One model sheet per friend, as files: node poocards/dev/cast-sheets.mjs [who,who] [w=3200] [clear]
//   -> cast-sheets/<name>.png (top of the site's folder), and a small look at each in poocards/dev/shots/sheet-<who>.jpg
// The page that draws them is dev/sheets.html. A local server must be running on the port below.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open } from './browser.mjs';
import { CAST, CAST_IDS } from '../js/core/catalog.js';

const args = process.argv.slice(2), only = args.find((a) => CAST[a.split(',')[0]]), w = +(args.find((a) => /^\d+$/.test(a)) || 3200), clear = args.includes('clear');
const out = fileURLToPath(new URL('../../cast-sheets/', import.meta.url)), shots = fileURLToPath(new URL('./shots/', import.meta.url)); mkdirSync(out, { recursive: true });
const b = await open({ tag: 'sheets', base: 'http://127.0.0.1:' + (process.env.PORT || 8378) + '/poocards/' });
try {
  await b.size(1280, 1100);
  for (const who of only ? only.split(',') : CAST_IDS) {
    const ok = await b.go(`dev/sheets.html?who=${who}&w=${w}${clear ? '&clear' : ''}`, 'window.done'), done = await b.run('return window.done');
    if (!ok || done !== true) { console.log(who, 'FAILED', done, b.errors.slice(0, 2)); continue; }
    const n = await b.run('return window.__png.length'); let s = '';
    for (let i = 0; i < n; i += 2000000) s += await b.run(`return window.__png.slice(${i}, ${i + 2000000})`);
    const file = out + CAST[who].name.toLowerCase() + (clear ? '-clear' : '') + '.png', bytes = Buffer.from(s.slice(s.indexOf(',') + 1), 'base64'); writeFileSync(file, bytes);
    await b.shot(shots + `sheet-${who}.jpg`);
    console.log(who, CAST[who].name, (bytes.length / 1048576).toFixed(1) + ' MB', await b.run('const c = document.getElementById("c"); return c.width + "x" + c.height'));
  }
} finally { await b.close(); }
