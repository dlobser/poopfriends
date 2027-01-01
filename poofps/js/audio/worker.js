// Renders sounds and instruments off the main thread, one at a time; those made of recordings when the recordings are here.
import { rngFrom } from './dsp.js';
import { SOUNDS, RECORDED } from './sounds.js';
import { loadRecordings } from './recordings.js';
let here = null;
self.onmessage = async (e) => {
  const { key, name, step, take, seed } = e.data;
  try { if (RECORDED.has(name)) await (here ||= loadRecordings()); const chs = SOUNDS[name][0](rngFrom(seed), step, take); self.postMessage({ key, chs }, chs.map((c) => c.buffer)); }
  catch (err) { self.postMessage({ key, error: String(err && err.stack || err) }); }
};
