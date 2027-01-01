// The larder: finished takes of every sound and every note of the band, made ahead of time by a worker, so that playing one costs next to nothing.
// From Poop Dig (poodig/js/audio/bank.js). Changed: the queue is kept here and the worker gets two jobs at a time, so what is needed next can jump it (rush()).
// Rendering needs no AudioContext: it starts before the first click. HEAT: with nothing left to make the worker is sent home.
import { SR, rngFrom } from './dsp.js';
import { SOUNDS } from './sounds.js';
import { loadRecordings } from './recordings.js';

export function createBank({ fixed = false } = {}) {
  const have = new Map(), asked = new Set(), turn = new Map(), t0 = performance.now(); let worker = null, broken = false, queue = [], out = 0, timer = 0, home = 0, seeds = 1, gone = false, filled = 0;
  const seed = () => (fixed ? seeds++ * 7919 : Math.random() * 4294967296) >>> 0;
  const job = (key) => { const [name, step, take] = key.split('/'); return { key, name, step: +step, take: +take, seed: seed() }; };
  const store = (key, chs) => { const k = key.slice(0, key.lastIndexOf('/')); if (!have.has(k)) have.set(k, []); have.get(k).push({ chs }); };
  const here = (key) => { const j = job(key); store(key, SOUNDS[j.name][0](rngFrom(j.seed), j.step, j.take)); };
  const back = () => { out--; feed(); if (!out && !queue.length) { filled ||= performance.now() - t0; clearTimeout(home); home = setTimeout(() => { if (worker && !out && !queue.length) { worker.terminate(); worker = null; } }, 1500); } };
  function hire() {
    if (worker || broken) return worker;
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => { if (e.data.error) console.warn('sound:', e.data.key, e.data.error); else store(e.data.key, e.data.chs); back(); };
      worker.onerror = () => { if (!worker) return; worker.terminate(); worker = null; broken = true; loadRecordings(); queue = [...asked].filter((k) => !have.has(k.slice(0, k.lastIndexOf('/')))); out = 0; slowly(); };
    } catch { worker = null; broken = true; loadRecordings(); }
    return worker;
  }
  const slowly = () => { timer ||= setTimeout(() => { timer = 0; const key = queue.shift(); if (key) try { here(key); } catch (e) { console.warn('sound:', key, e); } if (queue.length) slowly(); else filled ||= performance.now() - t0; }, 40); };      // no worker: one now and then
  function feed() { if (gone) return; if (queue.length && !hire()) { slowly(); return; } while (worker && out < 2 && queue.length) { out++; worker.postMessage(job(queue.shift())); } }
  const keys = (name, step, most) => Array.from({ length: Math.min(most, SOUNDS[name][1]) }, (_, i) => `${name}/${step}/${i}`);
  /** a buffer for it. The samples are let go once it is one: they would be in memory twice */
  function buffer(ctx, item) { if (!item.buffer) { const b = ctx.createBuffer(item.chs.length, item.chs[0].length, SR); item.chs.forEach((c, i) => b.getChannelData(i).set(c)); item.buffer = b; if (!fixed) item.chs = null; } return item.buffer; }
  return {
    /** these, in this order, before anything else. list: [[name, step], ...] */
    rush(list) { if (fixed) return; const first = list.map(([n, s]) => `${n}/${s}/0`), inQueue = new Set(queue), now = first.filter((k) => !asked.has(k) || inQueue.has(k)), set = new Set(now); now.forEach((k) => asked.add(k)); queue = [...now, ...queue.filter((k) => !set.has(k))]; feed(); },
    /** and then everything: one take of each, then the others */
    stock() { if (fixed) return; for (const most of [1, 99]) for (const n in SOUNDS) for (let s = 0; s < SOUNDS[n][2]; s++) for (const k of keys(n, s, most)) if (!asked.has(k)) { asked.add(k); queue.push(k); } feed(); },
    has: (name, step) => fixed || have.has(`${name}/${step}`),
    /** a take, never the same one twice running; null if there is none yet (only a menu's click is worth holding the picture up for) */
    take(ctx, name, step = 0) {
      const k = `${name}/${step}`; if (!have.has(k)) { if (!fixed && name !== 'click') return null; here(k + '/0'); if (fixed && !name.startsWith('k-')) for (let i = 1; i < SOUNDS[name][1]; i++) here(`${k}/${i}`); }
      const list = have.get(k); let i = fixed ? ((turn.get(k) ?? -1) + 1) % list.length : Math.floor(Math.random() * list.length); if (i === turn.get(k)) i = (i + 1) % list.length; turn.set(k, i); return buffer(ctx, list[i]);
    },
    close() { gone = true; queue = []; if (worker) worker.terminate(); worker = null; },
    get stats() { let takes = 0, bytes = 0; for (const l of have.values()) for (const i of l) { takes++; bytes += i.chs ? i.chs.reduce((a, c) => a + c.byteLength, 0) : i.buffer.length * i.buffer.numberOfChannels * 4; } return { takes, pending: queue.length + out, worker: !!worker, filled: Math.round(filled), mb: +(bytes / 1e6).toFixed(1) }; },
  };
}
