// Measures songs off the main thread. In: { id, samples, rate }. Out: { ready } once, then { id, data } or { id, error }.
import { measure } from './measure.js';
self.onmessage = ({ data: { id, samples, rate } }) => {
  try { const data = measure(samples, rate); self.postMessage({ id, data }, [data.beats, data.level, data.bass, data.energy, data.hits].map((a) => a.buffer)); }
  catch (e) { self.postMessage({ id, error: String(e?.message || e) }); }
};
self.postMessage({ ready: true });
