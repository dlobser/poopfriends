// The performance: turns a program (CONTRACT.md section 3) into what the renderer draws, sixty times a second. CONTRACT.md section 4.
//
//   friends.js  who is where and what they do      pooping.js  the point of it all     acts.js   the small things that fly around them
//   goo.js      liquid                             poo.js      piles, cubes, flies     props.js  things      camera.js, words.js
//
// sim() is one step of the film and draws nothing; compose() makes the picture of the moment. seek() is many sims and one compose.
//
// Layers, back to front (the renderer draws each layer's items, then its particles, its figures, its fluids):
//   0  shadows, smears on the floor, big things (toilet, box, cake, sign)
//   1  small things lying about, a turd that sits in the toilet, a big thing in the air   | the friends
//   2  the toilet's front rim, piles, pellets, cubes, what a friend holds or wears        | liquid (so they stand in it, and it runs over them)
//   3  what is thrown; whoever is on top of somebody else
//   4  flies and the little effects
import { VIEW, STAGE, THEMES, ANIMALS, PROPS, POSES } from '../core/catalog.js';
import { clamp, num, createChance, DrawList, Fx, DROP, PUFF, rgb } from './parts.js';
import { Friend, begin, createFeelings } from './friends.js';
import { Goo } from './goo.js';
import { Turds } from './poo.js';
import { Things, BOWL } from './props.js';
import { Camera } from './camera.js';
import { Words } from './words.js';

const STEP = 1 / 60, SEED = 7919;
const KINDS = new Set(['enter', 'exit', 'go', 'turn', 'look', 'act', 'poop', 'say', 'prop', 'take', 'give', 'throw', 'eat', 'sit', 'touch', 'slip', 'camera', 'card', 'sound', 'wait']);
const LENGTH = { enter: 1.4, exit: 1.4, go: 1.4, turn: 0.4, look: 0.6, act: 1.5, poop: 1.8, say: 1.8, prop: 0.6, take: 0.8, give: 1, throw: 1.1, eat: 1.5, sit: 0.9, touch: 1.2, slip: 1.3, camera: 1, card: 2, sound: 0.5, wait: 0.5 };
/** the small in front of the big, and whoever lies flat in front of everybody */
const flat = (f) => (f.pose === 'down' || f.pose === 'sleep' ? 1 : 0), inFront = (a, b) => flat(a) - flat(b) || num(ANIMALS[b.id] && ANIMALS[b.id].size, 1) - num(ANIMALS[a.id] && ANIMALS[a.id].size, 1);
/** when a pose's action lands, seconds into it (the figure module's own, when it is there) */
const MOMENT = { take: 0.38, throw: 0.36, hit: 0.24, shove: 0.22, kick: 0.24, slip: 0.42, faint: 0.95, fart: 0.22, jump: 0.88 };
let DRAWN = false;      // the figure module draws sweat and tears itself: no sprites for those then
let STRIDE = null, KNOWN = new Set(POSES); try { const m = await import('../figure/index.js'); if (m && m.STRIDE && typeof m.STRIDE === 'object') STRIDE = m.STRIDE; DRAWN = !!STRIDE; for (const k in MOMENT) if (m.MOMENTS && m.MOMENTS[k] > 0) MOMENT[k] = m.MOMENTS[k]; if (m && Array.isArray(m.POSES)) KNOWN = new Set(m.POSES); else if (m && m.POSES && typeof m.POSES === 'object') KNOWN = new Set(Object.keys(m.POSES)); } catch { /* no figures (node, or not built yet): the stage has its own */ }

