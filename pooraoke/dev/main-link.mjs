// The main session's own check of the two windows: the stage page runs in a frame of the control page (same origin, so the
// BroadcastChannel joins them just as it joins two windows).  node dev/main-link.mjs
import { open, sleep } from './browser.mjs';
const b = await open({ prefix: 'main-' });
const say = (k, v) => console.log(k.padEnd(34), typeof v === 'string' ? v : JSON.stringify(v));
try {
  await b.size(1280, 720);
  console.log('loaded', await b.go('&fake&manual&bare'));
  await b.run(`const f = document.createElement('iframe'); f.id = 'st'; f.src = 'stage.html?manual'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:640px;height:360px;z-index:99;border:2px solid #fff'; document.body.appendChild(f);`);
  say('stage page ready', await b.until(`document.getElementById('st').contentWindow.app && document.getElementById('st').contentWindow.app.screen === 'ready'`, 120000));
  await sleep(1500);
  const look = `const w = document.getElementById('st').contentWindow, s = w.app; app.step(2); s.step(2); const N = s.theatre.now; return { control: { connected: app.stage.connected, resting: !app.theatre.active, t: +app.theatre.now.t.toFixed(2), cast: app.theatre.cast() }, stage: { linked: s.connected, song: s.theatre.song && s.theatre.song.id, t: +N.t.toFixed(2), playing: N.playing, phase: N.phase, cast: s.theatre.cast(), figs: s.show.figures.length, set: s.show.theme } }`;
  say('after hello', await b.run(look));
  await b.run(`app.set('singer', 'goose'); app.set('poop', 3); app.pause();`); await sleep(300);
  say('singer goose, paused', await b.run(look));
  await b.run(`app.play(); app.seek(60);`); await sleep(300);
  say('playing, sought to 60', await b.run(look));
  await b.run(`app.cue('squirt')`); await sleep(100);
  // the stage window is reloaded: it must find the control window again by itself
  await b.run(`document.getElementById('st').src = 'stage.html?manual&again'`);
  await b.until(`document.getElementById('st').contentWindow.app && document.getElementById('st').contentWindow.app.screen === 'ready' && document.getElementById('st').contentWindow.location.search.includes('again')`, 120000);
  await sleep(1500);
  say('stage reloaded', await b.run(look));
  // the control window goes away (as far as the stage can tell): it says so, holds, and keeps asking
  await b.run(`app.link.send('gone', {}); window.__real = app.link.send; app.link.send = () => false;`); await sleep(5600);
  say('control silent 5.6 s', await b.run(`const s = document.getElementById('st').contentWindow.app; s.step(2); return { linked: s.connected, playing: s.theatre.now.playing }`));
  await b.run(`app.link.send = window.__real;`); await sleep(1600);
  say('control back', await b.run(look));
  // the stage window closes: the control's own picture comes back
  await b.run(`document.getElementById('st').remove()`); await sleep(4200);
  say('stage closed', await b.run(`app.step(2); return { connected: app.stage.connected, resting: !app.theatre.active }`));
  await b.shot('dev/shots/main-link.jpg');
  console.log('errors', b.errors.filter((e) => !/did not load/.test(e)).slice(0, 8));
} finally { await b.close(); }
