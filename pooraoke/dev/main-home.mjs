// The main page with the Make Stuff row unfolded: is Pooraoke's tile there and does it look right?  node pooraoke/dev/main-home.mjs
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (const [w, h, name] of [[1280, 720, 'wide'], [412, 900, 'tall']]) {
    await b.size(w, h); b.errors.length = 0;
    await b.send('Page.navigate', { url: 'http://127.0.0.1:8377/?fresh' }); await sleep(6000);
    const where = await b.run(`const a = [...document.querySelectorAll('a')].filter((e) => /pooraoke/.test(e.getAttribute('href') || '')); const all = [...document.querySelectorAll('#sheet a')].length;
      return JSON.stringify({ all, found: a.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), !!e.offsetParent]; }) })`);
    console.log(name, where);
    const p = JSON.parse(where).found.find((f) => f[4] && f[2] > 0);
    if (p) { await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0] + p[2] / 2, y: p[1] + p[3] / 2 }); await sleep(1500); }
    await b.shot(`pooraoke/dev/shots/main-home-${name}.jpg`);
    console.log('errors', b.errors.slice(0, 5));
  }
} finally { await b.close(); }
