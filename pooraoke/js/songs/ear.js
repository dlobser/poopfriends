// A sound file -> pulseData, in the browser: decoded straight to 11 kHz (a four-minute song is then 21 MB, not 85), mixed to one
// channel, measured in a Worker; where no Worker will start, on the page in slices of about ten milliseconds.
import { mono, steps } from './measure.js';

export async function decode(bytes) {
  const Ctx = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; if (!Ctx) throw new Error('this browser cannot decode sound');
  let ctx; for (const rate of [11025, 22050, 44100]) { try { ctx = new Ctx(1, 1, rate); break; } catch { /* some browsers have a floor */ } }
  const b = await ctx.decodeAudioData(bytes), ch = []; for (let i = 0; i < b.numberOfChannels; i++) ch.push(b.getChannelData(i));
  return { samples: ch.length === 1 ? ch[0].slice() : mono(ch), rate: b.sampleRate };
}

let worker = null, starting = null, broken = false, idle = 0, seq = 0; const waiting = new Map();
function stop(why) { worker?.terminate(); worker = starting = null; for (const w of waiting.values()) w.no(new Error(why)); waiting.clear(); }
function start() {
  if (broken || typeof Worker === 'undefined') return Promise.resolve(null);
  return (starting ||= new Promise((ok) => {
    const fail = () => { if (!worker) { broken = true; starting = null; ok(null); } else stop('the measuring stopped'); };
    try {
      const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), late = setTimeout(() => { w.terminate(); fail(); }, 8000);
      w.onerror = (e) => { e.preventDefault?.(); clearTimeout(late); fail(); };
      w.onmessage = ({ data }) => { if (data.ready) { clearTimeout(late); worker = w; ok(w); return; } const p = waiting.get(data.id); waiting.delete(data.id); if (p) data.error ? p.no(new Error(data.error)) : p.ok(data.data); };
    } catch { fail(); }
  }));
}
export async function inSlices(samples, rate) {
  const g = steps(samples, rate); for (;;) { const t = performance.now(); do { const r = g.next(); if (r.done) return r.value; } while (performance.now() - t < 8); await new Promise((r) => setTimeout(r, 0)); }
}
export async function listen(samples, rate) {
  clearTimeout(idle); const w = await start(); if (!w) return inSlices(samples, rate);
  try { const id = ++seq; return await new Promise((ok, no) => { waiting.set(id, { ok, no }); w.postMessage({ id, samples, rate }, [samples.buffer]); }); }
  finally { if (!waiting.size) { clearTimeout(idle); idle = setTimeout(() => { if (!waiting.size) stop(''); }, 15000); } }      // an idle worker keeps its memory: let it go
}
