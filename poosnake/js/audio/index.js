// Sound for Don't Step In It: createAudio(). Everything is synthesised here, or made of the owner's recordings (sounds.js, recordings.js), ahead of time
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
const GAP = { plop: .14, letgo: .1, groan: .4, cheer: 1, go: 1, count: .4, squeeze: .3, eat: .06, lump: .08 };
const PRIO = { plop: 1, serve: 2, ping: 3, squeeze: 4, beetle: 3, munch: 3, lump: 5, eat: 6, strain: 6, letgo: 7, slip: 9, down: 9, blast: 8, bell: 9, wave: 8, go: 9, count: 9 };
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
  let run = null, plop = 0; const at = { pan: 0 }, MID = { pan: 0 }, side = (e) => { at.pan = run && e.x != null ? clamp(num(e.x) / run.w * 2 - 1, -1, 1) * .5 : 0; return at; }, who = (p) => Math.max(0, ANIMALS.indexOf((friends && friends[p]) || '')); let friends = null;
  function meet(r) { known = run = r; paused = false; desk.wake(); desk.hush(false); clearTimeout(timer); hush(.4); scene = 'play'; bank.tune('play'); for (let p = 0; p < r.friends.length; p++) bank.cast(who(p)); }
  const same = (name, step = 0, gain = 1) => (e) => make(name, side(e), { step, gain }), still = (p) => { const q = straining[p]; if (q) { straining[p] = null; const t = desk.ctx.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, .03); try { q.s.stop(t + .25); } catch { /* over */ } } }, straining = [null, null];
  const ON = {
    count: () => make('count', MID, { spread: 0 }), go: () => { make('go', MID, { spread: 0 }); ask('play'); },
    hold: (e) => { straining[e.p] = make('strain', MID, { lane: e.p, spread: .01 }) || null; }, letgo: (e) => { still(e.p); make('letgo', side(e), { step: e.k < .3 ? 0 : e.k < .7 ? 1 : 2, gain: .5 + .5 * e.k }); }, burst: (e) => { still(e.p); make('burst', side(e)); }, boulder: same('boulder'), lump: (e) => make('lump', side(e), { step: e.r > 34 ? 1 : 0, gain: .4 + e.r / 90 }),
    slip: (e) => { still(e.p); make(e.cause === 'wall' || e.cause === 'robot' ? 'bonk' : 'slip', side(e)); if (e.shoes > 0) make('groan', side(e), { step: who(e.p), gain: .7, delay: .16 }); }, down: (e) => { make('down', side(e), { delay: .1 }); desk.duck(.35, 2); make('groan', side(e), { step: who(e.p), gain: .9, delay: .3 }); },
    eat: (e) => { make('eat', side(e), { step: Math.min(5, e.combo - 1), spread: 0 }); if (SOUNDS[e.kind]) make(e.kind, side(e), { delay: .1 }); }, kick: same('kick'), ping: same('ping'), pop: same('ping', 0, .7), blast: (e) => { make('blast', side(e)); desk.duck(.5, .8); }, squeeze: same('squeeze'), serve: same('serve', 0, .6),
    beetle: same('beetle'), munch: same('munch'), bonk: same('bump', 0, .6), rest: same('lump', 0, .5), robot: same('robot'), dirty: same('dirty'), bump: same('bump'), soaped: same('bump'),
    bell: () => make('bell', MID, { spread: 0 }), wave: () => { make('wave', MID); desk.duck(.6, 2); }, banked: () => make('banked', MID), round: (e) => { if (e.winner >= 0) make('cheer', MID, { step: who(e.winner), gain: .85, delay: .5 }); }, over: () => hush(1),
  };
  /** the trail itself, between the events: a blob now and then */
  function going() { if (!run || run.state.phase !== 'play') return; if (--plop > 0) return; plop = 14 + Math.random() * 16; const f = run.friends[Math.random() * run.friends.length | 0]; if (f.state === 'go' && !f.holding && f.cheese <= 0 && f.chili <= 0 && f.paper <= 0) make('plop', side(f), { step: f.prunes > 0 ? 1 : 0, gain: .5 + .4 * Math.random(), spread: .12 }); }

  const api = {
    unlock() { desk.unlock(); strike(); idle(); },
    /** once a step, with the events of the run and then of the stage */
    handle(events, r, stage) {
      const t0 = performance.now(); if (r && r !== known) { friends = stage && stage.friends; meet(r); } if (!r) return; going();
      for (const e of events || []) { const f = ON[e.type]; if (!f) continue; stats.events++; try { f(e); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } }
      stats.handleMs = Math.max(stats.handleMs * .99, performance.now() - t0);
    },
    /** 'title', 'play' (quiet until the run has begun: its tune starts at GO), 'result' with 'won' or 'lost', 'none' */
    music(what, extra) {
      scene = what; paused = false; desk.wake(); desk.hush(false); if (what !== 'play') known = run = null;
      if (what === 'title') ask('title'); else if (what === 'result') ask(extra === 'lost' ? 'lost' : 'won'); else hush(.5);
      idle();
    },
    setVolume(bus, v) { if (!(bus in volumes)) return; volumes[bus] = clamp(num(v), 0, 1); desk.volume(bus); },
    /** the game is paused: the tune holds its breath (and goes on from there when the desk has slept),  */
    pause(on) { paused = !!on; if (!on) desk.wake(); desk.hush(!!on); if (on) idle(); else clearTimeout(timer); },
    play(name, o = {}) { make(name, MID, name === 'letgo' ? { step: 1, ...o } : o); },
    volumes, desk, bank, stats, get playing() { return !!tune; },
  };
  return api;
}
export { SOUNDS, ANIMALS };
