// node dev/worlds.mjs     takes the pictures of the places for the page where they are chosen: worlds/<id>.jpg, 480 x 300. After taking them again count PICS in js/ui/setup.js up by one
import { mkdirSync } from 'node:fs';
import { open, sleep } from './browser.mjs';
const AT = { park: [7700, 400, 0.95], tokyo: [6330, 400, 0.95], village: [6330, 560, 0.78], brooklyn: [6900, 400, 0.86], suburbs: [5060, 400, 0.95] }, out = new URL('../worlds/', import.meta.url).pathname.slice(1); mkdirSync(out, { recursive: true });
const b = await open(); try {
  for (const w in AT) { const [x, y, z] = AT[w]; await b.size(960, 600); await b.go('&start&manual&seed=7&q=2&world=' + w); if (!(await b.until(`app.screen === 'play' && !document.querySelector('.pg-loading:not([hidden])')`, 240000))) throw new Error(w + ' did not start'); await sleep(900);
    await b.send('Emulation.setDeviceMetricsOverride', { width: 960, height: 600, deviceScaleFactor: 0.5, mobile: false }); await sleep(200); await b.run(`document.querySelector('#ui').style.display = 'none'; app.step(2); const c = app.stage.cam; app.stage.mark = false; c.free = true; c.cx = ${x}; c.cy = ${y} ; c.z = ${z}; app.stage.step(0); app.redraw()`); await sleep(150); await b.shot(out + w + '.jpg'); }
  console.log(b.errors.join('\n') || 'five pictures in ' + out);
} finally { await b.close(); }
