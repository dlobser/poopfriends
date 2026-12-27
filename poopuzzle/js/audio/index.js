// Sound for Backed Up: createAudio(). Effects are synthesised, what is sent and what is delivered is made of the owner's recordings
// (sounds.js, recordings.js; made ahead by a worker into bank.js) and played where it happens (engine.js); the music is Scraggle Band's
// (music.js). This file decides what an event of the match or of the stage sounds like.
//   dev/audio-test.mjs and dev/audio-test.html measure all of it.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createMusic, tuneOf, TUNES } from './music.js';
import { ANIMALS, SOUNDS } from './sounds.js';
import { loadRecordings } from './recordings.js';
import { VIEW } from '../core/catalog.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** the first step whose limit is over v */
const upTo = (v, ...limits) => { const i = limits.findIndex((l) => v < l); return i < 0 ? limits.length : i; };
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { move: .03, turn: .04, soft: .045, lock: .05, thud: .09, splash: .06, digest: .1, hit: .05, land: .028, skin: .16, send: .15, pour: .2, flush: .3, drip: .09, glug: .06, splat: .2, cheer: .5, groan: .6, strain: .8, dead: 1, pulse: .2, phew: 1, count: .3, go: .5 };
const PRIO = { move: 2, turn: 2, soft: 0, thud: 1, lock: 3, land: 2, skin: 1, drip: 1, splash: 3, hit: 4, pulse: 4, digest: 8, send: 7, pour: 7, flush: 9, poo: 9, splat: 8, dead: 9, count: 9, go: 9 };
/** how big he is: the same fart comes lower out of an elephant */
const SIZE = { rabbit: 1.1, wombat: .97, penguin: 1.03, goose: 1.05, cow: .92, hippo: .88, bird: 1.12, elephant: .86 };