export function createStage({ point } = {}) {
  const S = { point: typeof point === 'function' ? point : null, stride: STRIDE, poses: KNOWN, moments: MOMENT, drawn: DRAWN, time: 0, W: VIEW.w, H: VIEW.h, U: 1, floor: 0, R: createChance(SEED), cast: [], bodies: null, catchers: [], focus: { o: null, x: 0, y: 0, from: 0, until: -1 } };
  S.bodies = S.cast; const friends = new Map(), D = new DrawList(), figures = [], events = [], pending = [], NOW = [];
  let program = null, cues = [], next = 0, n = 0, duration = 0, line = -1, silent = false, ended = false, count = 0;
  S.fx = new Fx(createChance(SEED + 1)); S.goo = new Goo(S); S.turds = new Turds(S); S.things = new Things(S); S.camera = new Camera(S); S.words = new Words(S); S.friend = createFeelings(S);

  /* ---- what the parts ask of the stage ---- */
  S.emit = (type, x, more) => { if (silent) return; const e = { type, ...more }; e.x = clamp(num(x) / S.W, 0, 1); (NOW.on ? pending : events).push(e); };
  S.join = (f) => { if (!S.cast.includes(f)) { S.cast.push(f); f.slow = 0.1 + 0.09 * ((S.cast.length * 7) % 3) + S.R.range(0, 0.08); f.glanceT = S.R.range(0.4, 2); } };
  S.part = (f) => { const i = S.cast.indexOf(f); if (i >= 0) S.cast.splice(i, 1); if (S.focus.o === f) S.focus.until = -1; };
  S.friendOf = (id) => { if (!Object.hasOwn(ANIMALS, id)) return null; let f = friends.get(id); if (!f) { f = new Friend(S, id); f.measure(); friends.set(id, f); } return f; };
  /** { who } or { prop } -> the friend or thing, if it is there; else null */
  S.target = (t) => { if (!t || typeof t !== 'object') return null; if (t.who != null) { const f = friends.get(t.who); return f && f.on ? f : null; } return t.prop != null ? S.things.find(t.prop) : null; };
  S.look = (o, dur) => { const F = S.focus; if (F.o !== o) F.from = S.time; F.o = o; F.x = o.x; F.y = o.spot ? o.y : 0; F.until = S.time + dur; };
  S.eyeY = (o) => (o.isFriend ? (o.task && o.task.kind === 'poop' && o.task.t > o.task.D * 0.3 ? S.floor - o.lift - o.tall * 0.25 : o.hy) : o.spot ? o.y : o.fly ? o.fly.y : o.state === 'held' ? o.held.hy + o.held.tall * 0.3 : S.floor - o.y - num(o.h) * 0.5);
  S.seatOf = (p) => (p.type && num(PROPS[p.type].sit) ? p.seat : 0);
  /** where whoever sits on it sits */
  S.seatX = (p) => p.x + (p.type === 'toilet' ? BOWL * S.U * p.face : 0);
  /** how high the top of a thing is, over the floor (a toilet's is its water) */
  S.topOf = (p) => (p.type === 'toilet' ? p.seat : p.h * 0.94) + p.y;
  /** Where a part of somebody is just now, as drawn (falls back on the film's own reckoning). Only for the picture. */
  S.live = (f, name) => { const q = f.ask(f.fig, name); if (q && Math.abs(q.x - f.x) < f.tall * 1.7 && Math.abs(q.y - f.fig.y) < f.tall * 2) return q; return { x: f.spotX(name), y: f.spotY(name) }; };
  S.spot = (f, name) => ({ x: f.spotX(name), y: f.spotY(name) });
  S.dust = (x, k, wide) => { for (let i = 0; i < k; i++) { const e = S.R.next() < 0.5 ? -1 : 1; S.fx.part(PUFF[S.R.int(3)], x + e * S.R.range(0, wide), S.floor - 4 * S.U, e * S.R.range(40, 210), -S.R.range(8, 70), S.R.range(0.35, 0.6), 0.28, 0.8, 0xe9ddc6, 0, 3, 0.65, 2); } };
  S.splash = (x, k, color) => { let c = color; if (!c || S.goo.at(x) > 2 * S.U) for (const p of S.goo.pools) if (p.at(x) > 1) c = p.color; if (!c) return; const t = rgb(c); for (let i = 0; i < k; i++) S.fx.part(DROP[S.R.int(2)], x, S.floor - 6 * S.U, S.R.range(-210, 210), -S.R.range(110, 330), 0.6, 0.55, 0.3, t, 1500, 0.2, 1, 3).floor = S.floor + 8 * S.U; };
  S.wetSpot = (x) => { let b = null, d = 1e9; for (const p of S.goo.pools) for (let i = 2; i < p.cols - 2; i++) if (p.h[i] > 3 * S.U) { const q = (i - 1.5) * p.cell; if (q > 20 * S.U && q < S.W - 20 * S.U && Math.abs(q - x) < d) { d = Math.abs(q - x); b = q; } } return b; };
  /** x, or the nearest place to it where nobody (nothing in the way) stands or is about to. */
  S.room = (x, f, not) => { const gap = f.tall * 0.46; for (let k = 0; k < 3; k++) { let hit = null; for (const o of S.cast) { if (o === f || !o.on || o === not) continue; const m = o.motion, ox = m && !m.out ? m.x1 : m && m.out ? -1e6 : o.x; if (Math.abs(ox - x) < gap * 0.92) hit = ox; } if (hit == null) break; const from = f.on && f.x !== x ? f.x : x >= hit ? hit + 1 : hit - 1; let to = hit + (from < hit ? -gap : gap); if (to < gap * 0.4 || to > S.W - gap * 0.4) to = hit + (from < hit ? gap : -gap); x = to; } return clamp(x, gap * 0.4, S.W - gap * 0.4); };
  let wetT = 0;
  S.onGooHit = (pool, b, x, y, vx, vol) => { S.friend.pooped(b, pool.color, 0.028, 0); b.goo = Math.min(1, b.goo + 0.05); b.gooOf = pool; if (b.splatT <= 0) { b.splatT = 0.14; S.emit('splat', x, { who: b.id, size: 0.6 }); b.sv -= 1.2; b.nudge((vx < 0 ? -1 : 1) * 5 * S.U); } if (S.R.next() < 0.5) S.fx.part(DROP[S.R.int(2)], x, y, S.R.range(-240, 240), -S.R.range(40, 330), 0.55, 0.6, 0.25, rgb(pool.color), 1500, 0.2, 1, 3).floor = S.floor + 8 * S.U; };
  S.onGooLand = (pool, x, vy, r) => { if (S.R.next() < 0.3) S.fx.part(DROP[S.R.int(2)], x, S.floor - 6 * S.U, S.R.range(-190, 190), -S.R.range(60, 240), 0.45, 0.5, 0.22, rgb(pool.color), 1400, 0.2, 1, 3).floor = S.floor + 8 * S.U; if (S.time - wetT > 0.16 || S.time < wetT) { wetT = S.time; S.emit('splat', x, { size: 0.35 }); } };
  S.onGooIn = (pool, p, x, vol) => { if (!p.hole) { pool.pour(x + (S.R.next() < 0.5 ? -1 : 1) * (p.prop.w * 0.5 + 6 * S.U), vol); p.prop.wv += 0.2; } else { if (S.R.next() < 0.3) S.fx.part(DROP[S.R.int(2)], x, p.top, S.R.range(-120, 120), -S.R.range(120, 300), 0.45, 0.45, 0.22, rgb(pool.color), 1400, 0.2, 1, 2); } if (S.time - wetT > 0.18 || S.time < wetT) { wetT = S.time; S.emit(p.hole ? 'plop' : 'splat', x, { size: 0.5, water: !!p.hole }); } };

  /* ---- the program ---- */
  function layout() { S.W = VIEW.w; S.H = VIEW.h; S.U = Math.min(S.W, S.H) / 900; S.floor = STAGE.floor * S.H; S.fx.u = S.U; for (const f of friends.values()) f.measure(); }
  /** A cue as the stage wants it: a number where a number should be. null for one it has no use for. */
  const clean = (c, i) => { if (!c || typeof c !== 'object' || !KINDS.has(c.kind)) return null; const q = { ...c, t0: Math.max(0, num(c.t0)), dur: num(c.dur) > 0 ? num(c.dur) : c.poof === 'there' ? 0 : LENGTH[c.kind], n: i }; return q; };
  function reset() {
    S.time = 0; n = 0; next = 0; line = -1; ended = false; wetT = 0; S.R.seed(SEED); S.fx.R.seed(SEED + 1); S.cast.length = 0; S.catchers.length = 0; const F = S.focus; F.o = null; F.until = -1; F.from = 0;
    for (const f of friends.values()) f.clear(); S.fx.clear(); S.goo.clear(); S.turds.clear(); S.things.clear(); S.words.clear(); S.camera.clear();
    pending.length = 0; events.length = 0; NOW.on = true; if (!silent && program) pending.push({ type: 'music', tune: program.music || 'none', x: 0.5 }); start(); for (const f of S.cast) f.geometry(); S.camera.step(0); S.words.step(0); NOW.on = false;
  }
  const start = () => { while (next < cues.length && cues[next].t0 <= S.time + 1e-6) { const c = cues[next++]; if (Number.isFinite(c.line)) line = c.line; try { play(c); } catch (err) { if (count++ < 6) console.error('[stage] a cue could not be played', c.kind, err); } } };
  function play(c) {
    const D = c.dur, k = c.kind;
    if (k === 'wait') return; if (k === 'camera') return S.camera.begin(c, D); if (k === 'card') return S.words.card(c, D); if (k === 'sound') { if (c.name) S.emit('sound', S.W / 2, { name: String(c.name) }); return; }
    if (k === 'prop') {
      const id = c.prop != null ? String(c.prop) : String(c.type || ''), at = c.do === 'vanish' ? null : S.things.list.find((p) => p.id === id && p.on && !p.out), gone = c.do === 'vanish' ? S.things.find(id) : null;
      if (c.do === 'vanish') { if (gone) S.things.vanish(gone); return; }
      if (at && c.do !== 'drop') { if (c.text != null) { at.text = String(c.text); at.textT = 0; at.wv += 3; S.look(at, 1); } else if (typeof c.at === 'number' && Number.isFinite(c.at) && at.state === 'rest' && Math.abs(at.x - c.at * S.W) > 20 * S.U) { at.x = clamp(c.at, 0.03, 0.97) * S.W; at.t = 0; } return; }
      const type = Object.hasOwn(PROPS, c.type) ? c.type : id.replace(/[\s\d]+$/, ''); if (Object.hasOwn(PROPS, type)) S.things.appear(id, type, clamp(num(c.at, 0.5), 0, 1) * S.W, ['appear', 'drop', 'here'].includes(c.do) ? c.do : 'appear', c.text); return;
    }
    const f = S.friendOf(c.who); if (!f || (!f.on && S.cast.length >= STAGE.maxOnStage)) return;
    if (!f.on && k !== 'enter') { if (k === 'exit') return; S.join(f); f.on = true; f.x = S.room(S.W * (S.cast.length % 2 ? 0.5 : 0.3), f, null); f.face = f.x > S.W / 2 ? -1 : 1; f.geometry(); S.fx.burst(PUFF, f.x, S.floor - f.tall * 0.4, 9, 260, 0.5, 0.5, 1.1, 0xf4eee0, 0, 3, 0.8, 30); S.emit('enter', f.x, { who: f.id, from: '' }); }      // nobody told them to come: there they are, in a puff
    begin(f, c, D);
  }
  function sim() {
    n++; S.time = n * STEP; start();
    for (let i = S.cast.length - 1; i >= 0; i--) S.cast[i].step(STEP);
    S.things.step(STEP); S.turds.step(STEP); S.goo.step(STEP); S.fx.step(STEP); S.camera.step(STEP); S.words.step(STEP);
    if (!ended && S.time >= duration - 1e-6) { ended = true; S.emit('end', S.W / 2); }
  }
  function compose(force) {
    figures.length = 0; for (const f of S.cast) if (f.stay !== 'down') figures.push(f.compose()); for (const f of S.cast) if (f.stay === 'down') figures.push(f.compose()); figures.sort(inFront); D.start();      // whoever lies flat lies in front of the others' feet
   
    for (const f of S.cast) { const o = D.add('shadow', f.x, S.floor + 5 * S.U, 0, 0, f.tall / 200 * (f.pose === 'down' || f.pose === 'sleep' ? 1.5 : 1)); o.al = clamp(1 - f.lift / (420 * S.U), 0.12, 0.9) * f.al; o.k *= clamp(1 - f.lift / (1100 * S.U), 0.4, 1); if (f.seat) o.al = 0; }
    S.things.draw(D); S.turds.draw(D); S.things.drawRims(D); D.end(); S.goo.draw(S.cast, force); S.words.compose();
  }

  const stage = {
    /** A new program, or the one that was changed: back to the start. */
    load(p) {
      program = p && typeof p === 'object' ? p : {}; cues = []; const list = Array.isArray(program.cues) ? program.cues : []; for (let i = 0; i < list.length; i++) { const c = clean(list[i], i); if (c) cues.push(c); } cues.sort((a, b) => a.t0 - b.t0 || a.n - b.n);
      duration = num(program.duration); if (!(duration > 0)) { duration = 1; for (const c of cues) duration = Math.max(duration, c.t0 + c.dur + 1); } layout(); reset(); compose(true);
    },
    step(dt = STEP) { events.length = 0; if (pending.length) { for (const e of pending) events.push(e); pending.length = 0; } const k = clamp(Math.round(num(dt, STEP) / STEP), 1, 30); for (let i = 0; i < k; i++) sim(); compose(false); },
    seek(t) { const to = Math.round(clamp(num(t), 0, Math.max(duration, 0)) / STEP); if (to === 0) reset(); else { silent = true; try { if (to < n) reset(); while (n < to) sim(); pending.length = events.length = 0; } finally { silent = false; } } compose(true); },
    /** The frame has another shape: everything is where it would have been. */
    resize() { const t = S.time; if (S.W === VIEW.w && S.H === VIEW.h) return; layout(); silent = true; try { reset(); const to = Math.round(t / STEP); while (n < to) sim(); pending.length = events.length = 0; } finally { silent = false; } compose(true); },
    get time() { return S.time; }, get duration() { return duration; }, get done() { return S.time >= duration - 1e-6; }, get line() { return line; }, events,
    get W() { return S.W; }, get H() { return S.H; }, get theme() { return program && Object.hasOwn(THEMES, program.set) ? program.set : 'bathroom'; }, cam: S.camera.cam,
    items: D.items, get itemN() { return D.n; }, fx: S.fx.out, figures, fluids: S.goo.fluids, bubbles: S.words.bubbles, cards: S.words.cards, signs: S.words.signs, debug: S,
  };
  layout(); S.camera.clear(); compose(true); return stage;
}
