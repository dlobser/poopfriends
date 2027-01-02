// Sound for Poop Dig: createAudio(). Effects and instruments are made ahead of time by a worker (sounds.js, kit.js -> bank.js) and played through the desk (engine.js); the
// tunes are played note by note (score.js, band.js). This file decides what an event sounds like, how loud, how low, and where.
//   unlock(), handle(events, world, stage) once a frame, music('title' | 'play' | 'result', 'best' | 'over'), setVolume('music' | 'fx', v), pause(on), play(name)
// The mix: a danger you have to hear, then what the hero does, then the tune, then what creatures do where you are not looking. Chewing goes on for most of a game: it stays under the
// tune, no two bites are alike, and it sinks a little while it goes on (MUNCH).
// HEAT: a quiet tune ends by itself; with nothing left to play (a menu, a pause) the context is suspended two seconds later, and on a hidden page at once.
//   dev/sound-test.mjs measures all of it. Nobody has listened to it yet.
import { FIELD, GUT } from '../core/catalog.js';
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createBand } from './band.js';
import { ANIMALS, BITES, SOUNDS } from './sounds.js';
import { KEYS, WEAR } from './score.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { bite: .06, splat: .05, gnaw: .13, plop: .07, strain: .4, push: 1.4, groan: .6, cheer: .6, coat: .03, full: 2.5, glint: .2, wake: .12, dash: .2, clink: .09, thud: .07, smash: .06, flow: 2.5, daze: .2, gulp: .2, boing: .1, shatter: .1, burst: .08 };
const PRIO = { gnaw: 0, splat: 1, glint: 2, wake: 2, bite: 3, plop: 4, toot: 4, full: 4, strain: 4, push: 5, shed: 4, wash: 4, coat: 7, set: 8, nugget: 6, crack: 5, wobble: 9, fall: 8, land: 10, warn: 10, fizz: 9, ouch: 9, spare: 8, treat: 7, dash: 5, big: 8, ready: 4, smash: 6, bell: 7, take: 5, power: 7, boing: 5, thud: 5, fuse: 10, burst: 10, shatter: 6, daze: 5, clink: 5, split: 7, gulp: 5, aim: 10, flow: 1 };
/** the chewing: how loud the first bite is, how far it sinks, over how many bites; and one jaw is a little higher and softer than the other */
const MUNCH = { first: 1.12, low: .84, over: 18, jaw: [[1, .95], [.8, 1.07]] };

