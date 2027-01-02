// Sound for Look Out Below: createAudio(). Everything is synthesised here, or made of the owner's recordings (sounds.js, recordings.js), ahead of time
// by a worker into bank.js, and played through the desk (engine.js); the music is tunes.js. This file decides what an event sounds like, and when.
//   unlock(), handle(events, run, stage), music(scene, extra), setVolume(bus, v), pause(bool), play(name, { step })      (from poohockey/js/audio)
// HEAT: the title tune ends after four turns; with nothing left to play (a menu, a pause) the context is suspended two seconds later, and on a hidden
// page at once; the worker goes home when the larder is full.      dev/audio-test.mjs measures all of it.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { ANIMALS, SOUNDS } from './sounds.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { flap: .1, dive: .5, swoop: .35, turn: .3, bump: .25, groan: .5, notice: .6, splat: .05 };
const PRIO = { flap: 1, swoop: 2, takeoff: 2, dive: 3, bump: 4, drop: 6, groan: 5, cheer: 5, splat: 6, tick: 7, card: 7, special: 8, tuba: 8, good: 8, wrong: 8, hit: 9 };
export function createAudio({ context = null } = {}) {
  const volumes = { music: .6, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), last = {}, stats = { events: 0, handleMs: 0 };
  let scene = '', paused = false, known = null, want = null, tune = null, timer = 0, oops = 0;
  if (!context) setTimeout(() => { bank.stock(); bank.tune('play'); }, 200);

  /* ---- the desk sleeps when nobody needs it ---- */
  function idle() { clearTimeout(timer); if (context) return; let tries = 0; const f = () => { if ((scene === 'play' && !paused) || (tune && !paused)) return; if (!desk.rest() && tries++ < 6) timer = setTimeout(f, 1500); }; timer = setTimeout(f, 2000); }

  /* ---- music ---- */
  function hush(secs) { want = null; if (tune) { tune.stop(secs); tune = null; } }
  function ask(name) { hush(.6); want = name; bank.tune(name).then(strike, () => {}); }
  function strike() {
    if (!want || !desk.ctx) return; const name = want, b = bank.tuneBuffer(desk.ctx, name); if (!b) return; want = null;
    tune = desk.tune(b, { loop: name === 'title' || name === 'play', turns: name === 'title' ? 4 : 0, over: () => { tune = null; idle(); } });
  }

  /** make one noise. at: { pan }; o: { step, gain, rate, delay, most, spread (random detune), lane } */
  function make(name, at, o = {}) {
    if (!desk.live || !SOUNDS[name]) return; const delay = o.delay || 0, t = desk.ctx.currentTime + delay, k = name + (o.lane ?? ''); if (t - (last[k] ?? -9) < (GAP[name] ?? .045)) return; last[k] = t;
    const spread = o.spread ?? .03, rate = clamp((o.rate ?? 1) * R(1 - spread, 1 + spread), .6, 1.3), gain = clamp(o.gain ?? 1, 0, 1); if (gain < .02) return;
    const b = bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)); if (b) desk.play(b, { name, gain, rate, pan: at.pan ?? 0, prio: PRIO[name] ?? 5, delay, most: o.most ?? 4 });
  }

  /* ---- what is heard where: at its place in the picture; far away it is fainter, and further still it is nothing ---- */
  let from = 0, wide = 900, near = 1; const at = { pan: 0 }, MID = { pan: 0 }, side = (x) => { const d = (num(x) - from) / wide; at.pan = clamp(d, -1, 1) * .5; near = clamp(1.7 - Math.abs(d), 0, 1); return at; };
  function meet(m) { known = m; paused = false; desk.wake(); desk.hush(false); clearTimeout(timer); hush(.4); scene = 'play'; bank.tune('play'); for (const w of [0, 2, 3, 5]) bank.cast(w); }
  const VOICE = [0, 2, 3, 5], voice = (i) => VOICE[Math.abs(num(i)) % 4]; let lastHit = 0;
  const ON = {
    card: () => make('card', MID, { spread: 0 }), go: () => ask('play'), tick: (e) => make('tick', MID, { spread: 0, step: num(e.a) <= 3 ? 1 : 0, gain: .5 + .5 * (1 - num(e.a) / 10) }),
    flap: () => make('flap', MID, { gain: .7, spread: .08 }), takeoff: () => make('takeoff', MID), dive: () => make('dive', MID, { gain: .7 }), swoop: () => make('swoop', MID, { gain: .7 }), bump: () => make('bump', MID), empty: () => make('empty', MID), full: () => make('full', MID, { spread: 0 }), drop: () => make('drop', MID),
    splat: (e) => { const s = e.a === 'held' ? 2 : e.a === 'person' ? 1 : 0; const w = side(e.x); make('splat', w, { step: s, gain: (.6 + .4 * Math.min(1, num(e.b) / 1500)) * near }); if (s) make('groan', w, { step: voice(lastHit++), gain: .75 * near, delay: .28 }); },
    special: (e) => { make(e.a === 'tuba' || e.a === 'horn' || e.a === 'sax' ? 'tuba' : 'special', MID, { spread: 0, delay: .1 }); }, settle: (e) => { if (e.a === 'wrong' || e.a === 'late') make('wrong', MID, { spread: 0, delay: e.a === 'wrong' ? .35 : 0 }); else { make('hit', MID, { step: e.a === 'body' ? 0 : 1 }); make('good', MID, { spread: 0, delay: .25 }); desk.duck(.5, 1); } },
    notice: (e) => make('groan', side(e.x), { step: voice(e.a), gain: .35 * near }), over: () => hush(1),
  };

  const api = {
    unlock() { desk.unlock(); strike(); idle(); },
    /** once a step, with the events of the run */
    handle(events, m, stage) {
      const t0 = performance.now(); if (m && m !== known) meet(m); if (!m) return; if (stage && stage.cam) { from = stage.cam.cx; wide = Math.max(300, 800 / stage.cam.z); }
      for (const e of events || []) { const f = ON[e.type]; if (!f) continue; stats.events++; try { f(e); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } }
      stats.handleMs = Math.max(stats.handleMs * .99, performance.now() - t0);
    },
    /** 'title', 'play' (quiet until the run has begun), 'result' with 'won' or 'lost', 'none' */
    music(what, extra) {
      scene = what; paused = false; desk.wake(); desk.hush(false); if (what !== 'play') known = null;
      if (what === 'title') ask('title'); else if (what === 'result') ask(extra === 'lost' ? 'lost' : 'won'); else hush(.5);
      idle();
    },
    setVolume(bus, v) { if (!(bus in volumes)) return; volumes[bus] = clamp(num(v), 0, 1); desk.volume(bus); },
    /** the game is paused: the tune holds its breath (and goes on from there when the desk has slept),  */
    pause(on) { paused = !!on; if (!on) desk.wake(); desk.hush(!!on); if (on) idle(); else clearTimeout(timer); },
    play(name, o = {}) { make(name, MID, name === 'splat' ? { step: 2, ...o } : o); },
    volumes, desk, bank, stats, get playing() { return !!tune; },
  };
  return api;
}
export { SOUNDS, ANIMALS };
