// V2 (CONTRACT.md 14): what makes a building a building and a contraption go. Mixed into Sim (sim.js): loose things that are not poo, pins,
// ropes that can be cut, pulleys, wires, buttons, springs, belts, trapdoors, buckets; the chain; dominoes; how much of a building is down.
// Everything here is plain data between shots (it goes through Sim.save / load like the rest), and nothing of it runs in a level that has none.
import { THINGS, SHAPES, TOILETS, GADGETS, SCORE, PHYS } from '../core/catalog.js';
import { CAT, clamp } from './rules.js';

const H = 1 / PHYS.hz;
const FAST = 600;                             // what moves faster than this cuts a rope it crosses
const PRESS = 60, LAND = 30;                  // closing speeds that press a button, and that count as landing on a spring
const TOPPLED = 0.9;                          // a domino this far over (rad) has gone
const RUN = 4, RUN_T = 1.4, RUN_X = 220;      // so many dominoes one after another are a run: no more than this long and this far between two
const DOWN_D = 90, DOWN_A = Math.PI / 3;      // a piece of a building is down when it lies this far from where it stood, or has turned this much
const DOOR = 22;                              // how a trapdoor swings open, rad/s^2: faster than what lies on it falls
const BUCKET = 0.48, GATE = 0.48;             // density: an empty bucket weighs about 1650, a gate that hangs on a pulley about 2400. A phone, a marble or any poo in the bucket lifts the gate
const PULL_END = 40;                          // a pulley has run when its rope has moved this far and has stopped
/** What a thing sounds like, in the materials the ear knows. */
export const FEEL = { phone: 'glass', keys: 'iron', ring: 'iron', specs: 'glass', brush: 'card', teeth: 'tile', wallet: 'card', remote: 'card', marble: 'glass', bowling: 'iron', roll: 'card' };
const NEW = new Set(['funnel', 'button', 'spring', 'belt', 'trapdoor', 'bucket']);
const SWITCH = new Set(['fan', 'belt', 'spinner']);

/* ------------------------------------------------------------------ the level's lists -> plain data */
const at = (e, x, y, out) => { const c = Math.cos(e.a), n = Math.sin(e.a), dx = x - e.x, dy = y - e.y; out[0] = dx * c + dy * n; out[1] = -dx * n + dy * c; return out; };
export function machineSnapshot(L, S, nextId, hangUp) {
  let id = nextId; const find = (r) => { if (!Array.isArray(r)) return null; const l = { block: S.blocks, thing: S.things, toilet: S.toilets, gadget: S.gadgets }[r[0]], e = l && l[r[1]]; return e && !e.gone ? e : null; };
  S.things = (L.things || []).map((o, i) => {
    const d = THINGS[o.id]; if (!d) return { kind: 'thing', id: id++, i, gone: true, t: null, sunk: -1, lost: false };
    return { kind: 'thing', id: id++, i, t: o.id, name: `thing.${o.id}`, m: FEEL[o.id], x: o.x, y: o.y, a: o.a || 0, vx: 0, vy: 0, av: 0, slp: false, mass: (d.r ? Math.PI * d.r * d.r : d.w * d.h) * d.density, r: d.r || Math.hypot(d.w, d.h) / 2, ext: d.r || Math.hypot(d.w, d.h) / 2, gone: false, sunk: -1, lost: false, hidden: false, pipe: null, pipeCd: 0, pvx: 0, pvy: 0 };
  });
  const p = [0, 0];
  S.pins = []; for (const o of L.pins || []) { const e = find(o.on); if (!e) continue; at(e, o.x, o.y, p); S.pins.push({ on: [e.kind, e.i], x: o.x, y: o.y, min: o.min ?? null, max: o.max ?? null, lx: p[0], ly: p[1], a0: e.a, gone: false }); }
  S.ropes = (L.ropes || []).map((o, i) => {
    let ea = find(o.a), eb = find(o.b), ax = o.ax, ay = o.ay, bx = o.bx, by = o.by; const r = { i, a: null, b: null, lax: 0, lay: 0, lbx: 0, lby: 0, len: 0, cut: !!o.cut, gone: false };
    if (!ea && eb) { [ea, eb] = [eb, ea]; [ax, ay, bx, by] = [bx, by, ax, ay]; } if (!ea) { r.gone = true; return r; }
    r.a = [ea.kind, ea.i]; at(ea, ax, ay, p); r.lax = p[0]; r.lay = p[1]; r.len = o.length > 0 ? o.length : Math.max(4, Math.hypot(ax - bx, ay - by));
    if (eb) { r.b = [eb.kind, eb.i]; at(eb, bx, by, p); r.lbx = p[0]; r.lby = p[1]; } else { r.lbx = bx; r.lby = by; }
    if (ea.kind === 'toilet' && !eb) { hangUp(ea, bx, by); r.hang = true; }          // a toilet on a rope swings as with `hang`; cut, it comes down
    return r;
  });
  S.pulleys = (L.pulleys || []).map((o, i) => {
    const ea = find(o.a), eb = find(o.b), r = { i, a: null, b: null, lax: 0, lay: 0, lbx: 0, lby: 0, wx: o.wx, wy: o.wy, wx2: o.wx2, wy2: o.wy2, total: 0, len0: 0, last: 0, still: 0, ran: false, gone: false }; if (!ea || !eb) { r.gone = true; return r; }
    r.a = [ea.kind, ea.i]; at(ea, o.ax, o.ay, p); r.lax = p[0]; r.lay = p[1]; r.b = [eb.kind, eb.i]; at(eb, o.bx, o.by, p); r.lbx = p[0]; r.lby = p[1];
    r.total = Math.hypot(o.ax - o.wx, o.ay - o.wy) + Math.hypot(o.bx - o.wx2, o.by - o.wy2); for (const e of [ea, eb]) if (e.kind === 'gadget' && e.t === 'gate') e.lift = true; return r;
  });
  S.wires = (L.wires || []).filter((w) => w && Array.isArray(w.to) && w.does).map((w) => ({ from: w.from, to: w.to.slice(), does: w.does }));
  S.wreck = []; for (const e of S.blocks) if (e.g >= 0 && !e.gone) { while (S.wreck.length <= e.g) S.wreck.push({ total: 0, down: 0, done: false }); S.wreck[e.g].total++; }
  S.machine = !!(S.things.length || S.pins.length || S.ropes.length || S.pulleys.length || S.wires.length || S.wreck.length || S.gadgets.some((g) => NEW.has(g.t)) || S.blocks.some((e) => e.s === 'domino'));
  S.armed = false; S.chain = 0; S.seen = []; S.run = { n: 0, t: -9, x: 0, y: 0, paid: false }; S.swept = false;
  return id;
}

