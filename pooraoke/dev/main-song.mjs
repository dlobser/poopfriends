// The main session's check of a real built-in song in the real page.  node dev/main-song.mjs [id] [times,comma] [name] [query] [WxH]
import { open } from './browser.mjs';
const id = process.argv[2] || 'one-two-plop', times = (process.argv[3] || '2,12,30,60,88').split(',').map(Number), name = process.argv[4] || 'main-song', q = process.argv[5] || '&manual', [W, H] = (process.argv[6] || '1280x720').split('x').map(Number);
const b = await open({ prefix: 'main-' });
try {
  await b.size(W, H);
  console.log('loaded', await b.go(q));
  console.log(await b.run(`const a = window.app; return JSON.stringify({ songs: a.songs.isStandIn ? 'stand-in' : a.songs.list.length, audio: a.audio.isStandIn ? 'stand-in' : 'real', ids: a.songs.list.slice(0, 5).map((s) => s.id) })`));
  const started = await b.run(`const a = window.app; await a.sing(${JSON.stringify(id)}, 'Tester'); return JSON.stringify(a.now)`);
  console.log('sing', started);
  await b.until(`window.app.now.state === 'playing' || window.app.now.state === 'paused'`, 15000).catch((e) => console.log('until', String(e)));
  let last = 0;
  for (const t of times) {
    const out = await b.run(`const a = window.app, th = a.theatre; const dt = ${t} - ${last}; const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n; i += 60) a.step(Math.min(60, n - i));
      await new Promise((r) => setTimeout(r, 350)); a.step(1); const N = th.now;
      return JSON.stringify({ t: +N.t.toFixed(2), state: a.now.state, phase: N.phase, beat: +N.beat.toFixed(1), bpm: N.bpm, e: +N.energy.toFixed(2), sing: N.singing, line: N.line, figs: (th.show.figures || []).map((f) => f.id + ':' + f.pose), items: th.show.itemN, canvas: [a.theatre.stats && a.theatre.stats.w, a.theatre.stats && a.theatre.stats.h], bench: a.bench(20) })`);
    console.log(out); last = t;
    await b.shot(`dev/shots/${name}-${t}.jpg`);
  }
  console.log('errors', b.errors.slice(0, 10));
} finally { await b.close(); }
