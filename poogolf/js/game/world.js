// Poo Golf: the world. One hole: the golfer, the stroke, where he goes next, the cup, figures, camera, input. The things that move and break
// are in sim.js, the dirt in terrain.js, what only the eye gets in fx.js, the draw list in draw.js. No DOM: runs under node.
import { ANIMALS, FOOD, GOLF, PHYS, TOILETS, VIEW, scoreName } from '../core/catalog.js';
import { Terrain } from './terrain.js';
import { Sim, levelSnapshot, H, TRAY, MAGNET_AT, STAND_MASK, flightOf, sideOf } from './sim.js';
import { Fx, lookOf, POOC } from './fx.js';
import { DrawList } from './draw.js';
import { LAUNCH, speedOf, powerOf, clamp, lerp } from './rules.js';

const DT = 1 / 60;
const SHOW = 1.0, GLIDE = 0.95, DROP_AT = 1.6, PIPE_UP = 430, LAND_T = 0.5, POP_T = 0.35;      // arriving: a look at the cup, the way back to the tee, he drops out of the pipe, he lands; or he only pops up
const FADE = 0.2, GROW = 0.24;            // seconds to vanish, and to appear
const PAUSE = { rest: 0.22, stuck: 0.3, far: 0.75, lost: 0.7, water: 0.75 };      // after the poo has stopped, before anybody moves
const CHEER_AT = 0.45, DIVE_AT = 1.35, HOP = 0.15, IN_AT = 2.25, DONE_AT = 2.6;      // once it is in the cup. HOP: how long the figure crouches before the dive leaves the ground
const SIT = { hop: 0.42, plop: 0.85, end: 1.1 };      // close enough: he hops onto the bowl, goes, and the hole is over
const RELIEF = 0.95;                      // how long the shot's own pose lasts
const WIDE = 1900, WIDE_UP = 1300;        // world units across while he aims, lying down and upright
const PULL = 240;                         // a full pull, in sheet units of pointer movement (and 75 CSS px at least)
const GROUND = 0.68, SKY = 2500, UNDER = 800;      // the ground he stands on is this far down the sheet; and this much is painted above the level and below it

export class World {
  constructor({ level, animal = 'rabbit', seed = 1, resume = null, arrive = 'pipe' } = {}) {
    const L = this.level = level; this.W = L.W; this.H = L.H; this.theme = L.theme; this.seed = seed | 0; this.mode = 'golf'; this.animal = ANIMALS[animal] ? animal : 'rabbit';
    this.terrain = Terrain.fromLevel(L);
    this.fxs = new Fx(this, this.seed); this.fx = this.fxs.out; this.events = this.fxs.events;
    const held = ((resume && resume.held) || []).filter((f) => FOOD[f]).slice(0, TRAY);
    this.sim = new Sim(levelSnapshot(L, this.terrain, { seed: this.seed, held }), this.fxs); this.sim.rest(); this.ghost = null; this.fx.ponds = this.sim.ponds;
    this.list = new DrawList(); this.items = this.list.items; this.itemN = 0;
    this.time = 0; this.phaseT = 0; this.figures = []; this.double = null; this.old = []; this.marks = new Map(); this.pipe = null;
    this.pull = null; this.drag = null; this.keys = {}; this.follow = null; this.user = null; this.camV = { x: 0, y: 0, z: 0 }; this.lastPull = 0; this.move = null; this.hurry = false; this.played = false; this.pooAt = { x: 0, y: 0 };
    const tx = L.tee ? L.tee.x : 300, ty = L.tee ? Math.max(0, L.tee.y - 60) : 0, at0 = (x) => this.terrain.floor(x, ty); this.tee = { x: tx, y: at0(tx) }; this.teeA = Math.atan2(at0(tx + 40) - at0(tx - 40), 80);
    this.state = { phase: 'arrive', n: L.n ?? 0, par: L.par || 3, strokes: Math.max(0, (resume && resume.strokes) | 0), lie: { x: 0, y: 0 }, from: 'tee', cup: { x: L.W - 300, y: this.tee.y }, dist: 0, held: this.sim.held, fed: [], last: null, canGiveUp: false, result: null, done: false, look: false, time: 0, poo: null };
    const at = resume && resume.lie && isFinite(resume.lie.x) && isFinite(resume.lie.y) ? resume.lie : null, home = !at || Math.hypot(at.x - this.tee.x, at.y - this.tee.y) < 2;
    if (home) this.toTee(); else this.setLie(clamp(at.x, 0, this.W), at.y, 'lie');
    this.fig = { id: this.animal, x: this.lie.x, y: this.lie.y, face: 1, pose: 'idle', poseT: 0, pull: 0, aim: 0, pop: 0, mood: 'smug', scale: 1, lookY: 0 };
    this.byPipe = arrive !== 'pop'; if (this.byPipe) this.pipe = { x: this.lie.x, y: this.lie.y - PIPE_UP, t: 0, up: 0 };
    this.sync(); this.fig.face = this.toCup();
    this.cam = { x: L.W / 2, y: L.H / 2, zoom: 1 }; Object.assign(this.cam, this.byPipe ? this.arriveCam(0) : this.aimCam());
    this.debug = this.makeDebug(); this.draw();
  }

  /* ================================================================ time */
  step(dt = DT) {
    this.fxs.begin(); this.time += dt; this.phaseT += dt; this.state.time = this.time;
    this.flow(dt);
    const n = Math.max(1, Math.round(dt / H)); for (let i = 0; i < n; i++) this.sim.step();
    if (this.state.phase === 'flight' && this.sim.outcome) this.strokeOver(this.sim.outcome);
    this.keepFeet(dt); this.fxs.step(dt); this.pose(dt); this.sync(); this.camera(dt); this.draw(); this.fxs.live = false;
  }
  go(phase) { this.state.phase = phase; this.phaseT = 0; }
  emit(type, x, y, p) { this.fxs.emit(type, x, y, p); }