/* ------------------------------------------------------------------ methods of Sim */
const pa = { x: 0, y: 0, a: 0 }, pb = { x: 0, y: 0, a: 0 }, hitAt = { x: 0, y: 0 };
const mine = (r, e) => !!r && r[0] === e.kind && r[1] === e.i;
export const machine = {
  entity(ref) { if (!ref) return null; const l = ref[0] === 'block' ? this.blocks : ref[0] === 'thing' ? this.things : ref[0] === 'toilet' ? this.toilets : ref[0] === 'gadget' ? this.gadgets : null, e = l && l[ref[1]]; return e && !e.gone ? e : null; },
  bodyOf(ref) { const e = this.entity(ref); return e ? (e.kind === 'toilet' ? e.parts && e.parts[0] : e.b) || null : null; },

  /* -------------------------------- building */
  buildThing(e) {
    const d = THINGS[e.t], ball = d.shape === 'circle';
    e.b = this.phys.addBody({ shape: d.shape, w: d.w, h: d.h, r: d.r, x: e.x, y: e.y, a: e.a, vx: e.vx, vy: e.vy, av: e.av, type: 'dynamic', density: d.density, friction: d.friction, restitution: d.restitution, angularDamping: ball ? 0.25 : 0, gravityScale: e.hidden ? 0 : 1, cat: CAT.THING, mask: e.hidden ? 0 : 0xffff, user: e });
  },
  /** The gadgets V2 added. */
  buildPart(g, d, box) {
    const ph = this.phys;
    if (g.t === 'funnel') {             // the same slope as the picture (funnelWall in art/v2.js): the inner faces run from the rim to the gap
      let top = d.w / 2 - d.wall, u = 0; for (let i = 0; i < 6; i++) { u = Math.atan2(top - d.gap / 2, d.h); top = d.w / 2 - d.wall / Math.cos(u); }
      const mx = (top + d.gap / 2) / 2 + d.wall / 2 / Math.cos(u), c = Math.cos(g.a), n = Math.sin(g.a), side = (s) => ph.addBody({ shape: 'box', w: d.wall, h: d.h / Math.cos(u), x: g.x + s * mx * c, y: g.y + s * mx * n, a: g.a + s * u, type: 'static', friction: 0.12, restitution: 0.05, cat: CAT.GADGET, mask: 0xffff, user: g });
      g.b = side(-1); g.b2 = side(1);
    } else if (g.t === 'button') { const k = g.on ? 6 : 0; g.b = box('static', { x: g.x - Math.sin(g.a) * k, y: g.y + Math.cos(g.a) * k }); } else if (g.t === 'spring') g.b = box('static', { friction: 0.9, restitution: 0 });
    else if (g.t === 'belt') g.b = box('static', { friction: 0.9, surface: g.run ? g.speed : 0 });
    else if (g.t === 'trapdoor') { const p = this.doorAt(g, pa); g.b = box('kinematic', { x: p.x, y: p.y, a: p.a, friction: g.on ? 0.15 : 0.6 }); } else if (g.t === 'bucket') {
      const w = d.wall; g.b = ph.addBody({ shape: 'compound', parts: [{ shape: 'box', w, h: d.h - w, x: -(d.w - w) / 2, y: -w / 2 }, { shape: 'box', w, h: d.h - w, x: (d.w - w) / 2, y: -w / 2 }, { shape: 'box', w: d.w, h: w, x: 0, y: (d.h - w) / 2 }], w: d.w, h: d.h, x: g.x, y: g.y, a: g.a, vx: g.vx, vy: g.vy, av: g.av, type: 'dynamic', density: BUCKET, friction: 0.5, restitution: 0.02, fixedRotation: this.isTied(g), cat: CAT.GADGET, mask: 0xffff, user: g });
      g.mass = g.b.mass;
    }
  },
  /** A gate that hangs on a pulley: loose, but it can only slide up out of its place, between guides nothing else feels. */
  buildLift(g, d) {
    const ph = this.phys, c = Math.cos(g.a0), n = Math.sin(g.a0), up = d.h * 0.97, guide = (lx, ly, w, h) => ph.addBody({ shape: 'box', w, h, x: g.x0 + lx * c - ly * n, y: g.y0 + lx * n + ly * c, a: g.a0, type: 'static', friction: 0, restitution: 0, cat: CAT.GUIDE, mask: CAT.LIFT, user: null });
    g.b = ph.addBody({ shape: 'box', w: d.w, h: d.h, x: g.x, y: g.y, a: g.a0, vx: g.vx, vy: g.vy, type: 'dynamic', density: GATE, friction: 0.2, restitution: 0, fixedRotation: true, cat: CAT.GADGET | CAT.LIFT, mask: 0xffff, user: g }); g.mass = g.b.mass;
    for (const s of [-1, 1]) { guide(s * (d.w / 2 + 11), -up / 2, 20, d.h + up + 40); guide(0, s > 0 ? d.h / 2 + 10 : -d.h / 2 - up - 10, d.w, 20); }
  },
  doorAt(g, out) { const f = g.face, a = g.a0 + f * g.th, w = GADGETS.trapdoor.w / 2, c = Math.cos(g.a0), n = Math.sin(g.a0); out.x = g.x0 - f * w * c + f * w * Math.cos(a); out.y = g.y0 - f * w * n + f * w * Math.sin(a); out.a = a; return out; },
  isTied(e) { for (const r of this.ropes) if (!r.gone && (mine(r.a, e) || mine(r.b, e))) return true; for (const r of this.pulleys) if (!r.gone && (mine(r.a, e) || mine(r.b, e))) return true; return false; },
  /** Joints, once all the bodies are there. */
  buildTies() {
    const ph = this.phys;
    for (const p of this.pins) {
      p.j = null; if (p.gone) continue; const b = this.bodyOf(p.on); if (!b || b.type !== 'dynamic') { p.gone = true; continue; }
      const { x, y, a } = b, c = Math.cos(p.a0), n = Math.sin(p.a0); b.a = p.a0; b.x = p.x - (p.lx * c - p.ly * n); b.y = p.y - (p.lx * n + p.ly * c);      // the limits are measured from how it stood at first
      p.j = ph.addJoint({ type: 'hinge', a: b, b: null, x: p.x, y: p.y, min: p.min ?? undefined, max: p.max ?? undefined }); b.x = x; b.y = y; b.a = a; b.angularDamping = Math.max(b.angularDamping, 0.6);
    }
    for (const r of this.ropes) {
      r.j = null; if (r.gone || r.hang) continue; const A = this.bodyOf(r.a), B = r.b && this.bodyOf(r.b); if (!A || (r.b && !B)) { r.gone = true; continue; }
      this.ends(r, pa, pb); r.j = ph.addJoint({ type: 'rope', a: A, b: B, ax: pa.x, ay: pa.y, bx: pb.x, by: pb.y, length: r.len });
    }
    for (const r of this.pulleys) {
      r.j = null; if (r.gone) continue; const A = this.bodyOf(r.a), B = this.bodyOf(r.b); if (!A || !B) { r.gone = true; continue; }
      this.ends(r, pa, pb); const j = ph.addJoint({ type: 'pulley', a: A, b: B, ax: pa.x, ay: pa.y, bx: pb.x, by: pb.y, wx: r.wx, wy: r.wy, wx2: r.wx2, wy2: r.wy2 }); if (!j || j.type !== 'pulley') { if (j) ph.removeJoint(j); r.gone = true; continue; }
      j.total = r.total; r.j = j; r.len0 = r.last = j.lenA;
    }
    this.damped = -1; this.dampen();
  },
  /** Where the two ends of a rope are now. */
  ends(r, p, q) { this.endOf(r.a, r.lax, r.lay, p); if (r.b) this.endOf(r.b, r.lbx, r.lby, q); else { q.x = r.lbx; q.y = r.lby; } },
  endOf(ref, lx, ly, out) { const e = this.entity(ref); if (!e) { out.x = out.y = -9999; return; } const o = e.kind !== 'toilet' && e.b ? e.b : e, c = Math.cos(o.a), n = Math.sin(o.a); out.x = o.x + lx * c - ly * n; out.y = o.y + lx * n + ly * c; },
  /** What hangs loses its swing: slowly at first, soon once the poo has gone, so a shot ends. */
  dampen() {
    const v = this.phys.calm > 0 ? 1.4 : 0.12; if (v === this.damped) return; this.damped = v;
    for (const l of [this.ropes, this.pulleys]) for (const r of l) if (!r.gone && r.j) for (const ref of [r.a, r.b]) { const b = ref && this.bodyOf(ref); if (b && b.type === 'dynamic') { b.linearDamping = v; if (b.angularDamping < 0.8) b.angularDamping = 0.8; b.hung = true; } }
  },
  free(ref) {
    const e = this.entity(ref), b = e && e.kind !== 'toilet' && e.b; if (!b || b.type !== 'dynamic' || this.isTied(e)) return; const pinned = this.pins.some((p) => !p.gone && mine(p.on, e));
    b.hung = false; b.linearDamping = 0; b.angularDamping = Math.max(pinned ? 0.6 : 0, e.kind === 'block' && SHAPES[e.s].r ? 0.8 : e.kind === 'thing' && THINGS[e.t].r ? 0.25 : e.t === 'seesaw' ? 0.6 : 0);
    if (e.t === 'bucket' && b.fixedRotation) { b.fixedRotation = false; this.phys.setDensity(b, BUCKET); } this.phys.wake(b);
  },
  /** A rope or a pulley lets go. */
  letGo(r) {
    if (r.gone) return; r.gone = true; if (r.j) { this.phys.removeJoint(r.j); r.j = null; }
    if (r.hang) { const T = this.toilets[r.a[1]]; if (T && T.rope) { T.rope = 0; T.fall = true; T.vy = 0; T.landY = this.landing(T); } } else { this.free(r.a); if (r.b) this.free(r.b); }
  },
  /** Something is about to go (broken, flushed, fallen out): what was tied to it is not any more. Call it before its body is removed. */
  untie(e) {
    for (const l of [this.ropes, this.pulleys]) for (const r of l) if (!r.gone && (mine(r.a, e) || mine(r.b, e))) this.letGo(r);
    for (const p of this.pins) if (!p.gone && mine(p.on, e)) { p.gone = true; if (p.j) this.phys.removeJoint(p.j); p.j = null; }
  },

  /* -------------------------------- the chain */
  /** One more thing on the way to the bowl. `key`: it counts once a shot. */
  raise(what, x, y, key = null) {
    if (!this.armed) return; if (key != null) { if (this.seen.includes(key)) return; this.seen.push(key); }
    this.steps.push(what); if (what === 'bounce') this.bounceN++; else { this.stepT = this.t; this.stepX = x; this.stepY = y; } if (this.chain >= SCORE.chainMax) return; this.chain++; this.emit('chain', x, y, { n: this.chain, what }); if (this.fx) this.fx.chain(x, y, this.chain);
  },

  /* -------------------------------- triggers and what they are wired to */
  runWires(i) { for (const w of this.wires) if (w.from === i) this.pullWire(w); },
  pullWire({ to, does }) {
    const [k, i] = to; if (k === 'rope') { if (does === 'cut' && this.ropes[i]) this.snip(this.ropes[i]); return; } if (k === 'pulley') { if (does === 'cut' && this.pulleys[i]) this.letGo(this.pulleys[i]); return; }
    const e = this.entity(to); if (!e) return;
    if (does === 'open') { if (e.kind === 'toilet') this.knockLid(e); else if (e.t === 'gate') this.openGate(e); else if (e.t === 'trapdoor') this.openDoor(e); } else if (does === 'cut') { if (e.t === 'balloon') this.pop(e); else for (const r of this.ropes) if (!r.gone && (mine(r.a, e) || mine(r.b, e))) this.snip(r); } else if (does === 'fire') { if (e.t === 'spring') this.fling(e); else if (e.t === 'beans') this.light(e, 0.05); } else if (SWITCH.has(e.t)) this.turn(e, does === 'toggle' ? !e.run : does === 'on');
  },
  turn(g, on) {
    if (g.run === on) return; g.run = on; this.emit('switch', g.x, g.y, { gadget: g.i, on });
    if (g.t === 'belt') { g.b.surface = on ? g.speed : 0; this.phys.wake(g.b); }
    if (g.t === 'fan' && on) for (const e of this.loose()) if (Math.hypot(e.b.x - g.x, e.b.y - g.y) < GADGETS.fan.reach + 80) this.phys.wake(e.b);
  },
  openGate(g) {
    if (g.on || g.lift) return; g.on = true; g.onT = this.t; this.emit('open', g.x, g.y, { gadget: g.i, what: 'gate' }); this.raise('gate', g.x, g.y); if (this.fx) this.fx.dust(g.x, g.y, 6);
  },
  openDoor(g) { if (g.on) return; g.on = true; g.onT = this.t; g.b.friction = 0.15; this.phys.wake(g.b); this.emit('open', g.x, g.y, { gadget: g.i, what: 'trapdoor' }); this.raise('trapdoor', g.x, g.y); },
  pressed(g) {
    if (g.on) return; g.on = true; g.onT = this.t; g.b.x = g.x - Math.sin(g.a) * 6; g.b.y = g.y + Math.cos(g.a) * 6; this.phys.wake(g.b); this.hits++;
    this.emit('trigger', g.x, g.y, { gadget: g.i, what: 'button' }); this.raise('trigger', g.x, g.y); this.runWires(g.i);
  },
  /** A loose body touches a button or a spring. */
  onPart(g, o, c, body) {
    if (body.type !== 'dynamic' || o.hidden) return;
    if (g.t === 'button') { if (g.on) return; if (c.began && c.speed > PRESS) this.pressed(g); else g.load += c.impulse; return; }
    const d = GADGETS.spring, up = (c.x - g.x) * Math.sin(g.a) - (c.y - g.y) * Math.cos(g.a); if (up < d.h / 2 - 5) return;         // only what comes down on the pad
    if (g.fuse < 0) { if (!c.began || c.speed < LAND || this.t < g.onT + 0.3) return; g.fuse = this.t + g.delay; } if (!g.caught) g.caught = []; if (!g.caught.includes(o)) g.caught.push(o);
    if (o.kind === 'poo') { if (o.jet || o.flap) { o.jet = o.flap = 0; body.gravityScale = o.grav; } if (!this.seen.includes('s' + g.id)) o.first = this.t; }
  },
  fling(g) {
    const d = GADGETS.spring, ux = Math.sin(g.a), uy = -Math.cos(g.a), dx = g.dir == null ? ux : Math.cos(g.dir), dy = g.dir == null ? uy : Math.sin(g.dir), all = g.caught || []; let n = 0; g.fuse = -1; g.onT = this.t; g.pulse = 1; g.caught = null;
    const far = d.w / 2 + 70; for (const b of this.phys.query(g.x - far, g.y - far, g.x + far, g.y + far, [])) {      // and whatever else lies on the pad
      if (b.type !== 'dynamic' || !b.user || b.mask === 0 || all.includes(b.user)) continue; const lx = (b.x - g.x) * -uy + (b.y - g.y) * ux, up = (b.x - g.x) * ux + (b.y - g.y) * uy - d.h / 2, r = b.shape === 'circle' ? b.r * 1.3 : Math.max(b.w, b.h) / 2 + 4; if (Math.abs(lx) < d.w / 2 && up > 0 && up < r) all.push(b.user);
    }
    for (const e of all) { const b = e.b; if (e.gone || !b || b.type !== 'dynamic') continue; if (e.kind === 'poo') this.unstick(e); this.phys.wake(b); b.vx = dx * g.power; b.vy = dy * g.power; b.av *= 0.2; b.x += dx * 3; b.y += dy * 3; n++; }
    this.emit('spring', g.x, g.y, { gadget: g.i, n }); this.raise('spring', g.x, g.y, 's' + g.id); if (this.fx) this.fx.spring(g.x + ux * 24, g.y + uy * 24, Math.atan2(dy, dx));
  },
  snip(r, x, y) {
    if (r.gone) return; if (x == null) { this.ends(r, pa, pb); x = (pa.x + pb.x) / 2; y = (pa.y + pb.y) / 2; } this.letGo(r); this.hits++;
    this.emit('snip', x, y, { rope: r.i }); this.raise('snip', x, y); if (this.fx) this.fx.snip(x, y);
  },

  /* -------------------------------- a step: before the physics ... */
  machineBefore(h) {
    for (const g of this.gadgets) {
      if (g.gone) continue;
      if (g.t === 'trapdoor' && g.on && g.th < Math.PI / 2) { g.om += DOOR * h; g.th = Math.min(Math.PI / 2, g.th + g.om * h); const p = this.doorAt(g, pa), b = g.b; b.vx = (p.x - b.x) / h; b.vy = (p.y - b.y) / h; b.av = (p.a - b.a) / h; } else if (g.t === 'spring' && g.fuse >= 0) { if (this.t >= g.fuse) this.fling(g); else if (g.caught) for (const o of g.caught) if (!o.gone && o.b) { o.b.vx = o.b.vy = o.b.av = 0; if (o.kind === 'poo') o.still = 0; } }
    }
    for (const e of this.things) { if (e.gone) continue; const b = e.b; if (e.hidden) { if (this.t >= e.pipe.t) this.thingOut(e); else b.vx = b.vy = 0; } e.pvx = b.vx; e.pvy = b.vy; }
    this.dampen();
  },
  /* -------------------------------- ... and after it */
  machineAfter() {
    for (const g of this.gadgets) {
      if (g.gone) continue;
      if (g.t === 'trapdoor') { const p = this.doorAt(g, pa), b = g.b; b.x = p.x; b.y = p.y; b.a = p.a; b.vx = b.vy = b.av = 0; } else if (g.t === 'button' && !g.on && this.armed) { if (g.load / (PHYS.g * H) > GADGETS.button.weight) { if (++g.loadN >= 6) this.pressed(g); } else g.loadN = 0; g.load = 0; } else if (g.lift && !g.on && g.b) { const k = Math.hypot(g.b.x - g.x0, g.b.y - g.y0); if (k > GADGETS.gate.h * 0.6) { g.on = true; g.onT = this.t; this.emit('open', g.b.x, g.b.y, { gadget: g.i, what: 'gate' }); this.raise('gate', g.b.x, g.b.y); } }
    }
    if (!this.armed) return;
    for (const r of this.ropes) if (r.cut && !r.gone) this.crossed(r);
    for (const r of this.pulleys) if (!r.gone && !r.ran) {
      const l = r.j.lenA, v = Math.abs(l - r.last) / H; r.last = l; r.still = v < 15 ? r.still + 1 : 0;
      if (Math.abs(l - r.len0) > PULL_END && (r.still > 10 || r.j.atEnd)) { r.ran = true; this.emit('pulley', r.wx, r.wy, { pulley: r.i }); this.raise('pulley', r.wx, r.wy); }
    }
    if (this.things.length) { this.checkToilets(this.things); this.thingPipes(); }
    if (this.n % 2 === 0) this.watchDominoes(); if (this.n % 6 === 0 && this.wreck.length) this.watchWreck();
    if (this.n % 8 === 0) for (const l of [this.things, this.gadgets]) for (const e of l) if (!e.gone && e.b && (e.kind === 'thing' || e.t === 'bucket') && (e.b.y > this.H + 260 || e.b.x < -260 || e.b.x > this.W + 260)) { const x = e.b.x, y = e.b.y; this.removeLoose(e); if (e.kind === 'thing') { e.lost = true; this.emit('lost', x, y, { thing: e.t, index: e.i }); } }
  },
  removeLoose(e) { this.untie(e); e.gone = true; e.x = e.b.x; e.y = e.b.y; this.phys.removeBody(e.b); e.b = null; },

  /** Does anything that cuts cross this rope? */
  crossed(r) {
    this.ends(r, pa, pb); if (r.hang) { const T = this.toilets[r.a[1]]; pa.x = T.x; pa.y = T.y - TOILETS[T.t].h / 2; } const x0 = pa.x, y0 = pa.y, x1 = pb.x, y1 = pb.y;
    for (const p of this.poos) { if (p.gone || p.hidden) continue; const b = p.b; if (between(x0, y0, x1, y1, b.x - b.vx * H, b.y - b.vy * H, b.x, b.y, hitAt) < p.r + 2) { this.snip(r, hitAt.x, hitAt.y); return; } }
    const A = r.a && this.bodyOf(r.a), B = r.b && this.bodyOf(r.b), near = this.phys.query(Math.min(x0, x1) - 12, Math.min(y0, y1) - 12, Math.max(x0, x1) + 12, Math.max(y0, y1) + 12, this.nearRope || (this.nearRope = []));
    let cut = false; for (const b of near) {
      if (cut || b.type !== 'dynamic' || b.asleep || b === A || b === B || b.mask === 0 || !b.user || b.user.kind === 'poo' || b.vx * b.vx + b.vy * b.vy < FAST * FAST) continue;
      if (b.shape === 'circle') { cut = between(x0, y0, x1, y1, b.x - b.vx * H, b.y - b.vy * H, b.x, b.y, hitAt) < b.r; continue; }
      const c = Math.cos(b.a), n = Math.sin(b.a), lx = (x0 - b.x) * c + (y0 - b.y) * n, ly = -(x0 - b.x) * n + (y0 - b.y) * c, mx = (x1 - b.x) * c + (y1 - b.y) * n, my = -(x1 - b.x) * n + (y1 - b.y) * c; if (slab(lx, ly, mx, my, b.w / 2, b.h / 2)) { cut = true; hitAt.x = b.x; hitAt.y = b.y; }
    }
    near.length = 0; if (cut) this.snip(r, hitAt.x, hitAt.y);
  },
  /** A bang cuts the ropes in its reach. */
  bangRopes(x, y, R, test) { for (const r of this.ropes) if (r.cut && !r.gone) { this.ends(r, pa, pb); if (between(pa.x, pa.y, pb.x, pb.y, x, y, x, y, hitAt) < R && (!test || test(hitAt.x - x, hitAt.y - y, Math.hypot(hitAt.x - x, hitAt.y - y)))) this.snip(r, hitAt.x, hitAt.y); } },

  /* -------------------------------- things in pipes */
  thingPipes() {
    for (const g of this.gadgets) {
      if (g.t !== 'pipe') continue;
      for (const e of this.things) {
        if (e.gone || e.hidden || this.t < e.pipeCd || e.ext > GADGETS.pipe.r) continue; const k = this.atMouth(g, e); if (k < 0) continue; const b = e.b;
        this.untie(e); e.pipe = this.pipeWay(g, k, e); e.hidden = true; b.gravityScale = 0; b.mask = 0; b.vx = b.vy = b.av = 0; b.x = e.pipe.x; b.y = e.pipe.y;
      }
    }
  },
  thingOut(e) { const q = e.pipe, c = Math.cos(q.a), n = Math.sin(q.a), d = e.ext + 4, b = e.b; e.hidden = false; e.pipe = null; e.pipeCd = this.t + 0.35; b.mask = 0xffff; b.gravityScale = 1; b.x = q.x + c * d; b.y = q.y + n * d; b.vx = c * q.v; b.vy = n * q.v; b.av = 2; this.phys.wake(b); this.emit('pipe', q.x, q.y, { out: true }); if (this.fx) this.fx.pipe(q.x, q.y, q.a); },

  /* -------------------------------- dominoes and buildings */
  watchDominoes() {
    const R = this.run;
    for (const e of this.blocks) {
      if (e.s !== 'domino' || e.top) continue; const b = e.b; if (!e.gone && (b.asleep || Math.abs(b.a - e.a0) < TOPPLED)) continue; e.top = true;
      const x = e.gone ? e.x : b.x, y = e.gone ? e.y : b.y; if (this.t - R.t < RUN_T && Math.abs(x - R.x) < RUN_X && Math.abs(y - R.y) < RUN_X) R.n++; else { R.n = 1; R.paid = false; } R.t = this.t; R.x = x; R.y = y;
      if (!e.gone) { this.emit('domino', x, y, { n: R.n }); this.points(SCORE.domino, x, y, 'score'); } if (R.n >= RUN && !R.paid) { R.paid = true; this.raise('dominoes', x, y); }
    }
  },
  watchWreck() {
    for (const e of this.blocks) {
      if (!(e.g >= 0) || e.down) continue; if (!e.gone) { const b = e.b, dx = b.x - e.x0, dy = b.y - e.y0; if (dx * dx + dy * dy < DOWN_D * DOWN_D && (SHAPES[e.s].r || Math.abs(b.a - e.a0) < DOWN_A)) continue; }
      e.down = true; this.wreck[e.g].down++;
    }
    for (let g = 0; g < this.wreck.length; g++) {
      const w = this.wreck[g]; if (w.done || !w.total || w.down < w.total * SCORE.flattenAt) continue; w.done = true; let x = 0, y = 0, n = 0; for (const e of this.blocks) if (e.g === g) { x += e.x0; y += e.b ? e.b.y : e.y; n++; } x /= n; y /= n;
      this.emit('flatten', x, y, { g }); this.points(SCORE.flatten, x, y, 'flatten'); this.raise('flatten', x, y);
    }
  },
  /** How hard to bring what is left to rest (phys.calm): from 3 s after the last poo has gone, but never while the machine still runs or a ball is on its way. */
  stillness() {
    const s = Math.min(this.quietT, this.t - this.stepT) - 3; if (s <= 0) return 0; if (this.quietT < 9) for (const e of this.things) if (!e.gone && (e.hidden || (THINGS[e.t].r && Math.hypot(e.b.vx, e.b.vy) > 40))) return 0; return Math.min(3, s);
  },
  /** Is any part of a machine still going? */
  partsBusy() {
    for (const e of this.things) if (!e.gone && (e.hidden || moving(e.b))) return true;
    for (const g of this.gadgets) if (!g.gone && ((g.t === 'spring' && g.fuse >= 0) || (g.t === 'trapdoor' && g.on && g.th < 1.57) || ((g.t === 'bucket' || g.lift) && moving(g.b)))) return true;
    return false;
  },
};
/** Still on the move? What hangs may go on swinging a little. */
export const moving = (b) => !b.asleep && (b.vx * b.vx + b.vy * b.vy > (b.hung ? 2500 : 260) || Math.abs(b.av) > (b.hung ? 1 : 0.25));

