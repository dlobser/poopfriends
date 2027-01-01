// The main session's check of the stage window by itself: node dev/main-stage.mjs [WxH] [query] [name] [times]
import { open } from './browser.mjs';
const [W, H] = (process.argv[2] || '1920x1080').split('x').map(Number), q = process.argv[3] || '&fake&manual', name = process.argv[4] || 'main-stage', times = (process.argv[5] || '3,20,45').split(',').map(Number);
const b = await open({ prefix: 'main-', base: 'http://127.0.0.1:8377/pooraoke/stage.html' });
try {
  await b.size(W, H);
  console.log('loaded', await b.go(q));
  let last = 0;
  for (const t of times) {
    console.log(await b.run(`const a = window.app; const n = Math.round((${t} - ${last}) * 60); for (let i = 0; i < n; i += 60) a.step(Math.min(60, n - i)); await new Promise((r) => setTimeout(r, 400)); a.step(1);
      const th = a.theatre, N = th.now, c = document.getElementById('gl'); return JSON.stringify({ t: +N.t.toFixed(1), phase: N.phase, e: +N.energy.toFixed(2), canvas: [c.width, c.height], figs: (th.show.figures || []).map((f) => f.id + ':' + f.pose), items: th.show.itemN, bench: a.bench(60), r: th.renderer.stats && { ms: +th.renderer.stats.ms.toFixed(1), fig: +th.renderer.stats.figureMs.toFixed(1), draws: th.renderer.stats.draws } })`));
    last = t; await b.shot(`dev/shots/${name}-${t}.jpg`);
  }
  console.log('errors', b.errors.slice(0, 10));
} finally { await b.close(); }