  flow(dt) {
    const st = this.state, t = this.phaseT, f = this.fig;
    switch (st.phase) {
      case 'arrive': this.arriving(t); break;
      case 'pull': { const v = this.pull.on ? this.pull.len / LAUNCH.pull : 0; if (Math.abs(v - this.lastPull) > 0.006) { this.lastPull = v; this.emit('stretch', f.x, f.y - GOLF.butt.up, { pull: v }); } break; }
      case 'poof': this.moving(t); break;
      case 'holed': this.jumpingIn(t); break;
    }
    if (this.pipe && st.phase !== 'arrive') { this.pipe.up += dt; if (this.pipe.up > 0.7) this.pipe = null; }
  }

  /* ---------------------------------------------------------------- where he stands */
  /** on: null for solid ground, { id, mover } for a thing that may move, undefined: look. */
  setLie(x, y, from, on) {
    if (on === undefined) { const r = this.sim.phys.raycast(x, y - 10, x, y + 12, STAND_MASK), u = r && (r.body || r.chain).user; on = u && (u.kind === 'dirt' || u.kind === 'static') ? null : { id: 0, mover: u && u.t === 'mover' ? u.i : -1 }; }
    this.lie = { x, y, on, vy: 0, dx: 0, dy: 0 }; if (on && on.mover >= 0) { const g = this.sim.gadgets[on.mover]; this.lie.dx = x - g.x; this.lie.dy = y - g.y; } this.state.from = from;
  }
  toTee() { this.setLie(this.tee.x, this.tee.y, 'tee', null); }
  /** Somebody standing on a lift goes with it; if what he stood on is gone, he drops. */
  keepFeet(dt) {
    const L = this.lie, ph = this.state.phase; if (!L.on || ph === 'holed' || ph === 'done') return; const ox = L.x, oy = L.y;
    if (L.on.mover >= 0) { const g = this.sim.gadgets[L.on.mover]; L.x = g.x + L.dx; L.y = g.y + L.dy; } else {
      const r = this.sim.phys.raycast(L.x, L.y - 24, L.x, this.H + 200, STAND_MASK), y = r ? r.y : this.H + 999;
      if (y <= L.y + 0.5) { L.y = y; L.vy = 0; } else { L.vy += PHYS.g * dt; L.y = Math.min(y, L.y + L.vy * dt); }
      if (L.y > this.H + 60 || this.sim.pondAt(L.x, L.y - 4)) { this.toTee(); this.fig.x = this.lie.x; this.fig.y = this.lie.y; if (ph === 'aim') { this.emit('pop', this.lie.x, this.lie.y); this.fxs.puff(this.lie.x, this.lie.y); } this.freeCam(); return; }
    }
    if (ph !== 'poof' || ((this.move.stays || this.move.gone) && this.move.sit < 0)) { this.fig.x += L.x - ox; this.fig.y += L.y - oy; }
  }
  toCup() { return this.state.cup.x >= this.lie.x ? 1 : -1; }

  /* ---------------------------------------------------------------- arriving */
  arriving(t) {
    const f = this.fig, L = this.lie;
    if (!this.byPipe) { if (!this.popped) { this.popped = true; this.emit('pop', L.x, L.y); this.fxs.puff(L.x, L.y); } f.pop = clamp(t / GROW, 0, 1); if (t >= POP_T) this.ready(); return; }
    const P = this.pipe; P.t = t; if (t < DROP_AT) return;
    if (!this.dropped) { this.dropped = true; f.pop = 1; this.setPose('drop'); this.emit('arrive', P.x, P.y); this.fxs.pipe(P.x, P.y, Math.PI / 2); }
    const q = t - DROP_AT, y = P.y + 0.5 * PHYS.g * q * q;
    if (y < L.y && !this.landed) { f.x = L.x; f.y = y; return; }
    if (!this.landed) { this.landed = t; f.x = L.x; f.y = L.y; this.setPose('land'); this.emit('land', L.x, L.y); this.fxs.dust(L.x, L.y, 8); this.fxs.shake = 4; }
    if (t - this.landed > LAND_T) this.ready();
  }
  /** He is there: his turn. (`land` plays itself out while he may already aim.) */
  ready() { const f = this.fig, came = this.state.phase === 'arrive'; f.pop = 1; f.x = this.lie.x; f.y = this.lie.y; this.double = null; this.move = null; this.follow = null; this.hurry = false; this.sim.live = false; if (f.pose !== 'land') this.setPose('idle'); this.go('aim');
    if (came && this.state.from === 'lie' && this.sim.close(this.lie.x, this.lie.y)) { this.gimme(); this.move = { wait: 0, stays: true, gone: false, come: false, gimme: true, sit: -1 }; this.go('poof'); } }      // a save from right beside the cup

