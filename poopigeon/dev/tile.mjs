// node dev/tile.mjs     takes dev/tile.jpg, 480 x 360: a poop on its way down to somebody who has just looked up
import { open, sleep } from './browser.mjs';
const b = await open(); try {
  await b.size(960, 720); await b.go('&start&manual&seed=11&q=2'); await sleep(900);
  await b.run(`app.ui.hud.node.hidden = true; const r = app.run, p = r.people.find((q) => q.doing === 'walk' && q.hair === 'red' && !q.hat) || r.people.find((q) => q.hair === 'red'), k = r.birds[0]; r.stopped = true; const x = p.x + 40; app.step(1);
    Object.assign(k, { sat: null, x: p.x + p.d * 95, y: 372, s: 700, g: 0.38, d: p.d, h: p.d, since: 9 }); p.alert = 3; p.goal = p.x; r.poops.push({ x: p.x + p.d * 8, y: 238, vx: 40 * p.d, vy: -420, p: 0, t: 0, id: 99 }); app.stage.step(0); const c = app.stage.cam; c.free = true; c.z = 2.45; c.cx = p.x + p.d * 25; c.cy = 218; app.stage.step(0); app.renderer.draw(app.stage); return p.hair + p.doing`);
  await b.send('Emulation.setDeviceMetricsOverride', { width: 960, height: 720, deviceScaleFactor: 0.5, mobile: false }); await b.run('app.stage.cam.free = true; app.stage.step(0); app.renderer.draw(app.stage)'); await sleep(200); await b.shot(new URL('tile.jpg', import.meta.url).pathname.slice(1)); console.log(b.errors.join('\n'));
} finally { await b.close(); }
