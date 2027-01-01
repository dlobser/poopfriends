// Sound for Angry Poop: createAudio() (CONTRACT.md, section 9). Effects are synthesised (sounds.js, made by a worker into bank.js), played
// where they happen (engine.js); the music is Scraggle Band's (music.js). This file decides what an event sounds like.
//   dev/audio-test.mjs and dev/audio-test.html measure all of it.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createMusic, tuneOf, TUNES } from './music.js';
import { createJazz } from './jazz.js';
import { TOYSOUNDS } from './toysounds.js';
import { ANIMALS, CRITTER_IDS, SOUNDS, TRICK_IDS } from './sounds.js';

const num = (v, d) => (Number.isFinite(v) ? v : d), clamp01 = (v) => clamp(num(v, 0), 0, 1), R = (a, b) => a + Math.random() * (b - a);
/** what the world may call a surface -> what it is knocked as */
const STUFF = { ground: 'dirt', crust: 'dirt', terrain: 'dirt', clay: 'dirt', porcelain: 'tile', toilet: 'tile', throne: 'tile', static: 'wood', shelf: 'wood', crate: 'wood', post: 'wood', ramp: 'wood', mover: 'wood', seesaw: 'wood', lever: 'wood', cardboard: 'card', metal: 'iron', gate: 'iron', spinner: 'iron', pipe: 'iron', fan: 'iron', beans: 'iron', bouncer: 'bouncer', pad: 'bouncer', balloon: 'balloon', critter: 'poo', poop: 'poo' };
const stuff = (m) => { m = String(m ?? 'dirt').split('.')[0]; return Object.hasOwn(SOUNDS, 'knock.' + m) || m === 'bouncer' || m === 'balloon' ? m : STUFF[m] || 'dirt'; };
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { walk: .2, splat: .035, score: .09, combo: .05, critter: .03, flush: .9, lid: .15, wind: .8, cheer: .5, groan: .6, hurt: .2, explode: .06, crater: .08, crumble: .08, bouncer: .07, pipe: .2, food: .06, click: .04, beans: .1, fall: .5, newround: .5, clunk: .06, snip: .05, trigger: .08, open: .1, switch: .1, spring: .07, pulley: .25, domino: .05, flatten: .6, sweep: 1, gone: .3, chatter: .3,
  /* round 8 */ pegdown: .05, pegkick: .07, pegsoft: .08, gunkoff: .07, brickoff: .06, unblock: .4, hairtear: .07, trampin: .1, tramp: .1, ropehit: .1, ropebell: .15, jelly: .1, cupcatch: .08, cupdrop: .08, wheeldone: .8, pocketin: .1, hood: .1, beetlegrab: .15, beetleroll: .48, beetletoss: .15, spidergrab: .2, spiderthrow: .15, flyhit: .06, pillhit: .08, split: .3, splitgone: .3, whip: .07 };
const PRIO = { walk: 1, score: 0, crumble: 2, splat: 3, critter: 4, bouncer: 4, combo: 5, domino: 2, chain: 7, clunk: 8, phone: 9, ting: 9, chatter: 8, snip: 6, trigger: 6, open: 6, switch: 5, spring: 6, pulley: 4, flatten: 8, sweep: 9, gone: 5, trick: 6, fire: 6, explode: 7, plop: 9, flush: 9, won: 9, over: 9, lost: 9, star: 8, levelup: 8, fall: 8, roundover: 8, newround: 8,
  /* round 8: the line goes before what it answers, and what it answers before the knocks */ vibe: 8, bass: 7, stab: 7, brush: 3, pegdown: 3, gunkoff: 4, brickoff: 3, hairtear: 4, trampin: 3, hood: 4, beetleroll: 1, unblock: 7, wheeldone: 7, ropebell: 7, split: 7 };
const INKEY = new Set(['ropebell', 'wheeldone']), MOST = { vibe: 8, bass: 3, stab: 2, brush: 3 };      // toys' sounds that are played in the key of the tune; how many notes of an instrument at once
const TOILET = { potty: 0, urinal: 0, portaloo: 2 };
/** V2: how a thing that is not poo knocks on the bowl (clunk 0..2), and what it has to say on the way down: [sound, seconds after, in the key of the tune?] */
const HEFT = { ring: 0, keys: 0, specs: 0, brush: 0, marble: 0, bowling: 2 }, LAST = { phone: ['phone', .14, true], ring: ['ting', .16, true], teeth: ['chatter', .12, false], keys: ['ting', .14, true] };