  /* ---------------------------------------------------------------- a stroke */
  /** The poo leaves. The world is rebuilt from its snapshot first, so this stroke is the one a ghost would play. */
  launch(angle, power, side = sideOf(angle)) {
    const st = this.state, L = this.lie, f = this.fig; this.sim.load(this.sim.save()); st.held = this.sim.held;
    const free = st.fed.includes('nugget'); if (!free) st.strokes++; this.played = true; st.last = null; const s = this.sim.fire({ angle, power, animal: this.animal, fed: st.fed.slice(), x: L.x, y: L.y, side }), b = s.main.b;
    this.freeCam(); this.follow = { x: b.x, y: b.y, z: 0, hold: false }; f.face = -side; f.aim = angle; f.pull = clamp(power, 0, 1); f.pose = 'poop'; f.poseT = 0; this.fxs.fart(b.x, b.y, angle, f.pull, POOC[this.animal]);
    this.go('flight'); this.emit('stroke', b.x, b.y, { n: st.strokes, power: f.pull, animal: this.animal, angle, free }); this.sync();
  }
  /** The poo everybody watches while it is in the air, or null: none, or inside a pipe. */
  flying() {
    if (this.state.phase !== 'flight') return null; const p = this.sim.shot && this.sim.shot.main; if (p && !p.gone) return p.hidden ? null : p;
    let r = null; for (const q of this.sim.poos) if (!q.gone && !q.hidden && q.main) r = q; return r;
  }
  /** The poo has stopped, or is gone: where does he play from next? His place is settled at once (it is what is saved); then he goes there. */
  strokeOver(o) {
    const st = this.state, sim = this.sim, p = o.poo; st.fed = []; if (o.holed) { this.holed(o); return; }
    const out = o.out, oldX = this.lie.x, oldY = this.lie.y, inX = (x) => clamp(x, 0, this.W); let close = false; st.last = out;
    for (const q of sim.shot.ended || []) if (q.end === 'rest' || q.end === 'stuck' || (q.end === 'far' && q.lie)) this.leave(q);
    if (!out || out === 'stuck') { this.setLie(o.end.x, o.end.y, 'lie', o.on); this.emit('rest', o.end.x, o.end.y, { stuck: out === 'stuck' }); close = sim.close(o.end.x, o.end.y); if (close) this.gimme(); } else if (out === 'far') { this.emit('far', inX(o.end.x), o.end.y); this.toTee(); } else if (out === 'lost') this.emit('lost', inX(p.x), Math.min(p.y, this.H));
    if (out && out !== 'stuck') this.setPose('wince'); this.follow = { x: inX(p.x), y: Math.min(p.y, this.H), z: this.cam.zoom, hold: true };
    this.move = { wait: PAUSE[out || 'rest'], stays: Math.hypot(this.lie.x - oldX, this.lie.y - oldY) < 1, gone: false, come: false, gimme: close, sit: -1 }; this.go('poof');
  }
  /** Beside the cup: one more stroke, and that one is in. Counted and settled at once, so a save taken now is right; then he goes and does it. */
  gimme() { const st = this.state; st.strokes++; st.last = null; this.result(st.strokes, false); const r = st.result; r.gimme = true; if (r.strokes <= 1) r.name = scoreName(r.strokes + 9, r.par + 9); }      // (a free stroke and this one: no hole in one)
  /** He is where he goes from: his turn, or he just sits down. */
  arrived() { const m = this.move, f = this.fig; if (!m.gimme) { this.ready(); return; } this.double = null; f.pop = 1; m.sit = this.phaseT; m.x = f.x; m.y = f.y; m.went = false; this.emit('gimme', this.lie.x, this.lie.y); }
  sitting(t) {
    const m = this.move, f = this.fig, c = this.state.cup; if (this.hurry) { this.hurry = false; if (t - m.sit < SIT.plop) { this.phaseT = m.sit + SIT.plop; t = this.phaseT; } }
    const q = t - m.sit, u = clamp(q / SIT.hop, 0, 1), side = m.side || (m.side = c.x >= m.x ? 1 : -1);      // bum first
    f.x = lerp(m.x, c.x - side * GOLF.butt.back, smooth(u)); f.y = lerp(m.y, c.y + GOLF.butt.up - 26, u * u) - Math.sin(u * Math.PI) * Math.max(50, m.y - c.y - 40); f.face = -side; f.aim = side > 0 ? -0.1 : -Math.PI + 0.1;
    if (!m.went) { this.setPose('bend'); f.pull = clamp((q - SIT.hop) / (SIT.plop - SIT.hop), 0, 1) * 0.8; }
    if (q >= SIT.plop && !m.went) { m.went = true; f.pose = 'poop'; f.poseT = 0; const p = this.sim.sit(); this.fxs.fart(p.x, p.y - 10, -Math.PI / 2, 0.3, POOC[this.animal]); }
    if (q >= SIT.end) this.holed({ poo: c });
  }
  /** The old poo stays as a picture. */
  leave(q) {
    const e = q.on && q.on.id ? this.sim.byId.get(q.on.id) : null, b = e && !e.gone && (e.b || e), o = { animal: q.animal, x: q.x, y: q.y, a: q.a, r: q.r, tint: 0, id: 0, dx: 0, dy: 0 };
    if (b) { const dx = q.x - b.x, dy = q.y - b.y, c = Math.cos(b.a), n = Math.sin(b.a); o.id = q.on.id; o.dx = dx * c + dy * n; o.dy = -dx * n + dy * c; o.a -= b.a; }
    this.old.push(o); while (this.old.length > GOLF.keepOld) this.old.shift();
  }
  moving(t) {
    const m = this.move, f = this.fig, L = this.lie; if (m.sit >= 0) { this.sitting(t); return; } if (this.hurry) { this.hurry = false; if (t < m.wait) t = this.phaseT = m.wait; }
    if (t < m.wait) return; if (this.follow) { this.follow = null; this.freeCam(); }
    const q = t - m.wait; if (m.stays) { f.x = L.x; f.y = L.y; if (q > 0.35) this.arrived(); return; }
    if (!m.gone) { m.gone = true; this.emit('poof', f.x, f.y); this.fxs.puff(f.x, f.y); this.double = { ...f }; f.pop = 0; f.x = L.x; f.y = L.y; }
    if (this.double) { this.double.pop = clamp(1 - q / FADE, 0, 1); if (!this.double.pop) this.double = null; }
    if (q > FADE * 0.7) { if (!m.come) { m.come = true; f.face = this.toCup(); this.setPose('idle'); this.emit('pop', L.x, L.y); this.fxs.puff(L.x, L.y); } f.pop = clamp((q - FADE * 0.7) / GROW, 0, 1); if (f.pop >= 1 && q > 0.45) this.arrived(); }
  }

