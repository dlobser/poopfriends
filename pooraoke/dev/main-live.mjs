// The stage window running by itself in real time: how long are its frames?  node dev/main-live.mjs [WxH] [seconds] [query]
import { open } from './browser.mjs';
const [W, H] = (process.argv[2] || '1920x1080').split('x').map(Number), secs = +(process.argv[3] || 60), q = process.argv[4] || '&fake';
const b = await open({ prefix: 'main-', hz: 60, base: 'http://127.0.0.1:8377/pooraoke/stage.html' });
try {
  await b.size(W, H);
  console.log('loaded', await b.go(q));
  console.log(await b.run(`const a = window.app, th = a.theatre, long = []; let n = 0, last = performance.now(), t0 = last, go = true, work = 0;
    const f = th.frame.bind(th); th.frame = (dt) => { const s = performance.now(); const r = f(dt); th.renderer.gl.finish(); const d = performance.now() - s; work += d; n++; if (d > 50) long.push([+th.now.t.toFixed(1), Math.round(d)]); return r; };
    await new Promise((r) => setTimeout(r, ${secs * 1000}));
    return JSON.stringify({ seconds: +((performance.now() - t0) / 1000).toFixed(1), frames: n, fps: +(n / ((performance.now() - t0) / 1000)).toFixed(1), avgMs: +(work / n).toFixed(1), songT: +th.now.t.toFixed(1), long })`));
  await b.shot('dev/shots/main-live.jpg');
  console.log('errors', b.errors.slice(0, 10));
} finally { await b.close(); }
