// The friends: where each one is, what they are doing, and what they do about what the others do. The figure module does the acting; this
// says which pose, for how long, facing where. One friend has at once: a way to go (motion), one thing they do (task), something they
// say (talk), and what happened to them (react), so four cues on the same friend all find a place.
// Lengths are in units of the 900-wide frame times S.U; `lift` is height over the floor.
import { ANIMALS, ACTS, STAGE, POOPS } from '../core/catalog.js';
import { clamp, num, mix, ease, easeOut, rgb, shade, pooOf, DROP, PUFF, SPARK } from './parts.js';
import { ACT_FX, actFx } from './acts.js';
import { POOP } from './pooping.js';

const G = 1750;
// how big each one's head is, in their own heights (js/figure/cast.js)
const HEAD = { rabbit: 0.27, wombat: 0.29, cow: 0.24, bird: 0.27, hippo: 0.26, penguin: 0.25, goose: 0.17, elephant: 0.24 };
// where things are on somebody when the figure module cannot say: [forward, up] in their own heights, by pose
const STAND = { head: [0.05, 0.76], eyes: [0.1, 0.79], mouth: [0.13, 0.68], top: [0.03, 1], butt: [-0.15, 0.3], hand: [0.27, 0.44], feet: [0, 0] };
const LOW = { head: [0.08, 0.52], eyes: [0.13, 0.55], mouth: [0.16, 0.45], top: [0.06, 0.76], butt: [-0.2, 0.15], hand: [0.25, 0.3], feet: [0, 0] };
const FLOOR = { head: [0.04, 0.5], eyes: [0.09, 0.53], mouth: [0.12, 0.43], top: [0.02, 0.74], butt: [-0.05, 0.03], hand: [0.25, 0.24], feet: [0.2, 0] };
const FLAT = { head: [-0.4, 0.16], eyes: [-0.4, 0.22], mouth: [-0.34, 0.2], top: [-0.4, 0.34], butt: [0.02, 0.05], hand: [-0.1, 0.06], feet: [0.4, 0.05] };
const GUESS = { squat: LOW, push: LOW, strain: LOW, land: LOW, sit: FLOOR, sleep: FLAT, down: FLAT, slip: FLAT };
const STRIDE0 = { walk: 210, run: 420, sneak: 120, hop: 260, waddle: 130 };      // used until the figure module exports its own
const MOOD = { laugh: 'happy', cry: 'sad', gasp: 'scared', cheer: 'happy', wince: 'gross', tremble: 'scared', angry: 'angry', love: 'happy', flex: 'smug', fart: 'smug', bigfart: 'smug', dance: 'happy', twerk: 'smug', wiggle: 'happy', moonwalk: 'smug', worm: 'happy', hide: 'scared', wave: 'happy', bow: 'smug', jump: 'happy', wake: 'scared', sniff: '' };
const TALK = { say: 'talk', shout: 'shout', whisper: 'whisper', think: 'thinking', sing: 'talk' };
const DEEP = 1.5;      // through the floor: all of him, ears and lifted arms too, in his own heights; `clip` hides what is below the line
const PACE = { walk: 0.25, run: 0.345, sneak: 0.242, hop: 0.412, waddle: 0.142 };      // from one foot down to the next, in their own heights (the figure module's walk cycles)
const SITTING = new Set(['laugh', 'cry', 'gasp', 'wince', 'nod', 'shake', 'tremble', 'think', 'sniff', 'strain', 'fart', 'love', 'angry']);      // what can be done without getting up
const LYING = new Set(['down', 'sleep']);

export class Friend {
  constructor(S, id) {
    this.S = S; this.id = id; this.isFriend = true; this.hr = 1; this.tall = 1; this.scale = 1; this.color = pooOf(id); this.spots = new Map();
    this.fig = { id, x: 0, y: 0, face: 1, turn: 0.35, pose: 'idle', poseT: 0, mood: '', scale: 1, look: 0, lookY: 0, talk: 0, layer: 1, al: 1, holding: '', mess: 0, messColor: this.color, squash: 0, lean: 0, clip: 0, seat: 0, lift: true };
    this.clear();
  }
  clear() {
    const f = this.fig; this.on = false; this.x = 0; this.vx = 0; this.lift = 0; this.fallV = 0; this.face = 1; this.turn = 0.35; this.turnTo = null; this.locked = false; this.pose = 'idle'; this.poseT = 0; this.mood = ''; this.moodT = 0; this.look = 0; this.lookY = 0; this.gaze = null;
    this.motion = null; this.task = null; this.talk = null; this.react = null; this.later = []; this.stay = ''; this.seat = null; this.held = null; this.grow = 1; this.mess = 0; this.messT = 0; this.messColor = null; this.goo = 0; this.gooOf = null; this.shake = 0; this.squash = 0; this.sv = 0; this.lean = 0; this.swing = 0; this.layer = 1; this.al = 1; this.clip = 0; this.born = 0; this.slow = 0.2; this.glanceT = 1; this.glance = null; this.sayN = 0; this.splatT = 0; this.stepN = 0; this.trod = null; this.push = 0; this.rising = 0; this.riseRate = 1; this.gx = 0; this.hot = 0; this.ownLift = false; this.perch = false; this.seatK = 0;
    f.talk = 0; this.hx = this.hy = 0; this.bx = this.by = 0; this.br = this.bh = 1; this.floor = 0; this.tallNow = 0;
  }
  /** VIEW or the figure module changed: how tall they are, and what `scale` that is. */
  measure() {
    const S = this.S, size = num(ANIMALS[this.id].size, 1); this.tall = STAGE.figure * Math.min(S.W, S.H) * size; this.hr = this.tall * (HEAD[this.id] || 0.25); this.spots.clear();
    this.scale = size * S.U; if (!S.point) return; const q = this.ask({ ...this.fig, pose: 'idle', poseT: 1, turn: 0.35, x: 0, y: 0, face: 1, scale: 1 }, 'top'); if (q && -q.y > 20) this.scale = S.U; this.half = 0;      // the figure module counts their own size itself: 1 is right on a 900-wide frame
  }
  /** how far they reach to one side, standing: two friends' halves apart, they touch and neither hides the other */
  wide() { return this.half || (this.half = clamp(Math.max(Math.abs(this.part('butt', 'idle')[0]), Math.abs(this.part('hand', 'idle')[0]) * 0.9), this.tall * 0.22, this.tall * 0.5)); }
  ask(fig, name) { let q = null; try { q = this.S.point ? this.S.point(fig, name) : null; } catch { q = null; } return q && Number.isFinite(q.x) && Number.isFinite(q.y) ? q : null; }
  /** Where a part of them is in a pose, in the film's own reckoning: the same whether or not anything was drawn. [forward, up], units */
  part(name, pose = this.pose) {
    if (pose === 'strain' && this.perch) pose = 'sit';
    const key = pose + '.' + name; let v = this.spots.get(key); if (v) return v; const g = (GUESS[pose] || STAND)[name] || STAND.head; v = [g[0] * this.tall, g[1] * this.tall];
    const q = this.ask({ id: this.id, x: 0, y: 0, face: 1, turn: 0, pose, poseT: 0.5, mood: '', scale: this.scale, look: 0, lookY: 0, talk: 0, layer: 1, al: 1, holding: '', mess: 0 }, name); if (q && Math.abs(q.x) < this.tall * 1.6 && -q.y > -this.tall * 0.4 && -q.y < this.tall * 1.8) v = [q.x, -q.y];
    this.spots.set(key, v); return v;
  }
  spotX(name) { return this.x + this.part(name)[0] * this.face * (1 - 0.75 * Math.abs(this.turn)); }
  spotY(name) { return this.S.floor - this.lift - this.part(name)[1]; }
  geometry() {
    const S = this.S; this.hx = this.spotX('head'); this.hy = this.spotY('head'); this.tallNow = this.part('top')[1]; const up = this.S.floor - this.lift - this.hy; this.bx = this.x; this.bh = Math.max(this.tall * 0.14, (up - this.hr * 0.5) * 0.5); this.br = this.tall * 0.2; this.by = S.floor - this.lift - this.bh; this.floor = S.floor - this.lift;
  }
  faceTo(x) { if (Math.abs(x - this.x) > 4 * this.S.U) this.face = x < this.x ? -1 : 1; }
  nudge(dx) { this.push += dx; }
  busy() { return !!(this.task || this.motion || this.stay === 'sleep' || this.stay === 'down' || this.stay === 'hide'); }
  /** Something happened to them: a pose for a while. rank 2: over whatever they were doing. */
  feel(pose, dur, rank, mood, hop = 0) { if (this.react && this.react.rank > rank) return; if (this.stay === 'sleep' && rank < 3) return; this.react = { pose, t: 0, dur, rank, hop: hop * this.S.U, fresh: true }; if (mood != null) { this.mood = mood; this.moodT = dur + 1.6; } }
  soon(delay, pose, dur, mood, hop, at) { if (this.later.length < 6) this.later.push({ t: delay, pose, dur, mood, hop: hop || 0, at }); }

