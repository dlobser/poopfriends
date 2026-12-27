// Renders sounds off the main thread, one at a time, in the order asked; those made of recordings when the recordings are here.
import { rngFrom } from './dsp.js';
import { LOOPS, SOUNDS, RECORDED } from './sounds.js';
import { loadRecordings } from './recordings.js';
const here = loadRecordings();
self.onmessage = async (e) => {
  const { key, name, step, take, seed, loop } = e.data;
  try { if (RECORDED.has(name)) await here; const chs = (loop ? LOOPS[name] : SOUNDS[name][0])(rngFrom(seed), step, take); self.postMessage({ key, chs }, chs.map((c) => c.buffer)); }
  catch (err) { self.postMessage({ key, error: String(err) }); }
};
