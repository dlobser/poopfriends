// Sound for Poop Quest: createAudio(). The effects are made (sounds.js, voice.js; a few of the owner's recordings among them; ahead of time by
// a worker into bank.js) and played where they happen (engine.js); the music is Scraggle Band's (music.js).
// This file decides what an event of the game or the stage sounds like (CONTRACT.md 3.6, 4, 9): one line each in ON.
//   dev/audio-test.mjs and dev/audio-test.html measure all of it, and play it from buttons.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createMusic, TUNES } from './music.js';
import { CAST, SCALE, SOUNDS, TAPS } from './sounds.js';
import { loadRecordings } from './recordings.js';
import { AREAS, CREW, HERO, POOP_IDS, VIEW } from '../core/catalog.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** groups: how many voices at once, who gives way when all are taken (higher stays), and, for the little ones, how many of them all may start in
 *  a second before this group keeps quiet */
const GROUP = { tiny: { room: 5, prio: 1, small: 22 }, step: { room: 3, prio: 2, small: 30 }, corn: { room: 5, prio: 3, small: 80 }, fire: { room: 6, prio: 3, small: 34 }, call: { room: 4, prio: 4, small: 42 }, tap: { room: 4, prio: 2 }, voice: { room: 3, prio: 7 }, ui: { room: 6, prio: 8 }, big: { room: 5, prio: 9 } };
/** each sound: its group, the seconds before the same one (and lane) may start again, and how many of it at once */
const KIND = {
  step: ['step', .09, 2], hit: ['tiny', .045, 4], splat: ['tiny', .07, 3], whoosh: ['tiny', .15, 2], splash: ['fire', .12, 3], fire: ['fire', .1, 5], fart: ['fire', .5, 2], pat: ['fire', .07, 3],
  cluck: ['call', .7, 2], moo: ['call', .9, 2], honk: ['call', .5, 2], wind: ['call', .22, 3], squirt: ['call', .13, 3], lob: ['call', .2, 3],
  corn: ['corn', .048, 5], cob: ['corn', .12, 2], tap: ['tap', .035, 4], ding: ['ui', .12, 3], ouch: ['big', .15, 2], friend: ['big', 1, 1],
  munch: ['ui', .12, 2], snip: ['ui', .3, 1], full: ['ui', .8, 1], down: ['ui', .6, 1], revive: ['ui', .5, 1], alarm: ['ui', 1, 1], buy: ['ui', .12, 2], door: ['ui', 1, 1], swirl: ['ui', .25, 2], click: ['ui', .03, 3], back: ['ui', .03, 2], tick: ['ui', .05, 2],
};
const VOICE = ['voice', .5, 2], LOUDEST = 4.5;       // from this many little sounds a second on, each of them gets quieter, so that together they stay as loud
/** what each animal says (BEASTS); one that is not here says nothing */
const CRY = { chicken: 'cluck', cow: 'moo', goose: 'honk', wombat: 'moo', squirrel: 'cluck', goat: 'moo', rabbit: 'cluck', raptor: 'honk', bronto: 'moo' };
/** those that borrow a voice say it higher */
const PITCH = { wombat: .8, squirrel: 1.35, goat: 1.4, rabbit: 1.15, raptor: 1.3, bronto: .6 };