  /* ---------------------------------------------------------------- in the cup */
  holed(o) {
    const st = this.state, p = o.poo, m = st.cup; st.last = null; if (!st.result) this.result(st.strokes, false); const r = st.result;
    this.emit('flag', m.x, m.y); this.fxs.flag(m.x, m.y, this.toCup()); this.emit('holed', p.x, p.y, { strokes: r.strokes, par: r.par, diff: r.diff, name: r.name });
    this.follow = { x: m.x, y: m.y - 40, z: clamp(this.cam.zoom, 0.8, 0.95), hold: true }; this.dive = { gone: false, up: false, in: false, x: 0, y: 0 }; this.setPose('cheer'); this.freeCam(); this.go('holed');
  }
  result(strokes, gaveUp) { const st = this.state; st.result = { strokes, par: st.par, diff: strokes - st.par, name: scoreName(strokes, st.par), gaveUp }; }
  /** Somewhere to stand next to the cup: this side of it if there is ground, or the other; or else in the air over it. */
  beside() {
    const T = this.sim.toilets[this.sim.cup], m = this.state.cup, w = TOILETS[T.t].w / 2 + 62, near = this.lie.x <= T.x ? -1 : 1;
    for (const s of [near, -near]) { const x = T.x + s * w; if (x < 40 || x > this.W - 40 || this.terrain.solid(x, m.y - 30)) continue; const r = this.sim.phys.raycast(x, m.y - 30, x, m.y + 420, STAND_MASK); if (r && !this.terrain.solid(x, r.y - 80) && !this.sim.pondAt(x, r.y - 4)) return { x, y: r.y, face: -s }; }
    return { x: m.x, y: m.y - 150, face: 1 };
  }
  jumpingIn(t) {
    const f = this.fig, D = this.dive, m = this.state.cup, at = CHEER_AT - FADE;
    if (!D.up) {
      if (t < at) return;
      if (!D.gone) { D.gone = true; this.emit('poof', f.x, f.y); this.fxs.puff(f.x, f.y); this.double = { ...f }; f.pop = 0; }
      if (this.double) this.double.pop = clamp(1 - (t - at) / FADE, 0, 1);
      if (t < CHEER_AT) return; this.double = null; const b = this.beside(); D.up = true; f.x = D.x = b.x; f.y = D.y = b.y; f.face = b.face; f.pose = 'cheer'; f.poseT = 0; this.emit('pop', b.x, b.y); this.fxs.puff(b.x, b.y); this.emit('cheer', b.x, b.y);
    }
    f.pop = clamp((t - CHEER_AT) / GROW, 0, 1);
    if (t >= DIVE_AT) {
      if (f.pose !== 'dive') { this.setPose('dive'); this.emit('dive', f.x, f.y); }
      // up and across first, then straight down; the figure turns itself head down on the way
      const u = clamp((t - DIVE_AT - HOP) / (IN_AT - DIVE_AT - HOP), 0, 1), top = Math.min(D.y, m.y) - 130; f.x = lerp(D.x, m.x, smooth(u / 0.6));
      f.y = u < 0.45 ? lerp(D.y, top, Math.sin(u / 0.45 * Math.PI / 2)) : lerp(top, m.y + 26, ((u - 0.45) / 0.55) ** 2); f.pop = clamp((1 - u) / 0.22, 0, 1);
      if (u >= 1 && !D.in) { D.in = true; const T = this.sim.toilets[this.sim.cup]; T.shake = 1; this.emit('flush', m.x, m.y, { toilet: T.i, golfer: true }); this.fxs.splash(T, m.x, m.y + 20, 1); }
    }
    if (t >= DONE_AT) { this.go('done'); this.state.done = true; }
  }
  /** Move on: the hole is over, at a price. */
  giveUp() {
    const st = this.state; if (st.result) return false; this.pull = null; this.result(st.par + GOLF.giveUp + 1, true); this.go('done'); st.done = true; this.sync(); return true;
  }

  /* ---------------------------------------------------------------- what the others read */
  sync() {
    const st = this.state, sim = this.sim, T = sim.toilets[sim.cup], ph = st.phase; if (T) sim.mouthOf(T, st.cup); st.lie.x = this.lie.x; st.lie.y = this.lie.y; st.dist = Math.hypot(st.cup.x - this.lie.x, st.cup.y - this.lie.y); st.held = sim.held;
    const p = this.flying(); st.poo = p ? this.pooAt : null; if (p) { this.pooAt.x = p.b.x; this.pooAt.y = p.b.y; }
    st.canGiveUp = !st.result && st.strokes - st.par >= GOLF.giveUp && (ph === 'aim' || ph === 'pull');
  }
  /** What to save. lie: null at the tee. Food he has eaten for a stroke he has not played is still his. result: set once the hole is over. */
  snapshot() {
    const st = this.state, fed = st.phase === 'aim' || st.phase === 'pull' ? st.fed : [];
    return { lie: st.from === 'tee' ? null : { x: this.lie.x, y: this.lie.y }, from: st.from, strokes: st.strokes, held: [...this.sim.held, ...fed].slice(0, TRAY), result: st.result ? { ...st.result } : null };
  }
  /** Another golfer: at the tee, before the first stroke. */
  setAnimal(id) {
    const st = this.state; if (!ANIMALS[id] || st.strokes || this.played || st.from !== 'tee' || !(st.phase === 'arrive' || st.phase === 'aim')) return false; if (id === this.animal) return true;
    this.animal = id; this.fig.id = id; if (st.phase === 'aim') this.fxs.puff(this.lie.x, this.lie.y); return true;
  }