  /* ------------------------------------------------------------------ cues */
  /** Before anything new with the body: get up, get off, put an end to what was going on. -> seconds that takes */
  ready(c, D, keepSeat) {
    this.endTask(); this.react = null; this.gaze = null; this.later.length = 0; let pre = 0;
    if (LYING.has(this.stay) || (this.stay === 'sit' && !this.seat && !keepSeat)) { pre = Math.min(0.45, D * 0.3); this.rising = this.S.time + pre; this.riseRate = 0.62 / Math.max(0.1, pre); }
    if (!(keepSeat && this.stay === 'sit')) this.stay = ''; if (this.seat && !keepSeat) { const p = this.seat; this.leaveSeat(); if (p.on && c.kind !== 'go' && c.kind !== 'exit') this.offSeat(p); } return pre;
  }
  /** down on the floor beside it, not standing in the bowl */
  offSeat(p) {
    const S = this.S, gap = p.w * 0.5 + this.wide() * 0.95, m = this.wide() * 1.1, try1 = p.x + this.face * gap, x = try1 > m && try1 < S.W - m ? try1 : p.x - this.face * gap; this.motion = { kind: 'slide', x0: this.x, x1: clamp(x, m, S.W - m), t0: S.time, dur: 0.34 }; this.sv += 3;
  }
  leaveSeat() { const p = this.seat; if (p && p.sitter === this) p.sitter = null; this.seat = null; if (this.stay === 'sit') this.stay = ''; }
  endTask() { const T = this.task; if (!T) return; this.task = null; const k = DO[T.kind]; if (k && k.end) k.end(this, T, this.S); this.shake = 0; this.swing = 0; this.lean = 0; this.layer = 1; if (T.stays) this.stay = T.stays; }
  start(kind, c, t0, D, data) { this.endTask(); this.task = { kind, c, t0, D: Math.max(0.12, D), p: -1, t: 0, ...data }; return this.task; }
  /** Over to x on foot before the thing itself. -> seconds it takes */
  approach(x, t0, D, gait = 'walk') {
    const S = this.S, d = Math.abs(x - this.x); if (d < 7 * S.U) { this.motion = null; return 0; } const dur = Math.min(D * 0.45, Math.max(0.16, d / (S.W / 2.4))); this.motion = this.way(this.x, x, t0, dur, d / dur > 330 * S.U ? 'run' : gait); return dur;
  }
  way(x0, x1, t0, dur, gait) { return { kind: 'ground', x0, x1, t0, dur: Math.max(0.05, dur), gait: STRIDE0[gait] ? gait : 'walk', out: false, seen: false }; }
  /** Where to stand to do something to that. */
  beside(o, gap) { const S = this.S, side = this.x < o.x ? -1 : 1; let x = o.x + side * gap; if (x < gap * 0.5 || x > S.W - gap * 0.5) x = o.x - side * gap; return x; }
  gapTo(o) { return o.isFriend ? this.wide() + o.wide() : o.w * 0.5 + this.tall * 0.22; }

  enter(c, D) {
    const S = this.S, x1 = S.room(clamp(num(c.to, 0.5), 0, 1) * S.W, this, null), e = String(c.from || 'left'), t0 = c.t0, high = S.floor + this.tall * 1.1, was = this.on; if (!was) { this.on = true; this.x = x1; S.join(this); } this.ready(c, D); S.emit('enter', x1, { who: this.id, from: e }); this.locked = false; this.turnTo = null;
    if (was) { this.motion = this.way(this.x, x1, t0, D, c.gait); return; }
    if (c.poof) {      // 'puff': out of thin air. 'there': he simply stands there
      this.face = x1 > S.W / 2 ? -1 : 1; if (c.poof === 'puff') { this.grow = 0.15; this.motion = { kind: 'poof', x0: x1, x1, t0, dur: Math.max(0.12, D) }; this.poof(); S.look(this, 0.6); } return;
    }
    if (e.startsWith('top')) { const from = e === 'top left' ? Math.min(x1, S.W * 0.02) : e === 'top right' ? Math.max(x1, S.W * 0.98) : x1; this.motion = { kind: 'drop', x0: from, x1, t0, dur: D, fall: Math.min(D * 0.7, 0.8), high }; this.x = from; this.lift = high; this.face = from > x1 ? -1 : from < x1 ? 1 : x1 > S.W / 2 ? -1 : 1; }
    else if (e === 'bottom') { this.motion = { kind: 'rise', x0: x1, x1, t0, dur: Math.max(0.2, D * 0.8), deep: this.tall * DEEP }; this.lift = -this.tall * DEEP; this.clip = S.floor + 8 * S.U; this.face = x1 > S.W / 2 ? -1 : 1; }
    else { const from = e === 'right' ? S.W + this.tall * 0.55 : -this.tall * 0.55; this.x = from; this.motion = this.way(from, x1, t0, D, c.gait); this.face = from > x1 ? -1 : 1; }
    S.look(this, D + 0.5);
  }
  poof() { const S = this.S, U = S.U; this.sv += 5; S.fx.burst(PUFF, this.x, S.floor - this.lift - this.tall * 0.45, 14, 430, 0.6, 0.6, 1.35, 0, -40, 3.2, 1, 50); S.emit('poof', this.x, { who: this.id }); }
  exit(c, D) {
    const S = this.S, e = String(c.to || 'left'), pre = this.ready(c, D), t0 = c.t0 + pre; D -= pre; this.locked = false; this.turnTo = null; S.look(this, D);
    if (c.poof) { this.motion = { kind: 'poof', x0: this.x, x1: this.x, t0, dur: Math.max(0.05, D), out: true }; this.poof(); return; }
    if (e.startsWith('top')) this.motion = { kind: 'up', x0: this.x, x1: e === 'top left' ? this.x - S.W * 0.25 : e === 'top right' ? this.x + S.W * 0.25 : this.x, t0, dur: D, high: S.floor + this.tall * 1.2, out: true };
    else if (e === 'bottom') this.motion = { kind: 'sink', x0: this.x, x1: this.x, t0, dur: D, deep: this.tall * DEEP, out: true };
    else { this.motion = this.way(this.x, e === 'right' ? S.W + this.tall * 0.6 : -this.tall * 0.6, t0, D, c.gait); this.motion.out = true; }
  }
  go(c, D) {
    const S = this.S, pre = this.ready(c, D); let x = this.x; const to = c.to, o = S.target(to); this.locked = false; this.turnTo = null;
    if (o) x = this.beside(o, this.gapTo(o) + 12 * S.U); else if (typeof to === 'number' && Number.isFinite(to)) x = S.room(clamp(to, 0, 1) * S.W, this, o); this.motion = this.way(this.x, x, c.t0 + pre, D - pre, c.gait); this.motion.face = o; if (Math.abs(x - this.x) < 2 * S.U && o) this.faceTo(o.x);
  }
  leave() { const S = this.S; if (this.held) S.things.gone(this.held); this.leaveSeat(); this.on = false; this.motion = null; this.task = null; this.talk = null; S.emit('exit', clamp(this.x, 0, S.W), { who: this.id }); S.part(this); }

