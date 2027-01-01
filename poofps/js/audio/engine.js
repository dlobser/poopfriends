// The AudioContext and the mixing desk. From Poop Dig (poodig/js/audio/engine.js). Changed: a tiled room, a place for every voice (dull with distance), families of sounds with a limit each.
//   voices -> (dull) -> gain -> pan -> fx -------------> limiter -> ceiling -> fx volume -> master limiter -> ceiling -> out
//                                       `-> room -^        decks (band.js) -> duck -> hush (pause) -> music volume -^
// The effects have a limiter of their own, so a hit never pumps the music. Nothing here loops. light (a phone): fewer voices and no room.
// HEAT: the context is suspended while the page is hidden, and whenever nobody has anything to play (rest()).
import { clamp } from './dsp.js';
const CEILING = .64;
/** a tiled room, quite small: seconds, brightness, how much of it */
const ROOM = [.75, .62, .13];
const taper = (v) => Math.pow(v, 1.5);
const bend = (top, from) => { const n = 4097, c = new Float32Array(n), k = top * from, room = top - k; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = a <= k ? x : Math.sign(x) * (k + room * Math.tanh((a - k) / room)); } return c; };

export function createEngine(vol, { context = null, light = false } = {}) {
  const MAX_VOICES = light ? 14 : 26;
  let ctx = null, dead = false, N = null, meter = null, woken = false, resting = false, closed = false; const voices = [], late = [], stats = { played: 0, dropped: 0, stolen: 0, most: 0 };
  const G = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  /** the browser adds gain of its own accord: 1.546 and 1.280 for the two settings below (measured for Poop Dig); the trims take it off again */
  function limiter(threshold, knee, ratio, attack, release) { const c = ctx.createDynamicsCompressor(); c.threshold.value = threshold; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = attack; c.release.value = release; return c; }
  function impulse([secs, bright]) {
    const sr = ctx.sampleRate, n = Math.ceil(secs * sr), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), pre = Math.round((.006 + .005 * c) * sr); let lp = 0, hp = 0, a = bright, e = 1; const fall = Math.exp(-6.9 / n), dull = Math.exp(Math.log(.3) / n); for (let i = pre; i < n; i++) { const u = (i - pre) / sr; lp += ((Math.random() * 2 - 1) * e * Math.min(1, u / .01) - lp) * a; hp += (lp - hp) * .012; d[i] = (lp - hp) * Math.min(1, (n - i) / (.05 * sr)); e *= fall; a *= dull; } }
    return b;
  }
  const seen = () => { if (!woken || closed) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (!resting) ctx.resume().catch(() => {}); };
  function boot() {
    if (ctx) return true; if (dead) return false;
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!context && !AC) { dead = true; return false; } ctx = context || new AC({ latencyHint: 'interactive' });
      N = { fx: G(1), fxVol: G(taper(vol.fx)), mus: G(1), hush: G(1), musVol: G(taper(vol.music)), sum: G(1), out: G(1) };
      const lim = limiter(-9, 6, 12, .003, .14), trim = G(1 / 1.546), top = ctx.createWaveShaper(); top.curve = bend(CEILING, .7);
      const last = limiter(-5, 4, 20, .003, .12), untrim = G(1 / 1.28), clip = ctx.createWaveShaper(); clip.curve = bend(.9, .8);
      N.fx.connect(lim); if (!light) { const send = G(ROOM[2] * 2), conv = ctx.createConvolver(); conv.buffer = impulse(ROOM); N.fx.connect(send); send.connect(conv); conv.connect(lim); } lim.connect(trim); trim.connect(top); top.connect(N.fxVol); N.fxVol.connect(N.sum);
      N.mus.connect(N.hush); N.hush.connect(N.musVol); N.musVol.connect(N.sum); N.sum.connect(last); last.connect(untrim); untrim.connect(clip); clip.connect(N.out); N.out.connect(ctx.destination);
      if (!context) { meter = ctx.createAnalyser(); meter.fftSize = 1024; N.out.connect(meter); document.addEventListener('visibilitychange', seen); } return true;
    } catch (e) { console.warn('sound: off (' + (e && e.message || e) + ')'); dead = true; ctx = null; return false; }
  }
  function done(v) { const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); for (const n of v.nodes) try { n.disconnect(); } catch { /* gone */ } }
  /** a voice is taken away, but still through an envelope */
  function drop(v) { const t = ctx.currentTime, i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .012); try { v.s.stop(t + .12); } catch { /* over */ } stats.stolen++; }
  const weakest = (list) => { let b = null; for (const v of list) if (!b || v.prio < b.prio || (v.prio === b.prio && v.loud < b.loud)) b = v; return b; };
  return {
    boot, stats, voices, light, offline: !!context, get ctx() { return ctx; }, get nodes() { return N; }, get dead() { return dead; }, get woken() { return woken; },
    get live() { return !!ctx && !closed && (!!context || (ctx.state === 'running' && !document.hidden)); },
    panner(x) { if (!ctx.createStereoPanner) return null; const p = ctx.createStereoPanner(); p.pan.value = clamp(x, -1, 1); return p; },
    /** from a press. Resolves into `then` when it is awake */
    unlock(then) { if (closed || !boot() || context) { if (context && then) then(); return; } woken = true; resting = false; if (ctx.state !== 'running' && !document.hidden) ctx.resume().then(() => { const t = performance.now(); for (const [at, f] of late.splice(0)) if (t - at < 500) f(); if (then) then(); }).catch(() => {}); else if (then) then(); },
    wake() { if (woken) this.unlock(); },
    /** nothing to play: the whole desk sleeps until unlock() or wake() */
    rest() { if (!ctx || context || resting) return true; if (voices.length) return false; resting = true; if (ctx.state === 'running') ctx.suspend().catch(() => {}); return true; },
    hush(on) { if (N) N.hush.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, on ? .04 : .06); },
    /** f as soon as the desk is awake, if that is within half a second: the press that wakes it is heard too */
    soon(f) { if (this.live) f(); else if (ctx && woken && !dead) late.push([performance.now(), f]); },
    /** o: { name, family, most (of that family at once), gain, rate, pan, prio, delay, dull (Hz, or 0: as it is) } */
    play(buffer, o) {
      const kin = voices.filter((v) => v.family === o.family); if (kin.length >= o.most) { const w = weakest(kin); if (w.prio > o.prio || w.loud > o.gain * 1.25) { stats.dropped++; return null; } drop(w); }
      if (voices.length >= MAX_VOICES) { const w = weakest(voices); if (w.prio > o.prio || (w.prio === o.prio && w.loud > o.gain)) { stats.dropped++; return null; } drop(w); }
      const s = ctx.createBufferSource(), g = G(o.gain), p = this.panner(o.pan), t = ctx.currentTime + (o.delay || 0), nodes = [s, g]; s.buffer = buffer; s.playbackRate.value = o.rate; let end = s;
      if (o.dull) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.dull; q.Q.value = .5; s.connect(q); end = q; nodes.push(q); } end.connect(g); if (p) { g.connect(p); p.connect(N.fx); nodes.push(p); } else g.connect(N.fx);
      const v = { s, g, nodes, name: o.name, family: o.family, prio: o.prio, loud: o.gain }; s.onended = () => done(v); s.start(t); voices.push(v); stats.played++; stats.most = Math.max(stats.most, voices.length); return v;
    },
    volume(k) { if (N) (k === 'music' ? N.musVol : N.fxVol).gain.setTargetAtTime(taper(vol[k]), ctx.currentTime, .025); },
    /** the band makes room for a moment */
    duck(to, secs) { if (!N) return; const g = N.mus.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .05); g.setTargetAtTime(1, t + secs, .3); },
    get level() { if (!meter) return 0; const b = new Float32Array(1024); meter.getFloatTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); return m; },
    close() { closed = true; if (!context) document.removeEventListener('visibilitychange', seen); if (ctx && !context && ctx.close) ctx.close().catch(() => {}); },
  };
}