  /* ================================================================ the pull */
  /** Where the pull is measured from: the middle of him. The poo itself starts at sim.startAt. */
  anchor() { return { x: this.lie.x, y: this.lie.y - GOLF.butt.up }; }
  /** A pull may begin anywhere: it is how far the pointer has moved since then. at: { sx, sy, px }: the pointer on the sheet, in sheet units, and CSS px per sheet unit; without it (tests) the movement is taken in world units, one to one. */
  startPull(x, y, id, at = null) {
    const sheet = !!at && isFinite(at.sx) && isFinite(at.sy), px = sheet && at.px > 0 ? at.px : 1;
    this.pull = { id, sheet, x: sheet ? at.sx : x, y: sheet ? at.sy : y, gain: sheet ? LAUNCH.pull / clamp(75 / px, PULL, 400) : 1, slop: sheet && at.touch ? 12 / px : 0, on: false, moved: 0, dx: 0, dy: 0, len: 0, power: 0, angle: 0, side: this.toCup() }; this.lastPull = 0; this.go('pull');
  }
  aimPull(x, y, at = null) {
    const p = this.pull; if (p.sheet) { if (!at || !isFinite(at.sx) || !isFinite(at.sy)) return; x = at.sx; y = at.sy; }
    const mx = x - p.x, my = y - p.y, dx = mx * p.gain, dy = my * p.gain, raw = Math.hypot(dx, dy); p.moved = Math.max(p.moved, Math.hypot(mx, my));
    p.len = Math.min(raw, LAUNCH.pull); const c = raw > 0.01 ? p.len / raw : 0; p.dx = dx * c; p.dy = dy * c; p.power = powerOf(p.len);
    if (raw > 1) { p.angle = Math.atan2(-dy, -dx); const k = Math.cos(p.angle); if (Math.abs(k) > 0.05 || !p.on) p.side = k < 0 ? -1 : 1; }      // near straight up he does not keep turning about
    if (!p.on && p.len > 14 && p.moved >= p.slop) { p.on = true; this.freeCam(); }          // now it is a pull and not a tap: the view comes back to him
  }
  letGo() {
    const p = this.pull; this.pull = null; if (!p.on || p.len < LAUNCH.dead) { this.cancelled(); return; }
    this.marks.set(this.markKey(), { dx: p.dx, dy: p.dy }); this.launch(p.angle, p.power, p.side);
  }
  cancelled() { this.pull = null; this.go('aim'); if (this.fig.pose === 'bend') this.setPose('idle'); }
  markKey() { return this.state.from === 'tee' ? 'tee' : `${Math.round(this.lie.x)},${Math.round(this.lie.y)}`; }
  /** Where the last stroke from this very spot was pulled to (world units), or null. Pull there again and it is the same stroke. */
  get mark() { const m = this.marks.get(this.markKey()), a = this.anchor(); return m ? { x: a.x + m.dx, y: a.y + m.dy } : null; }
  /** The pull as a thin string from him to a small knob, and the light cross of the last one. */
  drawPull() {
    const ph = this.state.phase; if (ph !== 'aim' && ph !== 'pull') return; const k = 1 / Math.max(0.6, this.cam.zoom), up = tall(), m = this.mark, p = this.pull;
    if (m) { const r = (up ? 18 : 14) * k, w = (up ? 3.4 : 3) * k, e = (up ? 2 : 1.4) * k; for (let i = 0; i < 4; i++) { const h = i % 2 ? 0 : r, v = r - h, dark = i < 2, b = this.fxs.band(m.x - h, m.y - v, m.x + h, m.y + v, dark ? w + 2 * e : w, dark ? 0x2f1730 : 0xffffff, 2); b.al = dark ? 0.22 : 0.45; b.under = true; } }
    if (p && p.on && p.len >= LAUNCH.dead) { const a = this.anchor(), x = a.x + p.dx, y = a.y + p.dy, b = this.fxs.band(a.x, a.y, x, y, 4 * k, 0xfff2e4, 2); b.al = 0.4; const o = this.list.add('drop.0', x, y, 0, 2, 0.9 * k); o.tint = 0xf0227a; }
  }
  /** The dots: the first three quarters of a second, flown step by step just as the simulation will fly it. */
  preview() {
    const D = this.fx.dots; D.n = 0; const p = this.pull; if (!p || !p.on || p.len < LAUNCH.dead) return;
    const sim = this.sim, fed = this.state.fed, F = flightOf(this.animal, fed), v = speedOf(p.power) * F.fast, s = sim.startAt(this.lie.x, this.lie.y, p.side, F.r), b = this.probe || (this.probe = { x: 0, y: 0, vx: 0, vy: 0 }), off = (this.time * 0.9 % 1) * 0.036, mag = fed.filter((f) => f === 'magnet').length, blow = fed.includes('nut') ? 0.5 : 1;
    b.x = s.x; b.y = s.y; b.vx = Math.cos(p.angle) * v; b.vy = Math.sin(p.angle) * v;
    for (let k = 0, i = 0; i < 20; k++) {
      const t = k * H, next = 0.03 + i * 0.036 + off, x = b.x, y = b.y; if (mag && t > MAGNET_AT) sim.magnet(b, H, mag); sim.fanOn(b, H, blow, true); b.vy += PHYS.g * F.light * H; b.x += b.vx * H; b.y += b.vy * H;
      if (next >= t + H) continue; const u = (next - t) / H, dx = x + (b.x - x) * u, dy = y + (b.y - y) * u; if (this.terrain.solid(dx, dy)) break; D.xy[i * 2] = dx; D.xy[i * 2 + 1] = dy; D.n = ++i;
    }
  }

