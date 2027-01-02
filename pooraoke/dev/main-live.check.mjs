// The live page, once after a push: loads, sings a built-in song, the help opens, no errors.
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60, base: 'https://poopfriends.com/pooraoke/index.html' }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await b.size(1280, 720); console.log('loaded', await b.go('')); await b.until(`window.app && window.app.songs.list.length >= 3`, 40000);
  await b.run(`window.app.sing('own:one-two-plop', 'Tester'); return 1`); await b.until(`window.app.now.state === 'playing'`, 40000); await sleep(6000);
  console.log(await b.run(`const a = window.app, N = a.theatre.now; document.querySelector('.po-ask4').click(); await new Promise((r) => setTimeout(r, 300)); return JSON.stringify({ state: a.now.state, t: +N.t.toFixed(1), bpm: N.bpm, singing: N.singing, helper: !!document.querySelector('.po-help a[download]'), artists: typeof a.songs.artists })`));
  await b.shot('dev/shots/main-live.jpg'); console.log('errors', b.errors.slice(0, 5).map((e) => String(e).slice(0, 200)));
} finally { await b.close(); }
