// What the match sounds like. Listens to the bus: every 'game' event becomes one or two shots, and once
// a frame the held sounds (straining, what is coming out, abilities, wading, rolling) are steered from
// game.state. Everything here may run with half a game or none: state is read defensively, and a held
// sound that nobody ends stops by itself.
import { CAST, CAST_BY_ID, POO } from '../core/catalog.js';
import { clamp, lerp } from './dsp.js';
import { pitchOf } from './voice.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const rnd = (lo, hi) => lerp(lo, hi, Math.random());
const chance = (p) => Math.random() < p;
const pick = (...a) => a[Math.floor(Math.random() * a.length)];

export function createDirector(app, engine, bank, shot, loop) {
  let T = 0; // seconds of unpaused game, from the 'frame' event
  const slots = new Map(); // held sounds: key -> {name, h}
  const mk = () => ({ strain: -1, out: null, abil: null, talkTo: 0, talkPrio: 0, slam: false });
  const S = [mk(), mk()];

  /* ── reading the game ── */

  const state = () => { const g = app.game; return g && !g.isStub && g.state && typeof g.state === 'object' ? g.state : null; };
  const P = (i) => { const s = state(), p = s && s.players && s.players[i]; return p && typeof p === 'object' ? p : null; };
  /** players come as an index; an object with .i is fine too */
  const idx = (p) => (p === 0 || p === 1 ? p : p && (p.i === 0 || p.i === 1) ? p.i : -1);
  const xOf = (i) => { const p = P(i); return p && Number.isFinite(p.x) ? p.x : undefined; };
  function who(i) {
    const p = P(i), id = (p && p.char && p.char.id) || (app.store.state.picks || [])[i];
    const n = CAST.indexOf(CAST_BY_ID[id]);
    return n < 0 ? 0 : n;
  }
  const weight = (i) => CAST[who(i)].weight || 1;
  /** body sounds get deeper with weight, gently */
  const heavy = (i) => clamp(Math.pow(weight(i), -0.32), 0.7, 1.25);

  /* ── playing ── */

  const at = (i, name, gain = 1, pitch = 1, delay = 0, wet) => shot(name, { x: xOf(i), gain, pitch, delay, wet, who: who(i) });
  /** One mouth each: a fighter does not talk over itself unless it matters more. */
  function talk(i, name, gain = 1, prio = 1, delay = 0, pitch = 1) {
    if (i < 0) return;
    const s = S[i], now = T + delay;
    if (now < s.talkTo && prio <= s.talkPrio) return;
    s.talkTo = now + 0.45; s.talkPrio = prio;
    at(i, name, gain, pitch, delay);
  }

  function hold(key, name, params) {
    let s = slots.get(key);
    if (s && s.name !== name) { s.h.stop(); s = null; }
    if (!s) slots.set(key, (s = { name, h: loop(name) }));
    s.h.set(params);
  }
  function drop(key) { const s = slots.get(key); if (s) { s.h.stop(); slots.delete(key); } }
  function silence() {
    for (const s of slots.values()) { s.h.set({ intensity: 0 }); s.h.stop(); }
    slots.clear();
    for (const s of S) Object.assign(s, mk());
  }

  /* ── the sixteen ──
     on      at once                       cues   [seconds into it, what]
     loop    [name, from s, to s, params(t)]
     swap    abilities also ask for plain sounds through ctx.sound. While one runs, the plain name can be
             replaced by something better (or null: `on` already covers it). */
  const ABILITIES = {
    pelletStorm: {
      on(i) { talk(i, 'grunt', 0.9, 2); at(i, 'rattle', 0.8, 1.3); },
      loop: ['pellets', 0.14, 1.72, () => ({ intensity: 1, pitch: 1.25, wet: 0 })],
    },
    thump: { on(i) { at(i, 'thump', 0.9); talk(i, 'yelp', 0.5, 1, 0.12); }, swap: { boing: null, rumble: ['boom', 1, 1] } },
    cube: { on(i) { at(i, 'cubelay', 1); }, swap: { squish: null, pop: null } },
    buttShield: {
      on(i) { at(i, 'clang', 0.9); talk(i, 'grunt', 0.6, 1, 0.08); },
      loop: ['shield', 0.05, 2.1, () => ({ intensity: 0.6, pitch: 1 })],
      swap: { ding: ['clang', 0.45, 0.8], boing: ['clang', 0.5, 1.7] }, // ptang
    },
    cowPie: { on(i) { at(i, 'moo', 0.8, 1.12); }, swap: { splat: ['cowpie', 1.05, 1] } },
    stampede: {
      on(i) { at(i, 'moo', 1, 0.85); },
      loop: ['hooves', 0.04, 1.36, (t) => ({ intensity: t < 0.32 ? 0.25 : 1, pitch: 1 })],
      swap: { rumble: null },
    },
    bombRun: {
      on(i) { at(i, 'coo', 0.9); }, cues: [[0.2, (i) => at(i, 'dive', 0.7, 1.1)]],
      loop: ['flutter', 0.2, 2.25, () => ({ intensity: 0.8, pitch: 1.2 })],
      swap: { whoosh: null },
    },
    gust: { on(i) { at(i, 'flap', 0.8, 1.2); }, cues: [[0.13, (i) => at(i, 'gust', 1)]], swap: { whoosh: null } },
    propeller: {
      on(i) { talk(i, 'wheee', 0.7, 2); },
      loop: ['propeller', 0, 1.85, (t) => ({ intensity: clamp(t / 0.5, 0.15, 1), pitch: 1, wet: 0.9 })],
      swap: { whoosh: null, spatter: ['spatter', 0.5, 0.8] },
    },
    bellyFlop: {
      on(i) { at(i, 'thump', 0.8, 0.72); }, cues: [[0.5, (i) => at(i, 'dive', 0.8, 0.8)]],
      swap: { boing: null, rumble: ['flop', 1, 1], splat: ['flop', 1.1, 0.95] },
    },
    jet: {
      on(i) { at(i, 'squeak', 0.8, 1.05); talk(i, 'grunt', 0.7, 1); },
      loop: ['jet', 0.22, 1.05, () => ({ intensity: 0.9, pitch: 1.15, wet: 1 })],
      swap: { spatter: null },
    },
    bellySlide: {
      on(i) { talk(i, 'wheee', 1, 2); },
      loop: ['slide', 0.08, 1.7, (t, p) => ({ intensity: p ? clamp(Math.abs(num(p.vx)) / 1000, 0.2, 1) : 0.8, pitch: 1, wet: 0.6 })],
      swap: { whoosh: null },
    },
    honk: { on(i) { talk(i, 'gasp', 0.9, 2); }, cues: [[0.33, (i) => at(i, 'honk', 1.1)]], swap: { whoosh: null } },
    carpet: {
      on(i) { at(i, 'honk', 0.45, 1.3); at(i, 'honk', 0.3, 1.45, 0.3); },
      loop: ['softserve', 0.1, 2.2, (t) => ({ intensity: 0.6 + 0.2 * Math.sin(t * 9), pitch: 1.25, wet: 0.7 })],
      swap: { toot: null, squish: ['squish', 0.35, 1.2] },
    },
    megaDump: {
      on(i) { at(i, 'gurgle', 0.8, 0.7); }, cues: [[0.68, (i) => talk(i, 'heave', 1, 3)]],
      loop: ['strain', 0, 0.7, (t, p, i) => ({ intensity: clamp(0.25 + t, 0, 1), pitch: pitchOf(who(i)), wet: 0.3 })],
      swap: { rumble: ['rumble', 0.5, 0.8], fart: ['megadrop', 1.1, 1] },
    },
    trunk: {
      on(i) { at(i, 'whoosh', 0.5, 0.8); },
      cues: [[0.58, (i) => { at(i, 'blow', 1); at(i, 'trumpet', 0.85, 1, 0.05); }]],
      loop: ['suck', 0, 0.5, (t) => ({ intensity: clamp(0.4 + t * 1.3, 0, 1), pitch: 0.9, wet: 0.7 })],
      swap: { whoosh: null, spatter: null },
    },
  };

  /** Which ability asked for this sound? The one running where it comes from. */
  function abilityAt(x) {
    let best = null, d = 160;
    for (let i = 0; i < 2; i++) {
      const p = P(i), id = p && p.ability ? p.ability.id : S[i].abil && S[i].abil.id;
      if (!id) continue;
      const dx = Number.isFinite(x) && p && Number.isFinite(p.x) ? Math.abs(p.x - x) : 0;
      if (dx < d) { d = dx; best = id; }
    }
    return best;
  }

  /* ── the events ── */

  const HIT_VOICE = { pellets: ['ow', 'yelp'], log: ['ugh', 'ow'], softserve: ['eww', 'ugh'], mush: ['eww', 'bleh'], squirts: ['bleh', 'eww'], boulder: ['ow', 'ugh'], gas: ['cough', 'eww'] };

  const ON = {
    phase({ phase }) {
      if (phase === 'idle' || phase === 'intro') silence();
      if (phase === 'intro') for (let i = 0; i < 2; i++) bank.cast(who(i));
    },
    level() { shot('foodpop', { gain: 0.6, pitch: 0.7 }); },
    count({ n }) { if (n > 0) shot('beep', { gain: 0.9 }); else shot('go', { gain: 1 }); },

    eat({ p, food }) {
      const i = idx(p), poo = (typeof food === 'object' && food ? food : (app.catalog.FOOD_BY_ID || {})[food] || {}), id = poo.id || food, big = poo.poo === 'boulder';
      at(i, 'chomp', 0.75, heavy(i) * (big ? 0.85 : 1));
      at(i, 'gulp', 0.7, heavy(i) * (big ? 0.75 : 1), 0.27);
      if (id === 'chili') talk(i, 'yelp', 0.9, 2, 0.45);
      else if (id === 'gold') at(i, 'sparkle', 0.9, 1, 0.3);
      else if (poo.poo === 'gas') at(i, 'gurgle', 0.6, 1, 0.45);
      else if (chance(0.22)) talk(i, 'burp', 0.7, 1, 0.55);
    },
    full({ p }) { const i = idx(p); if (at(i, 'gurgle', 0.7, heavy(i))) talk(i, 'ugh', 0.6, 1, 0.3, 0.9); },
    wipe({ p }) { const i = idx(p); at(i, 'wipe', 0.9); at(i, 'wipe', 0.7, 1.15, 0.22); at(i, 'sparkle', 0.6, 1.1, 0.4); talk(i, 'ahh', 0.5, 1, 0.4); },

    jump({ p, air }) {
      const i = idx(p);
      at(i, 'hop', air ? 0.6 : 0.8, heavy(i) * (air ? 1.22 : 1));
      if (air) at(i, 'flap', 0.45, heavy(i) * 1.2);
      else if (chance(0.12)) talk(i, 'grunt', 0.35, 0);
    },
    land({ p, speed }) { const i = idx(p), k = clamp((num(speed, 600) - 200) / 1600, 0, 1); if (k > 0.02) at(i, 'thud', 0.3 + 0.7 * k, heavy(i) * lerp(1.15, 0.85, k)); },
    slip({ p }) { const i = idx(p); at(i, 'slidewhistle', 1); talk(i, 'yelp', 0.8, 2, 0.08); at(i, 'slap', 0.6, heavy(i), 0.42); },

    strain({ p, on }) { const i = idx(p); if (i < 0) return; S[i].strain = on ? T : -1; if (!on) drop('strain' + i); },
    poop({ p, move, kind, on }) {
      const i = idx(p);
      if (i < 0) return;
      const s = S[i], id = Object.hasOwn(POO, kind) ? kind : 'log';
      if (!on) { finishOut(i); return; }
      s.strain = -1; drop('strain' + i);
      const d = POO[id];
      s.out = { kind: id, from: T, to: T + d.count / d.rate + 0.35, lost: 0 };
      if (move === 'lob') talk(i, 'heave', 0.85, 2);
      else if (move === 'squat') talk(i, 'grunt', 0.7, 1);
      else if (move === 'bomb') { if (chance(0.5)) talk(i, 'grunt', 0.6, 1); } else if (move !== 'slam') talk(i, 'yelp', 0.7, 2); // it was not planned
      if (id === 'gas') return; // the 'gas' event brings the noise
      if (id !== 'boulder') hold('out' + i, id, outParams(i, 0));
    },
    toot({ p }) { const i = idx(p); if (at(i, 'drytoot', 0.95, heavy(i)) && chance(0.35)) talk(i, 'aww', 0.6, 1, 0.45); },

    hit({ p, kind, points, head, x }) {
      const i = idx(p), k = clamp(num(points, 1) / 6, 0, 1), hx = num(x, xOf(i));
      const say = HIT_VOICE[kind] || HIT_VOICE.log;
      if (kind === 'pellets') shot('slap', { x: hx, gain: 0.35 + 0.35 * k, pitch: 1.35 });
      else if (kind !== 'gas') shot('splat', { x: hx, gain: 0.5 + 0.5 * k, pitch: lerp(1.2, 0.85, k), wet: kind === 'squirts' || kind === 'mush' ? 1 : 0.5 });
      if (head) {
        if (shot('bonk', { x: hx, gain: 1, pitch: heavy(i) })) shot('ding', { x: hx, gain: 0.85, delay: 0.05 });
        talk(i, pick('bleh', 'eww'), 1, 3, 0.1);
      } else if (kind === 'gas' || k > 0.1 || chance(0.35)) talk(i, pick(...say), 0.6 + 0.4 * k, 1 + (k > 0.5 ? 1 : 0), 0.06);
    },
    score({ delta }) { if (num(delta) >= 1) shot('tally', { gain: 0.5 + 0.05 * Math.min(10, delta), pitch: 1 + 0.03 * Math.min(12, delta) }); },
    deposit({ p, by }) {
      const i = idx(p);
      at(i, 'deposit', 1.15); shot('tada', { x: xOf(idx(by)), gain: 0.8, delay: 0.75 });
      talk(i, 'mmph', 1, 4, 0.35); talk(idx(by), 'ahh', 0.8, 3, 0.5);
    },
    squash({ p }) { const i = idx(p); at(i, 'squash', 1.1, heavy(i)); at(i, 'wheeze', 0.8, heavy(i), 0.3); talk(i, 'ow', 0.9, 3, 0.95, 1.1); },
    stun({ p }) { const i = idx(p); at(i, 'birdies', 0.9, 1, 0.12); talk(i, 'gasp', 0.8, 1); },

    buried({ p }) { const i = idx(p); at(i, 'bury', 1.05); talk(i, 'mmph', 1, 4, 0.45); },
    dig({ p }) {
      const i = idx(p), q = P(i), d = clamp(num(q && q.dig, 0.3), 0, 1);
      at(i, 'dig', 0.6 + 0.35 * d, lerp(0.85, 1.35, d));
      if (chance(0.12)) talk(i, 'mmph', 0.7, 0);
    },
    free({ p }) { const i = idx(p); at(i, 'burst', 1); talk(i, pick('heave', 'woohoo'), 0.9, 4, 0.14); },

    gas({ p, x }) { const i = idx(p); shot('bigfart', { x: num(x, xOf(i)), gain: 1.1, pitch: i < 0 ? 1 : heavy(i), wet: Math.random() * 0.7, who: Math.max(0, i) }); },
    cough({ p }) { talk(idx(p), 'cough', 0.8, 1); },

    ability({ p, id, on }) {
      const i = idx(p), a = Object.hasOwn(ABILITIES, id) ? ABILITIES[id] : null;
      if (i < 0 || !a) return;
      if (on === false) { if (S[i].abil && S[i].abil.id === id) S[i].abil = null; drop('abil' + i); return; }
      S[i].abil = { id, from: T, cue: 0, lost: 0 };
      a.on(i);
      if (a.loop && a.loop[1] === 0) hold('abil' + i, a.loop[0], { ...a.loop[3](0, P(i), i), x: xOf(i) });
    },

    boulder({ what, x, r, speed }) {
      const big = clamp(num(r, 34) / 34, 0.6, 1.9), v = clamp(num(speed, 400) / 1100, 0, 1), pitch = clamp(Math.pow(big, -0.6), 0.65, 1.3);
      const ab = abilityAt(x);
      if (what === 'drop') { if (ab !== 'cube' && ab !== 'megaDump') shot('boulderdrop', { x, gain: 1, pitch }); }
      else if (what === 'land') { if (v > 0.05) shot('boulderland', { x, gain: 0.35 + 0.7 * v, pitch: pitch * lerp(1.12, 0.92, v) }); }
      else if (what === 'push') shot('grind', { x, gain: 0.7, pitch });
      else if (what === 'break') shot('crumble', { x, gain: 0.9, pitch });
    },
    food({ x }) { shot('foodpop', { x, gain: 0.55 }); },
    matchpoint({ p }) { shot('matchpoint', { gain: 1 }); talk(idx(p), 'woohoo', 0.7, 2, 0.95); },
    win({ p }) {
      const i = idx(p);
      silence();
      shot('flush', { gain: 1.05 });
      if (i < 0) return;
      talk(i, 'woohoo', 1, 5, 0.35); talk(1 - i, 'aww', 0.9, 5, 1.3);
    },
    sfx({ name, x, gain, pitch }) {
      const id = abilityAt(x), swap = id && Object.hasOwn(ABILITIES, id) ? ABILITIES[id].swap : null;
      if (swap && name in swap) {
        const w = swap[name];
        if (w) shot(w[0], { x, gain: w[1], pitch: w[2] });
        return;
      }
      shot(name, { x, gain, pitch });
    },
  };

  function outParams(i, t) {
    const k = S[i].out ? S[i].out.kind : 'log', p = P(i), m = p && p.move;
    const effort = m && Number.isFinite(m.charge) && m.id === 'lob' ? 0.45 + 0.5 * m.charge : 0.65;
    return { intensity: clamp(effort * lerp(1, 0.8, clamp(t, 0, 1)), 0.1, 1), pitch: Math.pow(pitchOf(who(i)), 0.45), wet: k === 'squirts' || k === 'mush' ? 1 : k === 'softserve' ? 0.6 : 0.15, x: xOf(i) };
  }
  function finishOut(i) {
    const o = S[i].out;
    drop('out' + i);
    S[i].out = null;
    if (o && T - o.from > 0.35 && chance(0.25)) talk(i, 'ahh', 0.5, 0, 0.2);
  }

  /* ── every frame ── */

  function steer(i, live) {
    const s = S[i], p = P(i), m = p && p.move, x = xOf(i);

    if (s.strain >= 0) {
      const t = T - s.strain, held = !p || (m && !m.firing);
      if ((!held && t > 0.15) || t > 6) { s.strain = -1; drop('strain' + i); } else {
        const c = m && Number.isFinite(m.charge) ? clamp(m.charge, 0, 1) : clamp(t / 0.7, 0, 1);
        // held at full stretch it goes on climbing a little, and shakes
        const over = clamp((t - 0.7) / 2.5, 0, 1);
        hold('strain' + i, 'strain', { intensity: 0.2 + 0.8 * c, pitch: pitchOf(who(i)) * (1 + 0.12 * over + 0.03 * Math.sin(T * 31) * c), wet: 0.3, x });
      }
    }

    if (s.out) {
      if (m && m.firing) s.out.to = Math.max(s.out.to, T + 0.15);
      if (T > s.out.to) finishOut(i);
      else if (slots.has('out' + i)) hold('out' + i, s.out.kind, outParams(i, T - s.out.from));
    }

    if (s.abil) {
      const a = ABILITIES[s.abil.id], own = p && p.ability && p.ability.id === s.abil.id;
      const t = own && Number.isFinite(p.ability.t) ? p.ability.t : T - s.abil.from;
      if (p && !own) s.abil.lost += 1; else s.abil.lost = 0;
      if (s.abil.lost > 6 || T - s.abil.from > 5) { s.abil = null; drop('abil' + i); } else {
        while (a.cues && s.abil.cue < a.cues.length && t >= a.cues[s.abil.cue][0]) a.cues[s.abil.cue++][1](i);
        if (a.loop) {
          const [name, from, to, params] = a.loop;
          if (t >= from && t < to) hold('abil' + i, name, { ...params(t, p, i), x }); else if (t >= to) drop('abil' + i);
        }
      }
    }

    // bum first, from up there
    const slam = !!(m && m.id === 'slam');
    if (slam && !s.slam && live) at(i, 'dive', 0.7, heavy(i));
    s.slam = slam;

    // feet in it
    let w = 0, wet = 0.5, pitch = 1;
    if (live && p && p.onGround && !p.ability) {
      const v = Math.abs(num(p.vx)), stuck = clamp(num(p.stuck), 0, 1), slip = clamp(num(p.slip), 0, 1);
      w = clamp(Math.max(stuck * v / 220, slip * v / 700), 0, 1) * 0.8;
      wet = stuck > slip ? 0.7 : 0.4; pitch = stuck > slip ? 0.85 : 1.35;
    }
    if (w > 0.06) hold('wade' + i, 'wade', { intensity: w, wet, pitch, x }); else if (slots.has('wade' + i)) drop('wade' + i);
  }

  function roll(live) {
    const s = state(), list = s && Array.isArray(s.boulders) ? s.boulders : null;
    let best = null, k = 0;
    if (live && list) for (const b of list) {
      if (!b || !b.onGround || b.kind === 'cube') continue;
      const v = clamp(Math.abs(num(b.vx)) / 600, 0, 1) * clamp(num(b.r, 34) / 34, 0.6, 1.6);
      if (v > k) { k = v; best = b; }
    }
    if (best && k > 0.06) hold('roll', 'roll', { intensity: Math.min(1, k), pitch: clamp(34 / num(best.r, 34), 0.6, 1.2), x: num(best.x, 800) });
    else if (slots.has('roll')) drop('roll');
  }

  function frame(dt) {
    if (app.store.state.paused) { for (const s of slots.values()) s.h.rest(); return; }
    T += clamp(num(dt), 0, 0.1);
    const st = state(), live = !!st && (st.phase === 'play' || st.phase === 'over');
    for (let i = 0; i < 2; i++) steer(i, live);
    roll(live);
  }

  const guard = (fn) => (a) => { try { fn(a); } catch (err) { if (!guard.said) { guard.said = true; console.warn('[audio]', err); } } };
  app.bus.on('game', guard((ev) => { const f = ev && Object.hasOwn(ON, ev.type) ? ON[ev.type] : null; if (f) f(ev); }));
  app.bus.on('frame', guard(frame));

  return { handled: Object.keys(ON), abilities: Object.keys(ABILITIES), silence, get held() { return [...slots.keys()]; } };
}
