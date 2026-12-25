// The AudioContext, the mixing desk and the one-shot voices.
//
//   voices/loops -> category bus -> sum -> highpass -> glue compressor -> limiter -> ceiling -> volume -> analyser -> speakers
//                                                                                                  \-> recorder
// The ceiling is a curve that cannot output more than 0.5, so nothing ever leaves louder than -6 dBFS.
import { clamp } from './dsp.js';

export const MAX_VOICES = 24;
/** what each category gets in the mix */
const BUS = { fart: 0.95, wet: 0.8, dry: 0.6, room: 0.85, ui: 0.6, loop: 0.8, fly: 0.5 };
const CEILING = 0.5;

/** straight up to 60% of the ceiling, then bends over and never crosses it */
function ceilingCurve() {
  const n = 4097, c = new Float32Array(n), knee = CEILING * 0.6, room = CEILING - knee;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    c[i] = a <= knee ? x : Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
  }
  return c;
}

export function createEngine(store) {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  let ctx = null, dead = !Ctor, out = null, meter = null, meterBuf = null, dest = null;
  let level = 0, levelAt = 0, stalledSince = 0;
  const bus = {};
  const voices = [];
  const onStart = [];

  const hidden = () => typeof document !== 'undefined' && document.hidden;
  const target = () => (store.state.audio.muted ? 0 : clamp(+store.state.audio.volume || 0, 0, 1) ** 1.4);

  function compressor(threshold, knee, ratio, attack, release) {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = threshold; c.knee.value = knee; c.ratio.value = ratio;
    c.attack.value = attack; c.release.value = release;
    return c;
  }

  function build() {
    const sum = ctx.createGain(), hp = ctx.createBiquadFilter(), trim = ctx.createGain(), top = ctx.createWaveShaper();
    hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = 0.6;
    const glue = compressor(-20, 12, 3, 0.006, 0.18), limit = compressor(-9, 3, 18, 0.002, 0.09);
    // both compressors add their own make-up gain (the standard says how much); this takes it back
    trim.gain.value = 0.58;
    top.curve = ceilingCurve();
    out = ctx.createGain();
    out.gain.value = 0;
    out.gain.setValueAtTime(0, ctx.currentTime);
    out.gain.setTargetAtTime(target(), ctx.currentTime, 0.015);
    meter = ctx.createAnalyser(); meter.fftSize = 512;
    meterBuf = new Uint8Array(meter.fftSize);
    sum.connect(hp); hp.connect(glue); glue.connect(limit); limit.connect(trim); trim.connect(top); top.connect(out);
    out.connect(meter); meter.connect(ctx.destination); // in line: Safari leaves a dangling analyser asleep
    for (const k of Object.keys(BUS)) { bus[k] = ctx.createGain(); bus[k].gain.value = BUS[k]; bus[k].connect(sum); }
  }

  function resume() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* needs a touch: the next one will do */ }
  }

  function unlock() {
    if (dead) return false;
    if (!ctx) {
      try {
        ctx = new Ctor({ latencyHint: 'interactive' });
        build();
      } catch (err) {
        console.warn('[audio] no sound here:', err);
        dead = true; ctx = null;
        return false;
      }
      resume();
      // older iOS only wakes when something is actually played inside the touch
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination); s.start(0);
      s.onended = () => s.disconnect();
      for (const fn of onStart) fn();
    } else resume();
    return true;
  }

  function onVisibility() {
    if (!ctx) return;
    if (hidden()) { try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch { /* fine */ } } else resume();
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);

  store.on('audio', () => {
    if (ctx) out.gain.setTargetAtTime(target(), ctx.currentTime, 0.02);
  });

  /** Is it worth making a sound now? A context that will not run must not collect voices. */
  function ready() {
    if (!ctx || hidden()) return false;
    if (ctx.state === 'running') { stalledSince = 0; return true; }
    const now = Date.now();
    if (!stalledSince) stalledSince = now;
    return now - stalledSince < 600;
  }

  function panner(p) {
    if (!ctx.createStereoPanner) return null;
    const n = ctx.createStereoPanner();
    n.pan.value = p;
    return n;
  }

  function finish(v) {
    if (v.done) return;
    v.done = true;
    const i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
    v.src.onended = null;
    v.src.disconnect(); v.gain.disconnect(); if (v.pan) v.pan.disconnect();
  }

  function steal(prio) {
    // the least important, then the one closest to being over
    let best = null;
    for (const v of voices) if (!best || v.prio < best.prio || (v.prio === best.prio && v.end < best.end)) best = v;
    if (!best || best.prio > prio) return false;
    const t = ctx.currentTime;
    voices.splice(voices.indexOf(best), 1);
    try {
      best.gain.gain.cancelScheduledValues(t);
      best.gain.gain.setTargetAtTime(0, t, 0.004);
      best.src.stop(t + 0.03); // its onended still cleans up
    } catch { finish(best); }
    return true;
  }

  /** Play a buffer once. o: {bus, gain, rate, pan, panTo, prio, delay} */
  function play(buffer, o) {
    if (voices.length >= MAX_VOICES && !steal(o.prio)) return null;
    const src = ctx.createBufferSource(), gain = ctx.createGain(), pan = panner(clamp(o.pan, -1, 1));
    const t = ctx.currentTime + (o.delay || 0), rate = clamp(o.rate, 0.2, 5), dur = buffer.duration / rate;
    src.buffer = buffer;
    src.playbackRate.value = rate;
    gain.gain.value = o.gain;
    src.connect(gain);
    if (pan) {
      gain.connect(pan); pan.connect(bus[o.bus]);
      if (o.panTo != null) { pan.pan.setValueAtTime(pan.pan.value, t); pan.pan.linearRampToValueAtTime(clamp(o.panTo, -1, 1), t + dur); }
    } else gain.connect(bus[o.bus]);
    const v = { src, gain, pan, prio: o.prio, end: t + dur, done: false };
    src.onended = () => finish(v);
    src.start(t);
    voices.push(v);
    return v;
  }

  return {
    unlock, play, ready, panner, bus, onStart,
    get ctx() { return ctx; },
    get voices() { return voices.length; },
    get muted() { return store.state.audio.muted; },
    stream() {
      if (!ctx || !ctx.createMediaStreamDestination) return null;
      if (!dest) { dest = ctx.createMediaStreamDestination(); out.connect(dest); }
      return dest.stream;
    },
    get level() {
      if (!ctx || ctx.state !== 'running') return 0;
      const now = ctx.currentTime, dt = now - levelAt;
      if (dt < 0.008) return level;
      levelAt = now;
      meter.getByteTimeDomainData(meterBuf);
      let m = 0;
      for (let i = 0; i < meterBuf.length; i++) { const a = Math.abs(meterBuf[i] - 128); if (a > m) m = a; }
      const v = Math.min(1, m / 128 / CEILING);
      level = v > level ? v : level + (v - level) * (1 - Math.exp(-dt / 0.12)); // up at once, down gently
      return level;
    },
  };
}
