// The picture for the main page's tile: node poofps/dev/tile.mjs [level] [steps,steps,…]   (mine, the orchestrator's)
// A bot plays a level with nothing able to hurt it; a 640 x 400 picture is saved at each step count as dev/shots/tile-<n>.jpg.
// Choose one and copy it to poofps/dev/tile.jpg and /menu/shots/fps.jpg.
import { open, sleep } from './browser.mjs';
const level = process.argv[2] || 'e1m3', at = (process.argv[3] || '900,1500,2100,2700,3300,3900').split(',').map(Number);
const b = await open({ prefix: 'poofps-' });
try {
  await b.size(640, 400);
  if (!await b.go(`&manual&bot&god&level=${level}&skill=2`)) throw new Error('the page did not load');
  await b.run(`const s = document.createElement('style'); s.textContent = '.hint, [class*=hint], [class*=click] { display: none !important }'; document.head.append(s); return 1`);
  await b.run(`app.settings.mouse = false; return 1`);
  let done = 0;
  for (const n of at) {
    const r = await b.run(`app.step(${n - done}); const g = app.game; return { screen: app.screen, seen: g.scene.sprites ? g.scene.sprites.length : 0, missing: app.renderer.stats.missing, errors: app.errors }`); done = n;
    await sleep(150); await b.shot(`poofps/dev/shots/tile-${n}.jpg`); console.log(n, JSON.stringify(r));
    if (r.screen !== 'play') break;
  }
} finally { await b.close(); }
