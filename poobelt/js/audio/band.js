// Plays the tune (score.js) on the instruments (kit.js): a few times a second it looks 0.3 s ahead and hangs up the notes that are due. Each note is one buffer and one gain.
//   calm()  behind the menus     fight(bout)  under a fight, which it reads: how covered they are, the clock, the round, a Code Brown     win(won)  the end of a match, then calm
//   sting(name)  a short figure, in key     stop()  silent now     key  how many half tones up the tune is at this moment: the cries ask
import { pick } from './kit.js';
import { BPM, CALM, LOADED, STINGS, countIn, score } from './score.js';

const AHEAD = 0.3, EVERY = 120, LEAD = 14, TRIM = 0.5;
/** instrument -> [loudness in the mix, left or right] */
const MIX = { kick: [0.95, 0], snare: [0.6, 0.05], tom: [0.75, -0.1], hat: [0.42, 0.25], open: [0.42, 0.25], conga: [0.55, -0.35], block: [0.6, -0.3], gong: [0.7, 0], rise: [0.6, 0], bass: [0.95, 0], pluck: [0.72, -0.18], horn: [0.52, 0.16], toot: [0.62, 0], bell: [0.8, 0], wah: [0.5, 0.4], chk: [0.5, 0.4] };
const HELD = new Set(['bass', 'pluck', 'horn', 'toot']);
export const keyOf = (round) => Math.min(2, Math.max(0, round - 1));      // every round starts a half tone higher; the last ten seconds are two higher again

