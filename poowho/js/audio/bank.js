// The larder: finished takes of every sound, made ahead of time by a worker, so that playing one costs next to nothing; and the tunes.
// Adapted from The Runs. Rendering needs no AudioContext: it starts before the first click. HEAT: when there is nothing left to make the worker is
// sent home, and called again only if something new is asked for.
import { SR, rngFrom } from './dsp.js';
import { LOOPS, SOUNDS, VOICED } from './sounds.js';
import { loadRecordings } from './recordings.js';
import { renderTune } from './tunes.js';

// (the VOICED have a step for each friend: made for the friends that play)
export function createBank({ fixed = false } = {}) {
  const have = new Map(), pending = new Set(), turn = new Map(), waiting = new Map(); let worker = null, broken = false, queue = [], timer = 0, home = 0, seeds = 1;
  const seed = () => (fixed ? seeds++ * 7919 : Math.random() * 4294967296) >>> 0;
  const job = (key) => { const [name, step, take] = key.split('/'), c = name[0]; return c === '~' || c === '*' ? { key, name: name.slice(1), loop: c === '~', tune: c === '*', step: 0, take: 0, seed: seed() } : { key, name, step: +step, take: +take, seed: seed() }; };
  const done = (key) => { pending.delete(key); const w = waiting.get(key); if (w) { waiting.delete(key); for (const f of w) f(); } if (!pending.size && worker) { clearTimeout(home); home = setTimeout(() => { if (worker && !pending.size) { worker.terminate(); worker = null; } }, 1500); } };
  const store = (key, chs) => { const [name, step, take] = key.split('/'), k = `${name}/${step}`; if (!have.has(k)) have.set(k, []); have.get(k).push({ chs, take: +take }); done(key); };
  const here = (key) => { const j = job(key); store(key, j.tune ? renderTune(j.name) : (j.loop ? LOOPS[j.name] : SOUNDS[j.name][0])(rngFrom(j.seed), j.step, j.take)); };
  const slowly = () => { timer ||= setTimeout(trickle, 60); };
  function trickle() { timer = 0; const key = queue.shift(); if (key && pending.has(key)) try { here(key); } catch (e) { done(key); console.warn('sound:', key, e); } if (queue.length) slowly(); }      // no worker: one now and then
  function hire() {
    if (worker || broken || fixed) return worker;
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => { if (e.data.error) { console.warn('sound:', e.data.key, e.data.error); done(e.data.key); } else store(e.data.key, e.data.chs); };
      worker.onerror = () => { if (!worker) return; worker.terminate(); worker = null; broken = true; loadRecordings(); queue.push(...pending); if (queue.length) slowly(); };
    } catch { worker = null; broken = true; loadRecordings(); }
    return worker;
  }
  function want(key) { if (pending.has(key)) return; pending.add(key); if (hire()) worker.postMessage(job(key)); else { queue.push(key); slowly(); } }
  function buffer(ctx, item) {
    if (!item.buffer) { const b = ctx.createBuffer(item.chs.length, item.chs[0].length, SR); item.chs.forEach((c, i) => b.getChannelData(i).set(c)); item.buffer = b; if (!fixed) item.chs = null; }
    return item.buffer;
  }
  const ask = (name, step, most = 9) => { const n = Math.min(most, SOUNDS[name][1]), k = `${name}/${step}`; for (let i = (have.get(k) || []).length; i < n; i++) want(`${k}/${i}`); };
  return {
/** all of it, what is missed soonest first: the water, one take of each sound, then the other takes */
    stock() { for (const n in LOOPS) if (!have.has(`~${n}/0`)) want(`~${n}/0/0`); for (const most of [1, 9]) for (const n in SOUNDS) if (!VOICED.includes(n)) for (let s = 0; s < SOUNDS[n][2]; s++) ask(n, s, most); },
    cast(who) { for (const n of VOICED) ask(n, who); },
    /** a take, never the same one twice running. If the larder has none yet it is made now (a few ms), or not at all if that would hold up the picture. */
    take(ctx, name, step = 0) {
      const k = `${name}/${step}`; if (!have.get(k)?.length) { if (!fixed && pending.has(`${k}/0`)) return null; here(`${k}/0`); }
      const list = have.get(k); let i = fixed ? 0 : Math.floor(Math.random() * list.length); if (i === turn.get(k)) i = (i + 1) % list.length; turn.set(k, i); return buffer(ctx, list[i]);
    },
    loop(ctx, name) { const k = `~${name}/0`; if (!have.get(k)?.length) { if (!fixed) { want(k + '/0'); return null; } here(k + '/0'); } return buffer(ctx, have.get(k)[0]); },
    /** a tune's samples when they are ready (a promise of nothing: ask tuneBuffer then) */
    tune(name) { const k = `*${name}/0`; if (have.has(k)) return Promise.resolve(); return new Promise((ok) => { const key = k + '/0'; if (!waiting.has(key)) waiting.set(key, []); waiting.get(key).push(ok); want(key); }); },
    tuneBuffer(ctx, name) { const l = have.get(`*${name}/0`); return l && l.length ? buffer(ctx, l[0]) : null; },
    get stats() { let takes = 0; for (const l of have.values()) takes += l.length; return { takes, pending: pending.size, worker: !!worker }; },
  };
}
