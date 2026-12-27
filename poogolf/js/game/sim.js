// The simulation: everything on a hole that moves, breaks and plops, and the one poo that is played. No figures, no camera, no drawing.
// One Sim is played; another (a "ghost") is loaded from the same snapshot to try strokes (debug.simulate). Before every stroke the played
// Sim is rebuilt from its own snapshot too, so a tried stroke and the real one come out the same to the last bit.
import { ANIMALS, MATERIALS, SHAPES, STATICS, TOILETS, CRITTERS, GADGETS, GOLF, PHYS } from '../core/catalog.js';
import { createPhys } from '../phys/index.js';
import { POO, CAT, WORLD_MASK, Rng, speedOf, clamp } from './rules.js';

export const H = 1 / PHYS.hz;
export const FLUSH = 1.2, TRAY = 3, DIVE = 2.45;      // seconds a flush takes; foods in the tray; how long the cup stays open after the plop (he jumps in after it)
const BLOCKED = 0.9;                       // a poo fits where nothing comes nearer to its middle than this much of its radius
// Damage. A poo's blow = reduced mass x closing speed x HIT. Loose things that knock together hurt only above SOFT units/s (a fall of about
// 45 units), at KNOCK, more under something heavier: so what is merely thrown off a tower lies there as rubble, and what is crushed or falls far breaks.
const HIT = 0.8e-4, KNOCK = 0.55e-4, SOFT = 350;
const MOST = { wood: 0.72, tile: 0.4 };      // the most the blows of one shot take from a whole piece, unless it is supercharged: these want a second shot
const THROUGH = 0.45;                        // how much of its speed a poo keeps on breaking something as heavy as nothing
const FAN = 1;
const LID = 1.7e-4, LID_KNOCK = 340;                 // a rabbit's pellet does it above about 1450 units/s, a cube or a cow pat above 520
export const DIRT = { kind: 'dirt', id: 0, m: 'dirt' };

/* ------------------------------------------------------------------ a level as a snapshot: plain data, no bodies */
export function levelSnapshot(L, terrain, { seed = 1, held = [] } = {}) {
  let id = 1;
  const S = { t: 0, rng: new Rng(seed).s, terrain, W: L.W, H: L.H, nextId: 0, blocks: [], statics: [], toilets: [], critters: [], foods: [], gadgets: [], held: held.slice(0, TRAY), ponds: pondsOf(L, terrain), far: L.far ?? L.W - 80, cup: -1 };
  for (const o of L.statics || []) if (STATICS[o.s]) S.statics.push({ kind: 'static', id: id++, s: o.s, x: o.x, y: o.y, a: o.a || 0 });
  (L.gadgets || []).forEach((o, i) => {
    const d = GADGETS[o.t]; if (!d) { S.gadgets.push({ kind: 'gadget', id: id++, t: 'none', i, x: 0, y: 0, a: 0 }); return; }
    const g = { kind: 'gadget', id: id++, t: o.t, i, x: o.x, y: o.y, a: o.a || 0, x0: o.x, y0: o.y, a0: o.a || 0, x2: o.x2 ?? o.x, y2: o.y2 ?? o.y, a2: o.a2 || 0, speed: o.speed ?? d.speed ?? 0, gate: o.gate ?? -1, holds: o.holds || null, on: false, gone: false, onT: 0, vx: 0, vy: 0, av: 0, hitT: -9, pulse: 0, fuse: -1 };
    if (o.t === 'beans') g.mass = d.w * d.h * 0.9;
    S.gadgets.push(g);
  });
  (L.blocks || []).forEach((o, i) => {
    const m = MATERIALS[o.m], d = SHAPES[o.s]; if (!m || !d) { S.blocks.push({ kind: 'block', id: id++, i, gone: true }); return; }
    const area = d.shape === 'circle' ? Math.PI * d.r * d.r : d.shape === 'poly' ? d.w * d.h / 2 : d.w * d.h;
    S.blocks.push({ kind: 'block', id: id++, i, m: o.m, s: o.s, name: `b.${o.m}.${o.s}`, x: o.x, y: o.y, a: o.a || 0, vx: 0, vy: 0, av: 0, slp: false, hp: m.hp, dmg: 0, took: 0, tookAt: -9, mass: area * m.density, ext: d.r || Math.hypot(d.w, d.h) / 2, slick: false, gone: false, rope: null });
  });
  (L.toilets || []).forEach((o, i) => {
    const d = TOILETS[o.t] || TOILETS.toilet, t = TOILETS[o.t] ? o.t : 'toilet', face = o.face === -1 ? -1 : 1;
    const T = { kind: 'toilet', id: id++, i, t, x: o.x, y: o.y, a: o.a || 0, a0: o.a || 0, face, goal: o.goal !== false, used: false, by: -1, flushT: -9, lid: !!(o.lid && d.lid), lidA: o.lid ? 0 : 1, lidV: 0, lidOpen: !o.lid, ride: -1, dx: 0, dy: 0, hx: 0, hy: 0, rope: 0, th: 0, om: 0, energy: 0, balloon: -1, fall: false, vy: 0, landY: 0, vx: 0, av: 0, shake: 0 };
    if (o.on != null && S.gadgets[o.on]) { T.ride = o.on; T.dx = o.x - S.gadgets[o.on].x; T.dy = o.y - S.gadgets[o.on].y; }
    if (o.hang) hangUp(T, o.hang.x, o.hang.y);
    S.toilets.push(T);
  });
  (L.critters || []).forEach((o, i) => {
    const d = CRITTERS[o.t]; if (!d) return;
    const x2 = o.x2 ?? o.x, y2 = o.y2 ?? o.y, r = d.r || Math.max(d.w, d.h) / 2;
    S.critters.push({ kind: 'critter', id: id++, i, t: o.t, x: o.x, y: o.y, a: 0, vx: 0, vy: 0, av: 0, x0: o.x, y0: o.y, x2, y2, dir: x2 < o.x ? -1 : 1, hp: d.hp, hurtT: -9, food: o.food || null, gone: false, there: true, r, mass: (d.r ? Math.PI * d.r * d.r : d.w * d.h) * 0.5, stand: 0, na: 0, fx: 1, ph: i * 1.7 });
  });
  for (const o of L.food || []) S.foods.push({ kind: 'food', id: id++, f: o.id, x: o.x, y: o.y, vy: 0, fall: false, gone: false, held: false });
  for (const g of S.gadgets) if (g.t === 'balloon' && g.holds) {
    const { kind, index } = g.holds;
    if (kind === 'block' && S.blocks[index] && !S.blocks[index].gone) S.blocks[index].rope = g.i;
    if (kind === 'toilet' && S.toilets[index]) { const T = S.toilets[index]; hangUp(T, g.x, g.y); T.balloon = g.i; }
    if (kind === 'food' && S.foods[index]) S.foods[index].held = true;
  }
  S.cup = S.toilets[L.cup] ? L.cup : S.toilets.findIndex((T) => T.goal); S.toilets.forEach((T, i) => { T.goal = i === S.cup; if (T.goal && T.lid) { T.lid = false; T.lidOpen = true; T.lidA = 1; } });
  S.nextId = id;
  return S;
}
/** The water: [{ x0, x1, y, depth }], depth: how far down it goes at its deepest. */
export function pondsOf(L, terrain) {
  const out = []; for (const p of L.ponds || []) { if (!p || !(p.x1 > p.x0) || !isFinite(p.y)) continue; let d = 0; for (let x = p.x0 + 4; x < p.x1; x += 12) if (!terrain.solid(x, p.y + 1)) d = Math.max(d, terrain.floor(x, p.y + 1) - p.y); out.push({ x0: p.x0, x1: p.x1, y: p.y, depth: d || 60 }); } return out;
}
function hangUp(T, x, y) { T.hx = x; T.hy = y; T.rope = Math.max(10, Math.hypot(T.x - x, T.y - y)); T.th = Math.atan2(T.x - x, T.y - y); T.energy = 1 - Math.cos(T.th); }
const copyOf = (list) => { const out = new Array(list.length); for (let i = 0; i < list.length; i++) { const e = Object.assign({}, list[i]); e.b = null; if (e.kind === 'toilet') { e.parts = null; e.lidB = null; } if (e.kind === 'gadget') { e.b2 = null; e.joint = null; } out[i] = e; } return out; };

export class Sim {
  /** fx: { emit(type, x, y, props), ... } hooks for sound and picture, or null for a ghost. */
  constructor(snap, fx = null) { this.fx = fx; this.load(snap); }

