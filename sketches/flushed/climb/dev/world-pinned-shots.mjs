// Pictures of the Washer at the wall, in the real page (contract R9.5). node dev/world-pinned-shots.mjs [seed] [OLD=<path of an older boss-washer.js>: the same places with that one]     into dev/shots/washer-wall/
import { mkdirSync, readFileSync } from 'node:fs';
import { open } from './browser.mjs';
const seed = +process.argv[2] || 3, OLD = process.env.OLD, tag = OLD ? 'before' : 'after', dir = new URL('./shots/washer-wall/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'); mkdirSync(dir, { recursive: true });
const b = await open();
try {
  await b.size(1280, 720);
  if (OLD) { const body = readFileSync(OLD).toString('base64'); await b.send('Fetch.enable', { patterns: [{ urlPattern: '*boss-washer.js*' }] }); b.on('Fetch.requestPaused', (p) => b.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }], body })); }
  await b.send('Page.navigate', { url: `http://127.0.0.1:8377/sketches/flushed/climb/?manual&start&mute&seed=${seed}&stage=laundry` });
  if (!await b.until(`window.app && app.world && app.state === 'play'`, 180000)) throw new Error('the page did not start: ' + b.errors.join(' | '));
  await b.run(`const w = app.world, D = w.debug, A = w.level.arena; D.toBoss(); D.teleport(A.x1 - 330, A.floor); app.step(200); w.debug.boss('idle'); w.hero.hearts = 4; return 1`);
  const shot = async (name, code) => { console.log(name, JSON.stringify(await b.run(`const w = app.world, D = w.debug, A = w.level.arena, b = w.boss, h = w.hero, W0 = A.x1 - 158; D.fill(5); h.hearts = 4; D.safe = 0; ${code}; const M = D.M; return { state: b.state, washer: Math.round(b.x), hero: Math.round(h.x), up: Math.round(A.floor - h.y), hearts: h.hearts }`))); await b.shot(dir + `${tag}-${name}.jpg`); };
  const run = (n, jump = 0) => `for (let i = 0; i < ${n}; i++) { app.press && 0; w.step(1 / 60, { x: -1, jump: i % 40 < 24 }); w.events.length = 0; } app.step(1);`;
  await shot('1-corner-start', `D.boss('idle'); b.x = W0; D.teleport(A.x1 - 28, A.floor); D.M.t = 2.4; app.step(2)`);
  await shot('2-corner-after-1s-running-left', run(40)); await shot('3-corner-after-3s', run(120));
  await shot('4-spin-at-the-wall', `D.teleport(A.x0 + 400, A.floor - 240); D.boss('idle'); b.x = 640; b.dirt = 0; D.boss('spin'); D.M.x1 = W0; D.M.dir = 1; for (let i = 0; i < 400 && Math.abs(b.x - W0) > 1; i++) { w.step(1 / 60, {}); w.events.length = 0; } app.step(1)`);
  await shot('5-half-a-second-later', `app.step(20)`); await shot('6-one-second-later', `app.step(40)`); await shot('7-four-seconds-later', `app.step(180)`);
  if (b.errors.length) console.log('errors:', b.errors.join(' | '));
} finally { await b.close(); }