  /* ================================================================ input */
  pointer(kind, x, y, info = {}) {
    const st = this.state, id = info.id ?? 0, left = !info.button, sheet = isFinite(info.sx) && isFinite(info.sy), px = info.touch ? info.px : 0, slop = px > 0 ? Math.max(8, 12 / px) : 8;      // a finger trembles: 12 CSS px are still a tap
    if (!isFinite(x) || !isFinite(y)) return;
    if (kind === 'down') {
      if (this.pull || this.drag) return;
      if (left && st.phase === 'aim') { this.startPull(x, y, id, info); return; }
      this.drag = { id, x, y, sx: info.sx, sy: info.sy, moved: 0, slop, left };
    } else if (kind === 'move') {
      if (this.pull && this.pull.id === id) { this.aimPull(x, y, info); return; }
      const d = this.drag; if (!d || d.id !== id) return; const z = this.cam.zoom, dx = sheet ? (d.sx - info.sx) / z : d.x - x, dy = sheet ? (d.sy - info.sy) / z : d.y - y; d.moved += Math.hypot(dx, dy) * z; d.sx = info.sx; d.sy = info.sy; d.x = x; d.y = y;
      if (d.moved > d.slop) { const cx = this.cam.x, cy = this.cam.y; this.pan(dx, dy); d.x += this.cam.x - cx; d.y += this.cam.y - cy; }      // the same spot under the finger, now that the view has moved
    } else {
      if (this.pull && this.pull.id === id) { if (kind === 'cancel') this.cancelled(); else { this.aimPull(x, y, info); this.letGo(); } return; }
      const d = this.drag; if (d && d.id === id) { this.drag = null; if (kind === 'up' && d.left && d.moved <= d.slop) this.skip(); }
    }
  }
  /** A tap or Space: no waiting for the way in, or for him to go to his poo. In the air it does nothing. */
  skip() {
    const st = this.state;
    if (st.phase === 'arrive') { if (this.byPipe && !this.dropped) { this.dropped = true; this.emit('arrive', this.pipe.x, this.pipe.y); } this.ready(); return true; }
    if (st.phase === 'poof') { this.hurry = true; return true; } return false;
  }
  /** Is somebody really pulling? Then the view is not theirs to move. */
  busy() { return !!this.pull && this.pull.on; }
  takeCam() { if (!this.user) this.user = { x: this.cam.x, y: this.cam.y, zoom: this.cam.zoom }; }
  /** The view is the game's again. */
  freeCam() { this.user = null; this.state.look = false; }
  /** Move the view by hand (world units). It stays there until the next pull or stroke, or until he goes somewhere. */
  pan(dx, dy) {
    if (this.busy() || this.state.phase === 'arrive' || !isFinite(dx + dy)) return; this.takeCam(); const u = this.user, c = this.cam; if (this.state.look) { u.x = c.x; u.y = c.y; }
    u.x += dx; u.y += dy; this.clampCam(u); c.x = u.x; c.y = u.y; this.camV.x = this.camV.y = 0; if (!this.state.look) this.camV.z = 0;
  }
  /** The whole hole in view, or back to the game's own view. */
  look(on = !this.state.look) {
    const st = this.state; if (this.busy()) return st.look; if (on && st.phase === 'arrive') this.skip();
    if (!on) { if (st.look) this.freeCam(); } else { st.look = true; this.user = this.overview(); } return st.look;
  }
  overview() { const z = this.minZoom(), h = VIEW.h / z; return this.clampCam({ x: this.W / 2, y: this.H + (tall() ? h * (1 - GROUND) : 0) - h / 2, zoom: z }); }
  /** The sheet has another shape (somebody turned the phone): what was being pulled or dragged is off, and the view is where it belongs at once. */
  resize() {
    if (this.pull) this.cancelled(); this.drag = null; const st = this.state, c = this.cam;
    if (st.look) this.user = this.overview(); if (this.user) Object.assign(c, this.clampCam(this.user)); else if (st.phase === 'arrive') Object.assign(c, this.byPipe ? this.arriveCam(this.phaseT) : this.aimCam()); else if (this.follow) this.clampCam(c); else Object.assign(c, this.aimCam());
    this.camV.x = this.camV.y = this.camV.z = 0;
  }
  wheel(deltaY, x, y) { if (this.busy() || !isFinite(deltaY)) return; this.zoomBy(Math.exp(-clamp(deltaY, -400, 400) * 0.0014), x, y); }
  zoomBy(k, x = this.cam.x, y = this.cam.y) {
    if (this.state.phase === 'arrive') return; this.takeCam(); const u = this.user, z0 = this.cam.zoom, z = clamp((this.state.look ? z0 : u.zoom) * k, this.minZoom(), 1.6); if (z > this.minZoom() * 1.25) this.state.look = false; u.x = x + (this.cam.x - x) * z0 / z; u.y = y + (this.cam.y - y) * z0 / z; u.zoom = z; this.clampCam(u);
    this.cam.x = u.x; this.cam.y = u.y; this.cam.zoom = z; this.camV.x = this.camV.y = this.camV.z = 0;
  }
  key(code, down) {
    if (!down) { this.keys[code] = false; return; } const again = this.keys[code]; this.keys[code] = true; if (again) return;
    if (code === 'Space') this.skip(); else if (/^Digit[1-3]$/.test(code)) this.useFood(+code[5] - 1); else if (code === 'KeyV') this.look();
  }
  /** Feed him what lies in this place of the tray: up to two before a stroke. */
  useFood(slot) {
    const st = this.state, tray = this.sim.held, id = tray[slot]; if (st.phase !== 'aim' || !id || st.fed.length >= 2) return false;
    tray.splice(slot, 1); st.fed.push(id); this.fig.pose = 'eat'; this.fig.poseT = 0; const x = this.lie.x, y = this.lie.y - 110, l = lookOf([id]); this.emit('gulp', x, y, { id }); if (l) this.fxs.burst(['puff.0', 'puff.1'], x, y, 7, 130, 0.6, 0.3, 1, l.trail, -60, 2, 0.8); return true;
  }