  /* ---------------------------------------------------------------- save and load */
  save() {
    const grab = (e) => { const b = e.b; if (b && b.type === 'dynamic') { e.x = b.x; e.y = b.y; e.a = b.a; e.vx = b.vx; e.vy = b.vy; e.av = b.av; e.slp = b.asleep; } };
    this.blocks.forEach(grab); this.critters.forEach(grab); this.gadgets.forEach(grab);
    return { saved: true, t: this.t, rng: this.rng.s, terrain: this.terrain, W: this.W, H: this.H, nextId: this.nextId, blocks: copyOf(this.blocks), statics: copyOf(this.statics), toilets: copyOf(this.toilets), critters: copyOf(this.critters), foods: copyOf(this.foods), gadgets: copyOf(this.gadgets), held: this.held.slice(), ponds: this.ponds, far: this.far, cup: this.cup };
  }
  load(S) {
    const ph = this.phys = createPhys({ gravity: PHYS.g, iterations: 10, positionIterations: 4, sleep: true });
    this.t = S.t; this.rng = new Rng(1); this.rng.s = S.rng; this.terrain = S.terrain; this.W = S.W; this.H = S.H; this.nextId = S.nextId; this.ponds = S.ponds; this.far = S.far; this.cup = S.cup;
    this.blocks = copyOf(S.blocks); this.statics = copyOf(S.statics); this.toilets = copyOf(S.toilets); this.critters = copyOf(S.critters); this.foods = copyOf(S.foods); this.gadgets = copyOf(S.gadgets);
    this.held = S.held.slice();
    this.poos = []; this.booms = []; this.breaks = []; this.chains = []; this.shot = null; this.outcome = null; this.crumbT = -9; this.brokenN = 0; this.live = false; this.n = 0; this.stepN = Math.round(S.t * PHYS.hz);
    this.trace();
    for (const e of this.statics) { const d = STATICS[e.s]; e.b = ph.addBody({ shape: d.shape, w: d.w, h: d.h, r: d.r, pts: d.pts, x: e.x, y: e.y, a: e.a, type: 'static', friction: 0.6, restitution: 0.08, cat: CAT.STATIC, mask: 0xffff, user: e }); }
    for (const g of this.gadgets) this.buildGadget(g);
    for (const e of this.blocks) if (!e.gone) this.buildBlock(e);
    for (const T of this.toilets) this.buildToilet(T);
    for (const c of this.critters) if (!c.gone) this.buildCritter(c);
    this.byId = null; if (this.fx) { this.byId = new Map(); for (const l of [this.blocks, this.toilets, this.gadgets]) for (const e of l) this.byId.set(e.id, e); }
    if (S.saved) {              // what was asleep stays asleep, what was moving goes on moving
      ph.sleepAll();
      for (const l of [this.blocks, this.critters, this.gadgets]) for (const e of l) if (e.b && e.b.type === 'dynamic' && !e.slp) { ph.wake(e.b); e.b.vx = e.vx; e.b.vy = e.vy; e.b.av = e.av; }
    }
  }
  /** Before the first shot: let the towers find their feet, with the clock stopped. */
  rest() { for (let i = 0; i < 240; i++) { this.phys.step(H); if (i > 30 && !this.blocks.some((e) => !e.gone && !e.b.asleep && e.rope == null)) break; } }
  trace() {
    for (const c of this.chains) this.phys.removeChain(c);
    this.chains.length = 0;
    for (const l of this.terrain.outlines()) this.chains.push(this.phys.addChain(l.pts, { friction: 0.7, restitution: 0.08, loop: l.loop, oneSided: true, cat: CAT.DIRT, mask: 0xffff, user: DIRT }));
  }
  buildBlock(e) {
    const m = MATERIALS[e.m], d = SHAPES[e.s];
    e.b = this.phys.addBody({ shape: d.shape, w: d.w, h: d.h, r: d.r, pts: d.pts, x: e.x, y: e.y, a: e.a, vx: e.vx, vy: e.vy, av: e.av, type: 'dynamic', density: m.density, friction: e.slick ? 0.03 : m.friction, restitution: m.restitution, angularDamping: d.shape === 'circle' ? 0.8 : 0, cat: CAT.BLOCK, mask: 0xffff, user: e });
    if (e.rope != null) {
      const g = this.gadgets[e.rope]; if (!g || g.gone) { e.rope = null; return; }
      const h = (d.h || d.r * 2) / 2, tx = e.x + Math.sin(e.a) * h, ty = e.y - Math.cos(e.a) * h;
      if (!g.len) g.len = Math.max(4, Math.hypot(tx - g.x, ty - g.y));
      g.joint = this.phys.addJoint({ type: 'rope', a: e.b, b: null, ax: tx, ay: ty, bx: g.x, by: g.y, length: g.len });
    }
  }
  buildGadget(g) {
    const ph = this.phys, d = GADGETS[g.t]; if (!d || g.gone) return;
    const box = (type, o = {}) => ph.addBody({ shape: 'box', w: d.w, h: d.h, x: g.x, y: g.y, a: g.a, type, friction: 0.6, restitution: 0.05, cat: CAT.GADGET, mask: 0xffff, user: g, ...o });
    if (g.t === 'bouncer') g.b = box('static', { restitution: d.restitution, friction: 0.02 });
    else if (g.t === 'fan') g.b = box('static');
    else if (g.t === 'spinner') g.b = box('kinematic', { av: g.speed, friction: 0.4 });
    else if (g.t === 'mover') g.b = box('kinematic', { friction: 0.95 });
    else if (g.t === 'beans') g.b = box('dynamic', { density: 0.9, vx: g.vx, vy: g.vy, av: g.av });
    else if (g.t === 'lever') { if (!g.on) g.b = box('static'); }
    else if (g.t === 'gate') { const k = this.gateSlide(g); g.x = g.x0 + Math.sin(g.a0) * k; g.y = g.y0 - Math.cos(g.a0) * k; g.b = box('kinematic', { x: g.x, y: g.y }); }
    else if (g.t === 'seesaw') {
      const lim = 0.42, a = g.a;
      g.b = ph.addBody({ shape: 'box', w: d.w, h: d.h, x: g.x0, y: g.y0, a: 0, type: 'dynamic', density: 0.9, friction: 0.7, restitution: 0.05, angularDamping: 0.6, cat: CAT.GADGET, mask: 0xffff, user: g });
      g.joint = ph.addJoint({ type: 'hinge', a: g.b, b: null, x: g.x0, y: g.y0, min: -lim, max: lim });
      g.b.x = g.x; g.b.y = g.y; g.b.a = a; g.b.vx = g.vx; g.b.vy = g.vy; g.b.av = g.av; ph.wake(g.b);
    } else if (g.t === 'pipe') {
      // a short solid collar behind each mouth: from in front you go in, from behind you bounce off
      const collar = (x, y, a) => ph.addBody({ shape: 'box', w: 62, h: 84, x: x - Math.cos(a) * 42, y: y - Math.sin(a) * 42, a, type: 'static', friction: 0.5, restitution: 0.1, cat: CAT.GADGET, mask: 0xffff, user: g });
      g.b = collar(g.x, g.y, g.a); g.b2 = collar(g.x2, g.y2, g.a2);
    }
  }
  toiletMoves(T) { return T.ride >= 0 || T.rope > 0 || T.fall; }
  buildToilet(T) {
    const d = TOILETS[T.t], type = this.toiletMoves(T) ? 'kinematic' : 'static'; T.parts = [];
    for (const s of d.solids) {
      const lx = (s[0] + s[2]) / 2 * T.face, ly = (s[1] + s[3]) / 2, c = Math.cos(T.a), n = Math.sin(T.a);
      const b = this.phys.addBody({ shape: 'box', w: s[2] - s[0], h: s[3] - s[1], x: T.x + lx * c - ly * n, y: T.y + lx * n + ly * c, a: T.a, type, friction: 0.35, restitution: 0.08, cat: CAT.TOILET, mask: 0xffff & ~(CAT.TOILET | CAT.LID), user: T });
      b.lx = lx; b.ly = ly; T.parts.push(b);
    }
    if (d.lid && T.lid && (!T.lidOpen || T.lidA < 0.98)) this.addLid(T);
  }
  lidPose(T, out) {           // where the lid is: hinge at the back of the bowl, lidA 0 shut .. 1 leaning on the tank
    const l = TOILETS[T.t].lid, f = T.face, th = -1.62 * T.lidA, c = Math.cos(T.a), n = Math.sin(T.a);
    const lx = f * (l.hinge[0] + Math.cos(th) * l.len / 2), ly = l.hinge[1] + Math.sin(th) * l.len / 2;
    out.x = T.x + lx * c - ly * n; out.y = T.y + lx * n + ly * c; out.a = T.a + f * th; return out;
  }
  addLid(T) {
    const l = TOILETS[T.t].lid, p = this.lidPose(T, tmp);
    T.lidB = this.phys.addBody({ shape: 'box', w: l.len, h: l.thick, x: p.x, y: p.y, a: p.a, type: 'kinematic', friction: 0.4, restitution: 0.12, cat: CAT.LID, mask: CAT.POO | CAT.BLOCK | CAT.WALKER, user: { kind: 'lid', id: T.id, T } });
  }
  buildCritter(c) {
    const d = CRITTERS[c.t]; if (d.kind === 'fly') return;
    const walk = d.kind === 'walk';
    c.b = this.phys.addBody({ shape: d.shape, r: d.r, w: d.w, h: d.h, x: c.x, y: c.y, a: walk ? 0 : c.a, vx: c.vx, vy: c.vy, av: c.av, type: 'dynamic', density: 0.5, friction: walk ? 0.1 : 0.6, restitution: walk ? 0 : 0.3, fixedRotation: walk, angularDamping: walk ? 0 : 1.5, cat: CAT.WALKER, mask: 0xffff, user: c });
  }

  /* ---------------------------------------------------------------- one step of 1/120 s */
  step() {
    const h = H; this.n = ++this.stepN; this.t = this.stepN * h;
    this.moveGadgets(h); this.moveToilets(h); this.moveCritters(h);
    if (this.poos.length) this.pushPoos(h);
    if (this.live) this.windOnBlocks(h);
    this.phys.step(h);
    this.snapKinematics();
    this.readContacts();
    if (this.poos.length) { this.checkToilets(); this.checkWater(); this.checkPipes(); this.touchAir(); this.agePoos(h); }
    else if (this.live && this.n % 3 === 0) this.touchAir();
    this.finishStep(h);
  }
  emit(type, x, y, p) { if (this.fx) this.fx.emit(type, x, y, p); }

