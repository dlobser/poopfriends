// The larder: finished takes of every sound, rendered ahead of time by the worker so that playing one
// costs next to nothing. Rendering needs no AudioContext, so it can start before the first touch.
// If something is wanted before it is ready (or there is no worker) it is rendered on the spot.
import { SR, rngFrom } from './dsp.js';
import { SHOTS } from './shots.js';
import { BEDS } from './beds.js';

/** name -> [takes per wetness, wetness steps, keep renewing] */
const PLAN = {
  toot: [4, 3, true], fart: [2, 3, true], splat: [4, 3], squish: [3, 3], plop: [3, 3], spatter: [3, 3], drip: [6, 1],
  pellet: [6, 1], rattle: [3, 1], pop: [3, 1], bubble: [4, 1], stick: [3, 1], wipe: [4, 1], swat: [2, 1], click: [2, 1], tick: [2, 1],
  whoosh: [3, 1], zap: [2, 1], boing: [2, 1], sparkle: [3, 1], shutter: [1, 1], rumble: [2, 1], buzzby: [4, 1], ding: [1, 1], flush: [1, 1],
};
const seed = () => (Math.random() * 4294967296) >>> 0;

export function createBank() {
  const takes = new Map();  // 'splat/2' -> [{chs}|{buffer}]
  const beds = new Map();   // name -> {chs}|{buffer}
  const pending = new Set();
  const turn = new Map();
  let worker = null, queue = [], idle = 0;

  const wetOf = (name, step) => (PLAN[name][1] === 1 ? 0.5 : step / (PLAN[name][1] - 1));

  function store(key, chs) {
    pending.delete(key);
    const [kind, name, step, slot] = key.split('/');
    if (kind === 'bed') { if (!beds.has(name)) beds.set(name, { chs }); return; }
    const k = `${name}/${step}`;
    let list = takes.get(k);
    if (!list) takes.set(k, (list = []));
    if (+slot < list.length) list[+slot] = { chs }; else list.push({ chs });
  }
  function job(key) {
    const [kind, name, step] = key.split('/');
    return kind === 'bed' ? { key, name, bed: true, seed: seed() } : { key, name, wet: wetOf(name, +step), seed: seed() };
  }
  function renderHere(j) {
    const r = rngFrom(j.seed);
    store(j.key, j.bed ? [BEDS[j.name](r)] : SHOTS[j.name](r, j.wet));
  }
  /** no worker: one take per breather, so the page never hitches for long */
  function trickle() {
    idle = 0;
    const key = queue.shift();
    if (!key) return;
    if (pending.has(key)) { try { renderHere(job(key)); } catch (err) { pending.delete(key); console.warn('[audio]', key, err); } }
    if (queue.length) idle = setTimeout(trickle, 60);
  }
  function want(key) {
    if (pending.has(key)) return;
    pending.add(key);
    if (worker) worker.postMessage(job(key));
    else { queue.push(key); if (!idle) idle = setTimeout(trickle, 60); }
  }

  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      if (e.data.error) { pending.delete(e.data.key); console.warn('[audio]', e.data.key, e.data.error); } else store(e.data.key, e.data.chs);
    };
    worker.onerror = () => { // no module workers here: carry on by hand
      if (!worker) return;
      worker.terminate(); worker = null;
      queue.push(...pending);
      if (!idle && queue.length) idle = setTimeout(trickle, 60);
    };
  } catch { worker = null; }

  function toBuffer(ctx, item) {
    if (!item.buffer) {
      const b = ctx.createBuffer(item.chs.length, item.chs[0].length, SR);
      for (let c = 0; c < item.chs.length; c++) b.getChannelData(c).set(item.chs[c]);
      item.buffer = b;
      item.chs = null; // the samples live in the AudioBuffer now
    }
    return item.buffer;
  }

  return {
    /** ask for everything, the stars first */
    stock() {
      for (const n of ['reedDry', 'reedWet', 'bubbles', 'gate', 'drift', 'noise', 'patter', 'creak', 'reedTone']) want(`bed/${n}/0/0`);
      for (const n of Object.keys(PLAN)) {
        const [count, steps] = PLAN[n];
        for (let s = 0; s < steps; s++) for (let i = 0; i < count; i++) want(`shot/${n}/${s}/${i}`);
      }
      for (const n of Object.keys(BEDS)) want(`bed/${n}/0/0`);
    },
    /** one take of a one-shot, never the same one twice running */
    shot(ctx, name, wet) {
      const [count, steps, renew] = PLAN[name];
      const step = Math.round(wet * (steps - 1)), k = `${name}/${step}`;
      let list = takes.get(k);
      if (!list || !list.length) {
        store(`shot/${name}/${step}/0`, SHOTS[name](rngFrom(seed()), wetOf(name, step)));
        list = takes.get(k);
      }
      const last = turn.get(k) ?? -1;
      let i = Math.floor(Math.random() * list.length);
      if (i === last) i = (i + 1) % list.length;
      turn.set(k, i);
      const b = toBuffer(ctx, list[i]);
      // a fart is only funny once: replace the take that was just used with a new one
      if (renew && list.length >= count) want(`shot/${name}/${step}/${i}`);
      return b;
    },
    bed(ctx, name) {
      if (!beds.has(name)) store(`bed/${name}/0/0`, [BEDS[name](rngFrom(seed()))]);
      return toBuffer(ctx, beds.get(name));
    },
    has: (name) => name in PLAN,
    get stats() { return { takes: [...takes.values()].reduce((a, l) => a + l.length, 0), beds: beds.size, pending: pending.size, worker: !!worker }; },
  };
}