export function createBand(engine, bank) {
  let mode = '', bout = null, timer = 0, next = 0, step = 0, lead = -1, quiet = false, beat = 60 / BPM / 4, key = 0, was = 0, since = 0, first = 0, feel = 'fight', heat = 0, codeN = 0, out = null, desk = null, sofar = 0; const live = new Set();
  const loud = () => !!engine.ctx && engine.ctx.state === 'running' && !engine.muted && !!engine.musicBus && engine.musicBus.gain.value > 0.001;
  function build() { const c = engine.ctx; out = c.createGain(); out.gain.value = TRIM; out.connect(engine.musicBus); desk = {}; for (const n in MIX) { const g = c.createGain(), p = MIX[n][1] ? engine.panner(MIX[n][1]) : null; g.gain.value = MIX[n][0]; if (p) { g.connect(p); p.connect(out); } else g.connect(out); desk[n] = g; } }
  function note(t, inst, midi, len, vel) {
    const [name, rate] = pick(inst, midi && !(inst in { kick: 1, snare: 1, hat: 1, open: 1, gong: 1, rise: 1, chk: 1 }) ? midi : 0), buffer = bank.kit(engine.ctx, name); if (!buffer) return; if (!out) build();      // (not made yet: the first second after the page has opened)
    const c = engine.ctx, s = c.createBufferSource(), g = c.createGain(), v = { s, g, t }; s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = vel; s.connect(g); g.connect(desk[inst.startsWith('wah') ? 'wah' : inst]); s.start(t);
    if (HELD.has(inst)) { g.gain.setValueAtTime(vel, t + len); g.gain.setTargetAtTime(0, t + len, 0.025); s.stop(t + len + 0.16); } live.add(v); s.onended = () => { live.delete(v); s.disconnect(); g.disconnect(); };
  }
  /** everything that sounds or is hung up already */
  function cut(tau = 0.02) { const c = engine.ctx; if (!c) return; const t = c.currentTime; for (const v of live) try { if (v.t > t) { v.s.onended = null; v.s.stop(); v.s.disconnect(); v.g.disconnect(); live.delete(v); } else { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tau); v.s.stop(t + tau * 7); } } catch { live.delete(v); } }
  const shift = (k, t) => { if (k === key) return; was = key; key = k; since = t; };
  function world(s) {
    const F = bout.fighters, r = bout.round; if (s === 0 || s === 8) { const c = Math.max(F[0].cover, F[1].cover); heat = c >= 60 ? 2 : c >= 30 ? 1 : 0; }
    if (s === 0) { const now = bout.sudden ? 'sudden' : bout.clock < 10.5 && bout.state === 'fight' ? 'rush' : 'fight'; if (now !== feel) { feel = now; first = step >> 4; } shift(keyOf(r) + (feel === 'rush' ? 2 : 0), next); }
    let code = 0; for (const f of F) if (f.state === 'move' && f.move === 'brown') code = f.phase === 'act' ? 2 : f.phase === 'rec' ? 0 : 1; codeN = code ? codeN + 1 : 0; return { mode: feel, heat, code, since: codeN, round: r, first };
  }
  function tick() {
    if (!mode) return; if (!loud()) { next = 0; return; } const now = engine.ctx.currentTime; if (next < now) next = now + 0.04;
    while (next < now + AHEAD) {
      const s = step & 15, put = (inst, m, len, v) => { note(next + (s & 1 ? beat * 0.12 : 0), inst, m && inst !== 'tom' && inst !== 'conga' && inst !== 'block' ? m + key : m, len * beat * 0.92, v * (0.93 + 0.07 * Math.random())); };
      if (quiet) { next = now + AHEAD; return; }
      if (mode === 'calm') { score(put, step >> 4, s, { mode: 'calm' }); step++; } else if (lead >= 0) { countIn(put, lead, bout.round); if (++lead >= LEAD) { lead = -1; step = 0; } } else { const w = world(s); score(put, step >> 4, s, w); step++; }
      next += beat;
    }
  }
  function go(m) { mode = m; if (!timer) timer = setInterval(tick, EVERY); }
  function sting(list, when, k = key, g = 1) { if (loud()) for (const [at, inst, m, len, v] of list) note(when + at, inst, m && inst !== 'tom' ? m + k : m, len, v * g); }
  /** the next sixteenth: where a figure has to start to sit in the tune */
  const grid = () => { const now = engine.ctx.currentTime + 0.012; if (!mode || quiet || next < now) return now; return next - Math.floor((next - now) / beat) * beat; };
  return {
    calm() { if (mode === 'calm') return; cut(0.05); beat = 60 / CALM / 4; step = 0; next = 0; quiet = false; lead = -1; shift(0, 0); go('calm'); },
    /** the same bout again (after a pause): goes on where it was */
    fight(b) { if (bout !== b) { bout = b; step = 0; lead = -1; feel = 'fight'; heat = 0; key = was = keyOf(b.round); } cut(0.03); beat = 60 / BPM / 4; next = 0; go('fight'); },
    round(n) { if (mode !== 'fight') return; cut(0.05); quiet = false; lead = 0; step = 0; feel = 'fight'; heat = 0; codeN = 0; shift(keyOf(n), 0); next = 0; tick(); },
    over(how) { if (mode !== 'fight') return; quiet = true; cut(0.03); if (engine.ctx) sting(STINGS[how] || STINGS.time, engine.ctx.currentTime + 0.04); },
    win(won) { cut(0.05); bout = null; beat = 60 / CALM / 4; step = 0; lead = -1; quiet = false; shift(0, 0); mode = ''; if (loud()) { sting(STINGS[won ? 'win' : 'even'], engine.ctx.currentTime + 0.05, 0, 1.25); next = engine.ctx.currentTime + (won ? 5 : 3.2); } go('calm'); },
    down() { const c = engine.ctx; if (!loud() || mode !== 'fight' || quiet || codeN || c.currentTime - sofar < 2.6) return; sofar = c.currentTime; sting(STINGS.down, grid(), key, 0.8); },
    loaded(p) { if (loud() && mode === 'fight' && !quiet) sting(LOADED[p], grid(), key, 0.8); },
    rise() { if (loud() && mode === 'fight') note(engine.ctx.currentTime + 0.01, 'rise', 0, 1, 0.8); },
    /** under a shout: down a third for `s` seconds */
    duck(s) { if (!out || !engine.ctx) return; const t = engine.ctx.currentTime, g = out.gain; g.cancelScheduledValues(t); g.setTargetAtTime(TRIM * 0.62, t, 0.025); g.setTargetAtTime(TRIM, t + s, 0.14); },
    stop() { mode = ''; clearInterval(timer); timer = 0; cut(0.012); }, tick,
    get key() { return engine.ctx && engine.ctx.currentTime < since ? was : key; }, get playing() { return mode; }, get notes() { return live.size; }, get feel() { return { mode, feel, heat, bar: step >> 4, quiet }; },
  };
}
