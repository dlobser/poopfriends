// Both windows in real time with the real sound module and a built-in song: does the stage show the same song, words and beat, and stay in step?
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60, base: 'http://127.0.0.1:8377/pooraoke/index.html?real=1&x=' }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const look = (label) => b.run(`const a = window.app, s = document.getElementById('st').contentWindow.app, N = s.theatre.now, M = a.theatre.now;
  return JSON.stringify({ control: { state: a.now.state, t: +a.audio.time.toFixed(2), connected: a.stage.connected, resting: !a.theatre.active, stage: a.stage }, stage: { linked: s.connected, song: s.theatre.song && s.theatre.song.title, t: +N.t.toFixed(2), off: +(N.t - a.audio.time).toFixed(3), slew: +(s.theatre.slew || 0).toFixed(3), playing: N.playing, phase: N.phase, bpm: +N.bpm.toFixed(1), beat: +N.beat.toFixed(1), words: N.hasWords, line: N.line, singing: N.singing, cast: s.theatre.cast(), figs: (s.theatre.show.figures || []).map((f) => f.id + ':' + f.pose) } })`).then((x) => console.log(label.padEnd(26), x));
try {
  await b.size(1600, 900); console.log('loaded', await b.go(''));
  await b.run(`const f = document.createElement('iframe'); f.id = 'st'; f.src = 'stage.html'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:960px;height:540px;z-index:99;border:2px solid #fff'; document.body.appendChild(f);`);
  await b.until(`document.getElementById('st').contentWindow.app && document.getElementById('st').contentWindow.app.screen === 'ready'`, 120000);
  await b.until(`window.app.songs.list.length >= 3 && window.app.stage.connected`, 20000);
  await b.send('Runtime.evaluate', { expression: `window.app.sing('own:turbo-bum', 'Tester')`, userGesture: true, awaitPromise: true });
  await sleep(4000); await look('4 s in');
  await sleep(8000); await look('12 s in'); await b.shot('dev/shots/main-both-12.jpg');
  await b.run(`window.app.cue('flood'); window.app.seek(50); return 1`); await sleep(2500); await look('after seek(50) + flood');
  await b.run(`window.app.pause(); return 1`); await sleep(1500); await look('paused');
  await b.send('Runtime.evaluate', { expression: `window.app.play()`, userGesture: true }); await sleep(2500); await look('resumed'); await b.shot('dev/shots/main-both-55.jpg');
  await b.run(`window.app.seek(93); return 1`); await sleep(9000); await look('after the end'); await b.shot('dev/shots/main-both-end.jpg');
  console.log('errors', b.errors.slice(0, 10));
} finally { await b.close(); }
