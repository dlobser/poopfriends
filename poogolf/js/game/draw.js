// The draw list: world.items, rebuilt every step from the simulation, sorted by layer, all objects reused.
import { TOILETS, GADGETS, ANIMALS, STATICS, CRITTERS } from '../core/catalog.js';
import { lookOf } from './fx.js';
import { clamp } from './rules.js';

const LAYERS = 5, SMALL = 9.5;         // the radius `poo.<animal>.s` is modelled at (art/cast.js)
const N = { front: {}, lid: {}, toilet: {}, gadget: {}, part: {}, critter: {}, statics: {}, poo: {}, small: {}, food: {} };
for (const t in TOILETS) { N.toilet[t] = `toilet.${t}`; N.front[t] = `toilet.${t}.front`; N.lid[t] = `toilet.${t}.lid`; }
for (const g in GADGETS) { N.gadget[g] = `gadget.${g}`; for (const p of GADGETS[g].parts || []) N.part[g] = `gadget.${g}.${p}`; }
for (const c in CRITTERS) N.critter[c] = [`critter.${c}.0`, `critter.${c}.1`, `critter.${c}.hit`];
for (const s in STATICS) N.statics[s] = `static.${s}`;
for (const a in ANIMALS) { N.poo[a] = `poo.${a}`; N.small[a] = `poo.${a}.s`; }
// where the two ropes of a hanging toilet are tied: the top of whatever is furthest left and right (the tank and the rim, both walls of a potty)
const TIE = {}; for (const t in TOILETS) { const s = TOILETS[t].solids, l = s.reduce((a, b) => (b[0] < a[0] || (b[0] === a[0] && b[1] < a[1]) ? b : a)), r = s.reduce((a, b) => (b[2] > a[2] || (b[2] === a[2] && b[1] < a[1]) ? b : a)), end = (q, side) => [side < 0 ? q[0] + Math.min(12, (q[2] - q[0]) / 2) : q[2] - Math.min(8, (q[2] - q[0]) / 2), q[1] + 5]; TIE[t] = [end(l, -1), end(r, 1)]; }
const FLAG = ['golf.flag.0', 'golf.flag.1'], BEAT = { fly: 24, bat: 9, plane: 3, bubble: 2, roach: 12, rat: 7, duck: 2 };

/** Just fired upward, the poo is still inside him: the figure's bum is further along the way than where the poo starts. */
const inside = (p) => { const up = Math.max(0, -p.pvy / (Math.hypot(p.pvx, p.pvy) || 1)), d = (p.animal === 'elephant' ? 75 : 44) * up; return Math.hypot(p.b.x - p.x, p.b.y - p.y) < d; };

export class DrawList {
  constructor() { this.b = []; for (let i = 0; i < LAYERS; i++) this.b.push({ n: 0, l: [] }); this.items = []; this.n = 0; this.p = { x: 0, y: 0, a: 0 }; }
  start() { for (const b of this.b) b.n = 0; }
  add(s, x, y, a = 0, layer = 1, k = 1, fx = 1) {
    const b = this.b[layer], i = b.n++, o = b.l[i] || (b.l[i] = { s: '', x: 0, y: 0, a: 0, k: 1, fx: 1, al: 1, tint: 0, dmg: 0, glow: 0, layer });
    o.s = s; o.x = x; o.y = y; o.a = a; o.k = k; o.fx = fx; o.al = 1; o.tint = 0; o.dmg = 0; o.glow = 0; return o;
  }
  end() { let n = 0; const out = this.items; for (const b of this.b) for (let i = 0; i < b.n; i++) out[n++] = b.l[i]; this.n = n; }

