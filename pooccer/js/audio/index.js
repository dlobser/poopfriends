// Sound for Pooccer: createAudio(). Effects and instruments are made ahead of time by a worker (sounds.js, kit.js -> bank.js) and played through the desk (engine.js); the
// tune is played note by note (score.js, band.js); the engines are oscillators (motors.js). This file decides what an event sounds like, how loud, how low, and where.
//   unlock(), handle(events, match, stage) once a frame, music('title' | 'play' | 'result', 'won' | 'lost' | 'draw'), setVolume('music' | 'fx', v), pause(on), play(name)
// The mix: what a person at this screen does is loudest; other karts about half; the stalls at the back.
// HEAT: the title tune ends after two turns; with nothing left to play (a menu, a pause) the context is suspended two seconds later, and on a hidden page at once.
//   dev/sound-test.mjs measures all of it. Nobody has listened to it yet.
import { VIEW, toX } from '../core/catalog.js';
import { clamp } from './dsp.js';
import { createBank } from './bank.js';
import { createEngine } from './engine.js';
import { createBand } from './band.js';
import { createMotors, CHORD } from './motors.js';
import { ANIMALS, HIT, SOUNDS } from './sounds.js';
import { TALLY } from './score.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), R = (a, b) => a + Math.random() * (b - a), TOP = 520;
/** seconds that must pass before the same sound may start again, and who gives way when there are too many (higher stays) */
const GAP = { hit: .05, nudge: .14, wall: .05, bumper: .06, launch: .3, bump: .09, kartWall: .14, pile: .06, parp: .16, clean: .2, shot: 1.1, groan: .5, cheer: .5, save: .6, tick: .5 };
const PRIO = { nudge: 0, pile: 0, can: 1, kartWall: 2, clean: 3, parp: 3, wall: 4, bumper: 5, launch: 5, bump: 4, ram: 5, shot: 3, grow: 7, more: 7, pickup: 6, hit: 8, crack: 8, rush: 5, save: 8, plunge: 10, flush: 9, cheers: 9, tally: 9, go: 9, whistle: 10 };
export function createAudio({ context = null, light = !context && typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches } = {}) {
  const volumes = { music: .7, fx: .8 }, bank = createBank({ fixed: !!context }), desk = createEngine(volumes, { context, light }), band = createBand(desk, bank), motors = createMotors(desk), last = {}, stats = { events: 0, handleMs: 0 };
  let scene = '', paused = false, known = null, timer = 0, oops = 0, want = null, back = null, seats = [], anyone = false, frame = 0, room = null, later = 0, tries = 0; const gas = [], tyres = []; band.world.light = light;
  if (!context) setTimeout(() => bank.stock(), 150);

  /* ---- the desk sleeps when nobody needs it ---- */
  function idle() { clearTimeout(timer); if (context) return; let tries = 0; const f = () => { if (!paused && (scene === 'play' || want || band.mode || band.live.size)) { timer = setTimeout(f, 2000); return; } if (!desk.rest() && tries++ < 6) timer = setTimeout(f, 1500); }; timer = setTimeout(f, 2000); }

  /** make one noise. o: { step, gain, rate, delay, most, spread (random detune), lane, pan } */
  function make(name, o = {}) {
    if (!desk.live || !SOUNDS[name]) return; const delay = o.delay || 0, t = desk.ctx.currentTime + delay, k = name + (o.lane ?? ''); if (t - (last[k] ?? -9) < (GAP[name] ?? .045)) return; const gain = clamp(o.gain ?? 1, 0, 1.2); if (gain < .02) return; last[k] = t;
    const spread = o.spread ?? .03, rate = clamp((o.rate ?? 1) * R(1 - spread, 1 + spread), .6, 1.5), b = bank.take(desk.ctx, name, clamp(Math.round(o.step ?? 0), 0, SOUNDS[name][2] - 1)); if (b) return desk.play(b, { name, gain, rate, pan: o.pan ?? 0, prio: PRIO[name] ?? 5, delay, most: o.most ?? 4 });
  }
  const pan = (x, y) => clamp(toX(num(x), num(y)) / VIEW.w * 2 - 1, -1, 1) * .6, inKey = () => Math.pow(2, band.shift / 12);
  /** a person's own: 1. Somebody else's: what is given (and in a match without people everybody is a bit of both) */
  const own = (i, other = .5) => (!anyone ? .5 + other / 2 : seats[i] && seats[i].who === 'person' ? 1 : other), voice = (i) => Math.max(0, ANIMALS.indexOf(seats[i] && seats[i].friend));
  const pleased = (team) => { const p = seats.filter((k) => k.who === 'person'); return !p.length || p.some((k) => k.team === team); };

  function meet(m) {
    known = m; seats = m.karts.map((k) => ({ who: k.who, friend: k.friend, team: k.team })); anyone = seats.some((s) => s.who === 'person'); paused = false; back = null; clearTimeout(timer); still(); band.stop(.08); band.fresh(); band.world.heat = 0; band.world.rush = false; desk.wake(); desk.hush(false); scene = 'play'; for (const k of m.karts) bank.cast(voice(k.i));
  }
  /** every loop off */
  function still() { motors.stop(); for (const L of [gas, tyres]) L.forEach((h, i) => { if (h) { h.stop(.05); L[i] = null; } }); if (room) { room.stop(.2); room = null; } }

  /* ---- what each event sounds like */
  const ON = {
    hit(e, m) {
      const p = clamp(num(e.power), 0, 1), big = e.size >= 7 ? 2 : e.size >= 3 ? 1 : 0, mine = own(e.k, .72), x = pan(e.x, e.y), hard = p < .16 ? 0 : p < .36 ? 1 : p < .62 ? 2 : 3; void m;
      make('hit', { step: hard * HIT.big + big, gain: mine * (.62 + .5 * Math.sqrt(p)), rate: 1.05 - .012 * e.size, spread: .05, pan: x, most: 5 }); if (e.ram && p > .2) make('crack', { gain: mine * (.35 + .65 * p), rate: 1.05 - .02 * e.size, pan: x }); if (e.boost && p > .3) make('rush', { gain: mine * (.3 + .7 * p), pan: x, delay: .01 });
    },
    nudge: (e) => make('nudge', { gain: own(e.k, .4) * clamp(.25 + e.v / 900, .25, .7), rate: 1.15 - .035 * e.size, pan: pan(e.x, e.y), spread: .08 }),
    wall: (e) => make('wall', { step: e.size >= 7 ? 2 : e.size >= 3 ? 1 : 0, gain: clamp(.12 + 1.1 * e.power, 0, .9), rate: .94 + .14 * e.power, pan: pan(e.x, e.y) }),
    bumper: (e) => { make('click', { step: 0, gain: .5, rate: .7, pan: pan(e.x, e.y) }); make('wall', { step: 2, gain: clamp(.35 + .6 * e.power, 0, 1), rate: 1.45, pan: pan(e.x, e.y) }); },      // thrown back by something bouncy
    launch: (e) => make('rush', { step: 1, gain: .7, rate: 1.15, pan: pan(e.x, e.y) }),
    bump: (e) => make('bump', { step: e.power > .35 ? 1 : 0, gain: Math.max(own(e.a), own(e.b)) * clamp(.25 + e.power * 1.2, 0, 1), rate: 1.08 - .16 * e.power, pan: pan(e.x, e.y) }),
    spin(e) { const x = pan(e.x, e.y); make('spin', { gain: Math.max(own(e.k), own(e.by, .5)) * .9, pan: x, lane: e.k }); make('groan', { step: voice(e.k), gain: own(e.k, .4) * .8, pan: x, delay: .12, lane: e.k }); },
    kartWall: (e) => make('kartWall', { gain: own(e.k, .4) * clamp(.15 + e.power, 0, 1), rate: 1.1 - .25 * e.power, pan: pan(e.x, e.y), lane: e.k }),
    ram: (e) => make('ram', { gain: own(e.k) * .9, pan: pan(e.x, e.y), lane: e.k, spread: .05 }),
    boost(e, m) { if (e.on) make('parp', { gain: own(e.k, .4) * .75, pan: pan(e.x, e.y), lane: e.k, spread: .06 }); void m; },
    slideEnd: (e) => { if (e.clean) make('clean', { step: e.kick > 120 ? 1 : 0, gain: own(e.k, .25) * .75, rate: inKey(), spread: 0, pan: pan(e.x, e.y), lane: e.k }); },
    pile: (e) => make('pile', { gain: .4, pan: pan(e.x, e.y), spread: .1, most: 3 }),
    grow(e) { const x = pan(e.x, e.y), g = own(e.k, .75); make('grow', { step: e.size - 1, gain: g, rate: inKey(), spread: 0, pan: x }); if (e.more) make('more', { step: e.pts - 2, gain: g * .85, rate: inKey(), spread: 0, delay: .1, pan: x }); },
    can: (e) => make('can', { gain: .5, rate: inKey(), spread: 0, pan: pan(e.x, e.y) }), pickup: (e) => make('pickup', { gain: own(e.k, .35), rate: inKey(), spread: .01, pan: pan(e.x, e.y), lane: e.k }),
    shot: (e) => { if (!e.own && e.t > .22) make('shot', { gain: .45 + .09 * e.pts, spread: .04 }); },
    save(e) { make('save', { gain: own(e.k, .7) * (.65 + .06 * e.pts), rate: inKey(), spread: 0 }); },
    goal(e) {
      const s = e.pts > 4 ? 2 : e.pts > 2 ? 1 : 0, x = pan(e.x, e.y), happy = pleased(e.team), key = inKey(); band.goal(e.pts, happy); make('plunge', { step: s, pan: x * .8 }); make('flush', { step: s, gain: .8, pan: x * .8, delay: .22 }); make('cheers', { step: s, gain: happy ? 1 : .55, delay: .12 });
      for (let i = 0; i < e.pts; i++) make('tally', { step: i, gain: .85, rate: key, spread: 0, delay: TALLY.from + i * TALLY.every, lane: i, most: 6 });
      seats.forEach((k, i) => { if (k.team === e.team && !e.own) make('cheer', { step: voice(i), gain: own(i, .5) * .7, delay: .3 + .11 * (i >> 1), lane: i }); else if (k.team !== e.team) make('groan', { step: voice(i), gain: own(i, .45) * .7, delay: .35 + .12 * (i >> 1), lane: i }); });
    },
    kickoff(e, m) { band.world.rush = m.golden || (m.clock > 0 && m.clock <= 30); if (e.golden) { make('toll', { gain: .9 }); } band.kickoff(e.n === 1); make('count', { gain: .8, rate: inKey(), spread: 0, lane: 0 }); },
    count: (e) => make('count', { gain: .8, rate: inKey(), spread: 0, lane: e.n }), go(e) { make('go', { gain: .8, spread: .02 }); make('count', { step: 1, gain: .9, rate: inKey(), spread: 0, lane: 'go' }); band.go(); void e; },
    last: (e) => make('tick', { step: e.n <= 3 ? 1 : 0, gain: .45 + .05 * (10 - e.n), rate: e.n <= 3 ? inKey() : 1, spread: 0 }),
    burp: (e) => make('burp', { step: e.size > 4 ? 1 : 0, pan: pan(e.x, e.y) * .5, spread: .06 }),
    whistle() { band.stop(.06); make('whistle', { gain: .85, spread: 0 }); still(); },
  };

  /* ---- what goes on all the time: engines, boost, tyres, the stalls. Twenty times a second is enough */
  function hum(m) {
    if (!desk.live || m.phase === 'over') return; if (frame++ % 3) return; if (!motors.count) motors.start(seats.map((s) => s.who === 'person')); const n = m.karts.length, mine = seats.filter((s) => s.who === 'person').length;
    for (const k of m.karts) {
      const v = Math.hypot(num(k.vx), num(k.vy)) / TOP, x = pan(k.x, k.y), me = own(k.i, .34), many = mine > 1 && me === 1 ? .78 : 1; motors.set(k.i, { speed: v, gas: Math.abs(num(k.gas)), boost: k.boosting, pan: x, vol: (n > 2 ? .85 : 1) * me * many * .115 });
      let h = gas[k.i]; if (k.boosting && k.spin <= 0) { if (!h) { const b = bank.take(desk.ctx, 'gas'); if (b) h = gas[k.i] = desk.hold(b, { pan: x }); } if (h) h.set(me * many * .42, CHORD[clamp(Math.floor((v - .55) * 4), 0, 3)] * inKey(), x, .045); } else if (h) { h.stop(.035); gas[k.i] = null; }
      h = tyres[k.i]; const slip = Math.abs(num(k.slip)), loud = k.sliding && (!light || me === 1) ? clamp((slip - 90) / 340, 0, 1) : 0; if (loud > .02) { if (!h) { const b = bank.take(desk.ctx, 'tyres'); if (b) h = tyres[k.i] = desk.hold(b, { pan: x }); } if (h) h.set(me * (.05 + .3 * loud), .86 + .34 * loud, x, .04); } else if (h) { h.stop(.05); tyres[k.i] = null; }
    }
    if (!light) { if (!room) { const b = bank.take(desk.ctx, 'room'); if (b) room = desk.hold(b); } if (room) { const b = m.ball, near = b.on ? clamp((Math.abs(b.x - 720) - 330) / 300, 0, 1) : .6; room.set(.16 + .2 * near + .02 * num(b.s), 1 + .08 * near, null, .5); } }
    band.world.heat = m.ball.on ? (m.ball.s >= 8 ? 2 : m.ball.s >= 4 ? 1 : 0) : 0; band.world.rush = m.golden || m.clock <= 30;
  }

  /* ---- music asked for by a scene, once the desk is awake and the instruments are there */
  function strike() {
    clearTimeout(later); if (!want || !desk.ctx) return; if (!desk.live || !bank.ready()) { if (!context && tries++ < 600) later = setTimeout(strike, 120); return; } const w = want; want = null; tries = 0;
    if (w === 'title') band.calm(2, 0, idle); else { band.stop(.05); band.sting(w, desk.ctx.currentTime + .05, 0); band.calm(1, w === 'won' ? 3.2 : 3.4, idle); }
  }
  return {
    unlock() { const was = desk.live; desk.unlock(); if (!was || want) { tries = 0; strike(); if (scene !== 'play') idle(); } },
    /** once a frame, with everything that happened since the last */
    handle(events, m) {
      const t0 = performance.now(); if (!m) return; if (m !== known) meet(m);
      for (const e of events || []) { const f = ON[e.type]; if (!f) continue; stats.events++; try { f(e, m); } catch (err) { if (oops++ < 4) console.warn('sound:', e.type, err); } } hum(m); if (desk.live) band.tick();
      stats.handleMs = Math.max(stats.handleMs * .99, performance.now() - t0);
    },
    music(what, extra) {
      scene = what; paused = false; back = null; desk.wake(); desk.hush(false); want = null; if (what !== 'play') { known = null; still(); if (what === 'title' && band.mode === 'calm') return; want = what === 'result' ? (['won', 'lost', 'draw'].includes(extra) ? extra : 'won') : 'title'; strike(); } else band.stop(.1); idle();
    },
    setVolume(bus, v) { if (!(bus in volumes)) return; volumes[bus] = clamp(num(v), 0, 1); desk.volume(bus); },
    /** the game is paused: engines and tune hold their breath, and go on from there */
    pause(on) { if (on === paused) return; paused = !!on; if (on) { back = band.hold(); desk.hush(true); idle(); } else { clearTimeout(timer); desk.wake(); desk.hush(false); if (back) back(); back = null; } },
    play(name, o = {}) { make(name === 'hit' ? 'hit' : name, name === 'hit' ? { step: 7, ...o } : o); },
    /** everything that is alive in the graph beside the desk itself */
    get alive() { return desk.voices.length * 3 + desk.holds.size * 3 + band.live.size * 2 + motors.nodes; },
    volumes, desk, bank, band, motors, stats, get playing() { return band.mode; },
  };
}
