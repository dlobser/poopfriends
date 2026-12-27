// Sound for Skid Marks: createAudio(). The blasts and the Big One are made of the owner's recordings, the rest is synthesised (sounds.js,
// voice.js; made ahead by a worker into bank.js) and played where it happens (engine.js); the music is Scraggle Band's (music.js).
// This file decides what an event of the run or the stage sounds like (CONTRACT.md 3.5, 4, 8) and, above all, what is NOT heard: hundreds
// of small things happen in a minute, so each kind has a gap, a number of voices, and a share of a fixed loudness; the big ones push the rest back.
//   dev/audio-test.mjs and dev/audio-test.html measure all of it, and play it from buttons.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createMusic, TUNES } from './music.js';
import { ANIMALS as WHO, LOOPS, SCALE, SOUNDS } from './sounds.js';
import { loadRecordings } from './recordings.js';
import { ANIMALS, BOSS_IDS, ENEMY_IDS, MESS, PLAYER, ROOMS, VIEW, WAVES, WEAPON_IDS } from '../core/catalog.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** the first step whose limit is over v */
const upTo = (v, ...limits) => { const i = limits.findIndex((l) => v < l); return i < 0 ? limits.length : i; };
/** groups: how many voices at once, who gives way when all are taken (higher stays), and, for the little ones, how many of them all may start in
 *  a second before this group keeps quiet: when it gets thick the hits go first, then the shots, and the corn and the trail never */
const GROUP = { tiny: { room: 5, prio: 1, small: 22 }, trail: { room: 4, prio: 2, small: 99 }, corn: { room: 5, prio: 3, small: 80 }, fire: { room: 6, prio: 3, small: 34 }, call: { room: 4, prio: 4, small: 42 }, kill: { room: 5, prio: 4, small: 38 }, blast: { room: 4, prio: 6 }, voice: { room: 3, prio: 7 }, ui: { room: 6, prio: 8 }, big: { room: 5, prio: 9 } };
/** each sound: its group, the seconds before the same one (and lane) may start again, and how many of it at once */
const KIND = {
  patter: ['trail', .07, 4], step: ['trail', .09, 2], hit: ['tiny', .045, 4], splat: ['tiny', .07, 3], pop: ['tiny', .06, 3], wipe: ['tiny', .3, 2], suds: ['tiny', .25, 2],
  fire: ['fire', .1, 6], die: ['kill', .07, 6], call: ['call', .7, 2], wind: ['call', .22, 3], dash: ['call', .18, 3], squirt: ['call', .13, 3], lob: ['call', .2, 3],
  corn: ['corn', .048, 5], cob: ['corn', .12, 2], blast: ['blast', .07, 5], whoosh: ['call', .15, 2], ouch: ['big', .15, 2], fart: ['fire', .5, 2],
  big: ['big', .3, 2], slam: ['big', .2, 2], bossin: ['big', 2, 1], bossrage: ['big', 2, 1], bossout: ['big', 2, 1],
  level: ['ui', .35, 2], full: ['ui', .8, 2], wave: ['ui', 1, 1], sweep: ['ui', 1, 1], flush: ['ui', 1, 1], door: ['ui', 1, 1], card: ['ui', .12, 3], reroll: ['ui', .2, 2], munch: ['ui', .4, 2], magnet: ['ui', .5, 1], beancan: ['ui', .4, 2], lunchbox: ['ui', .5, 1], revive: ['ui', .5, 2], down: ['ui', .6, 2], click: ['ui', .03, 3], back: ['ui', .03, 2], tick: ['ui', .05, 2], swirl: ['ui', .3, 1],
};
const VOICE = ['voice', .5, 2], LOUDEST = 4.5, BLASTS = 2;       // from this many little sounds (or blasts) a second on, each of them gets quieter, so that together they stay as loud
/** which hit sound a weapon makes; -1: none (it is a stream, and has its own) */
const HITS = { corn: 1, flies: 2, cloud: -1, runs: -1, jet: -1, mess: -1, big: -1 };
/** a big friend's things are lower: playback speed from their size in the catalog */
const heft = (id) => clamp(1 / Math.pow(num(ANIMALS[id] && ANIMALS[id].size, 1), .8), .8, 1.18);
/** the friend's waddle, in semitones: left, right, left, and a little skip */
const WADDLE = [0, 4, -1, 2, 0, 5, -3, 2], LEAN = [1, .62, .85, .62];

