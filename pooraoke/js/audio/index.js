// Sound for Pooraoke: createAudio(). The song (song.js: an <audio> element and an honest clock), the effects (samples made ahead by a worker,
// sounds.js, named.js, bank.js; played by engine.js; the farts are the owner's recordings), and the microphone that moves the singer's mouth
// (mic.js, hear.js). This file decides what an event of the show sounds like (CONTRACT.md sections 4 and 10).
//   node dev/audio-test.mjs, node dev/audio-page.mjs and dev/audio-test.html measure all of it, and play it from buttons.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine, taper } from './engine.js';
import { createMic } from './mic.js';
import { createSong } from './song.js';
import { ANIMALS as WHO, SOUNDS } from './sounds.js';
import { ALSO, FROM, NAMED, NAMES } from './named.js';
import { ANIMALS, POOPS, VIEW } from '../core/catalog.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a), one = (list) => list[Math.floor(Math.random() * list.length)];
/** the first step whose limit is over v */
const upTo = (v, ...limits) => { const i = limits.findIndex((l) => v < l); return i < 0 ? limits.length : i; };
/** seconds that must pass before the same sound may start again (for one friend) */
const GAP = { step: .16, splat: .07, plop: .05, squish: .2, pip: .04, quake: .6, strain: 1.1, hooray: .8, yelp: .8, effort: .4, whoosh: .12, fart: .12, bigfart: .4, pile: .4, jet: .5, pellets: .5, cube: .5, flood: 1.5, mountain: 1.5, mop: .45, confetti: .3 };
/** who gives way when there are too many (higher stays), and the family a sound belongs to (engine.js FAMILY: so many of each at once) */
const PRIO = { step: 1, thud: 2, whoosh: 2, effort: 2, clack: 4, pip: 3, plop: 4, splat: 4, squish: 3, mop: 6, strain: 4, yelp: 4, hooray: 5, fart: 7, bigfart: 9, pile: 8, jet: 8, pellets: 8, cube: 8, flood: 9, mountain: 9, confetti: 7, quake: 5 };
const KIN = { step: 'feet', thud: 'feet', whoosh: 'air', slip: 'air', pip: 'wet', plop: 'wet', splat: 'wet', squish: 'wet', clack: 'wet', mop: 'wet', glug: 'wet', fart: 'big', bigfart: 'big', pile: 'big', jet: 'big', pellets: 'big', cube: 'big', flood: 'big', mountain: 'big', strain: 'throat', hooray: 'throat', yelp: 'throat', effort: 'throat', '* applause': 'people', '* cheer': 'people', '* gasp': 'people', '* aww': 'people', '* boo': 'people', '* laugh track': 'people' };
/** a big friend's feet, thuds and farts are lower: playback speed from their size in the catalog */
const size = (id) => num(ANIMALS[id] && ANIMALS[id].size, 1), heft = (id) => clamp(1 / Math.pow(size(id), .8), .8, 1.18);
/** what the poops are called: by the catalog's id or by its kind */
const KIND = Object.fromEntries(Object.entries(POOPS).flatMap(([id, p]) => { const s = { pile: 'pile', liquid: 'jet', pellets: 'pellets', cube: 'cube', flood: 'flood', huge: 'mountain' }[p.kind] || 'pile'; return [[id, s], [p.kind, s]]; }));