  /* ------------------------------------------------------------------ one step */
  step(dt) {
    const S = this.S, U = S.U, now = S.time, wasX = this.x; let want = '', T01 = -1, rate = 1, lifted = false; if (this.grow !== 1 && !(this.motion && this.motion.kind === 'poof')) this.grow = 1; this.born += dt; this.messT += dt; this.splatT -= dt; if (this.goo > 0) this.goo = Math.max(0, this.goo - dt * 0.16);
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) this.mood = this.mess > 0.45 ? 'gross' : ''; }
    for (let i = 0; i < this.later.length; i++) { const l = this.later[i]; l.t -= dt; if (l.t > 0) continue; this.later.splice(i--, 1); if (!this.busy() && !this.talk) this.feel(l.pose, l.dur, 1, l.mood, l.hop); }

    // ---- on the way somewhere
    const m = this.motion; let turn = this.turnTo != null ? this.turnTo : 0.35, rise = this.rising && now < this.rising ? 'getup' : '';
    if (m && now >= m.t0 - 1e-6) {
      const u = clamp((now - m.t0) / m.dur, 0, 1), dir = m.x1 < m.x0 ? -1 : 1; if (!m.on) { m.on = true; if (m.kind === 'ground') m.x0 = this.x; }
      if (m.kind === 'ground') {
        const span = m.x1 - m.x0, gait = m.gait, dist = Math.abs(span), far = dist > 5 * U; let e = u; if (far) this.face = dir; turn = 0.12;
        if (gait === 'run') { const w = Math.min(0.16, 0.13 / m.dur); e = u < w ? 0 : (u - w) / (1 - w); e = ramp(e, 0.1); if (u < w && S.R.next() < 0.5) S.fx.part(PUFF[S.R.int(3)], this.x - dir * 20 * U, S.floor - 6 * U, -dir * S.R.range(80, 260), -S.R.range(10, 70), 0.4, 0.3, 0.7, 0xe9ddc6, 0, 2, 0.6, 2); this.lean = dir * (u < w ? -0.1 : u > 0.93 ? -0.16 : 0.1); if (u > 0.94 && !m.skid && !m.out) { m.skid = true; S.dust(this.x + dir * 16 * U, 5, 10 * U); } } else if (gait === 'sneak') { const n = Math.max(1, Math.round(dist / (46 * U))); e = u - Math.sin(u * n * 2 * Math.PI) / (n * 2 * Math.PI) * 0.75; } else e = ramp(u, Math.min(0.25, 0.14 / m.dur));
        if (far) { want = gait; const st = (S.stride && num(S.stride[gait])) || STRIDE0[gait]; rate = Math.max(0.25, Math.abs(this.vx) / (st * this.scale)); this.pace(gait, dt); }
        this.x = m.x0 + span * e;
      } else if (m.kind === 'slide') { this.x = m.x0 + (m.x1 - m.x0) * easeOut(u); if (S.R.next() < 0.35 * (1 - u)) S.dust(this.x, 1, 8 * U); }
      else if (m.kind === 'poof') this.grow = m.out ? 1 - 0.85 * ease(u) : 0.15 + 0.85 * easeOut(u);
      else if (m.kind === 'drop') {
        const tf = m.fall, t = now - m.t0, k = clamp(t / tf, 0, 1); if (k < 1) { this.x = mix(m.x0, m.x1, k); this.lift = m.high * (1 - k * k); lifted = true; want = 'fall'; T01 = k; turn = 0.5; } else { this.x = m.x1; if (!m.down) { m.down = true; this.lift = 0; this.thump(1); } want = t - tf < 0.34 ? 'land' : ''; if (!want) m.dur = Math.min(m.dur, t); }
      } else if (m.kind === 'rise') { this.lift = -m.deep * (1 - easeOut(u)) + Math.sin(u * Math.PI) * 26 * U * ease(u); lifted = true; this.clip = S.floor + 8 * U; want = 'rise'; T01 = -1; turn = 0.7; if (S.R.next() < 0.75 * (1 - u)) S.dust(this.x, 1, this.wide() * 0.8); if (u >= 1) { this.lift = 0; this.clip = 0; this.sv = -4; S.emit('land', this.x, { who: this.id, size: 0.5 }); } }
      else if (m.kind === 'sink') { this.lift = -m.deep * u * (0.35 + 0.65 * u); lifted = true; this.clip = S.floor + 8 * U; want = 'wave'; turn = 0.8; if (S.R.next() < 0.6 * (1 - u * u)) S.dust(this.x, 1, this.wide() * 0.8); }
      else if (m.kind === 'up') { const a = Math.min(0.35, 0.35 / m.dur); if (u < a) { this.squash = Math.min(this.squash, -0.12 * u / a); want = 'jump'; T01 = 0.16 * u / a; } else { const k = (u - a) / (1 - a); if (!m.sprung) { m.sprung = true; this.sv = 5; S.emit('boing', this.x, { who: this.id }); S.dust(this.x, 8, 20 * U); } this.lift = m.high * (0.35 * k + 0.65 * k * k); this.x = mix(m.x0, m.x1, k); want = 'jump'; T01 = 0.16 + k * 0.34; } lifted = true; }
      if (u >= 1) { this.motion = null; this.al = 1; this.grow = 1; this.clip = 0; this.lean = 0; if (m.out) { this.leave(); return; } if (m.kind === 'ground' && m.gait !== 'hop') this.sv -= m.gait === 'run' ? 2.6 : 1; if (m.face && m.face.on) this.faceTo(m.face.x); }
    }
    this.ownLift = lifted;

    // ---- the thing they do
    const T = this.task; if (T) {
      if (now >= T.t0 - 1e-6) {
        T.p = T.t; T.t = now - T.t0; if (!T.begun) { T.begun = true; T.p = -1; }
        const say = DO[T.kind].step(this, T, S, dt) || ''; if (T.turn != null) turn = T.turn; lifted = this.ownLift;
        if (say && (!want || T.over)) { want = say; T01 = T.u01 != null ? T.u01 : -1; rate = T.rate || 1; if (T.over && !m) T01 = T.u01 != null ? T.u01 : -1; }
        if (this.task === T && !T.loop && T.t >= T.D) { this.endTask(); if (T.turn != null) this.turnTo = null; }
      }
    }
    if (this.seat) { const p = this.seat; if (!p.on || p.state === 'held') this.leaveSeat(); else if (!m) { const h = p.seat - this.part('butt', 'sit')[1]; this.x += (S.seatX(p) - this.x) * Math.min(1, dt * 14); if (!lifted) { this.lift += (h - this.lift) * Math.min(1, dt * 16); lifted = true; } } }
    if (rise && (!want || !m)) { want = rise; T01 = -1; rate = this.riseRate; }

    // ---- what happened to them
    const r = this.react; if (r) {
      if (r.fresh) { r.fresh = false; } r.t += dt; const u = r.t / r.dur; if (u >= 1) this.react = null;
      else if (r.rank >= 2 ? !(m && m.kind !== 'slide') : !want && !this.stay) { want = r.pose; T01 = -1; if (r.hop && !lifted) { const k = clamp(r.t / 0.26, 0, 1); this.lift = 4 * r.hop * k * (1 - k); lifted = true; } }
    }
    if (this.talk) this.speak(dt);
    if (!want && this.stay) want = this.stay; if (!want && this.talk && !this.talk.over) want = TALK[this.talk.how] || 'talk'; if (!want) want = this.held ? 'hold' : 'idle';
    if (this.talk && !m && !T) turn = this.turnTo != null ? this.turnTo : 0.5;

    // ---- nothing holds them up
    if (!lifted) { if (this.lift > 0) { this.fallV += G * U * dt; this.lift -= this.fallV * dt; if (want === 'idle') want = 'fall'; if (this.lift <= 0) { const v = this.fallV / U; this.lift = 0; this.fallV = 0; if (v > 240) this.thump(clamp(v / 1100, 0.2, 1)); } } else { this.lift = 0; this.fallV = 0; } } else this.fallV = 0;
    if (this.push) { const k = this.push * Math.min(1, dt * 9); this.x += k; this.push -= k; if (Math.abs(this.push) < 0.4 * U) this.push = 0; if (!m) this.x = clamp(this.x, this.tall * 0.2, S.W - this.tall * 0.2); }

    if (this.pose !== want) { this.pose = want; this.poseT = 0; } else if (T01 < 0) this.poseT += dt * rate; if (T01 >= 0) this.poseT = T01;
    if (this.squash || this.sv) { this.sv += (-420 * this.squash - 19 * this.sv) * dt; this.squash = clamp(this.squash + this.sv * dt, -0.3, 0.3); if (Math.abs(this.squash) < 0.001 && Math.abs(this.sv) < 0.01) this.squash = this.sv = 0; }
    this.perch = (this.pose === 'sit' || this.pose === 'strain') && this.lift > 4 * U; this.seatK = this.perch ? Math.min(1, this.seatK + dt * 5) : 0;
    this.turn += (turn - this.turn) * Math.min(1, dt * 11); this.watch(dt); this.vx = (this.x - wasX) / dt; this.geometry();
  }
  /** They come down: a squash, dust, a shake, and everybody hears it. */
  thump(k) { const S = this.S; this.sv = -3.5 - 6.5 * k; S.emit('land', this.x, { who: this.id, size: k * ANIMALS[this.id].size }); S.dust(this.x, 3 + Math.round(9 * k), 26 * S.U); if (k > 0.6) { S.camera.jolt(0.5 * ANIMALS[this.id].size); S.friend.startle(this.x, 380 * S.U, this); } S.goo.poke(this.x, 160 * k * S.U); if (S.goo.at(this.x) > 3 * S.U) S.splash(this.x, 6 + 8 * k, this.color); }
  /** feet: a pat each time one comes down, and what they come down in */
  pace(gait, dt) {
    const S = this.S, U = S.U; this.stepN += Math.abs(this.vx) * dt / ((PACE[gait] || 0.25) * this.tall); if (this.stepN >= 1) { this.stepN %= 1; S.emit('step', this.x, { who: this.id, gait }); if (gait === 'run') S.dust(this.x, 1, 8 * U); if (S.goo.at(this.x) > 3 * U) { S.splash(this.x, 3, null); S.goo.poke(this.x, 40 * U); } }
    if (this.lift > 10 * U) return; const t = S.turds.near(this.x, 9 * U); if (t && S.turds.isPile(t) && t.s !== 'pile.huge' && Math.abs(t.x - this.x) < 12 * U && this.trod !== t && t.t > 0.8) { this.trod = t; S.turds.knock(t, -5); S.emit('squelch', t.x, { size: 0.5 }); this.mess = Math.min(1, this.mess + 0.06); if (!this.messColor) this.messColor = t.color; }
  }
  /** eyes: what they were told to look at, or whoever is interesting, or about */
  watch(dt) {
    const S = this.S, U = S.U, F = S.focus; let tx = 0, ty = 0, g = this.gaze;
    if (this.stay === 'sleep' || this.stay === 'down') { tx = 0; ty = 0; }
    else if (g) { if (g.o) { if (g.o.on) { tx = (g.o.x - this.x) / (230 * U); ty = (this.hy - S.eyeY(g.o)) / (-260 * U); } } else { tx = g.x; ty = g.y; } }
    else if (this.task && this.task.lookX != null) { tx = this.task.lookX; ty = num(this.task.lookY); }
    else if (this.talk && this.talk.how === 'think') { tx = this.face * 0.3; ty = -0.75; }
    else if (F.o !== this && S.time < F.until && S.time > F.from + this.slow && !(F.o && F.o.on === false)) { const x = F.o ? F.o.x : F.x, y = F.o ? S.eyeY(F.o) : F.y; tx = (x - this.x) / (230 * U); ty = (y - this.hy) / (260 * U); if (!this.busy() && !this.locked && Math.abs(x - this.x) > 26 * U && this.turnTo == null) this.face = x < this.x ? -1 : 1; }
    else { this.glanceT -= dt; if (this.glanceT <= 0) { this.glanceT = S.R.range(1.1, 3); const n = S.cast.length, q = S.R.next(); this.glance = q < 0.45 && n > 1 ? S.cast[S.R.int(n)] : null; this.gx = q > 0.8 ? S.R.range(-0.7, 0.7) : 0; } const o = this.glance; if (o && o.on && o !== this) { tx = clamp((o.x - this.x) / (260 * U), -0.8, 0.8); ty = 0; } else tx = num(this.gx); if (this.motion) tx = this.face * 0.4; }
    const k = Math.min(1, dt * 10); this.look += (clamp(tx, -1, 1) - this.look) * k; this.lookY += (clamp(ty, -1, 1) - this.lookY) * k;
  }
  /** letters arrive, the mouth moves */
  speak(dt) {
    const S = this.S, T = this.talk, t = S.time - T.t0; T.age = t; if (t >= T.dur) { this.talk = null; return; } T.al = clamp((T.dur - t) / 0.16, 0, 1); T.over = t > T.spell + 0.45;
    const k = Math.min(T.n, Math.floor(t / T.spell * T.n + 1e-6)); while (T.i < k) { T.i++; if (T.beats[T.i - 1]) { T.mouth = T.how === 'think' ? 0 : T.how === 'whisper' ? 0.45 : T.how === 'shout' ? 1 : 0.8; S.emit('talk', this.x, { who: this.id, how: T.how }); if (T.how === 'shout') this.sv += 0.8; if (T.how === 'sing' && S.R.next() < 0.4) S.fx.sign('note', this.spotX('mouth'), this.spotY('top'), this.face * 60, -120, 1.1, 0.4, 0.8, 60); } }
    T.shown = T.cuts[T.i]; T.mouth = Math.max(0, T.mouth - dt * 6.5);
  }
  compose() {
    const f = this.fig, S = this.S, sh = this.shake * S.U; f.x = this.x + (sh ? Math.sin(S.time * 91) * sh : 0); f.y = S.floor - this.lift; f.face = this.face; f.turn = this.turn; f.pose = this.pose; f.poseT = this.poseT; f.mood = this.task && this.task.mood != null ? this.task.mood : this.mood; f.scale = this.scale * this.grow; f.look = this.look; f.lookY = this.lookY; f.talk = this.talk ? this.talk.mouth : 0; f.layer = this.layer; f.al = this.al; f.holding = this.held ? this.held.type : ''; f.mess = this.mess; f.messColor = this.messColor || this.color; f.squash = this.squash; f.lean = this.lean; f.clip = this.clip; const o = this.perch, K = this.seatK; f.seat = 0; if (o) { const h = this.lift; f.y = S.floor - h * (1 - K); f.seat = Math.max(1, (h + this.part('butt', 'sit')[1]) * K); }      // sitting on something: his feet hang from its height, so y is the floor again
    f.lift = !(this.lift > 0 || this.pose === 'jump' || this.pose === 'fall'); return f;
  }
}
/** steady in the middle, soft at both ends (r: share of the way that is soft) */
function ramp(u, r) { r = clamp(r, 0.001, 0.49); const v = 1 / (1 - r); return u <= 0 ? 0 : u >= 1 ? 1 : u < r ? v * u * u / (2 * r) : u > 1 - r ? 1 - v * (1 - u) * (1 - u) / (2 * r) : v * (u - r / 2); }