  /* ================================================================ figures */
  setPose(p) { if (this.fig.pose !== p) { this.fig.pose = p; this.fig.poseT = 0; } }
  pose(dt) {
    const f = this.fig, st = this.state, p = this.pull, F = this.figures; f.poseT += dt; F.length = 0;
    if (st.phase === 'aim') { if ((f.pose === 'land' && f.poseT > 0.9) || (f.pose === 'eat' && f.poseT > 1.35)) this.setPose('idle'); f.face = this.toCup(); f.pull = 0; } else if (st.phase === 'pull') { if (p.on) { this.setPose('bend'); f.face = -p.side; f.aim = p.angle; f.pull = clamp(p.len / LAUNCH.pull, 0, 1); } } else if (st.phase === 'flight') {
      if (f.pose === 'poop' && f.poseT > RELIEF) this.setPose('watch'); const q = this.sim.shot && this.sim.shot.main;
      if (f.pose === 'watch' && q) { const x = q.gone ? q.x : q.b.x, y = q.gone ? q.y : q.b.y; if (Math.abs(x - f.x) > 30) f.face = x > f.x ? 1 : -1; f.lookY = clamp((f.y - 100 - y) / Math.max(200, Math.abs(x - f.x)), -1, 1); }
    }
    f.mood = st.phase === 'pull' ? 'angry' : 'smug'; if (this.double) this.double.poseT += dt;
    if (st.phase !== 'done' && (f.pop > 0 || st.phase === 'poof')) F.push(f); if (this.double) F.push(this.double);
  }