export function createAudio({ context = null, music: withMusic = !context } = {}) {
  const volumes = { music: .7, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), band = withMusic && typeof AudioBuffer !== 'undefined' ? createMusic() : null;
  const last = {}, cast = new Set(), stats = { events: 0, handleMs: 0, unknown: {}, made: {}, heat: 0 }, climb = { at: -9, n: 0 }; let oops = 0, game = null, stage = null, heat = 0, heatAt = 0, few = 0, tapped = 0, swam = null;
  const known = (who) => { const i = CAST.indexOf(who); if (i >= 0 && !cast.has(i)) { cast.add(i); if (!context) bank.cast(i); } return i; };
  if (!context) setTimeout(() => { bank.stock(); known(HERO.figure); }, 200);
  const oopsie = (what, err) => { if (oops++ < 3) console.warn('sound:', what, err); };

  /** make one noise. at: { pan, far }; o: { step, gain, rate, delay, spread (random detune), lane, gap } */
  function make(name, at = {}, o = {}) {
    if (!desk.live || !Object.hasOwn(SOUNDS, name)) return null; const [group, gap0, most] = KIND[name] || VOICE, G = GROUP[group], t = desk.ctx.currentTime, k = name + '/' + (o.lane ?? ''); if (t - (last[k] ?? -9) < (o.gap ?? gap0)) return null;
    let gain = num(o.gain, 1), delay = num(o.delay); if (G.small) { if (heat > G.small || few++ > 5) return null; gain *= num(at.far, 1) * Math.min(1, Math.sqrt(LOUDEST / Math.max(1, heat))); if (!delay && group !== 'corn') delay = R(0, .022); } gain = clamp(gain, 0, 1); if (gain < .03) return null;
    last[k] = t; const spread = o.spread ?? (G.small ? .07 : .025), rate = clamp(num(o.rate, 1) * R(1 - spread, 1 + spread), .55, 1.4);
    const v = desk.play(bank.take(desk.ctx, name, clamp(Math.round(num(o.step)), 0, SOUNDS[name][2] - 1)), { name, gain, rate, pan: at.pan ?? 0, prio: G.prio, delay, most, group, room: G.room, small: !!G.small });
    if (v) { if (G.small) heat += 1; const m = name + ' ' + (o.step ?? 0); stats.made[m] = (stats.made[m] || 0) + 1; } return v;
  }
  /** a noise out of a friend's own throat: yours, whatever you are dressed as, or another's */
  const voice = (name, at, o = {}, who = HERO.figure) => { const i = known(who); return i < 0 ? null : make(name, at, { step: i, ...o }); };
  const cry = (e, at, o) => { if (Object.hasOwn(CRY, e.animal || '')) make(CRY[e.animal], at, PITCH[e.animal] ? { ...o, rate: num(o && o.rate, 1) * PITCH[e.animal] } : o); };
  /** in the key of the tune that plays */
  const tuned = (o = {}) => ({ spread: .003, rate: Math.pow(2, (band ? band.key : 0) / 12), ...o });
  /** where it happened: left or right on the screen, and (for the little ones) how far off it. An event with no place happened where you are. */
  function place(e) {
    const f = Number.isFinite(e.x) ? e : game && game.player; if (!f || !Number.isFinite(f.x) || !stage || typeof stage.toSheet !== 'function') return {};
    try { const q = stage.toSheet(f.x, num(f.y)), w = num(VIEW.w, 1600), h = num(VIEW.h, 900), sx = num(q && q[0], w / 2) / w, sy = num(q && q[1], h / 2) / h, off = Math.max(0, -sx, sx - 1, -sy, sy - 1); return { pan: clamp(sx * 2 - 1, -1, 1) * .6, far: clamp(1 - 1.6 * off, 0, 1) }; } catch { return {}; }
  }
  /** something big: the band and the little sounds step back for it */
  const makeRoom = (music, small, secs) => { desk.duck(music, secs); desk.duck(small, secs * .8, 'small'); };
  const indoors = (id) => !!(Object.hasOwn(AREAS, id || '') && AREAS[id].indoors);

  const ON = {
    // ---- poop
    fire: (e, at) => { make('fire', at, { step: Math.max(0, POOP_IDS.indexOf(e.poop)), lane: e.poop }); if (e.poop === 'pie' || e.poop === 'gas') make('fart', at, { step: 1, gain: .5 }); },
    splat: (e, at) => { const r = num(e.r, 40); if (r >= 70) make('pat', at); else make('splat', at, { step: r < 30 ? 0 : 1, lane: r < 30, spread: .12 }); },
    plunk: (e, at) => make('splash', at), hit: (e, at) => { if (e.kind !== 'stomp') make('hit', at, { gain: clamp(.6 + num(e.dmg, 1) / 4, .6, 1), spread: .12 }); },
    gas: (e, at) => make('fart', at, { step: 1, rate: .8 }), smash: (e, at) => { make('down', at, { rate: 1.2 }); make('hit', at, { step: 1, lane: 'smash' }); makeRoom(.7, .6, .6); },
    // ---- animals
    stomp: (e, at) => make('hit', at, { step: 1, lane: 'stomp' }), daze: (e, at) => { make('hit', at, { step: 1, lane: 'daze' }); cry(e, at, { rate: .78, lane: 'daze', delay: .08 }); }, wake: (e, at) => cry(e, at, { gain: .5 }),
    alert: (e, at) => cry(e, at), flee: (e, at) => cry(e, at, { rate: 1.12 }), wind: (e, at) => { const s = e.animal === 'cow' || e.animal === 'goat' ? 0 : 1; make('wind', at, { step: s, lane: s }); },
    lob: (e, at) => make('lob', at), squirt: (e, at) => make('squirt', at), bite: (e, at) => make('hit', at, { step: 1, lane: 'bite', gain: .7 }),
    // ---- you
    step: (e, at) => { if (!swam) make('step', at); }, jump: (e, at) => make('whoosh', at, { gain: .6 }), land: (e, at) => make('step', at, { rate: .7, lane: 'land' }),
    hurt: (e, at) => { make('ouch', at); voice('ow', at, { delay: .04, gain: .85 }); desk.duck(.6, .3, 'small'); },
    out: (e, at) => { make('down', at); voice('groan', at, { delay: .1 }); makeRoom(.45, .5, 1.3); }, home: () => make('revive', {}, { delay: .3 }),
    hungry: (e, at) => make('full', at, { step: 1 }), burn: (e, at) => make('fart', at, { gain: .3, gap: 2 }), full: (e, at) => { make('full', at); voice('mmm', at, { delay: 1, gain: .8 }); },
    eat: (e, at) => make('munch', at, { spread: .06 }), wear: (e, at) => make('swirl', at), strip: (e, at) => make('swirl', at, { rate: .8 }), blown: (e, at) => { make('alarm', at); makeRoom(.6, .7, .8); },
    // ---- things
    corn: (e, at) => {        // one after another they climb the scale, two octaves, and then go round at the top; a pause and it starts again
      const t = desk.ctx.currentTime, n = num(e.n, 1); if (t - climb.at > .7) climb.n = Math.floor(R(0, 1.99)) * 2; const top = SCALE.length - 1, k = climb.n <= top ? climb.n : top - [1, 2, 3, 4, 3, 2, 1, 0][(climb.n - top - 1) % 8];
      if (make('corn', at, tuned({ step: k }))) { climb.n++; climb.at = t; } if (n >= 5) make('cob', at, tuned({ lane: 'corn' }));
    },
    pickup: (e, at) => { if (!/^corn/.test(e.kind || '')) make('cob', at, tuned()); }, give: (e, at) => ON.pickup(e, at),      // (corn has an event of its own)
    plant: (e, at) => make('swirl', at, { rate: 1.2, gain: .7 }), shake: (e, at) => make('whoosh', at, { rate: 1.3 }), tip: (e, at) => make('click', at, { rate: 1.5 }), ripe: (e, at) => make('cob', at, tuned({ step: 1, lane: 'ripe', gain: .7, gap: .5 })),
    // ---- round four, all from what is there: the bus runs on what you would think it runs on
    fuel: (e, at) => { make('fart', at, { step: 1, rate: .7 + .1 * num(e.tank) }); make('cob', at, tuned({ step: 1, lane: 'fuel', delay: .15 })); }, liftoff: (e) => { for (let i = 0; i < 4; i++) make('fart', {}, { step: i & 1, rate: .6 + .1 * i, delay: i * .28, gap: 0, lane: 'lift' + i }); make('whoosh', {}, { rate: .6, delay: .3 }); if (e.kind === 'home') make('honk', {}, { rate: .6 }); makeRoom(.5, .5, 1.6); },
    cauldron: (e, at) => make('swirl', at, { rate: .8 }), seamstress: (e, at) => make('snip', at), stir: (e, at) => make('swirl', at, { rate: 1.3, gain: .5, gap: .12 }), brew: (e, at) => make('ding', at, tuned({ step: 0, lane: 'brew' })),
    fling: (e, at) => { make('whoosh', at, { rate: .7 }); cry({ animal: 'bronto' }, at, { gain: .8 }); }, pit: (e, at) => make('down', at, { rate: 1.3 }), light: (e, at) => make('cob', at, tuned({ step: 1, lane: 'light', gain: .6 })), end: () => { make('friend', {}); makeRoom(.3, .3, 1.9); },
    outhouse: () => make('door', {}), travel: () => make('swirl', {}), heal: (e, at) => make('cob', at, tuned({ step: 1, lane: 'heal' })),
    // ---- the kitchen
    tap: (e, at) => { const s = (tapped + 1 + Math.floor(R(0, TAPS.length - 1.01))) % TAPS.length; if (make('tap', at, tuned({ step: s, gain: R(.75, 1) }))) tapped = s; },       // never the same pitch twice running
    bake: (e, at) => make('ding', at, tuned({ step: num(e.oven) % SOUNDS.ding[2], lane: e.oven })), deliver: (e, at) => make('buy', at), buy: (e, at) => make('buy', at, { step: 1 }), sew: (e, at) => make('snip', at), nope: () => make('back', {}, { rate: .8, gap: .2 }),
    // ---- the world
    area: (e) => { if (!e.from) return; if (indoors(e.id) || indoors(e.from)) make('door', {}); else make('whoosh', {}, { rate: .8 }); }, bus: (e, at) => make('honk', at, { rate: .6 }),      // the bus: its horn still works (the goose's honk, lower)
    friend: (e, at) => { make('friend', {}); const c = Object.hasOwn(CREW, e.id || '') && CREW[e.id]; voice('yay', at, { delay: .9 }, c && known(c.figure) >= 0 ? c.figure : HERO.figure); makeRoom(.3, .3, 1.9); },
  };

  /** in and out of the water */
  function water() { const p = game.player, now = !!(p && p.swim); if (swam !== null && now !== swam) make('splash', place(p), { step: now ? 1 : 0, lane: 'you', gain: now ? 1 : .7 }); swam = now; }

  const api = {
    unlock() { if (desk.dead) return; const first = !desk.ctx; desk.unlock(); if (first && desk.ctx && band) band.attach(desk.ctx, desk.nodes.mus); },
    /** once a step: what happened, the game and the stage to look at. Nothing in here may throw, whatever comes in. */
    handle(events, g, s) {
      if (!desk.ctx || !desk.live) return; const t0 = performance.now();
      try {
        if (g !== game) swam = null; game = g && typeof g === 'object' ? g : null; stage = s && typeof s === 'object' ? s : null; few = 0; const now = desk.ctx.currentTime; heat *= Math.exp(-(now - heatAt)); heatAt = now; stats.heat = heat;
        if (game && Object.hasOwn(AREAS, game.area || '')) desk.place(indoors(game.area) ? 'indoors' : 'outdoors');
        if (game) water(); else swam = null;
        if (events && typeof events[Symbol.iterator] === 'function') for (const e of events) if (e && typeof e.type === 'string') { if (!Object.hasOwn(ON, e.type)) { stats.unknown[e.type] = (stats.unknown[e.type] || 0) + 1; continue; } stats.events++; try { ON[e.type](e, place(e)); } catch (err) { oopsie(e.type, err); } }
      } catch (err) { oopsie('handle', err); }
      stats.handleMs += (performance.now() - t0 - stats.handleMs) * .05;
    },
    /** 'title' | 'area' (extra: its id; one without a tune of its own gets the yard's); anything else: silence */
    music(scene, extra) {
      try {
        if (!band) return; const name = scene === 'title' ? 'title' : scene === 'area' ? (Object.hasOwn(TUNES, extra || '') ? extra : (AREAS[extra] || {}).tune || 'yard') : null; band.play(name);
        for (const n of name === 'title' ? ['yard', 'kitchen'] : name === 'kitchen' ? ['yard'] : name ? ['kitchen'] : []) band.load(n);       // the one that is likely to come next
      } catch (err) { oopsie('music', err); }
    },
    setVolume(k, v) { if (!Object.hasOwn(volumes, k) || !Number.isFinite(+v)) return; volumes[k] = clamp(+v, 0, 1); desk.volume(k); },
    volumes,
    /** any sound by name, for the page itself ('click', 'tick', 'back' ...). o: { step, gain, rate, pan }. A name it does not know: a click */
    play(name, o = {}) { try { if (desk.live) make(Object.hasOwn(SOUNDS, name || '') ? name : 'click', { pan: num(o && o.pan) }, { spread: 0, ...o }); } catch (err) { oopsie('play', err); } },
    get stats() { return { ...stats, ...desk.stats, voices: desk.voices.length, level: desk.level, context: desk.ctx ? desk.ctx.state : 'none', bank: bank.stats, music: band ? { ...band.state, tunes: band.info } : null }; },
    sounds: Object.keys(SOUNDS), events: Object.keys(ON), tunes: Object.keys(TUNES), desk, bank, band, ready: loadRecordings,
  };
  return api;
}
