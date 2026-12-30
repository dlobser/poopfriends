// Renders sounds and tunes off the main thread, one at a time, in the order asked; those made of recordings when the recordings are here.
import { rngFrom } from './dsp.js';
import { LOOPS, SOUNDS, RECORDED } from './sounds.js';
import { loadRecordings } from './recordings.js';
import { renderTune } from './tunes.js';
let here = null;
self.onmessage = async (e) => {
  const { key, name, step, take, seed, loop, tune } = e.data;
  try { if (RECORDED.has(name)) await (here ||= loadRecordings()); const chs = tune ? renderTune(name) : (loop ? LOOPS[name] : SOUNDS[name][0])(rngFrom(seed), step, take); self.postMessage({ key, chs }, chs.map((c) => c.buffer)); }
  catch (err) { self.postMessage({ key, error: String(err) }); }
};