export function createAudio({ context = null, music: withMusic = !context } = {}) {
  const volumes = { music: .6, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), band = withMusic && typeof AudioBuffer !== 'undefined' ? createMusic() : null;
  const last = {}, cast = new Set(); const jazz = createJazz(() => (band && band.place) || { name: tune || 'bathroom', key: 0, t: desk.ctx ? desk.ctx.currentTime : 0 }); let tune = null, pull = 0, tug = 0, tugAt = 0, breeze = 0, heap = 0, oops = 0, climb = -9, steps = 0, rollAt = 0, spares = 0, frameT = 0; const stats = { events: 0, handleMs: 0 };
  const creak = desk.held((c) => bank.loop(c, 'creak')), fan = desk.held((c) => bank.loop(c, 'fan')), roll = desk.held((c) => bank.loop(c, 'roll'));
  if (!context) setTimeout(() => bank.stock(), 200);

  /** where on the screen: -1..1 across it, and how far outside */
  let cam = null; const view = (e) => { if (!cam || !Number.isFinite(e.x)) return { pan: 0, near: 1 }; const z = num(cam.zoom, 1) || 1, u = (e.x - num(cam.x, e.x)) / (800 / z), v = (num(e.y, num(cam.y, 0)) - num(cam.y, 0)) / (450 / z), off = Math.max(0, Math.abs(u) - 1, Math.abs(v) - 1); return { pan: clamp(u, -1, 1) * .8, near: 1 / (1 + 1.6 * off) }; };
  /** make one noise. at: { pan, near }; o: { step, gain, rate, delay, most, spread (random detune) } */
  function make(name, at = {}, o = {}) {
    if (!desk.live || !SOUNDS[name]) return; const t = desk.ctx.currentTime, k = name + (o.lane ?? ''), gap = o.gap ?? GAP[name] ?? .045; if (t - (last[k] ?? -9) < gap) return; last[k] = t;
    const spread = o.spread ?? .04, rate = (o.rate ?? 1) * R(1 - spread, 1 + spread), gain = clamp((o.gain ?? 1) * (at.near ?? 1), 0, 1); if (gain < .02) return;
    desk.play(bank.take(desk.ctx, name, clamp(o.step ?? 0, 0, SOUNDS[name][2] - 1)), { name, gain, rate: clamp(rate, .5, 1.6), pan: at.pan ?? 0, prio: o.prio ?? PRIO[name] ?? (name.startsWith('break') ? 3 : name.startsWith('knock') ? 1 : 5), delay: o.delay, most: o.most ?? (name.startsWith('knock') ? 6 : 4) });
  }
  const since = (k) => desk.ctx.currentTime - (last[k] ?? -9);
  const tuned = () => Math.pow(2, (band ? band.key : 0) / 12);           // chimes play in the key of the tune
  const who = (world, e) => { const f = world.figures || [], a = e.animal || (e.player != null && f.find((q) => q.player === e.player) || {}).id || (world.state && world.state.shooter) || (f[0] || {}).id; return Math.max(0, ANIMALS.indexOf(a)); };
  const toiletOf = (world, e) => { let t = e.toilet; if (t && typeof t === 'object') t = t.t || t.id; if (typeof t === 'number') t = ((world.level && world.level.toilets || [])[t] || {}).t; return t || 'toilet'; };

  /** how hard: 0..1 from a closing speed in units a second. Things that only lean on each other say nothing. */
  const force = (speed) => Math.pow(clamp01((num(speed, 300) - 45) / 1050), .6), size = (v) => (v < .36 ? 0 : v < .68 ? 1 : 2);
  const knock = (m, v, at, o = {}) => { if (v <= .04) return; if (m === 'balloon') make('critter', at, { step: CRITTER_IDS.indexOf('bubble'), rate: .72, gain: 1, lane: 'balloon' }); else if (m === 'bouncer') make('bouncer', at, { gain: .45 + .55 * v, rate: 1.12 - .16 * v }); else if (!crowded(m, v)) make('knock.' + m, at, { step: size(v), gain: .2 + .8 * v, spread: .09, gap: .03, ...o }); };
  /** a tower coming down: a knock needs a little room after the last one of its stuff (a different bit each time, so it never ticks evenly), unless it is clearly the harder one */
  const hard = {}, crowded = (m, v) => { const h = hard[m] || (hard[m] = { t: -9, v: 0, room: 0 }), t = desk.ctx.currentTime; if (t - h.t < h.room && v < h.v * 1.25) return true; h.t = t; h.v = v; h.room = R(.055, .12); return false; };

  const ON = {
    walk: (e, w, at) => make('walk', at, { spread: .1 }), squat: (e, w, at) => make('squat', at, { step: who(w, e) }), load: (e, w, at) => make('load', at),
    fire: (e, w, at) => { const p = clamp01(e.power ?? .7); make('fire', at, { step: Math.round(p * 2), gain: .65 + .35 * p }); pull = tug = 0; },
    trick: (e, w, at) => make('trick', at, { step: Math.max(0, TRICK_IDS.indexOf(e.id)) }),
    splat: (e, w, at) => { let s = num(e.size, 1); if (s > 4) s /= 20; make('splat', at, { step: s < .7 ? 0 : s < 1.5 ? 1 : 2, gain: .55 + .3 * clamp(s, 0, 1.5), spread: .08 }); },      // (1 = a plain poo; radii work too)
    crumble: (e, w, at) => make('crumble', at),
    critter: (e, w, at) => make('critter', at, { step: Math.max(0, CRITTER_IDS.indexOf(e.id)), lane: e.id }),
    food: (e, w, at) => make('food', at), gulp: (e, w, at) => { make('gulp', at); make('yum', at, { step: who(w, e), delay: .34 }); },
    plop: (e, w, at) => {
      const t = toiletOf(w, e), extra = e.extra === true || e.extra == null && desk.ctx && desk.ctx.currentTime - (last.plop ?? -9) < 1.2 && num(e.points, 999) < 600; make('plop', at, { step: TOILET[t] ?? 1, gain: extra ? .6 : 1, rate: extra ? 1.18 : 1, gap: .07 });
      if (e.thing) { const said = LAST[e.thing]; make('clunk', at, { step: HEFT[e.thing] ?? 1, gain: extra ? .7 : 1 }); if (said) make(said[0], at, { delay: said[1], rate: (said[2] ? tuned() : 1) * (e.thing === 'keys' ? .8 : 1), gain: e.thing === 'keys' ? .6 : 1, spread: said[2] ? 0 : .04, lane: e.thing }); }
      if (extra) return;
      desk.duck(.45, 1.9); if (e.swish) make('swish', at, { delay: .3, rate: tuned(), spread: 0 }); if (t === 'throne') make('royal', at, { delay: .42, spread: 0 });
    },
    flush: (e, w, at) => make('flush', at, { delay: .3, rate: TOILET[toiletOf(w, e)] === 0 ? 1.14 : 1, spread: .02 }),
    lid: (e, w, at) => make('lid', at, e.open ? { rate: 1.32, gain: .55, lane: 'open' } : {}),          // knocked open, or down after the flush
    explode: (e, w, at) => {       // a wombat's brick only thumps the ground, a cow pie is a wet one (its trick is heard already); a tin goes off with its lid
      if (e.kind === 'thump') return make('crater', at, { rate: .9 }); const pie = e.kind === 'pie'; if (!e.kind || e.kind === 'beans') make('beans', at, { gain: .6 });
      make('explode', at, { gain: pie ? .5 : clamp(.6 + num(e.radius, 200) / 500, .6, 1), rate: pie ? 1.2 : 1, delay: .015 }); desk.duck(.6, .5);
    },
    fan: () => { breeze = 1; }, pipe: (e, w, at) => make('pipe', at, e.out ? { rate: 1.3, gain: .6, lane: 'out' } : {}),
    // a falling building scores dozens of times: past the top of the scale only every fourth link still rings, and the chain's own note goes first
    combo: (e, w, at) => { const n = num(e.n, 2); if (n > 11 && n % 4 || desk.ctx.currentTime - climb < .16) return; make('combo', at, { step: clamp(n - 2, 0, 9), rate: tuned(), spread: 0, gain: n > 11 ? .5 : 1 }); },
    // V2: the chain. Several steps can come in one frame (a button and the trapdoor it opens): they are played one after another, so it is always a run and never a chord
    chain: (e, w, at) => { const t = desk.ctx.currentTime, when = Math.max(t, climb + .09); if (when > t + .5) return; climb = when; make('chain', { pan: at.pan * .6, near: Math.max(at.near, .7) }, { step: clamp(num(e.n, 1) - 1, 0, 8), rate: tuned(), spread: 0, gap: 0, delay: when - t, most: 7 }); },
    snip: (e, w, at) => make('snip', at), trigger: (e, w, at) => make('trigger', at, { step: e.what === 'lever' ? 1 : 0, spread: .02 }), open: (e, w, at) => make('open', at, { step: e.what === 'trapdoor' ? 1 : 0, delay: .03 }),
    switch: (e, w, at) => make('switch', at, { step: e.on ? 1 : 0, gain: .8 }), spring: (e, w, at) => make('spring', at), pulley: (e, w, at) => make('pulley', at),
    domino: (e, w, at) => make('domino', at, { rate: 1 + .018 * Math.min(12, num(e.n, 1)), gain: .85, spread: .05, most: 5 }),
    flatten: (e, w, at) => { make('flatten', { pan: at.pan * .6, near: Math.max(at.near, .6) }); make('cheer', {}, { step: who(w, e), delay: .75, gain: .8 }); desk.duck(.6, 1.2); },
    /* round 8 (js/game/bling.js asks for these): the next note of the run; the run is over; something is finished */
    lick: (e, w, at) => { const t = desk.ctx.currentTime, n = num(e.n, 1); jazz.lick(t, n, at.pan * .5); if (e.fill) jazz.fill(t, e.fill); }, runend: (e) => jazz.end(desk.ctx.currentTime, num(e.n, 1)), turnaround: () => jazz.turn(desk.ctx.currentTime),
    ...Object.fromEntries(Object.keys(TOYSOUNDS).filter((n) => !(n in MOST)).map((n) => [n, (e, w, at) => make(n, at, { step: num(e.step, 0), gain: e.gain ?? (e.speed > 0 ? .5 + .5 * clamp01(e.speed / 600) : 1), ...(INKEY.has(n) ? { rate: tuned(), spread: 0 } : {}) })])),
    sweep: (e, w, at) => make('sweep', { pan: at.pan * .5 }, { rate: tuned(), spread: 0, delay: .5 }),
    score: (e, w, at, busy) => { if (!busy) make('score', at, { rate: tuned(), spread: 0 }); },
    shooterOut: (e, w, at) => { const t = desk.ctx.currentTime; spares = t - (last.spare ?? -9) < 3 ? spares + 1 : 0; make('spare', at, { rate: tuned() * Math.pow(2, [0, 2, 4, 5, 7][Math.min(4, spares)] / 12), spread: 0 }); },
    won: (e, w) => { if (!band || !band.ready('won')) make('won', {}, { spread: 0 }); make('cheer', { pan: 0 }, { step: who(w, e), delay: .15 }); for (let i = 0; i < Math.min(3, num(e.stars, 0)); i++) make('star', { pan: (i - 1) * .35 }, { step: i, lane: i, delay: .7 + i * .42, spread: 0 }); },
    lost: (e, w, at) => { if (e.thing) return make('gone', { pan: at.pan, near: Math.max(at.near, .5) }); if (!band || !band.ready('lost')) make('lost', {}, { spread: 0 }); make('groan', {}, { step: who(w, e), delay: .1 }); },
    fall: (e, w, at) => make('fall', { pan: at.pan }, { spread: .02, lane: e.player }),          // he is under the picture by now: heard all the same
    newround: () => make('newround', {}, { rate: tuned(), spread: 0 }),
    turn: (e) => make('turn', { pan: e.player ? .4 : -.4 }, { step: e.player ? 1 : 0, rate: tuned(), spread: 0, delay: since('newround') < .1 ? .75 : 0 }),       // (comes with the new round: wait for it)
    crater: (e, w, at) => make('crater', at, { gain: clamp(.55 + num(e.radius, 46) / 130, .5, 1), rate: clamp(1.25 - num(e.radius, 46) / 190, .7, 1.2) }),
    hurt: (e, w, at) => make('hurt', at, { step: who(w, e), gain: .6 + .4 * clamp01(num(e.damage, 20) / 34), lane: e.player }),
    heal: (e, w, at) => make('heal', at, { rate: tuned(), spread: 0 }), levelup: (e, w, at) => make('levelup', { pan: at.pan * .5 }, { rate: tuned(), spread: 0 }), card: () => make('card'),
    roundover: (e, w) => { const wait = clamp(1.7 - Math.min(since('fall0'), since('fall1')), 0, 1.5); make('roundover', {}, { spread: 0, delay: wait }); if (num(e.winner, -1) >= 0) make('cheer', {}, { step: who(w, { player: e.winner }), delay: .5 + wait }); },
    over: (e, w) => { if (!band || !band.ready('won')) make('over', {}, { spread: 0 }); make('cheer', {}, { step: who(w, { player: Math.max(0, num(e.winner, 0)) }), delay: .3 }); },
    cheer: (e, w, at) => make('cheer', at, { step: who(w, e) }), groan: (e, w, at) => make('groan', at, { step: who(w, e) }),
    wind: (e, w) => { const v = num(e.wind ?? (w.state && w.state.wind), 120); make('wind', { pan: v < 0 ? .5 : -.5 }, { gain: .35 + .65 * clamp01(Math.abs(v) / 260) }); },
  };
  const LOUD = new Set(['chain', 'domino', 'flatten', 'plop', 'critter', 'break', 'food', 'combo', 'shooterOut', 'explode', 'lick']), worst = new Map();

  let wanted = null; const begin = (scene, theme) => { tune = tuneOf(scene, theme); if (!band) return; band.play(tune); if (scene === 'level') { band.load('won'); band.load('lost'); } else if (scene === 'wars') band.load('won'); };
  const api = {
    unlock() { if (desk.dead) return; const first = !desk.ctx; desk.unlock(); if (first && desk.ctx && band) band.attach(desk.ctx, desk.nodes.mus); },
    handle(events, world) {
      if (wanted && world) { begin('level', world.L && world.L.tune || wanted); wanted = null; }
      if (!desk.live || !world) return; const t0 = performance.now(), now = desk.ctx.currentTime, dt = clamp(now - frameT, 0, 1); frameT = now; cam = world.cam;
      try {
        if (world.theme) desk.place(world.L && world.L.tune || world.theme.id || world.theme);
        for (const f of world.figures || []) { const i = ANIMALS.indexOf(f.id); if (i >= 0 && !cast.has(i)) { cast.add(i); if (!context) bank.cast(i); } if (f.pose === 'walk' && now - (last.walk ?? -9) > .27) make('walk', view(f), { spread: .1 }); }
        // knocks: of all that touched the same stuff in this frame only the hardest is heard, and not at all if something of that stuff broke
        // round 8: a level names its tune (`tune` in its head). A note of the run takes the place of the old chimes, a turnaround that of the old broom, and a toy's own sound (`mutes`) that of its stand-ins at the same place
        let sung = false, turned = false, mutes = null; for (const e of events || []) if (e) { if (e.type === 'lick') sung = true; else if (e.type === 'turnaround') turned = true; else if (e.mutes) (mutes ||= []).push(e); }
        if (sung || turned || mutes) events = events.filter((e) => e && !(sung && e.type === 'chain' || turned && e.type === 'sweep' || mutes && mutes.some((m) => m !== e && m.x === e.x && m.y === e.y && m.mutes.split(' ').includes(e.type))));
        worst.clear(); let n = 0, breaks = 0, busy = false, stretched = false; for (const e of events || []) if (e) { if (LOUD.has(e.type)) busy = true; if (e.type === 'hit' || e.type === 'bounce') { const m = stuff(e.material), was = worst.get(m); if (!was || num(e.speed, 0) > num(was.speed, 0)) worst.set(m, e); } }
        for (const e of events || []) {
          if (!e) continue; n++;
          if (e.type === 'break') { const m = stuff(e.material); worst.delete(m); if (breaks < 5) make('break.' + (SOUNDS['break.' + m] ? m : 'wood'), view(e), { delay: breaks * .021, spread: .1, lane: breaks % 2, gap: .07, gain: breaks ? .75 : .95, most: 3 }); breaks++; }
          else if (e.type === 'stretch') { const p = clamp01(e.pull); tug = Math.min(1, tug + Math.abs(p - pull) * 5); pull = p; tugAt = view(e).pan; stretched = true; }
          else if (e.type !== 'hit' && e.type !== 'bounce' && Object.hasOwn(ON, e.type)) ON[e.type](e, world, view(e), busy);
        }
        for (const [m, e] of worst) { const v = force(e.speed), at = view(e); knock(m, v, at); if (e.type === 'bounce' && m !== 'balloon') make('knock.poo', at, { step: size(v), gain: (.25 + .6 * v) * (v > .04 ? 1 : 0), spread: .08 }); }
        // many at once are more than knocks: the floor feels it
        heap *= Math.exp(-dt / .3); let at = null; for (const e of events || []) if (e && e.type === 'hit') { heap += force(e.speed); at = e; }
        if (at && heap > 2) make('crater', view(at), { gain: clamp(.2 + heap * .06, 0, .6), rate: .85, gap: .28, lane: 'heap', spread: .1 });
        jazz.due(now, (name, q, delay) => make(name, { pan: q.pan, near: 1 }, { step: q.step, rate: q.rate, gain: q.gain * (q.tag === 'lick' ? 1 : .85), delay, spread: 0, gap: 0, most: q.tag === 'lick' ? 20 : MOST[name], prio: q.tag === 'lick' ? 9 : PRIO[name] }));
        // held: the band while it is being pulled, fans while they are in sight
        tug *= Math.exp(-dt / (stretched ? .16 : .07)); creak.set(tug > .01 ? 1.3 * Math.pow(Math.min(1, tug), .6) * (.45 + .55 * pull) : 0, .8 + 1.35 * pull, tugAt);
        breeze *= Math.exp(-dt / .35); let air = 0, where = 0; for (const g of world.level && world.level.gadgets || []) if (g && g.t === 'fan') { const v = view(g), k = v.near * v.near; if (k > air) { air = k; where = v.pan; } } fan.set(air * .3 + breeze * .9, 1 + .35 * breeze, where);
        // V2: whatever round thing is rolling: louder and higher the faster it goes. `steps` follows its speed slowly, so a hop over a joint is not a gap
        const ball = world.rolling, fast = ball ? clamp01((num(ball.speed, 0) - 50) / 650) : 0, seen = ball ? view(ball) : null; steps += (fast - steps) * (1 - Math.exp(-dt / (fast > steps ? .05 : .11))); if (seen) rollAt = seen.pan;
        roll.set(steps > .01 ? .95 * Math.pow(steps, .7) * (seen ? .35 + .65 * seen.near : .8) * (ball && ball.what === 'marble' ? .6 : 1) : 0, .7 + .75 * steps + (ball && ball.what === 'marble' ? .35 : 0), rollAt);
        stats.events += n;
      } catch (err) { if (!oops++) console.warn('sound:', err); }
      stats.handleMs += (performance.now() - t0 - stats.handleMs) * .05;
    },
    /** A level's tune begins with its first frame: the level itself says which (handle) */
    music(scene, theme) { jazz.clear(); theme = theme && theme.id || theme; if (scene === 'level') { wanted = theme || 'bathroom'; return; } wanted = null; begin(scene, theme); },
    setVolume(k, v) { if (!(k in volumes) || !Number.isFinite(+v)) return; volumes[k] = clamp(+v, 0, 1); desk.volume(k); },
    volumes,
    /** not in the contract: any sound by name (`audio.play('click')` for buttons). o: { step, gain, rate, pan, delay } */
    play(name, o = {}) { if (desk.live && Object.hasOwn(SOUNDS, name)) make(name, { pan: o.pan || 0 }, { spread: 0, gap: 0, ...o }); },
    get stats() { return { ...stats, ...desk.stats, voices: desk.voices.length, level: desk.level, context: desk.ctx ? desk.ctx.state : 'none', bank: bank.stats, music: band ? { ...band.state, tunes: band.info } : null }; },
    names: Object.keys(SOUNDS), events: ['stretch', 'bounce', 'hit', 'break', ...Object.keys(ON)], tunes: Object.keys(TUNES), desk, bank, band, jazz,
  };
  if (band && !context) setTimeout(() => { if (!tune) band.load('title'); }, 900);
  return api;
}
