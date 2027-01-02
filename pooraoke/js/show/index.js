// The show: turns `now` (CONTRACT.md 3.1) into what the renderer draws, sixty times a second. CONTRACT.md section 4 says what it owes.
//
//   moves.js    what can be danced, and how fast          plan.js     the choreographer: phrases, formations, solos
//   actor.js    one of the friends                        singer.js   the one with the microphone
//   pooping.js  the point of it all, on the beat          goo.js, poo.js   what comes out (the Studio's, reworked)
//   camera.js, lights.js, parts.js
//
// It only ever goes forward. S.B is the show's own beat: now.beat, moved by whole bars where the song's jumps, so that a plan made in beats survives a
// seek; with no song (and after the end) it runs by itself. One step of 1/60 s is sim(); compose() makes the picture.
//
// Layers, back to front: 0 the floor: smears, shadows, beams, loudspeakers, the mirror ball | 1 piles behind somebody, the mountain, then the friends (furthest
// first) | 2 piles in front, the microphone, then the liquid (they stand in it and it runs over them) | 3 splashes, the mop | 4 flies, puffs, notes, confetti
import { VIEW, STAGE, ANIMALS, SETTINGS, THEMES, POOP_LEVELS, CUES } from '../core/catalog.js';
import { lensOf } from '../art/lens.js';
import { clamp, num, createChance, DrawList, Fx, DROP, PUFF, rgb } from './parts.js';
import { Actor } from './actor.js';
import { Goo } from './goo.js';
import { Turds } from './poo.js';
import { createPlan } from './plan.js';
import { createSinger } from './singer.js';
import { createPooping } from './pooping.js';
import { createLights } from './lights.js';
import { Camera } from './camera.js';
import { MOMENTS, LIKES, choose, poseOfMove, timeOf, dance, fit } from './moves.js';

/* who is on: the main session's, and a stand-in in case it is missing */
let castFor = (s, seed, { dj = false } = {}) => { const ids = Object.keys(ANIMALS), k = Math.abs(seed | 0) % ids.length, l = [...ids.slice(k), ...ids.slice(0, k)], singer = dj ? null : ANIMALS[s.singer] ? s.singer : l[0]; return { singer, dancers: (Array.isArray(s.dancers) ? s.dancers : l.filter((d) => d !== singer).slice(0, s.count)).filter((d) => ANIMALS[d] && d !== singer).slice(0, 4), set: THEMES[s.set] ? s.set : 'club' }; };
try { const m = await import('../core/pick.js'); if (typeof m.castFor === 'function') castFor = m.castFor; } catch { /* the stand-in */ }