/* ------------------------------------------------------------------ what a task does. step returns the pose; T.u01 sets poseT for poses that are one move */
/** true once, when the task's clock passes t */
export const at = (T, t) => T.p < t && T.t >= t;

const DO = {
  act: {
    step(f, T, S, dt) {
      const A = T.act, one = T.one, i = Math.floor(T.t / one), t = T.t - i * one, u = t / one, id = T.id, U = S.U; if (T.rep !== i && (i < T.times || T.loop)) { T.rep = i; T.fresh = true; T.fxN = 0; if (i > 0 && !T.loop) f.poseT = 0; } else T.fresh = false;
      const cue = id === 'faint' ? Math.min(0.8, S.moments.faint / one) : id === 'jump' ? 0.16 : id === 'fart' ? 0.28 : id === 'bigfart' ? 0.3 : 0; T.rate = id === 'faint' ? S.moments.faint / (cue * one) : id === 'getup' || id === 'stand' || id === 'wake' || id === 'spin' ? 1 / one : 1; if (A.sound && T.beat !== i && u >= cue) { T.beat = i; S.emit(A.sound, f.x, { who: f.id, act: id }); if (id === 'faint') { f.thump(0.8); S.turds.shed(f, -f.face * 80 * U, -200 * U); } }
      if (T.aim) { if (T.aim.on) { f.faceTo(T.aim.x); T.lookX = clamp((T.aim.x - f.x) / (200 * U), -1, 1); T.lookY = clamp((S.eyeY(T.aim) - f.hy) / (260 * U), -1, 1); } }
      actFx(A.fx, f, T, S, t, one, dt);
      if (id === 'jump') { const a = clamp((u - 0.16) / 0.72, 0, 1); f.ownLift = true; f.lift = 4 * a * (1 - a) * 150 * U; T.u01 = u; if (a >= 1 && T.landed !== i) { T.landed = i; f.thump(0.45); S.turds.shed(f, S.R.range(-90, 90) * U, -160 * U); } return 'jump'; }
      if (id === 'spin') { if (T.fresh) S.turds.shed(f, S.R.next() < 0.5 ? -260 * U : 260 * U, -160 * U); }
      if (id === 'shake' && T.fresh) S.turds.shed(f, f.face * 120 * U, -120 * U);
      if (id === 'fart' || id === 'bigfart') {
        const big = id === 'bigfart', go = big ? 0.3 : 0.28; f.shake = u < go && u > go * 0.45 ? 1.6 : u >= go && u < 0.7 ? (big ? 2.6 : 1) : 0; if (T.gas !== i && u >= go) { T.gas = i; S.friend.stink(f, big); if (big) S.camera.push(f, 1.1, one); f.sv += 2; }
        if (big) { const a = clamp((u - go) / 0.6, 0, 1); f.ownLift = true; f.lift = Math.sin(Math.PI * Math.pow(a, 0.7)) * 74 * U; if (a >= 1 && T.landed !== i) { T.landed = i; f.thump(0.5); } if (t < go * one - S.moments.fart && f.stay !== 'sit') return 'strain'; }
      }
      if (id === 'moonwalk') { const c = T.t / 2.4, q = c - Math.floor(c), e = Math.floor(c) & 1 ? 1 - q : q; if (T.x0 == null) { T.x0 = f.x; T.way = f.face; } if (!f.motion) { f.x = clamp(T.x0 - T.way * ease(e) * 130 * U, f.tall * 0.25, S.W - f.tall * 0.25); f.face = Math.floor(c) & 1 ? -T.way : T.way; } T.turn = 0; } else if (id === 'worm' && !f.motion) { const c = T.t / 3, q = c - Math.floor(c), e = Math.floor(c) & 1 ? 1 - q : q; if (T.x0 == null) { T.x0 = f.x; T.way = f.face; } f.x = clamp(T.x0 + T.way * e * 90 * U, f.tall * 0.25, S.W - f.tall * 0.25); f.face = Math.floor(c) & 1 ? -T.way : T.way; T.turn = 0; }
      if (T.loop && S.R.next() < dt * 0.5 && A.sound === 'dance') S.friend.join(f);
      if (id === 'strain') f.shake = u > 0.25 && u < 0.9 ? 2.2 : 0; if (f.stay === 'sit' && SITTING.has(id)) { if (id === 'laugh' || id === 'cry' || id === 'tremble') f.shake = 1.4; T.turn = 0.55; return id === 'strain' && f.seat ? 'strain' : 'sit'; }
      return A.pose;
    },
  },
  poop: POOP,
  take: { step(f, T, S) { const p = T.prop; if (T.p < 0) f.faceTo(p.x); T.lookX = f.face * 0.6; T.lookY = p.held === f ? 0 : 0.7; const g = Math.min(S.moments.take, T.D * 0.7); T.rate = S.moments.take / g; if (at(T, g) && p.on) { S.things.hold(p, f); f.sv += 2; S.emit('take', f.x, { who: f.id, prop: p.type }); } return T.t < 0.72 / T.rate ? 'take' : 'hold'; } },
  give: {
    step(f, T, S) {
      const p = T.prop, o = T.to; if (T.p < 0 && o) { f.faceTo(o.x); if (!o.busy()) o.faceTo(f.x); } const u = T.t / T.D; if (o && at(T, T.D * 0.3) && !o.busy()) o.feel('hold', T.D * 0.5, 1, 'happy');
      if (at(T, T.D * 0.55) && p.on) { if (o && o.on) { S.things.hold(p, o); o.sv += 2; S.look(o, 1); S.emit('give', o.x, { who: f.id, to: o.id, prop: p.type }); } else S.things.putDown(f); } return u < 0.8 ? 'hold' : ''; },
  },
  throw: {
    step(f, T, S) {
      if (T.gently) {      // set down, not thrown: bent over, and it is on the floor at the bottom of the bend
        const p = T.prop, g = Math.min(S.moments.take, T.D * 0.6); if (T.p < 0) { f.faceTo(T.x); if (p.held !== f) S.things.hold(p, f); } T.rate = S.moments.take / g; T.lookX = f.face * 0.6; T.lookY = 0.7; if (at(T, g) && p.on && p.held === f) { S.things.setDown(p, f, T.x); f.sv += 1.5; } return T.t < 0.72 / T.rate ? 'take' : '';
      }
      const p = T.prop, U = S.U, o = T.aim, go = Math.min(S.moments.throw, T.D * 0.45), x = o ? o.x : T.x; if (T.p < 0) { f.faceTo(x); if (p.held !== f) S.things.hold(p, f); } T.rate = S.moments.throw / go; f.swing = T.t < go ? -1.1 * ease(T.t / go) : 0; T.lookX = f.face;
      if (at(T, go) && p.on && p.held === f) { const x0 = f.spotX('hand'), y0 = S.floor - f.spotY('hand') + 20 * U, time = clamp(T.D * 0.36, 0.22, 0.6), y = o ? (o.isFriend ? S.floor - o.hy - p.h * 0.4 : o.y + o.h * 0.5) : 0; S.things.toss(p, x0, y0, x, y, o ? time : Math.max(time, 0.45), o); p.from = f; S.look(p, 1.2); S.emit('throw', f.x, { who: f.id, prop: p.type }); } return T.t < 0.9 / T.rate ? 'throw' : ''; },
    end(f) { f.swing = 0; },
  },
  eat: {
    step(f, T, S) {
      const p = T.prop, U = S.U, n = 3, u = T.t / T.D; if (T.p < 0) { f.faceTo(p.x); if (!p.big && p.held !== f) S.things.hold(p, f); S.look(f, T.D); } if (!p.on) return u < 0.9 ? 'eat' : ''; T.turn = 0.3; p.bite = u > 0.12 && u < 0.85 && p.held === f ? 1 : 0; if (p.big) { T.lookX = f.face; T.lookY = 0.6; }
      for (let i = 0; i < n; i++) if (at(T, T.D * (0.2 + 0.24 * i))) { p.eaten = (i + 1) / n * 0.8; p.wv += 4; f.sv -= 1.5; const x = p.big ? p.x : f.spotX('mouth'), y = p.big ? S.floor - p.h * (1 - p.eaten) * 0.8 : f.spotY('mouth'); S.fx.burst(['dot'], x, y, 6, 190, 0.5, 0.35, 0.2, CRUMB[p.type] || 0xe9c08a, 1300, 0.4, 1, 120, 3, S.floor + 8 * U); S.emit('eat', f.x, { who: f.id, prop: p.type, bite: i + 1, last: i === n - 1 }); if (i === n - 1) { S.things.gone(p); f.mood = p.type === 'chili' ? 'angry' : 'happy'; f.moodT = 2.5; f.hot = p.type === 'chili' ? 1.6 : 0; } }
      return u < 0.92 ? 'eat' : ''; },
    end(f, T) { T.prop.bite = 0; if (T.prop.type === 'beans' && !T.prop.on) f.S.friend.stink(f, false, true); if (f.hot) { f.hot = 0; for (let i = 0; i < 6; i++) f.S.fx.sign('steam', f.x + (i & 1 ? 1 : -1) * f.hr, f.spotY('head'), (i & 1 ? 1 : -1) * 160, -60, 0.7, 0.3, 0.8); } },
  },
  sit: {
    step(f, T, S) {
      const p = T.on, U = S.U, u = clamp(T.t / T.D, 0, 1); if (!p) { T.stays = 'sit'; if (at(T, T.D * 0.5)) { f.sv -= 2; S.emit('land', f.x, { who: f.id, size: 0.2 }); } T.u01 = null; return 'sit'; }
      if (T.p < 0) { T.x0 = f.x; T.l0 = f.lift; f.faceTo(p.x); if (p.sitter && p.sitter !== f) p.sitter.leaveSeat(); } const k = clamp((u - 0.12) / 0.55, 0, 1), h = p.seat - f.part('butt', 'sit')[1]; f.ownLift = true; if (k < 1) { f.x = mix(T.x0, S.seatX(p), ease(k)); f.lift = mix(T.l0, h, k) + 4 * k * (1 - k) * 60 * U; T.u01 = k > 0 ? 0.16 + 0.72 * k : 0.16 * u / 0.12; return 'jump'; }
      T.u01 = null; if (!T.down) { T.down = true; f.seat = p; p.sitter = f; f.stay = 'sit'; T.stays = 'sit'; f.face = f.x > S.W * 0.5 ? -1 : 1; f.sv -= 4; p.wv -= 3; S.emit('sit', f.x, { who: f.id, prop: p.type }); } f.lift = h; T.turn = 0.55; return 'sit'; },
    end(f, T) { const p = T.on; if (p && p.on && !T.down) { f.seat = p; p.sitter = f; f.stay = 'sit'; } },
  },
  touch: {
    step(f, T, S) {
      const o = T.aim, how = T.how, D = T.D, U = S.U, hit = Math.max(Math.min(0.26, D * 0.5), D * 0.42); if (!o || !o.on) return ''; if (T.p < 0) f.faceTo(o.x); T.lookX = f.face; T.over = false; const dir = f.face;
      if (how === 'hug') {
        const near = (f.wide() + o.wide()) * 0.68; T.turn = 0; if (at(T, D * 0.15)) { if (!o.motion) o.faceTo(f.x); o.feel('hug', D * 0.8, 2, 'happy'); S.emit('hug', (f.x + o.x) / 2, { who: f.id, to: o.id }); } if (T.t > D * 0.1 && T.t < D * 0.85) { const gap = o.x - f.x, w = gap - dir * near; f.x += w * Math.min(1, 0.12); } if (T.t > D * 0.25 && S.R.next() < 0.09) S.fx.sign('heart', (f.x + o.x) / 2 + S.R.range(-40, 40) * U, f.spotY('top'), 0, -110, 1.1, 0.3, 0.75, 40); if (at(T, D * 0.6)) { const m = Math.max(f.mess, o.mess); for (const q of [f, o]) if (q.mess < m * 0.6) { const c = q === f ? o : f; q.mess = m * 0.6; q.messColor = c.messColor; q.messT = 0; S.emit('squelch', q.x, { size: 0.6 }); } f.sv -= 2; o.sv -= 2; } if (at(T, D * 0.86)) f.nudge(-dir * 22 * U); return T.t < D * 0.86 ? 'hug' : ''; }
      if (how === 'tickle') { if (at(T, D * 0.2)) { o.feel('laugh', D * 0.85, 2, 'happy'); S.emit('laugh', o.x, { who: o.id }); } if (T.t > D * 0.2) { f.shake = 1.2; if (S.R.next() < 0.06) S.fx.sign('ha', o.hx + S.R.range(-30, 30) * U, o.hy - o.hr, S.R.range(-60, 60), -150, 0.9, 0.35, 0.8, 40); } return S.poses.has('tickle') ? 'tickle' : 'shove'; }
      f.lean = T.t < hit ? -dir * 0.16 * ease(T.t / hit) : dir * 0.16 * (1 - ease((T.t - hit) / 0.3)); if (f.held) f.swing = T.t < hit ? -1.3 * ease(T.t / hit) : 1.2 * (1 - ease((T.t - hit) / 0.35));
      if (at(T, hit)) {
        const y = how === 'kick' ? S.floor - o.lift - o.tall * 0.3 : o.hy; S.fx.burst(SPARK, o.x - dir * 20 * U, y, how === 'shove' ? 4 : 8, 380, 0.4, 0.9, 0.3, 0xfabc34, 0, 2, 1); S.emit('bonk', o.x, { how, size: how === 'shove' ? 0.6 : 1, with: f.held ? f.held.type : how });
        if (how === 'shove') { S.friend.struck(o, dir, 0.6, true); o.slide(dir * 150 * U, 0.55); } else if (how === 'kick') { S.friend.struck(o, dir, 1.2, true); o.slide(dir * 130 * U, 0.5, 90 * U); } else S.friend.struck(o, dir, 1); S.camera.jolt(0.5); if (f.held) f.held.wv += 5;
      }
      return T.t > hit + 0.55 || T.t < hit - (S.moments[how] || S.moments.hit) ? '' : how === 'shove' ? 'shove' : how === 'kick' ? (S.poses.has('kick') ? 'kick' : 'shove') : 'hit'; },      // so that the blow lands with the pose's
    end(f) { f.swing = 0; },
  },
  slip: {
    step(f, T, S) {
      const U = S.U, u = T.t / T.D; T.over = true; T.turn = 0; if (T.p < 0) { const t = T.on && T.on.k && S.turds.list.includes(T.on) && T.on.s !== 'pile.huge' ? T.on : null, c = t ? t.color : f.color; if (t && S.turds.isPile(t)) S.turds.squash(t, f.face); else if (t) t.vx = 0; T.c = c; T.x0 = f.x; S.emit('slip', f.x, { who: f.id }); S.splash(f.x, 6, c); S.turds.shed(f, -f.face * 100 * U, -260 * U); if (f.held) S.things.putDown(f); S.look(f, T.D + 1); }
      const fly = Math.min(S.moments.slip, T.D * 0.6), k = clamp(T.t / fly, 0, 1); T.rate = S.moments.slip / fly; f.x = clamp(T.x0 + f.face * easeOut(k) * 74 * U, f.tall * 0.3, S.W - f.tall * 0.3); if (k < 1) return 'slip';
      if (!T.down) { T.down = true; f.thump(0.9); f.mess = Math.min(1, f.mess + 0.4); f.messColor = T.c; f.messT = 0; S.fx.burst(['star'], f.hx, f.hy - f.hr, 4, 200, 0.9, 0.5, 0.4, 0, 0, 1.5, 1, 60); for (const o of S.cast) if (o !== f && !o.busy()) o.soon(0.35 + S.R.range(0, 0.3), S.R.next() < 0.65 ? 'laugh' : 'wince', 1.1, 'happy'); } T.stays = 'down'; return T.t < 0.95 ? 'slip' : 'down'; },
  },
};
const CRUMB = { donut: 0xf0227a, cake: 0xf4eee0, chili: 0xd83a28, beans: 0xc4622a };

