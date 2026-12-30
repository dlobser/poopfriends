// Sound for Poop Hockey: createAudio(). Everything is synthesised here, or made of the owner's recordings (sounds.js, recordings.js), ahead of time
// by a worker into bank.js, and played through the desk (engine.js); the music is tunes.js. This file decides what an event sounds like, and when.
//   unlock(), handle(events, match, stage), music(scene, extra), setVolume(bus, v), pause(bool), play(name, { step })      (from poodrain/js/audio)
// HEAT: the title tune ends after four turns; with nothing left to play (a menu, a pause) the context is suspended two seconds later, and on a hidden
// page at once; the worker goes home when the larder is full.      dev/audio-test.mjs measures all of it.
import { TABLE } from '../core/catalog.js';
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { ANIMALS, SOUNDS } from './sounds.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { knock: .05, wall: .07, groan: .4, cheer: 1, go: 1, count: .4 };
const PRIO = { wall: 2, knock: 4, end: 3, warn: 5, dripWarn: 5, groan: 6, cheer: 6, goal: 9, go: 9, count: 9, point: 8 };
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

  /* ---- what is heard where: at its place on the table, left to right (standing up: in the middle) ---- */
  let match = null; const at = { pan: 0 }, MID = { pan: 0 }, side = (x) => { at.pan = upright() ? 0 : clamp(num(x) / TABLE.L, -1, 1) * .55; return at; }, upright = () => typeof document !== 'undefined' && document.documentElement.classList.contains('is-upright');
  const friend = (p) => (match && match.players[p]) || {}, who = (p) => Math.max(0, ANIMALS.indexOf(friend(p).friend)), two = () => !friend(0).cpu && !friend(1).cpu;
  function meet(m) { known = match = m; paused = false; desk.wake(); desk.hush(false); clearTimeout(timer); hush(.4); scene = 'play'; bank.tune('play'); bank.cast(who(0)); bank.cast(who(1)); }
  const ON = {
    count: () => make('count', MID, { spread: 0 }), go: () => { make('go', MID, { spread: 0 }); make('serve', MID, { delay: .02 }); ask('play'); },
    hit: (e) => { if (e.k > .03) make('knock', side(e.x), { step: e.k < .16 ? 0 : e.k < .45 ? 1 : 2, gain: .35 + .65 * Math.min(1, e.k * 1.6) }); }, wall: (e) => { if (e.k > .05) make('wall', side(e.x), { step: e.k < .4 ? 0 : 1, gain: .3 + .7 * e.k }); },
    goal: (e) => { const last = match.state.phase === 'over'; make('goal', side(e.x), { step: last ? 1 : 0, spread: .02 }); desk.duck(.45, last ? 2 : 1.2); const lost = 1 - e.p; if (!friend(e.p).cpu) make('cheer', MID, { step: who(e.p), gain: .85, delay: .45 }); else if (!friend(lost).cpu) make('groan', MID, { step: who(lost), gain: .8, delay: .4 }); if (two()) make('groan', MID, { step: who(lost), gain: .55, delay: .9 }); },
    serve: (e) => make('serve', side(e.x)), point: () => make('point', MID, { delay: 1.2, spread: 0 }), warn: (e) => make('warn', side(e.x), { spread: 0 }), mess: (e) => make(e.kind, side(e.x)), messEnd: () => make('end', MID, { gain: .6 }),
    dripWarn: (e) => make('dripWarn', side(e.x)), drip: (e) => make('drip', side(e.x)), over: () => hush(1),
  };

  const api = {
    unlock() { desk.unlock(); strike(); idle(); },
    /** once a step, with the events of the match and then of the stage */
    handle(events, m) {
      const t0 = performance.now(); if (m && m !== known) meet(m); if (!m) return;
      for (const e of events || []) { const f = ON[e.type]; if (!f) continue; stats.events++; try { f(e); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } }
      stats.handleMs = Math.max(stats.handleMs * .99, performance.now() - t0);
    },
    /** 'title', 'play' (quiet until the match has begun: its tune starts at GO), 'result' with 'won' or 'lost', 'none' */
    music(what, extra) {
      scene = what; paused = false; desk.wake(); desk.hush(false); if (what !== 'play') known = match = null;
      if (what === 'title') ask('title'); else if (what === 'result') ask(extra === 'lost' ? 'lost' : 'won'); else hush(.5);
      idle();
    },
    setVolume(bus, v) { if (!(bus in volumes)) return; volumes[bus] = clamp(num(v), 0, 1); desk.volume(bus); },
    /** the game is paused: the tune holds its breath (and goes on from there when the desk has slept),  */
    pause(on) { paused = !!on; if (!on) desk.wake(); desk.hush(!!on); if (on) idle(); else clearTimeout(timer); },
    play(name, o = {}) { make(name, MID, name === 'knock' ? { step: 2, ...o } : o); },
    volumes, desk, bank, stats, get playing() { return !!tune; },
  };
  return api;
}
export { SOUNDS, ANIMALS };
