// The rules, all of them, and nothing else: no screen, no sound, no clock of its own. The same seed and the same hands give the same bout.
//   const b = createBout({ fighters: ['rabbit', 'cow'], cpu: [0, 2], seed: 7 });
//   b.hands[0] = { x, down, fling, blast, grab, block };  b.step(1 / 60);  b.events (of that step only)
// Cover is counted here, never by the poop that flies on the screen: what is drawn follows it.
import { ROOM, FAR, RULES, WALK, PARTS, AREA, MOVES, THROWS, TIRES, CAST_BY_ID, CAST } from '../core/catalog.js';
import { createRng } from '../core/rng.js';
import { createBrain } from './cpu.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const FREE = new Set(['idle', 'walk', 'crouch']), GROUND = new Set(['idle', 'walk', 'crouch', 'block', 'broken', 'dash', 'land']), SAFE = new Set(['down', 'rise', 'held', 'grab', 'win', 'lose', 'covered', 'intro']);
const BTN = ['fling', 'blast', 'grab', 'block'];
/** the use he is about to make of a move he has used `u` times lately: how tired is it? 0 fresh .. staleMax */
export const tiredOf = (u) => clamp(Math.floor((u || 0) - RULES.staleFree + 1 + 1e-6), 0, RULES.staleMax);
export const noHands = () => ({ x: 0, down: false, up: false, fling: false, blast: false, grab: false, block: false });

function fighter(i, id) {
  const c = CAST_BY_ID[id] || CAST[i];
  return { i, char: c, x: 0, vx: 0, y: 0, vy: 0, facing: i ? -1 : 1, load: 1, stale: {}, last: '', lastT: 9, weary: 0, parryT: 9, pressT: 9, swatT: 9, swat: false, reel: false, tired: 0, weak: 1, spent: false, jumps: 0, upT: 9, jumpX: 0, noGrab: 0, landOf: '', cover: 0, parts: Object.fromEntries(PARTS.map((p) => [p, 0])), meter: 0, guard: 0, wins: 0, state: 'intro', t: 0, dur: 0, move: null, wind: 0, act: 0, rec: 0,
    phase: '', done: false, landed: false, wasBlocked: false, string: 0, chained: false, combo: 0, comboTime: 9, best: 0, blocking: false, low: false, hitBy: '', hitLow: false, by: 0, throwKind: '', uid: 0, slip: 0, ox: 0,
    buf: { fling: 9, blast: 9, grab: 9 }, aim: { fling: [0, 0], blast: [0, 0], grab: [0, 0] }, prev: noHands(), tapDir: 0, tapT: 9, prevX: 0, used: {}, hits: 0, landedCover: 0 };
}

