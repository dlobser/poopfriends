// The point of it all, on the beat. Each kind is a plan in beats (actor.play): the pose, and the moment it comes. When and who is decided here too:
// a purse fills at the rate of catalog.POOP_LEVELS (more in big parts, almost nothing in quiet ones) and is spent where the music asks for it:
//   a spray out of a dance      from a bar line (bumshake: it comes on beat 3 of the round; twerk: on beat 1)
//   a pile, a cube (the bear)   squeezed out so that it lands on the first beat of the next phrase
//   pellets                     four to a beat in the last bar of a phrase, like a drum fill
//   everybody at once           when a big part begins, and on the last chord
//   a flood, a mountain         once each, in the last quarter of a song that has plenty
// How the liquid behaves is the Studio's (poostudio/js/stage/pooping.js, goo.js); the fountain that swings with the dance is new.
import { ANIMALS, POOP_LEVELS } from '../core/catalog.js';
import { clamp, mix, easeOut, ease, shade, DROP, PUFF, num } from './parts.js';
import { MOMENTS, dance } from './moves.js';

const pileOf = (id) => { const s = num(ANIMALS[id].size, 1); return s < 0.93 ? ['pile.0', 0.98] : s < 1.06 ? ['pile.1', 0.78] : ['pile.2', 0.66]; };
/** how much of the rate there is at an energy of 0..2 */
export const appetite = (e) => (e <= 1 ? 0.12 + 0.88 * e * e : 1 + 0.75 * (e - 1));

