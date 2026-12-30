// Sound for Down the Hatch: createAudio(). Everything is synthesised here, or made of the owner's recordings (sounds.js, recordings.js), ahead of time
// by a worker into bank.js, and played through the desk (engine.js); the music is tunes.js. This file decides what an event sounds like, and when.
//   unlock(), handle(events, run, stage), music(scene, extra), setVolume(bus, v), pause(bool), play(name, { step })      (from poodrain/js/audio)
// HEAT: the title tune ends after four turns; with nothing left to play (a menu, a pause) the context is suspended two seconds later, and on a hidden
// page at once; the worker goes home when the larder is full.      dev/audio-test.mjs measures all of it.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { ANIMALS, SOUNDS } from './sounds.js';

const TAU = Math.PI * 2, num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { near: .12, land: .09, bump: .1, chew: .4, gulp: 1, zone: 1, groan: .4, jet: .3, fizz: .25 };
const PRIO = { land: 1, burp: 7, pop: 3, plunge: 3, jet: 3, fizz: 2, near: 3, bump: 4, pick: 5, hit: 8, gone: 9, lost: 9, chew: 9, gulp: 9, zone: 6, plop: 9, splash: 8, flush: 9 };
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

  /* ---- what is heard where: at its place on the rim, left to right. Two on an upright phone: in the middle */
  let match = null; const at = { pan: 0 }, MID = { pan: 0 }, upright = () => typeof document !== 'undefined' && document.documentElement.classList.contains('is-upright'), side = (a) => { at.pan = upright() ? 0 : -Math.sin(num(a)) * .5; return at; }, of = (p) => side(match && match.players[p] ? match.players[p].a : 0);
  const who = (p) => Math.max(0, ANIMALS.indexOf(((match && match.players[p]) || {}).friend)), PICK = { sweet: 0, flip: 1, heart: 2, milk: 2 };
  function meet(m) { known = match = m; paused = false; desk.wake(); desk.hush(false); clearTimeout(timer); hush(.4); scene = 'play'; bank.tune('play'); for (let p = 0; p < m.players.length; p++) bank.cast(who(p)); }
  /** things land all the time: only what lands close to somebody is heard */
  const close = (e) => { let d = 9; for (const q of match.players) { const w = Math.abs(((q.a - e.a) % TAU + TAU * 1.5) % TAU - Math.PI); d = Math.min(d, w - e.w); } return d; };
  const ON = {
    count: () => make('chew', MID), go: () => { make('gulp', MID); ask('play'); }, zone: (e) => { if (e.zone) make('zone', MID); },
    hit: (e) => { make('hit', of(e.p)); if (e.hearts < 1) return; make('groan', of(e.p), { step: who(e.p), gain: .4, delay: .1 }); }, near: (e) => make('near', of(e.p), { gain: .8 }), pick: (e) => make('pick', side(e.a), { step: PICK[e.kind] || 0, spread: 0 }), clean: (e) => make('clean', of(e.p), { spread: 0 }),
    flip: (e) => make('flip', of(e.p)), flop: (e) => make('flop', side(e.a)), empty: (e) => make('empty', of(e.p)), gum: (e) => make('gum', of(e.p)), free: (e) => make('free', of(e.p)), bump: (e) => make('bump', side(e.a), { step: e.k > .5 ? 1 : 0, gain: .5 + .5 * num(e.k, .5) }), shove: (e) => { make('shove', of(e.p)); make('cheer', of(e.p), { step: who(e.p), gain: .5, delay: .2 }); },
    burp: () => { make('burp', MID); desk.duck(.6, .8); }, big: () => make('zone', MID), coat: (e) => make('fizz', of(e.p)),
    land: (e) => { if (e.kind === 'bubble') make('pop', side(e.a), { gain: .7 }); else if (e.kind === 'jet') make('jet', MID, { gain: .7 }); else if (e.kind === 'tablet') make('fizz', side(e.a)); else if (e.fall) make('plunge', side(e.a), { gain: .8 }); else if (e.kind === 'fold') make('land', side(e.a), { step: 1, gain: .6, lane: 2 }); else if (e.kind === 'squeeze') make('land', MID, { step: 1, gain: .8, lane: 1 }); else { const d = close(e); if (d < .7) make('land', side(e.a), { gain: .9 - d }); } },
    gone: (e) => { make('gone', side(e.a)); desk.duck(.5, 1); }, back: (e) => make('back', of(e.p)), lost: () => { make('lost', MID); hush(.8); make('groan', MID, { step: who(0), gain: .8, delay: .5 }); }, out: () => { make('gulp', MID); desk.duck(.35, 3); },
    plop: (e) => make('plop', MID, { step: e.big > 1.05 ? 1 : 0, lane: e.p }), splash: (e) => { make('splash', MID, { step: e.big > 1.05 ? 1 : 0, lane: e.p }); make('cheer', MID, { step: who(e.p), gain: .7, delay: .35, lane: e.p }); }, over: () => { hush(1); if (match.state.why === 'out') make('flush', MID, { spread: 0 }); },
  };

  const api = {
    unlock() { desk.unlock(); strike(); idle(); },
    /** once a step, with the events of the run and then of the stage */
    handle(events, m) {
      const t0 = performance.now(); if (m && m !== known) meet(m); if (!m) return;
      for (const e of events || []) { const f = ON[e.type]; if (!f) continue; stats.events++; try { f(e); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } }
      stats.handleMs = Math.max(stats.handleMs * .99, performance.now() - t0);
    },
    /** 'title', 'play' (quiet until the run has begun: its tune starts at the gulp), 'result' with 'won' or 'lost', 'none' */
    music(what, extra) {
      scene = what; paused = false; desk.wake(); desk.hush(false); if (what !== 'play') known = match = null;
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
