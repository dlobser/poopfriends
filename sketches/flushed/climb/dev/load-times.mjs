// node dev/load-times.mjs [stage ...] [--n=12] [--classic] [--slow=4] [--part=open,next]      what a player waits for, in a headless Edge (the dev server on 8377 must run)
//   open   from asking for the page to the title, and from a press of Easy at that moment to playing: with nothing kept (a new profile) and with a warm cache, n/3 times each
//   next   a new shaft of the same stage n times, pressed at once and after `--rest` s of play (default 20, what a climb is never shorter than)
//   --slow=4: the page's main thread so many times slower (DevTools); the worker that bakes the kit is not slowed. A phone's stand-in, not a phone
import { open, sleep } from './browser.mjs';
const A = process.argv.slice(2), num = (k, d) => +(A.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d), N = num('n', 12), slow = num('slow', 1), rest = num('rest', 20), parts = (A.find(a => a.startsWith('--part='))?.slice(7) || 'open,next').split(','), stages = A.filter(a => !a.startsWith('--')), all = stages.length ? stages : ['sump', 'wall', 'boiler', 'laundry', 'drain', 'bath'];
const Q = (A.includes('--classic') ? '&classic' : '') + (A.find(a => a.startsWith('--query='))?.slice(8) || ''), base = 'http://127.0.0.1:8377/sketches/flushed/climb/';
const row = t => { t = t.filter(v => v != null).sort((a, b) => a - b); const s = v => (v / 1000).toFixed(1); return t.length ? `median ${s(t[t.length >> 1])}  95% ${s(t[Math.min(t.length - 1, Math.floor(t.length * .95))])}  slowest ${s(t[t.length - 1])} s (${t.length})` : 'none'; };
const WATCH = `(() => { const W = window.__w = {}; const look = () => { const l = document.getElementById('load'); if (!W.title && window.app && !l) W.title = performance.now(); if (W.pressed && !W.play && document.getElementById('veil').hidden && app.state === 'play') W.play = performance.now(); requestAnimationFrame(look); }; look(); })()`;
const page = async (b, q) => { b.errors.length = 0; await b.send('Page.navigate', { url: 'about:blank' }); await b.send('Page.navigate', { url: `${base}?mute&${q}${Q}` }); if (!await b.until('window.__w && __w.title', 600000)) throw new Error('no title'); };
const press = (b, what) => b.run(`__w.play = 0; __w.pressed = performance.now(); ${what}; await new Promise(r => { const f = () => __w.play ? r() : setTimeout(f, 10); setTimeout(f, 30); }); return __w.play - __w.pressed`);
const fresh = async f => { const b = await open(); try { await b.size(1280, 720); await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('DOMContentLoaded', () => ${WATCH})` }); if (slow > 1) await b.send('Emulation.setCPUThrottlingRate', { rate: slow }); await f(b); } finally { await b.close(); } };
for (const id of all) {
  const cold = [], warm = [], c2 = [], w2 = [];
  if (parts.includes('open')) for (let k = 0; k < Math.max(1, Math.round(N / 3)); k++) await fresh(async b => {
    for (const warmed of [false, true]) { await page(b, 'stage=' + id); const t = await b.run('return __w.title'), p = await press(b, `document.getElementById('easy').click()`); (warmed ? warm : cold).push(t + p); (warmed ? w2 : c2).push(p); if (!warmed) { if (!k) console.log(`${id.padEnd(8)} what went into the first one: ` + await b.run(`return JSON.stringify({ kitAndCast: Math.round(app.loadMs), level: Math.round(app.genMs), of: app.level.info.ms, laid: app.level.stage.laid, list: app.level.info.proven || 0 })`)); await sleep(2500); } }
    if (b.errors.length) console.log('  errors', b.errors.slice(0, 3)); });
  if (cold.length) { console.log(`${id.padEnd(8)} open to playing, cold  ${row(cold)}   of it after the press: ${row(c2)}`); console.log(`${id.padEnd(8)} open to playing, warm  ${row(warm)}   of it after the press: ${row(w2)}`); }
  if (parts.includes('next')) await fresh(async b => {
    const at = [], later = [], gen = [], pic = [], lay = []; await page(b, 'stage=' + id); await press(b, `document.getElementById('easy').click()`);
    for (let k = 0; k < N; k++) { at.push(await press(b, `document.getElementById('fresh').click()`)); const m = await b.run('return [app.genMs, app.level.info.ms.layout, app.level.info.ms.pictures]'); gen.push(m[0]); lay.push(m[1]); pic.push(m[2]); }
    if (rest) for (let k = 0; k < N; k++) { await b.run(`app.world.debug.god = true; return 1`); await sleep(rest * 1000); later.push(await press(b, `document.getElementById('fresh').click()`)); }
    console.log(`${id.padEnd(8)} next level, at once     ${row(at)}   (its layout: ${row(lay)}; its pictures: ${row(pic)}; on the main thread in all: ${row(gen)})`); if (rest) console.log(`${id.padEnd(8)} next level, after ${rest} s  ${row(later)}`); if (b.errors.length) console.log('  errors', b.errors.slice(0, 3)); });
}
