// The AudioContext and the mixing desk.
//   voices -> fx --------------------------> limiter -> ceiling -> fx volume -> master limiter -> ceiling -> out
//   engines, tyres, stalls -> bed -^  `-> room (reverb) -^            band -> duck -> hush (pause) -> music volume -^
// The effects have a limiter of their own, so a hit never pumps the music; the bed stands under them and never gets an echo.
// light (a phone): fewer voices at once and no room. From Bowl Patrol's desk (poopatrol/js/audio/engine.js).
// HEAT: the context is suspended while the page is hidden, and whenever nobody has anything to play (rest(), asked for by index.js).
import { clamp } from './dsp.js';
const CEILING = .62;
/** a tiled restroom: seconds, brightness, how much of it */
const ROOMS = { room: [.8, .78, .17] };
const taper = (v) => Math.pow(v, 1.5);
const bend = (top, from) => { const n = 4097, c = new Float32Array(n), k = top * from, room = top - k; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = a <= k ? x : Math.sign(x) * (k + room * Math.tanh((a - k) / room)); } return c; };

export function createEngine(vol, { context = null, light = false } = {}) {
  const MAX_VOICES = light ? 14 : 24;
  let ctx = null, dead = false, N = null, room = null, meter = null, woken = false, resting = false; const voices = [], holds = new Set(), stats = { played: 0, dropped: 0, stolen: 0, most: 0 };
  const G = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  /** a limiter. The browser adds gain of its own accord: 1.546 and 1.280 for the two settings below (measured); the trims take it off again */
  function limiter(threshold, knee, ratio, attack, release) {
    const c = ctx.createDynamicsCompressor(); c.threshold.value = threshold; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = attack; c.release.value = release; return c;
  }
  function impulse([secs, bright]) {
    const sr = ctx.sampleRate, n = Math.ceil(secs * sr), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), pre = Math.round((.007 + .004 * c) * sr); let lp = 0, hp = 0, a = bright; const fall = Math.exp(-6.9 / n), dull = Math.exp(Math.log(.3) / n); let e = 1; for (let i = pre; i < n; i++) { const u = (i - pre) / sr; lp += ((Math.random() * 2 - 1) * e * Math.min(1, u / .012) - lp) * a; hp += (lp - hp) * .012; d[i] = (lp - hp) * Math.min(1, (n - i) / (.05 * sr)); e *= fall; a *= dull; } }
    return b;
  }
  function boot() {
    if (ctx) return true; if (dead) return false;
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!context && !AC) { dead = true; return false; } ctx = context || new AC({ latencyHint: 'interactive' });
      N = { fx: G(1), bed: G(1), send: G(0), conv: ctx.createConvolver(), fxVol: G(taper(vol.fx)), mus: G(1), hush: G(1), musVol: G(taper(vol.music)), sum: G(1), out: G(1) };
      const lim = limiter(-9, 6, 12, .003, .14), trim = G(1 / 1.546), top = ctx.createWaveShaper(); top.curve = bend(CEILING, .7); N.trim = trim;
      const last = limiter(-5, 4, 20, .003, .12), untrim = G(1 / 1.28), clip = ctx.createWaveShaper(); clip.curve = bend(.9, .8); N.untrim = untrim;
      N.fx.connect(lim); N.bed.connect(lim); if (!light) { N.fx.connect(N.send); N.send.connect(N.conv); N.conv.connect(lim); } lim.connect(trim); trim.connect(top); top.connect(N.fxVol); N.fxVol.connect(N.sum);
      N.mus.connect(N.hush); N.hush.connect(N.musVol); N.musVol.connect(N.sum); N.sum.connect(last); last.connect(untrim); untrim.connect(clip); clip.connect(N.out); N.out.connect(ctx.destination);
      if (!context) { meter = ctx.createAnalyser(); meter.fftSize = 1024; N.out.connect(meter); document.addEventListener('visibilitychange', () => { if (woken) { if (document.hidden) ctx.suspend().catch(() => {}); else if (!resting) ctx.resume().catch(() => {}); } }); }
      if (!light) place('room'); return true;
    } catch (e) { console.warn('sound: off (' + (e && e.message || e) + ')'); dead = true; ctx = null; return false; }
  }
  /** a new place: the old echo is faded out before the new one is hung in its place, so there is nothing to hear of the change */
  function place(name) {
    if (!ctx || !ROOMS[name] || room === name) return; const first = !room; room = name; const [, , wet] = ROOMS[name], g = N.send.gain, t = ctx.currentTime;
    const hang = () => { if (room !== name) return; N.conv.buffer = impulse(ROOMS[name]); g.setTargetAtTime(wet * 2, ctx.currentTime + .01, .1); };
    if (first || context) { N.conv.buffer = impulse(ROOMS[name]); g.cancelScheduledValues(t); g.value = wet * 2; } else { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .05); setTimeout(hang, 2200); }
  }
  function done(v) { const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); try { v.s.disconnect(); v.g.disconnect(); v.p && v.p.disconnect(); } catch { /* gone */ } }
  function steal(prio) {
    let best = null; for (const v of voices) if (!best || v.prio < best.prio || (v.prio === best.prio && v.end < best.end)) best = v; if (!best || best.prio > prio) return false;
    const t = ctx.currentTime; voices.splice(voices.indexOf(best), 1); best.g.gain.cancelScheduledValues(t); best.g.gain.setTargetAtTime(0, t, .012); try { best.s.stop(t + .12); } catch { /* over */ } stats.stolen++; return true;       // stolen, but still through an envelope
  }
  const pan = (x) => { if (!ctx.createStereoPanner) return null; const p = ctx.createStereoPanner(); p.pan.value = clamp(x, -1, 1); return p; };
  return {
    boot, place, stats, voices, holds, light, panner: pan, offline: !!context, get ctx() { return ctx; }, get nodes() { return N; }, get dead() { return dead; },
    get live() { return !!ctx && (!!context || (ctx.state === 'running' && !document.hidden)); },
    unlock() { if (!boot() || context) return; woken = true; resting = false; if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); },
    /** the same without a press: only once there has been one */
    wake() { if (woken) this.unlock(); },
    /** nothing to play: the whole desk sleeps until unlock() */
    rest() { if (!ctx || context || resting) return true; if (voices.length) return false; resting = true; if (ctx.state === 'running') ctx.suspend().catch(() => {}); return true; },
    /** the music and the engines go quiet (the game is paused), or come back */
    hush(on) { if (N) N.bed.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, .05); if (N) N.hush.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, on ? .06 : .15); },
    /** a loop that somebody turns up and down: { bus: 'bed' | 'fx' }. -> { set(gain, rate, pan, tau), stop(tau) }. It begins at nothing. */
    hold(buffer, { rate = 1, pan: x = 0, bus = 'bed' } = {}) {
      const s = ctx.createBufferSource(), g = G(0), p = pan(x), h = { gone: false }; s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; s.connect(g); if (p) { g.connect(p); p.connect(N[bus]); } else g.connect(N[bus]); s.start(ctx.currentTime); holds.add(h);
      s.onended = () => { holds.delete(h); try { s.disconnect(); g.disconnect(); p && p.disconnect(); } catch { /* gone */ } };
      h.set = (gain, r2, x2, tau = .05) => { if (h.gone) return; const t = ctx.currentTime; g.gain.setTargetAtTime(gain, t, tau); if (r2) s.playbackRate.setTargetAtTime(r2, t, tau); if (p && x2 != null) p.pan.setTargetAtTime(clamp(x2, -1, 1), t, tau); };
      h.stop = (tau = .03) => { if (h.gone) return; h.gone = true; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, tau); try { s.stop(t + tau * 9); } catch { /* over */ } }; return h;
    },
    /** o: { name, gain, rate, pan, prio, delay } */
    play(buffer, o) {
      let same = 0; for (const v of voices) if (v.name === o.name) same++;
      if (same >= (o.most || 4) || (voices.length >= MAX_VOICES && !steal(o.prio))) { stats.dropped++; return null; }
      const s = ctx.createBufferSource(), g = G(o.gain), p = pan(o.pan), t = ctx.currentTime + (o.delay || 0), v = { s, g, p, name: o.name, prio: o.prio, end: t + buffer.duration / o.rate };
      s.buffer = buffer; s.playbackRate.value = o.rate; s.connect(g); if (p) { g.connect(p); p.connect(N.fx); } else g.connect(N.fx); s.onended = () => done(v); s.start(t); voices.push(v); stats.played++; stats.most = Math.max(stats.most, voices.length); return v;
    },
    volume(k) { if (N) (k === 'music' ? N.musVol : N.fxVol).gain.setTargetAtTime(taper(vol[k]), ctx.currentTime, .025); },
    /** the band makes room for a moment */
    duck(to, secs) { if (!N) return; const g = N.mus.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .06); g.setTargetAtTime(1, t + secs, .35); },
    get level() { if (!meter) return 0; const b = new Float32Array(1024); meter.getFloatTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); return m; },
  };
}
