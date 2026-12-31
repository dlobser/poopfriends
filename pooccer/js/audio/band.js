// Plays the tune (score.js) on the instruments (kit.js): it looks a quarter of a second ahead and hangs up the notes that are due. One buffer, one gain a note.
//   calm(turns)  behind the menus     kickoff(first)  the count-in     go()  the tune, from the top of the next section     goal(pts, happy)  stops it, a fanfare
//   stop()  sting(name)  hush(on)     world: set by index.js: { heat, rush, light }     shift: half tones up right now (effects with a pitch follow it)
// Clock: the audio clock only. tick() must be called now and then: by a timer, and by every frame of a match.
import { HELD, pick } from './kit.js';
import { BPM, RUSH, CALM, FORM, SLOWBARS, STINGS, calm, score } from './score.js';
const AHEAD = .26, TRIM = .62, MOST = 44;
/** instrument -> [loudness in the mix, left or right] */
export const MIX = { kick: [.8, 0], snare: [.5, .06], tom: [.6, -.12], hat: [.5, .28], shaker: [.42, -.3], block: [.5, .3], crash: [.5, .2], bass: [.86, 0], pluck: [.6, -.16], chop: [.34, .24], lead: [.52, .1], horn: [.44, .18], bell: [.34, -.28] };
export function createBand(desk, bank) {
  let mode = '', next = 0, step = 0, sec = -1, turns = 0, spb = 60 / BPM / 4, shift = 0, timer = 0, out = null, D = null, over = null; const live = new Set(), stats = { most: 0, dropped: 0 }, world = { heat: 0, rush: false, light: false }, heard = { heat: 0, rush: false, light: false };
  function build() { const c = desk.ctx; out = c.createGain(); out.gain.value = TRIM; out.connect(desk.nodes.mus); D = {}; for (const n in MIX) { const g = c.createGain(), p = MIX[n][1] ? desk.panner(MIX[n][1]) : null; g.gain.value = MIX[n][0]; if (p) { g.connect(p); p.connect(out); } else g.connect(out); D[n] = g; } }
  /** len in seconds */
  function note(t, inst, m, len, vel) {
    if (live.size >= MOST && vel < .6) { stats.dropped++; return; } const [name, z, rate] = pick(inst, m), b = bank.take(desk.ctx, name, z); if (!b) return; if (!out) build();
    const c = desk.ctx, s = c.createBufferSource(), g = c.createGain(), v = { s, g, t }; s.buffer = b; s.playbackRate.value = rate; s.connect(g); g.connect(D[inst]); g.gain.value = vel; const real = b.duration / rate; s.start(t);
    if (HELD.has(inst) && len < real - .1) { g.gain.setValueAtTime(vel, t + len); g.gain.setTargetAtTime(0, t + len, .022); s.stop(t + len + .2); } live.add(v); stats.most = Math.max(stats.most, live.size); s.onended = () => { live.delete(v); s.disconnect(); g.disconnect(); };
  }
  /** everything that sounds goes, everything that is only hung up never comes */
  function cut(tau = .02) { const c = desk.ctx; if (!c) return; const t = c.currentTime; for (const v of live) { try { if (v.t > t + .001) { v.g.gain.cancelScheduledValues(0); v.g.gain.value = 0; v.s.stop(t); } else { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tau); v.s.stop(t + tau * 9); } } catch { live.delete(v); } } }
  function sting(name, at = desk.ctx ? desk.ctx.currentTime + .02 : 0, key = shift, g = 1) { if (!desk.ctx) return; for (const [t, inst, m, len, v] of STINGS[name]) note(at + t, inst, inst in { kick: 1, snare: 1, tom: 1, crash: 1 } ? m : m + key, len, v * g); }
  const run = (m) => { mode = m; if (!timer && !desk.offline) timer = setInterval(tick, 90); };
  function tick() {
    if (!mode || !desk.ctx || !desk.live) return; const c = desk.ctx, now = c.currentTime; if (next < now) next = now + .03;
    while (next < now + AHEAD) {
      const s = step & 15, bar = step >> 4, swing = s & 1 ? spb * .14 : 0, put = (inst, m, len, v) => note(next + swing, inst, inst === 'kick' || inst === 'snare' || inst === 'hat' || inst === 'shaker' || inst === 'crash' || inst === 'block' || inst === 'tom' ? m : m + shift, len * spb * .92, v);
      if (mode === 'calm') { calm(put, bar % SLOWBARS, s); if (++step >= SLOWBARS * 16 * turns) { mode = ''; clearInterval(timer); timer = 0; const f = over; if (f) f(); return; } }
      else { if (s % 8 === 0) heard.heat = world.heat; if (s === 0) { heard.rush = world.rush; heard.light = world.light; shift = heard.rush ? 2 : 0; spb = 60 / (heard.rush ? RUSH : BPM) / 4; } score(put, sec, bar, s, heard); if (++step >= 128) { step = 0; sec++; } }
      next += spb;
    }
  }
  return {
    world, stats, live, tick, sting, cut, get out() { return out; },
    calm(n = 4, delay = 0, done = null) { cut(.05); over = done; turns = n; step = 0; shift = 0; spb = 60 / CALM / 4; next = desk.ctx ? desk.ctx.currentTime + .05 + delay : 0; run('calm'); tick(); },
    /** a new match: the form starts over */
    fresh() { sec = -1; shift = 0; heard.rush = false; }, kickoff(first) { cut(.04); mode = ''; shift = world.rush ? 2 : 0; sting(first ? 'kick' : 'again'); },
    go() { if (!desk.ctx) return; sec++; step = 0; next = desk.ctx.currentTime + .015; heard.heat = world.heat; run('play'); tick(); },
    goal(pts, happy) { mode = ''; cut(.03); sting(happy ? (pts > 4 ? 'goal3' : pts > 2 ? 'goal2' : 'goal1') : 'ouch'); },
    /** what is on goes on from here after a pause */
    stop(tau = .05) { mode = ''; clearInterval(timer); timer = 0; cut(tau); }, hold() { const m = mode; mode = ''; cut(.03); return () => { if (!mode && m) { next = 0; run(m); } }; },
    get mode() { return mode; }, get shift() { return shift; }, get sec() { return sec; }, get section() { return FORM[Math.max(0, sec) % FORM.length]; }, get spb() { return spb; },
  };
}
