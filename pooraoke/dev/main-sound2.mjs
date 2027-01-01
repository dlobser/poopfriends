import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60, base: 'http://127.0.0.1:8377/pooraoke/index.html?real=1&x=' }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const look = (label) => b.run(`const a = window.app, e = document.querySelector('audio') || (a.audio.element); return JSON.stringify({ state: a.now.state, t: +a.audio.time.toFixed(2), playing: a.audio.playing, ended: a.audio.ended, el: e ? { t: +e.currentTime.toFixed(2), paused: e.paused, ended: e.ended, ready: e.readyState, seeking: e.seeking, dur: +e.duration.toFixed(1) } : null, song: a.audio.stats.song })`).then((s) => console.log(label, s));
try {
  await b.size(1280, 720); console.log('loaded', await b.go(''));
  await b.until(`window.app.songs.list.length >= 3`, 20000); await b.send('Runtime.evaluate', { expression: `window.app.sing('own:one-two-plop', 'Tester')`, userGesture: true, awaitPromise: true });
  await sleep(3000); await look('playing 3 s');
  await b.run(`window.app.seek(40); return 1`); await sleep(2000); await look('2 s after seek(40) while playing');
  await b.run(`window.app.pause(); return 1`); await sleep(1000); await look('paused');
  await b.send('Runtime.evaluate', { expression: `window.app.play()`, userGesture: true }); await sleep(2000); await look('2 s after play');
  await b.run(`window.app.seek(84); return 1`); await sleep(2000); await look('2 s after seek(84)');
  await sleep(8000); await look('8 s later (song is 90.5 s)');
  console.log('errors', b.errors.slice(0, 10));
} finally { await b.close(); }
