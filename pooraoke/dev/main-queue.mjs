// The queue and the jukebox in the real page (muted, real time): does the next singer come on by itself, and does the jukebox fill a silence?  node dev/main-queue.mjs
import { open } from './browser.mjs';
const b = await open({ prefix: 'main-', hz: 60 }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const look = (label) => b.run(`const a = window.app; return JSON.stringify({ state: a.now.state, song: a.now.song && a.now.song.title, by: a.now.song && a.now.song.by, jukeboxSong: a.now.song && a.now.song.dj, t: +a.now.t.toFixed(1), queue: a.queue.map((q) => q.by), dj: a.now.dj, djIn: +(+a.now.djIn || 0).toFixed(1), cast: a.now.cast && a.now.cast.singer + '/' + a.now.cast.set })`).then((x) => console.log(label.padEnd(30), x));
try {
  await b.size(1280, 720); console.log('loaded', await b.go(''));
  await b.until(`window.app.songs.list.length >= 3`, 20000);
  await b.run(`const a = window.app; a.sing('own:one-two-plop', 'Ann'); a.enqueue('own:turbo-bum', 'Bob'); a.enqueue('own:you-go-first', 'Cy'); return 1`); await sleep(3000); await look('Ann sings, two wait');
  await b.run(`window.app.seek(88); return 1`); await sleep(5000); await look('just after Ann ends'); await b.shot('dev/shots/main-queue-between.jpg');
  await sleep(14000); await look('a while later');
  await b.run(`window.app.next(); return 1`); await sleep(4000); await look('after next()');
  await b.run(`window.app.stop(); window.app.setDJ(true); return 1`); await sleep(2000); await look('stopped, jukebox on');
  await sleep(16000); await look('16 s later'); await b.shot('dev/shots/main-queue-jukebox.jpg');
  console.log('errors', b.errors.slice(0, 6));
} finally { await b.close(); }
