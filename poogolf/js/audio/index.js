// Sound for Poo Golf: createAudio() (CONTRACT.md, section 8). Effects are synthesised, the strokes from the owner's
// recordings (sounds.js, recordings.js; made by a worker into bank.js), played
// where they happen (engine.js); the music is Scraggle Band's (music.js). This file decides what an event sounds like.
//   dev/audio-test.mjs and dev/audio-test.html measure all of it.
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createMusic, tuneOf, TUNES } from './music.js';
import { ANIMALS, CRITTER_IDS, SCORES, SOUNDS } from './sounds.js';
import { loadRecordings } from './recordings.js';

const num = (v, d) => (Number.isFinite(v) ? v : d), clamp01 = (v) => clamp(num(v, 0), 0, 1), R = (a, b) => a + Math.random() * (b - a);
/** what the world may call a surface -> what it is knocked as */
const STUFF = { ground: 'dirt', crust: 'dirt', terrain: 'dirt', clay: 'dirt', porcelain: 'tile', toilet: 'tile', throne: 'tile', static: 'wood', shelf: 'wood', crate: 'wood', post: 'wood', ramp: 'wood', mover: 'wood', seesaw: 'wood', lever: 'wood', cardboard: 'card', metal: 'iron', gate: 'iron', spinner: 'iron', pipe: 'iron', fan: 'iron', beans: 'iron', bouncer: 'bouncer', pad: 'bouncer', balloon: 'balloon', critter: 'poo', poop: 'poo' };
const stuff = (m) => { m = String(m ?? 'dirt').split('.')[0]; return Object.hasOwn(SOUNDS, 'knock.' + m) || m === 'bouncer' || m === 'balloon' ? m : STUFF[m] || 'dirt'; };
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { splat: .035, critter: .03, flush: .9, lid: .15, cheer: .5, groan: .6, explode: .06, thump: .08, crumble: .08, bouncer: .07, pipe: .2, food: .06, click: .04, beans: .1, stroke: .12, strain: 1.6, flag: .25, splash: .2, settle: .3, score: .8, far: .8, lost: .8, arrive: .8, land: .3 };
const PRIO = { settle: 0, crumble: 2, splat: 3, critter: 4, bouncer: 4, flag: 4, strain: 4, land: 5, pop: 6, poof: 6, explode: 7, stroke: 9, splash: 8, far: 9, lost: 9, plop: 9, flush: 9, score: 9 };
/** how big he is: the same fart comes lower out of an elephant */
const SIZE = { rabbit: 1.1, wombat: .97, penguin: 1.03, goose: 1.05, cow: .92, hippo: .88, bird: 1.12, elephant: .86 };
const TOILET = { potty: 0, urinal: 0, portaloo: 2 };

