// Sound for Who Dealt It?: createAudio(). Everything is synthesised here, or made of the owner's recordings (sounds.js, recordings.js), ahead of time by a
// worker into bank.js, and played through the desk (engine.js); the music is tunes.js. (Cut down from Round the Bend's, poodrain/js/audio/index.js.)
//   unlock(), handle(events, round), music(scene, extra), setVolume(bus, v), pause(bool), play(name, { step })
// THE RULE: nobody may learn from the loudspeaker what the screen does not show. There is no sound for 'deal'; a cloud is heard when it is seen, and always
// from the middle, the same whoever dealt it; the score rings late, as it shows. dev/audio-test.mjs checks it.
// HEAT: nothing is held; the title tune ends after four turns; with nothing left to play the context is suspended two seconds later.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { ANIMALS, SOUNDS } from './sounds.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { fart: .09, gas: 1, score: .3, huff: 1, tick: .4, groan: .4, cheer: 1 }, PRIO = { gas: 1, huff: 2, score: 3, tick: 4, door: 4, fart: 6, groan: 6, cheer: 7, point: 9, right: 9, wrong: 9, go: 8, flush: 8 };

export function createAudio({ context = null } = {}) {
  const volumes = { music: .6, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), last = {};
  let scene = '', paused = false, known = null, want = null, tune = null, timer = 0, oops = 0, who = 0;
  if (!context) setTimeout(() => { bank.stock(); bank.tune('play'); }, 400);

  /* ---- the desk sleeps when nobody needs it ---- */
  function idle() { clearTimeout(timer); if (context) return; let tries = 0; const f = () => { if ((scene === 'play' && !paused) || (tune && !paused)) return; if (!desk.rest() && tries++ < 6) timer = setTimeout(f, 1500); }; timer = setTimeout(f, 2000); }
  /* ---- music ---- */
  function hush(secs) { want = null; if (tune) { tune.stop(secs); tune = null; } }
  function ask(name) { hush(.6); want = name; bank.tune(name).then(strike, () => {}); }
  function strike() { if (!want || !desk.ctx) return; const name = want, b = bank.tuneBuffer(desk.ctx, name); if (!b) return; want = null; tune = desk.tune(b, { loop: name === 'title' || name === 'play', turns: name === 'title' ? 4 : 0, over: () => { tune = null; idle(); } }); }

  /** make one noise, in the middle. o: { step, gain, rate, delay, most, spread (random detune) } */
  function make(name, o = {}) {
    if (!desk.live || !SOUNDS[name]) return; const delay = o.delay || 0, t = desk.ctx.currentTime + delay; if (t - (last[name] ?? -9) < (GAP[name] ?? .045)) return; last[name] = t;
    const spread = o.spread ?? .03, b = bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)); if (b) desk.play(b, { name, gain: clamp(o.gain ?? 1, 0, 1), rate: clamp((o.rate ?? 1) * R(1 - spread, 1 + spread), .6, 1.3), pan: 0, prio: PRIO[name] ?? 5, delay, most: o.most ?? 4 });
  }
  function meet(r) { known = r; paused = false; desk.wake(); desk.hush(false); clearTimeout(timer); hush(.4); scene = 'play'; who = Math.max(0, ANIMALS.indexOf(r.friend)); bank.cast(who); bank.tune('play'); }
  const ON = {
    go: () => { make('go', { spread: 0 }); ask('play'); }, gas: () => make('gas', { gain: .7 }), cloud: (e) => make('fart', { step: e.big ? 1 : 0, gain: e.big ? .9 : .65 }), score: () => make('score', { spread: 0, gain: .7 }), tick: () => make('tick', { spread: 0 }),
    point: () => { make('point'); desk.duck(.25, 1.4); }, wrong: () => { make('wrong'); make('groan', { step: who, gain: .6, delay: .5 }); }, huff: () => make('huff', { gain: .7, delay: .4 }), out: () => make('door', { gain: .7 }),
    over: (e, r) => { hush(1); const why = r.over && r.over.why; if (why === 'caught') { make('right', { spread: 0 }); make('groan', { step: who, gain: .7, delay: .5 }); } else if (why === 'dealt') { make('flush', { step: 1 }); make('cheer', { step: who, delay: .6 }); } else make('flush', { step: 0, gain: .8 }); },
  };
  return {
    unlock() { desk.unlock(); strike(); idle(); },
    /** once a step, with the round's events */
    handle(events, r) { if (!r) return; if (r !== known) meet(r); for (const e of events || []) { const f = ON[e.type]; if (f) try { f(e, r); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } } },
    /** 'title', 'play' (quiet until the round has begun: its tune starts at Go), 'result' with 'won', 'lost' or 'none' */
    music(what, extra) { scene = what; paused = false; desk.wake(); desk.hush(false); if (what !== 'play') known = null; if (what === 'title') ask('title'); else if (what === 'result' && extra !== 'none') ask(extra === 'lost' ? 'lost' : 'won'); else hush(.5); idle(); },
    setVolume(bus, v) { if (!(bus in volumes)) return; volumes[bus] = clamp(num(v), 0, 1); desk.volume(bus); },
    pause(on) { paused = !!on; if (!on) desk.wake(); desk.hush(!!on); if (on) idle(); else clearTimeout(timer); },
    play(name, o = {}) { make(name, o); }, volumes, desk, bank, listens: Object.keys(ON), get playing() { return !!tune; },
  };
}
