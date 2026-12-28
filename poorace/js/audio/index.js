// Sound for The Runs: createAudio(). The race song is the clock (song.js: read that first). Effects are synthesised, or made of the owner's
// recordings (sounds.js, recordings.js; made ahead by a worker into bank.js), and played through the desk (engine.js); the title tune and
// the stings are music.js. This file decides what an event of the race or of the stage sounds like, and when: what belongs on the beat is
// put there by the audio clock, not by the frame that noticed it.
//   dev/audio-test.mjs and dev/audio-test.html measure all of it.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createMusic, tuneOf, TUNES } from './music.js';
import { createSong, LIMITER } from './song.js';
import { TRACKS } from './tracks.js';
import { ANIMALS, SOUNDS } from './sounds.js';
import { loadRecordings } from './recordings.js';
export { TRACKS };

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { step: .05, lane: .04, jump: .05, land: .08, bump: .1, note: .02, trip: .2, slip: .3, skid: .1, up: .1, gulp: .1, full: .5, boost: .3, drop: .2, plop: .1, count: .2, go: .5, door: .5, knock: .06, accident: 2, flush: 1, cheer: .5, groan: .5, strain: .8, yum: .08, warn: .3, splat: .2, miss: .15, whistle: .2, fly: .12 };
const PRIO = { step: 0, skid: 0, land: 1, lane: 2, jump: 2, up: 2, bump: 3, note: 5, gulp: 5, plop: 5, drop: 6, trip: 7, slip: 7, full: 7, knock: 7, boost: 9, door: 9, accident: 9, flush: 8, count: 9, go: 9, fly: 3, whistle: 5, miss: 5, warn: 6, splat: 8 };
/** how big he is: the same fart comes lower out of an elephant */
const SIZE = { rabbit: 1.1, wombat: .97, penguin: 1.03, goose: 1.05, cow: .92, hippo: .88, bird: 1.12, elephant: .86 };