/** How near two segments come; where, on the first one. */
function between(ax, ay, bx, by, cx, cy, dx, dy, out) {
  const ux = bx - ax, uy = by - ay, vx = dx - cx, vy = dy - cy, wx = ax - cx, wy = ay - cy, a = ux * ux + uy * uy, b = ux * vx + uy * vy, c = vx * vx + vy * vy, d = ux * wx + uy * wy, e = vx * wx + vy * wy, D = a * c - b * b; let s, t;
  s = D > 1e-9 ? clamp((b * e - c * d) / D, 0, 1) : 0; t = c > 1e-9 ? clamp((b * s + e) / c, 0, 1) : 0; s = a > 1e-9 ? clamp((b * t - d) / a, 0, 1) : 0;
  out.x = ax + ux * s; out.y = ay + uy * s; return Math.hypot(out.x - cx - vx * t, out.y - cy - vy * t);
}
/** Does a segment pass through the box |x| < w, |y| < h? */
function slab(x0, y0, x1, y1, w, h) {
  let a = 0, b = 1; const dx = x1 - x0, dy = y1 - y0;
  for (const [p, d, r] of [[x0, dx, w], [y0, dy, h]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > r) return false; continue; } let u = (-r - p) / d, v = (r - p) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); if (a > b) return false; }
  return true;
}