Friend.prototype.slide = function (dx, dur, hop = 0) { const S = this.S; this.endTask(); if (this.seat) this.leaveSeat(); this.motion = { kind: 'slide', x0: this.x, x1: clamp(this.x + dx, this.wide() * 1.3, S.W - this.wide() * 1.3), t0: S.time, dur }; this.face = dx < 0 ? 1 : -1; if (hop) { this.feel('hurt', dur + 0.25, 2, 'sad', hop / S.U); } else this.feel('hurt', dur + 0.2, 2, 'sad'); };

/* ------------------------------------------------------------------ cues that are a task */
/** A line of the script for somebody who is on stage. Everything missing gets something sensible. */
export function begin(f, c, D) {
  const S = f.S, U = S.U, t0 = c.t0, k = c.kind;
  const m = f.motion; if (m && S.time >= m.t0 + m.dur - 0.02) { if (m.out) { f.leave(); if (k !== 'enter') return; } else if (m.kind === 'ground' || m.kind === 'slide') { f.x = m.x1; f.motion = null; f.lean = 0; } }      // the last of the way there, before this begins
  const T = f.task; if (T && T.loop && t0 > T.c.t0 + 0.01) { f.endTask(); }
  if (k === 'enter') return f.enter(c, D); if (k === 'exit') return f.exit(c, D); if (k === 'go') return f.go(c, D);
  if (k === 'turn') {
    const o = S.target(c.face), w = c.face; f.gaze = null; f.turnTo = null; f.locked = true; f.sv -= 1.6; if (o) f.faceTo(o.x); else if (w === 'front') f.turnTo = 1; else if (w === 'back') f.turnTo = -1; else if (w === 'left' || w === 'right') { f.face = w === 'left' ? -1 : 1; f.turnTo = 0.08; } else f.face = -f.face; return;
  }
  if (k === 'look') { const o = S.target(c.at), w = c.at; f.gaze = o ? { o } : w === 'up' ? { x: 0, y: -1 } : w === 'down' ? { x: 0, y: 1 } : w === 'left' ? { x: -1, y: 0 } : w === 'right' ? { x: 1, y: 0 } : { x: 0, y: 0 }; return; }
  if (k === 'say') { f.gaze = null; S.words.say(f, c, D); return; }
  if (k === 'act') {
    const id = Object.hasOwn(ACTS, c.act) ? c.act : 'shrug', A = ACTS[id], up = id === 'stand' || id === 'getup' || id === 'wake', times = clamp(Math.round(num(c.times, 1)) || 1, 1, 20), aim = S.target(c.target);
    if (id === 'sit') return begin(f, { ...c, kind: 'sit', on: c.target }, D);
    const pre = up ? (f.ready(c, 0), f.rising = 0, 0) : f.ready(c, D, id !== 'jump' && id !== 'spin' && id !== 'faint' && A.sound !== 'dance' && !LYING.has(f.stay)); let one = (D - pre) / times; if (A.loop) one = id === 'sleep' ? 2.4 : 2; const n = f.start('act', c, t0 + pre, D - pre, { act: A, id, times, one, loop: !!A.loop, aim, stays: A.stays && !A.loop ? A.stays : '', rep: -1, beat: -1, gas: -1, landed: -1, fxN: 0, mood: MOOD[id], over: !!A.loop && A.sound === 'dance' }); if (id === 'sleep') n.stays = 'sleep'; if (id === 'love' || id === 'wave' || id === 'laugh') { if (aim && aim.isFriend) S.look(f, D); } return;
  }
  if (k === 'poop') { const on = S.target(c.on), P = POOPS[c.poop] ? c.poop : 'poop', keep = f.seat && (!on || on === f.seat) && f.stay === 'sit', pre = f.motion && f.motion.kind === 'ground' && !on ? 0 : f.ready(c, D, keep); POOP.begin(f, c, D - pre, t0 + pre, P, on === f ? null : on, keep); return; }
  if (k === 'take' || k === 'eat') { const pre = f.ready(c, D, true), p = S.things.need(c.prop, f.x + f.face * 70 * U); if (!p || p.fly) return void f.start('act', c, t0 + pre, D - pre, shrug()); if (p.held && p.held !== f) S.things.let(p), p.state = 'rest'; let w = 0; if (p.held !== f) { if (f.seat && Math.abs(p.x - f.x) > 60 * U) f.leaveSeat(); if (!f.seat) w = f.approach(f.beside(p, p.w * 0.5 + f.tall * 0.16), t0 + pre, D - pre); } if (f.motion && f.motion.t0 > t0 + 0.01 && !w) f.motion = null; f.start(k, c, t0 + pre + w, D - pre - w, { prop: p }); return; }
  if (k === 'give') { const pre = f.ready(c, D, true), p = S.things.need(c.prop, f.x + f.face * 60 * U), o = S.target(c.to); if (!p || p.fly) return void f.start('act', c, t0, D, shrug()); if (p.held !== f) S.things.hold(p, f); const w = o && !f.seat ? f.approach(f.beside(o, f.gapTo(o) + 14 * U), t0 + pre, D - pre) : 0; f.start('give', c, t0 + pre + w, D - pre - w, { prop: p, to: o && o.isFriend && o !== f ? o : null }); return; }
  if (k === 'throw') { const pre = f.ready(c, D, true), p = S.things.need(c.prop, f.x + f.face * 60 * U), o = S.target(c.at); if (!p || p.fly) return void f.start('act', c, t0, D, shrug()); f.start('throw', c, t0 + pre, D - pre, { prop: p, gently: !!c.putdown, aim: o === f || o === p ? null : o, x: typeof c.at === 'number' && Number.isFinite(c.at) ? clamp(c.at, 0.03, 0.97) * S.W : clamp(f.x + f.face * 300 * U, 30 * U, S.W - 30 * U) }); return; }
  if (k === 'sit') { const q = c.on || null, pid = q && typeof q === 'object' ? q.prop : null, p = pid != null ? S.things.need(pid, f.x) : null, pre = f.ready(c, D, false), w = p && !p.fly && p.big ? f.approach(f.beside(p, p.w * 0.5 + f.tall * 0.12), t0 + pre, D - pre) : 0; f.start('sit', c, t0 + pre + w, D - pre - w, { on: p && !p.fly && p.big ? p : null }); return; }
  if (k === 'touch') { const pre = f.ready(c, D), o = S.target(c.target), how = ['bonk', 'hug', 'shove', 'kick', 'tickle'].includes(c.how) ? c.how : 'bonk'; if (!o || !o.isFriend || o === f) return void f.start('act', c, t0 + pre, D - pre, shrug()); const w = f.approach(f.beside(o, f.gapTo(o) * (how === 'hug' ? 0.8 : 1)), t0 + pre, D - pre); if (c.with != null && how !== 'hug' && how !== 'tickle') { const p = S.things.need(c.with && typeof c.with === 'object' ? c.with.prop : c.with, f.x + f.face * 40 * U); if (p && !p.fly && !p.big && p.held !== f && !p.sitter) S.things.hold(p, f); }      // the thing he does it with
    S.look(f, D); f.start('touch', c, t0 + pre + w, D - pre - w, { aim: o, how }); return; }
  if (k === 'slip') { const pre = f.ready(c, D), t = S.turds.near(f.x), pd = t ? null : S.wetSpot(f.x), x = t ? clamp(t.x, 40 * U, S.W - 40 * U) : pd != null ? pd : f.x, w = f.approach(x, t0 + pre, D - pre, 'run'); f.start('slip', c, t0 + pre + w, D - pre - w, { on: t }); }
}
const shrug = () => ({ act: ACTS.shrug, id: 'shrug', times: 1, one: 1.2, loop: false, aim: null, stays: '', rep: -1, beat: -1, gas: -1, landed: -1, fxN: 0 });

