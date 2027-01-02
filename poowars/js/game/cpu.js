// The computer player. It works out a few arcs that would reach the other one, tries them on the ghost (debug.simulate), corrects them,
// then spoils the best by as much as its level is clumsy. One try a step, so nothing stutters; no clock is read, so a match can be repeated.
import { TOILETS, WARS } from '../core/catalog.js';
import { LAUNCH, Rng, speedOf, clamp } from './rules.js';
import { levels, flight, HEAL } from './warsim.js';

const SKILL = { 1: { a: 0.25, p: 0.21, tries: 10 }, 2: { a: 0.10, p: 0.085, tries: 20 }, 3: { a: 0.035, p: 0.03, tries: 32 } };
const LIKES = ['nut', 'sprinkles', 'chili', 'magnet', 'marshmallow', 'lemon', 'nugget', 'prune', 'gum', 'coffee'];
const ARCS = [0.75, 1, 0.55, 1.2, 0.35, 1.35, 0.9, 0.15, 1.1, 0.65, 1.44, -0.05];         // how steeply up, radians
const THINK = 1.1, FEED = 0.45, TUG = 0.85, HOLD = 0.3;

export class Cpu {
  constructor(world, i, level) { this.w = world; this.i = i; this.level = clamp(level | 0, 1, 3); this.s = SKILL[this.level]; this.R = new Rng(world.seed * 977 + i * 131 + 7); this.shots = 0; this.dry = 0; this.foe = 0; this.begin(); }
  /** dry: how many of its shots in a row have done the other one no harm. Then it looks at other arcs, and breaking up what is in the way is worth more to it. */
  begin() {
    const sim = this.w.sim, hp = sim ? sim.men[1 - this.i].hp : 0; this.dry = hp && hp === this.foe ? this.dry + 1 : 0; this.foe = hp;
    this.t = 0; this.jobs = null; this.best = null; this.tried = 0; this.walked = false; this.walkT = 0; this.fedUp = false; this.shot = null;
  }
  choose(cards) { return this.level === 1 ? this.R.int(cards.length) : cards.reduce((b, id, k) => (LIKES.indexOf(id) < LIKES.indexOf(cards[b]) ? k : b), 0); }