  scene(sim, fx, time) {
    for (const e of sim.statics) this.add(N.statics[e.s], e.x, e.y, e.a, 1);
    for (const g of sim.gadgets) this.gadget(sim, g, fx, time);
    for (const T of sim.toilets) this.toilet(sim, T, fx, time);
    for (const e of sim.blocks) if (!e.gone) { const o = this.add(e.name, e.b.x, e.b.y, e.b.a, 1); o.dmg = e.dmg; if (e.rope != null) { const g = sim.gadgets[e.rope], h = e.s === 'ball' ? 30 : (e.b.h || 0) / 2; fx.band(g.x, g.y + 34, e.b.x + Math.sin(e.b.a) * h, e.b.y - Math.cos(e.b.a) * h, 3, 0xe9ddc6); } }
    for (const c of sim.critters) this.critter(sim, c, time);
    for (const f of sim.foods) if (!f.gone) { if (f.held) { const g = sim.gadgets.find((q) => q.t === 'balloon' && q.holds && q.holds.kind === 'food' && sim.foods[q.holds.index] === f); if (g) fx.band(g.x, g.y + 34, f.x, f.y - 12, 3, 0xe9ddc6); } const o = this.add(`food.${f.f}`, f.x, f.y + Math.sin(time * 2.4 + f.id) * 3, Math.sin(time * 1.7 + f.id) * 0.12, 1); o.glow = 0.12; }
    for (const s of fx.splats) this.splat(sim, s);
    const shot = sim.shot, look = shot ? lookOf(shot.fed) : null;
    for (const p of sim.poos) if (!p.hidden && !p.gone && !(p.main && p.airT < 0.2 && inside(p))) this.poo(p.animal, p.b.x, p.b.y, p.b.a, p.small ? p.r / SMALL : p.k, p.small, look, 1);
    for (const f of fx.flying) { const o = this.add(f.s, f.x, f.y, f.a, 2, 1, f.fx); o.al = clamp((1.7 - f.t) * 4, 0, 1); }
  }
  /** What is left of a stroke: no face, and sunk a little into what it lies on (layer 0 is behind the dirt). It goes along with a loose thing it lies on. */
  old(sim, o) {
    let x = o.x, y = o.y; if (o.id) { const e = sim.byId.get(o.id), b = e && !e.gone && (e.b || e); if (!b) return false; const c = Math.cos(b.a), n = Math.sin(b.a); x = b.x + o.dx * c - o.dy * n; y = b.y + o.dx * n + o.dy * c; }
    const it = this.add(N.small[o.animal], x, y + o.r * 0.22, o.a, 0, o.r / SMALL); it.tint = o.tint; return true;
  }
  poo(animal, x, y, a, k, small, look, fx) { const o = this.add(small ? N.small[animal] : N.poo[animal], x, y, a, 2, k, fx); if (look) { o.tint = look.tint; o.glow = look.glow; } return o; }
  splat(sim, s) {
    if (s.gone) return; let x = s.x, y = s.y, a = s.a;
    if (s.id) { const e = sim.byId.get(s.id); if (!e || e.gone) { s.gone = true; return; } const b = e.b || e, c = Math.cos(b.a), n = Math.sin(b.a); x = b.x + s.x * c - s.y * n; y = b.y + s.x * n + s.y * c; a = s.a + b.a; }
    const o = this.add(s.s, x, y, a, 1, s.k); o.tint = s.tint; o.al = 0.92;
  }
  toilet(sim, T, fx, time) {
    const d = TOILETS[T.t], sh = T.shake * T.shake * 0.05 * Math.sin(sim.t * 55), a = T.a + sh, f = T.face, q = sim.t - T.flushT, flushing = T.used && q < 1.3 && T.flushT > -5;
    const o = this.add(N.toilet[T.t], T.x, T.y, a, 1, 1, f); if (flushing) o.glow = 0.5 * (1 - q / 1.3);
    const r = this.add(N.front[T.t], T.x, T.y, a, 3, 1, f); r.glow = o.glow;
    if (d.lid) { const p = sim.lidPose(T, this.p); this.add(N.lid[T.t], p.x, p.y, p.a, T.lidA > 0.9 ? 1 : 3, 1, f); }
    if (T.goal && !T.used) { const S = d.sensor, lx = (S[0] + S[2]) / 2 * f, ly = S[3] - 10, c = Math.cos(T.a), n = Math.sin(T.a); this.add(FLAG[Math.floor(time * 5) & 1], T.x + lx * c - ly * n, T.y + lx * n + ly * c, a + Math.sin(time * 1.3) * 0.02, 1); }
    if (T.rope) { const c = Math.cos(T.a), n = Math.sin(T.a); for (const [tx, ty] of TIE[T.t]) { const lx = tx * f; fx.band(T.hx, T.hy, T.x + lx * c - ty * n, T.y + lx * n + ty * c, 5, 0xbA8056, 1); } }
  }
  critter(sim, c, time) {
    if (c.gone || !c.there) return; const d = CRITTERS[c.t], b = c.b, fr = Math.floor((time + c.id * 0.13) * BEAT[c.t]) & 1;
    if (c.t === 'bubble' && c.food) this.add(`food.${c.food}`, c.x, c.y, c.a, 1, 0.8);
    const hurt = sim.t - c.hurtT < 0.35 && c.hp < d.hp;
    this.add(N.critter[c.t][hurt ? 2 : fr], b ? b.x : c.x, b ? b.y : c.y, d.kind === 'walk' ? c.na : b ? b.a : c.a, d.kind === 'fly' ? 2 : 1, 1, c.fx);
  }
  gadget(sim, g, fx, time) {
    const b = g.b;
    switch (g.t) {
      case 'bouncer': this.add(N.gadget.bouncer, g.x, g.y, g.a, 1, 1 + 0.12 * g.pulse * Math.sin(g.pulse * 9)); break;
      case 'fan': this.add(N.gadget.fan, g.x, g.y, g.a, 1); this.add(N.part.fan, g.x, g.y, g.a + time * 17, 1); break;
      case 'pipe': for (let k = 0; k < 2; k++) { const x = k ? g.x2 : g.x, y = k ? g.y2 : g.y, a = k ? g.a2 : g.a; this.add(N.gadget.pipe, x - Math.cos(a) * 28, y - Math.sin(a) * 28, a, 1); this.add(N.part.pipe, x, y, a, 3, 1 + 0.1 * g.pulse); } break;
      case 'spinner': this.add(N.gadget.spinner, g.x, g.y, g.a, 1); this.add(N.part.spinner, g.x, g.y, 0, 1); break;
      case 'mover': this.add(N.gadget.mover, g.x, g.y, 0, 1); break;
      case 'seesaw': this.add(N.part.seesaw, g.x0, g.y0, 0, 1); this.add(N.gadget.seesaw, b.x, b.y, b.a, 1); break;
      case 'beans': if (!g.gone) { const o = this.add(N.gadget.beans, b.x, b.y, b.a, 1, g.fuse >= 0 ? 1.12 : 1); if (g.fuse >= 0) o.glow = 1; } break;
      case 'lever': { const u = g.on ? clamp((sim.t - g.onT) * 7, 0, 1) : 0, a = g.a + 0.75 * u, h = GADGETS.lever.h / 2; this.add(N.gadget.lever, g.x + Math.sin(a) * h - Math.sin(g.a) * h, g.y + Math.cos(g.a) * h - Math.cos(a) * h, a, 1); break; }
      case 'gate': this.add(N.gadget.gate, g.x, g.y, g.a, 0); break;
      case 'balloon': if (!g.gone) { this.add(N.gadget.balloon, g.x + Math.sin(time * 1.3 + g.i) * 2, g.y + Math.sin(time * 1.9 + g.i) * 3, Math.sin(time * 1.1 + g.i) * 0.06, 2); } break;
    }
  }
}
