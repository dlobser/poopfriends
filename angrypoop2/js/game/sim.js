// The simulation: everything in a level that moves, breaks, plops and scores. No figures, no camera, no drawing: those are in index.js.
// One Sim is played; another (a "ghost") is loaded from the same snapshot to try shots (debug.simulate, the computer player). Before every
// shot the played Sim is rebuilt from its own snapshot too, so a tried shot and the real one come out the same to the last bit.
import { ANIMALS, MATERIALS, SHAPES, STATICS, TOILETS, CRITTERS, GADGETS, THINGS, SCORE, PHYS } from '../core/catalog.js';
import { createPhys } from '../phys/index.js';
import { POO, CAT, WORLD_MASK, Rng, speedOf, clamp } from './rules.js';
import { machine, machineSnapshot, moving } from './machine.js';

export const H = 1 / PHYS.hz;
const FLUSH = 1.2, GOAL_TRAY = 3;
// Damage. A poo's blow = reduced mass x closing speed x HIT. Loose things that knock together hurt only above SOFT units/s (a fall of about
// 45 units), at KNOCK, more under something heavier: so what is merely thrown off a tower lies there as rubble, and what is crushed or falls far breaks.
const HIT = 0.8e-4, KNOCK = 0.55e-4, SOFT = 350;
const MOST = { wood: 0.72, tile: 0.4 };      // the most the blows of one shot take from a whole piece, unless it is supercharged: these want a second shot
const THROUGH = 0.45;                        // how much of its speed a poo keeps on breaking something as heavy as nothing
const FAN = 1;
const LID = 1.7e-4, LID_KNOCK = 340;                 // a rabbit's pellet does it above about 1450 units/s, a cube or a cow pat above 520
export const DIRT = { kind: 'dirt', id: 0, m: 'dirt' };