  /* ---------------------------------------------------------------- thinking */
  think(dt) {
    const W = this.w, st = W.state, sim = W.sim, me = sim.men[this.i]; this.t += dt;
    if (!this.fedUp && this.t > FEED) { this.fedUp = true; const tray = sim.held[this.i]; if (tray.length && (this.level > 1 || this.R.next() < 0.5)) { const id = LIKES.find((f) => tray.includes(f)); W.useFood(tray.indexOf(id)); } }
    if (this.walkT > 0) { this.walkT -= dt; me.go = this.walkT > 0 ? this.dir : 0; if (this.walkT <= 0) { this.jobs = null; this.tried = 0; this.best = null; } return; }
    if (!this.fedUp || !sim.still || Math.abs(me.vx) > 1) return;
    if (!this.jobs) this.plan();
    if (this.jobs.length && this.tried < this.s.tries) { this.tryOut(this.jobs.shift()); return; }
    if (this.best.v < 4 && !this.walked && me.walkLeft > 60) { this.walked = true; this.dir = sim.wet.length || this.R.next() < 0.6 ? me.face : -me.face; if (sim.blocked(me, this.dir)) this.dir = -this.dir; this.walkT = 0.5 + 0.6 * this.R.next(); return; }
    if (this.t > THINK) this.grab();
  }
  /** Arcs to the other one, and to a toilet when it hurts. */
  plan() {
    const W = this.w, sim = W.sim, me = sim.men[this.i], o = sim.men[1 - this.i]; this.jobs = []; this.best = { v: -1e9, a: me.face > 0 ? -0.8 : Math.PI + 0.8, p: 0.8, trick: -1 };
    const goals = [{ x: o.x - o.face * o.back, y: o.y - o.h * 0.5 }];
    if (this.level > 1 && me.hp < 60) for (const T of sim.toilets) if (!T.used && (!T.lid || T.lidOpen)) { const m = TOILETS[T.t].mouth; goals.push({ x: T.x + (m[0][0] + m[1][0]) / 2 * T.face, y: T.y + (m[0][1] + m[1][1]) / 2, bowl: true }); }
    for (const E of ARCS) for (const g of goals) { const e = this.dry > 1 ? E + (this.R.next() - 0.5) * 0.16 : E; if (g.bowl && e < 0.7) continue; const j = this.arc(g, e); if (j) this.jobs.push(j); }
    if (this.level === 1) this.jobs.length = Math.min(this.jobs.length, 5);
  }
  /** The power that carries a poo sent up at `e` through the goal, wind and all; null if none does. */
  arc(g, e, shift = 0) {
    const W = this.w, s = W.sling, f = Math.sign(g.x - s.x) || 1, a = f > 0 ? -e : Math.PI + e, [fast, light] = flight(levels(W.sim.perks[this.i], W.state.fed)), G = 1400 * light, w = W.sim.wind, c = Math.cos(a), n = Math.sin(a), X = g.x + shift - s.x, Y = g.y - s.y;
    let was = null;
    for (let k = 0; k <= 40; k++) {
      const p = k / 40, v = speedOf(p) * fast, vx = c * v, q = vx * vx + 2 * w * X; let miss = 1e4;
      if (q >= 0) { const t = Math.abs(w) < 1 ? X / vx : (-vx + f * Math.sqrt(q)) / w; if (t > 0) miss = n * v * t + G * t * t / 2 - Y; }       // + : passes below
      if (was !== null && was > 0 && miss <= 0) { const u = was >= 1e4 ? 1 : was / (was - miss); return { a, p: (k - 1 + u) / 40, g, e, shift, left: 2 }; } was = miss;
    }
    return null;
  }
  tryOut(j) {
    this.tried++; const W = this.w, r = W.debug.simulate(j.a, j.p, { quick: true, trickAt: j.trick ?? -1 }), v = this.worth(r, j.g);
    if (v > this.best.v) { this.best = { v, a: j.a, p: j.p, trick: j.trick ?? -1, g: j.g }; if (this.level === 3 && j.trick === undefined && v > 10 && r.time > 0.5) for (const k of [0.8, 0.55]) this.jobs.push({ ...j, trick: r.time * k, left: 0 }); }
    if (j.left > 0 && v < 25 && j.trick === undefined) { const off = j.g.x - r.end.x; if (Math.abs(off) < 700) { const n = this.arc(j.g, j.e, j.shift + off * 0.8); if (n) { n.left = j.left - 1; this.jobs.unshift(n); } } }        // it fell short, or something was in the way
  }
  worth(r, g) {
    const sim = this.w.sim, me = sim.men[this.i], o = sim.men[1 - this.i], out = r.damage[1 - this.i], self = r.damage[this.i]; let v = out + Math.min(16, r.wreck * 0.09) + (out >= o.hp ? 60 : 0) - 1.4 * self - (self >= me.hp ? 200 : 0);
    v += Math.min(this.dry > 1 ? 16 : 7, r.chew * 0.06);          // through the boxes to the other one, if it must be
    if (r.plops.length) v += Math.min(HEAL, WARS.hp - me.hp) * 0.9 + 4; return v > 0.5 ? v : v - Math.abs(r.end.x - g.x) / 150;
  }

  /* ---------------------------------------------------------------- doing */
  grab() {
    const W = this.w, s = W.sling, b = this.best, me = W.sim.men[this.i]; let a = b.a, p = b.p;
    for (let k = 0; k < 4; k++) {
      const n = () => (this.R.next() + this.R.next() + this.R.next() - 1.5) * 1.15, ease = Math.max(0.7, 0.92 ** this.shots); a = b.a + n() * this.s.a * ease; p = clamp(b.p + n() * this.s.p * ease, 0.05, 1);
      if (this.level === 1 || W.debug.simulate(a, p, { quick: true, trickAt: b.trick }).damage[this.i] < Math.min(8, me.hp)) break;        // not into his own face
    }
    this.shots++; this.shot = { a, p, trick: b.trick, t: 0 }; me.go = 0; W.startPull(s.x, s.y, 'cpu');
  }
  tug(dt) {
    const W = this.w, q = this.shot, p = W.pull; if (!q || !p) return; q.t += dt;
    const u = clamp(q.t / TUG, 0, 1), k = 1 - (1 - u) ** 3, L = LAUNCH.dead + (LAUNCH.pull - LAUNCH.dead) * q.p, a = q.a + (1 - u) * 0.25 * Math.sin(q.t * 7) * Math.sign(Math.cos(q.a));
    p.len = L * k; p.angle = a; p.power = q.p * k; p.dx = -Math.cos(a) * p.len; p.dy = -Math.sin(a) * p.len; p.moved = 999;
    if (q.t >= TUG + HOLD) { p.angle = q.a; p.power = q.p; p.len = Math.max(p.len, LAUNCH.dead + 0.1); W.letGo(); if (W.snap) W.snap.opt = { trickAt: q.trick }; this.shot = null; }
  }
}