export function createAudio({ context = null, route = false } = {}) {
  const volumes = { music: .8, fx: .6 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context, busy: () => !!(song && song.playing) || !!(mic && mic.on) });
  const song = context ? null : createSong({ onEnd: () => api.onEnd && api.onEnd(), onError: (e) => api.onError && api.onError(e), onState: (p) => api.onState && api.onState(p) }), mic = song && createMic({ desk, song });
  const last = {}, cast = new Set(), stats = { events: 0, handleMs: 0, unknown: {}, missing: 0 }; let oops = 0;
  if (song) { song.volume = taper(volumes.music); setTimeout(() => bank.stock(), 100); }

  /** make one noise. at: { pan }; o: { step, gain, rate, delay, most, spread (random detune), lane, gap } */
  function make(name, at = {}, o = {}) {
    if (!desk.live || !Object.hasOwn(SOUNDS, name)) return null; const t = desk.ctx.currentTime, k = name + '/' + (o.lane ?? ''); if (t - (last[k] ?? -9) < (o.gap ?? GAP[name] ?? .045)) return null;
    const spread = o.spread ?? .03, rate = (o.rate ?? 1) * R(1 - spread, 1 + spread), gain = clamp(o.gain ?? 1, 0, 1); if (gain < .02) return null;
    const b = bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)); if (!b) { stats.missing++; return null; }
    last[k] = t; return desk.play(b, { name, family: KIN[name] || 'other', gain, rate: clamp(rate, .45, 2.2), pan: at.pan ?? 0, prio: o.prio ?? PRIO[name] ?? 5, delay: o.delay, most: o.most ?? 3 });
  }
  const idx = (who) => { const i = WHO.indexOf(who); if (i >= 0 && !cast.has(i)) { cast.add(i); if (!context) bank.cast(i); } return i; };
  const voice = (name, e, at, o = {}) => { const i = idx(e.who); return i < 0 ? null : make(name, at, { step: i, lane: e.who, spread: .025, most: 2, ...o }); };
  /** x comes as a fraction of the frame, or (if somebody forgot) in units */
  const place = (e) => { let x = num(e.x, .5); if (Math.abs(x) > 2) x /= VIEW.w; return { pan: clamp(x * 2 - 1, -1, 1) * .6 }; };

  const toot = (e, at, s) => { s = clamp(Math.round(s), 0, 4); return make(s > 3 ? 'bigfart' : 'fart', at, { step: s > 3 ? 0 : s, rate: heft(e.who), spread: .05, lane: e.who }); };
  const ON = {
    // ---- getting about: hardly heard, the drums do it better
    step: (e, at) => make('step', at, { step: Math.max(0, ['walk', 'run', 'sneak', 'hop', 'waddle'].indexOf(e.gait)), lane: e.who, rate: heft(e.who), spread: .07, gain: .35 }),
    land: (e, at) => { const z = num(e.size, 1); make('thud', at, { step: upTo(z, .7, 1.12), gain: clamp(.25 + .4 * z, .3, .8), rate: heft(e.who), lane: e.who }); },
    enter: (e, at) => { if (/top/.test(e.from)) make('whoosh', at, { step: 2, lane: e.who, gain: .7 }); }, exit() { /* they walk off: that is their feet */ },
    whoosh: (e, at) => make('whoosh', at, { step: 4, lane: e.who }), boing: (e, at) => make('* boing', at, { rate: heft(e.who) * 1.1, gain: .55, lane: e.who, gap: .3, prio: 3 }),
    slip: (e, at) => { make('slip', at, { lane: e.who, gap: .4 }); voice('yelp', e, at, { delay: .08, gain: .7 }); },
    // ---- the heart of it
    strain: (e, at) => voice('strain', e, at, { gain: .8 }),
    fart: (e, at) => toot(e, at, one([1, 1, 2, 2, 0, 3]) * .6 + 1.1 * num(e.size, 1) * size(e.who) - .4), bigfart: (e, at) => toot(e, at, 4),
    poop: (e, at) => {       // (its size has the friend's in it already: js/show/pooping.js)
      const name = KIND[e.kind] || 'pile', big = name === 'flood' || name === 'mountain', z = num(e.size, 1), long = num(e.dur, z * .9);
      make(name, at, { step: name === 'pile' ? upTo(z, .93, 1.1) : name === 'jet' ? upTo(long, .85, 1.3) : big ? upTo(num(e.dur, 2.4 * z), 2.2) : 0, rate: Math.sqrt(heft(e.who)), lane: e.who }); if (big) make('quake', at, { gain: .7, delay: .1 });
    },
    // (a jet or a flood that `poop` has already said is not said again)
    squirt: (e, at) => { const t = desk.ctx.currentTime; if (t - Math.max(last['jet/' + e.who] ?? -9, last['flood/' + e.who] ?? -9) > 1.4) make('jet', at, { step: 0, lane: e.who, rate: Math.sqrt(heft(e.who)) }); },
    plop: (e, at) => { if (e.n) return make('pip', at, { spread: .1, most: 4 }); const z = num(e.size, 1), kind = KIND[e.kind]; if (kind === 'cube') return make('clack', at, { gain: clamp(z, .25, 1), spread: .05 }); const s = kind === 'pellets' || z < .45 ? 0 : kind === 'mountain' || z > 2.6 ? 3 : upTo(z, .85) + 1; make('plop', at, { step: s, gain: s ? 1 : clamp(1 - .25 * num(e.bounce), .3, 1), spread: s ? .05 : .14, lane: s }); if (s === 3) make('quake', at); },
    splat: (e, at) => { const s = upTo(num(e.size, 1), .5, 1.15); make('splat', at, { step: s, lane: s, spread: .08, gain: s ? 1 : .7, prio: 3 + s }); }, splash: (e, at) => make('squish', at, { gain: clamp(.4 + .4 * num(e.size, 1), 0, .8), spread: .08, lane: e.who }),
    mop: (e) => { const n = clamp(Math.round(num(e.dur, 1.2) / 1.2), 1, 4); for (let i = 0; i < n; i++) make('mop', { pan: n > 1 ? -.5 + i / (n - 1) : 0 }, { spread: .05, delay: i * 1.15, gap: i ? 0 : 2, most: 4 }); },      // from one side to the other
    // ---- the end. A friend's own hooray, with a few in the room; nobody in particular: the whole room
    cheer: (e, at) => { if (e.who) voice('hooray', e, at); make('* cheer', {}, { gain: e.who ? .5 : .9, gap: 2.4, most: 2, prio: 7 }); },
    confetti: (e, at) => make('confetti', at, { gain: .9 }), bow() { if (!song || !song.playing) people('applause'); },
    sound: (e, at) => named(e.name, at),
  };
  const people = (n, gap = 4) => make('* ' + n, {}, { gap, spread: .015, prio: 8, most: 2 });
  /** what somebody asked for by name, however they spelt it */
  function find(name) { const n = String(name || '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim(); for (const q of [n, n.replace(/s$/, ''), n.replace(/ /g, '')]) { const m = Object.hasOwn(ALSO, q) ? ALSO[q] : q; if (NAMES.includes(m)) return m; } return null; }
  function named(name, at = {}) {
    const n = find(name); if (!n) return null; if (n === 'applause') return people(n); const t = { gap: .15, spread: .015, prio: 9 };
    if (Object.hasOwn(NAMED, n)) return make('* ' + n, at, t); const [s, q] = FROM[n]; return make(s, at, { ...t, step: q.any ? one(q.any) : q.step ?? 0 });
  }

  const api = {
    onEnd: null, onError: null, /** (playing) somebody other than us paused or started the song: a headphone button, the system */ onState: null,
    unlock() { desk.unlock(); if (song) { song.wake(); if ((song.deaf || route) && desk.ctx && !song.routed) { song.route(desk.ctx, desk.nodes.song); mic.early(); } } },
    load: (url) => song.load(url), play() { desk.wake(); return song.play(); }, pause: () => song.pause(), seek: (t) => song.seek(+t), stop: () => song.stop(),
    get time() { return song.time; }, get duration() { return song.duration; }, get playing() { return song.playing; }, get ended() { return song.ended; },
    setVolume(k, v) { if (!Object.hasOwn(volumes, k) || !Number.isFinite(+v)) return; volumes[k] = clamp(+v, 0, 1); if (k === 'fx') desk.volume(); else if (song) song.volume = taper(volumes.music); }, volumes,
    /** what the show did: sound effects, at once. Late ones are left out rather than played late. */
    handle(events) {
      if (!events || !events.length || !desk.ctx) return; if (!desk.live) { desk.wake(); return; } const t0 = performance.now();
      for (const e of events) if (e && typeof e.type === 'string') { if (e.who) idx(e.who); if (!Object.hasOwn(ON, e.type)) { stats.unknown[e.type] = (stats.unknown[e.type] || 0) + 1; continue; } stats.events++; try { ON[e.type](e, place(e)); } catch (err) { if (!oops++) console.warn('sound:', e.type, err); } }
      stats.handleMs += (performance.now() - t0 - stats.handleMs) * .05;
    },
    /** by name (`names` lists them). True if it is heard. */
    sound(name) { desk.wake(); return !!named(name); },
    /** which set is up: every place has its own echo */
    room: (theme) => desk.place(theme),
    /** who is on: their own noises are made ready */
    cast(ids) { for (const id of ids || []) idx(id); },
    mic: (on) => (mic ? mic.set(!!on) : Promise.resolve(false)), get micLevel() { return mic ? mic.level : 0; }, get micOn() { return !!mic && mic.on; },
    get stats() { return { ...stats, ...desk.stats, voices: desk.voices.length, level: desk.level, context: desk.ctx ? desk.ctx.state : 'none', bank: bank.stats, song: song && { ...song.stats, ...song.clock.stats, routed: song.routed, late: song.late }, mic: mic && mic.stats }; },
    names: NAMES, find, sounds: Object.keys(SOUNDS), events: Object.keys(ON), desk, bank, song,
    /** a bare sound, for the test page: o: { step, gain, rate, pan } */
    raw: (name, o = {}) => make(name, { pan: o.pan || 0 }, { gap: 0, spread: 0, ...o }),
  };
  return api;
}
