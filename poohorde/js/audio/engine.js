// The AudioContext and the mixing desk.
//   the little sounds, held loops -> small (steps back for the big ones) -> fx -> limiter -> ceiling -> fx volume -> master limiter -> ceiling -> speakers
//   everything big ---------------------------------------------------------^  `-> room (reverb) -^                    ^
//   music -> duck -> music volume ------------------------------------------------------------------------------------'
// The effects have a limiter of their own, so a blast never pumps the music. A cut-down copy of the story studio's (poostudio/js/audio/engine.js).
import { clamp } from './dsp.js';
const MAX_VOICES = 36, CEILING = .62, LIFT = 1.5;       // LIFT: a little sound alone must be heard over the band; in a crowd index.js turns each of them down
/** each place answers in its own way: seconds, brightness, how much of it */
const ROOMS = { bathroom: [.8, .75, .17], kitchen: [.45, .55, .1], laundry: [.6, .4, .13], showroom: [1.5, .62, .2] };
const taper = (v) => Math.pow(v, 1.5);
const bend = (top, from) => { const n = 4097, c = new Float32Array(n), k = top * from, room = top - k; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = a <= k ? x : Math.sign(x) * (k + room * Math.tanh((a - k) / room)); } return c; };

export function createEngine(vol, { context = null } = {}) {
  let ctx = null, dead = false, N = null, room = null, meter = null, woken = false, lastPlay = -9; const voices = [], stats = { played: 0, dropped: 0, stolen: 0, most: 0 };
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
      N = { fx: G(1), small: G(1), lift: G(LIFT), send: G(0), conv: ctx.createConvolver(), fxVol: G(taper(vol.fx)), mus: G(1), musVol: G(taper(vol.music)), sum: G(1), out: G(1) };
      const lim = limiter(-9, 6, 12, .003, .14), trim = G(1 / 1.546), top = ctx.createWaveShaper(); top.curve = bend(CEILING, .7); N.trim = trim;
      const last = limiter(-5, 4, 20, .003, .12), untrim = G(1 / 1.28), clip = ctx.createWaveShaper(); clip.curve = bend(.9, .8); N.untrim = untrim;
      N.small.connect(N.lift); N.lift.connect(N.fx); N.fx.connect(lim); N.fx.connect(N.send); N.send.connect(N.conv); N.conv.connect(lim); lim.connect(trim); trim.connect(top); top.connect(N.fxVol); N.fxVol.connect(N.sum);
      N.mus.connect(N.musVol); N.musVol.connect(N.sum); N.sum.connect(last); last.connect(untrim); untrim.connect(clip); clip.connect(N.out); N.out.connect(ctx.destination);
      if (!context) { meter = ctx.createAnalyser(); meter.fftSize = 1024; N.out.connect(meter); document.addEventListener('visibilitychange', () => { if (woken) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); }); }
      place('bathroom'); return true;
    } catch (e) { console.warn('sound: off (' + (e && e.message || e) + ')'); dead = true; ctx = null; return false; }
  }
  /** a new room: the old echo is faded out before the new one is hung in its place, so there is nothing to hear of the change */
  function place(name) {
    if (!ctx || !ROOMS[name] || room === name) return; const first = !room; room = name; const [, , wet] = ROOMS[name], g = N.send.gain, t = ctx.currentTime;
    const hang = () => { if (room !== name) return; N.conv.buffer = impulse(ROOMS[name]); g.setTargetAtTime(wet * 2, ctx.currentTime + .01, .1); };
    if (first || context || (!voices.length && t - lastPlay > 3)) { N.conv.buffer = impulse(ROOMS[name]); g.cancelScheduledValues(t); g.value = wet * 2; } else { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .05); setTimeout(hang, 2200); }
  }
  function done(v) { const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); try { v.s.disconnect(); v.g.disconnect(); v.p && v.p.disconnect(); } catch { /* gone */ } }
  function steal(prio) {
    let best = null; for (const v of voices) if (!best || v.prio < best.prio || (v.prio === best.prio && v.end < best.end)) best = v; if (!best || best.prio > prio) return false;
    const t = ctx.currentTime; voices.splice(voices.indexOf(best), 1); best.g.gain.cancelScheduledValues(t); best.g.gain.setTargetAtTime(0, t, .012); try { best.s.stop(t + .12); } catch { /* over */ } stats.stolen++; return true;       // stolen, but still through an envelope
  }
  const pan = (x) => { if (!ctx.createStereoPanner) return null; const p = ctx.createStereoPanner(); p.pan.value = clamp(x, -1, 1); return p; };
  return {
    boot, place, stats, voices, get ctx() { return ctx; }, get nodes() { return N; }, get dead() { return dead; },
    get live() { return !!ctx && (!!context || (ctx.state === 'running' && !document.hidden)); },
    unlock() { if (!boot() || context) return; woken = true; if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); },
    /** o: { name, gain, rate, pan, prio, delay, most (of this name at once), group, room (of this group at once), small } */
    play(buffer, o) {
      let same = 0, near = 0; for (const v of voices) { if (v.name === o.name) same++; if (v.group === o.group) near++; }
      if (same >= (o.most || 4) || near >= (o.room || 99) || (voices.length >= MAX_VOICES && !steal(o.prio))) { stats.dropped++; return null; }
      const s = ctx.createBufferSource(), g = G(o.gain), p = pan(o.pan), t = ctx.currentTime + (o.delay || 0), v = { s, g, p, name: o.name, group: o.group, prio: o.prio, end: t + buffer.duration / o.rate };
      s.buffer = buffer; s.playbackRate.value = o.rate; const to = o.small ? N.small : N.fx; s.connect(g); if (p) { g.connect(p); p.connect(to); } else g.connect(to); s.onended = () => done(v); s.start(t); lastPlay = v.end; voices.push(v); stats.played++; stats.most = Math.max(stats.most, voices.length); return v;
    },
    /** a held sound that lives as long as it is asked for: set() every frame; if the asking stops it dies away by itself */
    held(get) {
      let s = null, g = null, p = null, quiet = 0;
      return { set(level, rate = 1, where = 0) {
        if (!ctx) return; const t = ctx.currentTime; if (level < .002) { if (s && !quiet) quiet = t; if (s && t - quiet > 1.2) { s.stop(); s.disconnect(); g.disconnect(); p && p.disconnect(); s = null; } if (!s) return; } else quiet = 0;
        if (!s) { const b = get(ctx); if (!b) return; s = ctx.createBufferSource(); s.buffer = b; s.loop = true; g = G(0); p = pan(where); s.connect(g); if (p) { g.connect(p); p.connect(N.small); } else g.connect(N.small); s.playbackRate.value = rate; s.start(t, Math.random() * b.duration * .9); }
        s.playbackRate.setTargetAtTime(rate, t, .04); if (p) p.pan.setTargetAtTime(clamp(where, -1, 1), t, .06); g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(level, t, .045); g.gain.setTargetAtTime(0, t + .25, .08);
      } };
    },
    volume(k) { if (N) (k === 'music' ? N.musVol : N.fxVol).gain.setTargetAtTime(taper(vol[k]), ctx.currentTime, .025); },
    /** the band, or the little sounds, make room for a moment */
    duck(to, secs, who = 'mus') { if (!N) return; const g = N[who].gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, who === 'mus' ? .06 : .025); g.setTargetAtTime(1, t + secs, .3); },
    get level() { if (!meter) return 0; const b = new Float32Array(1024); meter.getFloatTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); return m; },
  };
}