export function createBout({ fighters = ['rabbit', 'cow'], cpu = [0, 2], seed = 1, training = false } = {}) {
  const rng = createRng(seed >>> 0), F = [fighter(0, fighters[0]), fighter(1, fighters[1])];
  const b = { fighters: F, hands: [noHands(), noHands()], state: 'intro', t: 0, clock: RULES.round, round: 1, sudden: false, winner: -1, roundWinner: -1, how: '', freeze: 0, freezeMax: 0, time: 0, ticks: 0, shots: [], streaks: [], events: [], cpu: [...cpu], history: [], training, rng };
  const brains = cpu.map((l, i) => (l ? createBrain(b, i, l, createRng((seed * 7919 + i * 104729 + 13) >>> 0)) : null));
  const say = (type, o) => { b.events.push({ type, ...o }); };
  let shotId = 1;

  /* ── cover ── */
  /** Put `amount` on f, shared out over `on`; what a full part cannot take goes to the others. */
  function dirty(f, amount, on) {
    amount = Math.min(amount, 100 - f.cover); if (!(amount > 0)) return 0; let left = amount, share = on;
    for (let pass = 0; pass < 4 && left > 1e-6; pass++) {
      let sum = 0; for (const p of PARTS) sum += share ? share[p] || 0 : (1 - f.parts[p]) * AREA[p]; if (!(sum > 0)) { share = null; continue; } let took = 0;
      for (const p of PARTS) { const w = (share ? share[p] || 0 : (1 - f.parts[p]) * AREA[p]) / sum; if (!w) continue; const room = (1 - f.parts[p]) * AREA[p] * 100, q = Math.min(room, left * w); f.parts[p] += q / (AREA[p] * 100); took += q; }
      left -= took; share = null;
    }
    count(f); return amount;
  }
  function clean(f, amount) { const k = f.cover > 0 ? clamp(1 - amount / f.cover, 0, 1) : 1; for (const p of PARTS) f.parts[p] *= k; count(f); }
  function count(f) { let c = 0; for (const p of PARTS) c += f.parts[p] * AREA[p]; f.cover = clamp(c * 100, 0, 100); if (f.cover > 99.95) f.cover = 100; }

  const other = (f) => F[1 - f.i], gapOf = () => Math.abs(F[0].x - F[1].x) - F[0].char.hw - F[1].char.hw;
  const go = (f, state, dur = 0) => { f.state = state; f.t = 0; f.dur = dur; f.swat = f.reel = false; if (state !== 'move') { f.move = null; f.phase = ''; } };
  const stop = (s) => { b.freeze = b.freezeMax = Math.max(b.freeze, s); };
  const gauge = (f, m) => { const was = f.meter; f.meter = clamp(f.meter + m, 0, RULES.meterMax); if (was < RULES.meterMax && f.meter >= RULES.meterMax) say('full', { p: f.i }); };

  /** how high he reaches from his own feet, crouched or not */
  const tall = (f) => f.char.size[1] * (f.state === 'crouch' || (f.blocking && f.low) || (f.state === 'block' && f.low) || (f.state === 'move' && (f.move === 'low' || f.move === 'skid')) ? 0.66 : f.state === 'land' || f.state === 'squat' ? 0.8 : 1);
  const level = (a, m, d) => a.y + m.hi >= d.y && a.y + m.lo <= d.y + tall(d);      // does it go over his head, or under his feet?

  function start(f, id, chained) {
    const m = MOVES[id], old = f.stale, tag = TIRES[id] || id; go(f, 'move'); f.move = id; f.uid++; f.wind = chained && m.chainWind ? m.chainWind : m.wind;
    const second = chained && m.aloft && f.last === tag; f.tired = id === 'dry' || id === 'brown' ? 0 : second ? f.tired : tiredOf(old[tag]); f.weak = 1 - RULES.staleCover * f.tired; f.wind *= 1 + RULES.staleWind * f.tired;
    if (id !== 'dry') { for (const k in old) if (k !== tag) old[k] = Math.max(0, old[k] - RULES.staleOther); if (id !== 'brown' && !second) old[tag] = Math.min(RULES.staleFree + RULES.staleMax, (old[tag] || 0) + 1); f.last = tag; f.lastT = 0; }      // (the second press of a jump is the same use)
    if (m.load !== undefined) f.load = m.load; f.act = m.act; f.rec = m.rec + (m.aloft ? 0 : RULES.staleRec * f.tired); f.phase = 'wind'; f.done = f.landed = f.wasBlocked = false; f.chained = !!chained;
    f.string = m.light ? (chained ? f.string + 1 : 1) : 0; f.dir = f.facing; f.used[id] = (f.used[id] || 0) + 1; f.fired = 0; f.next = ''; f.slideX = f.x; f.blocking = false;
    if (id === 'brown') f.meter = 0; if (id === 'smear' || id === 'fling' || id === 'grab') f.vx = 0;
    say('move', { p: f.i, move: id, string: f.string, chained: !!chained, tired: f.tired });
  }
  /** What do these hands ask for? */
  function wants(f, h) {
    const q = RULES.buffer;      // the direction counts as it was when the button went down, not when the press is used
    if (f.meter >= RULES.meterMax && f.buf.fling < q && f.buf.blast < q) return 'brown';
    if (f.buf.grab < q) return f.aim.grab[1] ? 'shake' : 'grab';
    if (f.buf.blast < q) return f.aim.blast[1] ? 'skid' : f.load < 1 ? 'dry' : f.aim.blast[0] < 0 ? 'lob' : 'blast';
    if (f.buf.fling < q) return f.aim.fling[1] ? 'low' : f.aim.fling[0] > 0 ? 'smear' : f.aim.fling[0] < 0 ? 'gey' : 'fling';
    return '';
  }
  /** the same in the air. Two of them only come second: Fling, Fling and Blast, Blast */
  function wantsAir(f) {
    const q = RULES.airBuffer; if (f.buf.grab < q) return 'hat'; if (f.buf.blast < q) return f.aim.blast[1] ? 'bomb' : f.state === 'move' && f.move === 'dust' ? 'jet' : 'dust'; if (f.buf.fling < q) return f.state === 'move' && f.move === 'mail' ? 'spin' : 'mail'; return '';
  }
  const aim = (f, h) => { for (const k of ['fling', 'blast', 'grab']) if (h[k] && !f.prev[k]) { f.buf[k] = 0; f.aim[k][0] = h.x * f.facing; f.aim[k][1] = h.down ? 1 : 0; } if (h.up && !f.prev.up) f.upT = 0; if (h.block && !f.prev.block) { f.parryT = f.pressT >= RULES.parryWait ? 0 : 9; f.pressT = 0; } };
  const spend = (f) => { f.buf.fling = f.buf.blast = f.buf.grab = 9; };      // (a press used is a press gone)

  /* ── landing ── */
  function canBlock(d, m, h) {
    if (d.state === 'block') return true && stance(d, m, h);
    if (!(FREE.has(d.state))) return false;
    const away = h.x * d.facing < 0; if (!h.block && !away) return false; return stance(d, m, h);
  }
  const stance = (d, m, h) => (m.high === 'low' ? h.down : m.high === 'high' ? !h.down : m.high !== 'grab');
  /** Block, pressed just before it lands: nothing sticks, whoever did it is free at once, and the other one reels long enough to be hit. High or low does not matter. Not against grabs, nor a Code Brown */
  const canParry = (d, id, tired) => id !== 'brown' && d.y === 0 && (FREE.has(d.state) || d.state === 'block') && d.parryT <= RULES.parry + RULES.parryTired * tired + 1e-6;
  function parry(a, d, id, x, y, tired) {
    go(d, 'block', RULES.parryFree); d.swat = true; d.swatT = 0; d.low = false; d.vx = 0; d.parryT = 9; d.guard = Math.max(0, d.guard - 25); gauge(d, RULES.parryMeter); for (const s of b.shots) if (s.by === a.i) s.live = false;
    if (!SAFE.has(a.state) && a.state !== 'fall' && a.state !== 'hit') { const air = a.y > 0; go(a, 'broken', RULES.reel + RULES.reelTired * tired + (air ? 0.25 : 0)); a.reel = true; a.vx = air ? -a.facing * 110 : 0; if (air) a.vy = 120; }
    stop(0.16); say('parry', { p: d.i, by: a.i, move: id, x, y, tired }); return 'parry';
  }
  function land(a, id, o = {}) {
    const m = MOVES[id], d = other(a), h = b.hands[d.i], own = a.move === id && a.state === 'move', tired = o.tired ?? (own ? a.tired : 0), share = (o.share ?? 1) * (o.weak ?? (own ? a.weak : 1)), air = d.y > 0, juggled = d.state === 'fall' && (id === 'brown') && (o.sure || a.chained);
    if (SAFE.has(d.state) || (d.state === 'fall' && !juggled)) return 'none'; if (m.aloft && d.state === 'move' && d.move === 'gey' && d.phase !== 'rec') return 'none';      // nobody lands on a Geyser
    const x = d.x - d.facing * -d.char.hw * 0.7, y = d.y + (o.y ?? d.char.size[1] * (m.high === 'low' ? 0.16 : m.high === 'high' ? 0.86 : 0.62));
    if (!o.sure && !o.blocked && canParry(d, id, tired)) return parry(a, d, id, x, y, tired);
    let share2 = 1; if (o.blocked || (!o.sure && canBlock(d, m, h))) {
      const part = m.stuck || RULES.splash, c = dirty(d, m.cover * share * part * d.char.soak, { arms: 0.7, front: 0.3 }), was = d.state === 'block';
      d.guard += (m.cover * 1.9 + 3) * share * (id === 'brown' ? 0.45 : 1); d.low = h.down; go(d, 'block', m.bstun); d.vx = -d.facing * m.push * (m.bpush || 0.9); if (m.reach < 200 && own && !m.aloft) a.vx = -a.facing * m.push * 0.6;      // not so far apart that he cannot hit back
      if (own) a.wasBlocked = true; else if (a.state === 'land' && a.landOf === id && !a.wasBlocked) { a.wasBlocked = true; a.dur += m.bopen; } if (own && !m.aloft && !o.blocked) a.rec += m.bopen || m.open || 0;
      gauge(a, m.meter * 0.35 * share); gauge(d, 2.5 * share); if (!o.blocked || !was) stop(m.stop * 0.6);
      say('block', { p: d.i, by: a.i, move: id, x, y, amount: c, first: !o.blocked });
      if (d.guard >= RULES.guardMax) { d.guard = 0; go(d, 'broken', RULES.broken); say('broken', { p: d.i, x: d.x }); }
      return 'block';
    }
    const stunned = d.state === 'hit' || d.state === 'fall' || o.more; if (id === 'gey' && !air) share2 = m.low; if (!stunned) d.combo = 0;
    if (!o.more) d.combo++; const counter = (d.state === 'move' && d.phase !== 'rec') || d.reel ? RULES.counter : 1, fade = RULES.comboFade ** (d.combo - 1), c = dirty(d, m.cover * share * share2 * fade * counter * d.char.soak, m.on);
    if (c > 0) { d.lastNew = b.ticks; if (b.sudden && b.state === 'fight') b.firstNew = d.i; }
    if (own) a.landed = true; a.hits++; a.landedCover += c; a.best = Math.max(a.best, d.combo); gauge(a, m.meter * share); gauge(d, m.meter * 0.45 * share + (id === 'brown' ? 0.8 : 0));
    const trip = id === 'low' && a.string >= 3, flat = (m.down && !o.hold && tired < RULES.staleSoft) || trip || air || (d.combo >= RULES.comboMax && !o.hold); d.hitBy = id; d.hitLow = m.high === 'low'; d.hitN = (d.hitN || 0) + 1;
    if (flat) { go(d, 'fall', RULES.fall); d.vx = -d.facing * Math.max(m.push, air ? 200 : 0); if (air) d.vy = 260; } else { go(d, 'hit', o.hold ? 0.2 : m.stun); d.vx = -d.facing * m.push * (o.hold ? 0.7 : 1); }
    if (a.x + a.facing * 1 < ROOM.wall + 40 || Math.abs(d.x - (d.facing > 0 ? 0 : ROOM.w)) < ROOM.wall + d.char.hw + 6) if (m.reach < 200 && own && !m.aloft) a.vx = -a.facing * m.push * 0.7;      // in a corner it is the attacker who is pushed
    stop(o.more ? 0.018 : m.stop); say('hit', { p: d.i, by: a.i, move: id, x, y, amount: c, combo: d.combo, down: flat, trip, more: !!o.more, counter: counter > 1, share, air });
    return 'hit';
  }

  /* ── one fighter, one tick ── */
  function moving(f, h, dt) {
    const m = MOVES[f.move], o = other(f), was = f.phase, id = f.move; if (m.aloft) { flying(f, h, dt); return; }
    f.phase = f.t < f.wind ? 'wind' : f.t < f.wind + f.act ? 'act' : 'rec';
    if (f.phase === 'wind' && m.step) f.vx = f.facing * m.step / f.wind * (gapOf() > 4 ? 1 : 0); else if (id !== 'skid') f.vx *= Math.exp(-dt * 14);
    // two buttons a breath apart are one press
    if (m.high && id !== 'brown' && id !== 'grab' && id !== 'shake' && f.t < RULES.both && f.meter >= RULES.meterMax && f.buf[id === 'fling' || id === 'low' || id === 'smear' || id === 'gey' ? 'blast' : 'fling'] < 0.12) { spend(f); if (m.load !== undefined) f.load = 1; start(f, 'brown', false); return; }
    if (was !== 'act' && f.phase === 'act') {
      say('act', { p: f.i, move: id, string: f.string, cover: f.cover, tired: f.tired }); fleck(f, id === 'shake' ? 0 : 1);
      if (id === 'blast' || id === 'brown') b.shots.push({ id: shotId++, kind: id, by: f.i, dir: f.facing, x: f.x + f.facing * f.char.hw, x0: f.x, weak: f.weak, tired: f.tired, t: 0, ticks: 0, hit: '', live: true });
      if (id === 'lob') { const far = clamp(Math.abs(o.x - f.x) + 0, 60, 640); b.shots.push({ id: shotId++, kind: 'lob', by: f.i, dir: f.facing, x: f.x, x0: f.x, x1: clamp(f.x + f.facing * far, 20, ROOM.w - 20), y0: f.char.size[1] * 0.55, weak: f.weak, tired: f.tired, t: 0, T: m.air, live: true }); }
      if (id === 'shake') {
        const off = Math.min(f.cover * m.off, m.offMax) * f.weak; clean(f, off); say('shaken', { p: f.i, off });
        f.off = off;
      }
    }
    if (f.phase === 'act' && !f.done) {
      const g = gapOf(), reach = m.reach * (m.reach < 200 ? f.char.reach * (1 - RULES.staleReach * f.tired) : 1);
      if (id === 'fling' || id === 'low' || id === 'smear' || id === 'gey') { if (g <= reach && level(f, m, o)) { f.done = true; if (land(f, id) === 'none') f.done = false; } }
      else if (id === 'skid') {
        f.vx = f.facing * m.slide * (1 - 0.55 * (f.t - f.wind) / f.act); if (g <= reach && level(f, m, o)) { const r = land(f, id); if (r === 'parry') return; if (r !== 'none') { f.done = true; f.vx = r === 'hit' ? f.facing * 120 : -f.facing * 160; f.t = Math.max(f.t, f.wind + f.act); } }
      } else if (id === 'shake' && f.off > 0.5 && f.t > f.wind + 0.08 && g <= reach) {
        const d = o; if (canParry(d, id, f.tired)) { parry(f, d, id, d.x + d.facing * d.char.hw, d.char.size[1] * 0.6, f.tired); return; } if (!SAFE.has(d.state) && d.state !== 'fall' && d.y < 90) { f.done = true; const stand = canBlock(d, m, b.hands[d.i]); const c = dirty(d, f.off * m.stick * (stand ? 0.25 : 1) * d.char.soak, { front: 0.4, head: 0.3, arms: 0.2, legs: 0.1 }); if (!stand && FREE.has(d.state)) { d.combo = 0; go(d, 'hit', m.stun); d.hitBy = 'shake'; } d.vx = -d.facing * m.push; if (b.sudden && !stand && c > 0) b.firstNew = d.i; say('hit', { p: d.i, by: f.i, move: 'shake', x: d.x + d.facing * d.char.hw, y: d.char.size[1] * 0.6, amount: c, combo: 0, soft: true }); stop(m.stop); }
      } else if (id === 'grab' && g <= reach) {
        const d = o; if (grabbable(d)) {
          f.done = true; if (d.state === 'move' && d.move === 'grab') { clash(f, d); return; }
          const kind = h.x * f.facing < 0 || f.aim.grab[0] < 0 ? 'sit' : 'rub'; go(f, 'grab', THROWS[kind].time); go(d, 'held', THROWS[kind].time); f.throwKind = d.throwKind = kind; f.tick = 0; d.by = f.i; f.x0 = f.x; d.x0 = d.x; f.vx = d.vx = 0; f.gripped = f.weak; f.used[kind] = (f.used[kind] || 0) + 1; stop(m.stop); say('grab', { p: f.i, on: d.i, kind }); return;
        }
      }
    }
    if (f.state !== 'move') return;      // it was parried
    if (f.phase === 'rec' && was !== 'rec') { if (id === 'skid') { const a = Math.min(f.slideX, f.x), z = Math.max(f.slideX, f.x); if (z - a > 40) { b.streaks.push({ x0: a, x1: z, t: RULES.slipTime, by: f.i }); say('streak', { p: f.i, x0: a, x1: z }); } } if (!f.done && id !== 'lob' && id !== 'shake' && id !== 'dry' && !f.landed && !f.wasBlocked) { if (m.open && !m.stream) f.rec += m.open; say('whiff', { p: f.i, move: id }); } }
    // on to the next one of a combination
    if (f.landed && m.chain.length) {
      const list = m.chain; let w = wants(f, h);
      if (w && list.includes(w)) { if (!(MOVES[w].light && f.string >= 3)) { spend(f); start(f, w, true); return; } if (w === 'fling' && list.includes('smear') && gapOf() < 60 && h.x * f.facing > 0) { spend(f); start(f, 'smear', true); return; } }
    }
    if (f.t >= f.wind + f.act + f.rec) go(f, 'idle');
  }
  const grabbable = (d) => d.y === 0 && !(d.noGrab > 0) && (GROUND.has(d.state) || (d.state === 'move' && d.phase !== 'act' && !MOVES[d.move].aloft));

  /** A move in the air. It ends when he touches down (fly), and what may follow it follows whether it hit or not. */
  function flying(f, h, dt) {
    const id = f.move, m = MOVES[id], o = other(f), was = f.phase; if (id === 'bomb' && f.t >= f.wind + f.act) f.t = f.wind + f.act - 1e-4;      // he falls until there is a floor
    f.phase = f.t < f.wind ? 'wind' : f.t < f.wind + f.act ? 'act' : 'rec'; if (id === 'bomb') { if (f.phase === 'wind') { f.vy *= Math.exp(-dt * 16); f.vx *= Math.exp(-dt * 9); } }
    if (was !== 'act' && f.phase === 'act') { say('act', { p: f.i, move: id, string: 1, cover: f.cover, tired: f.tired }); fleck(f, 0.6); f.tick = 0; if (id === 'bomb') { f.vy = -m.drop; f.vx = 0; } if (id === 'jet') { f.vy = m.kick; f.vx *= 0.5; } }
    if (f.phase === 'act') {
      const side = (o.x - f.x) * f.facing, gap = Math.abs(side) - f.char.hw - o.char.hw, k = 1 - RULES.staleReach * f.tired, near = side >= 0 ? gap <= m.reach * k : gap <= m.back * k, top = o.y + tall(o);
      if (id === 'dust') { const due = Math.min(m.lumps, 1 + Math.floor((f.t - f.wind) / m.act * m.lumps)); while (f.tick < due) { b.shots.push({ id: shotId++, kind: 'crumb', by: f.i, uid: f.uid, x: f.x - f.facing * 6, y: f.y + f.char.size[1] * 0.26, vx: f.vx * 0.35, vy: -90, weak: f.weak / m.lumps, tired: f.tired, t: 0, spin: f.tick, live: true }); f.tick++; } }
      else if (!f.done) {
        if (id === 'mail' || id === 'spin') { if (near && f.y < top + 95) { if (land(f, id) !== 'none') f.done = true; } }
        else if (id === 'jet') { if (near && Math.abs(side) < o.char.hw + 34 && f.y > o.y + 10) { if (land(f, id) !== 'none') f.done = true; } }
        else if (id === 'bomb') { if (gap < -0.24 * (f.char.hw + o.char.hw) && f.y < top * 0.92) { const r = land(f, id); if (r === 'parry') return; if (r !== 'none') { f.done = true; f.vy = 330; f.vx = -f.facing * (r === 'hit' ? 150 : 230); f.t = f.wind + f.act; f.phase = 'rec'; f.bounced = f.uid; } } }
        else if (id === 'hat' && near && gap < m.reach && f.y > 22 && f.y < top + 26 && grabbable(o)) { f.done = true; go(f, 'grab', THROWS.hat.time); go(o, 'held', THROWS.hat.time); f.throwKind = o.throwKind = 'hat'; f.tick = 0; o.by = f.i; f.x0 = f.x; f.y0 = f.y; o.x0 = o.x; f.vx = f.vy = o.vx = 0; f.gripped = f.weak; stop(m.stop); say('grab', { p: f.i, on: o.i, kind: 'hat' }); return; }
      }
    }
    if (f.state !== 'move') return;
    if (f.t >= f.wind + (id === 'dust' ? 0.5 : 1) * f.act && m.chain.length) { const w = wantsAir(f); if (w && m.chain.includes(w)) { spend(f); start(f, w, true); return; } }
    if (f.t >= f.wind + f.act + f.rec) { go(f, 'air'); f.spent = true; f.airMove = id; }
  }
  /** Up and down again. */
  function fly(f, dt) {
    if (!(f.y > 0) || f.state === 'grab' || f.state === 'held') return; const m = f.state === 'move' ? MOVES[f.move] : null, w = m && m.hover !== undefined && f.phase !== 'rec' && !(f.move === 'jet' && f.phase === 'wind') ? m.hover : 1;
    f.vy -= RULES.grav * w * dt; f.y += f.vy * dt; if (f.y > 0) return; f.y = f.vy = 0;
    if (f.state === 'fall') { f.vx *= 0.7; return; } if (f.state === 'broken') { f.vx *= 0.3; return; } const hit = f.landed, was = m ? f.move : f.airMove || ''; f.airMove = '';
    if (b.state !== 'fight') return; const q = MOVES[was]; go(f, 'land', q ? (hit ? q.landHit : q.land + (f.wasBlocked ? q.bopen : 0)) + RULES.staleRec * f.tired : RULES.land); f.landOf = was; f.vx *= 0.3; say('touch', { p: f.i, x: f.x, move: was, hard: was === 'bomb' && f.bounced !== f.uid });
  }
  function clash(f, d) { for (const q of [f, d]) { if (q.y > 0) { go(q, 'fall', RULES.fall); q.vy = 200; q.hitLow = false; } else go(q, 'hit', 0.28); q.hitBy = 'clash'; q.vx = -q.facing * 330; } stop(0.06); say('clash', { x: (f.x + d.x) / 2 }); }

  /** Bits of his own coat fly off whoever moves: more of them the more covered he is. A little of it sticks to whoever stands close. */
  function fleck(f, k) {
    if (f.cover < 1) return; const o = other(f), n = f.cover / 100 * k; say('fleck', { p: f.i, n });
    if (k && !SAFE.has(o.state) && gapOf() < RULES.fleckNear) { const c = dirty(o, Math.min(RULES.fleckCap, f.cover * 0.012), { front: 0.5, arms: 0.2, head: 0.2, legs: 0.1 }); if (c > 0.05) say('stick', { p: o.i, amount: c }); }
  }

  function held(f, dt) {      // the one who grabs drives both
    const T = THROWS[f.throwKind], d = other(f), h = b.hands[d.i];
    if (f.t < RULES.breakGrab + RULES.breakTired * f.tired && d.buf.grab < 0.1) { d.buf.grab = 9; clash(f, d); say('escape', { p: d.i }); return; }
    const D = f.char.hw + d.char.hw;
    if (f.throwKind === 'hat') { const k = clamp(f.t / 0.16, 0, 1), s = k * k * (3 - 2 * k); f.x = f.x0 + (d.x - f.x0) * s; f.y = f.y0 + (d.char.size[1] * 0.56 - f.y0) * s; }
    else if (f.throwKind === 'rub') d.x = f.x + f.facing * (D * (0.98 + 0.30 * Math.min(1, f.t / 0.3)) + 6 * Math.sin(Math.max(0, f.t - 0.4) * 21)); else { const k = clamp((f.t - 0.2) / 0.36, 0, 1), s = 0.5 - 0.5 * Math.cos(k * Math.PI); d.x = f.x + f.facing * D * (1 - 1.72 * s); }
    d.x = clamp(d.x, ROOM.wall, ROOM.w - ROOM.wall);
    while (f.tick < T.at.length && f.t >= T.at[f.tick][0]) { const c = dirty(d, T.cover * T.at[f.tick][1] * f.gripped * d.char.soak, T.on); if (b.sudden) b.firstNew = d.i; f.landedCover += c; gauge(f, T.meter * T.at[f.tick][1]); gauge(d, 2); stop(0.07); say('hit', { p: d.i, by: f.i, move: f.throwKind, x: d.x, y: f.throwKind === 'hat' ? d.char.size[1] * 0.7 : 22, amount: c, combo: 0, thrown: true, down: true }); f.tick++; }
    if (f.t >= T.free && f.throwKind === 'hat') { go(f, 'air'); f.spent = true; f.landed = true; f.airMove = 'hat'; f.vy = 360; f.vx = -f.facing * 250; go(d, 'fall', RULES.fall); d.hitBy = 'hat'; d.hitLow = false; d.vx = d.facing * -60; return; }
    if (f.t >= T.free) { go(f, 'idle'); go(d, 'down', RULES.down * 0.6); d.hitBy = d.throwKind; const near = D - Math.abs(d.x - f.x); if (near > 0) f.x = clamp(f.x + Math.sign(f.x - d.x || 1) * near, ROOM.wall, ROOM.w - ROOM.wall); }
  }

  function one(f, dt) {
    const h = b.hands[f.i], o = other(f), c = f.char; f.t += dt; f.comboTime += dt;
    if (f.state !== 'block' && f.state !== 'land') { for (const k of ['fling', 'blast', 'grab']) f.buf[k] += dt; f.upT += dt; } f.parryT += dt; f.pressT += dt; f.swatT += dt; aim(f, h);      // what is pressed while blocking comes out as soon as he can
    if (f.state !== 'grab' && (f.state !== 'move' || (TIRES[f.move] || f.move) !== f.last)) f.lastT += dt; for (const k in f.stale) if (f.stale[k] > 0 && (k !== f.last || f.lastT > RULES.stalePause) && !(MOVES[k].load !== undefined && f.load < 1)) f.stale[k] = Math.max(0, f.stale[k] - RULES.staleRest * dt); f.weary = tiredOf(f.stale[f.last]); if (f.noGrab > 0) f.noGrab -= dt;
    if (f.load < 1 && !(f.state === 'move' && MOVES[f.move].load !== undefined)) { f.load = Math.min(1, f.load + dt / RULES.loadTime); if (f.load > 1 - 1e-6) { f.load = 1; say('loaded', { p: f.i, x: f.x }); } }
    f.tapT += dt; let tap = 0; if (h.x && h.x !== f.prevX) { if (h.x === f.tapDir && f.tapT < RULES.tap) { tap = h.x; f.tapDir = 0; } else { f.tapDir = h.x; f.tapT = 0; } } f.prevX = h.x; f.prev = { ...h };
    f.slip = 0; for (const s of b.streaks) if (f.x > s.x0 - 10 && f.x < s.x1 + 10) f.slip = 1;
    if (f.state !== 'block') f.guard = Math.max(0, f.guard - RULES.guardRest * dt * (f.blocking ? 0 : 1)); gauge(f, RULES.meterTime * dt);
    switch (f.state) {
      case 'move': moving(f, h, dt); break;
      case 'grab': held(f, dt); break;
      case 'held': case 'win': case 'lose': case 'covered': case 'intro': break;
      case 'dash': { if (f.t >= f.dur) { go(f, 'idle'); f.vx *= f.slip ? 0.75 : 0.35; } const w = wants(f, h); if (w && f.t > 0.06) { spend(f); start(f, w, false); } break; }
      case 'squat': f.vx *= Math.exp(-dt * 10); if (h.x) f.jumpX = h.x; if (f.t >= f.dur) { const fw = f.jumpX === f.facing; go(f, 'air'); f.y = 0.01; f.vy = RULES.jumpUp; f.vx = f.jumpX * (fw ? WALK.jump : WALK.jumpBack) * (0.6 + 0.4 * c.speed); f.spent = f.landed = f.wasBlocked = false; f.airMove = ''; f.jumps++; f.used.jump = (f.used.jump || 0) + 1; say('jump', { p: f.i, x: f.x, dir: f.jumpX * f.facing }); } break;
      case 'air': { if (!f.spent) { const w = wantsAir(f); if (w) { spend(f); start(f, w, false); f.landed = f.wasBlocked = false; } } break; }
      case 'land': f.vx *= Math.exp(-dt * 14); if (f.t >= f.dur) go(f, 'idle'); break;
      case 'hit': case 'block': f.vx *= Math.exp(-dt * (f.slip ? 3 : 8)); if (f.t >= f.dur) { if (f.state === 'hit') f.noGrab = RULES.noGrab * 0.5; go(f, 'idle'); } break;
      case 'broken': f.vx *= Math.exp(-dt * 8); if (f.t >= f.dur) go(f, 'idle'); break;
      case 'fall': f.vx *= Math.exp(-dt * (f.slip ? 1.2 : 2.6)); if (f.t >= f.dur && f.y === 0) { go(f, 'down', RULES.down); say('thud', { p: f.i, x: f.x }); fleck(f, 0); } break;
      case 'down': f.vx *= Math.exp(-dt * 9); if (f.t >= f.dur) go(f, 'rise', RULES.rise); break;
      case 'rise': f.vx = 0; if (f.t >= f.dur) { go(f, 'idle'); f.noGrab = RULES.noGrab; } break;
      default: {
        f.facing = o.x >= f.x ? 1 : -1; const w = b.state === 'fight' ? wants(f, h) : ''; f.blocking = false;
        if (b.state === 'fight' && f.upT < RULES.buffer) { f.upT = 9; f.jumpX = h.x; go(f, 'squat', RULES.squat); say('squat', { p: f.i }); break; }
        if (w) { spend(f); start(f, w, false); break; }
        if (tap && !h.down && !h.block) { const fw = tap === f.facing; go(f, 'dash', fw ? RULES.dash : RULES.dashBack); f.vx = tap * (fw ? WALK.dash : WALK.dashBack) * (0.7 + 0.3 * c.speed); f.back = !fw; say('dash', { p: f.i, back: !fw }); break; }
        if (h.block) { f.blocking = true; f.low = h.down; f.guard += RULES.guardHold * dt; if (f.guard >= RULES.guardMax) { f.guard = 0; go(f, 'broken', RULES.broken); say('broken', { p: f.i, x: f.x }); break; } }
        const want = h.down || h.block ? 0 : h.x * c.speed * (h.x === f.facing ? WALK.fwd : WALK.back), st = h.down ? 'crouch' : want ? 'walk' : 'idle';
        const a = (f.slip ? WALK.slip : WALK.accel) * dt; f.vx += clamp(want - f.vx, -a, a); if (st !== f.state) { f.state = st; f.t = 0; }
      }
    }
  }

  function bodies(dt) {
    for (const f of F) { f.x += f.vx * dt; f.x = clamp(f.x, ROOM.wall + f.char.hw * 0.4, ROOM.w - ROOM.wall - f.char.hw * 0.4); }
    const [p, q] = F; if (p.state === 'grab' || q.state === 'grab') return; if (Math.max(p.y, q.y) > tall(p.y > q.y ? q : p) * 0.6 + Math.min(p.y, q.y)) return;      // one is over the other
    const s = p.x <= q.x ? 1 : -1, over = p.char.hw + q.char.hw - Math.abs(p.x - q.x), low = (f) => f.state === 'down' || f.state === 'fall' || f.state === 'rise';
    if (over > 0) { const k = low(p) || low(q) ? 0.25 : 0.5; let a = Math.min(over * k, 11), c = a;      // (pushed apart, not thrown: somebody may come down on top of the other)
      p.x -= s * a; q.x += s * c; for (const f of F) { const lo = ROOM.wall + f.char.hw * 0.4, hi = ROOM.w - lo; if (f.x < lo) { other(f).x += lo - f.x; f.x = lo; } if (f.x > hi) { other(f).x -= f.x - hi; f.x = hi; } } }
    const d = Math.abs(p.x - q.x) - FAR; if (d > 0) for (const f of F) if (Math.abs(f.vx) > 0) f.x += Math.sign(other(f).x - f.x) * (Math.abs(other(f).vx) > 0 ? d / 2 : d);
  }

  function shots(dt) {
    for (const s of b.shots) {
      if (!s.live) continue; s.t += dt; const a = F[s.by], d = other(a), m = MOVES[s.kind];
      if (s.kind === 'lob') { if (s.t >= s.T) { s.live = false; s.x = s.x1; const near = Math.abs(d.x - s.x1) < m.radius + d.char.hw * 0.4; let r = 'none'; if (near && d.y < 60) r = land(a, 'lob', { y: d.char.size[1] * 0.9, weak: s.weak, tired: s.tired }); if (r === 'none') say('splat', { x: s.x1, y: 0, by: s.by }); } continue; }
      if (s.kind === 'crumb') { s.vy -= 1500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; let r = 'none'; if (Math.abs(s.x - d.x) < d.char.hw * 0.9 && s.y < d.y + tall(d) * 0.9 && s.y > d.y) r = land(a, 'dust', { share: 1, weak: s.weak, tired: s.tired, more: d.crumb === s.uid && d.state === 'hit', y: d.char.size[1] * 0.86 }); if (r === 'hit') d.crumb = s.uid; if (r !== 'none') s.live = false; else if (s.y <= 0) { s.live = false; say('crumb', { x: s.x, by: s.by }); } continue; }
      const mine = a.state === 'move' && a.move === s.kind; if (s.kind === 'blast' && !mine && s.t < 0.05) { s.live = false; continue; }
      s.x += s.dir * m.stream * dt; const reached = (s.x - (d.x - s.dir * d.char.hw * 0.6)) * s.dir > 0 && (d.x - s.x0) * s.dir > 0 && level(a, m, d) && (s.kind !== 'blast' || s.hit || (s.x - d.x) * s.dir < 120);      // once the front of it has gone by under a jumper, he may come down again
      if (s.kind === 'blast') { if (reached) { if (!s.hit) { const r = land(a, 'blast', { weak: s.weak, tired: s.tired }); if (r !== 'none') s.hit = r; } if (s.hit) s.live = false; } if (Math.abs(s.x - s.x0) > m.reach + 90 || s.t > 0.6) { s.live = false; if (!s.hit) { a.rec += a.state === 'move' && a.move === 'blast' ? m.open : 0; say('whiff', { p: a.i, move: 'blast' }); } } }
      else {
        if (!mine || a.phase === 'rec') { s.live = false; if (s.hit === 'hit' && d.state === 'hit') { go(d, 'fall', RULES.fall); d.vx = -d.facing * 420; say('hit', { p: d.i, by: a.i, move: 'brown', x: d.x, y: 60, amount: 0, combo: d.combo, down: true, last: true }); } continue; }
        const due = Math.min(m.ticks, 1 + Math.floor((a.t - a.wind) / (m.act / m.ticks))); if (reached && due > s.ticks) { const share = (due - s.ticks) / m.ticks; s.ticks = due; const r = land(a, 'brown', { share, more: s.hit === 'hit', hold: true, sure: s.hit === 'hit', blocked: s.hit === 'block' }); if (r !== 'none' && !s.hit) s.hit = r; if (r === 'hit') s.hit = 'hit'; }
      }
    }
    if (b.shots.some((s) => !s.live)) b.shots = b.shots.filter((s) => s.live);
    for (const s of b.streaks) s.t -= dt; if (b.streaks.length && b.streaks[0].t <= 0) b.streaks = b.streaks.filter((s) => s.t > 0);
  }

  /* ── rounds ── */
  function setUp() {
    const mid = ROOM.w / 2; F.forEach((f, i) => { f.x = mid + (i ? 1 : -1) * RULES.start / 2; f.facing = i ? -1 : 1; f.vx = f.vy = f.y = 0; f.load = 1; f.stale = {}; f.last = ''; f.weary = 0; f.parryT = f.pressT = f.swatT = 9; f.tired = 0; f.noGrab = 0; f.upT = 9; f.guard = 0; for (const p of PARTS) f.parts[p] = 0; f.cover = 0; f.combo = 0; f.string = 0; f.blocking = false; spend(f); go(f, 'intro'); });
    b.shots = []; b.streaks = []; b.state = 'intro'; b.t = 0; b.clock = RULES.round; b.sudden = false; b.firstNew = -1; b.roundWinner = -1; b.how = ''; b.freeze = 0; say('round', { n: b.round });
  }
  function finish(w, how) {
    b.state = 'over'; b.t = 0; b.roundWinner = w; b.how = how; b.shots = []; b.history.push({ w, how, time: (b.sudden ? RULES.round + RULES.sudden : RULES.round) - b.clock, cover: F.map((f) => f.cover) });
    if (w >= 0) { F[w].wins++; } F.forEach((f, i) => { const st = w < 0 ? 'lose' : i === w ? 'win' : how === 'covered' ? 'covered' : 'lose'; if (f.state === 'fall' || f.state === 'down' || f.state === 'held') f.after = st; else if (f.y > 0) { f.after = st; go(f, 'air'); f.vx *= 0.4; } else { go(f, st); f.vx = 0; } });
    say('over', { winner: w, how, round: b.round });
  }
  function judge() {
    const [p, q] = F, a = p.cover >= 100, c = q.cover >= 100; if (a || c) return finish(a && c ? -1 : a ? 1 : 0, 'covered');
    if (b.sudden) { if (b.firstNew >= 0) return finish(1 - b.firstNew, 'sudden'); if (b.clock <= 0) return finish(p.cover === q.cover ? -1 : p.cover < q.cover ? 0 : 1, 'time'); return; }
    if (b.clock <= 0) { if (Math.abs(p.cover - q.cover) > RULES.tie) return finish(p.cover < q.cover ? 0 : 1, 'time'); b.sudden = true; b.clock = RULES.sudden; b.firstNew = -1; say('sudden', {}); }
  }
  setUp();

  b.step = (dt = 1 / 60) => {
    b.events.length = 0; if (b.state === 'done') { b.t += dt; b.time += dt; return b; } b.time += dt; b.ticks++;
    for (let i = 0; i < 2; i++) if (brains[i]) b.hands[i] = brains[i](dt);
    if (b.freeze > 0) { for (const f of F) { const h = b.hands[f.i]; aim(f, h); f.prev = { ...h }; } b.freeze -= dt; if (b.freeze > 1e-6) return b; b.freeze = 0; }
    b.t += dt;
    if (b.state === 'intro') { for (const f of F) f.t += dt; if (b.t >= RULES.intro) { b.state = 'fight'; b.t = 0; F.forEach((f) => go(f, 'idle')); say('fight', {}); } return b; }
    if (b.state === 'fight') { if (!training) b.clock = Math.max(0, b.clock - dt); for (const f of b.rng.next() < 0.5 ? F : [F[1], F[0]]) one(f, dt); for (const f of F) fly(f, dt); bodies(dt); shots(dt); if (training) { for (const f of F) if (f.cover >= 100) clean(f, 100); } else judge(); return b; }
    if (b.state === 'over') {
      for (const f of F) { f.t += dt; if (f.state === 'held' && f.y > 0) f.y = 0; fly(f, dt); if (f.state !== 'air') f.vx *= Math.exp(-dt * 6); f.x = clamp(f.x + f.vx * dt, ROOM.wall, ROOM.w - ROOM.wall);
        if (f.after) { if (f.state === 'held') { go(f, 'down', 0.3); } else if (f.state === 'air') { if (f.y === 0) { go(f, f.after); f.after = ''; f.vx = 0; } } else if (f.t >= f.dur && f.y === 0) { if (f.state === 'fall') go(f, 'down', 0.5); else if (f.state === 'down') go(f, 'rise', RULES.rise); else { go(f, f.after); f.after = ''; } } } }
      if (b.t >= RULES.over) { const w = F[0].wins >= RULES.wins ? 0 : F[1].wins >= RULES.wins ? 1 : -1; if (w >= 0 || b.round >= RULES.maxRounds) { b.state = 'done'; b.t = 0; b.winner = w >= 0 ? w : F[0].wins === F[1].wins ? -1 : F[0].wins > F[1].wins ? 0 : 1; say('done', { winner: b.winner }); } else { b.round++; setUp(); } }
    }
    return b;
  };
  /** for tests and the dev page */
  b.dirty = (p, amount, on) => dirty(F[p], amount, on); b.clean = (p, a) => clean(F[p], a); b.gap = gapOf;
  return b;
}
