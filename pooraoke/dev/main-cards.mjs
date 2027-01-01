// The title card and the score card over the friends, on the stage in real time (muted): node dev/main-cards.mjs
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await b.size(1280, 720); console.log('loaded', await b.go('&bare'));
  await b.until(`window.app.songs.list.length >= 3`, 20000);
  await b.run(`window.app.sing('own:you-go-first', 'Tester'); return 1`); await sleep(3200); await b.shot('dev/shots/main-card-title.jpg');
  await b.run(`window.app.seek(96.5); return 1`); await sleep(7000); await b.shot('dev/shots/main-card-score.jpg');
  console.log(await b.run(`const a = window.app; return JSON.stringify({ state: a.now.state, dur: a.now.duration })`), 'errors', b.errors.slice(0, 6));
} finally { await b.close(); }
