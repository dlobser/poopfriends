// Sound for Round the Bend: createAudio(). Everything is synthesised here, or made of the owner's recordings (sounds.js, recordings.js), ahead of time
// by a worker into bank.js, and played through the desk (engine.js); the music is tunes.js. This file decides what an event sounds like, and when.
//   unlock(), handle(events, race, stage), music(scene, extra), setVolume(bus, v), pause(bool), play(name, { step })
// HEAT: water is one loop a player, changed 15 times a second; the title tune ends after four turns; with nothing left to play (a menu, a pause) the
// context is suspended two seconds later, and on a hidden page at once; the worker goes home when the larder is full.
//   dev/audio-test.mjs and dev/audio-test.html measure all of it.
import { TUNE, ZONES } from '../core/catalog.js';
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { ANIMALS, SOUNDS } from './sounds.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a);
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { lean: .05, smack: .12, squeak: .5, whoosh: 1, lead: 2, zone: .8, slime: .6, jet: .4, groan: .4, cheer: 1, stuck: 1, go: 1, count: .4 };
const PRIO = { lean: 0, squeak: 1, whoosh: 1, lead: 3, zone: 4, slime: 3, jet: 3, up: 3, smack: 7, duck: 7, groan: 6, stuck: 9, boost: 8, flush: 8, go: 9, count: 9, splash: 9, cork: 8 };
const PICK = { life: 'roll', shield: 'bubble', small: 'prune' }, SOFT = new Set(['wall', 'hair', 'slime']);
/** how big the friend is: the same fart comes lower out of an elephant */
const SIZE = { rabbit: 1.1, wombat: .97, penguin: 1.03, goose: 1.05, cow: .92, hippo: .88, bird: 1.12, elephant: .86 };

