// The AudioContext, the mixing desk and the one-shot voices.
//
//   voices/loops -> category bus -> sum -> highpass/lowpass -> glue -> limiter -> ceiling -> sfx volume -\
//   battle cries -> cry bus -> highpass -> their own limiter -> ceiling -> sfx volume (so nothing pumps them)
//   music module -> musicBus --------------------------------------------------------------------------> master
//   master -> safety limiter -> soft clip -> volume/mute -> analyser -> speakers
//
// The effects have their own limiter, so a loud fart never pumps the music. Their ceiling is a curve that
// cannot output more than 0.4: effects never leave louder than -8 dBFS. The safety limiter only does
// something when both are loud at once.
import { clamp } from './dsp.js';

export const MAX_VOICES = 24;
/** sim landings may never hold more voices than this, however much is raining down */
const MAX_CHATTER = 9;
/** what each category gets in the mix */
const BUS = { fart: 0.95, voice: 0.72, wet: 0.8, dry: 0.6, room: 0.85, ui: 0.55, move: 0.4 };
const CRY = 0.9, CRY_CEILING = 0.36;
const CEILING = 0.4;

/** straight up to `bend` of the ceiling, then bends over and never crosses it */
function ceilingCurve(ceiling, bend) {
  const n = 4097, c = new Float32Array(n), knee = ceiling * bend, room = ceiling - knee;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    c[i] = a <= knee ? x : Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
  }
  return c;
}

export function createEngine(store) {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  let ctx = null, dead = !Ctor, out = null, sfx = null, musicBus = null, meter = null, meterBuf = null;
  let level = 0, levelAt = 0, stalledSince = 0;
  const bus = {};
  const voices = [];
  const onStart = [];

  const hidden = () => typeof document !== 'undefined' && document.hidden;
  const target = () => (store.state.audio.muted ? 0 : clamp(+store.state.audio.volume || 0, 0, 1) ** 1.4);
  const sfxTarget = () => clamp(+(store.state.audio.sfx ?? 1) || 0, 0, 1);

  function compressor(threshold, knee, ratio, attack, release) {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = threshold; c.knee.value = knee; c.ratio.value = ratio;
    c.attack.value = attack; c.release.value = release;
    return c;
  }

  function build() {
    const sum = ctx.createGain(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), trim = ctx.createGain(), top = ctx.createWaveShaper();
    // nothing a laptop could play is below 65 Hz, and nothing up at 8 kHz is funny
    hp.type = 'highpass'; hp.frequency.value = 65; hp.Q.value = -3;
    lp.type = 'lowpass'; lp.frequency.value = 7800; lp.Q.value = -3;
    const glue = compressor(-20, 12, 3, 0.006, 0.18), limit = compressor(-9, 3, 18, 0.002, 0.09);
    // both compressors add their own make-up gain (the standard says how much); this takes it back
    trim.gain.value = 0.48;
    top.curve = ceilingCurve(CEILING, 0.6);
    sfx = ctx.createGain(); sfx.gain.value = sfxTarget();
    sum.connect(hp); hp.connect(lp); lp.connect(glue); glue.connect(limit); limit.connect(trim); trim.connect(top); top.connect(sfx);

    // the cries: two at once stay two. The compressor's own make-up gain (about 4 dB) is taken back by the trim
    const chp = ctx.createBiquadFilter(), clim = compressor(-15, 8, 5, 0.004, 0.14), ctrim = ctx.createGain(), ctop = ctx.createWaveShaper();
    chp.type = 'highpass'; chp.frequency.value = 130; chp.Q.value = -3; ctrim.gain.value = 0.62; ctop.curve = ceilingCurve(CRY_CEILING, 0.6);
    bus.cry = ctx.createGain(); bus.cry.gain.value = CRY; bus.cry.connect(chp); chp.connect(clim); clim.connect(ctrim); ctrim.connect(ctop); ctop.connect(sfx);

    const master = ctx.createGain(), safe = compressor(-4, 2, 20, 0.003, 0.12), untrim = ctx.createGain(), clip = ctx.createWaveShaper();
    musicBus = ctx.createGain();
    // same story: the limiter's make-up for these settings is 1.7 dB
    untrim.gain.value = 0.82;
    clip.curve = ceilingCurve(0.92, 0.85);
    out = ctx.createGain();
    out.gain.value = 0;
    out.gain.setValueAtTime(0, ctx.currentTime);
    out.gain.setTargetAtTime(target(), ctx.currentTime, 0.015);
    meter = ctx.createAnalyser(); meter.fftSize = 512;
    meterBuf = new Uint8Array(meter.fftSize);
    sfx.connect(master); musicBus.connect(master);
    master.connect(safe); safe.connect(untrim); untrim.connect(clip); clip.connect(out);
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
    if (!ctx) return;
    out.gain.setTargetAtTime(target(), ctx.currentTime, 0.02);
    sfx.gain.setTargetAtTime(sfxTarget(), ctx.currentTime, 0.02);
  });

  /** Is it worth making a sound now? A context that will not run must not collect voices. */
  function ready() {
    if (!ctx || hidden() || store.state.audio.muted || sfxTarget() < 0.001) return false;      // (with Effects turned off nothing is made at all)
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

  /** Play a buffer once. o: {bus, gain, rate, pan, panTo, prio, delay, chatter} */
  function play(buffer, o) {
    if (o.chatter) {
      let n = 0;
      for (const v of voices) if (v.chatter) n++;
      if (n >= MAX_CHATTER) return null;
    }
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
    const v = { src, gain, pan, prio: o.prio, chatter: !!o.chatter, end: t + dur, done: false };
    src.onended = () => finish(v);
    src.start(t);
    voices.push(v);
    return v;
  }

  /** everything short that is sounding, out in a blink: the game is paused */
  function hush() { if (!ctx) return; const t = ctx.currentTime; for (const v of voices) try { v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, 0.01); v.src.stop(t + 0.08); } catch { /* it was over */ } }
  /** the farts and splats step back for s seconds while somebody shouts */
  function under(s) { if (!ctx) return; const t = ctx.currentTime; for (const k of ['fart', 'wet', 'voice']) { const g = bus[k].gain; g.cancelScheduledValues(t); g.setTargetAtTime(BUS[k] * 0.6, t, 0.02); g.setTargetAtTime(BUS[k], t + s, 0.1); } }

  return {
    unlock, play, ready, panner, bus, onStart, hush, under,
    get ctx() { return ctx; },
    get voices() { return voices.length; },
    get muted() { return store.state.audio.muted; },
    get musicBus() { return musicBus; },
    get level() {
      if (!ctx || ctx.state !== 'running') return 0;
      const now = ctx.currentTime, dt = now - levelAt;
      if (dt < 0.008) return level;
      levelAt = now;
      meter.getByteTimeDomainData(meterBuf);
      let m = 0;
      for (let i = 0; i < meterBuf.length; i++) { const a = Math.abs(meterBuf[i] - 128); if (a > m) m = a; }
      const v = Math.min(1, m / 128 / 0.6);
      level = v > level ? v : level + (v - level) * (1 - Math.exp(-dt / 0.12)); // up at once, down gently
      return level;
    },
  };
}
