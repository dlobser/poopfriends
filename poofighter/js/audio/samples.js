// Optional: the four recorded farts the site already has. They join the synthetic ones now and then.
// Fetched after the first touch; if anything goes wrong the synth simply carries on alone.
import { clamp } from './dsp.js';

export function createSamples(engine) {
  const list = []; // {buffer, gain}
  let asked = false;

  function decode(ctx, data) {
    return new Promise((ok, no) => { // the callback form is the one every Safari understands
      const p = ctx.decodeAudioData(data, ok, no);
      if (p && p.then) p.then(ok, no);
    });
  }
  async function one(i, ext) {
    try {
      const res = await fetch(new URL(`../../../media/fart-${i}.${ext}`, import.meta.url));
      if (!res.ok) return;
      const buffer = await decode(engine.ctx, await res.arrayBuffer());
      const d = buffer.getChannelData(0), w = Math.max(1, Math.round(buffer.sampleRate * 0.04));
      let e = 0, m = 0;
      for (let k = 0; k < d.length; k++) { e += d[k] * d[k]; if (k >= w) e -= d[k - w] * d[k - w]; if (e > m) m = e; }
      const rms = Math.sqrt(m / w);
      if (rms > 0.005) list.push({ buffer, gain: clamp(0.18 / rms, 0.2, 2.5) });
    } catch { /* not there: fine */ }
  }
  return {
    load() {
      if (asked || typeof fetch !== 'function' || typeof document === 'undefined') return;
      asked = true;
      const a = document.createElement('audio');
      const ext = a.canPlayType && a.canPlayType('audio/mp4; codecs="mp4a.40.2"') ? 'm4a' : 'ogg';
      for (let i = 1; i <= 4; i++) one(i, ext);
    },
    /** a recording no longer than `max` s, or null (most of the time) */
    maybe(chance, max) {
      if (!list.length || Math.random() > chance) return null;
      const s = list[Math.floor(Math.random() * list.length)];
      return s.buffer.duration <= max ? s : null;
    },
  };
}