export function createAudio({ context = null, music: withMusic = !context } = {}) {
  const volumes = { music: .7, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), band = withMusic && typeof AudioBuffer !== 'undefined' ? createMusic() : null;
  const last = {}, cast = new Set(), stats = { events: 0, handleMs: 0, unknown: {}, made: {}, heat: 0 }; let oops = 0, run = null, stage = null, heat = 0, booms = 0, heatAt = 0, before = 0, few = 0, bigAt = -9, blastAt = -9, sucking = false;
  const walks = [0, 1].map(() => ({ d: 0, n: 0, still: 0, pile: 0, toot: 9 })), runs = [0, 1].map(() => ({ at: -9, n: 0 })), held = Object.fromEntries(Object.keys(LOOPS).map((n) => [n, desk.held((c) => bank.loop(c, n))]));
  if (!context) setTimeout(() => bank.stock(), 200);
  const oopsie = (what, err) => { if (oops++ < 3) console.warn('sound:', what, err); };

  /** make one noise. at: { pan, far }; o: { step, gain, rate, delay, spread (random detune), lane, gap } */
  function make(name, at = {}, o = {}) {
    if (!desk.live || !Object.hasOwn(SOUNDS, name)) return null; const [group, gap0, most] = KIND[name] || VOICE, G = GROUP[group], t = desk.ctx.currentTime, k = name + '/' + (o.lane ?? ''); if (t - (last[k] ?? -9) < (o.gap ?? gap0)) return null;
    let gain = num(o.gain, 1), delay = num(o.delay); if (G.small) { if (heat > G.small) return null; if (group !== 'trail' && few++ > 5) return null; gain *= num(at.far, 1) * Math.min(1, Math.sqrt(LOUDEST / Math.max(1, heat))); if (!delay && group !== 'corn') delay = R(0, .022); } gain = clamp(gain, 0, 1); if (gain < .03) return null;
    last[k] = t; const spread = o.spread ?? (G.small ? .07 : .025), rate = clamp(num(o.rate, 1) * R(1 - spread, 1 + spread), .55, 1.7);
    const v = desk.play(bank.take(desk.ctx, name, clamp(Math.round(num(o.step)), 0, SOUNDS[name][2] - 1)), { name, gain, rate, pan: at.pan ?? 0, prio: G.prio, delay, most, group, room: G.room, small: !!G.small });
    if (v) { if (G.small) heat += 1; const m = name + ' ' + (o.step ?? 0); stats.made[m] = (stats.made[m] || 0) + 1; } return v;
  }
  const player = (p) => (run && Array.isArray(run.players) ? run.players[p] : null);
  const idx = (who) => { const i = WHO.indexOf(who); if (i >= 0 && !cast.has(i)) { cast.add(i); if (!context) bank.cast(i); } return i; };
  /** a noise out of a friend's own throat */
  const voice = (name, e, at, o = {}) => { const f = player(e.p), i = idx(f && f.friend); return i < 0 ? null : make(name, at, { step: i, lane: e.p, ...o }); };
  /** where it happened: left or right on the screen, and (for the little ones) how far off it. An event with no place happened where its player is. */
  function place(e) {
    let x = e.x, y = e.y; if (!Number.isFinite(x)) { const f = Number.isFinite(e.p) && player(e.p); if (!f) return {}; x = f.x; y = f.y; } if (!Number.isFinite(x) || !stage || typeof stage.toSheet !== 'function') return {};
    try { const q = stage.toSheet(x, num(y)), w = num(VIEW.w, 1600), h = num(VIEW.h, 900), sx = num(q && q[0], w / 2) / w, sy = num(q && q[1], h / 2) / h, off = Math.max(0, -sx, sx - 1, -sy, sy - 1); return { pan: clamp(sx * 2 - 1, -1, 1) * .6, far: clamp(1 - 1.6 * off, .2, 1) }; } catch { return {}; }
  }
  /** something big: the band and the little sounds step back for it */
  const makeRoom = (band, small, secs) => { desk.duck(band, secs); desk.duck(small, secs * .8, 'small'); };
  const enemy = (e) => ENEMY_IDS.indexOf(e.enemy), bossNow = () => (run && run.state && run.state.boss && run.state.boss.type) || null;
  /** the boss an event is about, or -1. ("sponge" is a cleaner and a boss; only the boss winds up to anything.) */
  const bossOf = (e, sponge = true) => { const id = typeof e.boss === 'string' ? e.boss : e.enemy; return e.boss || !ENEMY_IDS.includes(id) || (sponge && id === 'sponge' && bossNow() === 'sponge') ? BOSS_IDS.indexOf(id) : -1; };

  const ON = {
    plop() { /* the trail has its own patter: see walking() */ }, land() { /* the same */ },
    // ---- weapons
    fire: (e, at) => { const i = WEAPON_IDS.indexOf(e.weapon); if (i < 0) return; make('fire', at, { step: i, lane: e.weapon, gap: e.weapon === 'cloud' ? 2.6 : e.weapon === 'flies' ? .6 : .1, rate: Math.sqrt(heft((player(e.p) || {}).friend)) }); },
    hit: (e, at) => { const k = e.crit ? 3 : Object.hasOwn(HITS, e.kind || '') ? HITS[e.kind] : 0; if (k >= 0) make('hit', at, { step: k, lane: k, gain: k === 3 ? 1 : clamp(.55 + num(e.dmg, 8) / 60, .5, 1), spread: .12, gap: k === 3 ? .09 : .045 }); },
    blast: (e, at) => { const t = desk.ctx.currentTime, r = num(e.r, 100); if (r > 200 && Math.abs(t - bigAt) < .4) return; blastAt = t; const s = upTo(r, 88, 122, 175); if (make('blast', at, { step: s, lane: s, gain: [.7, .85, 1, 1][s] * num(at.far, 1) * Math.min(1, Math.sqrt(BLASTS / Math.max(1, booms))), spread: .06, gap: s ? .08 : .12 })) booms++; if (s > 1) makeRoom(.8, .6, .25); },
    splat: (e, at) => { if (desk.ctx.currentTime - blastAt < .06) return; const s = upTo(num(e.r, 20), 45); make('splat', at, { step: s, lane: s, spread: .12 }); },
    big: (e, at) => { bigAt = desk.ctx.currentTime; make('big', { pan: num(at.pan) * .4 }, { rate: Math.sqrt(heft((player(e.p) || {}).friend)) }); voice('aah', e, at, { delay: 1.15, gap: 1 }); makeRoom(.3, .22, 1.5); },
    gutfull: (e, at) => { make('full', at, { lane: e.p }); voice('strain', e, at, { delay: .5, gain: .8 }); makeRoom(.6, .6, .8); },
    // ---- cleaners
    kill: (e, at) => { if (e.boss === true || (typeof e.boss === 'string' && e.boss)) return; const i = enemy(e); if (i >= 0) make('die', at, { step: i, lane: e.enemy, spread: .08 }); },
    pop: (e, at) => make('pop', at, { spread: .16, gain: .8 }),
    spawn: (e, at) => { const i = enemy(e); if (i >= 0) make('call', { ...at, far: Math.max(.6, num(at.far, 1)) }, { step: i, lane: e.enemy }); },
    wind: (e, at) => { const b = bossOf(e); if (b >= 0) { make('wind', { pan: at.pan }, { step: 4 + b, lane: 'boss', gap: .5, spread: .03 }); desk.duck(.75, .8); } else { const s = { brush: 0, spray: 1, bleach: 2 }[e.enemy] ?? 3; make('wind', at, { step: s, lane: s }); } },
    dash: (e, at) => { const b = bossOf(e) >= 0; make('dash', b ? { pan: at.pan } : at, { step: b ? 1 : 0, lane: b }); },
    squirt: (e, at) => { const b = bossOf(e) >= 0; make('squirt', at, { step: b ? 1 : 0, lane: b }); }, lob: (e, at) => { const b = bossOf(e) >= 0; make('lob', at, { step: b ? 1 : 0, lane: b }); },
    clean: (e, at) => make('wipe', at, { gain: clamp(num(e.r, 40) / 60, .5, 1) }), suds: (e, at) => make('suds', at),
    // ---- bosses
    bossin: (e, at) => { make('bossin', { pan: at.pan }, { step: Math.max(0, bossOf(e)) }); makeRoom(.4, .45, 2.2); },
    bossrage: (e, at) => { const id = typeof e.boss === 'string' ? e.boss : bossNow(); make('bossrage', { pan: at.pan }, { step: Math.max(0, BOSS_IDS.indexOf(id)) }); makeRoom(.45, .4, 1.1); },
    bossout: (e, at) => { sucking = false; make('bossout', { pan: num(at.pan) * .5 }, { step: Math.max(0, bossOf(e)) }); makeRoom(.2, .25, 3.2); },
    slam: (e, at) => { make('slam', { pan: at.pan }); makeRoom(.55, .35, .6); }, bossland: (e, at) => ON.slam(e, at), suck: (e) => { sucking = e.on !== false && e.on !== 0; },
    // ---- friends
    hurt: (e, at) => { make('ouch', at, { lane: e.p, gain: clamp(.6 + num(e.dmg, 8) / 40, .6, 1) }); voice('ow', e, at, { delay: .04, gain: .85 }); desk.duck(.6, .3, 'small'); },
    down: (e, at) => { make('down', at, { lane: e.p }); voice('groan', e, at, { delay: .1 }); makeRoom(.45, .5, 1.3); }, revive: (e, at) => { make('revive', at, { lane: e.p }); voice('yay', e, at, { delay: .25 }); },
    corn: (e, at) => {        // one after another they climb the scale, two octaves, and then go round at the top; a pause and it starts again
      const p = e.p === 1 ? 1 : 0, c = runs[p], t = desk.ctx.currentTime, n = num(e.n, 1); if (t - c.at > .7) c.n = Math.floor(R(0, 1.99)) * 2; const top = SCALE.length - 1, k = c.n <= top ? c.n : top - [1, 2, 3, 4, 3, 2, 1, 0][(c.n - top - 1) % 8];
      if (make('corn', at, { step: k, lane: p, spread: .004, rate: Math.pow(2, (band ? band.key : 0) / 12) })) { c.n++; c.at = t; } if (n >= 5) make('cob', at, { step: n >= 25 ? 1 : 0, spread: .004, rate: Math.pow(2, (band ? band.key : 0) / 12) });
    },
    pickup: (e, at) => { const k = e.kind; if (k === 'donut') { make('munch', at); voice('mmm', e, at, { delay: .55 }); } else if (k === 'magnet' || k === 'beancan' || k === 'lunchbox') { make(k, at); makeRoom(.65, .6, k === 'lunchbox' ? 1.2 : .7); } else if (/^corn/.test(k || '')) ON.corn({ ...e, n: +k.slice(4) || 1 }, at); },
    levelup: () => { make('level', {}); makeRoom(.5, .45, .8); },
    // ---- the run
    wave: (e) => { runs[0].n = runs[1].n = 0; make('wave', {}, { step: e.boss ? 1 : 0 }); if (e.boss) desk.duck(.6, 1); }, sweep: () => { sucking = false; make('sweep', {}); }, break: () => make('flush', {}),
    room: () => make('door', {}), card: (e, at) => { make('card', at, { step: e.kind === 'food' ? 2 : num(e.level, 1) > 1 ? 1 : 0, lane: e.p }); if (e.kind !== 'food' && Math.random() < .5) voice('giggle', e, at, { delay: .3, gain: .7 }); else if (e.kind === 'food') voice('mmm', e, at, { delay: .5, gain: .8 }); }, reroll: (e, at) => make('reroll', at, { lane: e.p }),
    won: () => { for (const p of [0, 1]) voice('yay', { p }, place({ p }), { delay: .3 + .35 * p }); }, lost: () => { for (const p of [0, 1]) voice('groan', { p }, place({ p }), { delay: .2 + .4 * p }); },
    // ---- the stage's own
    step: (e, at) => make('step', at, { lane: e.p, rate: heft((player(e.p) || {}).friend) }), whoosh: (e, at) => make('whoosh', at, { gain: .55, gap: .3 }),
  };

  // ---------------------------------------------------------------- what goes by the state of things rather than by an event
  const onMess = (f) => { const m = run.mess; if (!m || !m.a || !(m.cell > 0)) return false; return m.a[Math.floor(num(f.y) / m.cell) * m.cols + Math.floor(num(f.x) / m.cell)] >= MESS.dirty; };
  /** the trail: a patter as quick as the feet, in a waddling little tune of its own, lower for the big ones; standing still, a slow pile */
  function walking(dt) {
    const list = Array.isArray(run.players) ? run.players : []; for (let p = 0; p < 2 && p < list.length; p++) {
      const f = list[p], w = walks[p]; if (!f) continue; idx(f.friend); if (f.down) { w.d = w.still = 0; continue; } const low = heft(f.friend);
      if (f.moving) {
        const v = Math.hypot(num(f.vx), num(f.vy)) || PLAYER.speed; w.d += v * dt; w.still = 0; w.pile = 0; w.toot -= dt; const stride = 40 / low; if (w.d < stride) continue; w.d = w.d > stride * 2 ? 0 : w.d - stride; const n = w.n++;
        make('patter', place({ p }), { step: onMess(f) ? 1 : 0, lane: p, spread: .035, gain: LEAN[n % 4] * (list.length > 1 ? .85 : 1), rate: low * Math.pow(2, WADDLE[n % 8] / 12), delay: .004 });
        if (w.toot < 0) { w.toot = R(9, 20); make('fart', place({ p }), { step: Math.random() < .7 ? 0 : 1, gain: .32, lane: p, rate: low }); }
      } else { w.d = 30; w.still += dt; if (w.still > .62) { w.still = 0; make('patter', place({ p }), { step: 2, lane: p, spread: .02, rate: low * Math.pow(2, -Math.min(9, w.pile++) / 12), delay: .004 }); } }
    }
  }
  const list = (a, n) => (Array.isArray(a) ? Math.min(a.length, num(n, a.length)) : 0);
  function streams() {
    let jets = 0, pan = 0; for (let i = 0, n = list(run.jets); i < n; i++) if (run.jets[i]) { jets++; pan += num(place({ p: run.jets[i].owner }).pan); }
    let flies = 0, cloud = 0; for (const f of Array.isArray(run.players) ? run.players : []) if (f && !f.down && Array.isArray(f.weapons)) for (const w of f.weapons) if (w) { if (w.id === 'flies') flies++; else if (w.id === 'cloud') cloud++; }
    held.jet.set(jets ? .34 + .1 * (jets - 1) : 0, 1, jets ? pan / jets : 0); held.flies.set(flies ? .1 + .03 * (flies - 1) : 0, 1, 0); held.cloud.set(cloud ? .09 : 0, 1, 0); const phase = run.state && run.state.phase; if (sucking && phase && phase !== 'wave') sucking = false; held.suck.set(sucking ? .55 : 0, bossNow() === 'sponge' ? .72 : 1, 0);
  }
  /** the tunes that come next are made while there is time: in the menu and in the breaks */
  function ahead(scene, extra) {
    if (!band) return; const soon = scene === 'title' ? ['bathroom', 'break', 'won', 'lost'] : scene === 'room' || scene === 'boss' ? ['break', 'won', 'lost'] : []; for (const n of soon) band.load(n);
    if (scene === 'break') { const w = WAVES[num(run && run.wave, -9) + 1]; if (w) band.load(w.boss ? 'boss' : w.room); }
  }

  const api = {
    unlock() { if (desk.dead) return; const first = !desk.ctx; desk.unlock(); if (first && desk.ctx && band) band.attach(desk.ctx, desk.nodes.mus); },
    /** once a step: what happened, the run and the stage to look at. Nothing in here may throw, whatever comes in. */
    handle(events, r, s) {
      if (r && typeof r === 'object') run = r; if (!desk.ctx || !desk.live) return; const t0 = performance.now();
      try {
        stage = s && typeof s === 'object' ? s : null; few = 0; const now = desk.ctx.currentTime, dt = clamp(now - before, 0, .1); before = now; { const k = Math.exp(-(now - heatAt)); heat *= k; booms *= k; } heatAt = now; stats.heat = heat;
        if (run && Object.hasOwn(ROOMS, run.room || '')) desk.place(run.room);
        if (events && typeof events[Symbol.iterator] === 'function') for (const e of events) if (e && typeof e.type === 'string') { if (!Object.hasOwn(ON, e.type)) { stats.unknown[e.type] = (stats.unknown[e.type] || 0) + 1; continue; } stats.events++; try { ON[e.type](e, place(e)); } catch (err) { oopsie(e.type, err); } }
        if (r && typeof r === 'object') { const phase = run.state && run.state.phase; if (!phase || phase === 'wave' || phase === 'intro' || phase === 'sweep') walking(dt); streams(); }
      } catch (err) { oopsie('handle', err); }
      stats.handleMs += (performance.now() - t0 - stats.handleMs) * .05;
    },
    /** 'title' | 'room' (extra: its id) | 'boss' | 'break' | 'won' | 'lost'; anything else: silence */
    music(scene, extra) {
      try { if (scene === 'title') { sucking = false; run = null; } const name = scene === 'room' ? (Object.hasOwn(ROOMS, extra || '') ? extra : 'bathroom') : Object.hasOwn(TUNES, scene || '') ? scene : null; if (extra && Object.hasOwn(ROOMS, extra)) desk.place(extra); if (band) { band.play(name); ahead(scene, extra); } } catch (err) { oopsie('music', err); }
    },
    setVolume(k, v) { if (!Object.hasOwn(volumes, k) || !Number.isFinite(+v)) return; volumes[k] = clamp(+v, 0, 1); desk.volume(k); },
    volumes,
    /** any sound by name, for the page itself ('click', 'back', 'reroll' ...). o: { step, gain, rate, pan }. A name it does not know: a click */
    play(name, o = {}) { try { if (desk.live) make(Object.hasOwn(SOUNDS, name || '') ? name : 'click', { pan: num(o && o.pan) }, { spread: 0, ...o }); } catch (err) { oopsie('play', err); } },
    get stats() { return { ...stats, ...desk.stats, voices: desk.voices.length, level: desk.level, context: desk.ctx ? desk.ctx.state : 'none', bank: bank.stats, music: band ? { ...band.state, tunes: band.info } : null }; },
    sounds: Object.keys(SOUNDS), events: Object.keys(ON), tunes: Object.keys(TUNES), desk, bank, band, ready: loadRecordings,
  };
  return api;
}