  /* ---------------------------------------------------------------- what moves by itself */
  moverAt(g, t, out) {
    const L = Math.hypot(g.x2 - g.x0, g.y2 - g.y0); if (L < 1) { out.x = g.x0; out.y = g.y0; return out; }
    const u = 0.5 - 0.5 * Math.cos(Math.PI * t * g.speed / L); out.x = g.x0 + (g.x2 - g.x0) * u; out.y = g.y0 + (g.y2 - g.y0) * u; return out;
  }
  gateSlide(g) { return g.on ? GADGETS.gate.h * 0.97 * ease(clamp((this.t - g.onT) / 0.55, 0, 1)) : 0; }
  moveGadgets(h) {
    for (const g of this.gadgets) {
      if (g.gone) continue;
      if (g.t === 'mover') { this.moverAt(g, this.t, tmp); g.vx = (tmp.x - g.x) / h; g.vy = (tmp.y - g.y) / h; g.x = tmp.x; g.y = tmp.y; g.b.vx = g.vx; g.b.vy = g.vy; } else if (g.t === 'spinner') { g.a += g.speed * h; g.b.av = g.speed; } else if (g.t === 'gate' && g.on) {
        const k = this.gateSlide(g), x = g.x0 + Math.sin(g.a0) * k, y = g.y0 - Math.cos(g.a0) * k; g.b.vx = (x - g.x) / h; g.b.vy = (y - g.y) / h; g.x = x; g.y = y;
      } else if (g.t === 'beans' && g.fuse >= 0 && this.t >= g.fuse) this.beansGo(g);
    }
  }
  beansGo(g) {
    g.gone = true; const x = g.b.x, y = g.b.y; g.x = x; g.y = y; this.phys.removeBody(g.b); g.b = null;
    if (this.fx) this.fx.beans(x, y);
    this.explode(x, y, GADGETS.beans.radius, GADGETS.beans.power, 'beans');
  }
  moveToilets(h) {
    for (const T of this.toilets) {
      if (T.shake > 0) T.shake = Math.max(0, T.shake - h * 2.5);
      if (T.lidB || T.lid) this.moveLid(T, h);
      if (!this.toiletMoves(T)) continue;
      const ox = T.x, oy = T.y, oa = T.a;
      if (T.ride >= 0) { const g = this.gadgets[T.ride]; T.x = g.x + T.dx; T.y = g.y + T.dy; } else if (T.fall) {
        T.vy += PHYS.g * h; T.y += T.vy * h; T.a += (T.a0 - T.a) * Math.min(1, h * 9);
        if (T.y >= T.landY) { T.y = T.landY; T.a = T.a0; T.fall = false; T.vy = 0; T.shake = 1; this.emit('hit', T.x, T.y + TOILETS[T.t].h / 2, { speed: 700, material: 'tile', damage: 0 }); if (this.fx) this.fx.dust(T.x, T.y + TOILETS[T.t].h / 2, 10); }
      } else {
        T.om += -(PHYS.g / T.rope) * Math.sin(T.th) * h;
        const e = 1 - Math.cos(T.th) + T.om * T.om * T.rope / (2 * PHYS.g);        // it keeps the swing it was given, and loses any it gets from knocks
        if (e > T.energy + 1e-4) T.om *= 1 - 0.55 * h;
        T.om = clamp(T.om, -5, 5); T.th += T.om * h; if (Math.abs(T.th) > 1.35) { T.th = Math.sign(T.th) * 1.35; T.om *= -0.3; }
        T.x = T.hx + Math.sin(T.th) * T.rope; T.y = T.hy + Math.cos(T.th) * T.rope; T.a = T.a0 - T.th * 0.6;
      }
      T.vx = (T.x - ox) / h; T.vy = T.fall ? T.vy : (T.y - oy) / h; T.av = (T.a - oa) / h;
      const c = Math.cos(T.a), n = Math.sin(T.a);
      for (const b of T.parts) { b.tx = T.x + b.lx * c - b.ly * n; b.ty = T.y + b.lx * n + b.ly * c; b.vx = (b.tx - b.x) / h; b.vy = (b.ty - b.y) / h; b.av = (T.a - b.a) / h; }
    }
  }
  moveLid(T, h) {
    if (T.lidOpen && T.lidA < 1) { T.lidV += (T.lidA < 0.8 ? 10 : 26) * h; T.lidA += Math.max(2.2, T.lidV) * h; if (T.lidA >= 1) { T.lidA = 1; T.lidV = 0; this.emit('lid', T.x, T.y - 30, { open: true, toilet: T.i }); if (T.lidB) { this.phys.removeBody(T.lidB); T.lidB = null; } } }
    if (T.lidB) { const b = T.lidB, p = this.lidPose(T, tmp); b.tx = p.x; b.ty = p.y; b.ta = p.a; b.vx = (p.x - b.x) / h; b.vy = (p.y - b.y) / h; b.av = (p.a - b.a) / h; }
  }
  /** The end of a flush: the lid drops, and stays shut. */
  dropLid(T) {
    if (!TOILETS[T.t].lid) { this.emit('lid', T.x, T.y, { open: false, toilet: T.i }); return; }
    T.lidOpen = false; T.lidA = 0; T.lidV = 0; T.lid = true; if (!T.lidB) this.addLid(T);
    this.emit('lid', T.x, T.y - 30, { open: false, toilet: T.i });
  }
  knockLid(T) { if (T.lid && !T.lidOpen && !T.used) { T.lidOpen = true; T.lidV = 3; } }
  snapKinematics() {          // kinematic bodies go exactly where they were sent, so nothing drifts
    for (const g of this.gadgets) { if (g.gone || !g.b) continue; if (g.t === 'mover' || g.t === 'gate') { g.b.x = g.x; g.b.y = g.y; if (g.t === 'gate') g.b.vx = g.b.vy = 0; } else if (g.t === 'spinner') { g.b.a = g.a; g.b.x = g.x; g.b.y = g.y; } }
    for (const T of this.toilets) { if (T.lidB && T.lidB.tx != null) { const b = T.lidB; b.x = b.tx; b.y = b.ty; b.a = b.ta; } if (this.toiletMoves(T)) for (const b of T.parts) if (b.tx != null) { b.x = b.tx; b.y = b.ty; b.a = T.a; } else ; else if (T.parts.length && T.parts[0].type === 'kinematic') for (const b of T.parts) b.vx = b.vy = b.av = 0; }
  }
  moveCritters(h) {
    const t = this.t;
    for (const c of this.critters) {
      if (c.gone) continue;
      const d = CRITTERS[c.t];
      if (d.kind === 'fly') { this.flyTo(c, d, t); continue; }
      if (d.kind !== 'walk') continue;
      const b = c.b; if (c.stand > 0) c.stand--;
      if (!c.stand) continue;
      const lo = Math.min(c.x0, c.x2), hi = Math.max(c.x0, c.x2), free = hi - lo < 10;
      if (c.dir > 0 && b.x > (free ? c.x0 + 160 : hi)) c.dir = -1; else if (c.dir < 0 && b.x < (free ? c.x0 - 160 : lo)) c.dir = 1;
      if ((this.n + c.id) % 10 === 0) { const ex = b.x + c.dir * (d.w / 2 + 8); if (!this.phys.raycast(ex, b.y, ex, b.y + d.h / 2 + 36, CAT.DIRT | CAT.STATIC | CAT.BLOCK | CAT.GADGET)) c.dir = -c.dir; }
      const v = d.speed * (t - c.hurtT < 0.4 ? 0 : 1) * c.dir; b.vx += (v - b.vx) * Math.min(1, h * 14); c.fx = c.dir;
      if (b.asleep) this.phys.wake(b);
    }
  }
  flyTo(c, d, t) {            // flying things keep to a path that depends only on the time
    const ox = c.x; t += c.ph;
    if (c.t === 'fly') { const k = Math.sin(t * 0.9) * 0.5 + 0.5; c.x = c.x0 + (c.x2 - c.x0) * k + Math.sin(t * 3.1) * 34 + Math.sin(t * 7.3 + 1) * 14; c.y = c.y0 + (c.y2 - c.y0) * k + Math.sin(t * 4.3 + 2) * 22 + Math.sin(t * 6.1) * 12; c.a = Math.sin(t * 5) * 0.3; } else if (c.t === 'bubble') { const L = Math.hypot(c.x2 - c.x0, c.y2 - c.y0), k = L > 10 ? 0.5 - 0.5 * Math.cos(Math.PI * t * d.speed / L) : 0; c.x = c.x0 + (c.x2 - c.x0) * k + Math.sin(t * 0.7) * 16; c.y = c.y0 + (c.y2 - c.y0) * k + Math.sin(t * 1.1 + 1) * 12; c.a = Math.sin(t * 0.8) * 0.15; } else if (c.t === 'bat') {
      const L = Math.max(60, Math.hypot(c.x2 - c.x0, c.y2 - c.y0)), k = 0.5 - 0.5 * Math.cos(Math.PI * t * d.speed / L); c.x = c.x0 + (c.x2 - c.x0) * k; c.y = c.y0 + (c.y2 - c.y0) * k + Math.sin(t * 5) * 14; c.a = 0;
    } else {                  // the paper plane: across, away for a while, across again
      let ax = c.x0, bx = c.x2, ay = c.y0, by = c.y2; if (Math.abs(bx - ax) < 10) { ax = -60; bx = this.W + 60; by = ay; }
      const L = Math.hypot(bx - ax, by - ay), go = L / d.speed, u = (t % (go + 4)) / go; c.there = u < 1; const k = Math.min(1, u); c.x = ax + (bx - ax) * k; c.y = ay + (by - ay) * k + Math.sin(k * 14) * 18; c.a = Math.atan2(by - ay, Math.abs(bx - ax)) + Math.cos(k * 14) * 0.12; c.fx = bx > ax ? 1 : -1; return;
    }
    if (Math.abs(c.x - ox) > 0.02) c.fx = c.x > ox ? 1 : -1;
  }