export function createAudio({ context = null, light = !context && typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches } = {}) {
  const volumes = { music: .7, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context, light }), band = createBand(desk, bank), last = {}, stats = { events: 0, handleMs: 0 };
  let scene = '', paused = false, known = null, timer = 0, oops = 0, want = null, back = null, later = 0, tries = 0, total = 1, H = [], tick = 0; const held = { wobble: new Map(), fall: new Map(), warn: new Map(), fizz: new Map(), fuse: new Map(), aim: new Map() }; band.world.light = light;
  if (!context) setTimeout(() => bank.stock(), 150);

  /* ---- the desk sleeps when nobody needs it ---- */
  function idle() { clearTimeout(timer); if (context) return; let n = 0; const f = () => { if (!paused && (scene === 'play' || band.mode || band.live.size)) { timer = setTimeout(f, 2000); return; } if (!desk.rest() && n++ < 6) timer = setTimeout(f, 1500); }; timer = setTimeout(f, 2000); }

  /** make one noise. o: { step, gain, rate, delay, most, spread (random detune), lane, pan } */
  function make(name, o = {}) {
    if (!desk.live || !SOUNDS[name]) return null; const delay = o.delay || 0, t = desk.ctx.currentTime + delay, k = name + (o.lane ?? ''); if (t - (last[k] ?? -9) < (GAP[name] ?? .045)) return null; const gain = clamp(o.gain ?? 1, 0, 1.2); if (gain < .02) return null; last[k] = t;
    const spread = o.spread ?? .03, rate = clamp((o.rate ?? 1) * R(1 - spread, 1 + spread), .6, 1.5), b = bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)); return b ? desk.play(b, { name, gain, rate, pan: o.pan ?? 0, prio: PRIO[name] ?? 5, delay, most: o.most ?? 4 }) : null;
  }
  /** one that may have to stop early */
  const hold = (name, id, o) => { let_go(name, id); const v = make(name, { ...o, lane: id }); if (v) held[name].set(id, v); }, let_go = (name, id, tau = .03) => { const v = held[name].get(id); if (v) { v.fade(tau); held[name].delete(id); } };
  const pan = (e) => clamp(num(e.x, FIELD.W / 2) / FIELD.W * 2 - 1, -1, 1) * .6, inKey = () => Math.pow(2, band.shift / 12), tune = (o) => ({ rate: inKey(), spread: 0, ...o });
  const voice = (k) => Math.max(0, ANIMALS.indexOf(H[k] && H[k].friend)), each = () => (H.length > 1 ? .86 : 1);
  /** 0..1: how near the nearest hero is */
  const near = (e, w) => { let d = 1e9; for (const h of w.heroes) if (h.state === 'up') d = Math.min(d, Math.hypot(h.x - e.x, h.y - e.y)); return clamp(1.1 - d / 640, .15, 1); };

  function meet(w) {
    known = w; H = w.heroes.map((h) => ({ friend: h.friend, bites: 0, lastBite: -9, lastPoop: -9 })); total = Math.max(1, w.creatures.length); paused = false; back = null; clearTimeout(timer); for (const n in held) for (const id of [...held[n].keys()]) let_go(n, id); band.stop(.08); band.fresh(); band.world.fill = 0; band.world.last = false; desk.wake(); desk.hush(false); scene = 'play'; H.forEach((_, k) => bank.cast(voice(k)));
  }
  const strikeUp = (w) => { const f = num(w.cake && w.cake.flavour) % KEYS.length; mood(w); band.go(KEYS[f], WEAR[f]); };
  /** the tune fills out as they are beaten, and hurries when one is left */
  const mood = (w) => { const n = w.creatures.length, done = Math.max(0, total - n); band.world.fill = !done ? 0 : Math.min(3, 1 + Math.floor(3 * (done - 1) / Math.max(1, total - 2))); band.world.last = n === 1 && total > 1; };

  /* ---- what each event sounds like */
  const ON = {
    serve(e, w) { total = Math.max(1, e.creatures); for (const n in held) for (const id of [...held[n].keys()]) let_go(n, id, .06); band.stop(.12); band.key(KEYS[e.flavour % KEYS.length]); band.sting('serve'); make('plate', { gain: .8 }); void w; },
    go: (e, w) => strikeUp(w),
    bite(e) {
      const h = H[e.k], t = desk.ctx ? desk.ctx.currentTime : 0; if (!h) return; if (e.first || t - h.lastBite > .5) h.bites = 0; h.lastBite = t; const n = h.bites++, [g, r] = MUNCH.jaw[n & 1], sunk = MUNCH.first + (MUNCH.low - MUNCH.first) * Math.min(1, n / MUNCH.over);
      make('bite', { step: BITES[e.mat] ?? 0, gain: each() * g * sunk * R(.86, 1.08) * (.92 + .16 * num(e.power)), rate: r, spread: .055, pan: pan(e), lane: e.k, most: 3 });
    },
    full: (e) => make('full', { gain: .7 * each(), pan: pan(e), lane: e.k }),
    /** the last ones in the gut are higher: you hear that it runs out */
    poop(e) { const h = H[e.k], t = desk.ctx ? desk.ctx.currentTime : 0, dry = 1 + .035 * Math.max(0, 8 - num(e.left, GUT.holds)); if (!h) return; const first = t - h.lastPoop > .6; h.lastPoop = t; if (!(first && make('toot', { gain: .95 * each(), rate: Math.min(1.25, dry), pan: pan(e), lane: e.k, spread: .06 }))) make('plop', { gain: .95 * each(), rate: dry, spread: .05, pan: pan(e), lane: e.k }); },
    strain(e) { make('strain', { step: e.why === 'blocked' ? 1 : 0, gain: .8 * each(), pan: pan(e), lane: e.k, spread: .05 }); make('push', { step: voice(e.k), gain: .75 * each(), pan: pan(e), lane: e.k, delay: .02 }); },
    lump: (e) => make('splat', { step: e.into === 'poop' ? 1 : /cake|crumb/.test(e.into) ? 0 : 2, gain: .2 + .4 * num(e.power), spread: .1, pan: pan(e), most: 3 }),
    coat(e) { let_go('warn', e.c); let_go('aim', e.c); if (e.step < 4) make('coat', tune({ step: e.step - 1, gain: .84 + .05 * e.step, pan: pan(e), lane: e.c })); },
    shed: (e) => make('shed', tune({ step: e.step, gain: .45, pan: pan(e), lane: e.c })), wash: (e) => make('wash', { gain: .55, pan: pan(e), lane: e.c }),
    set(e) { let_go('warn', e.c); let_go('fizz', e.c); make('set', tune({ step: e.band, gain: .62 + .3 * num(e.power), pan: pan(e) })); },
    nugget: (e) => make('nugget', tune({ gain: .85, pan: pan(e) })), nuggetGone: (e) => make('crack', { gain: .4, pan: pan(e) }), crumble: (e) => make('crack', { gain: .9, pan: pan(e) }),
    wobble: (e) => e.power < .3 ? null : hold('wobble', e.i, { gain: .92, spread: 0, rate: 1, pan: pan(e) }), settle: (e) => let_go('wobble', e.i, .05),
    fall(e) { let_go('wobble', e.i, .02); hold('fall', e.i, { gain: .8, spread: .01, pan: pan(e) }); },
    flat(e) { let_go('warn', e.c); let_go('fizz', e.c); make('splat', { step: 1, gain: .8, pan: pan(e), lane: 'flat' + e.count }); },
    land(e) { let_go('fall', e.i, .015); let_go('wobble', e.i, .02); const soft = e.what && !/boil|glass|nug/.test(e.what); const n = Math.min(3, Math.max(num(e.n), e.heroes ? 1 : 0)), p = num(e.power, .5); make(soft && !n ? 'thud' : 'land', { step: soft && !n ? 0 : n, gain: n ? 1.1 : .5 + .35 * p, rate: 1.06 - .1 * p, spread: .015, pan: pan(e) * .6 }); if (n) desk.duck(.35, .6); if (e.n > 1) band.sting('many', .12); },
    wake: (e, w) => make('wake', { step: { fizzer: 1, scooter: 1, bit: 1, borer: 2, lurker: 2, snail: 2, guzzler: 2 }[e.kind] || 0, gain: .3 + .3 * near(e, w), pan: pan(e), lane: e.c }),
    last() { band.sting('last', .02, band.shift, .7); },
    chew: (e, w) => make('gnaw', { step: /borer|guzzler|lurker/.test(e.kind) ? 1 : 0, gain: (w.creatures.length === 1 ? .8 : .6) * near(e, w), spread: .1, pan: pan(e), lane: e.c, most: 2 }),
    fizzWarn: (e) => hold('warn', e.c, { gain: 1, spread: 0, pan: pan(e) }), fizz(e) { let_go('warn', e.c, .02); hold('fizz', e.c, { gain: .9, pan: pan(e) }); }, fizzEnd: (e) => let_go('fizz', e.c, .05),
    hurt(e) { make('ouch', { step: e.by === 'fizz' ? 1 : e.by === 'sweet' ? 2 : 0, gain: 1, pan: pan(e), lane: e.k }); make('groan', { step: voice(e.k), gain: .9, pan: pan(e), delay: .16, lane: e.k }); desk.duck(.35, .9); },
    back: (e) => make('back', tune({ gain: .75, pan: pan(e), lane: e.k })), out: (e) => make('out', { gain: .8, pan: pan(e), delay: .1, lane: e.k }),
    treatSeen: (e) => make('glint', tune({ gain: .8, pan: pan(e) })), treat: (e) => make('treat', tune({ gain: .95, pan: pan(e) })),
    spare(e) { make('spare', tune({ gain: 1, pan: pan(e) * .5 })); make('cheer', { step: voice(e.k), gain: .75, pan: pan(e) * .5, delay: .5, lane: e.k }); },
    cleared(e, w) { for (const n in held) for (const id of [...held[n].keys()]) let_go(n, id, .06); band.stop(.05); band.sting('cleared', .06); w.heroes.forEach((h, k) => { if (h.lives > 0) make('cheer', { step: voice(k), gain: .7, delay: .55 + .12 * k, lane: k, pan: pan(h) }); }); },
    dash: (e) => make('dash', { gain: .8 * each(), pan: pan(e), lane: e.k, spread: .06 }), big: (e) => make('big', { gain: 1, pan: pan(e), lane: e.k, spread: .05 }), ready: (e) => make('ready', tune({ gain: .7 * each(), pan: pan(e), lane: e.k })),
    crack: (e) => make('smash', { step: 0, gain: .7, pan: pan(e), spread: .08 }), smash: (e) => make('smash', { step: 1, gain: .75, pan: pan(e), spread: .06 }), bell: (e) => make('bell', tune({ gain: .9, pan: pan(e) })), trap: (e) => make('splat', { step: 1, gain: .6, pan: pan(e) }),
    pick: (e) => make('take', tune({ gain: .9, pan: pan(e) })), lift: (e) => make('take', tune({ gain: .8, pan: pan(e) })), letgo: (e) => make('take', tune({ step: 1, gain: .8, pan: pan(e) })), power: (e) => make('power', tune({ step: ['pepper', 'mouth', 'jelly'].indexOf(e.what), gain: .95, pan: pan(e) })),
    saved(e) { make('boing', { gain: 1, pan: pan(e) }); make('splat', { step: 1, gain: .5, pan: pan(e), lane: 'saved' }); }, daze: (e, w) => make('daze', { gain: .4 + .5 * near(e, w), pan: pan(e), lane: e.c }), clink: (e) => make('clink', { gain: .8, pan: pan(e), lane: e.c, spread: .05 }),
    split(e) { let_go('warn', e.c); make('split', tune({ gain: .95, pan: pan(e) })); }, gulp: (e, w) => make('gulp', { gain: .35 + .5 * near(e, w), pan: pan(e), lane: e.c }), aim: (e) => hold('aim', e.c, { gain: 1, spread: 0, pan: pan(e) }), lunge(e) { let_go('aim', e.c, .02); make('dash', { gain: .8, rate: .8, pan: pan(e), lane: e.c }); },
    thud(e) { let_go('fall', e.i, .015); make(e.what === 'jelly' ? 'boing' : 'thud', { gain: .8, pan: pan(e), lane: e.i }); }, fuse: (e) => hold('fuse', e.i, { gain: 1, spread: 0, pan: pan(e) }), burst(e) { let_go('fuse', e.i, .015); make('burst', { gain: 1, pan: pan(e) * .6 }); desk.duck(.35, .6); if (e.n > 1) band.sting('many', .12); },
    slick: (e) => make('shatter', { gain: .9, pan: pan(e) }), flow: (e, w) => make('flow', { gain: .25 + .35 * near(e, w), pan: pan(e) }),
    over() { for (const n in held) for (const id of [...held[n].keys()]) let_go(n, id, .1); band.stop(.35); },
  };

  /* ---- music asked for by a scene, once the desk is awake and the instruments are there */
  function strike() {
    clearTimeout(later); if (!want || !desk.ctx) return; if (!desk.live || !bank.ready()) { if (!context && tries++ < 600) later = setTimeout(strike, 120); return; } const w = want; want = null; tries = 0;
    if (w === 'title') band.quiet('title', 1, 0, idle); else { band.stop(.05); band.key(0); band.sting(w, .05, 0); if (w === 'best') make('cheer', { step: voice(0), gain: .7, delay: 1.5 }); band.quiet(w, 1, w === 'best' ? 3.1 : 2.6, idle); }
  }
  return {
    unlock() { const was = desk.live; desk.unlock(); if (!was || want) { tries = 0; strike(); if (scene !== 'play') idle(); } },
    /** once a frame, with everything that happened since the last */
    handle(events, w) {
      const t0 = performance.now(); if (!w) return; if (w !== known) meet(w);
      for (const e of events || []) { const f = ON[e.type]; if (!f) continue; stats.events++; try { f(e, w); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } }
      if (desk.live && w.phase === 'play') { mood(w); if (!band.mode && !paused && tick++ % 20 === 0 && bank.ready()) strikeUp(w); band.tick(); }      // (the desk was still asleep, or the instruments were not made yet, when the cake began)
      stats.handleMs = Math.max(stats.handleMs * .99, performance.now() - t0);
    },
    music(what, extra) {
      scene = what; paused = false; back = null; desk.wake(); desk.hush(false); want = null; if (what !== 'play') { known = null; if (what === 'title' && band.mode === 'quiet' && band.what === 'title') return; want = what === 'result' ? (extra === 'best' ? 'best' : 'over') : 'title'; if (what === 'title') band.stop(.1); strike(); } else band.stop(.1); idle();
    },
    setVolume(bus, v) { if (!(bus in volumes)) return; volumes[bus] = clamp(num(v), 0, 1); desk.volume(bus); },
    /** the game is paused: the tune holds its breath, and goes on from there */
    pause(on) { if (on === paused) return; paused = !!on; if (on) { back = band.hold(); desk.hush(true); idle(); } else { clearTimeout(timer); desk.wake(); desk.hush(false); if (back) back(); back = null; } },
    /** a menu's own sound: the press that wakes the desk is heard too */
    play(name, o = {}) { if (!SOUNDS[name]) return; desk.wake(); desk.soon(() => make(name, o)); if (scene !== 'play' || paused) idle(); },
    /** everything that is alive in the graph beside the desk itself */
    get alive() { return desk.voices.length * 3 + band.live.size * 2; },
    volumes, desk, bank, band, stats, get playing() { return band.mode === 'quiet' ? band.what : band.mode; },
  };
}
