// The pop-out button itself: does window.open give a stage window that links, and does closing it bring the picture back?  node dev/main-pop.mjs
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await b.size(1280, 720); console.log('loaded', await b.go(''));
  await b.until(`window.app.songs.list.length >= 3`, 20000);
  await b.run(`window.app.sing('own:one-two-plop', ''); return 1`); await sleep(2000);
  const before = (await b.send('Target.getTargets')).targetInfos.filter((t) => t.type === 'page').length;
  await b.send('Runtime.evaluate', { expression: `window.__w = window.app.popOut()`, userGesture: true }); await sleep(9000);
  const pages = (await b.send('Target.getTargets')).targetInfos.filter((t) => t.type === 'page');
  console.log('pages', before, '->', pages.length, pages.map((p) => p.url.replace(/^.*\/pooraoke\//, '')));
  console.log('linked', await b.run(`const a = window.app; return JSON.stringify({ stage: a.stage, resting: !a.theatre.active })`));
  const st = pages.find((p) => /stage\.html/.test(p.url)); if (st) await b.send('Target.closeTarget', { targetId: st.targetId }); await sleep(5000);
  console.log('closed', await b.run(`const a = window.app; return JSON.stringify({ connected: a.stage.connected, resting: !a.theatre.active, state: a.now.state })`));
  console.log('errors', b.errors.slice(0, 6));
} finally { await b.close(); }
