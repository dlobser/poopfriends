// Plays the tunes (score.js) on the instruments (kit.js): it looks a quarter of a second ahead and hangs up the notes that are due. One buffer, one gain a note.
//   quiet(name, turns, delay, done)  behind the menus     go(key, wear)  the play tune, from the top of the next section     sting(name)  a short one, over it
//   fresh()  a new game: the form starts over     stop()  hold() -> a function that goes on     world: set by index.js: { fill, last, wear, light }
//   shift: half tones up right now (effects with a pitch follow it)
// Clock: the audio clock only. tick() must be called now and then: by a timer, and by every frame of a game.
import { HELD, pick } from './kit.js';
import { BPM, LAST, FORM, QUIET, STINGS, isDrum, score, slow } from './score.js';
const AHEAD = .26, TRIM = .7, MOST = 44;
/** instrument -> [loudness in the mix, left or right] */
export const MIX = { kick: [.7, 0], snare: [.4, .06], tom: [.55, -.12], hat: [.42, .28], shaker: [.4, -.3], block: [.5, .3], crash: [.42, .2], bass: [.84, 0], pluck: [.66, -.16], chop: [.3, .24], lead: [.62, .1], horn: [.52, .18], bell: [.46, -.28] };
export function createBand(desk, bank) {
  let mode = '', what = '', next = 0, step = 0, sec = -1, turns = 0, spb = 60 / BPM / 4, shift = 0, timer = 0, out = null, D = null, over = null; const live = new Set(), stats = { most: 0, dropped: 0 }, world = { fill: 0, last: false, wear: 'lead', light: false }, heard = { ...world };
  function build() { const c = desk.ctx; out = c.createGain(); out.gain.value = TRIM; out.connect(desk.nodes.mus); D = {}; for (const n in MIX) { const g = c.createGain(), p = MIX[n][1] ? desk.panner(MIX[n][1]) : null; g.gain.value = MIX[n][0]; if (p) { g.connect(p); p.connect(out); } else g.connect(out); D[n] = g; } }
  /** len in seconds */
  function note(t, inst, m, len, vel) {
    if (live.size >= MOST && vel < .6) { stats.dropped++; return; } const [name, z, rate] = pick(inst, m), b = bank.take(desk.ctx, name, z); if (!b) return; if (!out) build();
    const c = desk.ctx, s = c.createBufferSource(), g = c.createGain(), v = { s, g, t }; s.buffer = b; s.playbackRate.value = rate; s.connect(g); g.connect(D[inst]); g.gain.value = vel; const real = b.duration / rate; s.start(t);
    if (HELD.has(inst) && len < real - .1) { g.gain.setValueAtTime(vel, t + len); g.gain.setTargetAtTime(0, t + len, .025); s.stop(t + len + .22); } live.add(v); stats.most = Math.max(stats.most, live.size); s.onended = () => { live.delete(v); s.disconnect(); g.disconnect(); };
  }
  /** everything that sounds goes, everything that is only hung up never comes */
  function cut(tau = .02) { const c = desk.ctx; if (!c) return; const t = c.currentTime; for (const v of live) { try { if (v.t > t + .001) { v.g.gain.cancelScheduledValues(0); v.g.gain.value = 0; v.s.stop(t); } else { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tau); v.s.stop(t + tau * 9); } } catch { live.delete(v); } } }
  function sting(name, delay = .02, key = shift, g = 1) { if (!desk.ctx) return; const at = desk.ctx.currentTime + delay; for (const [t, inst, m, len, v] of STINGS[name]) note(at + t, inst, isDrum(inst) ? m : m + key, len, v * g); }
  const run = (m) => { mode = m; if (!timer && !desk.offline) timer = setInterval(tick, 90); };
  function tick() {
    if (!mode || !desk.ctx || !desk.live) return; const now = desk.ctx.currentTime; if (next < now) next = now + .03;
    while (next < now + AHEAD) {
      const s = step & 15, bar = step >> 4 & 7, put = (inst, m, len, v) => note(next, inst, isDrum(inst) ? m : m + shift, len * spb * .94, v);
      if (mode === 'quiet') { slow(put, what, step >> 7, bar, s); if (++step >= QUIET[what][1].length * 128 * turns) { mode = ''; clearInterval(timer); timer = 0; const f = over; if (f) f(); return; } }
      else { if (s % 8 === 0) heard.fill = world.fill; if (s === 0) { heard.last = world.last; heard.light = world.light; spb = 60 / (heard.last ? LAST : BPM) / 4; } score(put, sec, bar, s, heard); if (++step >= 128) { step = 0; sec++; } }
      next += spb;
    }
  }
  return {
    world, stats, live, tick, sting, cut, get out() { return out; },
    quiet(name, n = 1, delay = 0, done = null) { if (!delay) cut(.05); over = done; what = name; turns = n; step = 0; shift = 0; spb = 60 / QUIET[name][0] / 4; next = desk.ctx ? desk.ctx.currentTime + .05 + delay : 0; run('quiet'); tick(); },
    fresh() { sec = -1; }, key(k) { shift = k; },
    go(key, wear) { if (!desk.ctx) return; sec++; step = 0; shift = key; heard.wear = wear; heard.fill = world.fill; heard.last = world.last; next = desk.ctx.currentTime + .015; run('play'); tick(); },
    stop(tau = .05) { mode = ''; clearInterval(timer); timer = 0; cut(tau); }, hold() { const m = mode; mode = ''; cut(.03); return () => { if (!mode && m) { next = 0; run(m); } }; },
    get mode() { return mode; }, get what() { return what; }, get shift() { return shift; }, get sec() { return sec; }, get section() { return FORM[Math.max(0, sec) % FORM.length]; }, get spb() { return spb; },
  };
}