export function createAudio({ context = null, music: withMusic = !context } = {}) {
  const volumes = { music: .6, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), band = withMusic && typeof AudioBuffer !== 'undefined' ? createMusic() : null;
  const last = {}, cast = new Set(), alarm = [false, false], beat = [0, 0]; let tune = null, back = 0, quiet = false, known = null, oops = 0; const stats = { events: 0, handleMs: 0 };
  const belly = desk.held((c) => bank.loop(c, 'belly'));
  if (!context) setTimeout(() => bank.stock(), 200);

  /** make one noise. at: { pan }; o: { step, gain, rate, delay, most, spread (random detune), lane, gap } */
  function make(name, at = {}, o = {}) {
    if (!desk.live || !SOUNDS[name]) return; const t = desk.ctx.currentTime, k = name + (o.lane ?? ''), gap = o.gap ?? GAP[name] ?? .045; if (t - (last[k] ?? -9) < gap) return; last[k] = t;
    const spread = o.spread ?? .03, rate = (o.rate ?? 1) * R(1 - spread, 1 + spread), gain = clamp(o.gain ?? 1, 0, 1); if (gain < .02) return;
    desk.play(bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)), { name, gain, rate: clamp(rate, .5, 1.6), pan: at.pan ?? 0, prio: o.prio ?? PRIO[name] ?? 5, delay: o.delay, most: o.most ?? 5 });
  }
  const tuned = () => Math.pow(2, (band ? band.key : 0) / 12);           // chimes play in the key of the tune

  // what is known while one step's events are handled
  let M = null, S = null, one = -1, dropped = [-9, -9];
  const friend = (p) => ((M && M.players || [])[p] || {}).friend, voice = (p) => Math.max(0, ANIMALS.indexOf(friend(p)));
  /** where: the middle of the player's own well, or the place the stage gives */
  const place = (e, p) => { const L = S && S.layout, w = L && L.wells && L.wells[p], x = Number.isFinite(e.x) ? e.x : w ? w.x + num(w.w, 0) / 2 : null; return { pan: x === null ? (p === 1 ? .4 : p === 0 ? -.4 : 0) : clamp(x / (VIEW.w || 1600) * 2 - 1, -1, 1) * .55 }; };
  /** the computer's own hands are heard from next door: far less than yours */
  const near = (p, k = .3) => (one >= 0 && p !== one ? k : 1);

  const ON = {
    // ---- hands
    move: (e, p, at) => make('move', at, { gain: near(p), lane: p, rate: e.dir < 0 ? .97 : 1.03, spread: .02 }),
    turn: (e, p, at) => make('turn', at, { gain: near(p) * (e.kicked ? 1 : .85), lane: p, rate: (e.dir < 0 ? .92 : 1.04) * (e.kicked ? 1.12 : 1) }),
    soft: (e, p, at) => make('soft', at, { gain: near(p), lane: p, spread: .06 }),
    drop: (e, p, at) => { dropped[p] = desk.ctx.currentTime; make('drop', at, { gain: near(p) * clamp(.6 + num(e.rows) * .045, .6, 1), lane: p }); },
    lock: (e, p, at) => { if (desk.ctx.currentTime - dropped[p] > .15) make('lock', at, { gain: near(p), lane: p }); },
    fall: (e, p, at) => { const n = (e.moves || []).length; if (n) make('thud', at, { gain: near(p, .5) * clamp(.5 + n * .08, 0, 1), delay: clamp(num(e.time, .2) - .02, 0, 1.5), lane: p }); },
    splash: (e, p, at) => make('splash', at, { gain: near(p, .45), lane: p, spread: .1 }),
    // ---- a chain: the pop climbs a note a step
    digest: (e, p, at) => { const s = Math.max(1, num(e.step, 1)) - 1; make('digest', at, { step: s, rate: tuned(), spread: 0, gain: near(p, .6) * clamp(.8 + .05 * s, 0, 1), lane: p, most: 6 }); if (s > 2) desk.duck(.6, .5); },
    hit: (e, p, at) => make('hit', at, { step: (e.kind === 'cube' ? 2 : 0) + (e.gone ? 1 : 0), gain: near(p, .5), lane: p, spread: .09, delay: R(0, .03) }),
    offset: (e, p, at) => make('offset', at, { rate: tuned(), spread: 0, gain: near(p, .55), delay: .1, lane: p }),
    send: (e, p, at) => { const n = num(e.units), s = upTo(n, 4, 9, 17, 32); make('send', at, { step: s, gain: near(p, .75) * (.55 + .1 * s), rate: SIZE[friend(p)] || 1, delay: .13, lane: p, most: 2 }); if (s > 2) { make('strain', at, { step: voice(p), gain: .5 }); desk.duck(.6, .7); } },
    chainend: (e, p, at) => { if (num(e.steps) > 3) make('cheer', at, { step: voice(p), delay: .15, gain: near(p, .6) }); },
    // ---- what comes out of the nozzle
    pour: (e, p, at) => { if (e.kind && e.kind !== 'wet') return; const n = num(e.units, 4); make('pour', at, { step: upTo(num(e.time, .5), .45, .8, 1.3), gain: near(p, .6) * clamp(.6 + n / 50, 0, 1), lane: p, most: 2, spread: .05 }); if (n > 15) desk.duck(.7, .6); },
    land: (e, p, at) => { const cube = e.kind === 'cube'; make('land', at, { step: cube ? 1 : 0, gain: near(p, .55) * (cube ? 1 : .8), lane: p + (cube ? 'c' : ''), spread: cube ? .05 : .14, delay: cube ? 0 : R(0, .02), most: cube ? 3 : 8 }); },
    skin: (e, p, at) => make('skin', at, { gain: near(p, .4), lane: p, spread: .1 }),
    flush: (e, p, at) => { const s = upTo(num(e.units), 7, 15); make('flush', at, { step: s, gain: near(p, .6), lane: p, spread: .02, most: 2 }); desk.duck(.5, [.9, 1.5, 2.4][s]); },
    // ---- trouble
    dangeron: (e, p) => { alarm[p] = true; beat[p] = 0; }, dangeroff: (e, p, at) => { if (alarm[p] && near(p) === 1) make('phew', at, { rate: tuned(), spread: 0 }); alarm[p] = false; },
    dead: (e, p, at) => { alarm[0] = alarm[1] = false; make('dead', at, { gain: near(p, .85) }); make('groan', at, { step: voice(p), delay: .75, gain: .8 }); desk.duck(.3, 1); },
    // ---- the round
    count: () => { wake(); make('count', {}, { rate: tuned(), spread: 0 }); }, go: () => make('go', {}, { rate: tuned(), spread: 0 }), speed: () => make('speed', {}, { rate: tuned(), spread: 0, gain: .8 }),
    /** a sting, and then no music at all: what comes next needs none */
    roundover: (e) => {
      alarm[0] = alarm[1] = false; quiet = true; clearTimeout(back); const draw = !(e.winner === 0 || e.winner === 1), won = !draw && (one < 0 || e.winner === one);
      if (won && band && band.ready('round')) band.play('round'); else { if (band) band.play(null); if (won) make('go', {}, { delay: .3, spread: 0 }); else make('sag', {}, { delay: .55, spread: 0 }); }
    },
    // ---- the ceremony (js/stage/ceremony.js), beat by beat; p is who makes the noise, x where
    hop: (e, p, at) => make('hop', at, { rate: SIZE[friend(p)] || 1 }), perch: (e, p, at) => make('perch', at), home: (e, p, at) => { make('perch', at, { gain: .7, rate: 1.1 }); make('cheer', at, { step: voice(p), delay: .12 }); },
    strain: (e, p, at) => make('strain', at, { step: voice(p), gain: .9 }), relief: (e, p, at) => make('aah', at, { step: voice(p), delay: .05 }),
    poo: (e, p, at) => make('poo', at, { step: e.last ? 0 : upTo(num(e.time, .5), .12, .66, .95), rate: Math.sqrt(SIZE[friend(p)] || 1), spread: .03, gap: .1, most: 3 }),
    splat: (e, p, at) => { make('splat', at, { step: num(e.size, 1) > 1.2 ? 2 : 1 }); make('groan', at, { step: voice(p), delay: .5, gain: .7 }); },
    drip: (e, p, at) => make('drip', at, { spread: .12, gain: .8 }), glug: (e, p, at) => make('glug', at, { rate: .78 + .72 * clamp(num(e.level), 0, 1), spread: .02 }), blink: (e, p, at) => make('blink', at, { gap: .4 }),
  };
  /** the tune comes back after a ceremony */
  function wake() { if (!quiet) return; quiet = false; if (band && tune) band.play(tune); }
  /** a tune that plays once, and what follows it */
  function sting(name, then) { clearTimeout(back); band.play(name); const wait = () => { if (tune !== then) return; if (band.state.playing !== name) { if (!band.state.failed) back = setTimeout(wait, 500); return; } back = setTimeout(() => { if (tune === then) band.play(then); }, band.info[name].seconds * 1000 + 300); }; back = setTimeout(wait, 400); }

  const api = {
    unlock() { if (desk.dead) return; const first = !desk.ctx; desk.unlock(); if (first && desk.ctx && band) band.attach(desk.ctx, desk.nodes.mus); },
    /** once a step: the events of the match and then the stage's (one array), and both of them to look at */
    handle(events, match, stage) {
      if (!match || !desk.ctx) return; if (match !== known) { known = match; alarm[0] = alarm[1] = false; }
      if (!desk.live) return; const t0 = performance.now(), now = desk.ctx.currentTime;
      try {
        M = match; S = stage; const who = match.players || [], cpu = [0, 1].map((p) => !!(who[p] && who[p].cpu)); one = cpu[0] === cpu[1] ? -1 : cpu[0] ? 1 : 0;
        if (stage && stage.theme) desk.place(stage.theme.id || stage.theme); for (let p = 0; p < 2; p++) { const i = ANIMALS.indexOf(friend(p)); if (i >= 0 && !cast.has(i)) { cast.add(i); if (!context) bank.cast(i); } }
        for (const e of events || []) if (e && Object.hasOwn(ON, e.type)) { const p = e.p === 1 ? 1 : e.p === 0 ? 0 : -1; stats.events++; ON[e.type](e, p, place(e, p)); }
        // near the rim: a heartbeat, quicker the fuller it is, and the band goes up a step with it
        let hot = false, full = 0; const play = !match.state || match.state.phase === 'play';
        for (let p = 0; p < 2; p++) { const b = (match.boards || [])[p]; if (!b) continue; if (p === one || one < 0) full = Math.max(full, num(b.tank)); if (!alarm[p] || !play || near(p) < 1) continue; hot = true; if (now >= beat[p]) { const d = clamp((num(b.danger) - .4) / .6, 0, 1); beat[p] = now + 1.05 - .62 * d; make('pulse', place({}, p), { gain: .55 + .45 * d, lane: p, spread: .01 }); } }
        if (band) band.rush(hot); belly.set(play ? clamp(full / 40, 0, 1) * .28 : 0, .9 + clamp(full / 80, 0, .5), 0);
      } catch (err) { if (!oops++) console.warn('sound:', err); }
      stats.handleMs += (performance.now() - t0 - stats.handleMs) * .05;
    },
    /** 'title' | 'setup' (the title's goes on) | 'play', a theme | 'result', 'won' or 'lost': a sting, then the title's | anything else: none */
    music(scene, what) {
      quiet = false; clearTimeout(back); tune = tuneOf(scene, what && what.id || what); if (!band) return; band.rush(false);
      if (scene === 'result') sting(what === 'lost' ? 'lost' : 'won', tune); else band.play(tune); if (scene === 'play') for (const n of ['round', 'won', 'lost']) band.load(n);
    },
    setVolume(k, v) { if (!(k in volumes) || !Number.isFinite(+v)) return; volumes[k] = clamp(+v, 0, 1); desk.volume(k); },
    volumes,
    /** any sound by name (the UI: click, yum, move, lock, swirl, digest). o: { step, gain, rate, pan, delay } */
    play(name, o = {}) { if (desk.live && Object.hasOwn(SOUNDS, name)) make(name, { pan: o.pan || 0 }, { spread: 0, gap: 0, ...o }); },
    get stats() { return { ...stats, ...desk.stats, voices: desk.voices.length, level: desk.level, context: desk.ctx ? desk.ctx.state : 'none', bank: bank.stats, music: band ? { ...band.state, tunes: band.info } : null }; },
    names: Object.keys(SOUNDS), events: Object.keys(ON), tunes: Object.keys(TUNES), desk, bank, band, ready: loadRecordings,
  };
  if (band && !context) setTimeout(() => { if (!tune) band.load('title'); }, 900);
  return api;
}