export function createPooping(S) {
  const me = { purse: 0, massT: 99, flooded: false, heaped: false, made: 0 };
  const d = (n) => n / S.m;      // danced beats in the show's
  const level = () => POOP_LEVELS[S.settings.poop] || POOP_LEVELS[2];
  const told = (a, kind, size, more) => { me.made++; a.lastPoo = S.time; S.emit('poop', a.x, { who: a.id, kind, size: size * ANIMALS[a.id].size, ...more }); };
  const butt = (a) => S.live(a, 'butt');

  /* ---- what comes out ---- */
  /** liquid, from beat b0 on. how: 'spray' (gushes on the beats, swinging) or 'flood'. The rest is in step() */
  const jet = (a, b0, b1, how, k = 1, side = 0) => { if (a.jets.length > 2) a.jets.shift(); a.jets.push({ b0, b1, how, k, side, acc: 0, on: false }); };
  function pour(a, j, h) {
    const U = S.U, R = S.R, B = S.B; if (!j.on) { j.on = true; a.sv += 3; S.emit('squirt', a.x, { who: a.id, size: j.how === 'flood' ? 2 : j.k, dur: (j.b1 - j.b0) * S.spb }); S.watch(a, 2, j.how === 'flood' ? 2 : 1); }
    const q = butt(a), db = (B - j.b0) * S.m, u = db - Math.floor(db), flood = j.how === 'flood', pool = S.goo.of(a.color), p = a.p, left = clamp((j.b1 - B) * S.spb / 0.3, 0, 1);
    const gush = flood ? 1 : db < 0.6 ? 1.35 : u < 0.7 ? 0.95 : 0.2;      // the bum is thrown up on the beat it comes, for half a beat: the most of it then
    j.acc += h * (flood ? 110 : S.jets > 2 ? 84 : 104) * gush * j.k * (0.4 + 0.6 * left); a.shake = flood ? 1.4 : 0;
    const swing = Math.sin(Math.PI * 2 * db * 0.5 + (a.face < 0 ? Math.PI : 0)) * 0.75 + Math.sin(Math.PI * 2 * db * 2) * 0.22;
    const C = S.goo.clods, Q = C && C.R, tone = C ? 0.40 + 0.30 * Math.sin(db * 5.3) * Math.sin(db * 2.1 + 1) + (flood ? 0 : 0.06) : 0;      // the new poop: a squirt is mostly water, a flood is soup with everything in it
    while (j.acc >= 1) {
      j.acc--; let vx, vy; if (flood) { vx = (swing * 330 + R.range(-90, 90)) * U; vy = -(150 + 130 * Math.sin(db * 5) + R.range(-60, 60)) * U; } else { const e = (0.7 + 0.3 * left) * (1.1 - 0.42 * u); vx = (j.side ? j.side * 330 + swing * 120 : swing * 370) * U * e + R.range(-34, 34) * U; vy = -(560 + 60 * Math.sin(db * 9)) * U * e + R.range(-46, 30) * U; }
      const r = (flood ? R.range(10, 15) : R.next() < 0.25 ? R.range(4.5, 7) : R.range(8, 11.5)) * U * p, x = q.x + R.range(-4, 4) * U, m = C ? Q.range(0.9, 1.1) : 1;
      pool.spit(x, q.y, vx * p * m, vy * p * m, C ? r * (flood ? 0.92 : Q.range(0.5, 0.88)) : r, (flood ? 75 : 25) * U * U, a, C ? tone + Q.range(-0.16, 0.16) : undefined);
      if (C) {
        if (Q.next() < (flood ? 0.12 : 0.05)) C.add(Q.next() < 0.06 ? 2 : 0, x, q.y, vx * p * Q.range(0.8, 1.1), vy * p * Q.range(0.85, 1.1), (flood ? (Q.next() < 0.3 ? Q.range(13, 19) : Q.range(5, 11)) : Q.range(3, 7)) * U * p, pool, { from: a });
        if (Q.next() < (flood ? 0.25 : 0.42)) C.add(1, x, q.y, vx * p * Q.range(0.6, 1.3) + Q.range(-60, 60) * U, vy * p * Q.range(0.7, 1.16), Q.range(1.5, 3.6) * U * p, pool, { from: a });
      }
    }
    if (R.next() < 0.3 * gush) S.fx.part(DROP[R.int(2)], q.x, q.y, R.range(-360, 360), -R.range(120, 520), 0.6, 0.5, 0.2, shade(a.color, 0.08), 1400, 0.2, 1, 3).floor = S.gooY + 8 * U;
  }
  /** a thing squeezed out between b0 and b1, that drops then */
  function squeeze(a, s, k) {
    const q = butt(a), dir = a.x < S.W / 2 ? -1 : 1, t = S.turds.add(s, q.x, q.y, 0, 0, a.color, { k, grow: 0.12, z: clamp(a.z - 40, 4, 60), made: true, from: a }); t.dir = dir; return t;
  }
  function hang(a, t, u) { const q = butt(a), e = easeOut(clamp(u, 0, 1)); t.grow = mix(0.12, 1, e); t.x = q.x; t.y = Math.min(t.dy - 1, q.y + S.turds.tall(t) * 0.6 * e); a.sq = Math.min(a.sq, -0.05 * Math.sin(e * Math.PI));
    const C = S.goo.clods; if (C && C.R.next() < 0.13) C.add(C.R.next() < 0.45 ? 1 : 0, q.x + C.R.range(-9, 9) * S.U, q.y + 6 * S.U, C.R.range(-70, 70) * S.U, C.R.range(0, 90) * S.U, C.R.range(2, 5.5) * S.U, S.goo.of(a.color), { from: a, fy: t.dy + C.R.range(-3, 10) * S.U }); }      // crumbs and drips come down first
  const lets = (t) => { if (t && t.state === 'made') { t.state = 'fly'; t.t = 0; t.grow = Math.max(0.5, t.grow); t.vy = 90 * S.U; t.vx = t.dir * 26 * S.U; } };
  const proud = (a) => { a.lookY = 0.6; if (S.R.next() < 0.5) S.fx.sign('star', a.hx + a.hr, a.hy - a.hr, 30, -90, 0.8, 0.2, 0.4, 20); };
  const cheekOut = (a) => (a.x < S.W / 2 ? 1 : -1);      // he faces the middle, so it goes to the outside

  /* ---- the plans. They say whether they could be made ---- */
  /** out of a dance. b0: a round begins (or, `at`: it comes at that beat, whatever it takes) */
  me.spray = (a, b0, { rounds = 2, at = null, rank = 2, k = 1, hold = 0 } = {}) => {
    const D = dance('bumshake'), o = at != null ? at - d(D.poop) : b0, rel = at != null ? at : b0 + d(D.poop), end = Math.max(rel + Math.max(d(2.3), 1.1 / S.spb), o + d(D.beats * rounds)) + hold, marks = [{ b: rel, f: () => { told(a, 'squirt', 1); if (S.R.next() < 0.6) S.emit('fart', a.x, { who: a.id, size: 0.8 }); } }];
    if (!a.play(rank, [{ pose: D.pose, b0: at != null ? S.B : o, b1: end, beat: o, face: a.face, turn: -1, mood: 'manic' }], marks, () => { for (const j of a.jets) j.b1 = Math.min(j.b1, S.B + d(0.2)); }, 'spray')) return false;
    jet(a, rel, rel + Math.max(d(2.2), 1 / S.spb), 'spray', k); if (rounds > 1) jet(a, rel + d(4), rel + d(5.8), 'spray', k * 0.8); return true;
  };
  /** the dance he is in has the bum our way already: only the jet */
  me.squirt = (a, b0) => { if (a.act || !a.move) return false; const D = dance(a.move.id); if (!D || !D.bum || !D.poop) return false; let b = a.move.o + d(D.poop); while (b < b0) b += d(D.beats); S.at(b, () => { if (!a.on || a.act || a.motion) return; told(a, 'squirt', 0.9); jet(a, S.B, S.B + d(1.9), 'spray', 0.95); }); return true; };
  /** nobody but the singer: a quick one out of the side between two lines (never in one), over before the words begin */
  me.slip = (a) => { const N = S.now, free = N.wordsIn - 0.1; if (!a || !a.free || N.singing || free < 0.45) return false; told(a, 'squirt', 0.8); S.emit('fart', a.x, { who: a.id, size: 0.6 }); jet(a, S.B, S.B + Math.min(d(1.6), 1 / S.spb, free / S.spb), 'spray', 0.9, -cheekOut(a) * 0.8); return true; };
  /** lands on beat `at` */
  me.pile = (a, at, { kind = 'poop', rank = 2, from = null } = {}) => {
    const cube = kind === 'cube', b0 = from != null ? from : at - d(2.6), fall = 0.16 / S.spb, let_ = at - fall, push = from != null ? b0 + (let_ - b0) * 0.25 : at - d(1.5), out = Math.max(push, let_ - Math.max(d(0.7), 0)), side = cheekOut(a); let t = null;
    const ok = a.play(rank, [{ pose: 'squat', b0, b1: push, face: side, turn: 0.35, mood: '' }, { pose: 'push', b0: push, b1: at + d(0.12), face: side, turn: 0.35, mood: 'angry' }, { pose: 'relief', b0: at + d(0.12), b1: at + d(1.9), face: side, turn: 0.45, mood: 'smug' }],
      [{ b: push, f: () => { S.emit('strain', a.x, { who: a.id }); a.shake = 1.4; S.watch(a, 1.6, 1); } }, { b: out, f: () => { const [s, k] = cube ? ['cube', 0.9] : pileOf(a.id); t = squeeze(a, s, k); told(a, kind, 1); a.pulls = { t, b0: out, b1: let_ }; } }, { b: let_, f: () => { a.pulls = null; lets(t); a.shake = 0; a.sv += 3; } }, { b: at + d(0.3), f: () => proud(a) }], () => { a.pulls = null; lets(t); a.shake = 0; }, 'pile');
    return ok;
  };
  me.pellets = (a, b0, { rank = 2, beats = 2 } = {}) => {
    const side = cheekOut(a), b1 = b0 + d(beats), n = Math.round(beats * 4), marks = [{ b: b0, f: () => { told(a, 'pellets', 0.7); a.shake = 1.2; S.emit('strain', a.x, { who: a.id }); S.watch(a, 1.4, 1); } }];
    for (let i = 0; i < n; i++) marks.push({ b: b0 + (i / 4) / S.m, f: () => { const q = butt(a), R = S.R, U = S.U; S.turds.add('pellet', q.x, q.y, -side * R.range(20, 330) * U, -R.range(140, 430) * U, a.color, { k: R.range(0.75, 1.1), z: R.range(0, 40), av: R.range(-9, 9), from: a }); a.sv += 1.4; S.emit('plop', a.x, { size: 0.35, n: i }); } });
    return a.play(rank, [{ pose: 'squat', b0: Math.max(S.B, b0 - d(1)), b1: b0, face: side, turn: 0.1 }, { pose: 'push', b0, b1, face: side, turn: 0.1, mood: 'manic' }, { pose: 'relief', b0: b1, b1: b1 + d(1.2), face: side, turn: 0.4, mood: 'smug' }], marks, () => { a.shake = 0; }, 'pellets');
  };
  me.flood = (a, b0, { rank = 3 } = {}) => {
    const side = cheekOut(a), b1 = b0 + Math.max(d(5), 2.6 / S.spb); if (!a.play(rank, [{ pose: 'squat', b0: S.B, b1: b0, face: side, turn: 0.3 }, { pose: 'push', b0, b1, face: side, turn: 0.3, mood: 'angry' }, { pose: 'relief', b0: b1, b1: b1 + d(2), face: side, turn: 0.5, mood: 'smug' }],
      [{ b: b0, f: () => { told(a, 'flood', 1.6); S.emit('bigfart', a.x, { who: a.id, size: 1.2 }); S.camera.jolt(0.6); S.shock(a, 0.4); } }, { b: b1, f: () => proud(a) }], () => { a.shake = 0; for (const j of a.jets) if (j.how === 'flood') j.b1 = Math.min(j.b1, S.B); }, 'flood')) return false; jet(a, b0, b1, 'flood', 1); S.watch(a, 4, 2); return true;
  };
  /** he goes up on it, does a turn for the crowd up there, and hops down in front of it */
  me.mountain = (a, b0, { rank = 3 } = {}) => {
    if (S.turds.list.some((t) => t.s === 'pile.huge')) return me.flood(a, b0, { rank }); const top = b0 + Math.max(d(4), 2.4 / S.spb), down = top + d(4); let t = null;
    const ok = a.play(rank, [{ pose: 'squat', b0: S.B, b1: b0, face: cheekOut(a), turn: 0.4 }, { pose: 'push', b0, b1: top, face: cheekOut(a), turn: 0.4, mood: 'angry' }, { pose: 'cheer', b0: top, b1: down, turn: 0.9, mood: 'happy' }, { pose: 'jump', b0: down, b1: down + d(1), len: 0.9, turn: 0.8 }],
      [{ b: b0, f: () => { told(a, 'mountain', 1.8); S.emit('strain', a.x, { who: a.id, big: true }); a.shake = 1.8; t = S.turds.add('pile.huge', a.x, S.line(a.z + 26), 0, 0, a.color, { k: 0.40 * ANIMALS[a.id].size ** 0.4, grow: 0.05, z: a.z + 26, made: true, from: a }); a.heap = { t, b0, b1: top, down, b2: down + d(1) }; S.watch(a, 6, 2); S.camera.jolt(0.5); } }, { b: top, f: () => { a.shake = 0; t.wv = -4; t.state = 'rest'; S.emit('plop', t.x, { size: 3 }); S.camera.jolt(1); S.shock(a, 0.2); } }, { b: down + d(0.9), f: () => a.thump(0.6) }],
      () => { a.shake = 0; a.heap = null; a.up = 0; if (t) { t.state = 'rest'; } }, 'mountain');
    return ok;
  };
  me.fart = (a, at, { big = true, rank = 2 } = {}) => {
    const lead = MOMENTS.fart / S.spb, b0 = Math.max(S.B, at - lead), side = cheekOut(a), skip = Math.max(0, (lead - (at - b0)) * S.spb);
    return a.play(rank, [{ pose: 'fart', b0, b1: at + Math.max(d(1.5), 0.9 / S.spb), face: side, turn: 0.25, mood: 'smug', skip }], [{ b: at, f: () => { S.emit(big ? 'bigfart' : 'fart', a.x, { who: a.id, size: big ? 1.4 : 0.8 }); const q = butt(a), R = S.R; for (let i = 0; i < (big ? 12 : 6); i++) S.fx.part(PUFF[R.int(3)], q.x, q.y, -side * R.range(40, 420), -R.range(-20, 170), R.range(0.6, 1.2), 0.25, big ? 1.15 : 0.7, 0xb9c46a, -40, 2.4, 0.7, 4); a.sv += 4; if (big) S.camera.jolt(0.5); S.shock(a, 0.35, big ? 420 : 240); } }], null, 'fart');
  };

  /* ---- when, and who ---- */
  const can = (a) => a.free && !(a === S.soloist && S.R.next() < 0.5);
  /** who it is next: whoever has waited longest, near enough */
  const next = (list) => { let b = null, v = -1e9; for (const a of list) { const w = S.time - a.lastPoo + S.R.range(0, 9) + (a === S.soloist ? 5 : 0); if (w > v) { v = w; b = a; } } return b; };
  const able = () => { const l = S.dancers.filter(can); if (l.length || S.dancers.length) return l; const s = S.singer; return s && s.free && !S.now.singing && S.now.wordsIn > 3 ? [s] : []; };
  const wish = (part) => { const r = S.R.next(); return part === 0 ? (r < 0.6 ? 'pile' : 'pellets') : part === 1 ? (r < 0.42 ? 'spray' : r < 0.75 ? 'pile' : 'pellets') : r < 0.62 ? 'spray' : r < 0.82 ? 'pile' : 'pellets'; };
  /** a bar begins. plan: { first (of a new phrase), last (of this one), end (its last beat), big (a big part begins here), part } */
  me.bar = (plan) => {
    const per = level().per, N = S.now; if (!per || S.finale || S.resting) return; const e = N.energy, flat = per > 12;
    if (plan.big && me.massT > 18 && (me.purse > -1 || flat) && per > 4) { const l = S.dancers.filter((a) => a.free); if (l.length > 1) { me.massT = 0; for (const a of l) { me.spray(a, 0, { at: S.B0 + d(1), rounds: 1 }); me.purse--; } S.watch(null, 2, 2); return; } }
    let n = flat ? 3 : e > 1.4 ? 2 : 1; if (!me.wish) me.wish = wish(plan.part); const late = N.left > 0 && N.t / (N.t + N.left) > 0.75 && N.left > 12 && per > 4 && e > 0.8;
    while (n-- > 0 && me.purse >= 1) {
      // what he feels like: a pile and pellets wait for the last bar of the phrase, a spray for any other (with a flood on, nobody waits)
      const l = able(), a = next(l); if (!a) return; let ok = false; const w = me.wish, short = plan.bars < 3, room = plan.end - S.B0 >= d(2.6) - 0.01; if (!late && !short && w !== 'spray' && !plan.last && plan.part && me.purse < (flat ? 3.4 : 2.2)) return; if (!late && !short && w === 'spray' && plan.last && plan.part && !flat) return;
      if (late && !me.flooded && S.R.next() < 0.5) { me.flooded = true; ok = me.flood(a, S.B0 + d(1)); } else if (late && !me.heaped && plan.first && S.R.next() < 0.5 && a !== S.singer) { me.heaped = true; ok = me.mountain(a, S.B0 + d(1)); }
      else if (w === 'pile') ok = me.pile(a, plan.last && room ? plan.end : S.B0 + d(4), { kind: a.id === 'wombat' && S.R.next() < 0.6 ? 'cube' : 'poop' });
      else if (w === 'pellets') ok = plan.last && plan.end - S.B0 >= d(2) ? me.pellets(a, plan.end - d(2)) : me.pellets(a, S.B0 + d(1), { beats: plan.part ? 2 : 1 });
      else if (me.squirt(a, S.B0)) ok = true; else ok = me.spray(a, S.B0, { rounds: flat || S.R.next() < 0.5 ? 1 : 2 });
      if (!ok) return; me.purse--; me.wish = wish(plan.part);
    }
  };
  me.step = (h) => {
    const N = S.now, beat = Math.floor(S.B * S.m); if (beat !== me.beat) { me.beat = beat; if (!S.dancers.length && me.purse >= 1 && level().per && N.playing && !S.halted && !S.resting && !S.finale && me.slip(S.singer)) me.purse--; }
    me.massT += h; if (!S.halted && !S.resting && N.playing) me.purse = Math.min(level().per > 12 ? 5 : 2.5, me.purse + level().per / 60 * appetite(N.energy) * h);
    let n = 0; for (const a of S.cast) for (const j of a.jets) if (S.B >= j.b0) n++; S.jets = n;
    for (const a of S.cast) {
      for (let i = 0; i < a.jets.length; i++) { const j = a.jets[i]; if (S.B >= j.b1) { a.jets.splice(i--, 1); a.shake = 0; continue; } if (S.B >= j.b0 && !S.halted) pour(a, j, h); }
      if (a.pulls && a.pulls.t.state === 'made') hang(a, a.pulls.t, (S.B - a.pulls.b0) / Math.max(0.01, a.pulls.b1 - a.pulls.b0));
      const H = a.heap; if (H) {
        const k = clamp((S.B - H.b0) / (H.b1 - H.b0), 0, 1), t = H.t; t.grow = clamp(mix(0.05, 1, ease(k + Math.sin(k * Math.PI * 6) * 0.035 * (1 - k))), 0.05, 1); if (k < 1) { const C = S.goo.clods; if (C && C.R.next() < 0.3) C.add(0, a.x + C.R.range(-60, 60) * S.U * (0.4 + k), a.y - S.turds.tall(t) * C.R.range(0.3, 0.9), C.R.range(-150, 150) * S.U, -C.R.range(0, 120) * S.U, C.R.range(4, 12) * S.U, S.goo.of(a.color), { from: a }); t.wob = Math.sin(S.time * 17) * 0.03; if (S.R.next() < 0.25) S.fx.part(DROP[S.R.int(2)], a.x + S.R.range(-20, 20) * S.U, a.y - a.up, S.R.range(-260, 260), -S.R.range(40, 220), 0.7, 0.7, 0.3, shade(a.color, 0.08), 1400, 0.2, 1, 3).floor = S.gooY; }
        const high = S.turds.tall(t) * 0.9 * (1 + t.wob), q = clamp((S.B - H.down) / (H.b2 - H.down), 0, 1); a.up = q > 0 ? high * (1 - q * q) + 4 * q * (1 - q) * 30 * S.U : high;
      }
    }
  };
  /** another song */
  me.fresh = () => { me.purse = 0; me.massT = 12; me.flooded = me.heaped = false; };
  me.level = level; me.d = d; return me;
}