const STEP = 1 / 60, REST = 104;      // REST: beats a minute with no song
const hash = (v) => { let h = 2166136261; for (const c of String(v)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const NOW0 = { t: 0, phase: 'idle', phaseT: 0, playing: false, left: 0, beat: 0, bpm: 120, level: 0, bass: 0, energy: 1, hit: 0, measured: false, singing: false, mouth: 0, wordsIn: Infinity, idleFor: 0, line: -1, hasWords: false, dj: false, jumped: false };

export function createShow({ point, lens } = {}) {
  const S = { settings: { ...SETTINGS }, now: { ...NOW0, hit0: 0 }, point: typeof point === 'function' ? point : null, lensOf: typeof lens === 'function' ? lens : lensOf, R: createChance(20261231), time: 0, B: 0, B0: 0, m: 1, spb: 0.5, bar: false, cast: [], bodies: null, dancers: [], singer: null, soloist: null, song: null, resting: true, halted: false, finale: 0, fresh: true, jets: 0, pulse: 0, thump: 0, focus: { a: null, until: -1 },
    cones: [[0, 92, 1], [0, 212, 0.62]], cord: { x0: 0, y0: 0, x1: 0, y1: 0, w: 4, color: 0x3a2a44, al: 1, layer: 0 } };
  S.bodies = S.cast; const D = new DrawList(), figures = [], events = [], actors = new Map(), marks = [], cues = []; let waiting = [], frames = 0, acc = 0, seed = 1, want = null, theme = 'club';
  const near = (z) => 1 / (1 + z * S.U / S.L.D), latch = { hit: 0, jumped: false };
  S.near = near; S.line = (z) => S.L.line(z * S.U);
  function layout() { S.W = VIEW.w; S.H = VIEW.h; S.U = Math.min(S.W, S.H) / 900; S.L = S.lensOf(S.W, S.H); S.floor = STAGE.floor * S.H; S.gooY = S.line(34); if (S.fx) S.fx.u = S.U; }
  layout(); S.fx = new Fx(createChance(77)); S.fx.u = S.U; S.goo = new Goo(S); S.goo.clear(); S.turds = new Turds(S); S.plan = createPlan(S); S.pooping = createPooping(S); S.sing = createSinger(S); S.lights = createLights(S);

  /* ------------------------------------------------------------------ what the parts ask for */
  S.emit = (type, x, more) => { const C = S.camera, l = C ? C.left : 0, r = C ? C.right : S.W; events.push({ type, ...more, x: clamp((num(x) - l) / Math.max(1, r - l), 0, 1) }); };
  S.at = (b, f) => { marks.push({ b, f }); };
  S.tint = (i) => S.lights.color(i);
  S.spotOn = (a, until) => S.lights.star_(a, until);
  /** everybody looks there for a while; rank 2: the camera may too */
  S.watch = (a, secs, rank = 1) => { S.focus.a = a; S.focus.until = S.B + secs / S.spb; if (a) S.camera.poo(a, secs, rank); };
  /** where a part of somebody is just now, as drawn; or a fair guess */
  S.live = (a, name) => {
    if (S.point) { const f = a.fig; f.x = a.x; f.y = a.y - a.up; let q = null; try { q = S.point(f, name); } catch { q = null; } if (q && Math.abs(q.x - a.x) < a.tall * 1.7 && Math.abs(q.y - f.y) < a.tall * 2) return q; }
    return { x: a.spotX(name), y: a.spotY(name) };
  };
  S.dust = (x, k, wide, y) => { for (let i = 0; i < k; i++) { const e = S.R.next() < 0.5 ? -1 : 1; S.fx.part(PUFF[S.R.int(3)], x + e * S.R.range(0, wide), y - 4 * S.U, e * S.R.range(40, 190), -S.R.range(8, 60), S.R.range(0.35, 0.6), 0.22, 0.6, 0xcdbfae, 0, 3, 0.45, 2); } };
  S.splash = (x, k) => { let c = null, m = 1; for (const p of S.goo.pools) if (p.at(x) > m) { m = p.at(x); c = p.color; } if (!c) return; for (let i = 0; i < k; i++) S.fx.part(DROP[S.R.int(2)], x, S.gooY - 6 * S.U, S.R.range(-210, 210), -S.R.range(110, 330), 0.6, 0.5, 0.25, rgb(c), 1500, 0.2, 1, 3).floor = S.gooY + 8 * S.U; };
  S.confetti = (n) => { const C = S.camera, R = S.R; for (let i = 0; i < n; i++) { const p = S.fx.part(`confetti.${R.int(3)}`, R.range(C.left, C.right), C.top - R.range(10, 260) * S.U, R.range(-60, 60), R.range(60, 200), R.range(4, 6.5), 0.62, 0.62, S.tint(R.int(4)), 130, 0.85, 1, 4); p.sway = R.range(30, 90) * S.U; p.flip = R.range(3, 8); p.floor = S.line(R.range(-60, 150)); p.av = R.range(-1.5, 1.5); } S.emit('confetti', S.W / 2); };
  /** something of somebody's lands on somebody */
  S.pooped = (b, color, amount, soft) => {
    const m = b.messColor, k = m ? clamp(amount / Math.max(0.05, b.mess + amount) * 1.5, 0, 1) : 1; if (!m) b.messColor = color.slice(); else for (let i = 0; i < 3; i++) m[i] += (color[i] - m[i]) * k; const first = b.messT > 5; b.mess = Math.min(0.92, b.mess + amount); b.messT = 0;
    if (first && b.free && !soft && !(b === S.singer && (S.now.singing || S.now.wordsIn < 2)) && !S.finale) b.play(1, [{ pose: ['hurt', 'wince', 'gasp'][S.R.int(3)], b0: S.B, b1: Math.max(S.B + 0.4, Math.ceil(S.B * S.m + 0.4) / S.m), mood: 'gross', turn: 0.7, face: b.face }], [], null, 'hit');
  };
  let wetT = 0;
  S.onGooHit = (pool, b, x, y, vx) => { S.pooped(b, pool.color, 0.011, 0); b.goo = Math.min(1, b.goo + 0.035); b.gooOf = pool; if (b.splatT <= 0) { b.splatT = 0.17; S.emit('splat', x, { who: b.id, size: 0.6 }); b.sv -= 1.2; b.nudge((vx < 0 ? -1 : 1) * 3 * S.U); } if (S.R.next() < 0.35) S.fx.part(DROP[S.R.int(2)], x, y, S.R.range(-240, 240), -S.R.range(40, 330), 0.55, 0.55, 0.22, rgb(pool.color), 1500, 0.2, 1, 3).floor = S.gooY + 8 * S.U; };
  S.onGooLand = (pool, x) => { if (S.R.next() < 0.22) S.fx.part(DROP[S.R.int(2)], x, S.gooY - 6 * S.U, S.R.range(-190, 190), -S.R.range(60, 240), 0.45, 0.45, 0.2, rgb(pool.color), 1400, 0.2, 1, 3).floor = S.gooY + 8 * S.U; if (S.time - wetT > 0.18) { wetT = S.time; S.emit('splat', x, { size: 0.35 }); } };
  /** a bang near them: they pull a face, or laugh */
  S.shock = (a, delay, range = 380) => { for (const o of S.dancers) if (o !== a && Math.abs(o.x - a.x) < range * S.U && S.R.next() < 0.75) { const b = S.B + delay / S.spb, laugh = S.R.next() < 0.4; S.at(b, () => { if (o.free && o !== S.soloist && !S.finale) o.play(1, [{ pose: laugh ? 'laugh' : 'wince', b0: S.B, b1: S.B + 2 / S.m, look: a, turn: 0.6, mood: laugh ? 'happy' : 'gross', face: a.x < o.x ? (laugh ? -1 : 1) : laugh ? 1 : -1 }], [], null, 'shock'); }); } };
  S.camera = new Camera(S);

  /* ------------------------------------------------------------------ who is on */
  const edge = (dir) => { const C = S.camera, w = S.W / 2; return dir < 0 ? Math.max(-130 * S.U, Math.min(C.left, w - S.W * 0.36) - 130 * S.U) : Math.min(S.W + 130 * S.U, Math.max(C.right, w + S.W * 0.36) + 130 * S.U); };
  function leave(a) { if (a.role === 'leaving') return; if (S.soloist === a) S.plan.unsolo(); a.stop(); a.jets.length = 0; a.role = 'leaving'; a.move = null; a.eyes = null; a.mic = false; a.coming = false; a.talk = 0; const dir = a.x < S.W / 2 ? -1 : 1; a.motion = null; a.go(edge(dir), a.z + 30, '', 1); if (a.motion) a.motion.done = () => { a.gone = true; }; else a.gone = true; }
  function admit(id, role) {
    let a = actors.get(id); if (!a) actors.set(id, a = new Actor(S, id)); a.clear(); a.born = S.time; a.on = true; a.role = role; a.coming = frames > 0; if (a.coming) { const dir = role === 'singer' ? (S.plan.side < 0 ? -1 : 1) : S.R.next() < 0.5 ? -1 : 1; a.x = edge(dir); a.z = 100; a.size(); a.geometry(); S.emit('enter', a.x, { who: id }); } S.cast.push(a); return a;
  }
  /** the ones who are wanted against the ones who are there */
  function sort() {
    const ids = new Set([want.singer, ...want.dancers].filter(Boolean)); let news = false; for (const a of S.cast) if (!ids.has(a.id)) leave(a);
    S.dancers.length = 0; const old = S.singer; S.singer = null; waiting = [];
    for (const id of ids) { const role = id === want.singer ? 'singer' : 'dancer'; let a = S.cast.find((q) => q.id === id); if (a && a.role === 'leaving') { a.role = role; a.motion = null; a.coming = true; news = true; } if (!a) { if (S.cast.length >= STAGE.maxOnStage) { waiting.push(id); continue; } a = admit(id, role); news = true; } if (a.role !== role) { a.role = role; a.stop(); a.move = null; a.eyes = null; news = true; } a.mic = role === 'singer'; if (role === 'singer') S.singer = a; else S.dancers.push(a); }
    if (S.singer && S.singer !== old) S.sing.start(S.singer); return news || waiting.length > 0;
  }
  function recast() {
    want = castFor(S.settings, seed, { dj: !!(S.song && S.song.dj) }); theme = Object.hasOwn(THEMES, want.set) ? want.set : 'club';
    const news = sort(); if (frames === 0) { S.plan.form('put'); for (const a of S.cast) a.geometry(); S.camera.clear(); } else if (news) { S.plan.form('walk', S.plan.shape); S.fresh = true; } dress();
  }
  /** nobody stands about without something to dance until the next plan is made */
  const dress = () => { if (S.resting) return; for (const a of S.dancers) if (!a.move) { const o = S.dancers.find((q) => q !== a && q.move); a.setMove(o && S.R.next() < 0.6 ? o.move.asked : 'bop', S.B0, { face: a.x < S.W / 2 ? 1 : -1 }); } };

  /* ------------------------------------------------------------------ the mop */
  const mop = { on: false, x: 0, dir: 1, t: 0, seen: null };
  const dirt = () => S.goo.lying / 1800 + S.turds.count * 0.35 + S.turds.smears.length * 0.2;
  function mopUp() { if (mop.on) return; mop.on = true; mop.t = 0; mop.dir = S.R.next() < 0.5 ? -1 : 1; mop.x = mop.dir > 0 ? S.camera.left - 90 * S.U : S.camera.right + 90 * S.U; mop.seen = new Set(); S.emit('mop', S.W / 2, { dur: 3.6 }); }
  function mopStep(h) {
    if (!mop.on) return; const U = S.U, C = S.camera, v = mop.dir * Math.max(340 * U, (C.right - C.left + 180 * U) / 3.3), was = mop.x; mop.t += h; mop.x += v * (1 + 0.35 * Math.sin(mop.t * 9)) * h; const a = Math.min(was, mop.x) - 42 * U, b = Math.max(was, mop.x) + 42 * U, wet = mop.dir > 0 ? S.goo.wipe(a, b) : S.goo.wipe(b, a); S.turds.wipe(a, b, v); if (S.goo.clods) S.goo.clods.wipe(a, b, v); if (wet > 300 * U * U && S.R.next() < 0.3) S.splash(mop.x + mop.dir * 60 * U, 2);
    for (const f of S.cast) if (!mop.seen.has(f) && (mop.x - f.x) * mop.dir > -85 * U) { mop.seen.add(f); f.mess *= 0.55; if (f.free && !(f === S.singer && S.now.singing)) f.play(1, [{ pose: 'jump', b0: S.B, b1: S.B + 0.62 / S.spb, len: 0.96, face: f.face, turn: 0.8, mood: 'happy' }], [{ b: S.B, f: () => S.emit('boing', f.x, { who: f.id, size: 0.4 }) }], null, 'hop'); }
    if (mop.dir > 0 ? mop.x > Math.max(C.right, S.W) + 100 * U : mop.x < Math.min(C.left, 0) - 100 * U) mop.on = false;
  }

  /* ------------------------------------------------------------------ by hand */
  const soon = (secs) => { let b = Math.floor(S.B) + 1; while ((b - S.B) * S.spb < secs) b++; return b; };
  function cueNow(name) {
    if (name === 'mop') { mopUp(); return; } if (S.halted) return; const b = soon(0.2), here = S.cast.filter((a) => a.role !== 'leaving' && !a.coming), busy = S.now.singing && S.singer, dancers = here.filter((a) => a !== S.singer), who = dancers.length ? dancers : here, all = here.filter((a) => a !== S.singer || !busy); if (!here.length) return;
    const one = () => who.reduce((p, q) => (q.lastPoo + S.R.range(0, 6) < p.lastPoo ? q : p)), P = S.pooping, group = all.length ? all : here;
    if (name === 'poop') for (const a of who) P.pile(a, b, { rank: 5, from: S.B }); else if (name === 'squirt') for (const a of who) P.spray(a, 0, { at: b, rounds: 1, rank: 5 }); else if (name === 'flood') P.flood(one(), b, { rank: 5 }); else if (name === 'fart') P.fart(one(), b, { rank: 5 });
    else if (name === 'jump') S.plan.accent('jump', b, group, 5); else if (name === 'spin') S.plan.accent('spinhop', b, group, 5); else if (name === 'cheer') { S.plan.accent('cheer', b, group, 5); S.at(b, () => { S.emit('cheer', S.W / 2, { size: 1 }); S.confetti(80); }); }
  }

  /* ------------------------------------------------------------------ the end of a song */
  function finale() {
    S.finale = 1; S.plan.unsolo(); S.camera.back(); marks.length = 0; const b = S.B + 0.12 / S.spb, all = S.cast.filter((a) => a.role !== 'leaving' && !a.coming), beat = Math.max(1, 0.5 / S.spb), poo = S.settings.poop; for (const a of all) { a.stop(); a.eyes = null; }
    const pose = (id, n, at) => all.forEach((a) => { if (a.on && a.role !== 'leaving') { a.stop(); a.play(6, [{ pose: id, b0: at, b1: at + n, face: a.x < S.W / 2 ? 1 : -1, turn: 0.95, mood: 'happy' }], [], null, id); } });
    S.plan.accent('hit', b, all, 6); for (const a of all) if (a.act) a.act.to = a.act.segs[0].b1 = b + 3.4 * beat;
    S.at(b, () => { S.confetti(110); S.emit('cheer', S.W / 2, { size: 2 }); const l = S.dancers.filter((a) => a.on && !a.coming && a.role !== 'leaving'); if (poo) (poo === 1 ? l.slice(0, 1) : l).forEach((a) => { S.emit('poop', a.x, { who: a.id, kind: 'squirt', size: 1.2 }); a.lastPoo = S.time; a.jets.push({ b0: S.B, b1: S.B + (poo > 2 ? 3 : 2) * beat, how: 'spray', k: 1.1, side: 0, acc: 0, on: false }); }); });
    S.at(b + 3.5 * beat, () => { pose('bow', 3.4 * beat, S.B); S.emit('bow', S.W / 2); });
    S.at(b + 4.9 * beat, () => { const a = S.singer; if (!poo || !a || !a.on || a.role === 'leaving' || S.R.next() > 0.6) return; S.emit('fart', a.x, { who: a.id, size: 1 }); S.emit('poop', a.x, { who: a.id, kind: 'poop', size: 1 }); const q = S.live(a, 'butt'); S.turds.add(ANIMALS[a.id].size > 1.05 ? 'pile.1' : 'pile.0', q.x, q.y, -a.face * 30 * S.U, 0, a.color, { k: 0.85, z: 0, from: a }); a.sv += 5; });      // in the middle of the bow
    S.at(b + 7 * beat, () => { pose('cheer', 3.5 * beat, S.B); S.confetti(50); }); S.at(b + 10.6 * beat, () => { S.finale = 2; });
  }

  /* ------------------------------------------------------------------ between songs */
  let practT = 3, restT = 0;
  function hang(h) {
    restT += h; practT -= h; const l = S.cast.filter((a) => a.free && !a.coming); if (restT > 9 && !mop.on && dirt() > 0.9) mopUp();
    for (const a of l) if (a.role === 'dancer' && a.move) a.move = null;
    if (practT <= 0 && l.length) { practT = S.R.range(8, 13); const c = l.filter((a) => a !== S.singer), a = c[S.R.int(c.length || 1)]; if (a) { const own = LIKES[a.id].filter((q) => !dance(q).floor), id = fit(S.R.next() < 0.7 ? own[S.R.int(own.length)] : choose(S.R, 1, [], { bum: true }), a.id), b0 = Math.ceil(S.B); a.play(1, [{ pose: poseOfMove(id), b0, b1: b0 + 12, turn: dance(id).bum ? -1 : 0.75, mood: 'happy' }], S.settings.poop && S.R.next() < 0.3 ? [{ b: b0 + 8, f: () => { const q = S.live(a, 'butt'); S.emit('fart', a.x, { who: a.id, size: 0.7 }); for (let i = 0; i < 5; i++) S.fx.part(PUFF[S.R.int(3)], q.x, q.y, S.R.range(-200, 200), -S.R.range(0, 120), 0.8, 0.2, 0.6, 0xb9c46a, -40, 2.4, 0.6, 4); S.shock(a, 0.3, 500); } }] : [], null, 'practise'); S.watch(a, 6, 1); } }
    for (const a of l) { a.hangT -= h; if (a.hangT > 0 || a.act) continue; a.hangT = S.R.range(3.5, 9); if (a === S.singer) { if (S.R.next() < 0.5) a.face = -a.face, a.move && (a.move.face = a.face); continue; } const pose = ['wave', 'ponder', 'sniff', 'shrug', 'laugh', 'flex', 'nod', 'love', 'shake'][S.R.int(9)]; if (S.R.next() < 0.35) a.face = -a.face; a.play(0, [{ pose, b0: S.B, b1: S.B + S.R.range(1.5, 2.2) / S.spb, turn: 0.7, face: a.face, mood: 'happy' }], [], null, 'hang'); }
  }

  /* ------------------------------------------------------------------ the beat */
  const clock = { mode: 'free', off: 0, last: 0, bpm: REST, bar: 0 };
  function adopt(target) { clock.off = 4 * Math.round((S.B - target) / 4); clock.mode = 'song'; S.B = target + clock.off; clock.last = target; clock.bpm = S.now.bpm; S.fresh = true; }
  function beatStep(h, rest) {      // rest: seconds of this frame still to come
    const N = S.now, was = S.B; let snap = false; const free = N.phase === 'idle' || N.phase === 'ended';
    if (free) { clock.mode = 'free'; const bpm = N.phase === 'idle' || S.finale === 2 ? REST : clamp(clock.bpm, 70, 180); S.spb = 60 / bpm; S.B += h / S.spb; }
    else if (!S.halted) {
      const target = N.beat - rest * N.bpm / 60, jump = latch.jumped; latch.jumped = false;
      if (jump || clock.mode === 'free') { adopt(target); snap = true; }
      else if (clock.mode === 'drift') { S.B += h * clock.bpm / 60; if (Math.floor(target / 4) !== Math.floor(clock.last / 4)) { adopt(target); snap = true; } clock.last = target; }
      else { const go = target - clock.last, exp = h * N.bpm / 60; if (Math.abs(go - exp) > 0.3) { clock.mode = 'drift'; S.B += h * clock.bpm / 60; } else { S.B = Math.max(S.B, target + clock.off); clock.bpm = N.bpm; } clock.last = target; }      // another idea of the beat (the song has been measured): go on as we were to the next bar line
      S.spb = 60 / (clock.mode === 'drift' ? clock.bpm : N.bpm);
    }
    const bar = Math.floor(S.B / 4 + 1e-6); S.bar = bar !== clock.bar || snap; clock.bar = bar; S.B0 = bar * 4; S.tick = Math.floor(S.B * S.m + 1e-6) !== Math.floor(was * S.m + 1e-6);
  }

  let phase = 'idle', quiet = 0, loud = false, wound = false, slipT = 0;
  function sim(rest) {
    const N = S.now, h = STEP; S.time += h; S.halted = !N.playing && N.phase !== 'idle' && N.phase !== 'ended';
    // where in the evening we are
    if (N.phase !== phase) { const from = phase; phase = N.phase; if (from === 'idle' || from === 'ended') { if (phase !== 'idle' && phase !== 'ended') begin(); } }
    if (latch.jumped && S.finale && N.left > 6 && N.phase !== 'ended') S.finale = 0; if (latch.jumped) { quiet = 0; wound = false; }
    if (S.song && N.phase !== 'idle' && !S.halted && !S.finale) {
      if (N.level > 0.2) loud = true; quiet = N.level < 0.07 ? quiet + h : 0; if (N.phase === 'ended' || (N.left < 5 && loud && quiet > 0.45 && !N.singing && N.hasWords !== undefined && N.t > 5)) finale(); else if (!wound && N.left > 0 && N.left < 2 / S.m * S.spb && N.t > 5 && N.level > 0.1) { wound = true; S.plan.unsolo(); S.plan.accent('drop', S.B + 0.3, S.dancers.filter((a) => a.free)); }
    }
    const rests = N.phase === 'idle' || S.finale === 2; if (rests !== S.resting) { S.resting = rests; if (rests) { restT = 0; practT = 4; S.plan.reset(); for (const a of S.dancers) a.move = null; S.plan.form('walk', S.plan.shape); } }
    beatStep(h, rest);
    if (S.fresh && !S.halted && S.bar) S.m = timeOf(N.bpm);
    for (let i = 0; i < marks.length; i++) if (S.B >= marks[i].b) { const f = marks.splice(i--, 1)[0].f; f(); }
    for (const c of cues.splice(0)) cueNow(c);
    // the plan
    if (!S.halted && !S.resting && !S.finale && S.bar) { const was = S.plan.plan; S.plan.bar(); if (S.plan.plan !== was) S.lights.next(); }
    if (S.resting) hang(h);
    // on the beat: feet in the wet, the lamps
    N.hit0 = S.time - latch.hitT < 0.13 ? latch.hitV : 0; S.thump += (N.bass * (S.resting ? 0.3 : 1) - S.thump) * 0.4; if (S.tick && !S.halted) { S.kick = S.resting ? 0.15 : N.bass; if (!S.resting) for (const a of S.dancers) if (a.move && dance(a.move.id) && dance(a.move.id).energy && !a.motion && S.goo.at(a.x) > 3 * S.U) { S.splash(a.x, 2); S.goo.poke(a.x, 55 * S.U); } } S.kick = (S.kick || 0) * Math.exp(-h * 3.2); S.pulse += (S.kick - S.pulse) * Math.min(1, h * 14);
    for (let i = S.cast.length - 1; i >= 0; i--) { const a = S.cast[i]; if (a.coming && !a.motion) a.coming = false; const sing = a !== S.singer && a.role === 'dancer' && N.singing && S.plan.part === 2 && S.plan.plan && S.plan.plan.kind === 'all' && !S.halted ? N.mouth * 0.65 : 0; if (a !== S.singer) a.talk += (sing - a.talk) * 0.35; a.step(h); if (a.gone) { a.gone = false; a.on = false; S.emit('exit', a.x, { who: a.id }); S.cast.splice(i, 1); if (waiting.length) { sort(); S.plan.form('walk', S.plan.shape); dress(); if (!waiting.length && !S.resting) S.fresh = true; } } }
    S.sing.step(h); S.pooping.step(h);
    // somebody goes over in it
    slipT += h; if (slipT > 13 && !S.halted && !S.resting && !S.finale) for (const a of S.dancers) { const w = S.goo.at(a.x) / S.U; if (w > 5 && !a.act && !a.coming && a !== S.soloist && S.R.next() < h * (a.motion && a.motion.gait ? 1.6 : S.plan.part ? 0.045 : 0.01) * Math.min(2, w / 9)) { slipT = 0; slip(a); break; } }
    mopStep(h); S.turds.step(h); S.goo.step(h); S.fx.step(h); S.lights.step(h); S.camera.step(h);
  }
  function slip(a) {
    const s = (q) => q / S.spb, b = S.B; a.play(3, [{ pose: 'slip', b0: b, b1: b + s(0.95), turn: 0.2 }, { pose: 'down', b0: b + s(0.95), b1: b + s(1.7), turn: 0.2, mood: 'gross' }, { pose: 'getup', b0: b + s(1.7), b1: Math.ceil(b + s(2.6)), turn: 0.6 }], [{ b, f: () => { S.emit('slip', a.x, { who: a.id }); S.watch(a, 2, 1); } }, { b: b + s(MOMENTS.slip), f: () => { let c = null, m = 0; for (const p of S.goo.pools) if (p.at(a.x) > m) { m = p.at(a.x); c = p.color; } a.thump(1); S.splash(a.x, 16); if (c) { S.pooped(a, c, 0.4, 1); if (S.goo.clods) S.goo.clods.burst(a.x, S.gooY, 7, 330, S.goo.of(c)); } S.fx.burst(['star'], a.hx, a.y - a.tall * 0.35, 4, 200, 0.9, 0.4, 0.3, 0, 0, 1.5, 1, 60); S.camera.jolt(0.7); } }], null, 'slip');
  }
  function begin() {      // a song starts
    S.finale = 0; quiet = 0; loud = wound = false; S.fresh = true; S.plan.reset(); S.plan.part = 0; S.pooping.fresh(); S.resting = false; for (const a of S.cast) if (a.act && a.act.rank < 4) a.stop();
    if (frames > 1) S.plan.form('walk', '', S.R.next() < 0.5); dress(); S.camera.back(); if (dirt() > 0.7 && !mop.on) S.at(S.B + 1.2 / S.spb, mopUp); if (S.singer) { const a = S.singer; S.at(S.B + 1.6 / S.spb, () => { if (a === S.singer && a.free && !S.now.singing && S.now.wordsIn > 2.5) a.play(1, [{ pose: 'wave', b0: S.B, b1: S.B + 1.6 / S.spb, face: a.face, turn: 0.9, mood: 'happy' }], [], null, 'wave'); }); }
  }

  /* ------------------------------------------------------------------ the picture */
  function compose() {
    const U = S.U; figures.length = 0; for (const a of S.cast) figures.push(a.compose()); figures.sort((p, q) => q.z - p.z); D.start(); S.lights.draw(D);
    for (const a of S.cast) { const o = D.add('shadow', a.x, a.y + 4 * U, 0, 0, a.tall / 200 * (a.pose === 'down' || a.pose === 'slip' || a.pose === 'dance5' ? 1.5 : 1)); o.al = clamp(1 - a.up / (420 * U), 0.1, 0.9); }
    S.turds.draw(D); S.sing.draw(D);
    if (mop.on) { const o = D.add('prop.mop', mop.x, S.line(-20) + 8 * U, 0.22 * mop.dir + 0.2 * Math.sin(mop.t * 9), 3, 0.86 * U, mop.dir); o.ky = 1 - 0.03 * Math.sin(mop.t * 18); }
    D.end(); S.goo.draw(S.cast, false);
  }

  const show = {
    set(settings) { const s = settings && typeof settings === 'object' ? settings : {}, o = S.settings; S.settings = { ...SETTINGS, ...s }; const q = S.settings; q.poop = clamp(Math.round(num(q.poop, 2)), 0, POOP_LEVELS.length - 1); q.camera = clamp(Math.round(num(q.camera, 1)), 0, 2); if (!want || JSON.stringify([o.singer, o.dancers, o.count, o.set]) !== JSON.stringify([q.singer, q.dancers, q.count, q.set])) recast(); },
    song(info) { S.song = info && typeof info === 'object' ? { ...info } : null; seed = S.song ? num(S.song.seed, hash(S.song.id)) : seed; S.R.seed((seed ^ 0x5bd1e995) | 0); S.finale = 0; marks.length = 0; quiet = 0; loud = wound = false; if (phase !== 'idle') { phase = 'idle'; } recast(); },
    cue(name) { if (Object.hasOwn(CUES, name) && !cues.includes(name) && cues.length < 6) cues.push(name); },
    step(dt, now) {
      events.length = 0; const N = S.now; if (now) for (const k in NOW0) { const v = now[k]; N[k] = typeof NOW0[k] === 'number' ? (typeof v === 'number' && v === v ? v : NOW0[k]) : v === undefined ? NOW0[k] : v; }
      N.bpm = clamp(N.bpm, 20, 400); N.energy = clamp(N.energy, 0, 2); N.bass = clamp(N.bass, 0, 1); N.level = clamp(N.level, 0, 1); N.mouth = clamp(N.mouth, 0, 1); if (!Number.isFinite(N.beat)) N.beat = 0; if (N.hit > 0.3) { latch.hitT = S.time; latch.hitV = N.hit; } if (N.jumped) latch.jumped = true;
      acc = Math.min(acc + clamp(num(dt, STEP), 0, 0.12), 0.12); let n = 0; while (acc >= STEP - 1e-6) { acc -= STEP; frames++; sim(Math.max(0, acc)); n++; } if (n || !D.n) compose();
    },
    resize() { if (S.W === VIEW.w && S.H === VIEW.h) return; layout(); S.fx.clear(); S.goo.clear(); while (S.turds.list.length) S.turds.list.pop(); S.turds.smears.length = S.turds.flies.length = 0; mop.on = false; for (const a of S.cast.slice()) { if (a.role === 'leaving') { S.cast.splice(S.cast.indexOf(a), 1); a.on = false; } else { a.goo = 0; a.gooOf = null; a.jets.length = 0; a.coming = false; a.up = 0; } } if (waiting.length) sort(); S.lights.x = 0; S.plan.form('put', S.plan.shape); for (const a of S.cast) a.geometry(); S.camera.clear(); compose(); },
    get cast() { return { singer: want ? want.singer : null, dancers: want ? want.dancers.slice() : [], set: theme }; },
    events, light: S.lights.light, get fluidGrid() { return S.goo.grid; }, get theme() { return theme; }, get W() { return S.W; }, get H() { return S.H; }, cam: S.camera.cam, items: D.items, get itemN() { return D.n; }, fx: S.fx.out, figures, fluids: S.goo.fluids, clods: S.goo.clods && S.goo.clods.out, bubbles: [], cards: [], signs: [], debug: S,
  };
  recast(); return show;
}
