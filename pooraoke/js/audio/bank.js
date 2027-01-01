// The larder: finished takes of every sound, made ahead of time by a worker, so that playing one costs next to nothing.
// Adapted from poofighter/js/audio/bank.js. Rendering needs no AudioContext: it starts before the first click.
import { SR, rngFrom } from './dsp.js';
import { FRESH, SOUNDS, VARIETY, VOICED } from './sounds.js';
import { loadRecordings } from './recordings.js';

// (the VOICED have a step for each animal: made for the animals that play)
export function createBank({ fixed = false } = {}) {
  const have = new Map(), pending = new Set(), turn = new Map(); let worker = null, queue = [], timer = 0, seeds = 1;
  const seed = () => (fixed ? seeds++ * 7919 : Math.random() * 4294967296) >>> 0;
  const job = (key) => { const [name, step, take] = key.split('/'); return { key, name, step: +step, take: +take, seed: seed() }; };
  const store = (key, chs) => { pending.delete(key); const [name, step, take] = key.split('/'), k = `${name}/${step}`; if (!have.has(k)) have.set(k, []); have.get(k).push({ chs, take: +take }); };
  const here = (key) => { const j = job(key); store(key, SOUNDS[j.name][0](rngFrom(j.seed), j.step, j.take)); };
  function trickle() { timer = 0; const key = queue.shift(); if (key && pending.has(key)) try { here(key); } catch (e) { pending.delete(key); console.warn('sound:', key, e); } if (queue.length) timer = setTimeout(trickle, 50); }      // no worker: one now and then
  function want(key) { if (pending.has(key)) return; pending.add(key); if (worker) worker.postMessage(job(key)); else { queue.push(key); timer ||= setTimeout(trickle, 50); } }
  if (!fixed) try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { if (e.data.error) { pending.delete(e.data.key); console.warn('sound:', e.data.key, e.data.error); } else store(e.data.key, e.data.chs); };
    worker.onerror = () => { if (!worker) return; worker.terminate(); worker = null; loadRecordings(); queue.push(...pending); if (queue.length) timer ||= setTimeout(trickle, 50); };
  } catch { worker = null; }
  if (!fixed && !worker) loadRecordings();
  function buffer(ctx, item) {
    if (!item.buffer) { const b = ctx.createBuffer(item.chs.length, item.chs[0].length, SR); item.chs.forEach((c, i) => b.getChannelData(i).set(c)); item.buffer = b; if (!fixed) item.chs = null; }
    return item.buffer;
  }
  const ask = (name, step) => { const n = SOUNDS[name][1], k = `${name}/${step}`; for (let i = (have.get(k) || []).length; i < n; i++) want(`${k}/${i}`); };
  return {
    /** one take of everything first, then the others: what may be asked for in the first seconds is there */
    stock() { const all = []; for (const n in SOUNDS) if (!VOICED.includes(n)) for (let s = 0; s < SOUNDS[n][2]; s++) all.push([n, s]); for (const [n, s] of all) if (!have.has(`${n}/${s}`)) want(`${n}/${s}/0`); for (const [n, s] of all) ask(n, s); },
    cast(who) { for (const n of VOICED) ask(n, who); },
    /** a sound that is never heard twice: the first in the row that is not made of the same recording as the last one; another is made in its place */
    fresh(ctx, name, step = 0) {
      const k = `${name}/${step}`, n = VARIETY[step], was = turn.get(name), list = have.get(k);
      const i = Math.max(0, list.findIndex((t) => `${step}.${t.take % n}` !== was)), [t] = list.length > 1 || fixed ? list.splice(i, 1) : list; turn.set(name, `${step}.${t.take % n}`); if (!fixed) want(`${k}/${t.take}`); return buffer(ctx, t);
    },
    /** a take, never the same one twice running; null if the larder has none yet (late would be worse than not at all; it is on its way). */
    take(ctx, name, step = 0) {
      if (!have.get(`${name}/${step}`)?.length) { if (fixed) here(`${name}/${step}/0`); else { want(`${name}/${step}/0`); return null; } }
      if (FRESH.has(name)) return this.fresh(ctx, name, step);
      const k = `${name}/${step}`, list = have.get(k); let i = fixed ? 0 : Math.floor(Math.random() * list.length); if (i === turn.get(k)) i = (i + 1) % list.length; turn.set(k, i); return buffer(ctx, list[i]);
    },
    get stats() { let takes = 0; for (const l of have.values()) takes += l.length; return { takes, pending: pending.size, worker: !!worker }; },
  };
}
