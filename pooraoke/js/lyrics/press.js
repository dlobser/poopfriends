// Pressing the pictures: a line of words or a card takes 10 to 40 ms to make, which would be a visible stop in the dancing, so it is
// done in a worker, well before it is wanted. The same code runs here when there is no worker or when something is wanted this instant.
import { layout, placeOf, letters, pressed, padOf, INK } from './look.js';
import { makeCard } from './cards.js';

/** a line laid out and pressed: { lay, before (px of the rows above, laid end to end), marks ([t, how far the colour is]), pad, base, sung } */
function pressLine({ text, words, maxW, size }) {
  const lay = layout(text, maxW, size), before = []; let sum = 0; for (const r of lay.rows) { before.push(sum); sum += r.w; }
  const far = (c) => { const [r, x] = placeOf(lay, text, c); return before[r] + x; }, marks = []; let most = 0;
  for (const w of words) { const a = Math.max(most, far(w.c0)), b = Math.max(a, far(w.c1)); marks.push([w.t0, a], [w.t1, b]); most = b; }
  return { lay, before, marks, pad: padOf(lay.size), base: pressed(lay, INK.bone), sung: letters(lay, INK.pink, true) };
}
export const press = (job) => (job.card ? makeCard(job.W, job.H, job.card) : pressLine(job));
export const PICTURES = ['base', 'sung', 's'];            // the names under which a pressed thing keeps its canvases
export function free(m) { if (m) for (const k of PICTURES) { const c = m[k]; if (!c) continue; if (c.close) c.close(); else c.width = c.height = 0; m[k] = null; } }

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
/** press.ask(job, done): `done(m)` later. press.now(job): at once. */
export function createPress() {
  let worker = null, broken = typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined', n = 0; const waiting = new Map();
  const here = (job, done) => setTimeout(() => { let m = null; try { m = press(job); } catch (e) { console.warn('lyrics: could not press', e); } done(m); }, 0);
  const fail = () => { broken = true; try { worker?.terminate(); } catch { /* it is gone */ } worker = null; for (const [job, done] of waiting.values()) here(job, done); waiting.clear(); };
  function start() {
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onerror = (e) => { e.preventDefault?.(); fail(); };
      worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.failed) { if (w) here(...w); } else if (w) w[1](data.m); else free(data.m); };
    } catch { fail(); }
  }
  return {
    ask(job, done) { if (!broken && !worker) start(); if (broken) { here(job, done); return; } waiting.set(++n, [job, done]); worker.postMessage({ id: n, job }); },
    now: press,
    clock: now,
  };
}
