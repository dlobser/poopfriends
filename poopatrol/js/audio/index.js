// Sound for Bowl Patrol: createAudio(). Everything is synthesised here, or made of the owner's recordings (sounds.js, recordings.js), ahead of time
// by a worker into bank.js, and played through the desk (engine.js); the music is tunes.js. This file decides what an event sounds like, and when.
//   unlock(), handle(events, run, stage), music(scene, extra), setVolume(bus, v), pause(bool), play(name, { step })      (from poodrain/js/audio)
// HEAT: the title tune ends after four turns; with nothing left to play (a menu, a pause) the context is suspended two seconds later, and on a hidden
// page at once; the worker goes home when the larder is full.      dev/audio-test.mjs measures all of it.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { ANIMALS, SOUNDS } from './sounds.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { pellet: .085, tap: .05, plop: .1, groan: .4, cheer: 1, go: 1, dry: .15, rim: .07, clack: .07, land: .06, ring: .3 };
const PRIO = { pellet: 1, tap: 1, plop: 2, land: 3, clack: 3, rim: 3, dry: 2, out: 5, ready: 9, clog: 9, broken: 10, fixed: 9, flood: 10, cannon: 7, burst: 8, go: 9 };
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
    const b = bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)); if (b) return desk.play(b, { name, gain, rate, pan: at.pan ?? 0, prio: PRIO[name] ?? 5, delay, most: o.most ?? 4 });
  }

  /* ---- what is heard where: at its place on the floor, left to right */
  let run = null; const at = { pan: 0 }, MID = { pan: 0 }, side = (e) => { at.pan = run && e.x != null ? clamp(num(e.x) / run.room.W * 2 - 1, -1, 1) * .5 : 0; return at; }, who = (p) => Math.max(0, ANIMALS.indexOf((friends && friends[p]) || '')); let friends = null;
  function meet(r) { known = run = r; paused = false; desk.wake(); desk.hush(false); clearTimeout(timer); hush(.4); scene = 'play'; bank.tune('play'); for (let p = 0; p < r.players.length; p++) bank.cast(who(p)); }
  const same = (name, step = 0, gain = 1) => (e) => make(name, side(e), { step, gain }), heavy = (e) => ['brick', 'ball', 'phone', 'car'].includes(e.kind);
  const ON = {
    flush: (e) => { make('go', MID, { spread: 0 }); if (!tune && !want) ask('play'); void e; }, clear: (e) => make('clear', MID, { step: e.clean ? 1 : 0, spread: 0 }),
    shoot: (e) => make(['bomb', 'pellet', 'cannon', 'floater'][e.slot], side(e), { lane: e.p, gain: e.slot === 1 ? .5 : e.slot ? .9 : .65, spread: e.slot === 1 ? .14 : .05 }), burst: (e) => make('burst', side(e), { gain: e.n ? .5 : .9, rate: e.n ? 1.12 : 1 }), count: () => make('out', MID, { step: 0, gain: .35, spread: 0 }), empty: () => make('dry', MID), wasted: same('pop', 0, .7), park: same('boing', 0, .5), boing: same('boing'), pop: same('pop'), fade: same('plop', 0, .5),
    ready: (e) => make('ready', side({ x: e.p ? run.room.W : 0 }), { step: e.slot - 1, spread: 0, lane: e.p + '' + e.slot }), dry: (e) => make('dry', MID, { lane: e.p }),
    hit: (e) => { make(e.how === 'cannon' ? 'whack' : 'tap', side(e), { gain: e.how === 'cannon' ? 1 : .6, spread: .1 }); if (e.kind === 'duck' && (e.how === 'cannon' || Math.random() < .3)) make('squeak', side(e), { gain: .7 }); },
    clack: (e) => make('clack', side(e), { gain: clamp(e.v / 500, .3, 1) }), tick: (e) => make('rim', side(e), { gain: clamp(num(e.v, 200) / 400, .25, .9) }), land: (e) => { if (e.fate !== 'gone') make('land', side(e), { step: heavy(e) ? 1 : 0, gain: heavy(e) ? .8 : .6 }); }, bounce: same('squeak', 0, .8), hop: same('chatter'), ring: same('ring', 0, .8), split: same('rip'),
    out: (e) => make('out', side(e), { step: e.n > 2 || e.pts >= 100 ? 3 : e.chained ? 2 : e.pts > 50 ? 1 : 0, gain: .8, spread: 0 }), plop: (e) => make('plop', side(e), { step: e.big ? 1 : 0, gain: .8, spread: .12 }),
    clog: (e) => { make('clog', side(e), { step: Math.min(2, e.n - 1) }); desk.duck(.6, .6); }, broken: (e) => { make('broken', side(e), { delay: .15 }); desk.duck(.4, 1.4); for (let p = 0; p < run.players.length; p++) make('groan', MID, { step: who(p), gain: .7, delay: .3 + p * .15 }); }, fixed: (e) => { if (e.was) { make('fixed', side(e)); if (e.p >= 0) make('cheer', MID, { step: who(e.p), gain: .7, delay: .5 }); } },
    splat: (e) => { make('splat', side(e)); make('groan', side(e), { step: who(e.p), gain: .7, delay: .1 }); }, ouch: (e) => { make('bonk', side(e)); make('groan', side(e), { step: who(e.p), gain: .7, delay: .1 }); }, flood: () => { hush(.5); make('flood', MID); }, over: () => hush(1),
  };

  const api = {
    unlock() { desk.unlock(); strike(); idle(); },
    /** once a step, with the events of the run and then of the stage */
    handle(events, r, stage) {
      const t0 = performance.now(); if (r && r !== known) { friends = stage && stage.friends; meet(r); } if (!r) return;
      for (const e of events || []) { const f = ON[e.type]; if (!f) continue; stats.events++; try { f(e); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } }
      stats.handleMs = Math.max(stats.handleMs * .99, performance.now() - t0);
    },
    /** 'title', 'play' (quiet until the run has begun: its tune starts with the first flush), 'result' with 'won' or 'lost', 'none' */
    music(what, extra) {
      scene = what; paused = false; desk.wake(); desk.hush(false); if (what !== 'play') known = run = null;
      if (what === 'title') ask('title'); else if (what === 'result') ask(extra === 'lost' ? 'lost' : 'won'); else hush(.5);
      idle();
    },
    setVolume(bus, v) { if (!(bus in volumes)) return; volumes[bus] = clamp(num(v), 0, 1); desk.volume(bus); },
    /** the game is paused: the tune holds its breath (and goes on from there when the desk has slept),  */
    pause(on) { paused = !!on; if (!on) desk.wake(); desk.hush(!!on); if (on) idle(); else clearTimeout(timer); },
    play(name, o = {}) { make(name, MID, o); },
    volumes, desk, bank, stats, get playing() { return !!tune; },
  };
  return api;
}
export { SOUNDS, ANIMALS };
