// The real page on a phone-sized screen with fingers, and the pop-out button: node dev/main-phone.mjs
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await b.size(390, 844, true); console.log('loaded', await b.go(''));
  await b.until(`window.app.songs.list.length >= 3`, 20000);
  await b.run(`window.app.sing('own:one-two-plop', ''); return 1`); await sleep(14000);
  console.log(await b.run(`const a = window.app, c = document.getElementById('gl'), r = c.getBoundingClientRect(); const over = [...document.querySelectorAll('#ui *')].filter((e) => { const q = e.getBoundingClientRect(); return q.width > 0 && e.offsetParent && (q.right > innerWidth + 1 || q.left < -1); }).length;
    return JSON.stringify({ state: a.now.state, format: a.theatre.format, canvas: [c.width, c.height], shown: [Math.round(r.width), Math.round(r.height)], overTheEdge: over, scrollW: document.documentElement.scrollWidth, innerW: innerWidth })`));
  await b.shot('dev/shots/main-phone.jpg');
  await b.size(844, 390, true); await sleep(2500); await b.shot('dev/shots/main-phone-side.jpg');
  console.log('errors', b.errors.slice(0, 6));
} finally { await b.close(); }