/* ------------------------------------------------------------------ a level as a snapshot: plain data, no bodies */
export function levelSnapshot(L, terrain, { seed = 1, players = 1, held = [] } = {}) {
  let id = 1;
  const S = { t: 0, rng: new Rng(seed).s, terrain, W: L.W, H: L.H, nextId: 0, blocks: [], statics: [], toilets: [], critters: [], foods: [], gadgets: [], slicks: [], score: [0, 0], held: [held.slice(0, GOAL_TRAY), []], combo: 0, lastScore: -9, wind: 0, players };
  for (const o of L.statics || []) if (STATICS[o.s]) S.statics.push({ kind: 'static', id: id++, s: o.s, x: o.x, y: o.y, a: o.a || 0 });
  (L.gadgets || []).forEach((o, i) => {
    const d = GADGETS[o.t]; if (!d) { S.gadgets.push({ kind: 'gadget', id: id++, t: 'none', i, x: 0, y: 0, a: 0 }); return; }
    const g = { kind: 'gadget', id: id++, t: o.t, i, x: o.x, y: o.y, a: o.a || 0, x0: o.x, y0: o.y, a0: o.a || 0, x2: o.x2 ?? o.x, y2: o.y2 ?? o.y, a2: o.a2 || 0, speed: o.speed ?? d.speed ?? 0, gate: o.gate ?? -1, holds: o.holds || null, on: false, gone: false, onT: 0, vx: 0, vy: 0, av: 0, hitT: -9, pulse: 0, fuse: -1,
      run: o.on !== false, face: o.face === -1 ? -1 : 1, power: o.power ?? d.power ?? 0, delay: o.delay ?? d.delay ?? 0, dir: o.dir ?? null, th: 0, om: 0, load: 0, loadN: 0, caught: null, lift: false, roll: 0 };
    if (o.t === 'beans') g.mass = d.w * d.h * 0.9;
    S.gadgets.push(g);
  });
  (L.blocks || []).forEach((o, i) => {
    const m = MATERIALS[o.m], d = SHAPES[o.s]; if (!m || !d) { S.blocks.push({ kind: 'block', id: id++, i, gone: true }); return; }
    const area = d.shape === 'circle' ? Math.PI * d.r * d.r : d.shape === 'poly' ? d.w * d.h / 2 : d.w * d.h;
    S.blocks.push({ kind: 'block', id: id++, i, m: o.m, s: o.s, name: `b.${o.m}.${o.s}`, x: o.x, y: o.y, a: o.a || 0, vx: 0, vy: 0, av: 0, slp: false, hp: m.hp, dmg: 0, took: 0, tookAt: -9, mass: area * m.density, ext: d.r || Math.hypot(d.w, d.h) / 2, slick: false, gone: false, rope: null, g: o.g ?? -1, x0: o.x, y0: o.y, a0: o.a || 0, down: false, top: false });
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
  S.nextId = machineSnapshot(L, S, id, hangUp);
  return S;
}
function hangUp(T, x, y) { T.hx = x; T.hy = y; T.rope = Math.max(10, Math.hypot(T.x - x, T.y - y)); T.th = Math.atan2(T.x - x, T.y - y); T.energy = 1 - Math.cos(T.th); }
const copyOf = (list) => { const out = new Array(list.length); for (let i = 0; i < list.length; i++) { const e = Object.assign({}, list[i]); e.b = null; if (e.kind === 'toilet') { e.parts = null; e.lidB = null; } if (e.kind === 'gadget') { e.b2 = null; e.joint = null; e.caught = null; } out[i] = e; } return out; };

const ROLL = 0.04;          // rolling resistance of a wheel or a ball that is a block
const plain = (list) => list.map((e) => ({ ...e, j: null }));          // pins, ropes, pulleys: without their joints

export class Sim {
  /** fx: { emit(type, x, y, props), ... } hooks for sound and picture, or null for a ghost. */
  constructor(snap, fx = null) { this.fx = fx; this.load(snap); }

  /* ---------------------------------------------------------------- save and load */
  save() {
    const grab = (e) => { const b = e.b; if (b && b.type === 'dynamic') { e.x = b.x; e.y = b.y; e.a = b.a; e.vx = b.vx; e.vy = b.vy; e.av = b.av; e.slp = b.asleep; } };
    for (const l of [this.blocks, this.critters, this.gadgets, this.things]) l.forEach(grab);
    return { saved: true, t: this.t, rng: this.rng.s, terrain: this.terrain, W: this.W, H: this.H, nextId: this.nextId, blocks: copyOf(this.blocks), statics: copyOf(this.statics), toilets: copyOf(this.toilets), critters: copyOf(this.critters), foods: copyOf(this.foods), gadgets: copyOf(this.gadgets), slicks: this.slicks.slice(), score: this.score.slice(), held: [this.held[0].slice(), this.held[1].slice()], combo: this.combo, lastScore: this.lastScore, wind: this.wind, players: this.players,
      machine: this.machine, things: copyOf(this.things), pins: plain(this.pins), ropes: plain(this.ropes), pulleys: plain(this.pulleys), wires: this.wires, wreck: this.wreck.map((w) => ({ ...w })), armed: this.armed, chain: this.chain, seen: this.seen.slice(), run: { ...this.run }, swept: this.swept };
  }
  load(S) {
    const ph = this.phys = createPhys({ gravity: PHYS.g, iterations: 10, positionIterations: 4, sleep: true });
    this.t = S.t; this.rng = new Rng(1); this.rng.s = S.rng; this.terrain = S.terrain; this.W = S.W; this.H = S.H; this.nextId = S.nextId; this.players = S.players;
    this.blocks = copyOf(S.blocks); this.statics = copyOf(S.statics); this.toilets = copyOf(S.toilets); this.critters = copyOf(S.critters); this.foods = copyOf(S.foods); this.gadgets = copyOf(S.gadgets);
    this.slicks = S.slicks.slice(); this.score = S.score.slice(); this.held = [S.held[0].slice(), S.held[1].slice()]; this.combo = S.combo; this.lastScore = S.lastScore; this.wind = S.wind;
    this.poos = []; this.booms = []; this.breaks = []; this.chains = []; this.shot = null; this.player = 0; this.hits = 0; this.damage = 0; this.plops = []; this.calm = 0; this.quietT = 0; this.crumbT = -9; this.brokenN = 0; this.live = false; this.n = 0; this.stepN = Math.round(S.t * PHYS.hz);
    this.machine = S.machine; this.things = copyOf(S.things); this.pins = plain(S.pins); this.ropes = plain(S.ropes); this.pulleys = plain(S.pulleys); this.wires = S.wires; this.wreck = S.wreck.map((w) => ({ ...w })); this.armed = S.armed; this.chain = S.chain; this.seen = S.seen.slice(); this.run = { ...S.run }; this.swept = S.swept;
    this.steps = []; this.bounceN = 0; this.stepT = -9; this.sunk = []; this.rims = []; this.rolling = null;
    this.trace();
    for (const e of this.statics) { const d = STATICS[e.s]; e.b = ph.addBody({ shape: d.shape, w: d.w, h: d.h, r: d.r, pts: d.pts, x: e.x, y: e.y, a: e.a, type: 'static', friction: d.friction ?? 0.6, restitution: 0.08, cat: CAT.STATIC, mask: 0xffff, user: e }); }
    for (const g of this.gadgets) this.buildGadget(g);
    for (const e of this.blocks) if (!e.gone) this.buildBlock(e);
    for (const e of this.things) if (!e.gone) this.buildThing(e);
    for (const T of this.toilets) this.buildToilet(T);
    for (const c of this.critters) if (!c.gone) this.buildCritter(c);
    if (this.machine) this.buildTies();
    this.byId = null; if (this.fx) { this.byId = new Map(); for (const l of [this.blocks, this.toilets, this.gadgets, this.things]) for (const e of l) this.byId.set(e.id, e); }
    if (S.saved) {              // what was asleep stays asleep, what was moving goes on moving
      ph.sleepAll();
      for (const l of [this.blocks, this.critters, this.gadgets, this.things]) for (const e of l) if (e.b && e.b.type === 'dynamic' && !e.slp) { ph.wake(e.b); e.b.vx = e.vx; e.b.vy = e.vy; e.b.av = e.av; }
    }
  }
  /** Before the first shot: let the towers find their feet, with the clock stopped. */
  rest() { for (let i = 0; i < 240; i++) { this.phys.step(H); if (i > 30 && !this.blocks.some((e) => !e.gone && !e.b.asleep && e.rope == null) && !this.things.some((e) => !e.gone && !e.b.asleep) && !this.gadgets.some((g) => !g.gone && (g.t === 'bucket' || g.lift) && !g.b.asleep)) break; } }
  trace() {
    for (const c of this.chains) this.phys.removeChain(c);
    this.chains.length = 0;
    for (const l of this.terrain.outlines()) this.chains.push(this.phys.addChain(l.pts, { friction: 0.7, restitution: 0.08, loop: l.loop, oneSided: true, cat: CAT.DIRT, mask: 0xffff, user: DIRT }));
  }
  buildBlock(e) {
    const m = MATERIALS[e.m], d = SHAPES[e.s];
    e.b = this.phys.addBody({ shape: d.shape, w: d.w, h: d.h, r: d.r, pts: d.pts, x: e.x, y: e.y, a: e.a, vx: e.vx, vy: e.vy, av: e.av, type: 'dynamic', density: m.density, friction: e.slick ? 0.03 : m.friction, restitution: m.restitution, angularDamping: d.shape === 'circle' ? 0.8 : 0, rolling: d.shape === 'circle' ? ROLL : undefined, cat: CAT.BLOCK, mask: 0xffff, user: e });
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
    if (g.t === 'bouncer') g.b = box('static', { restitution: d.restitution, friction: 0.2 });
    else if (g.t === 'fan') g.b = box('static');
    else if (g.t === 'spinner') g.b = box('kinematic', { av: g.run ? g.speed : 0, friction: 0.4 });
    else if (g.t === 'mover') g.b = box('kinematic', { friction: 0.95 });
    else if (g.t === 'beans') g.b = box('dynamic', { density: 0.9, vx: g.vx, vy: g.vy, av: g.av });
    else if (g.t === 'lever') { if (!g.on) g.b = box('static'); }
    else if (g.lift) this.buildLift(g, d);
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
    } else this.buildPart(g, d, box);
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
    T.lidB = this.phys.addBody({ shape: 'box', w: l.len, h: l.thick, x: p.x, y: p.y, a: p.a, type: 'kinematic', friction: 0.4, restitution: 0.12, cat: CAT.LID, mask: CAT.POO | CAT.BLOCK | CAT.WALKER | CAT.THING, user: { kind: 'lid', id: T.id, T } });
  }
  buildCritter(c) {
    const d = CRITTERS[c.t]; if (d.kind === 'fly') return;
    const walk = d.kind === 'walk';
    c.b = this.phys.addBody({ shape: d.shape, r: d.r, w: d.w, h: d.h, x: c.x, y: c.y, a: walk ? 0 : c.a, vx: c.vx, vy: c.vy, av: c.av, type: 'dynamic', density: 0.5, friction: walk ? 0.1 : 0.6, restitution: walk ? 0 : 0.3, fixedRotation: walk, angularDamping: walk ? 0 : 1.5, cat: CAT.WALKER, mask: 0xffff, user: c });
  }

  /* ---------------------------------------------------------------- one step of 1/120 s */
  step() {
    const h = H; this.n = ++this.stepN; this.t = this.stepN * h;
    if (this.shot && this.shot.trickAt >= 0 && this.t - this.shot.t0 >= this.shot.trickAt - 1e-9) { this.shot.trickAt = this.shot.trickAt2; this.shot.trickAt2 = -1; this.trick(this.shot.trickX, this.shot.trickY); }
    this.moveGadgets(h); this.moveToilets(h); this.moveCritters(h);
    if (this.poos.length) this.pushPoos(h);
    if (this.live) this.windOnBlocks(h);
    if (this.machine) this.machineBefore(h);
    this.phys.step(h);
    this.snapKinematics();
    this.readContacts();
    if (this.machine) this.machineAfter();
    if (this.poos.length) { this.checkToilets(this.poos); this.checkPipes(); this.touchAir(); this.agePoos(h); }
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
      if (g.t === 'mover') { this.moverAt(g, this.t, tmp); g.vx = (tmp.x - g.x) / h; g.vy = (tmp.y - g.y) / h; g.x = tmp.x; g.y = tmp.y; g.b.vx = g.vx; g.b.vy = g.vy; } else if (g.t === 'spinner') { const v = g.run ? g.speed : 0; g.a += v * h; g.b.av = v; } else if (g.t === 'gate' && g.on && !g.lift) {
        const k = this.gateSlide(g), x = g.x0 + Math.sin(g.a0) * k, y = g.y0 - Math.cos(g.a0) * k; g.b.vx = (x - g.x) / h; g.b.vy = (y - g.y) / h; g.x = x; g.y = y;
      } else if (g.t === 'belt' && g.run) g.roll += g.speed * h / 12; else if (g.t === 'beans' && g.fuse >= 0 && this.t >= g.fuse) this.beansGo(g);
    }
  }
  beansGo(g) {
    this.untie(g); g.gone = true; const x = g.b.x, y = g.b.y; g.x = x; g.y = y; this.phys.removeBody(g.b); g.b = null;
    this.raise('beans', x, y); if (this.fx) this.fx.beans(x, y);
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
    for (const g of this.gadgets) { if (g.gone || !g.b) continue; if (g.t === 'mover' || (g.t === 'gate' && !g.lift)) { g.b.x = g.x; g.b.y = g.y; if (g.t === 'gate') g.b.vx = g.b.vy = 0; } else if (g.t === 'spinner') { g.b.a = g.a; g.b.x = g.x; g.b.y = g.y; } }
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
  /** o: { angle, power, animal, fed: [ids], x, y, player, trickAt, trickX, trickY, trickAt2 } */
  fire(o) {
    const A = ANIMALS[o.animal] || ANIMALS.rabbit, fed = o.fed || [], has = (f) => fed.reduce((n, q) => n + (q === f ? 1 : 0), 0);
    const s = this.shot = { t0: this.t, animal: ANIMALS[o.animal] ? o.animal : 'rabbit', fed, chili: has('chili'), coffee: has('coffee'), sprinkles: has('sprinkles'), nut: has('nut'), gum: has('gum'), marshmallow: has('marshmallow'), magnet: has('magnet'), lemon: has('lemon'), prune: has('prune'), nugget: has('nugget'), tricks: has('coffee') ? 2 : 1, wars: null, fast: 1, count: 1, big: 1, light: 1, dense: 1, trickAt: o.trickAt ?? -1, trickX: o.trickX, trickY: o.trickY, trickAt2: o.trickAt2 ?? -1, plops: 0, main: null };
    if (s.trickAt == null) s.trickAt = -1;
    if (s.coffee) s.fast = 1.33; if (s.sprinkles) s.count = 1 + 2 * s.sprinkles; if (s.nut) s.dense = 1 + 2 * s.nut; if (s.marshmallow) { s.big = 1.75; s.light = 0.5; }
    if (this.arm) this.arm(s, o);
    this.player = o.player || 0; this.live = true; this.hits = 0; this.damage = 0; this.plops = []; this.calm = 0; this.quietT = 0; this.combo = 0; this.lastScore = -9; this.brokenN = 0;
    this.armed = true; this.chain = 0; this.seen.length = 0; this.steps = []; this.bounceN = 0; this.stepT = -9; this.sunk = []; this.rims = []; for (const r of this.pulleys) r.ran = false;
    for (const c of this.critters) c.hurtT = -9;
    const v = speedOf(o.power) * s.fast, n = s.count, mid = n - 1 >> 1;
    for (let i = 0; i < n; i++) {
      const a = o.angle + (i - mid) * 0.075 * (n & 1 || Math.cos(o.angle) >= 0 ? 1 : -1);          // one of them always flies where he aimed
      const p = this.addPoo({ animal: s.animal, x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, main: true });
      if (i === mid) s.main = p;
    }
    return s;
  }
  /** One flying piece. small: a pellet or a lump, r its size. */
  addPoo({ animal, x, y, vx, vy, main = false, small = false, r = 0, from = null, density = 0, rest = -1, fric = -1, k = 1 }) {
    const s = this.shot, d = ANIMALS[animal].poo, q = POO[animal]; let size = k * (small ? 1 : s.big);
    const box = d.shape === 'box' && !small, hw = small ? r : box ? d.w / 2 : d.r; if (hw * size > 72) size = 72 / hw;
    const p = { kind: 'poo', id: this.nextId++, animal, main, small, r: hw * size, box, k: small ? r / (d.r || d.w / 2) : size, b: null, t0: this.t, touched: from ? from.touched.slice() : [], toiletTouch: from ? from.toiletTouch.slice() : [], eaten: 0, lands: 0, airT: 0, onT: -1, onN: 0, still: 0, first: -1, stuck: false, stuckT: 0, joint: null, jet: 0, flap: 0, slam: false, slamAt: -1, pipe: null, pipeCd: 0, gone: false, pvx: vx, pvy: vy, sticky: !!q.sticky && !small && !s.gum && !s.wars, grav: small ? 1 : s.light, roll: q.roll, x, y, trail: 0, hidden: false };
    let den = density || d.density; den *= s.dense; if (s.big > 1 && !small) den *= s.wars ? 1 / s.big : 0.55;
    p.mass = den * (box ? 4 * p.r * p.r : Math.PI * p.r * p.r);
    p.rest = rest >= 0 ? rest : s.gum ? 0.9 : q.rest; p.fric = fric >= 0 ? fric : s.gum ? 0.3 : q.fric; p.den = den;
    this.bodyFor(p, x, y, vx, vy, 0, vx >= 0 ? 3 : -3);
    this.poos.push(p); return p;
  }
  bodyFor(p, x, y, vx, vy, a, av) {
    if (p.b) this.phys.removeBody(p.b);
    p.b = this.phys.addBody({ shape: p.box ? 'box' : 'circle', r: p.r, w: p.r * 2, h: p.r * 2, x, y, a, vx, vy, av, type: 'dynamic', density: p.den, friction: p.fric, restitution: p.rest, bullet: true, gravityScale: p.grav, cat: CAT.POO, mask: this.pooMask(p), user: p });
  }
  pooMask() { return 0xffff & ~CAT.POO; }
  /** The one tap. Returns true if it did something. */
  trick(tx, ty) {
    const s = this.shot; if (!s || s.tricks <= 0) return false;
    const mains = this.poos.filter((p) => p.main && !p.gone && !p.hidden); if (!mains.length) return false;
    s.tricks--; const id = ANIMALS[s.animal].trick, more = s.tricks > 0;
    if (tx == null || !isFinite(tx)) { tx = mains[0].b.x + 600; ty = mains[0].b.y + 200; }
    this.emit('trick', mains[0].b.x, mains[0].b.y, { id });
    for (const p of mains) this.trickOn(p, id, tx, ty, more);
    return true;
  }
  unstick(p) { if (p.joint) { this.phys.removeJoint(p.joint); p.joint = null; } if (p.stuck) { p.stuck = false; p.b.gravityScale = p.grav; } p.still = 0; }
  trickOn(p, id, tx, ty, more) {
    const b = p.b, sp = Math.hypot(b.vx, b.vy), dir = sp > 30 ? Math.atan2(b.vy, b.vx) : -0.5; this.unstick(p); this.phys.wake(b);
    if (this.fx) this.fx.trick(id, b.x, b.y, dir, p);
    if (id === 'scatter') {
      const n = p.small ? 3 : 6, v = Math.max(700, sp * 1.08), r = p.small ? Math.max(8, p.r * 0.8) : Math.max(9, p.r * 0.46);
      for (let i = 0; i < n; i++) { const a = dir + (i - (n - 1) / 2) * 0.13; this.addPoo({ animal: p.animal, x: b.x + Math.cos(a) * 6, y: b.y + Math.sin(a) * 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, small: true, main: more, r, from: p, density: 2.4 }); }
      this.dropPoo(p, 'split');
    } else if (id === 'brick') { if (this.t - p.onT < 0.1) { b.vy = -950; b.vx *= 0.3; p.slamAt = this.t + 0.5; } else { b.vx *= 0.12; b.vy = Math.max(1700, b.vy); b.av = 0; b.a = 0; p.slam = true; } p.sticky = false; } else if (id === 'jet') { const v = Math.min(3400, Math.max(1500, sp * 2)); b.vx = Math.cos(dir) * v; b.vy = Math.sin(dir) * v; b.gravityScale = 0; p.jet = this.t + 0.9; } else if (id === 'hop') { b.vy = -900; b.vx = b.vx * 1.05 + (Math.abs(b.vx) < 200 ? (b.vx < 0 ? -200 : 200) : 0); } else if (id === 'pie') {
      const x = b.x, y = b.y;
      if (more) { b.vy = -800; b.vx = b.vx * 0.5 + (tx > x ? 150 : -150); p.k *= 0.8; p.r *= 0.8; p.mass *= 0.64; this.bodyFor(p, x, y, b.vx, b.vy, b.a, b.av); } else this.dropPoo(p, 'burst');
      this.explode(x, y, 235, 1.05, 'pie');
    } else if (id === 'spray') {
      const v = Math.max(420, sp * 0.4), f = b.vx >= 0 ? 1 : -1;
      for (let i = 0; i < 10; i++) { const u = i / 9, a = Math.PI / 2 + f * (-0.55 + u * 1.5); this.addPoo({ animal: p.animal, x: b.x, y: b.y, vx: Math.cos(a) * v * (0.9 + 0.5 * u) + b.vx * 0.45, vy: Math.sin(a) * v * 1.1 + 90, small: true, r: 11, from: p, density: 2.2, rest: 0.1, fric: 0.6 }); }
      b.vx = b.vx * 1.12 + f * 120; b.vy = Math.min(b.vy, 0) - 380;
    } else if (id === 'flap') { const a = Math.atan2(ty - b.y, tx - b.x), v = clamp(sp, 1150, 1700); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.gravityScale = 0.12; p.flap = this.t + 0.75; } else if (id === 'trumpet') this.blast(b.x, b.y, dir, p);
    p.pvx = b.vx; p.pvy = b.vy;
  }
  /** The elephant's trumpet: a cone of air ahead. */
  blast(x, y, dir, p) {
    const R = 560, dx = Math.cos(dir), dy = Math.sin(dir);
    for (const e of this.loose()) {
      const b = e.b, ex = b.x - x, ey = b.y - y, d = Math.hypot(ex, ey); if (d > R || e === p) continue;
      if (d > 60 && (ex * dx + ey * dy) / d < 0.72) continue;
      const f = 1 - 0.6 * d / R, dv = 1150 * f * Math.min(1.5, Math.sqrt(2600 / e.mass)); this.shove(b, dx * dv, dy * dv - 160 * f, 0);
      if (e.kind === 'block') this.hurtBlock(e, 60 * f, true); else if (e.kind === 'critter') this.hurtCritter(e, 2, dx * dv, dy * dv - 200); else if (e.t === 'beans') this.light(e, 0.15);
    }
    this.airBlast(x, y, R * 0.9, (ex, ey, d) => d < 60 || (ex * dx + ey * dy) / d > 0.72);
    for (const T of this.toilets) { const ex = T.x - x, ey = T.y - y, d = Math.hypot(ex, ey) || 1; if (d < R && (ex * dx + ey * dy) / d > 0.72) { this.knockLid(T); if (T.rope) T.om += dx * 260 / T.rope; } }
  }
  loose() { const out = this.looseList || (this.looseList = []); out.length = 0; for (const e of this.blocks) if (!e.gone) out.push(e); for (const c of this.critters) if (!c.gone && c.b) out.push(c); for (const g of this.gadgets) if (!g.gone && (g.t === 'beans' || g.t === 'seesaw' || g.t === 'bucket')) out.push(g); for (const e of this.things) if (!e.gone && !e.hidden) out.push(e); return out; }
  shove(b, dvx, dvy, dav) { this.phys.wake(b); b.vx += dvx; b.vy += dvy; b.av += dav; }

  pushPoos(h) {
    const s = this.shot, t = this.t;
    for (const p of this.poos) {
      if (p.gone) continue; const b = p.b;
      if (p.hidden) { if (t >= p.pipe.t) this.leavePipe(p); else { b.vx = b.vy = 0; } continue; }
      if (p.stuck && !p.joint) { b.vx = b.vy = b.av = 0; continue; }
      if (p.jet && t > p.jet) { p.jet = 0; b.gravityScale = p.grav; }
      if (p.flap && t > p.flap) { p.flap = 0; b.gravityScale = p.grav; }
      if (p.slamAt >= 0 && t >= p.slamAt) { p.slamAt = -1; p.slam = true; b.vx *= 0.2; b.vy = 1700; }
      if (this.wind && p.airT > 0.02) b.vx += this.wind * h;
      if (s.magnet && !p.small && t - p.t0 > 0.22) this.magnet(p, h);
      this.fanOn(b, h, s.nut ? 0.5 : 1);
      if (p.onN > 6) { const k = Math.exp(-p.roll * h), n = 70 * h; b.vx *= k; b.vx -= clamp(b.vx, -n, n); b.av *= k; }
      const v = Math.hypot(b.vx, b.vy); if (v > 3500) { b.vx *= 3500 / v; b.vy *= 3500 / v; }
      p.pvx = b.vx; p.pvy = b.vy; p.airT += h;
    }
  }
  magnet(p, h) {
    let T = null, best = 1000; const b = p.b;
    for (const q of this.toilets) { if (q.used || (q.lid && !q.lidOpen)) continue; const m = this.mouthOf(q, tmp), d = Math.hypot(m.x - b.x, m.y - b.y); if (d < best) { best = d; T = q; } }
    if (!T) return;
    // steer: aim at a point over the mouth while beside or below it, at the bowl once above
    const m = this.mouthOf(T, tmp), above = b.y < m.y - 20, tx = m.x, ty = above ? m.y + 20 : m.y - 130, d = Math.hypot(tx - b.x, ty - b.y) || 1, pull = (5200 * (1 - best / 1150)) * this.shot.magnet;
    b.vx += ((tx - b.x) / d) * pull * h; b.vy += ((ty - b.y) / d) * pull * h;
    const nx = -(ty - b.y) / d, ny = (tx - b.x) / d, side = b.vx * nx + b.vy * ny, k = side * Math.min(1, h * 5 * (1 - best / 1000)); b.vx -= nx * k; b.vy -= ny * k;
  }
  mouthOf(T, out) { const m = TOILETS[T.t].mouth, lx = (m[0][0] + m[1][0]) / 2 * T.face, ly = (m[0][1] + m[1][1]) / 2, c = Math.cos(T.a), n = Math.sin(T.a); out.x = T.x + lx * c - ly * n; out.y = T.y + lx * n + ly * c; return out; }
  fanOn(b, h, k) {
    const d = GADGETS.fan;
    for (const g of this.gadgets) {
      if (g.t !== 'fan' || !g.run) continue;
      const dx = b.x - g.x, dy = b.y - g.y, c = Math.cos(g.a), n = Math.sin(g.a), along = dx * c + dy * n, side = -dx * n + dy * c;
      if (along < 0 || along > d.reach + 38 || Math.abs(side) > d.width / 2 + 10) continue;
      const f = d.push * FAN * k * (1.15 - 0.4 * along / (d.reach + 38)) * (Math.abs(side) > d.width / 2 - 15 ? 0.5 : 1); b.vx += c * f * h; b.vy += n * f * h;
      if (k > 0.46 && this.t - g.hitT > 0.5) { this.emit('fan', b.x, b.y, {}); } if (k > 0.46) g.hitT = this.t;
    }
  }
  windOnBlocks(h) { let any = false; for (const g of this.gadgets) if (g.t === 'fan') any = true; if (!any) return; for (const e of this.blocks) if (!e.gone && !e.b.asleep && MATERIALS[e.m].density < 0.6) this.fanOn(e.b, h, 0.45); for (const e of this.things) if (!e.gone && !e.b.asleep && THINGS[e.t].density < 0.6) this.fanOn(e.b, h, 0.225 / THINGS[e.t].density); }          // the toilet roll flies, a toothbrush only slides

  /* ---------------------------------------------------------------- contacts */
  readContacts() {
    const C = this.phys.contacts, n = this.phys.contactN; for (const p of this.poos) p.now = 0; const on = this.machine && this.armed; this.rolling = null;
    for (let i = 0; i < n; i++) {
      const c = C[i], ua = c.a && c.a.user, ub = c.b && c.b.user; if (!ua || !ub) continue;
      if (ua.kind === 'critter' && c.ny > 0.5) { ua.stand = 8; ua.na = Math.atan2(-c.nx, c.ny); } else if (ub.kind === 'critter' && c.ny < -0.5) { ub.stand = 8; ub.na = Math.atan2(c.nx, -c.ny); }
      if (ua.kind === 'critter' && Math.abs(c.nx) > 0.75 && ua.b && ub.kind !== 'poo') { if (c.nx * ua.dir > 0) ua.dir = -ua.dir; } else if (ub.kind === 'critter' && Math.abs(c.nx) > 0.75 && ub.b && ua.kind !== 'poo') { if (-c.nx * ub.dir > 0) ub.dir = -ub.dir; }
      if (on) {                          // a machine goes on between the shots too
        if (PART(ua)) this.onPart(ua, ub, c, c.b); else if (PART(ub)) this.onPart(ub, ua, c, c.a);
        this.rolls(ua, ub, c); this.rolls(ub, ua, c);
      } else if (!this.live) continue;
      if (ua.kind === 'poo') this.pooHits(ua, ub, c, 1); else if (ub.kind === 'poo') this.pooHits(ub, ua, c, -1);
      else {
        if (ua.kind === 'toilet' && ua.rope) this.nudge(ua, c, -1); else if (ub.kind === 'toilet' && ub.rope) this.nudge(ub, c, 1);
        if (c.began && c.speed > 90) this.knock(ua, ub, c);
      }
    }
    for (const p of this.poos) p.onN = p.now ? p.onN + 1 : 0;
  }
  /** The fastest ball that rolls along something fixed, for the ear. */
  rolls(e, o, c) { if ((e.kind !== 'thing' && e.kind !== 'block') || (o.kind !== 'static' && o.kind !== 'dirt') || !e.b || e.b.shape !== 'circle') return; const v = Math.hypot(e.b.vx, e.b.vy); if (v > 60 && (!this.rolling || v > this.rolling.speed)) this.rolling = { speed: v, x: c.x, y: c.y, what: e.kind === 'thing' ? e.t : e.m }; }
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
    if (a.kind === 'thing' || b.kind === 'thing') loud = true;
    if (loud && this.fx && c.speed > 130) { const e = a.kind === 'thing' ? a : b.kind === 'thing' ? b : a.kind === 'block' ? a : b; this.emit('hit', c.x, c.y, { speed: c.speed, material: e.m, damage: J, thing: e.kind === 'thing' ? e.t : null }); if (c.speed > 260) this.fx.dust(c.x, c.y, 2); }
  }
  hurtBlock(e, dmg, hard) {        // hard: a blow with no upper limit (a supercharge, a bang) or false
    if (e.gone || !this.live) return; const m = MATERIALS[e.m]; if (m.hp === Infinity) return;
    if (dmg < m.hp * 0.1 || e.hp <= 0) return; if (!hard && MOST[e.m]) { if (e.tookAt !== this.shot.t0) { e.tookAt = this.shot.t0; e.took = 0; } dmg = Math.min(dmg, m.hp * MOST[e.m] - e.took); e.took += dmg; if (dmg <= 0) return; }
    e.hp -= dmg; e.dmg = clamp(1 - e.hp / m.hp, 0, 1); this.damage += dmg; if (e.hp <= 0) this.breaks.push(e);
  }
  hurtCritter(c, n, vx, vy) {
    if (c.gone || !this.live) return; if (this.t - c.hurtT < 0.22) return; c.hurtT = this.t; c.hp -= n; this.hits++;
    const b = c.b, x = b ? b.x : c.x, y = b ? b.y : c.y;
    if (c.hp > 0) { this.emit('hit', x, y, { speed: 300, material: 'critter', damage: n }); if (this.fx) this.fx.text(x, y - 30, 'ow', 'damage', this.player); return; }
    c.gone = true; c.x = x; c.y = y; if (b) { this.phys.removeBody(b); c.b = null; }
    const pts = this.points(CRITTERS[c.t].points, x, y, 'score'); this.emit('critter', x, y, { id: c.t, points: pts });
    if (this.fx) this.fx.knocked(c, vx, vy);
    if (c.food) this.gain(c.food, x, y);
  }
  light(g, d) { if (g.fuse < 0) g.fuse = this.t + d; }
  pullLever(g) {
    if (g.on) return; g.on = true; g.onT = this.t; if (g.b) { this.phys.removeBody(g.b); g.b = null; }
    this.emit('trigger', g.x, g.y, { gadget: g.i, what: 'lever' }); this.raise('trigger', g.x, g.y);
    const G = this.gadgets[g.gate]; if (G && G.t === 'gate') this.openGate(G);
    this.emit('hit', g.x, g.y, { speed: 400, material: 'iron', damage: 0, lever: true }); this.runWires(g.i);
  }

  pooHits(p, o, c, sign) {
    if (p.gone || p.hidden) return; const b = p.b, nx = c.nx * sign, ny = c.ny * sign, first = c.began, speed = c.speed;      // the normal points from the poo into the other thing
    const t = this.t; p.now = 1; p.onT = t;
    const isT = o.kind === 'toilet' || o.kind === 'lid', oid = o.id;
    if (o.kind === 'toilet' && o.rope && c.impulse > 0) o.om += clamp(nx * c.impulse * b.invMass * p.mass / 42000 / o.rope, -1.2, 1.2);
    if (o.kind === 'toilet' && o.used && t - o.flushT < 0.05) return;
    if (isT) { if (!p.toiletTouch.includes(oid)) p.toiletTouch.push(oid); if (o.kind === 'toilet' && first && speed > 160) { o.shake = Math.min(1, o.shake + speed / 1600); } } if (SCENERY(o) && !p.touched.includes(oid)) { p.touched.push(oid); if (!this.seen.includes(oid)) { this.seen.push(oid); if (isT) this.rims.push({ id: oid, x: c.x, y: c.y }); else this.raise('bounce', c.x, c.y); } }
    if (p.jet && o.kind !== 'critter') { p.jet = 0; b.gravityScale = p.grav; } if (p.flap) { p.flap = 0; b.gravityScale = p.grav; }
    if (!first) return;
    if (p.first < 0) p.first = t;
    const s = this.shot, mat = o.kind === 'block' ? o.m : o.kind === 'toilet' || o.kind === 'lid' ? 'tile' : o.t === 'bouncer' ? 'rubber' : o.kind === 'gadget' ? 'iron' : o.kind === 'static' ? 'tile' : o.kind;
    const mB = c.a === b ? c.b : c.a, om = o.mass || 0, mu = om && mB.invMass ? p.mass * om / (p.mass + om) : p.mass;
    let J = mu * speed * HIT; if (p.small) J *= 1.6;
    // lemon: straight through
    if (s.lemon && p.eaten < 3 * s.lemon && (o.kind === 'block' || o.kind === 'lid' || o.t === 'gate' || o.t === 'spinner')) { this.eat(p, o, c); return; }
    if (first && this.fx) { this.fx.splat(p, o, c.x, c.y, nx, ny, speed); if (speed > 110) this.emit(mat === 'rubber' || o.kind !== 'block' ? 'bounce' : 'hit', c.x, c.y, { speed, material: mat, damage: J }); }
    if (o.t === 'bouncer') { o.pulse = 1; } if (o.kind === 'block' && o.m === 'rubber') this.emit('bounce', c.x, c.y, { speed, material: 'rubber' });
    if (o.kind === 'block') {
      this.hits++; const was = o.hp; this.hurtBlock(o, J / (1 + om / 3000), !!s.nut);
      if (o.hp <= 0 && was > 0) { const keep = s.nut ? clamp(p.mass / (p.mass + om) + 0.22, 0, 0.93) : THROUGH * p.mass / (p.mass + om) + 0.1; b.vx += (p.pvx * keep - b.vx) * keep; b.vy += (p.pvy * keep - b.vy) * keep; }
    } else if (o.kind === 'critter') { this.hurtCritter(o, (speed < 380 ? 1 : speed < 850 ? 2 : 3) + (p.mass > 4000 ? 1 : 0), p.pvx * 0.6, p.pvy * 0.4 - 220); b.vx = b.vx * 0.3 + p.pvx * 0.6; b.vy = b.vy * 0.3 + p.pvy * 0.6; return; } else if (o.t === 'beans') { if (speed > 140) this.light(o, 0.03); } else if (o.t === 'lever') { this.pullLever(o); b.vx = p.pvx * 0.85; b.vy = p.pvy * 0.85; return; } else if (o.kind === 'lid') { if (mu * speed * LID > LID_KNOCK) this.knockLid(o.T); }
    if (s.wars) { this.warHit(p, o, c, nx, ny); return; }
    if (p.slam && speed > 300) { p.slam = false; this.emit('splat', c.x, c.y, { size: 1.4 }); this.explode(c.x, c.y, 185, 0.62, 'thump', p); }
    // what happens where it lands. The inside of a toilet is not a landing: it is on its way in.
    if (o.kind === 'toilet' || (o.kind === 'lid' && o.T.used)) return;
    p.lands++;
    const boom = s.chili || s.prune; if (boom && !p.small && p.lands > (s.gum ? 2 : 0)) { this.booms.push({ p, x: c.x, y: c.y, nx, ny }); return; }
    if (p.sticky && speed > 20 && !p.stuck && !PART(o) && o.t !== 'belt') this.stick(p, o, mB, c);
  }
  stick(p, o, body, c) {
    p.stuck = true; p.stuckT = this.t; const b = p.b; this.emit('splat', c.x, c.y, { size: p.r / 24 });
    if (body && body.type === 'dynamic' && !(o.kind === 'block' && o.hp <= 0)) { p.stuckTo = o; p.joint = this.phys.addJoint({ type: 'weld', a: b, b: body, x: c.x, y: c.y }); } else { b.gravityScale = 0; b.vx = b.vy = b.av = 0; }
  }
  eat(p, o, c) {
    p.eaten++; const b = p.b; b.vx = p.pvx; b.vy = p.pvy; this.hits++;
    if (o.kind === 'block') { if (!o.gone && !this.breaks.includes(o)) { o.hp = 0; o.eaten = true; this.breaks.push(o); } } else if (o.kind === 'lid') { const T = o.T; T.lidOpen = true; T.lidA = 1; if (T.lidB) { const q = T.lidB; T.lidB = null; this.later.push(q); } this.emit('lid', T.x, T.y - 30, { open: true, toilet: T.i }); } else if (!o.gone) { o.gone = true; if (o.b) { this.later.push(o.b); o.b = null; } this.emit('break', c.x, c.y, { material: 'iron' }); }
    if (this.fx) this.fx.acid(c.x, c.y);
  }
  later = [];

  /** A bang. kind: 'chili' | 'beans' | 'pie' | 'thump'. */
  explode(x, y, R, pow, kind, not = null) {
    this.emit('explode', x, y, { radius: R, kind }); if (this.fx) this.fx.explode(x, y, R, pow, kind);
    for (const e of this.loose()) {
      const b = e.b; let dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy); const reach = R + Math.min(60, (e.ext || e.r || 30) * 0.7); if (d > reach) continue;
      const f = 1 - 0.75 * d / reach, dv = pow * 1150 * f * Math.min(1.5, Math.sqrt(2600 / e.mass)); if (d < 1) { dx = 0; dy = -1; d = 1; }
      this.shove(b, dx / d * dv, dy / d * dv - dv * 0.35, clamp(dx * 0.01, -1, 1) * 3 * f);
      if (e.kind === 'block') this.hurtBlock(e, pow * 215 * f * f, true); else if (e.kind === 'critter') this.hurtCritter(e, 3, dx / d * dv, dy / d * dv - 300); else if (e.t === 'beans') this.light(e, 0.1 + 0.1 * d / R);
    }
    for (const p of this.poos) { if (p === not || p.gone || p.hidden) continue; const dx = p.b.x - x, dy = p.b.y - y, d = Math.hypot(dx, dy) || 1; if (d > R || d < 2) continue; const dv = pow * 700 * (1 - 0.7 * d / R); if (!p.stuck) this.shove(p.b, dx / d * dv, dy / d * dv - dv * 0.3, 0); }
    for (const T of this.toilets) { const m = this.mouthOf(T, tmp), d = Math.hypot(m.x - x, m.y - y); if (d < R + 40) { if (kind !== 'thump' || d < R * 0.7) this.knockLid(T); T.shake = 1; if (T.rope) T.om += clamp((T.x - x) / R, -1, 1) * 420 * pow / T.rope; } }
    for (const g of this.gadgets) if (g.t === 'lever' && !g.on && Math.hypot(g.x - x, g.y - y) < R) this.pullLever(g);
    this.airBlast(x, y, R, null);
    if (this.onExplode) this.onExplode(x, y, R, pow, kind);
  }
  airBlast(x, y, R, test) {       // flying things and balloons in reach of a bang
    for (const c of this.critters) { if (c.gone || c.b || !c.there) continue; const ex = c.x - x, ey = c.y - y, d = Math.hypot(ex, ey); if (d < R + c.r && (!test || test(ex, ey, d))) this.hurtCritter(c, 3, ex * 3, ey * 3 - 200); }
    for (const g of this.gadgets) { if (g.t !== 'balloon' || g.gone) continue; const ex = g.x - x, ey = g.y - y, d = Math.hypot(ex, ey); if (d < R + 30 && (!test || test(ex, ey, d))) this.pop(g); }
    if (this.ropes.length) this.bangRopes(x, y, R, test);
  }
  slick(x, y, nx, ny, p) {        // the prune: a wet wave along the ground, and nothing in it stands firm any more
    const R = 230; this.emit('splat', x, y, { size: 2 }); this.slicks.push({ x, y, r: R, t: this.t }); if (this.fx) this.fx.slick(x, y, R);
    for (const e of this.loose()) { const dx = e.b.x - x, dy = e.b.y - y, d = Math.hypot(dx, dy); if (d > R + 40) continue; const f = 1 - 0.6 * d / (R + 40); if (e.kind === 'block') { e.slick = true; e.b.friction = 0.03; } const low = clamp(1.3 - Math.abs(dy) / 140, 0.2, 1); this.shove(e.b, Math.sign(dx || 1) * 520 * f * low, -60 * f, 0); if (e.kind === 'critter') this.hurtCritter(e, 1, dx, -250); }
    for (let i = 0; i < 6; i++) { const k = i < 3 ? 1 : -1, v = 260 + 150 * (i % 3); this.addPoo({ animal: p.animal, x: x - nx * 14, y: y - ny * 14, vx: p.pvx * 0.35 + k * v, vy: -120 - 90 * (i % 3), small: true, r: 11, from: p, density: 1.5, rest: 0.15, fric: 0.01 }); }
  }
  pop(g) {
    g.gone = true; this.emit('bounce', g.x, g.y, { speed: 500, material: 'balloon' }); this.raise('balloon', g.x, g.y); if (this.fx) this.fx.pop(g.x, g.y);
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
  /** Poos, or the level's own loose things. */
  checkToilets(list) {
    for (const T of this.toilets) {
      const since = this.t - T.flushT; if (T.used && since > FLUSH) continue; if (T.lid && !T.lidOpen && !T.used) continue; if (T.fall) continue;
      const d = TOILETS[T.t], S = d.sensor, c = Math.cos(T.a), n = Math.sin(T.a), m = d.mouth;
      for (const p of list) {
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
    const s = this.shot, x = p.b.x, y = p.b.y, thing = p.kind === 'thing' ? THINGS[p.t] : null, id = thing ? p.t : null;
    if (T.used) { const pts = this.points(SCORE.extraPlop + (thing ? thing.points / 2 : 0), x, y, thing ? 'thing' : 'score', thing && thing.name); this.emit('plop', x, y, { toilet: T.i, points: pts, chain: this.chain, bounces: 0, swish: false, extra: true, thing: id }); if (this.fx) this.fx.splash(T, x, y, 0.5); this.goneIn(p, T); return; }
    T.used = true; T.by = this.player; T.flushT = this.t; T.flushed = false; T.shake = 1; this.plops.push(T.i); if (s) s.plops++; this.hits++;
    for (const r of this.rims) if (r.id !== T.id && !r.done) { r.done = true; this.raise('bounce', r.x, r.y); }          // the rim of another toilet was a bounce; the one it lands in was not
    const chain = Math.min(SCORE.chainMax, this.chain), swish = !thing && !p.toiletTouch.includes(T.id);
    const pts = this.points((thing ? thing.points : TOILETS[T.t].points) * (1 + chain) + (swish ? SCORE.swish : 0), x, y, thing ? 'thing' : 'toilet', thing && thing.name, swish);
    this.emit('plop', x, y, { toilet: T.i, points: pts, chain, bounces: this.bounceN, swish, thing: id }); if (this.fx) this.fx.splash(T, x, y, 1);
    if (s && s.chili && !thing && !p.small) this.booms.push({ p: null, x, y: y - 60, nx: 0, ny: 1, soft: true });
    this.goneIn(p, T); if (this.onPlop) this.onPlop(T);
  }

  /** Down it goes. */
  goneIn(p, T) {
    if (p.kind !== 'thing') { this.dropPoo(p, 'in'); return; } const x = p.b.x, y = p.b.y; this.removeLoose(p); p.sunk = T.i; this.sunk.push(p.i);
    if (!this.swept && this.things.every((e) => e.sunk >= 0 || e.t == null)) { this.swept = true; this.points(SCORE.cleanSweep, x, y - 60, 'score'); this.emit('sweep', x, y, {}); }
  }

  /* ---------------------------------------------------------------- pipes, and what hangs in the air */
  /** Which mouth of a pipe is p going into? -1: neither. */
  atMouth(g, p) {
    const b = p.b; for (let k = 0; k < 2; k++) {
      const mx = k ? g.x2 : g.x, my = k ? g.y2 : g.y, a = k ? g.a2 : g.a, dx = b.x - mx, dy = b.y - my, c = Math.cos(a), n = Math.sin(a), out = dx * c + dy * n, side = Math.abs(-dx * n + dy * c);
      if (out < -8 || out > Math.max(26, p.r + 8) || side > 44) continue; if (p.pvx * c + p.pvy * n > 40) continue; return k;
    }
    return -1;
  }
  /** In at mouth k: when, where and how fast it comes out. */
  pipeWay(g, k, p) {
    const v = clamp(Math.hypot(p.pvx, p.pvy) * 0.92, 520, 1700), q = k ? 0 : 1, mx = k ? g.x2 : g.x, my = k ? g.y2 : g.y; g.pulse = 1; this.raise('pipe', mx, my, 'p' + g.id);
    this.emit('pipe', mx, my, {}); if (this.fx) this.fx.pipe(mx, my, k ? g.a2 : g.a); return { t: this.t + 0.18, x: q ? g.x2 : g.x, y: q ? g.y2 : g.y, a: q ? g.a2 : g.a, v };
  }
  checkPipes() {
    for (const g of this.gadgets) {
      if (g.t !== 'pipe') continue;
      for (const p of this.poos) {
        if (p.gone || p.hidden || this.t < p.pipeCd || p.stuck) continue; const b = p.b;
        const k = this.atMouth(g, p); if (k < 0) continue; p.pipe = this.pipeWay(g, k, p); p.hidden = true; if (!p.touched.includes(g.id)) p.touched.push(g.id);
        b.gravityScale = 0; b.vx = b.vy = 0; b.mask = 0; b.x = p.pipe.x; b.y = p.pipe.y;
      }
    }
  }
  leavePipe(p) {
    const q = p.pipe, c = Math.cos(q.a), n = Math.sin(q.a), d = p.r + 4; p.hidden = false; p.pipe = null; p.pipeCd = this.t + 0.35; p.jet = p.flap = 0;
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
    for (const f of this.foods) if (!f.gone && this.airHit(f.x, f.y, 24)) { f.gone = true; this.gain(f.f, f.x, f.y); }
  }
  airHit(x, y, r) {
    for (const p of this.poos) { if (p.gone || p.hidden) continue; const dx = p.b.x - x, dy = p.b.y - y, R = r + p.r; if (dx * dx + dy * dy < R * R) return p; }
    if (this.n % 3 === 0) for (const e of this.blocks) { if (e.gone || e.b.asleep) continue; const b = e.b, dx = b.x - x, dy = b.y - y, R = r + e.ext; if (dx * dx + dy * dy > R * R || b.vx * b.vx + b.vy * b.vy < 14400) continue; const d = SHAPES[e.s]; if (d.r) return e; const c = Math.cos(b.a), n = Math.sin(b.a), lx = Math.abs(dx * c + dy * n) - d.w / 2, ly = Math.abs(-dx * n + dy * c) - d.h / 2; if (lx < r && ly < r) return e; }
    for (const e of this.things) { if (e.gone || e.hidden || e.b.asleep) continue; const b = e.b, dx = b.x - x, dy = b.y - y, R = r + (e.t === 'brush' ? 20 : e.ext * 0.8); if (dx * dx + dy * dy < R * R && b.vx * b.vx + b.vy * b.vy > 14400) return e; }
    return null;
  }
  gain(id, x, y) {
    const tray = this.held[this.player]; this.hits++; this.emit('food', x, y, { id }); if (this.fx) this.fx.food(id, x, y, this.player);
    if (tray.length < GOAL_TRAY) { tray.push(id); this.points(SCORE.food, x, y, 'score'); } else this.points(SCORE.food * 5, x, y, 'score');
  }

  /* ---------------------------------------------------------------- points */
  points(n, x, y, kind, name = null, swish = false) {
    if (this.t - this.lastScore < SCORE.comboWindow) this.combo++; else this.combo = 1; this.lastScore = this.t;
    const k = Math.min(2, 1 + SCORE.comboStep * (this.combo - 1)) * (this.shot && this.shot.nugget ? 2 : 1), v = Math.round(n * k / 10) * 10; this.score[this.player] += v;
    if (this.fx) { this.fx.scored(v, x, y, kind, this.player, this.combo, name, swish); this.emit('score', x, y, { points: v, player: this.player }); if (this.combo > 1) this.emit('combo', x, y, { n: this.combo }); }
    return v;
  }

  /* ---------------------------------------------------------------- the end of a step */
  dropPoo(p, how) {
    if (p.gone) return; p.gone = true; p.x = p.b.x; p.y = p.b.y; if (this.fx) this.fx.pooGone(p, how);
    if (p.joint) { this.phys.removeJoint(p.joint); p.joint = null; } this.phys.removeBody(p.b);
  }
  agePoos(h) {
    for (const p of this.poos) {
      if (p.gone || p.hidden) continue; const b = p.b, t = this.t;
      if (b.x < -140 || b.x > this.W + 140 || b.y > this.H + 160) { this.dropPoo(p, 'out'); continue; }
      if (p.stuck) { if (p.joint && p.stuckTo && p.stuckTo.gone) { this.phys.removeJoint(p.joint); p.joint = null; p.stuck = false; p.still = 0; } else if (t - p.stuckT > 1.5) { this.dropPoo(p, 'rest'); continue; } }
      if (p.first < 0) { if (t - p.t0 > 12) this.dropPoo(p, 'rest'); continue; }
      const v = b.vx * b.vx + b.vy * b.vy; p.still = v < 1600 && p.now ? p.still + h : 0;
      if (p.still > (p.small ? 0.25 : 0.5) || t - p.first > (p.small ? 4 : 9)) this.dropPoo(p, 'rest');
    }
  }
  finishStep(h) {
    if (this.booms.length) {
      for (const q of this.booms.splice(0)) {
        const s = this.shot, p = q.p; if (p && p.gone) continue; if (s.wars) { this.burst(q); continue; } if (p) this.dropPoo(p, 'burst');
        if (s.prune && p) this.slick(q.x, q.y, q.nx, q.ny, p);
        if (s.chili) this.explode(q.x, q.y, (q.soft ? 170 : 250) * (1 + 0.25 * (s.chili - 1)), q.soft ? 0.7 : 1.3, 'chili');
      }
    }
    if (this.breaks.length) {
      const list = this.breaks; for (let i = 0; i < list.length; i++) this.breakBlock(list[i]); list.length = 0;
      if (this.brokenN >= 3 && this.t - this.crumbT > 1.2) { this.crumbT = this.t; this.brokenN = 0; this.emit('crumble', this.lastBx, this.lastBy, {}); }
    }
    if (this.later.length) { for (const b of this.later) this.phys.removeBody(b); this.later.length = 0; }
    if (this.poos.length) { let k = 0; for (const p of this.poos) if (!p.gone) this.poos[k++] = p; this.poos.length = k; }
    if (this.n % 8 === 0) {
      for (const e of this.blocks) if (!e.gone && (e.b.y > this.H + 260 || e.b.x < -260 || e.b.x > this.W + 260)) { this.untie(e); e.gone = true; e.x = e.b.x; e.y = e.b.y; if (e.rope != null) { const g = this.gadgets[e.rope]; if (g) g.joint = null; } this.phys.removeBody(e.b); e.b = null; }
      for (const c of this.critters) if (!c.gone && c.b && c.b.y > this.H + 200) { if (this.live) { c.hurtT = -9; this.hurtCritter(c, 9, 0, 0); } else { c.gone = true; this.phys.removeBody(c.b); c.b = null; } }
      for (const g of this.gadgets) if (g.t === 'beans' && !g.gone && g.b.y > this.H + 200) { this.untie(g); g.gone = true; this.phys.removeBody(g.b); g.b = null; }
    }
    for (const g of this.gadgets) if (g.pulse > 0) g.pulse = Math.max(0, g.pulse - h * 4);
    for (const f of this.foods) if (f.fall && !f.gone) { f.vy += PHYS.g * h; f.y += f.vy * h; const r = f.vy > 0 && this.phys.raycast(f.x, f.y - 10, f.x, f.y + 24, WORLD_MASK | CAT.BLOCK | CAT.GADGET); if (r) { f.y = r.y - 22; f.vy = 0; f.fall = false; } if (f.y > this.H + 100) f.gone = true; }
    for (const T of this.toilets) if (T.used && T.flushT > -5) { const q = this.t - T.flushT; if (!T.flushed && q > 0.32) { T.flushed = true; this.emit('flush', T.x, T.y, { toilet: T.i }); } if (q > FLUSH) { T.flushT = -9; this.dropLid(T); } }
    if (this.live) this.watchCalm(h);
  }
  breakBlock(e) {
    if (e.gone) return; const b = e.b, m = MATERIALS[e.m]; if (this.machine) this.untie(e); e.gone = true; e.x = b.x; e.y = b.y; e.a = b.a; this.brokenN++; this.lastBx = b.x; this.lastBy = b.y;
    if (e.rope != null) { const g = this.gadgets[e.rope]; if (g && g.joint) { this.phys.removeJoint(g.joint); g.joint = null; } }
    for (const p of this.poos) if (p.stuckTo === e && p.joint) { this.phys.removeJoint(p.joint); p.joint = null; p.stuck = false; p.stuckTo = null; p.still = 0; }
    this.emit('break', b.x, b.y, { material: e.m }); if (this.fx) this.fx.broke(e, b);
    const near = this.phys.query(b.x - e.ext - 6, b.y - e.ext - 6, b.x + e.ext + 6, b.y + e.ext + 6, this.nearList || (this.nearList = [])); for (const q of near) if (q.type === 'dynamic') this.phys.wake(q); near.length = 0;
    this.phys.removeBody(b); e.b = null; if (m.score) this.points(m.score, e.x, e.y, 'score');
  }
  /** Has everything come to rest after a shot? */
  watchCalm(h) {
    let busy = this.poos.length > 0 || this.booms.length > 0; if (busy) { this.quietT = 0; this.calm = 0; this.phys.calm = 0; return; }
    this.quietT += h; this.phys.calm = this.stillness();
    for (const T of this.toilets) if ((T.used && T.flushT > -5) || T.fall || (T.lid && T.lidOpen && T.lidA < 1)) busy = true;
    if (!busy) for (const g of this.gadgets) { if (!g.gone && g.t === 'beans' && (g.fuse >= 0 || moving(g.b))) { busy = true; break; } if (g.t === 'gate' && g.on && !g.lift && this.t - g.onT < 0.6) { busy = true; break; } }
    if (!busy) for (const e of this.blocks) if (!e.gone && moving(e.b) && e.rope == null) { busy = true; break; }
    if (!busy) for (const c of this.critters) if (!c.gone && c.b && CRITTERS[c.t].kind === 'sit' && moving(c.b)) { busy = true; break; }
    if (!busy && this.machine) busy = this.partsBusy();
    if (!busy) for (const f of this.foods) if (f.fall && !f.gone) busy = true;
    this.calm = busy ? 0 : this.calm + h;
  }
  get settled() { return !this.live || (this.poos.length === 0 && (this.calm > (this.machine ? 0.5 : 0.2) || this.quietT > this.cap)); }
  /** However much still moves, a shot is over this long after its last poo has gone. */
  get cap() { return 12; }
  endShot() { this.live = false; this.shot = null; this.phys.calm = 0; for (const p of this.poos) this.dropPoo(p, 'rest'); this.poos.length = 0; }
  goalsLeft() { let n = 0; for (const T of this.toilets) if (T.goal && !T.used) n++; return n; }
}
// What counts as a bounce on the way to a toilet: things that stay put when they are hit, each once. Another toilet counts, the one it lands in does not.
const FIXED = new Set(['bouncer', 'spinner', 'mover', 'seesaw', 'pipe', 'gate', 'funnel', 'belt', 'trapdoor']);
const PART = (o) => o.kind === 'gadget' && (o.t === 'button' || o.t === 'spring');
const SCENERY = (o) => o.kind === 'dirt' || o.kind === 'static' || o.kind === 'toilet' || o.kind === 'lid' || (o.kind === 'gadget' && FIXED.has(o.t));
const tmp = { x: 0, y: 0, a: 0 };
const crush = (by, own) => (by === Infinity ? 1 : clamp(Math.sqrt(by / own), 1, 3));
const ease = (u) => u * u * (3 - 2 * u);
Object.assign(Sim.prototype, machine);