  /* ---------------------------------------------------------------- the poo in the air */
  /** The stroke. o: { angle, power, animal, fed: [ids], x, y (where his feet are), side: 1 | -1 (which way his butt points; left out: the way the poo goes) } */
  fire(o) {
    const animal = ANIMALS[o.animal] ? o.animal : 'rabbit', fed = o.fed || [], has = (f) => fed.reduce((n, q) => n + (q === f ? 1 : 0), 0);
    const s = this.shot = { t0: this.t, animal, fed, chili: has('chili'), sprinkles: has('sprinkles'), nut: has('nut'), gum: has('gum'), magnet: has('magnet'), lemon: has('lemon'), prune: has('prune'), ...flightOf(animal, fed), count: 1 + 2 * has('sprinkles'), main: null, bounces: 0, ended: null };
    this.live = true; this.outcome = null; this.brokenN = 0; for (const c of this.critters) c.hurtT = -9;
    const at = this.startAt(o.x, o.y, o.side || sideOf(o.angle), s.r), v = speedOf(o.power) * s.fast, n = s.count, mid = n - 1 >> 1;
    for (let i = 0; i < n; i++) {
      const a = o.angle + (i - mid) * 0.075, p = this.addPoo({ animal, x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, main: true });      // one of them always flies where he aimed
      if (at.inside) { p.clearing = true; p.b.mask = CLEAR; }
      if (i === mid) s.main = p;
    }
    return s;
  }
  /** Where the poo starts for somebody standing at (x, y): out of his butt; or as near to it as there is room, going from the spot his last poo lay on. */
  startAt(x, y, side, r) {
    const bx = x + side * GOLF.butt.back, by = y - Math.max(GOLF.butt.up, r + 3), x0 = x, y0 = y - r - 0.5, n = Math.max(1, Math.ceil(Math.hypot(bx - x0, by - y0) / 6)), out = { x: x0, y: y0, inside: false }; let ok = false;
    for (let i = 0; i <= n; i++) { const px = x0 + (bx - x0) * i / n, py = y0 + (by - y0) * i / n; if (this.blocked(px, py, r, FIXED_MASK)) { if (ok) break; continue; } ok = true; out.x = px; out.y = py; }
    out.inside = this.blocked(out.x, out.y, r, LOOSE_MASK); return out;
  }
  /** Is there something of these kinds where a poo of this size would be? */
  blocked(x, y, r, mask) {
    const q = r * BLOCKED;
    if (mask & CAT.DIRT) { const T = this.terrain; if (T.solid(x, y)) return true; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; if (T.solid(x + Math.cos(a) * q, y + Math.sin(a) * q)) return true; } }
    const l = this.phys.query(x - r, y - r, x + r, y + r, this.askList || (this.askList = [])); let hit = false; for (const b of l) if ((b.cat & mask) && !b.sensor && gapTo(b, x, y) < q) { hit = true; break; } l.length = 0; return hit;
  }
  /** One flying piece. small: a lump, r its size. */
  addPoo({ animal, x, y, vx, vy, main = false, small = false, r = 0, density = 0, rest = -1, fric = -1 }) {
    const s = this.shot, d = ANIMALS[animal].poo, q = POO[animal], box = d.shape === 'box' && !small, size = small ? r : s.r;
    const p = { kind: 'poo', id: this.nextId++, animal, main, small, r: size, box, k: size / (d.r || d.w / 2), b: null, t0: this.t, touched: [], toiletTouch: [], eaten: 0, lands: 0, airT: 0, onT: -1, onN: 0, now: 0, still: 0, first: -1, greased: false, pipe: null, pipeCd: 0, gone: false, end: null, pvx: vx, pvy: vy, grav: small ? 1 : s.light, damp: q.damp, loss: q.loss, x, y, a: 0, trail: 0, hidden: false, clearing: false, sup: null, supX: 0, supY: 0, supNy: 0 };
    let den = density || d.density; den *= s.dense; if (s.big > 1 && !small) den *= 0.55;
    p.mass = den * (box ? 4 * p.r * p.r : Math.PI * p.r * p.r); p.den = den;
    p.rest = rest >= 0 ? rest : s.gum ? 0.9 : q.rest; p.fric = fric >= 0 ? fric : s.gum ? 0.3 : q.fric; p.rolling = small ? 0.1 : q.rolling;
    if (s.gum) { p.loss = 0.08; p.damp = 0.4; }
    this.bodyFor(p, x, y, vx, vy, 0, vx >= 0 ? 3 : -3);
    this.poos.push(p); return p;
  }
  bodyFor(p, x, y, vx, vy, a, av) {
    if (p.b) this.phys.removeBody(p.b);
    p.b = this.phys.addBody({ shape: p.box ? 'box' : 'circle', r: p.r, w: p.r * 2, h: p.r * 2, x, y, a, vx, vy, av, type: 'dynamic', density: p.den, friction: p.fric, restitution: p.rest, rolling: p.rolling, bullet: true, gravityScale: p.grav, cat: CAT.POO, mask: POO_MASK, user: p });
  }
  loose() { const out = this.looseList || (this.looseList = []); out.length = 0; for (const e of this.blocks) if (!e.gone) out.push(e); for (const c of this.critters) if (!c.gone && c.b) out.push(c); for (const g of this.gadgets) if (!g.gone && (g.t === 'beans' || g.t === 'seesaw')) out.push(g); return out; }
  shove(b, dvx, dvy, dav) { this.phys.wake(b); b.vx += dvx; b.vy += dvy; b.av += dav; }

  pushPoos(h) {
    const s = this.shot, t = this.t;
    for (const p of this.poos) {
      if (p.gone) continue; const b = p.b;
      if (p.hidden) { if (t >= p.pipe.t) this.leavePipe(p); else { b.vx = b.vy = 0; } continue; }
      if (p.clearing && !this.blocked(b.x, b.y, p.r, LOOSE_MASK)) { p.clearing = false; b.mask = POO_MASK; }
      if (s.magnet && !p.small && t - p.t0 > MAGNET_AT) this.magnet(b, h, s.magnet);
      this.fanOn(b, h, s.nut ? 0.5 : 1);
      if (p.onN > 3) { const u = p.sup, k = Math.exp(-p.damp * h), ux = u ? u.vx : 0; b.vx = ux + (b.vx - ux) * k; b.av *= k; }
      const v = Math.hypot(b.vx, b.vy); if (v > 3500) { b.vx *= 3500 / v; b.vy *= 3500 / v; }
      p.pvx = b.vx; p.pvy = b.vy; p.airT += h;
    }
  }
  /** Toward the cup, from 1000 units away. b: a body, or anything with x, y, vx, vy (the dotted preview). */
  magnet(b, h, n) {
    const T = this.toilets[this.cup]; if (!T || T.used) return; const m = this.mouthOf(T, tmp), best = Math.hypot(m.x - b.x, m.y - b.y); if (best > 1000) return;
    // steer: aim at a point over the mouth while beside or below it, at the bowl once above
    const above = b.y < m.y - 20, tx = m.x, ty = above ? m.y + 20 : m.y - 130, d = Math.hypot(tx - b.x, ty - b.y) || 1, pull = (5200 * (1 - best / 1150)) * n;
    b.vx += ((tx - b.x) / d) * pull * h; b.vy += ((ty - b.y) / d) * pull * h;
    const nx = -(ty - b.y) / d, ny = (tx - b.x) / d, side = b.vx * nx + b.vy * ny, k = side * Math.min(1, h * 5 * (1 - best / 1000)); b.vx -= nx * k; b.vy -= ny * k;
  }
  mouthOf(T, out) { const m = TOILETS[T.t].mouth, lx = (m[0][0] + m[1][0]) / 2 * T.face, ly = (m[0][1] + m[1][1]) / 2, c = Math.cos(T.a), n = Math.sin(T.a); out.x = T.x + lx * c - ly * n; out.y = T.y + lx * n + ly * c; return out; }
  fanOn(b, h, k, quiet = false) {
    const d = GADGETS.fan;
    for (const g of this.gadgets) {
      if (g.t !== 'fan') continue;
      const dx = b.x - g.x, dy = b.y - g.y, c = Math.cos(g.a), n = Math.sin(g.a), along = dx * c + dy * n, side = -dx * n + dy * c;
      if (along < 0 || along > d.reach + 38 || Math.abs(side) > d.width / 2 + 10) continue;
      const f = d.push * FAN * k * (1.15 - 0.4 * along / (d.reach + 38)) * (Math.abs(side) > d.width / 2 - 15 ? 0.5 : 1); b.vx += c * f * h; b.vy += n * f * h;
      if (quiet) continue; if (k > 0.46 && this.t - g.hitT > 0.5) { this.emit('fan', b.x, b.y, {}); } if (k > 0.46) g.hitT = this.t;
    }
  }
  windOnBlocks(h) { let any = false; for (const g of this.gadgets) if (g.t === 'fan') any = true; if (!any) return; for (const e of this.blocks) if (!e.gone && !e.b.asleep && MATERIALS[e.m].density < 0.6) this.fanOn(e.b, h, 0.45); }

  /* ---------------------------------------------------------------- contacts */
  readContacts() {
    const C = this.phys.contacts, n = this.phys.contactN; for (const p of this.poos) { p.now = 0; p.supNy = 0; }
    for (let i = 0; i < n; i++) {
      const c = C[i], ua = c.a && c.a.user, ub = c.b && c.b.user; if (!ua || !ub) continue;
      if (ua.kind === 'critter' && c.ny > 0.5) { ua.stand = 8; ua.na = Math.atan2(-c.nx, c.ny); } else if (ub.kind === 'critter' && c.ny < -0.5) { ub.stand = 8; ub.na = Math.atan2(c.nx, -c.ny); }
      if (ua.kind === 'critter' && Math.abs(c.nx) > 0.75 && ua.b && ub.kind !== 'poo') { if (c.nx * ua.dir > 0) ua.dir = -ua.dir; } else if (ub.kind === 'critter' && Math.abs(c.nx) > 0.75 && ub.b && ua.kind !== 'poo') { if (-c.nx * ub.dir > 0) ub.dir = -ub.dir; }
      if (!this.live) continue;
      if (ua.kind === 'poo') this.pooHits(ua, ub, c, 1); else if (ub.kind === 'poo') this.pooHits(ub, ua, c, -1);
      else {
        if (ua.kind === 'toilet' && ua.rope) this.nudge(ua, c, -1); else if (ub.kind === 'toilet' && ub.rope) this.nudge(ub, c, 1);
        if (c.began && c.speed > 90) this.knock(ua, ub, c);
      }
    }
    for (const p of this.poos) p.onN = p.now ? p.onN + 1 : 0;
  }
  nudge(T, c, sign) { if (c.impulse > 0) T.om += clamp(sign * c.nx * c.impulse / (c.a.invMass || c.b.invMass ? 1 : 1) * (c.a.type === 'dynamic' ? c.a.invMass * (c.a.user.mass || 1000) : c.b.invMass * (c.b.user.mass || 1000)) / 42000 / T.rope, -1.5, 1.5); }
  /** Two loose things (or one and the world) knock together. */
  knock(a, b, c) {
    const ma = c.a.invMass ? a.mass || 1000 : Infinity, mb = c.b.invMass ? b.mass || 1000 : Infinity;
    if (ma === Infinity && mb === Infinity) return;
    const mu = ma === Infinity ? mb : mb === Infinity ? ma : ma * mb / (ma + mb), J = mu * Math.max(0, c.speed - SOFT) * KNOCK;
    let loud = false;
    if (a.kind === 'block') { loud = true; this.hurtBlock(a, J * crush(mb, ma) / (1 + ma / 3000), false); } if (b.kind === 'block') { loud = true; this.hurtBlock(b, J * crush(ma, mb) / (1 + mb / 3000), false); }
    if (a.kind === 'critter' && c.speed > (b.kind === 'block' ? 200 : 380)) this.hurtCritter(a, c.speed > 500 ? 3 : 1, 0, -200); if (b.kind === 'critter' && c.speed > (a.kind === 'block' ? 200 : 380)) this.hurtCritter(b, c.speed > 500 ? 3 : 1, 0, -200);
    if (a.t === 'beans' && c.speed > 330) this.light(a, 0.05); if (b.t === 'beans' && c.speed > 330) this.light(b, 0.05);
    if (a.t === 'lever' && c.speed > 120) this.pullLever(a); if (b.t === 'lever' && c.speed > 120) this.pullLever(b);
    if (a.kind === 'lid' && mu * c.speed * LID * 0.38 > LID_KNOCK * 0.4) this.knockLid(a.T); if (b.kind === 'lid' && mu * c.speed * LID * 0.38 > LID_KNOCK * 0.4) this.knockLid(b.T);
    if (loud && this.fx && c.speed > 130) { const e = a.kind === 'block' ? a : b; this.emit('hit', c.x, c.y, { speed: c.speed, material: e.m, damage: J }); if (c.speed > 260) this.fx.dust(c.x, c.y, 2); }
  }
  hurtBlock(e, dmg, hard) {        // hard: a blow with no upper limit (a supercharge, a bang) or false
    if (e.gone || !this.live) return; const m = MATERIALS[e.m]; if (m.hp === Infinity) return;
    if (dmg < m.hp * 0.1 || e.hp <= 0) return; if (!hard && MOST[e.m]) { if (e.tookAt !== this.shot.t0) { e.tookAt = this.shot.t0; e.took = 0; } dmg = Math.min(dmg, m.hp * MOST[e.m] - e.took); e.took += dmg; if (dmg <= 0) return; }
    e.hp -= dmg; e.dmg = clamp(1 - e.hp / m.hp, 0, 1); if (e.hp <= 0) this.breaks.push(e);
  }
  hurtCritter(c, n, vx, vy) {
    if (c.gone || !this.live) return; if (this.t - c.hurtT < 0.22) return; c.hurtT = this.t; c.hp -= n;
    const b = c.b, x = b ? b.x : c.x, y = b ? b.y : c.y;
    if (c.hp > 0) { this.emit('hit', x, y, { speed: 300, material: 'critter', damage: n }); if (this.fx) this.fx.text(x, y - 30, 'ow', 'damage'); return; }
    c.gone = true; c.x = x; c.y = y; if (b) { this.phys.removeBody(b); c.b = null; }
    this.emit('critter', x, y, { id: c.t });
    if (this.fx) this.fx.knocked(c, vx, vy);
    if (c.food && !this.gain(c.food, x, y)) this.foods.push({ kind: 'food', id: this.nextId++, f: c.food, x, y, vy: 0, fall: true, gone: false, held: false });      // no room in the tray: it drops, and lies there
  }
  light(g, d) { if (g.fuse < 0) g.fuse = this.t + d; }
  pullLever(g) {
    if (g.on) return; g.on = true; g.onT = this.t; if (g.b) { this.phys.removeBody(g.b); g.b = null; }
    const G = this.gadgets[g.gate]; if (G && G.t === 'gate' && !G.on) { G.on = true; G.onT = this.t; }
    this.emit('hit', g.x, g.y, { speed: 400, material: 'iron', damage: 0, lever: true }); if (this.fx && G) this.fx.dust(G.x, G.y, 6);
  }

  pooHits(p, o, c, sign) {
    if (p.gone || p.hidden) return; const b = p.b, nx = c.nx * sign, ny = c.ny * sign, first = c.began, speed = c.speed;      // the normal points from the poo into the other thing
    const t = this.t; p.now = 1; p.onT = t;
    const isT = o.kind === 'toilet' || o.kind === 'lid', oid = o.id;
    if (o.kind === 'toilet' && o.rope && c.impulse > 0) o.om += clamp(nx * c.impulse * b.invMass * p.mass / 42000 / o.rope, -1.2, 1.2);
    if (o.kind === 'toilet' && o.used && t - o.flushT < 0.05) return;
    if (isT) { if (!p.toiletTouch.includes(oid)) p.toiletTouch.push(oid); if (o.kind === 'toilet' && first && speed > 160) { o.shake = Math.min(1, o.shake + speed / 1600); } } if (SCENERY(o) && !p.touched.includes(oid)) p.touched.push(oid);
    if (ny > 0.35 && ny > p.supNy) { p.supNy = ny; p.sup = c.a === b ? c.b : c.a; }
    if (!first) return;
    if (p.first < 0) p.first = t;
    const s = this.shot, mat = o.kind === 'block' ? o.m : o.kind === 'toilet' || o.kind === 'lid' ? 'tile' : o.t === 'bouncer' ? 'rubber' : o.kind === 'gadget' ? 'iron' : o.kind === 'static' ? 'tile' : o.kind;
    const mB = c.a === b ? c.b : c.a, om = o.mass || 0, mu = om && mB.invMass ? p.mass * om / (p.mass + om) : p.mass;
    let J = mu * speed * HIT; if (p.small) J *= 1.6; if (p.main && speed > 110) s.bounces++;
    // lemon: straight through
    if (s.lemon && p.eaten < 3 * s.lemon && (o.kind === 'block' || o.kind === 'lid' || o.t === 'gate' || o.t === 'spinner')) { this.eat(p, o, c); return; }
    if (first && this.fx) { this.fx.splat(p, o, c.x, c.y, nx, ny, speed); if (speed > 110) this.emit(mat === 'rubber' || o.kind !== 'block' ? 'bounce' : 'hit', c.x, c.y, { speed, material: mat, damage: J }); }
    if (o.t === 'bouncer') { o.pulse = 1; } if (o.kind === 'block' && o.m === 'rubber') this.emit('bounce', c.x, c.y, { speed, material: 'rubber' });
    if (o.kind === 'block') {
      const was = o.hp; this.hurtBlock(o, J / (1 + om / 3000), !!s.nut);
      if (o.hp <= 0 && was > 0) { const keep = s.nut ? clamp(p.mass / (p.mass + om) + 0.22, 0, 0.93) : THROUGH * p.mass / (p.mass + om) + 0.1; b.vx += (p.pvx * keep - b.vx) * keep; b.vy += (p.pvy * keep - b.vy) * keep; }
    } else if (o.kind === 'critter') { this.hurtCritter(o, (speed < 380 ? 1 : speed < 850 ? 2 : 3) + (p.mass > 4000 ? 1 : 0), p.pvx * 0.6, p.pvy * 0.4 - 220); b.vx = b.vx * 0.3 + p.pvx * 0.6; b.vy = b.vy * 0.3 + p.pvy * 0.6; return; } else if (o.t === 'beans') { if (speed > 140) this.light(o, 0.03); } else if (o.t === 'lever') { this.pullLever(o); b.vx = p.pvx * 0.85; b.vy = p.pvy * 0.85; return; } else if (o.kind === 'lid') { if (mu * speed * LID > LID_KNOCK) this.knockLid(o.T); }
    // what happens where it lands. The inside of a toilet is not a landing: it is on its way in.
    if (o.kind === 'toilet' || (o.kind === 'lid' && o.T.used)) return;
    p.lands++;
    // it is soft: a landing takes speed out of it, the harder the more. Off rubber it goes as it came.
    if (mat !== 'rubber' && p.loss > 0) { const k = 1 - p.loss * clamp(speed / SPLAT, 0, 1), tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, vn = b.vx * nx + b.vy * ny, kn = 1 - 0.4 * (1 - k); b.vx = tx * vt * k + nx * vn * kn; b.vy = ty * vt * k + ny * vn * kn; b.av *= k; }
    if (s.chili && !p.small && p.lands > (s.gum ? 2 : 0)) { this.booms.push({ p, x: c.x, y: c.y, nx, ny }); return; }
    if (s.prune && !p.small && !p.greased) { p.greased = true; this.booms.push({ p, x: c.x, y: c.y, nx, ny }); }
  }
  eat(p, o, c) {
    p.eaten++; const b = p.b; b.vx = p.pvx; b.vy = p.pvy;
    if (o.kind === 'block') { if (!o.gone && !this.breaks.includes(o)) { o.hp = 0; o.eaten = true; this.breaks.push(o); } } else if (o.kind === 'lid') { const T = o.T; T.lidOpen = true; T.lidA = 1; if (T.lidB) { const q = T.lidB; T.lidB = null; this.later.push(q); } this.emit('lid', T.x, T.y - 30, { open: true, toilet: T.i }); } else if (!o.gone) { o.gone = true; if (o.b) { this.later.push(o.b); o.b = null; } this.emit('break', c.x, c.y, { material: 'iron' }); }
    if (this.fx) this.fx.acid(c.x, c.y);
  }
  later = [];

  /** A bang. kind: 'chili' | 'beans'. */
  explode(x, y, R, pow, kind, not = null) {
    this.emit('explode', x, y, { radius: R, kind }); if (this.fx) this.fx.explode(x, y, R, pow, kind);
    for (const e of this.loose()) {
      const b = e.b; let dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy); const reach = R + Math.min(60, (e.ext || e.r || 30) * 0.7); if (d > reach) continue;
      const f = 1 - 0.75 * d / reach, dv = pow * 1150 * f * Math.min(1.5, Math.sqrt(2600 / e.mass)); if (d < 1) { dx = 0; dy = -1; d = 1; }
      this.shove(b, dx / d * dv, dy / d * dv - dv * 0.35, clamp(dx * 0.01, -1, 1) * 3 * f);
      if (e.kind === 'block') this.hurtBlock(e, pow * 215 * f * f, true); else if (e.kind === 'critter') this.hurtCritter(e, 3, dx / d * dv, dy / d * dv - 300); else if (e.t === 'beans') this.light(e, 0.1 + 0.1 * d / R);
    }
    for (const p of this.poos) { if (p === not || p.gone || p.hidden) continue; const dx = p.b.x - x, dy = p.b.y - y, d = Math.hypot(dx, dy) || 1; if (d > R || d < 2) continue; const dv = pow * 700 * (1 - 0.7 * d / R); this.shove(p.b, dx / d * dv, dy / d * dv - dv * 0.3, 0); }
    for (const T of this.toilets) { const m = this.mouthOf(T, tmp), d = Math.hypot(m.x - x, m.y - y); if (d < R + 40) { this.knockLid(T); T.shake = 1; if (T.rope) T.om += clamp((T.x - x) / R, -1, 1) * 420 * pow / T.rope; } }
    for (const g of this.gadgets) if (g.t === 'lever' && !g.on && Math.hypot(g.x - x, g.y - y) < R) this.pullLever(g);
    this.airBlast(x, y, R, null);
  }
  airBlast(x, y, R, test) {       // flying things and balloons in reach of a bang
    for (const c of this.critters) { if (c.gone || c.b || !c.there) continue; const ex = c.x - x, ey = c.y - y, d = Math.hypot(ex, ey); if (d < R + c.r && (!test || test(ex, ey, d))) this.hurtCritter(c, 3, ex * 3, ey * 3 - 200); }
    for (const g of this.gadgets) { if (g.t !== 'balloon' || g.gone) continue; const ex = g.x - x, ey = g.y - y, d = Math.hypot(ex, ey); if (d < R + 30 && (!test || test(ex, ey, d))) this.pop(g); }
  }
  slick(x, y, nx, ny, p) {        // the prune: a wet wave along the ground, and nothing in it stands firm any more
    const R = 230; this.emit('splat', x, y, { size: 2 }); if (this.fx) this.fx.slick(x, y, R);
    for (const e of this.loose()) { const dx = e.b.x - x, dy = e.b.y - y, d = Math.hypot(dx, dy); if (d > R + 40) continue; const f = 1 - 0.6 * d / (R + 40); if (e.kind === 'block') { e.slick = true; e.b.friction = 0.03; } const low = clamp(1.3 - Math.abs(dy) / 140, 0.2, 1); this.shove(e.b, Math.sign(dx || 1) * 520 * f * low, -60 * f, 0); if (e.kind === 'critter') this.hurtCritter(e, 1, dx, -250); }
    for (let i = 0; i < 6; i++) { const k = i < 3 ? 1 : -1, v = 260 + 150 * (i % 3); this.addPoo({ animal: p.animal, x: x - nx * 14, y: y - ny * 14, vx: p.pvx * 0.35 + k * v, vy: -120 - 90 * (i % 3), small: true, r: 11, density: 1.5, rest: 0.15, fric: 0.01 }); }
    const b = p.b; b.friction = 0.02; b.rolling = 0.02; p.damp = 0.55; p.loss = 0.1; b.vx = p.pvx * 0.8; if (Math.abs(ny) > 0.5) b.vy = Math.min(b.vy, 0);        // and the poo itself slides on, a long way
  }
  pop(g) {
    g.gone = true; this.emit('bounce', g.x, g.y, { speed: 500, material: 'balloon' }); if (this.fx) this.fx.pop(g.x, g.y);
    if (g.joint) { this.phys.removeJoint(g.joint); g.joint = null; }
    const k = g.holds; if (!k) return;
    if (k.kind === 'block') { const e = this.blocks[k.index]; if (e && !e.gone) { e.rope = null; if (e.b) this.phys.wake(e.b); } }
    if (k.kind === 'food') { const f = this.foods[k.index]; if (f && !f.gone) { f.held = false; f.fall = true; } }
    if (k.kind === 'toilet') { const T = this.toilets[k.index]; if (T && T.rope) { T.rope = 0; T.balloon = -1; T.fall = true; T.vy = 0; T.landY = this.landing(T); } }
  }
  landing(T) {                    // how far down a dropped toilet goes
    const d = TOILETS[T.t]; let y = this.H + 400;
    for (const k of [-0.42, 0, 0.42]) { const x = T.x + d.w * k, r = this.phys.raycast(x, T.y + d.h / 2 - 12, x, this.H + 300, WORLD_MASK); if (r) y = Math.min(y, r.y); }
    return Math.max(T.y, y - d.h / 2);
  }

  /* ---------------------------------------------------------------- toilets */
  checkToilets() {
    for (const T of this.toilets) {
      const since = this.t - T.flushT; if (T.used && since > (T.goal ? DIVE : FLUSH)) continue; if (T.lid && !T.lidOpen && !T.used) continue; if (T.fall) continue;
      const d = TOILETS[T.t], S = d.sensor, c = Math.cos(T.a), n = Math.sin(T.a), m = d.mouth;
      for (const p of this.poos) {
        if (p.gone || p.hidden || p.b.vy < -900) continue; const b = p.b, dx = b.x - T.x, dy = b.y - T.y; if (dx * dx + dy * dy > 60000) continue;
        const lx = (dx * c + dy * n) * T.face, ly = -dx * n + dy * c, ext = Math.max(0, p.r - (S[3] - S[1] + 2) + 6);
        if (lx >= S[0] - 1 && lx <= S[2] + 1 && ly >= S[1] - ext && ly <= S[3] + 4) { this.plop(T, p); continue; }
        // over the bowl and below its edge: it is as good as in. It may not climb out again.
        const x0 = Math.min(m[0][0], m[1][0]), x1 = Math.max(m[0][0], m[1][0]), my = m[0][1] + (m[1][1] - m[0][1]) * clamp((lx - m[0][0]) / (m[1][0] - m[0][0] || 1), 0, 1);
        const rvx = b.vx - T.vx, rvy = b.vy - (T.rope || T.ride >= 0 ? T.vy : 0), lvx = (rvx * c + rvy * n) * T.face, lvy = -rvx * n + rvy * c;
        if (lx > S[0] && lx < S[2] && ly > Math.max(my, S[1] - 45) && ly < S[1]) { let ax = -lvx * 0.1, ay = 14; if (lvy < 0) ay -= lvy * 0.45; ax *= T.face; b.vx += ax * c - ay * n; b.vy += ax * n + ay * c; p.still = 0; } else if (2 * p.r > Math.hypot(m[1][0] - m[0][0], m[1][1] - m[0][1]) * 0.93) {
          // too fat for the hole: if it sits square on it, it squeezes in
          const ex = m[1][0] - m[0][0], ey = m[1][1] - m[0][1], L = Math.hypot(ex, ey), u = ((lx - m[0][0]) * ex + (ly - m[0][1]) * ey) / (L * L), off = ((lx - m[0][0]) * ey - (ly - m[0][1]) * ex) / L;
          if (u > 0.24 && u < 0.76 && off > -p.r && off < p.r * 0.92 && (lvx * ey - lvy * ex) / L < 200) this.plop(T, p);
        }
      }
    }
  }
  plop(T, p) {
    const s = this.shot, x = p.b.x, y = p.b.y, again = T.used, swish = !p.toiletTouch.includes(T.id);
    this.emit('plop', x, y, { toilet: T.i, bounces: s.bounces, swish, goal: T.goal, extra: again }); if (this.fx) this.fx.splash(T, x, y, again ? 0.5 : 1);
    if (!again) { T.used = true; T.flushT = this.t; T.flushed = false; T.shake = 1; if (s.chili && !p.small) this.booms.push({ p: null, x, y: y - 60, nx: 0, ny: 1, soft: true }); }
    this.finishPoo(p, T.goal ? 'in' : 'lost');
  }
  /** Is somebody standing at (x, y) so close beside the cup that he can only use it? Right against porcelain a poo starts on the wall and no stroke
   *  may go in: the higher that wall stands over his feet, the further out that is so (measured for every animal and toilet, dev/game-test.mjs).
   *  Beside a bowl sunk level with the ground there is no wall, and it is a putt like any other. On the toilet itself always. */
  close(x, y) {
    const T = this.toilets[this.cup]; if (!T || T.used || T.fall) return false; const d = TOILETS[T.t], w = d.w / 2, dx = x - T.x, gap = Math.abs(dx) - w, foot = T.y + d.h / 2; if (y > foot + GIMME.low) return false;
    if (gap <= 0) return y > T.y - d.h / 2 - 12 && this.reach(T, x, y);
    const side = (dx < 0 ? -1 : 1) * T.face; let top = 1e9; for (const s of d.solids) if (side < 0 ? s[0] <= -w + 1 : s[2] >= w - 1) top = Math.min(top, s[1]);      // the porcelain on his side
    const wall = y - (T.y + top); if (T.t === 'urinal') return y > T.y - d.h / 2 + 25 && gap <= 110 && this.reach(T, x, y);      // a small slot, high up on one side: hopeless from further out, whatever he stands on
    return wall > GIMME.wall && gap <= Math.min(90, 20 + 0.72 * wall) + Math.max(0, wall - 200) * 0.1 && this.reach(T, x, y);
  }
  /** Nothing solid between him and the bowl: from his feet's, his bum's or his head's height. */
  reach(T, x, y) { const m = this.mouthOf(T, tmp); for (const h of [40, 72, 110]) if (!this.phys.raycast(x, y - h, m.x, m.y - 6, BETWEEN)) return true; return false; }
  /** He sits down on the cup and uses it. */
  sit() {
    const T = this.toilets[this.cup], m = this.mouthOf(T, { x: 0, y: 0 }); this.emit('plop', m.x, m.y, { toilet: T.i, bounces: 0, swish: false, goal: true, extra: false, gimme: true }); if (this.fx) this.fx.splash(T, m.x, m.y + 20, 1);
    T.used = true; T.flushT = this.t; T.flushed = false; T.shake = 1; return m;
  }
  /** Under water? */
  pondAt(x, y) { for (const q of this.ponds) if (x > q.x0 && x < q.x1 && y > q.y && y < q.y + q.depth + 40) return q; return null; }
  checkWater() {
    if (!this.ponds.length) return;
    for (const p of this.poos) { if (p.gone || p.hidden) continue; const q = this.pondAt(p.b.x, p.b.y); if (!q) continue; this.emit('splash', p.b.x, q.y, { size: p.r / 24 }); if (this.fx) this.fx.pond(p.b.x, q.y, p.small ? 0.35 : clamp(p.r / 24, 0.7, 1.6)); this.finishPoo(p, 'water'); }
  }

  /* ---------------------------------------------------------------- pipes, and what hangs in the air */
  checkPipes() {
    for (const g of this.gadgets) {
      if (g.t !== 'pipe') continue;
      for (const p of this.poos) {
        if (p.gone || p.hidden || this.t < p.pipeCd) continue; const b = p.b;
        for (let k = 0; k < 2; k++) {
          const mx = k ? g.x2 : g.x, my = k ? g.y2 : g.y, a = k ? g.a2 : g.a, dx = b.x - mx, dy = b.y - my, c = Math.cos(a), n = Math.sin(a), out = dx * c + dy * n, side = Math.abs(-dx * n + dy * c);
          if (out < -8 || out > Math.max(26, p.r + 8) || side > 44) continue; if (p.pvx * c + p.pvy * n > 40) continue;
          const v = clamp(Math.hypot(p.pvx, p.pvy) * 0.92, 520, 1700), q = k ? 0 : 1;
          p.pipe = { t: this.t + 0.18, x: q ? g.x2 : g.x, y: q ? g.y2 : g.y, a: q ? g.a2 : g.a, v }; p.hidden = true; if (!p.touched.includes(g.id)) p.touched.push(g.id); g.pulse = 1;
          this.emit('pipe', mx, my, {}); if (this.fx) this.fx.pipe(mx, my, a);
          b.gravityScale = 0; b.vx = b.vy = 0; b.mask = 0; b.x = p.pipe.x; b.y = p.pipe.y; break;
        }
      }
    }
  }
  leavePipe(p) {
    const q = p.pipe, c = Math.cos(q.a), n = Math.sin(q.a), d = p.r + 4; p.hidden = false; p.pipe = null; p.pipeCd = this.t + 0.35;
    this.bodyFor(p, q.x + c * d, q.y + n * d, c * q.v, n * q.v, q.a, 2); p.pvx = c * q.v; p.pvy = n * q.v; this.emit('pipe', q.x, q.y, { out: true }); if (this.fx) this.fx.pipe(q.x, q.y, q.a);
  }
  touchAir() {
    for (const c of this.critters) {
      if (c.gone || c.b || !c.there) continue;
      const hit = this.airHit(c.x, c.y, c.r * (c.t === 'fly' ? 1.25 : 0.95)); if (!hit) continue;
      if (hit.kind === 'poo' && c.t !== 'bubble' && c.t !== 'fly') { hit.b.vx *= 0.88; hit.b.vy *= 0.88; }
      this.hurtCritter(c, 3, hit.b.vx * 0.5, hit.b.vy * 0.5 - 150);
    }
    for (const g of this.gadgets) if (g.t === 'balloon' && !g.gone && this.airHit(g.x, g.y, 34)) this.pop(g);
    if (this.held.length < TRAY) for (const f of this.foods) if (!f.gone && this.pooHit(f.x, f.y, 24) && this.gain(f.f, f.x, f.y)) f.gone = true;
  }
  pooHit(x, y, r) { for (const p of this.poos) { if (p.gone || p.hidden) continue; const dx = p.b.x - x, dy = p.b.y - y, R = r + p.r; if (dx * dx + dy * dy < R * R) return p; } return null; }
  airHit(x, y, r) {
    const p = this.pooHit(x, y, r); if (p) return p;
    if (this.n % 3 === 0) for (const e of this.blocks) { if (e.gone || e.b.asleep) continue; const b = e.b, dx = b.x - x, dy = b.y - y, R = r + e.ext; if (dx * dx + dy * dy > R * R || b.vx * b.vx + b.vy * b.vy < 14400) continue; const d = SHAPES[e.s]; if (d.r) return e; const c = Math.cos(b.a), n = Math.sin(b.a), lx = Math.abs(dx * c + dy * n) - d.w / 2, ly = Math.abs(-dx * n + dy * c) - d.h / 2; if (lx < r && ly < r) return e; }
    return null;
  }
  /** Into the tray. False if it is full. */
  gain(id, x, y) { if (this.held.length >= TRAY) return false; this.held.push(id); this.emit('food', x, y, { id }); if (this.fx) this.fx.food(id, x, y); return true; }

  /* ---------------------------------------------------------------- the end of a step */
  /** This poo's stroke is over. how: 'rest' | 'in' | 'water' | 'far' | 'lost' | 'stuck' | 'burst', or 'small' for a lump that has dried up. */
  finishPoo(p, how) {
    if (p.gone) return; const b = p.b; p.gone = true; p.x = b.x; p.y = b.y; p.a = b.a; p.end = how; this.phys.removeBody(b);
    if (p.main && (how === 'rest' || how === 'stuck' || how === 'burst')) {      // the lie: under its lowest point, or on whatever is below that
      const low = p.box ? p.r * (Math.abs(Math.cos(b.a)) + Math.abs(Math.sin(b.a))) : p.r, u = p.sup && how === 'rest' ? p.sup.user : null; p.lie = { x: p.x, y: p.y + low }; p.on = null;
      if (how === 'rest') { if (u && u.kind !== 'dirt' && u.kind !== 'static' && !(u.t === 'bouncer' || u.t === 'fan' || u.t === 'pipe') && !(u.kind === 'toilet' && !this.toiletMoves(u))) p.on = { id: u.id, mover: u.t === 'mover' ? u.i : -1 }; } else { const y = this.under(p.x, p.y); if (y > this.H + 60) p.end = 'lost'; else { p.lie.y = y; p.on = { id: 0, mover: -1 }; if (this.pondAt(p.x, y - 6)) p.end = 'water'; } }
      if (p.end !== 'lost' && p.end !== 'water' && p.x > this.far) p.end = 'far';
    }
    if (this.fx) this.fx.pooGone(p, p.end); this.judge(p);
  }
  /** The first thing to stand on below. */
  under(x, y) { const r = this.phys.raycast(x, y, x, this.H + 200, STAND_MASK); return r ? r.y : this.H + 999; }
  /** What became of the stroke: known when one of them is in the cup, or when all have ended. Of several he takes the one nearest the cup. */
  judge(p) {
    if (this.outcome || !p.main) return; const s = this.shot, E = s.ended || (s.ended = []); E.push(p); let win = null;
    if (p.end === 'in') win = p; else {
      if (E.length < s.count) return; const T = this.toilets[this.cup], m = T ? this.mouthOf(T, tmp) : { x: this.W, y: 0 }; let best = 1e9;
      for (const q of E) if (q.end === 'rest' || q.end === 'stuck' || q.end === 'burst') { const d = Math.hypot(q.lie.x - m.x, q.lie.y - m.y); if (d < best) { best = d; win = q; } }
      if (!win) win = s.main;
    }
    const e = win.end; this.outcome = { holed: e === 'in', out: e === 'in' || e === 'rest' || e === 'burst' ? null : e, end: { x: win.lie ? win.lie.x : win.x, y: win.lie ? win.lie.y : win.y + win.r }, on: win.on || null, poo: win };
  }
  agePoos(h) {
    const R = GOLF.rest, max = R.speed * R.speed;
    for (const p of this.poos) {
      if (p.gone || p.hidden) continue; const b = p.b, t = this.t;
      if (b.x > this.W + p.r) { this.finishPoo(p, 'far'); continue; } if (b.x < -p.r || b.y > this.H + 100) { this.finishPoo(p, 'lost'); continue; }
      if (p.small) { if (p.first < 0) { if (t - p.t0 > 6) this.finishPoo(p, 'small'); continue; } p.still = p.now && b.vx * b.vx + b.vy * b.vy < 1600 ? p.still + h : 0; if (p.still > 0.25 || t - p.first > 4) this.finishPoo(p, 'small'); continue; }
      const u = p.sup, vx = b.vx - (u && p.supNy > 0 ? u.vx : 0), vy = b.vy - (u && p.supNy > 0 ? u.vy : 0); p.still = b.asleep || (p.supNy > 0 && vx * vx + vy * vy < max) ? p.still + h : 0;
      if (p.still > R.time) this.finishPoo(p, 'rest'); else if (t - p.t0 > GOLF.flightMax) this.finishPoo(p, 'stuck');
    }
  }
  finishStep(h) {
    if (this.booms.length) {
      for (const q of this.booms.splice(0)) {
        const s = this.shot, p = q.p; if (p && p.gone) continue; if (p && s.prune) this.slick(q.x, q.y, q.nx, q.ny, p);
        if (s.chili && p) { p.b.x = q.x - q.nx * p.r; p.b.y = q.y - q.ny * p.r; this.finishPoo(p, 'burst'); }
        if (s.chili && (!p || p.gone)) this.explode(q.x, q.y, (q.soft ? 170 : 250) * (1 + 0.25 * (s.chili - 1)), q.soft ? 0.7 : 1.3, 'chili');
      }
    }
    if (this.breaks.length) {
      const list = this.breaks; for (let i = 0; i < list.length; i++) this.breakBlock(list[i]); list.length = 0;
      if (this.brokenN >= 3 && this.t - this.crumbT > 1.2) { this.crumbT = this.t; this.brokenN = 0; this.emit('crumble', this.lastBx, this.lastBy, {}); }
    }
    if (this.later.length) { for (const b of this.later) this.phys.removeBody(b); this.later.length = 0; }
    if (this.poos.length) { let k = 0; for (const p of this.poos) if (!p.gone) this.poos[k++] = p; this.poos.length = k; }
    if (this.n % 8 === 0) {
      for (const e of this.blocks) if (!e.gone && (e.b.y > this.H + 260 || e.b.x < -260 || e.b.x > this.W + 260)) { e.gone = true; if (e.rope != null) { const g = this.gadgets[e.rope]; if (g) g.joint = null; } this.phys.removeBody(e.b); e.b = null; }
      for (const c of this.critters) if (!c.gone && c.b && c.b.y > this.H + 200) { c.gone = true; this.phys.removeBody(c.b); c.b = null; }
      for (const g of this.gadgets) if (g.t === 'beans' && !g.gone && g.b.y > this.H + 200) { g.gone = true; this.phys.removeBody(g.b); g.b = null; }
    }
    for (const g of this.gadgets) if (g.pulse > 0) g.pulse = Math.max(0, g.pulse - h * 4);
    for (const f of this.foods) if (f.fall && !f.gone) { f.vy += PHYS.g * h; f.y += f.vy * h; const r = f.vy > 0 && this.phys.raycast(f.x, f.y - 10, f.x, f.y + 24, WORLD_MASK | CAT.BLOCK | CAT.GADGET); if (r) { f.y = r.y - 22; f.vy = 0; f.fall = false; } if (f.y > this.H + 100) f.gone = true; }
    for (const T of this.toilets) if (T.used && T.flushT > -5) { const q = this.t - T.flushT; if (!T.flushed && q > 0.32) { T.flushed = true; this.emit('flush', T.x, T.y, { toilet: T.i }); } if (q > (T.goal ? DIVE : FLUSH)) { T.flushT = -9; if (T.goal) this.dropLid(T); else T.used = false; } }
  }
  breakBlock(e) {
    if (e.gone) return; const b = e.b; e.gone = true; e.x = b.x; e.y = b.y; e.a = b.a; this.brokenN++; this.lastBx = b.x; this.lastBy = b.y;
    if (e.rope != null) { const g = this.gadgets[e.rope]; if (g && g.joint) { this.phys.removeJoint(g.joint); g.joint = null; } }
    this.emit('break', b.x, b.y, { material: e.m }); if (this.fx) this.fx.broke(e, b);
    const near = this.phys.query(b.x - e.ext - 6, b.y - e.ext - 6, b.x + e.ext + 6, b.y + e.ext + 6, this.nearList || (this.nearList = [])); for (const q of near) if (q.type === 'dynamic') this.phys.wake(q); near.length = 0;
    this.phys.removeBody(b); e.b = null;
  }
  endShot() { this.live = false; this.shot = null; for (const p of this.poos) if (!p.gone) this.finishPoo(p, 'small'); this.poos.length = 0; }
}
// What counts as a bounce on the way to a toilet: things that stay put when they are hit, each once. Another toilet counts, the one it lands in does not.
const FIXED = new Set(['bouncer', 'spinner', 'mover', 'seesaw', 'pipe', 'gate']);
const SCENERY = (o) => o.kind === 'dirt' || o.kind === 'static' || o.kind === 'toilet' || o.kind === 'lid' || (o.kind === 'gadget' && FIXED.has(o.t));
const tmp = { x: 0, y: 0, a: 0 };
const crush = (by, own) => (by === Infinity ? 1 : clamp(Math.sqrt(by / own), 1, 3));
const ease = (u) => u * u * (3 - 2 * u);
const SPLAT = 900;                                   // units/s straight into something: from here on a landing takes all of `loss`
export const MAGNET_AT = 0.22;                       // seconds before the magnet wakes
const POO_MASK = 0xffff & ~CAT.POO, CLEAR = CAT.DIRT | CAT.STATIC | CAT.TOILET, FIXED_MASK = CLEAR, LOOSE_MASK = CAT.BLOCK | CAT.WALKER | CAT.GADGET | CAT.LID;
const GIMME = { low: 75, wall: 25 }, BETWEEN = CAT.DIRT | CAT.STATIC | CAT.BLOCK | CAT.GADGET;      // how far under the toilet's foot he may stand, and how high the porcelain must stand over his feet
export const STAND_MASK = CAT.DIRT | CAT.STATIC | CAT.BLOCK | CAT.TOILET | CAT.GADGET | CAT.LID;
export const sideOf = (angle) => (Math.cos(angle) < -1e-9 ? -1 : 1);
/** How a fed poo flies: r its size, fast: times the speed, light: times the fall, big, dense. */
export function flightOf(animal, fed) {
  const d = (ANIMALS[animal] || ANIMALS.rabbit).poo, big = fed.includes('marshmallow') ? 1.75 : 1; let r = (d.r || d.w / 2) * big; if (r > 72) r = 72;
  return { r, big, fast: fed.includes('coffee') ? 1.33 : 1, light: big > 1 ? 0.5 : 1, dense: 1 + 2 * fed.reduce((n, f) => n + (f === 'nut' ? 1 : 0), 0) };
}
/** How far a point is outside a body (negative: how deep inside). */
function gapTo(b, x, y) {
  const dx = x - b.x, dy = y - b.y; if (b.shape === 'circle') return Math.hypot(dx, dy) - b.r;
  const c = Math.cos(b.a), n = Math.sin(b.a), lx = dx * c + dy * n, ly = -dx * n + dy * c;
  if (b.shape === 'box') { const qx = Math.abs(lx) - b.w / 2, qy = Math.abs(ly) - b.h / 2; return qx > 0 && qy > 0 ? Math.hypot(qx, qy) : Math.max(qx, qy); }
  const P = b.pts || []; let g = -1e9, d = 1e9; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey) || 1, s = ((lx - p[0]) * ey - (ly - p[1]) * ex) / l, t = clamp(((lx - p[0]) * ex + (ly - p[1]) * ey) / (l * l), 0, 1); g = Math.max(g, s); d = Math.min(d, Math.hypot(lx - p[0] - ex * t, ly - p[1] - ey * t)); } return g > 0 ? d : g;
}
