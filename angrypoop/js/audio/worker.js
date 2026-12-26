// Renders sounds off the main thread, one at a time, in the order asked.
import { rngFrom } from './dsp.js';
import { LOOPS, SOUNDS } from './sounds.js';
self.onmessage = (e) => {
  const { key, name, step, seed, loop } = e.data;
  try { const chs = (loop ? LOOPS[name] : SOUNDS[name][0])(rngFrom(seed), step); self.postMessage({ key, chs }, chs.map((c) => c.buffer)); }
  catch (err) { self.postMessage({ key, error: String(err) }); }
};
