// The poops and their faces (js/art/poops.js). node poocards/dev/poops-sheet.mjs [measure] [name ...]
//   measure: prints the boxes to paste into js/studio/boxes.js.   otherwise: dev/shots/poops-faces-<n>.jpg (ten poops a sheet, every face) and poops-all.jpg.
import { open } from './browser.mjs';
import { fileURLToPath } from 'node:url';
const shots = fileURLToPath(new URL('./shots/', import.meta.url)), args = process.argv.slice(2), b = await open({ tag: 'poops' });
const snap = async (file) => { const [w, h] = await b.run(`const c = document.querySelector('#out canvas'); return [c.width, c.height]`); await b.shot(shots + file, { x: 0, y: 30, width: w + 8, height: h + 8, scale: 1 }); };
try {
  await b.size(1660, 1600); if (!(await b.go('dev/studio.html', 'window.up'))) throw new Error('the page did not come up');
  if (args[0] === 'measure') { const m = await b.run(`return V.measure(4, ${args[1] ? new RegExp(args[1]) : '/^poo\\./'})`); console.log(Object.entries(m).map(([k, v]) => `'${k}': [${v.join(', ')}]`).join(', ')); }
  else {
    const L = args.length ? args : await b.run('return Object.keys(V.CAT.STICKERS).filter((s) => V.CAT.STICKERS[s].face != null)'), t = Date.now(); for (let i = 0; i < L.length; i += 10) { await b.run(`await V.poops(${JSON.stringify(L.slice(i, i + 10))})`); await snap(args.length ? 'poops-try.jpg' : `poops-faces-${i / 10 + 1}.jpg`); } console.log(L.length + ' poops x 11 faces in ' + (Date.now() - t) + ' ms');
    await b.run('await V.closeups(' + JSON.stringify(L[0]) + ')'); await snap('poops-close.jpg');
  }
  if (b.errors.length) { console.log(b.errors.slice(0, 5)); process.exitCode = 1; }
} finally { await b.close(); }
