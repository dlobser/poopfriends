// Sound for Poople: createAudio(). Everything is synthesised here, or made of the owner's recordings (sounds.js, recordings.js), ahead of time
// by a worker into bank.js, and played through the desk (engine.js); the music is tunes.js. This file decides what an event sounds like, and when.
//   unlock(), handle(events, run, stage), music(scene, extra), setVolume(bus, v), pause(bool), play(name, { step })      (from poodrain/js/audio)
// HEAT: the title tune ends after four turns; with nothing left to play (a menu, a pause) the context is suspended two seconds later, and on a hidden
// page at once; the worker goes home when the larder is full.      dev/audio-test.mjs measures all of it.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { ANIMALS, SOUNDS } from './sounds.js';
import { LAY } from '../core/catalog.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { lump: .04, bank: .04, land: .04, splat: .05, laugh: .1, cheer: .1, dry: .15 };
const PRIO = { splat: 2, bank: 2, lump: 3, land: 4, laugh: 5, poople: 10, drum: 9, won: 10, offer: 8, last: 9 };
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

  /* ---- what is heard where: at its place in the room, left to right */
  let friends = null; const at = { pan: 0 }, MID = { pan: 0 }, side = (x) => { at.pan = clamp(num(x) / LAY.room.W * 2 - 1, -1, 1) * .5; return at; }, who = (p) => Math.max(0, ANIMALS.indexOf((friends && friends[p]) || ''));
  function meet(r) { known = r; paused = false; desk.wake(); desk.hush(false); clearTimeout(timer); scene = 'play'; ask('play'); for (let p = 0; p < r.n; p++) bank.cast(who(p)); }
  const same = (name, step = 0, gain = 1) => () => make(name, MID, { step, gain }), crowd = (name, r, cur, most, gain, delay = 0) => { let k = 0; const o = Math.floor(Math.random() * r.n); for (let i = 0; i < r.n && k < most; i++) { const p = (i + o) % r.n; if (p === cur) continue; make(name, side(LAY.room.W * (p < r.n / 2 ? .15 : .85)), { step: who(p), gain, delay: delay + k * .12, lane: p }); k++; } };
  const ON = {
    turn: same('turn', 0, .7), shake: same('shake', 0, .8), land: () => make('land', MID, { gain: .8, spread: .08, most: 5 }), aside: same('aside'), swat: same('swat'), eat: same('eat'), scoop: same('scoop'), plop: same('plop'), clean: same('clean', 0, .9),
    lump: (e) => make('lump', MID, { step: clamp(Math.floor((e.n - 1) / 3), 0, 11), gain: .75, spread: .01, most: 6 }), bank: (e) => make('bank', MID, { step: Math.floor(num(e.u) * 9.9), gain: .6, spread: .01, most: 5 }), set: (e) => make('set', MID, { step: e.n - 3, spread: 0 }),
    offer: (e) => make('offer', MID, { step: ['squeeze', 'push', 'swat', 'buffet'].indexOf(e.kind), spread: 0 }), dare: () => { desk.duck(.15, 2); make('drum', MID, { spread: 0 }); },
    won: (e, r, c) => { make('won', MID, { step: e.kind === 'push' && e.k ? 1 : 0, spread: 0 }); make('cheer', MID, { step: who(c), delay: .35, gain: .9, lane: 'me' }); },
    uhoh: (e) => { desk.duck(.1, 3); make('uhoh', MID, { step: e.n > 4 ? 1 : 0, spread: 0 }); }, poople: (e, r, c) => { make('poople', MID, { step: e.n < 1 ? 0 : e.n < 12 ? 1 : 2 }); make('groan', side(LAY.room.me[0]), { step: who(c), delay: .5, gain: .9, lane: 'me' }); crowd('laugh', r, c, e.n > 7 ? 4 : 2, .5, .8); },
    splat: (e) => make('splat', side(e.x), { gain: .5, spread: .15, most: 5 }), keep: (e, r, c) => { make('keep', MID, { spread: 0 }); if (e.n > 9) make('cheer', MID, { step: who(c), delay: .2, gain: .7, lane: 'me' }); }, last: same('last', 0, .9), win: (e, r) => { make('won', MID, { step: 1, spread: 0 }); make('cheer', MID, { step: who(e.p), delay: .3, lane: 'me' }); crowd('cheer', r, e.p, 3, .4, .7); },
  };

  const api = {
    unlock() { desk.unlock(); strike(); idle(); },
    /** once a step, with the events of the run and then of the stage */
    handle(events, r, stage) {
      const t0 = performance.now(); if (r && r !== known) { friends = stage && stage.friends; meet(r); } if (!r) return;
      for (const e of events || []) { const f = ON[e.type]; if (!f) continue; stats.events++; try { f(e, r, stage ? stage.show.cur : 0); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } }
      stats.handleMs = Math.max(stats.handleMs * .99, performance.now() - t0);
    },
    /** 'title', 'play' (its tune starts with the first step of the game), 'result' with 'won' or 'lost', 'none' */
    music(what, extra) {
      scene = what; paused = false; desk.wake(); desk.hush(false); if (what !== 'play') known = null;
      if (what === 'title') ask('title'); else if (what === 'result') ask(extra === 'lost' ? 'lost' : 'won'); else if (known === null) hush(.5);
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
