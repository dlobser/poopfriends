// The AudioContext and the mixing desk of the effects. (The song does not come through here as a rule: song.js.)
//   effects -> fx --------------> limiter -> ceiling -> fx volume -> out -> speakers
//               `-> room (reverb) -^                      song (only if it has to be routed) -> speakers
// A cut-down copy of the Studio's desk. A song is playing: few voices at once, each family of sounds has a limit, and a crowd of the same
// kind gets softer as it grows.
import { clamp } from './dsp.js';
const MAX_VOICES = 16, CEILING = .62, TOP = .8, REST = 60;
/** each place answers in its own way: seconds, brightness, how much of it */
const TILES = [.75, .75, .2], ROOM = [.45, .5, .12], OPEN = [.28, .25, .05], HALL = [1.1, .45, .16];
const ROOMS = { club: ROOM, arena: [1.8, .4, .2], stage: HALL, tokyo: OPEN, bathroom: TILES, kitchen: [.4, .55, .13], garden: OPEN, sewer: [1.7, .4, .28], forest: OPEN, cave: [1.7, .6, .26], space: [.2, .3, .03] };
/** how many of a family may sound at once */
export const FAMILY = { big: 5, wet: 5, air: 3, feet: 2, throat: 2, people: 3, other: 5 };
export const taper = (v) => Math.pow(v, 1.5);
const bend = (top, from) => { const n = 4097, c = new Float32Array(n), k = top * from, room = top - k; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = a <= k ? x : Math.sign(x) * (k + room * Math.tanh((a - k) / room)); } return c; };

export function createEngine(vol, { context = null, busy = () => false } = {}) {
  let ctx = null, dead = false, N = null, room = null, meter = null, woken = false, lastPlay = -9; const voices = [], stats = { played: 0, dropped: 0, stolen: 0, most: 0, startMs: 0 };
  const G = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  function impulse([secs, bright]) {
    const sr = ctx.sampleRate, n = Math.ceil(secs * sr), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), pre = Math.round((.007 + .004 * c) * sr); let lp = 0, hp = 0, a = bright; const fall = Math.exp(-6.9 / n), dull = Math.exp(Math.log(.3) / n); let e = 1; for (let i = pre; i < n; i++) { const u = (i - pre) / sr; lp += ((Math.random() * 2 - 1) * e * Math.min(1, u / .012) - lp) * a; hp += (lp - hp) * .012; d[i] = (lp - hp) * Math.min(1, (n - i) / (.05 * sr)); e *= fall; a *= dull; } }
    return b;
  }
  const wake = () => { if (woken && ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); };
  function boot() {
    if (ctx) return true; if (dead) return false;
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!context && !AC) { dead = true; return false; } ctx = context || new AC({ latencyHint: 'interactive' });
      N = { fx: G(1), send: G(0), conv: ctx.createConvolver(), fxVol: G(taper(vol.fx) * TOP), out: G(1), song: G(1) };
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .14; const trim = G(1 / 1.546), top = ctx.createWaveShaper(); top.curve = bend(CEILING, .7);      // (the browser's limiter adds a gain of 1.546 of its own at this setting: measured)
      N.fx.connect(lim); N.fx.connect(N.send); N.send.connect(N.conv); N.conv.connect(lim); lim.connect(trim); trim.connect(top); top.connect(N.fxVol); N.fxVol.connect(N.out); N.out.connect(ctx.destination); N.song.connect(ctx.destination);
      // It goes on in a hidden window (the stage may be in front of this one). After a minute of nothing at all in a hidden one it sleeps, for a phone in a pocket.
      if (!context) { meter = ctx.createAnalyser(); meter.fftSize = 1024; N.out.connect(meter); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); }); setInterval(() => { if (document.hidden && ctx.state === 'running' && !busy() && !voices.length && ctx.currentTime - lastPlay > REST) ctx.suspend().catch(() => {}); }, 10000); }
      place('club'); return true;
    } catch (e) { console.warn('sound: off (' + (e && e.message || e) + ')'); dead = true; ctx = null; return false; }
  }
  /** a new room: the old echo is faded out before the new one is hung in its place, so there is nothing to hear of the change */
  function place(name) {
    if (!ctx || !Object.hasOwn(ROOMS, name) || room === name) return; const first = !room; room = name; const wet = ROOMS[name][2], g = N.send.gain, t = ctx.currentTime;
    const hang = () => { if (room !== name) return; N.conv.buffer = impulse(ROOMS[name]); g.setTargetAtTime(wet * 2, ctx.currentTime + .01, .1); };
    if (first || context || (!voices.length && t - lastPlay > 3)) { N.conv.buffer = impulse(ROOMS[name]); g.cancelScheduledValues(t); g.value = wet * 2; } else { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .05); setTimeout(hang, 2200); }
  }
  function done(v) { const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); try { v.s.disconnect(); v.g.disconnect(); v.p && v.p.disconnect(); } catch { /* gone */ } }
  function fade(v, tc) { const i = voices.indexOf(v); if (i < 0) return; voices.splice(i, 1); const t = ctx.currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tc); try { v.s.stop(Math.max(t, v.start) + tc * 9); } catch { /* over */ } }
  /** who gives way: the least important, then the one nearest its end. One that has only just begun is not cut for its equal. */
  function yielding(list, prio) { const t = ctx.currentTime; let best = null; for (const v of list) { if (v.prio > prio || (v.prio === prio && (t - v.start) / (v.end - v.start) < .5)) continue; if (!best || v.prio < best.prio || (v.prio === best.prio && v.end < best.end)) best = v; } if (!best) return false; fade(best, .02); stats.stolen++; return true; }
  return {
    boot, place, stats, voices, wake, fade, get ctx() { return ctx; }, get nodes() { return N; }, get dead() { return dead; }, get room() { return room; },
    get live() { return !!ctx && (!!context || ctx.state === 'running'); },
    unlock() { if (!boot() || context) return; woken = true; wake(); },
    /** o: { name, family, gain, rate, pan, prio, delay, most } */
    play(buffer, o) {
      const same = voices.filter((v) => v.name === o.name), kin = voices.filter((v) => v.family === o.family);
      if ((same.length >= (o.most || 4) && !yielding(same, o.prio)) || (kin.length >= (FAMILY[o.family] || 5) && !yielding(kin, o.prio)) || (voices.length >= MAX_VOICES && !yielding(voices, o.prio))) { stats.dropped++; return null; }
      const t = ctx.currentTime + (o.delay || 0), s = ctx.createBufferSource(), g = G(o.gain / Math.sqrt(1 + .45 * Math.max(0, kin.length - 1))), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, v = { s, g, p, name: o.name, family: o.family, prio: o.prio, start: t, end: t + buffer.duration / o.rate };
      s.buffer = buffer; s.playbackRate.value = o.rate; s.connect(g); if (p) { p.pan.value = clamp(o.pan, -1, 1); g.connect(p); p.connect(N.fx); } else g.connect(N.fx); s.onended = () => done(v); s.start(t); lastPlay = v.end; voices.push(v); stats.played++; stats.most = Math.max(stats.most, voices.length); return v;
    },
    volume() { if (N) N.fxVol.gain.setTargetAtTime(taper(vol.fx) * TOP, ctx.currentTime, .025); },
    get level() { if (!meter) return 0; const b = new Float32Array(1024); meter.getFloatTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); return m; },
  };
}
