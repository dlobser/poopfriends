// The larder: finished takes of every sound, rendered ahead of time by the worker so that playing one
// costs next to nothing. Rendering needs no AudioContext, so it can start before the first touch.
// If something is wanted before it is ready (or there is no worker) it is rendered on the spot.
import { SR, rngFrom } from './dsp.js';
import { SHOTS } from './shots.js';
import { BEDS } from './beds.js';
import { VOICE_SHOTS } from './voice.js';
import { CAST } from '../core/catalog.js';
import { CRIES } from '../core/cries.js';
import { KIT_NAMES } from './kit.js';
import { make } from './made.js';

/** name -> [takes per step, steps, keep renewing]. The steps are degrees of wetness, except for voices,
 *  where each step is one fighter. */
const PLAN = {
  toot: [4, 3, true], fart: [2, 3, true], bigfart: [2, 2, true], splat: [4, 3], squish: [3, 3], plop: [3, 3], spatter: [3, 3],
  pellet: [6, 1], rattle: [3, 1], drip: [5, 1], bubble: [4, 1], pop: [3, 1], stick: [2, 1], wipe: [3, 1], slap: [3, 1],
  hop: [5, 1], thud: [4, 1], flap: [3, 1], chomp: [4, 1], gulp: [3, 1], gurgle: [3, 1], foodpop: [3, 1], tally: [2, 1],
  drytoot: [3, 1, true], slidewhistle: [3, 1], dive: [3, 1], bonk: [3, 1], ding: [1, 1], birdies: [2, 1], squeak: [3, 1], wheeze: [2, 1],
  dig: [4, 1], bury: [2, 1], burst: [2, 1], deposit: [2, 1, true], tada: [2, 1], squash: [2, 1], boulderdrop: [2, 1], boulderland: [3, 1], grind: [3, 1],
  crumble: [2, 1], beep: [1, 1], go: [1, 1], matchpoint: [1, 1], sparkle: [2, 1], whoosh: [3, 1], boing: [3, 1], rumble: [2, 1], click: [2, 1], tick: [2, 1],
  honk: [3, 1], moo: [2, 1], coo: [2, 1], trumpet: [2, 1], gust: [2, 1], thump: [2, 1], boom: [2, 1], clang: [2, 1], cubelay: [2, 1], cowpie: [2, 1],
  flop: [2, 1], blow: [2, 1], megadrop: [1, 1], flush: [1, 1],
};
const VOICE_TAKES = 3;
for (const n of VOICE_SHOTS) PLAN[n] = [VOICE_TAKES, CAST.length];
const seed = () => (Math.random() * 4294967296) >>> 0;

export function createBank() {
  const takes = new Map();  // 'splat/2' -> [{chs}|{buffer}]
  const beds = new Map();   // name -> {chs}|{buffer}
  const made = new Map();   // 'kit/kick', 'cry/blast/1/3/0/0' -> {chs}|{buffer} (made.js)
  const pending = new Set();
  const turn = new Map();
  let worker = null, queue = [], idle = 0;

  const wetOf = (name, step) => (PLAN[name][1] === 1 ? 0.5 : step / (PLAN[name][1] - 1));

  function store(key, chs) {
    pending.delete(key);
    const [kind, name, step, slot] = key.split('/');
    if (kind === 'kit' || kind === 'cry') { made.set(key, { chs }); return; }
    if (kind === 'bed') { if (!beds.has(name)) beds.set(name, { chs }); return; }
    const k = `${name}/${step}`;
    let list = takes.get(k);
    if (!list) takes.set(k, (list = []));
    if (+slot < list.length) list[+slot] = { chs }; else list.push({ chs });
  }
  function job(key) {
    const [kind, name, step] = key.split('/');
    if (kind === 'kit' || kind === 'cry') return { key, made: key, seed: seed() };
    return kind === 'bed' ? { key, name, bed: true, seed: seed() } : { key, name, wet: wetOf(name, +step), who: +step, seed: seed() };
  }
  function renderHere(j) {
    const r = rngFrom(j.seed);
    store(j.key, j.made ? make(j.made, r) : j.bed ? [BEDS[j.name](r)] : SHOTS[j.name](r, j.wet, j.who));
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
      for (const n of KIT_NAMES) want(`kit/${n}`);
      for (const n of ['reedDry', 'reedWet', 'bubbles', 'gate', 'drift', 'noise', 'patter', 'creak', 'groan']) want(`bed/${n}/0/0`);
      for (const n of Object.keys(PLAN)) {
        if (VOICE_SHOTS.includes(n)) continue; // see cast()
        const [count, steps] = PLAN[n];
        for (let s = 0; s < steps; s++) for (let i = 0; i < count; i++) want(`shot/${n}/${s}/${i}`);
      }
      for (const n of Object.keys(BEDS)) want(`bed/${n}/0/0`);
    },
    /** the voices of one fighter: asked for when it has been picked, there is no need for all eight */
    cast(who) {
      for (const n of VOICE_SHOTS) {
        const have = takes.get(`${n}/${who}`);
        for (let i = have ? have.length : 0; i < VOICE_TAKES; i++) want(`shot/${n}/${who}/${i}`);
      }
    },
    /** one note of the band, or null while it is not made yet: a tune can miss a note, a picture must not wait for one */
    kit(ctx, name) { const m = made.get(`kit/${name}`); return m ? toBuffer(ctx, m) : null; },
    /** the battle cries of these animals in these keys. What nobody in this fight will shout is let go */
    cries(who, keys) {
      for (const k of [...made.keys()]) if (k.startsWith('cry/') && !who.includes(+k.split('/')[3])) made.delete(k);
      for (const up of keys) for (const id in CRIES) CRIES[id].on.forEach((_, part) => { for (const w of who) for (const t of id === 'brown' ? [0] : [0, 1]) { const k = `cry/${id}/${part}/${w}/${up}/${t}`; if (!made.has(k)) want(k); } });
    },
    /** -> [buffer, rate] or null. In another key than was made ahead: the nearest, played faster or slower. The one that is used is made again, so nobody says a word twice the same way */
    cry(ctx, id, part, who, up, tired) {
      const name = (u) => `cry/${id}/${part}/${who}/${u}/${tired}`; for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const m = made.get(name(up + d)); if (m) { const b = toBuffer(ctx, m); if (!d) want(name(up)); return [b, 2 ** (-d / 12)]; } }
      want(name(up)); return null;
    },
    /** one take of a one-shot, never the same one twice running */
    shot(ctx, name, wet, who = 0) {
      const [count, steps, renew] = PLAN[name];
      const step = VOICE_SHOTS.includes(name) ? who : Math.round(wet * (steps - 1)), k = `${name}/${step}`;
      let list = takes.get(k);
      if (!list || !list.length) {
        store(`shot/${name}/${step}/0`, SHOTS[name](rngFrom(seed()), wetOf(name, step), step));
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
