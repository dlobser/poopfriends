// Renders sounds off the main thread, one at a time, in the order asked.
import { rngFrom } from './dsp.js';
import { SHOTS } from './shots.js';
import { BEDS } from './beds.js';

self.onmessage = (e) => {
  const { key, name, wet, who, seed, bed } = e.data;
  try {
    const r = rngFrom(seed);
    const chs = bed ? [BEDS[name](r)] : SHOTS[name](r, wet, who);
    self.postMessage({ key, chs }, chs.map((c) => c.buffer));
  } catch (err) {
    self.postMessage({ key, error: String(err) });
  }
};