export function createAudio({ context = null, music: withMusic = !context } = {}) {
  const volumes = { music: .6, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), can = typeof AudioBuffer !== 'undefined', band = withMusic && can ? createMusic() : null, song = can ? createSong(() => desk) : null, check = can ? createSong(() => desk) : null;
  const last = {}, cast = new Set(), stats = { events: 0, handleMs: 0 }; let tune = null, back = 0, known = null, oops = 0, foot = -1e9, flushed = false, dread = 0;
  const held = (name) => [0, 1].map(() => desk.held((c) => bank.loop(c, name))), gut = held('rumble'), roll = held('roll'), spray = held('spray'); let passed = new Set();
  if (!context) setTimeout(() => bank.stock(), 200);

  /** make one noise. at: { pan }; o: { step, gain, rate, when (audio time) or delay, most, spread (random detune), lane, gap } */
  function make(name, at = {}, o = {}) {
    if (!desk.live || !SOUNDS[name]) return; const now = desk.ctx.currentTime, delay = o.when != null ? Math.max(0, o.when - now) : o.delay || 0, t = now + delay, k = name + (o.lane ?? ''), gap = o.gap ?? GAP[name] ?? .045; if (Math.abs(t - (last[k] ?? -9)) < gap) return; last[k] = t;
    const spread = o.spread ?? .03, rate = (o.rate ?? 1) * R(1 - spread, 1 + spread), gain = clamp(o.gain ?? 1, 0, 1); if (gain < .02) return;
    desk.play(bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)), { name, gain, rate: clamp(rate, .5, 1.6), pan: at.pan ?? 0, prio: o.prio ?? PRIO[name] ?? 5, delay, most: o.most ?? 5 });
  }

  // what is known while one step's events are handled
  let M = null, one = -1, two = false, solo = false;      // solo: a fun run, one runner in the middle and nobody on another floor
  const friend = (p) => ((M && M.players || [])[p] || (M && M.runners || [])[p] || {}).friend, voice = (p) => Math.max(0, ANIMALS.indexOf(friend(p))), size = (p) => SIZE[friend(p)] || 1;
  const where = (p) => ({ pan: p === 0 ? (two ? -.3 : 0) : p === 1 ? .3 : 0 });
  /** the computer is heard from the other floor: far less than you */
  const near = (p, k = .35) => (one >= 0 && p !== one ? k : 1), runner = (p) => (M && M.runners || [])[p] || {};

  /* ---- in time and in key ---- */
  const track = () => (M && M.track && TRACKS[M.track.id]) || (M && M.track) || {}, half = () => 30 / num(track().bpm, 120);
  /** the audio time of the half-beat nearest to now, for what should sound on it (now, if that is gone or there is no song) */
  const onBeat = (plus = 0) => { const h = half(), t = song && song.playing ? song.at(Math.round(num(M.time) / h) * h) : null; return (t === null ? desk.ctx.currentTime : Math.max(desk.ctx.currentTime, t - LIMITER)) + plus; };
  /** note n of the bar's own chord, counted up from C5 (3 to the octave), as a step and a rate of 'note' */
  function pitch(n) { const T = track(), C = T.chords && T.chords[clamp(Math.floor(num(M.beat) / 4), 0, T.chords.length - 1)] || [0, 4, 7], L = C.slice().sort((a, b) => a - b), i = ((n % 6) + 6) % 6, m = L[i % 3] + 12 * Math.floor(i / 3), step = Math.min(7, Math.round(m / 3)); return { step, rate: Math.pow(2, (m - 3 * step) / 12), spread: 0 }; }
  const tuned = () => Math.pow(2, (((num(track().key) + 6) % 12) - 6) / 12);           // for what is written in C
  function judged(e, p, at) { if (e.judge === 'clean') make('note', at, { ...pitch(num(runner(p).streak, 1) - 1), gain: near(p, .22), when: onBeat(), lane: p, most: 6 }); }

  /** feet are put on the coming half-beats by the audio clock, a moment ahead */
  function feet(race) {
    const st = race.state || {}; if (!song || !song.playing || (st.phase !== 'run' && st.phase !== 'finish')) return; const h = half(), now = desk.ctx.currentTime;
    for (let i = Math.max(foot + 1, Math.ceil((num(race.time) - .01) / h)); i < foot + 1e10; i++) {
      const t = song.at(i * h) - LIMITER; if (t > now + .05) break; foot = i; if (t < now - .02) continue;
      for (const p of [0, 1]) { const r = runner(p); if (r.state === 'run' && !r.finished) make('step', where(p), { when: t, gain: near(p, .35) * (i & 1 ? .75 : 1), rate: size(p) * (i & 1 ? 1.06 : 1), spread: .05, lane: p }); }
    }
  }

  const things = (p) => (M && M.things && M.things[p]) || [], pos = (p) => num(runner(p).pos, num(M && M.beat));
  /** what moves on a floor, by how near it is: one from behind grows until it is past, a spray is there while you are beside it, what flies goes by once */
  function around(p, play) {
    const k = near(p, 0), x = pos(p), bpm = num(track().bpm, 120), pan = where(p).pan; let a = 0, side = 0, b = 0, off = 0;
    if (play && k) for (const t of things(p)) {
      const d = t.beat - x; if (d > 4) { if (d > 12) break; continue; }
      if (t.kind === 'roller') { const v = d > 0 ? 1 - d / 2.4 : 1 + d / 1.6; if (v > a) { a = v; side = clamp(-d * .3, -.5, .5); } }
      else if (t.kind === 'jet') { const v = d > 0 ? 1 - d / 2.5 : d > -num(t.len, 1) ? 1 : 1 + (d + num(t.len, 1)) / 1; if (v > b) { b = v; off = clamp(d * .25, 0, .5); } }
      else if (t.kind === 'flyer' && d > -.1 && d * 60 / bpm < .27 && !passed.has(t.id + '/' + p)) { passed.add(t.id + '/' + p); make('fly', { pan }, { delay: Math.max(0, d * 60 / bpm - .25), gain: .85, lane: p }); }
    }
    roll[p].set(a > 0 ? .55 * a * a : 0, .8 + .35 * a, pan + side); spray[p].set(b > 0 ? .4 * b * b : 0, 1, pan + off);
  }

  const ON = {
    // ---- the race clock: with a song the count-in and the beat are in it
    count: () => { if (!song || !song.playing) make('count', {}, { rate: tuned(), spread: 0 }); }, go: () => { if (!song || !song.playing) make('go', {}, { rate: tuned(), spread: 0 }); },
    // ---- hands
    move: (e, p, at) => { make('lane', at, { gain: near(p), lane: p, rate: num(e.to) < num(e.from) ? 1.1 : .94 }); judged(e, p, at); },
    jump: (e, p, at) => { make('jump', at, { gain: near(p), lane: p, rate: Math.sqrt(size(p)) }); judged(e, p, at); },
    land: (e, p, at) => make('land', at, { gain: near(p) * .9, lane: p, rate: size(p) }),
    bump: (e, p, at) => make('bump', at, { gain: near(p), lane: p }),
    streak: (e, p, at) => { for (let i = 0; i < 5; i++) make('note', at, { ...pitch(i), gain: near(p, .2) * .8, when: onBeat(half() * (1 + i / 2)), lane: 's' + p, most: 8 }); },
    // ---- what goes wrong
    trip: (e, p, at) => { make('trip', at, { gain: near(p, .4), lane: p }); if (near(p) === 1) { make('groan', at, { step: voice(p), delay: .22, gain: .45, lane: p }); desk.duck(.72, .4); } },
    slip: (e, p, at) => { make('slip', at, { gain: near(p, .45), lane: p }); make('groan', at, { step: voice(p), delay: .55, gain: near(p, .3) * .55, lane: p }); if (near(p) === 1) desk.duck(.65, .7); },
    skid: (e, p, at) => make('skid', at, { gain: near(p, .2) * .7, lane: p }),
    up: (e, p, at) => make('up', at, { gain: near(p), lane: p }),
    // ---- eating, and what comes of it
    snack: (e, p, at) => { make('gulp', at, { gain: near(p), lane: p, rate: { beans: 1.06, chili: .95, donut: 1 }[e.snack] || 1 }); if (near(p) === 1) make('yum', at, { step: voice(p), delay: .2, gain: .6, lane: p }); },
    gut: (e, p, at) => { if (!e.full) return; make('full', at, { gain: near(p, .3), lane: p, spread: 0, rate: tuned() }); if (near(p) === 1) make('strain', at, { step: voice(p), delay: .3, gain: .55, lane: p }); },
    boost: (e, p, at) => { make('boost', at, { step: e.judge === 'clean' ? 1 : 0, gain: near(p, .45), rate: Math.sqrt(size(p)), lane: p, most: 2 }); judged(e, p, at); if (near(p) === 1) desk.duck(.6, .8); },
    drop: (e, p, at) => { make('drop', at, { gain: near(p, .4), rate: size(p), lane: p }); judged(e, p, at); const to = e.to === 0 || e.to === 1 ? e.to : 1 - p; const t = things(to).find((x) => x.id === e.id) || {};
      // a thrown one whistles for as long as it is in the air and is heard to land when it does (splat, miss); one that is simply there (no flight) plops
      if (t.kind === 'lob') make('whistle', where(to), { rate: num(track().bpm, 120) / 60 / Math.max(.5, num(t.beat) - pos(to)), spread: 0, gain: near(to, .45), lane: to }); else make('plop', where(to), { delay: .28, gain: near(to, .6), lane: to }); },
    // ---- what comes at you: the rolling, the spray and what flies past are heard by how near they are (around, below)
    warn: (e, p, at) => make('warn', { pan: at.pan - .35 }, { gain: near(p, .15), lane: p, spread: 0, rate: tuned() }),
    splat: (e, p, at) => { make('splat', at, { step: e.lob ? 1 : 0, gain: near(p, .5), lane: p }); make('groan', at, { step: voice(p), delay: .3, gain: near(p, .3) * .5, lane: p }); if (near(p) === 1) desk.duck(.68, .6); },
    miss: (e, p, at) => make('miss', at, { gain: near(p, .5), lane: p }),
    lead: (e, p, at) => { if (p < 0 || num(M.beat) < 4) return; const mine = one < 0 || p === one; [0, 1].forEach((i) => make('note', at, { ...pitch(mine ? 2 + 2 * i : 2 - 2 * i), gain: .4, delay: .05 + .09 * i, lane: 'l' })); },
    // ---- the finish: the rules' events, then the stage's
    finish: (e, p, at) => { if (e.place === 1) { make('go', at, { rate: tuned(), spread: 0, gain: near(p, .6) }); make('cheer', at, { step: voice(p), delay: .2, gain: near(p, .7) }); } else make('groan', at, { step: voice(p), delay: .1, gain: near(p, .7), lane: p }); },
    door: (e, p, at) => { if (e.shut === false) { make('bump', at, { gain: .6, rate: 1.25 }); return; } make('door', at, { gain: .95 }); desk.duck(.6, .6); if (solo) flush(1, .7); },
    /** the floors come apart, or join */
    split: (e) => make('swirl', {}, { gain: e.on ? .28 : .18, rate: e.on ? 1.35 : 1.1, gap: .8, prio: 1 }),
    /** while he hammers, somebody in there pulls the chain */
    knock: (e, p, at) => { make('knock', at, { spread: .05 }); flush(p, .35); },
    accident: (e, p, at) => { flush(p, .2); make('strain', at, { step: voice(p), gain: .5, gap: 2 }); make('accident', at, { delay: .1, rate: Math.sqrt(size(p)) }); make('aah', at, { step: voice(p), delay: 2.7, gain: .6 }); dread = desk.ctx.currentTime + 2.9; desk.duck(.25, 2.6); },
    finale: (e, p, at) => make('cheer', at, { step: voice(p), delay: .3, gain: .6 }),
  };

  function flush(p, delay) { if (!flushed) { flushed = true; make('flush', where(1 - p), { step: 2, delay, gain: .55, spread: 0 }); } }
  /** a tune that plays once, and what follows it */
  function sting(name, then) { clearTimeout(back); band.play(name); const wait = () => { if (tune !== then) return; if (band.state.playing !== name) { if (!band.state.failed) back = setTimeout(wait, 500); return; } back = setTimeout(() => { if (tune === then) band.play(then); }, band.info[name].seconds * 1000 + 300); }; back = setTimeout(wait, 400); }

  const api = {
    TRACKS,
    unlock() { if (desk.dead) return; const first = !desk.ctx; desk.unlock(); if (first && desk.ctx && band) band.attach(desk.ctx, desk.nodes.mus); },
    /* ---- the song, which is the clock (song.js) ---- */
    /** make a race's song ready ahead of time (a few seconds of work) */
    prepare: (id) => (song ? song.load(id) : Promise.resolve(null)),
    startSong: async (id) => { foot = -1e9; flushed = false; if (song) await song.start(id); },
    /** seconds since beat 0 as heard now, or at an event's timeStamp; null when no song is running */
    songTime: (stamp) => (song ? song.time(stamp) : null),
    /** main: the race is far from the song (the picture stood still for a while): put the song where the race is */
    seatSong: (raceTime) => (song ? song.seat(num(raceTime)) : false),
    pauseSong() { if (song) song.pause(); }, resumeSong() { if (song) song.resume(); }, stopSong() { if (song) song.stop(); },
    /** the timing check's ticks, with a clock of their own: a paused race keeps its song */
    startCheck: async () => { if (check) await check.start('check'); }, checkTime: (stamp) => (check ? check.time(stamp) : null), stopCheck() { if (check) check.stop(); },
    /** it was asked for and is still being made */
    get waiting() { return !!song && song.waiting; },

    /** once a step: the events of the race and then the stage's (one array), and both of them to look at */
    handle(events, race, stage) {
      if (!race || !desk.ctx) return; if (race !== known) { known = race; foot = -1e9; flushed = false; passed = new Set(); }
      if (song) song.catch(num(race.time)); if (!desk.live) return; const t0 = performance.now();
      try {
        M = race; const who = race.players || race.runners || [], cpu = [0, 1].map((p) => !!(who[p] && who[p].cpu)); one = cpu[0] === cpu[1] ? (cpu[0] ? 0 : -1) : cpu[0] ? 1 : 0; two = one < 0; solo = !!race.solo; if (solo) { one = 0; two = false; }
        if (stage && stage.theme) desk.place(stage.theme.id || stage.theme); for (let p = 0; p < 2; p++) { const i = ANIMALS.indexOf(friend(p)); if (i >= 0 && !cast.has(i)) { cast.add(i); if (!context) bank.cast(i); } }
        for (const e of events || []) if (e && Object.hasOwn(ON, e.type)) { const p = e.p === 1 ? 1 : e.p === 0 ? 0 : -1; stats.events++; ON[e.type](e, p, where(p)); }
        feet(race); const play = !race.state || race.state.phase === 'run';
        for (let p = 0; p < 2; p++) { const r = runner(p); gut[p].set(play && num(r.gut) >= 1 && near(p) === 1 ? .3 : 0, size(p) * (1 + .06 * Math.sin(num(race.time) * 5)), where(p).pan); around(p, play && !r.finished); }
      } catch (err) { if (!oops++) console.warn('sound:', err); }
      stats.handleMs += (performance.now() - t0 - stats.handleMs) * .05;
    },
    /** 'title' | 'setup' (the title's goes on) | 'result', 'won' or 'lost': a sting, then the title's | 'play' and anything else: none */
    music(scene, what) {
      clearTimeout(back); tune = tuneOf(scene); if (!band) return;
      if (scene === 'result') { const t = tune, wait = desk.ctx ? clamp(dread - desk.ctx.currentTime, 0, 2) : 0; dread = 0; band.play(null); back = setTimeout(() => { if (tune === t) sting(what === 'lost' ? 'lost' : 'won', t); }, wait * 1000); } else band.play(tune); if (scene === 'play') setTimeout(() => { for (const n of ['won', 'lost']) band.load(n); }, 3000);
    },
    setVolume(k, v) { if (!(k in volumes) || !Number.isFinite(+v)) return; volumes[k] = clamp(+v, 0, 1); desk.volume(k); },
    volumes,
    /** any sound by name (the UI: click, yum, lane, swirl, tick). o: { step, gain, rate, pan, delay } */
    play(name, o = {}) { if (desk.live && Object.hasOwn(SOUNDS, name)) make(name, { pan: o.pan || 0 }, { spread: 0, gap: 0, ...o }); },
    get stats() { return { ...stats, ...desk.stats, voices: desk.voices.length, level: desk.level, context: desk.ctx ? desk.ctx.state : 'none', bank: bank.stats, song: song ? { id: song.id, time: song.time(), waiting: song.waiting, info: song.info } : null, music: band ? { ...band.state, tunes: band.info } : null }; },
    names: Object.keys(SOUNDS), events: Object.keys(ON), tunes: Object.keys(TUNES), desk, bank, band, song, ready: loadRecordings,
  };
  if (band && !context) setTimeout(() => { if (!tune) band.load('title'); }, 900);
  return api;
}