  /* ================================================================ the camera */
  minZoom() { return Math.min(1, VIEW.w / this.W, tall() ? 1 : VIEW.h / this.H); }
  /** Sideways it stays in the hole. Up there is sky for ever, and below the hole there is dirt. */
  clampCam(c) {
    c.zoom = clamp(c.zoom, this.minZoom(), 1.6); const w = VIEW.w / 2 / c.zoom, h = VIEW.h / 2 / c.zoom;
    c.x = this.W <= w * 2 ? this.W / 2 : clamp(c.x, w, this.W - w);
    const under = h * 2 * (1 - GROUND), hi = this.H + (h * 2 > this.H + SKY + UNDER ? under : Math.min(under, UNDER)) - h; c.y = clamp(c.y, Math.min(hi, h - SKY), hi); return c;
  }
  /** Him about a third of the way in, on the side away from the cup; his feet GROUND of the way down. */
  aimCam() { const L = this.lie, z = VIEW.w / (tall() ? WIDE_UP : WIDE), w = VIEW.w / z, h = VIEW.h / z; return this.clampCam({ x: L.x + this.toCup() * w / 6, y: L.y + h * (0.5 - GROUND), zoom: z }); }
  arriveCam(t) {
    const m = this.state.cup, a = this.clampCam({ x: m.x, y: m.y - 60, zoom: tall() ? 0.62 : 0.8 }), b = this.aimCam(), k = smooth((t - SHOW) / GLIDE); return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), zoom: lerp(a.zoom, b.zoom, k) };
  }
  camera(dt) {
    const st = this.state, c = this.cam, ph = st.phase; let w = 5.5, t;
    if (ph === 'arrive' && this.byPipe) { Object.assign(c, this.arriveCam(this.phaseT)); return; }
    const busy = this.busy(), pan = 1100 * dt / c.zoom, kx = (this.keys.ArrowRight ? 1 : 0) - (this.keys.ArrowLeft ? 1 : 0), ky = (this.keys.ArrowDown ? 1 : 0) - (this.keys.ArrowUp ? 1 : 0), kz = (this.keys.Equal ? 1 : 0) - (this.keys.Minus ? 1 : 0);
    if (kx || ky) this.pan(kx * pan, ky * pan); if (kz && !busy) this.zoomBy(Math.exp(kz * dt * 1.6));
    if (this.user) { t = this.user; w = st.look ? 7 : 14; } else if (this.follow) {
      const F = this.follow; let p = null; if (!F.hold) { p = this.sim.shot && this.sim.shot.main; if (p && (p.gone || p.hidden)) p = null; if (!p) for (const q of this.sim.poos) if (!q.gone && !q.hidden && q.main) p = q; }
      if (p) { const v = Math.hypot(p.b.vx, p.b.vy), z = VIEW.w / (tall() ? WIDE_UP : WIDE); F.x = clamp(p.b.x + clamp(p.b.vx * 0.22, -330, 330), -50, this.W + 50); F.y = p.b.y + clamp(p.b.vy * 0.12, -120, 200); F.z = clamp(z * (1.06 - v / 5800), 0.45, 0.9); }
      w = 6.5; t = this.clampCam({ x: F.x, y: F.y + 40, zoom: F.z || c.zoom });
    } else { t = this.aimCam(); if (busy) { const L = this.lie, k = 1 - 0.06 * this.pull.power; t.x = L.x + (t.x - L.x) / k; t.y = L.y + (t.y - L.y) / k; t.zoom *= k; this.clampCam(t); } }      // a strong pull: a little more to see
    const V = this.camV, n = 2, h = dt / n;
    for (let i = 0; i < n; i++) { V.x += ((t.x - c.x) * w * w - 2 * w * V.x) * h; V.y += ((t.y - c.y) * w * w - 2 * w * V.y) * h; V.z += ((t.zoom - c.zoom) * w * w * 0.4 - 2 * w * 0.632 * V.z) * h; c.x += V.x * h; c.y += V.y * h; c.zoom += V.z * h; }
    this.clampCam(c); if (this.fxs.shake) { c.x += Math.sin(this.time * 91) * this.fxs.shake * 0.7; c.y += Math.sin(this.time * 113) * this.fxs.shake; }
  }

  /* ================================================================ the picture */
  draw() {
    const D = this.list, fx = this.fxs, sim = this.sim, P = this.pipe; D.start(); fx.bandsStart();
    D.add('golf.tee', this.tee.x, this.tee.y, this.teeA, 1);
    { let k = 0; for (const o of this.old) if (D.old(sim, o)) this.old[k++] = o; this.old.length = k; }
    D.scene(sim, fx, this.time);
    if (P) { const u = P.up / 0.7, o = D.add('golf.pipe', P.x, P.y - 420 * u * u - 300 * (1 - smooth(P.t * 2)), 0, 3); o.al = clamp((1 - u) * 2, 0, 1); }
    this.drawPull(); D.end(); this.itemN = D.n; this.preview(); fx.bandsEnd();
  }

  /* ================================================================ for tests and the course solver */
  makeDebug() {
    const W = this, going = () => { const p = W.state.phase; return p === 'flight' || p === 'poof' || p === 'holed' || p === 'arrive'; };
    return {
      log: [],
      /** As if dragged and let go. Whatever was going on is finished first. False when the hole is over. */
      fire(angle, power, o = {}) { if (W.state.phase === 'arrive') W.skip(); if (W.state.phase === 'pull') W.cancelled(); if (going()) W.debug.run(30); if (W.state.phase !== 'aim') return false; if (o.food && o.food.length) W.state.fed = o.food.slice(0, 2); W.launch(angle, power); return true; },
      /** Step until he can play again or the hole is over (or the time is up). The events of all those steps are left in debug.log. */
      run(seconds = 25) { const n = Math.round(seconds * 60), log = W.debug.log = []; let i = 0; for (; i < n && going(); i++) { W.step(DT); for (const e of W.events) log.push(e); } return { settled: !going(), time: i / 60 }; },
      simulate(angle, power, o) { return W.trial(angle, power, o || {}); },
      place(x, y) { if (W.state.result) return false; W.pull = null; W.setLie(x, y, 'lie'); W.pipe = null; W.freeCam(); W.fig.pose = 'idle'; W.go('aim'); W.ready(); W.sync(); return true; },
      give(food) { if (W.sim.held.length < TRAY && FOOD[food]) W.sim.held.push(food); return W.sim.held.length; },
      skip: () => { W.skip(); return W.state.phase; }, bodies: () => W.sim.phys.bodies, toilets: () => W.sim.toilets, blocks: () => W.sim.blocks, critters: () => W.sim.critters, foods: () => W.sim.foods, sim: () => W.sim, speedOf,
      /** How far to pull for a power (the first LAUNCH.dead units do nothing). */
      pullFor: (power) => LAUNCH.dead + (LAUNCH.pull - LAUNCH.dead) * power,
    };
  }
  /** Try a stroke on the ghost. Nothing of the played world is touched. */
  trial(angle, power, o) {
    const snap = this.sim.save(); if (this.ghost) this.ghost.load(snap); else this.ghost = new Sim(snap); const g = this.ghost, at = o.from || this.lie, t0 = g.t;
    g.fire({ angle, power, animal: ANIMALS[o.animal] ? o.animal : this.animal, fed: o.food && o.food.length ? o.food.slice(0, 2) : this.state.fed, x: at.x, y: at.y, side: o.side });
    const max = (GOLF.flightMax + 4) * PHYS.hz; let i = 0; while (!g.outcome && i++ < max) g.step();
    const r = g.outcome || { holed: false, out: 'stuck', end: { x: at.x, y: at.y } }, back = r.out === 'far' ? this.tee : r.out === 'water' || r.out === 'lost' ? at : r.end;
    const gimme = !r.holed && (!r.out || r.out === 'stuck') && g.close(r.end.x, r.end.y), holed = r.holed || gimme, fed = g.shot.fed;      // strokes: what it adds to the card
    return { end: { x: r.end.x, y: r.end.y }, holed, gimme, strokes: (fed.includes('nugget') ? 0 : 1) + (gimme ? 1 : 0), out: r.out, time: g.t - t0, bounces: g.shot.bounces, next: holed ? null : { x: back.x, y: back.y } };
  }
}
const tall = () => VIEW.h > VIEW.w;      // the sheet stands upright
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
