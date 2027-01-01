// The real page with the real sound module (the browser itself is muted): does a built-in song play, does the clock run, do the stage and pause follow?
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60, base: 'http://127.0.0.1:8377/pooraoke/index.html?real=1&x=' }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await b.size(1280, 720);
  console.log('loaded', await b.go(''));
  console.log(await b.run(`const a = window.app; return JSON.stringify({ audio: a.audio.isStandIn ? 'stand-in' : 'real', songs: a.songs.list.length, mute: a.params.has('mute') })`));
  await b.tap('#ui button, #ui [role=button]').catch((e) => console.log('tap', String(e).slice(0, 80)));
  await b.send('Runtime.evaluate', { expression: `window.app.sing('own:one-two-plop', 'Tester')`, userGesture: true, awaitPromise: true });
  for (const wait of [3000, 6000]) { await sleep(wait); console.log(await b.run(`const a = window.app, N = a.theatre.now; return JSON.stringify({ state: a.now.state, t: +a.now.t.toFixed(2), audioT: +a.audio.time.toFixed(2), dur: +a.now.duration.toFixed(1), playing: a.audio.playing, phase: N.phase, beat: +N.beat.toFixed(1), bpm: +N.bpm.toFixed(1), measured: a.now.measured, stats: a.audio.stats })`)); }
  await b.run(`window.app.pause(); return 1`); await sleep(1000); const p1 = await b.run(`return window.app.audio.time`); await sleep(1000);
  console.log('paused', await b.run(`const a = window.app; return JSON.stringify({ state: a.now.state, moved: +(a.audio.time - ${p1}).toFixed(3) })`));
  await b.send('Runtime.evaluate', { expression: `window.app.play(); window.app.seek(80)`, userGesture: true }); await sleep(1500);
  console.log('seek 80', await b.run(`const a = window.app; return JSON.stringify({ state: a.now.state, t: +a.audio.time.toFixed(2) })`));
  await sleep(13000);
  console.log('after the end', await b.run(`const a = window.app; return JSON.stringify({ state: a.now.state, t: +a.audio.time.toFixed(2), score: a.theatre && a.now.score, phase: a.theatre.now.phase })`));
  await b.shot('dev/shots/main-sound-end.jpg');
  console.log('errors', b.errors.slice(0, 10));
} finally { await b.close(); }