export function createAudio({ context = null, music: withMusic = !context } = {}) {
  const volumes = { music: .6, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), band = withMusic && typeof AudioBuffer !== 'undefined' ? createMusic() : null;
  const last = {}, cast = new Set(); let tune = null, back = 0, pull = 0, wound = 0, tug = 0, tugAt = 0, breeze = 0, high = 0, heap = 0, mood = 4, gone = null, known = null, strokes = 0, fed = 0, oops = 0, frameT = 0; const stats = { events: 0, handleMs: 0 };
  const hold = desk.held((c) => bank.loop(c, 'hold')), gale = desk.held((c) => bank.loop(c, 'high')), fan = desk.held((c) => bank.loop(c, 'fan'));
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
  const who = (world, e) => Math.max(0, ANIMALS.indexOf(e.animal || ((world.figures || [])[0] || {}).id));
  /** one of the two stings, and the tune again when it is over */
  const sting = (name) => { if (!band || !tune || !band.ready(name)) return false; const mine = tune; band.play(name); clearTimeout(back); back = setTimeout(() => { if (tune === mine) band.play(tune); }, (band.info[name] ? band.info[name].seconds : 4) * 1000 + 150); return true; };
  const toiletOf = (world, e) => { let t = e.toilet; if (t && typeof t === 'object') t = t.t || t.id; if (typeof t === 'number') t = ((world.level && world.level.toilets || [])[t] || {}).t; return t || 'toilet'; };

  /** how hard: 0..1 from a closing speed in units a second. Things that only lean on each other say nothing. */
  const force = (speed) => Math.pow(clamp01((num(speed, 300) - 45) / 1050), .6), size = (v) => (v < .36 ? 0 : v < .68 ? 1 : 2);
  const knock = (m, v, at, o = {}) => { if (v <= .04) return; if (m === 'balloon') make('critter', at, { step: CRITTER_IDS.indexOf('bubble'), rate: .72, gain: 1, lane: 'balloon' }); else if (m === 'bouncer') make('bouncer', at, { gain: .45 + .55 * v, rate: 1.12 - .16 * v }); else if (!crowded(m, v)) make('knock.' + m, at, { step: size(v), gain: .2 + .8 * v, spread: .09, gap: .03, ...o }); };
  /** a tower coming down: a knock needs a little room after the last one of its stuff (a different bit each time, so it never ticks evenly), unless it is clearly the harder one */
  const hard = {}, crowded = (m, v) => { const h = hard[m] || (hard[m] = { t: -9, v: 0, room: 0 }), t = desk.ctx.currentTime; if (t - h.t < h.room && v < h.v * 1.25) return true; h.t = t; h.v = v; h.room = R(.055, .12); return false; };

  /** how high the poo flies, 0..1: over the lie it left, by the poo itself if the world shows it, by the camera (which follows it) if not */
  const height = (world) => { const S = world.state, y = num(world.sim && world.sim.shot && world.sim.shot.main && world.sim.shot.main.b && world.sim.shot.main.b.y, num(cam && cam.y, 0) + 250); return clamp01((num(S.lie && S.lie.y, y) - y - 260) / 900); };

  /** being wound up to `p`: the hum follows, and near the top he groans once */
  const wind = (world, e, p) => { p = clamp01(p); tug = Math.min(1, tug + Math.abs(p - pull) * 5); pull = p; tugAt = view(e).pan; if (p > .88 && !wound) { wound = 1; make('strain', view(e), { step: who(world, e), gain: .8 }); } else if (p < .5) wound = 0; };

  const ON = {
    /** the drop: louder, longer and lower the harder he pushed */
    stroke: (e, w, at) => {
      const p = clamp01(e.power ?? .6), five = p * 5, s = Math.min(4, Math.floor(five)); pull = tug = wound = 0;
      make('stroke', at, { step: s, gain: .55 + .45 * p, rate: (1.06 - .12 * clamp(five - s, 0, 1)) * (SIZE[ANIMALS[who(w, e)]] || 1), spread: .03, most: 2 }); if (p > .55) desk.duck(.62, .5);
    },
    arrive: (e, w, at) => make('arrive', at), land: (e, w, at) => make('land', at), rest: (e, w, at) => make('settle', at),
    poof: (e, w, at) => make('poof', at), pop: (e, w, at) => make('pop', at, { delay: since('poof') < .12 ? .16 : 0 }),
    dive: (e, w, at) => make('dive', at), flag: (e, w, at) => make('flag', at),
    splash: (e, w, at) => { make('splash', at); make('groan', { pan: at.pan * .5 }, { step: who(w, e), delay: .45, gain: .8 }); },
    far: (e, w, at) => { make('far', { pan: at.pan * .5 }, { spread: .01 }); desk.duck(.4, 1.6); }, lost: (e, w, at) => { make('lost', { pan: at.pan * .5 }, { spread: .01 }); desk.duck(.5, .9); },
    /** the score, once the plop has been heard */
    holed: (e, w, at, busy) => {
      const d = num(e.diff, num(e.strokes, 0) - num(e.par, 0)), found = SCORES.indexOf(e.name), s = found >= 0 ? found : num(e.strokes, 2) === 1 ? 0 : clamp(d + 4, 1, 8), gave = e.gaveUp === true || w.state && w.state.result && w.state.result.gaveUp;
      if (!gave && since('plop') > .5 && !busy) make('plop', at, { step: 1 }); const delay = gave ? 0 : .72; desk.duck(.35, delay + 1.5);
      const sung = s === 0 && sting('won') || s === 8 && sting('lost'); if (!sung || s === 8) make('score', {}, { step: s, delay, rate: s === 8 ? 1 : tuned(), spread: s === 8 ? .05 : 0 });
      mood = s;
    },
    splat: (e, w, at) => { let s = num(e.size, 1); if (s > 4) s /= 20; make('splat', at, { step: s < .7 ? 0 : s < 1.5 ? 1 : 2, gain: .55 + .3 * clamp(s, 0, 1.5), spread: .08 }); },      // (1 = a plain poo; radii work too)
    crumble: (e, w, at) => make('crumble', at),
    critter: (e, w, at) => make('critter', at, { step: Math.max(0, CRITTER_IDS.indexOf(e.id)), lane: e.id }),
    food: (e, w, at) => make('food', at), gulp: (e, w, at) => { make('gulp', at); make('yum', at, { step: who(w, e), delay: .34 }); },
    plop: (e, w, at) => { const x = e.extra === true; if (e.gimme) make('stroke', at, { step: 0, gain: .5, spread: .03, most: 2 }); make('plop', at, { step: TOILET[toiletOf(w, e)] ?? 1, gain: x ? .6 : 1, rate: x ? 1.18 : 1, gap: .1 }); if (!x) desk.duck(.45, 1.9); },
    flush: (e, w, at) => { if (e.golfer) make('plop', at, { step: 2, rate: .86, lane: 'golfer' }); else make('flush', at, { delay: .1, rate: TOILET[toiletOf(w, e)] === 0 ? 1.14 : 1, spread: .02 }); },        // (he goes in while the poo's flush still runs: a bigger plop)
    lid: (e, w, at) => make('lid', at, e.open ? { rate: 1.32, gain: .55, lane: 'open' } : {}),          // knocked open, or down after the flush
    explode: (e, w, at) => {       // a tin goes off with its lid
      if (e.kind === 'thump') return make('thump', at, { rate: .9 }); if (!e.kind || e.kind === 'beans') make('beans', at, { gain: .6 });
      make('explode', at, { gain: clamp(.6 + num(e.radius, 200) / 500, .6, 1), delay: .015 }); desk.duck(.6, .5);
    },
    fan: () => { breeze = 1; }, pipe: (e, w, at) => make('pipe', at, e.out ? { rate: 1.3, gain: .6, lane: 'out' } : {}),
    crater: (e, w, at) => make('thump', at, { gain: clamp(.55 + num(e.radius, 46) / 130, .5, 1), rate: clamp(1.25 - num(e.radius, 46) / 190, .7, 1.2) }),
    cheer: (e, w, at) => make(mood < 6 ? 'cheer' : 'groan', at, { step: who(w, e) }), groan: (e, w, at) => make('groan', at, { step: who(w, e) }),
  };
  const worst = new Map();

  const api = {
    unlock() { if (desk.dead) return; const first = !desk.ctx; desk.unlock(); if (first && desk.ctx && band) band.attach(desk.ctx, desk.nodes.mus); },
    handle(events, world) {
      if (!desk.live || !world) return; const t0 = performance.now(), now = desk.ctx.currentTime, dt = clamp(now - frameT, 0, 1); frameT = now; cam = world.cam;
      try {
        if (world.theme) desk.place(world.theme.id || world.theme);
        for (const f of world.figures || []) { const i = ANIMALS.indexOf(f.id); if (i >= 0 && !cast.has(i)) { cast.add(i); if (!context) bank.cast(i); } }
        // knocks: of all that touched the same stuff in this frame only the hardest is heard, and not at all if something of that stuff broke
        worst.clear(); let n = 0, breaks = 0, busy = false, stretched = false; for (const e of events || []) if (e) { if (e.type === 'plop') busy = true; if (e.type === 'hit' || e.type === 'bounce') { const m = stuff(e.material), was = worst.get(m); if (!was || num(e.speed, 0) > num(was.speed, 0)) worst.set(m, e); } }
        for (const e of events || []) {
          if (!e) continue; n++;
          if (e.type === 'break') { const m = stuff(e.material); worst.delete(m); if (breaks < 5) make('break.' + (SOUNDS['break.' + m] ? m : 'wood'), view(e), { delay: breaks * .021, spread: .1, lane: breaks % 2, gap: .07, gain: breaks ? .75 : .95, most: 3 }); breaks++; }
          else if (e.type === 'stretch') { wind(world, e, e.pull); stretched = true; }
          else if (e.type !== 'hit' && e.type !== 'bounce' && Object.hasOwn(ON, e.type)) ON[e.type](e, world, view(e), busy);
        }
        for (const [m, e] of worst) { const v = force(e.speed), at = view(e); knock(m, v, at); if (e.type === 'bounce' && m !== 'balloon') make('knock.poo', at, { step: size(v), gain: (.25 + .6 * v) * (v > .04 ? 1 : 0), spread: .08 }); }
        // what a finger did between two steps (letting go, eating) may be gone from world.events by the time we are asked: the state still tells
        const Z = world.state || {}, had = (t) => (events || []).some((e) => e && e.type === t), f0 = (world.figures || [])[0] || {}, ate = (Z.fed || []).length; if (known !== world) { known = world; strokes = num(Z.strokes, 0); fed = ate; }
        if (num(Z.strokes, 0) > strokes && Z.phase === 'flight' && !had('stroke')) ON.stroke({ power: f0.pull }, world, view(f0)); strokes = num(Z.strokes, 0); if (ate > fed && !had('gulp')) ON.gulp({}, world, view(f0)); fed = ate;
        if (!stretched && Z.phase === 'pull') { wind(world, f0, f0.pull); stretched = true; }
        const over = world.state && world.state.result; if (over && over !== gone && over.gaveUp) ON.holed({ ...over }, world, { pan: 0, near: 1 }); gone = over || null;          // moving on has no event
        // many at once are more than knocks: the floor feels it
        heap *= Math.exp(-dt / .3); let at = null; for (const e of events || []) if (e && e.type === 'hit') { heap += force(e.speed); at = e; }
        if (at && heap > 2) make('thump', view(at), { gain: clamp(.2 + heap * .06, 0, .6), rate: .85, gap: .28, lane: 'heap', spread: .1 });
        // held: he strains while he is wound up (more while it is being wound), the wind while the poo is high, fans while they are in sight
        const S = world.state || {}, tense = stretched || S.phase === 'pull'; if (!tense) pull = 0; tug *= Math.exp(-dt / .16); hold.set(tense && pull > .06 ? .3 * Math.pow(pull, 1.3) + .5 * Math.min(1, tug) * (.4 + .6 * pull) : 0, .82 + 1.05 * pull, tugAt);
        const up = S.phase === 'flight' ? height(world) : 0; high += (up - high) * (1 - Math.exp(-dt / .18)); gale.set(high > .02 ? .55 * high : 0, .8 + .6 * high, 0);
        breeze *= Math.exp(-dt / .35); let air = 0, where = 0; for (const g of world.level && world.level.gadgets || []) if (g && g.t === 'fan') { const v = view(g), k = v.near * v.near; if (k > air) { air = k; where = v.pan; } } fan.set(air * .3 + breeze * .9, 1 + .35 * breeze, where);
        stats.events += n;
      } catch (err) { if (!oops++) console.warn('sound:', err); }
      stats.handleMs += (performance.now() - t0 - stats.handleMs) * .05;
    },
    music(scene, theme) { tune = tuneOf(scene, theme && theme.id || theme); clearTimeout(back); if (!band) return; band.play(tune); if (scene === 'level') { band.load('won'); band.load('lost'); } },
    setVolume(k, v) { if (!(k in volumes) || !Number.isFinite(+v)) return; volumes[k] = clamp(+v, 0, 1); desk.volume(k); },
    volumes,
    /** not in the contract: any sound by name (`audio.play('click')` for buttons). o: { step, gain, rate, pan, delay } */
    play(name, o = {}) { if (desk.live && Object.hasOwn(SOUNDS, name)) make(name, { pan: o.pan || 0 }, { spread: 0, gap: 0, ...o }); },
    get stats() { return { ...stats, ...desk.stats, voices: desk.voices.length, level: desk.level, context: desk.ctx ? desk.ctx.state : 'none', bank: bank.stats, music: band ? { ...band.state, tunes: band.info } : null }; },
    names: Object.keys(SOUNDS), events: ['stretch', 'bounce', 'hit', 'break', ...Object.keys(ON)], tunes: Object.keys(TUNES), desk, bank, band, ready: loadRecordings,
  };
  if (band && !context) setTimeout(() => { if (!tune) band.load('title'); }, 900);
  return api;
}
