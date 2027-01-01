// Where are the long frames?  node dev/main-spike.mjs [WxH] [seconds] [query]
import { open } from './browser.mjs';
const [W, H] = (process.argv[2] || '1920x1080').split('x').map(Number), secs = +(process.argv[3] || 60), q = process.argv[4] || '&fake&manual';
const b = await open({ prefix: 'main-', base: 'http://127.0.0.1:8377/pooraoke/stage.html' });
try {
  await b.size(W, H);
  console.log('loaded', await b.go(q));
  for (let s = 0; s < secs; s += 10) {
    console.log(await b.run(`const a = window.app, th = a.theatre, out = []; let sum = 0, n = 0;
      for (let i = 0; i < 600; i++) { const t0 = performance.now(); a.step(1); th.renderer.gl.finish(); const d = performance.now() - t0; sum += d; n++;
        if (d > 60) out.push({ t: +th.now.t.toFixed(2), ms: Math.round(d), fig: Math.round(th.renderer.stats.figureMs), st: th.stats, rs: { ms: Math.round(th.renderer.stats.ms), up: th.renderer.stats.uploads }, fl: (th.show.fluids || []).length, ev: (th.show.events || []).map((e) => e.type || e.name || e).join(','), figs: (th.show.figures || []).map((f) => f.id + ':' + f.pose + ':' + (f.mood || '')).join(' ') }); }
      return JSON.stringify({ avg: +(sum / n).toFixed(1), long: out })`));
  }
  console.log('errors', b.errors.slice(0, 10));
} finally { await b.close(); }
