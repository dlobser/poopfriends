// audio: everything you hear. See the "audio" section of the module contract for the API.
//
//   dsp.js     arithmetic: filters, bubbles, bursts          (no Web Audio)
//   fart.js    the main attraction                           (no Web Audio)
//   shots.js   every one-shot, rendered to samples           (no Web Audio)
//   beds.js    seamless buffers the loops are made of        (no Web Audio)
//   worker.js  renders all of the above off the main thread
//   bank.js    keeps the takes, hands out AudioBuffers
//   engine.js  AudioContext, mixing desk, limiter, voices
//   loops.js   held sounds: layers and knobs
//   events.js  hundreds of landings -> a few voices
//   samples.js four recorded farts, if they are there
import { clamp } from './dsp.js';
import { PUBLIC_SHOTS } from './shots.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createLoops } from './loops.js';
import { createEvents } from './events.js';
import { createSamples } from './samples.js';

/** name -> [bus, gain, priority (high = stolen last), min seconds between two, random detune] */
const DESK = {
  plop: ['wet', 1, 2, 0.02, 0.12], splat: ['wet', 1, 2, 0.02, 0.12], squish: ['wet', 0.9, 2, 0.03, 0.1], drip: ['wet', 0.8, 1, 0.02, 0.12],
  bubble: ['wet', 0.8, 1, 0.02, 0.15], spatter: ['wet', 0.9, 1, 0, 0.12], stick: ['wet', 0.9, 3, 0.03, 0.06],
  pellet: ['dry', 0.9, 1, 0.012, 0.14], rattle: ['dry', 0.9, 1, 0, 0.1], wipe: ['dry', 1, 2, 0.07, 0.08],
  toot: ['fart', 0.9, 3, 0.04, 0.12], fart: ['fart', 1, 4, 0.08, 0.1], pop: ['wet', 1, 3, 0.03, 0.08],
  flush: ['room', 1, 6, 1, 0], rumble: ['room', 1, 4, 0.12, 0.06], whoosh: ['room', 0.9, 2, 0.04, 0.1],
  swat: ['wet', 1, 4, 0.04, 0.08], boing: ['ui', 0.9, 3, 0.05, 0.06], zap: ['ui', 0.8, 2, 0.05, 0.08], ding: ['ui', 0.9, 3, 0.3, 0],
  sparkle: ['ui', 0.9, 2, 0.08, 0.03], shutter: ['ui', 1, 5, 0.1, 0], click: ['ui', 0.8, 3, 0.02, 0.05], tick: ['ui', 0.8, 1, 0.025, 0.05],
  buzzby: ['fly', 1, 2, 0.25, 0.07],
};
const PUBLIC = new Set(PUBLIC_SHOTS);

export function init(app) {
  const engine = createEngine(app.store);
  const bank = createBank();
  const samples = createSamples(engine);
  const lastAt = Object.create(null);

  // never fully to one side: hard panning is unpleasant on headphones
  const panOf = (x) => (Number.isFinite(x) && app.doc.w > 0 ? clamp((x / app.doc.w) * 2 - 1, -1, 1) * 0.7 : 0);

  /** bias shifts the priority: sim chatter gives way to sounds somebody asked for */
  function shot(name, o, bias = 0) {
    if (!engine.ready() || engine.muted) return false;
    const [bus, level, prio, gap, detune] = DESK[name], now = engine.ctx.currentTime;
    if (now - (lastAt[name] ?? -9) < gap) return false; // twelvefold symmetry is still one splat
    const gain = level * clamp(Number.isFinite(o.gain) ? o.gain : 1, 0, 1.5);
    if (gain < 0.004) return false;
    lastAt[name] = now;
    const wet = clamp(Number.isFinite(o.wet) ? o.wet : 0.5, 0, 1);
    const rate = clamp(Number.isFinite(o.pitch) ? o.pitch : 1, 0.25, 4) * (1 + detune * (Math.random() * 2 - 1));
    const real = name === 'fart' ? samples.maybe(0.2, 9) : name === 'toot' ? samples.maybe(0.15, 0.55) : null;
    const v = { bus, gain: real ? gain * real.gain : gain, rate, pan: panOf(o.x), prio: prio + bias, delay: o.delay || 0 };
    if (name === 'buzzby') { // crosses the room, through x if there is one
      const side = Math.random() < 0.5 ? -1 : 1, c = v.pan;
      v.pan = clamp(c - side * 0.8, -1, 1); v.panTo = clamp(c + side * 0.8, -1, 1);
    }
    return !!engine.play(real ? real.buffer : bank.shot(engine.ctx, name, wet), v);
  }

  const loops = createLoops(engine, bank, panOf, shot);
  const simEvents = createEvents(engine, app.catalog.MATERIALS, shot);

  // render ahead once the page has had a chance to draw
  setTimeout(() => bank.stock(), 300);

  const NONE = {};
  return {
    unlock() { if (engine.unlock()) samples.load(); },
    oneShot(name, o) {
      if (!PUBLIC.has(name)) { console.warn(`[audio] no sound called "${name}"`); return; }
      shot(name, o || NONE);
    },
    loop: loops.loop,
    simEvents,
    stream: engine.stream,
    get level() { return engine.level; },
    /** for the harness and the curious */
    get stats() { return { voices: engine.voices, loops: loops.count, state: engine.ctx ? engine.ctx.state : 'locked', ...bank.stats }; },
  };
}