/* ------------------------------------------------------------------ what they do about each other */
export function createFeelings(S) {
  const R = S.R, others = (f, fn) => { for (const o of S.cast) if (o !== f && o.on) fn(o, Math.abs(o.x - (f ? f.x : 0))); };
  return {
    /** A fart: a cloud that drifts, and whoever is near gets it a moment later. small: only a little one. */
    stink(f, big, small) {
      const U = S.U, x = f.spotX('butt'), y = f.spotY('butt'), n = small ? 4 : big ? 26 : 11, d = f.task && f.task.aimDir ? f.task.aimDir : -f.face; for (let i = 0; i < n; i++) S.fx.part(PUFF[R.int(3)], x, y, d * R.range(30, big ? 420 : 240), R.range(-90, big ? 60 : 20), R.range(0.9, big ? 2.4 : 1.6), 0.25, big ? 1.5 : 1, R.next() < 0.5 ? 0xb7bd5c : 0x9aa84a, -26, 1.7, 0.62, 3).sway = 24 * U; if (small) { S.emit('fart', x, { who: f.id, size: 0.3 }); return; }
      S.look(f, 1.4); others(f, (o, q) => { if (q > (big ? 900 : 480) * U) return; o.soon(0.12 + q / (1500 * U) + R.range(0, 0.12), 'wince', big ? 1.2 : 0.8, 'gross', big ? 16 : 8); if (R.next() < 0.3) o.soon(1.3, 'laugh', 0.9, 'happy'); });
    },
    /** Something loud: a small jump, eyes wide. */
    startle(x, near, but) { for (const o of S.cast) if (o !== but && o.on && !o.busy() && Math.abs(o.x - x) < near && !(o.react && o.react.rank > 1)) o.soon(0.03 + Math.abs(o.x - x) / (4000 * S.U), 'gasp', 0.45, 'scared', 20); },
    /** It landed on them. amount: how much of them it covers. */
    pooped(o, color, amount, soft) {
      const first = o.messT > 1.2 || o.mess === 0, m = o.messColor, k = m ? clamp(amount / Math.max(0.05, o.mess + amount) * 1.5, 0, 1) : 1; o.messColor = m ? [mix(m[0], color[0], k), mix(m[1], color[1], k), mix(m[2], color[2], k)] : color.slice(); o.mess = Math.min(1, o.mess + amount); o.messT = 0;
      if (!first) return; if (!soft) o.sv -= 4; o.feel('hurt', soft ? 0.35 : 0.75, 2, 'gross'); S.look(o, 1.8); others(o, (q) => { if (!q.busy()) q.soon(R.range(0.45, 0.8), R.next() < 0.6 ? 'laugh' : 'gasp', 1, 'happy'); });
    },
    /** Hit by something. dir: the way it was going. kept: whoever hit them moves them. */
    struck(o, dir, power, kept) {
      const U = S.U; o.feel('hurt', 0.45 + 0.3 * power, 2, 'sad'); o.sv -= 3 + 2 * power; if (!kept) o.nudge(dir * 26 * power * U); S.turds.shed(o, dir * R.range(150, 260) * U, -R.range(220, 340) * U); S.fx.burst(['star'], o.hx, o.hy - o.hr * 0.8, 3 + Math.round(2 * power), 230, 0.7, 0.55, 0.35, 0, 500, 0.8, 1, 140); S.look(o, 1.2); others(o, (q, d) => { if (d < 600 * U && !q.busy()) q.soon(R.range(0.15, 0.4), 'wince', 0.6, ''); });
    },
    /** After the show: they look at what was left, and think about it. */
    judge(f, kind, x) { const big = kind === 'huge' || kind === 'flood'; S.look({ x, y: S.floor, on: true, spot: true }, 1.7); others(f, (o) => { const q = R.next(); if (big) o.soon(R.range(0.1, 0.35), 'gasp', 1.1, 'scared', 14); else o.soon(R.range(0.25, 0.6), q < 0.45 ? 'laugh' : q < 0.8 ? 'wince' : 'gasp', 0.9, q < 0.45 ? 'happy' : 'gross'); }); },
    /** Somebody dances: now and then another nods along. */
    join(f) { others(f, (o) => { if (!o.busy() && !o.react && !o.talk && R.next() < 0.5) o.feel('nod', 1, 1, 'happy'); }); },
  };
}