export function createAudio({ context = null } = {}) {
  const volumes = { music: .6, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context }), last = {}, stats = { events: 0, handleMs: 0 };
  let scene = '', paused = false, known = null, over = false, want = null, tune = null, timer = 0, beat = -1, oops = 0; const steer = [0, 0], boosted = [-9, -9];
  const swirl = desk.held((c) => bank.loop(c, 'swirl')), water = [0, 1].map(() => ZONES.map((z) => desk.held((c) => bank.loop(c, z.id))));
  if (!context) setTimeout(() => { bank.stock(); bank.tune('race'); }, 200);

  /* ---- the desk sleeps when nobody needs it ---- */
  function idle() { clearTimeout(timer); if (context) return; let tries = 0; const f = () => { if ((scene === 'play' && !paused) || (tune && !paused)) return; if (!desk.rest() && tries++ < 6) timer = setTimeout(f, 1500); }; timer = setTimeout(f, 2000); }
  function still() { swirl.stop(); for (const w of water) for (const h of w) h.stop(); }

  /* ---- music ---- */
  function hush(secs) { want = null; if (tune) { tune.stop(secs); tune = null; } }
  function ask(name) { hush(.6); want = name; bank.tune(name).then(strike, () => {}); }
  function strike() {
    if (!want || !desk.ctx) return; const name = want, b = bank.tuneBuffer(desk.ctx, name); if (!b) return; want = null;
    tune = desk.tune(b, { loop: name === 'title' || name === 'race', turns: name === 'title' ? 4 : 0, over: () => { tune = null; idle(); } });
  }

  /** make one noise. at: { pan }; o: { step, gain, rate, delay, most, spread (random detune), lane } */
  function make(name, at, o = {}) {
    if (!desk.live || !SOUNDS[name]) return; const delay = o.delay || 0, t = desk.ctx.currentTime + delay, k = name + (o.lane ?? ''); if (t - (last[k] ?? -9) < (GAP[name] ?? .045)) return; last[k] = t;
    const spread = o.spread ?? .03, rate = clamp((o.rate ?? 1) * R(1 - spread, 1 + spread), .6, 1.3), gain = clamp(o.gain ?? 1, 0, 1); if (gain < .02) return;
    const b = bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)); if (b) desk.play(b, { name, gain, rate, pan: at.pan ?? 0, prio: PRIO[name] ?? 5, delay, most: o.most ?? 4 });
  }

  /* ---- who is heard where: each on their side of a split screen, the computer from further off ---- */
  let race = null, two = false; const at = [{ pan: 0 }, { pan: 0 }], MID = { pan: 0 };
  const poop = (p) => (race && race.poops && race.poops[p]) || {}, cpu = (p) => poop(p).cpu > 0, near = (p, k = .35) => (cpu(p) ? k : 1), who = (p) => Math.max(0, ANIMALS.indexOf(poop(p).friend)), size = (p) => SIZE[poop(p).friend] || 1;
  function meet(r) {      // a new race (a restart too: main asks for no music then)
    known = race = r; over = false; paused = false; beat = -1; desk.wake(); desk.hush(false); clearTimeout(timer); hush(.4); scene = 'play'; two = !cpu(1) && !cpu(0); at[0].pan = two ? -.3 : 0; at[1].pan = two ? .3 : .15; bank.tune('race');
    for (const p of [0, 1]) { bank.cast(who(p)); steer[p] = poop(p).steer; boosted[p] = -9; } still(); desk.place('bowl'); if (r.state && r.state.phase === 'count') make('flush', MID, { step: 2, gain: .7 });
  }
  const zoneId = (i) => (ZONES[i] ? ZONES[i].id : 'bowl');

  const ON = {
    count: () => make('count', MID, { spread: 0 }), go: () => { make('go', MID, { spread: 0 }); ask('race'); }, plunge: () => make('plunge', MID, { gain: .8 }),
    hit: (e, p, a) => {
      if (e.soft) { make('squeak', a, { gain: near(p, 0) * .9, lane: p }); make('smack', a, { step: 0, gain: near(p, .3) * .45, lane: p, rate: Math.sqrt(size(p)) * 1.3 }); return; }      // a scrape: a squeak and a light slap, no groan
      const g = near(p, .3), soft = SOFT.has(e.what); if (e.what === 'duck') make('duck', a, { gain: g, lane: p }); make('smack', a, { step: e.what === 'wall' ? 0 : soft ? 1 : 2, gain: g, lane: p, rate: Math.sqrt(size(p)) });
      if (!cpu(p) && e.lives > 0) make('groan', a, { step: who(p), gain: .8, delay: .1, lane: p });
    },
    pop: (e, p, a) => make('pop', a, { gain: near(p), lane: p }), up: (e, p, a) => make('up', a, { gain: near(p, 0), lane: p }), near: (e, p, a) => make('squeak', a, { gain: near(p, 0) * .8, lane: p }),
    stuck: (e, p, a) => { make('stuck', a, { gain: near(p, .5), lane: p }); if (!cpu(p)) desk.duck(.35, 2); },
    pick: (e, p, a) => {
      const g = near(p, .25); if (PICK[e.kind]) return make(PICK[e.kind], a, { gain: g, lane: p });
      if (e.kind === 'boost') { boosted[p] = desk.live ? desk.ctx.currentTime : 0; make('boost', a, { step: 1, gain: g, lane: p, rate: size(p) }); } else if (e.kind === 'flush') { boosted[p] = desk.live ? desk.ctx.currentTime : 0; make('flush', a, { step: 1, gain: g, lane: p }); } else if (e.kind === 'clog') make('throw', a, { gain: g, lane: p, rate: size(p) });
    },
    clog: (e) => { const to = e.to === 1 ? 1 : 0; make('hairball', at[to], { gain: near(to, .3), delay: .35, lane: to }); },
    effect: (e, p, a) => { if (e.kind === 'slow' && e.on) make('slime', a, { gain: near(p, 0) * .8, lane: p }); }, shove: (e, p, a) => make('jet', a, { gain: near(p, 0), lane: p }),
    zone: (e, p, a) => { const z = num(e.zone), id = typeof e.zone === 'string' ? e.zone : zoneId(z); if (cpu(p)) return; make('zone', a, { step: Math.max(0, ZONES.findIndex((q) => q.id === id)), gain: .8, spread: 0, lane: p }); if (!two || p === num(race.state && race.state.leader)) desk.place(id); },
    lead: (e, p, a) => { if (!cpu(p) && num(race.time) > 3) make('lead', a, { spread: 0 }); }, whoosh: (e, p, a) => { if (desk.live && desk.ctx.currentTime - boosted[p] > .6) make('whoosh', a, { gain: near(p, 0) * .5, lane: p }); },
    out: (e, p, a) => { make('cork', a, { gain: near(p, .6), rate: size(p) }); if (!cpu(p)) make('cheer', a, { step: who(p), gain: .9, delay: .35 }); },
    splash: (e, p, a) => { make('splash', a, { step: 1, gain: near(p, .7) }); make('gull', { pan: .4 }, { gain: .6, delay: 1.3 }); },
    over: () => { over = true; hush(1.2); },
  };

  /** the pipes roar with speed, each zone in its own voice; 15 times a second is plenty */
  function flow() {
    const now = desk.ctx.currentTime; if (now - beat < .066 && now >= beat) return; beat = now; const st = race.state || {}, count = st.phase === 'count';
    if (count) swirl.set(.5, 1 + .12 * clamp(1 + num(race.time) / 3, 0, 1)); else if (swirl.on) swirl.set(0);
    for (const p of [0, 1]) {
      const q = poop(p), swims = !count && !over && !cpu(p) && q.state !== 'out' && q.state !== 'done' && q.state !== 'bowl', full = TUNE.speed * num((ZONES[q.zone] || {}).speed, 1), k = clamp(num(q.v) / full, 0, 1.6), W = water[p];
      for (let z = 0; z < W.length; z++) { const h = W[z]; if (swims && z === q.zone) h.set((two ? .3 : .42) * (.35 + .65 * k), .82 + .2 * k + .02 * z, at[p].pan); else if (h.on) h.set(0, 1, at[p].pan); }
      if (q.steer !== steer[p]) { steer[p] = q.steer; if (swims && q.state === 'swim') make('lean', at[p], { step: q.steer > 0 ? 1 : 0, lane: p, spread: .02 }); }
    }
  }

  const api = {
    unlock() { desk.unlock(); strike(); idle(); },
    /** once a step, with the events of the race and then of the stage */
    handle(events, r) {
      const t0 = performance.now(); if (r && r !== known) meet(r); if (!r) return;
      for (const e of events || []) { const f = ON[e.type]; if (!f) continue; stats.events++; const p = e.p === 1 ? 1 : 0; try { f(e, p, at[p]); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } }
      if (desk.live) flow(); stats.handleMs = Math.max(stats.handleMs * .99, performance.now() - t0);
    },
    /** 'title', 'play' (quiet until the race has begun: its tune starts at GO), 'result' with 'won' or 'lost', 'none' */
    music(what, extra) {
      scene = what; paused = false; desk.wake(); desk.hush(false); if (what !== 'play') { still(); known = race = null; desk.place('bowl'); }
      if (what === 'title') ask('title'); else if (what === 'result') ask(extra === 'lost' ? 'lost' : 'won'); else hush(.5);
      idle();
    },
    setVolume(bus, v) { if (!(bus in volumes)) return; volumes[bus] = clamp(num(v), 0, 1); desk.volume(bus); },
    /** the game is paused: the tune holds its breath (and goes on from there when the desk has slept), the water dies away by itself */
    pause(on) { paused = !!on; if (!on) desk.wake(); desk.hush(!!on); if (on) { still(); idle(); } else clearTimeout(timer); },
    play(name, o = {}) { make(name, at[o.p || 0] || MID, name === 'boost' ? { step: 1, ...o } : o); },
    volumes, desk, bank, stats, get playing() { return !!tune; },
  };
  return api;
}
export { SOUNDS, ANIMALS };
