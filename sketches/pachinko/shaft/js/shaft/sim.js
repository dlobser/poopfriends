// The shaft at work: physics and rules, nothing to look at. Plain numbers in, plain numbers out, the same for the same seed and the same presses.
//   const sim = new Sim({ seed }); sim.launch('rabbit', aim, power); sim.step(); sim.press('fork'); sim.hold('flipL', true); sim.poo; sim.events
import { createPhys } from '../phys/index.js';
import { LAYOUT, POOS, SLOTS, SLOT_Y, SNACKS, XL, XR, BOWL, BIG, spiral } from './layout.js';

export const G = 1100, HZ = 120, VMAX = 1200, FALL = 730;      // FALL: no poo drops much faster than this, so it arrives where it looks as if it will
/** One step of game time. Slower play means smaller steps, as many a second: everything slows down together and still moves on every picture. */
export let DT = 1 / HZ;
export const setPace = (k = 1) => { DT = k / HZ; };
export const NUDGE = { side: 250, up: 270, down: 120, rest: 0.96 };      // a shove from outside: how hard, and how long until the next (game seconds: 1.2 of the player's)
export const SCORE = { gate: 200, snack: 300, mult: 2, slide: 150 };
export const LUMP = { max: 36, r: 14, first: 2 };        // build-up: at most so many, so big; the second hard hit on one spot starts one
const FRONT = 1, POO = 4, KNOB = 8, FLIP = 16, OPEN = FRONT | KNOB | FLIP, STUCK_T = 3, STUCK_R = 26, LIMIT = 45, STICKY = 0.82;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u); };

/** The outline of a thick line with round ends, solid inside. */
function hull(p, h) {
  const n = p.length, left = [], right = [], cap = (c, a0) => { const o = []; for (let i = 1; i < 6; i++) { const a = a0 + (Math.PI * i) / 6; o.push([c[0] + Math.cos(a) * h, c[1] + Math.sin(a) * h]); } return o; };
  const dir = (i) => { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let i = 0; i < n; i++) {
    const a = i > 0 ? dir(i - 1) : dir(0), b = i < n - 1 ? dir(i) : dir(n - 2); let nx = a[1] + b[1], ny = -(a[0] + b[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const k = h / Math.max(0.5, nx * a[1] - ny * a[0]); left.push([p[i][0] + nx * k, p[i][1] + ny * k]); right.push([p[i][0] - nx * k, p[i][1] - ny * k]);
  }
  const e = dir(n - 2), s = dir(0); // clockwise on the screen: along the upper side, round the end, back along the lower side
  return [...left, ...cap(p[n - 1], Math.atan2(e[1], e[0]) - Math.PI / 2), ...right.reverse(), ...cap(p[0], Math.atan2(s[1], s[0]) + Math.PI / 2)];
}

export class Sim {
  constructor({ seed = 1, lumps = true } = {}) {
    this.rnd = rng(seed); this.events = []; this.t = 0; this.poo = null; this.grow = lumps; this.lumps = []; this.hits = new Map(); this.broke = 0; this.cool = 0; this.nudged = 0;
    const ph = this.phys = createPhys({ gravity: G, iterations: 8, positionIterations: 4, sleep: false });
    for (const w of LAYOUT.walls) ph.addChain(hull(w.p, w.t / 2), { loop: true, oneSided: true, friction: w.kind === 'soft' ? 0.35 : 0.10, restitution: w.kind === 'soft' ? 0 : 0.12, cat: FRONT, user: w });
    for (const [x, y, r] of LAYOUT.pins) ph.addBody({ shape: 'circle', r, x, y, type: 'static', friction: 0.1, restitution: 0.5, cat: KNOB, user: { kind: 'pin', x, y, r } });
    this.parts = LAYOUT.parts.map((d) => this.part(d)); this.by = Object.fromEntries(this.parts.map((p) => [p.id, p]));
    this.spots = LAYOUT.spots.map((d) => { const s = { ...d, layer: d.layer ?? 1, lit: 0, rung: 0, gone: false }; if (d.kind === 'bumper') s.b = ph.addBody({ shape: 'circle', r: d.r, x: d.x, y: d.y, type: 'static', restitution: 0.6, friction: 0.1, cat: KNOB, user: s }); return s; });
    this.rides = LAYOUT.rides.map((d) => { let l = 0; const at = [0]; for (let i = 1; i < d.path.length; i++) at.push(l += Math.hypot(d.path[i][0] - d.path[i - 1][0], d.path[i][1] - d.path[i - 1][1])); return { ...d, at, len: l, used: 0, shut: 0 }; }); this.ride = Object.fromEntries(this.rides.map((r) => [r.id, r]));
    this.snacks = []; this.props = LAYOUT.props.map((d) => this.prop(d)); this.prop1 = Object.fromEntries(this.props.map((p) => [p.id, p]));
  }
  emit(type, x, y, o) { this.events.push({ type, x, y, ...o }); }

  /* ------------------------------------------------------------ the parts */
  part(d) {
    const ph = this.phys, p = { ...d, on: false, t: 0, seen: false, bodies: [], uses: 0, wait: 0, ready: 1, lit: 0, tired: 0 }, K = { type: 'kinematic', friction: 0.12, restitution: 0.1, cat: FRONT, user: p }, box = (o) => p.bodies.push(ph.addBody({ ...K, shape: 'box', ...o }));
    if (p.kind === 'tip') { p.side = -1; p.ang = p.a[0]; box({ w: p.len, h: 18, x: p.x, y: p.y, a: p.ang }); }
    if (p.kind === 'flap' || p.kind === 'flipper') { p.ang = p.a[0]; const c = Math.cos(p.ang), s = Math.sin(p.ang); box({ w: p.len, h: p.kind === 'flap' ? 16 : 22, x: p.x + c * p.len / 2, y: p.y + s * p.len / 2, a: p.ang, restitution: p.kind === 'flipper' ? 0.15 : 0.05, cat: p.kind === 'flipper' ? FLIP : FRONT }); }
    if (p.kind === 'wheel' || p.kind === 'cross') { p.ang = p.goal = Math.PI / 4; for (const q of [0, Math.PI / 2]) box({ w: p.len * 2, h: 16, x: p.x, y: p.y, a: p.ang + q }); }
    if (p.kind === 'arms') { p.ang = p.a[0]; for (const q of [-1, 1]) box({ w: 16, h: p.len, x: p.x + q * p.half + Math.sin(q * p.ang) * p.len / 2, y: p.y - Math.cos(p.ang) * p.len / 2, a: q * p.ang }); }
    if (p.kind === 'hatch') { p.off = 0; box({ w: p.len, h: 18, x: p.x, y: p.y, a: p.a }); }
    if (p.kind === 'slide') { p.u = 0; p.to = p.pos[0]; const [x, y, a] = p.rest; box({ w: p.len, h: 18, x, y, a }); }
    return p;
  }
  /** One press. What needs a rest between two goes starts resting all over again when it is pressed too soon: hammering does not pay. side: -1 or 1, where it matters (the paddle turns to the side that was pressed). Returns true if it did something. */
  press(id, side = 0) {
    const p = this.by[id]; if (!p) return this.nose(id); if (p.auto) return false; const at = { id, kind: p.kind }; p.uses++;
    if (p.kind === 'flap') { if (p.worn) { this.emit('nope', p.x, p.y, at); return false; } p.on = !p.on; this.emit('switch', p.x, p.y, { ...at, on: p.on }); return true; }
    if (p.kind === 'tip') { p.side = side || -p.side; p.on = p.side > 0; p.wait = 0; this.emit('switch', p.x, p.y, { ...at, on: p.on }); return true; }
    if (p.kind === 'slide') { if (p.on || p.u > 0) return false; const s = side || (this.poo && this.poo.b.x < p.x ? -1 : 1); p.to = p.pos[s > 0 ? 0 : 1]; p.side = s; p.on = true; p.t = 1.5; this.emit('switch', p.x, p.y, { ...at, on: true }); return true; }
    if (p.kind === 'wheel') { if (Math.abs(p.goal - p.ang) > 0.9) return false; p.dir = side || 1; p.goal += p.dir * Math.PI / 2; p.wait = 0; this.emit('switch', p.x, p.y, { ...at, on: true }); return true; }
    if (p.kind === 'hatch') { if (p.on || p.off > 20 || p.ready < 1) { this.emit('nope', p.x, p.y, at); return false; } p.on = true; p.t = 0.85; p.ready = 0; this.emit('open', p.x, p.y, { ...at, what: 'trapdoor' }); return true; }
    if (p.kind === 'arms') { if (p.on || p.ready < 1) { p.ready = Math.min(p.ready, 0); this.emit('nope', p.x, p.y, at); return false; } p.on = true; p.ready = 0; p.t = 0.95; this.emit('open', p.x, p.y, { ...at, what: 'lid' }); return true; }
    if (p.kind === 'kick' || p.kind === 'puff' || p.kind === 'jet') { if (p.t > 0 || p.ready < 1) { p.ready = Math.min(p.ready, 0); this.emit('nope', p.x, p.y, at); return false; } p.t = p.kind === 'kick' ? 0.24 : p.kind === 'puff' ? 0.36 : 0.40; p.ready = 0; p.on = true; p.hit = false; this.emit(p.kind === 'kick' ? 'kick' : p.kind === 'puff' ? 'puff' : 'jet', p.x, p.y, { ...at, side: p.side }); return true; }
    if (p.kind === 'flipper') { this.hold(id, true); p.tap = 0.26; return true; }
    return false;
  }
  /** Flippers are held. One that is beaten without a rest gets tired: it still goes up, but it no longer throws; beaten on, it hangs limp for a while. */
  hold(id, on) { const p = this.by[id]; if (!p || p.kind !== 'flipper' || p.on === on) return; if (on && p.limp > 0) { this.emit('nope', p.x, p.y, { id }); return; } if (on && (p.beat = p.tired > 0.05 ? (p.beat || 0) + 1 : 0) > 4) { p.limp = 1.8; p.beat = 0; } p.on = on; p.tap = 0; if (on) { p.fresh = 0.20; p.hit = false; p.weak = p.tired > 0.05; p.tired = 0.55; p.uses++; this.emit('flip', p.x, p.y, { id, weak: p.weak }); } }
  /* ------------------------------------------------------------ things that fall over or break: once a game, and they stay that way */
  prop(d) {
    const p = { ...d, down: false, t: 0, dir: 1, body: null, lie: null }, o = { type: 'static', friction: 0.1, restitution: 0.25, cat: FRONT, user: p };
    if (d.kind === 'stack') p.body = this.phys.addBody({ ...o, shape: 'box', w: d.w, h: d.h, x: d.x, y: d.y }); if (d.kind === 'cap') p.body = this.phys.addBody({ ...o, shape: 'box', w: d.w, h: d.h, x: d.x, y: d.y });
    if (d.kind === 'plank') { p.body = this.phys.addBody({ ...o, shape: 'box', w: d.len, h: 16, x: d.x, y: d.y, a: d.a0 }); p.lie = [[d.hx, d.hy], [d.hx + Math.cos(d.a1) * d.len, d.hy + Math.sin(d.a1) * d.len]]; } return p;
  }
  /** Any touch does it. What was solid is gone at once; only a plank becomes solid again, lying down, and not before the poo is out of its way. */
  topple(p) {
    if (p.down) return; const q = this.poo, b = q && q.b; p.down = true; p.t = 0; p.dir = b && b.x > p.x ? -1 : 1; if (p.body) { this.phys.removeBody(p.body); p.body = null; } this.toppled = (this.toppled || 0) + 1; q.topples = (q.topples || 0) + 1;
    if (p.kind === 'web') { b.vx *= 0.35; b.vy *= 0.35; } else if (p.kind === 'stack') { b.vx *= 0.8; b.vy *= 0.8; } this.emit('topple', p.x, p.y, { id: p.id, kind: p.kind, name: p.name, glass: !!p.glass }); this.add(p.pay, p.x, p.y, 'topple');
  }
  runProps() {
    const q = this.poo, air = q && q.alive && q.mode === 'air';
    for (const p of this.props) {
      if (!p.down) { if (p.kind === 'web' && air && segD(q.b.x, q.b.y, p.a, p.b) < q.r + 4) this.topple(p); continue; } p.t += DT;
      if (p.lie && !p.body && p.t > 0.32 && !(air && segD(q.b.x, q.b.y, ...p.lie) < q.r + 14)) { const [a, c] = p.lie; for (const l of this.lumps.slice()) if (segD(l.x, l.y, a, c) < l.r + BIG + 24) this.crumble(l); p.body = this.phys.addBody({ type: 'static', friction: 0.08, restitution: 0.1, cat: FRONT, shape: 'box', w: p.len, h: 16, x: (a[0] + c[0]) / 2, y: (a[1] + c[1]) / 2, a: p.a1, user: p }); }
    }
  }
  /* ------------------------------------------------------------ holes that swallow a poo for a moment. Each takes it once a drop, so there is no end to be waited for and no two can pass it to and fro */
  swallow(s) { const q = this.poo; q.mode = 'cup'; q.cup = s; q.ct = 0; q.ticks = 0; q.pick = 0; q.layer = 0; q.fromX = q.b.x; q.fromY = q.b.y; q.b.mask = 0; s.full = true; s.lit = 1; q.cups = (q.cups || 0) + 1; q.path.push(s.id); this.emit('cup', s.x, s.y, { id: s.id, name: s.name, alt: !!s.alt }); }
  runCup() {
    const q = this.poo, s = q.cup, b = q.b, k = clamp(q.ct / 0.12, 0, 1); q.ct += DT; q.still = 0; b.x = q.fromX + (s.x - q.fromX) * k; b.y = q.fromY + (s.y + 3 - q.fromY) * k; b.vx = b.vy = 0; b.a += 5 * DT; q.vis = 1 - 0.12 * k; this.phys.wake(b);
    const n = Math.min(3, Math.floor(q.ct / s.hold * 3.6)); if (n > q.ticks) { q.ticks = n; const v = Math.round(s.pay / 3 / 5) * 5, w = n < 3 ? v : s.pay - 2 * v; q.extra += w * q.mult; this.emit('tick', s.x, s.y, { n, points: w * q.mult }); }
    if (q.ct >= s.hold) { const v = s.alt && q.pick === Math.sign(s.alt[0]) ? s.alt : s.out, l = Math.pow(q.def.lift, 0.2); q.mode = 'air'; q.cup = null; q.layer = 1; q.vis = 1; b.vx = v[0] * l; b.vy = v[1] * l; b.mask = OPEN; q.high = b.y; s.spat = 1; this.emit('spat', s.x, s.y, { id: s.id, vx: b.vx, vy: b.vy }); }
  }
  /** While it is held where there are two ways out: -1 or 1. */
  pick(side) { const q = this.poo; if (!q || q.mode !== 'cup' || !q.cup.alt || !side) return false; q.pick = Math.sign(side); this.emit('pick', q.cup.x, q.cup.y, { side: q.pick }); return true; }
  /** A shove from outside, away from where the finger came down: (dx, dy) is that way. Then it has to rest. It bends a fall; it cannot hold one up: a second and a bit of falling is worth four times the lift. */
  shove(dx, dy) {
    const q = this.poo; if (!q || !q.alive) return false; if (q.mode === 'cup') return this.pick(dx); if (q.mode !== 'air') return false; if (this.cool > 0) { this.emit('wait', q.b.x, q.b.y); return false; }
    const l = Math.hypot(dx, dy) || 1, b = q.b; let k = Math.pow(q.def.lift, 0.3); dx /= l; dy /= l; this.cool = NUDGE.rest; this.nudged++; if (b.y > (q.deep ?? -1e9) + 200) { q.deep = b.y; q.vain = 0; } else k *= Math.pow(0.62, ++q.vain);      /* no lower than at the last few? then each does less: nobody can keep one up, or pin it, by shoving */  q.shoves = (q.shoves || 0) + 1; b.vx = b.vx * (dx * b.vx < 0 ? 0.45 : 0.9) + dx * NUDGE.side * k; if (dy < 0) b.vy = (b.vy > 0 ? b.vy * (1 + 0.55 * dy) : b.vy) + dy * NUDGE.up * k; else b.vy += dy * NUDGE.down * k; b.av += dx * 5; this.phys.wake(b); this.emit('shove', b.x, b.y, { dx, dy }); return true;
  }
  /** Not marked anywhere: a tap on the snake's nose and it keeps its mouth shut for a moment. */
  nose(id) { if (id !== 'nose') return false; const s = this.ride.snake; s.shut = 2.2; s.boop = 1; this.emit('nose', s.nose[0], s.nose[1]); return true; }

  /** A flipper that has just been pressed throws whatever lies on it, or nearly: from near its hinge flat and far (v0), from its tip steep and high (v1), and anything in between. */
  fling(p, q) {
    const b = q.b, c = Math.cos(p.ang), s = Math.sin(p.ang), dx = b.x - p.x, dy = b.y - p.y, u = dx * c + dy * s, h = Math.abs(dy * c - dx * s); if (u < 16 || u > p.len + 26 || h > q.r + 40 || b.y > p.y + s * u + 6) return;
    const e = clamp((u - 40) / (p.len - 46), 0, 1), k = Math.pow(q.def.lift, 0.22); p.hit = true; q.thrown++; q.free = 0.24; b.mask = OPEN & ~FLIP; b.vx = (p.v0[0] + (p.v1[0] - p.v0[0]) * e) * k; b.vy = (p.v0[1] + (p.v1[1] - p.v0[1]) * e) * k; this.emit('lifted', b.x, b.y, { kind: 'flipper' });
  }
  drive(b, x, y, a) { b.vx = (x - b.x) * HZ; b.vy = (y - b.y) * HZ; b.av = (a - b.a) * HZ; }
  runParts() {
    const q = this.poo, air = q && q.alive && q.mode === 'air';
    for (const p of this.parts) {
      const b = p.bodies[0]; p.lit = Math.max(0, p.lit - DT * 3); p.on2 = p.on;
      if (p.kind === 'cross') { p.ang += p.rate * DT; this.drive(p.bodies[0], p.x, p.y, p.ang); this.drive(p.bodies[1], p.x, p.y, p.ang + Math.PI / 2); }
      else if (p.kind === 'tip') { if (p.back && p.side > 0 && (p.wait += DT) > p.back) { p.side = -1; p.on = false; p.wait = 0; this.emit('back', p.x, p.y, { id: p.id }); } const w = p.len > 300 ? 1.9 : 3.2; p.ang += clamp(p.a[p.side > 0 ? 1 : 0] - p.ang, -w * DT, w * DT); this.drive(b, p.x, p.y, p.ang); }
      else if (p.kind === 'flap') {
        if (p.on && air) { if (Math.hypot(q.b.x - p.x, q.b.y - p.y) < p.len + 20) p.seen = true; else if (p.seen) { p.seen = false; p.on = false; this.emit('back', p.x, p.y, { id: p.id }); } }
        p.ang += clamp(p.a[p.on ? 1 : 0] - p.ang, -7 * DT, 7 * DT); if (p.id === 'ladderflap') b.mask = p.on ? 0xffff : 0; this.drive(b, p.x + Math.cos(p.ang) * p.len / 2, p.y + Math.sin(p.ang) * p.len / 2, p.ang);
      } else if (p.kind === 'flipper') {
        if (p.tap > 0 && (p.tap -= DT) <= 0) p.on = false; if (p.limp > 0) { p.limp -= DT; p.on = false; } p.up = p.on ? (p.up || 0) + DT : 0; if (p.up > 1.3) { p.on = false; p.limp = 0.7; } if (!p.on)      /* nobody holds one up for ever */ p.tired = Math.max(0, p.tired - DT);
        if (p.fresh > 0) { p.fresh -= DT; if (air && !p.weak && !p.hit && p.v0) this.fling(p, q); } const w = p.on && p.weak ? 3 : 11; p.ang += clamp(p.a[p.on ? 1 : 0] - p.ang, -w * DT, w * DT); this.drive(b, p.x + Math.cos(p.ang) * p.len / 2, p.y + Math.sin(p.ang) * p.len / 2, p.ang);
      } else if (p.kind === 'wheel') {
        if (air && Math.hypot(q.b.x - p.x, q.b.y - p.y) < p.len + 20 && p.goal === p.ang) { if ((p.wait += DT) > 1.3) { this.press(p.id, -1); p.uses--; this.emit('slip', p.x, p.y); } } else if (p.goal === p.ang) p.wait = 0;
        p.ang += clamp(p.goal - p.ang, -4.6 * DT, 4.6 * DT); if (Math.abs(p.goal - p.ang) < 1e-6) p.ang = p.goal; this.drive(p.bodies[0], p.x, p.y, p.ang); this.drive(p.bodies[1], p.x, p.y, p.ang + Math.PI / 2);
      } else if (p.kind === 'hatch') {
        if (p.on) { if ((p.t -= DT) <= 0) p.on = false; } else p.ready = Math.min(1, p.ready + DT / 0.9); p.off += clamp((p.on ? p.slide : 0) - p.off, -420 * DT, 1300 * DT); this.drive(b, p.x + Math.cos(p.a) * p.off, p.y + Math.sin(p.a) * p.off, p.a);
      } else if (p.kind === 'slide') {      // it runs along behind: only where it comes to rest is it in the way
        if (p.on && (p.t -= DT) <= 0) p.on = false; p.u += clamp((p.on ? 1 : 0) - p.u, -4 * DT, 6 * DT); const A = p.rest, B = p.to, e = p.u * p.u * (3 - 2 * p.u); b.mask = p.u > 0.94 ? 0xffff : 0; this.drive(b, A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e, A[2] + (B[2] - A[2]) * e);
      } else if (p.kind === 'arms') {
        if (p.on) { if ((p.t -= DT) <= 0) p.on = false; } else p.ready = Math.min(1, p.ready + DT / 1.3);
        if (!p.on && air && Math.abs(q.b.x - p.x) < 40 && q.b.y > p.y - p.len - 60 && q.b.y < p.y) q.b.vx += (q.b.x < p.x ? -500 : 500) * DT;      /* shut, they are a roof: nothing may balance on its ridge */ p.ang += clamp(p.a[p.on ? 1 : 0] - p.ang, -5 * DT, 9 * DT); for (const s of [-1, 1]) { const a = s * p.ang; this.drive(p.bodies[s < 0 ? 0 : 1], p.x + s * p.half + Math.sin(a) * p.len / 2, p.y - Math.cos(a) * p.len / 2, a); }
      } else if (p.zone) {      // a kick, a puff, a jet: for a moment whatever is in front of it is thrown
        if (p.t > 0) {
          p.t -= DT; const z = p.zone;
          if (air && q.b.x > z[0] - 5 && q.b.x < z[2] && q.b.y > z[1] - 14 && q.b.y < z[3] + 26 && !(p.kind === 'kick' && p.hit)) { if (p.kind === 'jet' && !p.hit) q.jets = (q.jets || 0) + 1; const k = p.kind === 'jet' ? Math.min(1.08, Math.sqrt(q.def.lift) * (1 + 0.12 * ((q.jets || 1) - 1))) : Math.pow(q.def.lift, 0.3), u = p.kind === 'kick' ? 1 : Math.min(1, (p.kind === 'jet' ? 14 : 16) * DT); q.b.vx += (p.v[0] * k - q.b.vx) * u; q.b.vy += (p.v[1] * k - q.b.vy) * u; if (!p.hit) { p.hit = true; q.thrown++; this.emit('lifted', q.b.x, q.b.y, { kind: p.kind }); } }
          if (p.t <= 0) p.on = false;
        } else p.ready = Math.min(1, p.ready + DT / (p.kind === 'jet' ? 0.8 : 1.0));
      }
    }
  }

  /* ------------------------------------------------------------ a poo */
  launch(animal, aim, power) {
    const d = POOS[animal], box = !!d.w, sp = spiral(d, aim, power, (this.rnd() - 0.5) * 0.14), a = sp.at(0);
    const b = this.phys.addBody({ shape: box ? 'box' : 'circle', r: d.r, w: d.w, h: d.w, x: a.x, y: a.y, av: 3, density: 1, friction: box ? 0.3 : 0.5, restitution: d.rest * STICKY, rolling: 0.012, linearDamping: 0.12, angularDamping: 0.6, bullet: true, cat: POO, mask: 0 });
    { const p = this.by.seesaw; p.side = this.rnd() < 0.5 ? -1 : 1; p.on = p.side > 0; }      // the seesaw lies one way or the other: a coin for every poo
    this.snacks = []; const n = SNACKS.length, i = Math.floor(this.rnd() * n), j = (i + 1 + Math.floor(this.rnd() * (n - 1))) % n; for (const k of [i, j]) this.snacks.push({ x: SNACKS[k][0], y: SNACKS[k][1], r: 24, gone: false });
    this.cool = 0; for (const s of this.spots) { s.gone = false; s.rung = 0; s.full = false; } for (const r of this.rides) r.used = 0; for (const p of this.parts) { p.worn = false; p.seen = false; }
    this.poo = { animal, def: d, b, r: d.r || d.w * 0.6, mode: 'bowl', spin: sp, bt: 0, k: 1, layer: 1, t: 0, fall: 0, thrown: 0, mult: 1, extra: 0, nudges: 0, bumps: 0, gates: 0, still: 0, sx: 0, sy: 0, ny: 0, ghost: 0, path: [], alive: true, vis: 1, high: 0, skid: 0 };
    this.emit('fire', a.x, a.y, { power, animal }); return this.poo;
  }
  add(n, x, y, what) { const q = this.poo, v = n * q.mult; q.extra += v; this.emit('score', x, y, { points: v, what }); }
  runBowl() {
    const q = this.poo, b = q.b, s = q.spin, was = q.bt; q.bt += DT; const a = s.at(q.bt); if (was < s.fly && q.bt >= s.fly) this.emit('rim', a.x, a.y);
    if (q.bt < s.time) { b.x = a.x; b.y = a.y; b.a += (4 + 5 * (1 - a.r)) * DT * s.s; q.k = a.k; q.round = a; }
    else if (q.bt < s.time + 0.24) { const u = (q.bt - s.time) / 0.24; if (was < s.time) this.emit('drain', BOWL.x, BOWL.y + BOWL.deep); b.x = BOWL.x; b.y = BOWL.y + BOWL.deep + 20 * u; q.k = 0.7 * (1 - u); }
    else { q.mode = 'air'; q.k = 1; b.x = BOWL.x; b.y = BOWL.mouth + q.r; b.vx = s.out.vx; b.vy = s.out.vy; b.mask = OPEN; q.sx = b.x; q.sy = b.y; q.high = b.y; q.path.push(b.vx < -150 ? 'left' : b.vx > 150 ? 'right' : 'straight'); this.emit('drop', b.x, b.y, { vx: b.vx }); return; }
    b.vx = b.vy = 0; this.phys.wake(b);
  }
  board(r) { const q = this.poo; q.mode = 'ride'; q.ride = r; q.s = 0; q.v = Math.max(120, Math.min(r.speed, Math.hypot(q.b.vx, q.b.vy))); q.fromX = q.b.x; q.fromY = q.b.y; q.b.mask = 0; r.used++; q.path.push(r.id); if (r.kind === 'pipe' || r.kind === 'chute') q.layer = 0; this.emit('ride', q.b.x, q.b.y, { id: r.id, kind: r.kind, out: false }); }
  runRide() {
    const q = this.poo, r = q.ride; q.v += clamp(r.speed - q.v, -900 * DT, 700 * DT); q.s += q.v * DT; q.still = 0;
    let i = 1; while (i < r.path.length - 1 && q.s > r.at[i]) i++; const u = clamp((q.s - r.at[i - 1]) / (r.at[i] - r.at[i - 1]), 0, 1), a = r.path[i - 1], c = r.path[i], k = clamp(q.s / 50, 0, 1);
    let x = a[0] + (c[0] - a[0]) * u, y = a[1] + (c[1] - a[1]) * u; x += (q.fromX - r.path[0][0]) * (1 - k); y += (q.fromY - r.path[0][1]) * (1 - k);
    const b = q.b; b.x = x; b.y = y; b.vx = b.vy = 0; b.a += 2 * DT; this.phys.wake(b); if (r.kind === 'chute') q.vis = 1 - 0.08 * Math.min(1, q.s / 60, (r.len - q.s) / 60); if (r.kind === 'pipe') { q.vis = 1 - 0.2 * Math.min(1, q.s / 80, (r.len - q.s) / 80); this.nugget(); }
    if (q.s >= r.len) { q.mode = 'air'; q.ride = null; q.layer = 1; q.vis = 1; b.vx = r.out[0]; b.vy = r.out[1]; b.mask = OPEN; q.high = b.y; this.emit('ride', x, y, { id: r.id, kind: r.kind, out: true }); }
  }
  /** Squeezed into a wall by something that moves: out again on the side its middle is on. */
  free(b, r) { for (const w of LAYOUT.walls) for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], c = w.p[i], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy), u = ((b.x - a[0]) * dx + (b.y - a[1]) * dy) / l, h = ((b.x - a[0]) * dy - (b.y - a[1]) * dx) / l; if (u > 0 && u < l && Math.abs(h) < w.t / 2 + 4) { const m = (h < 0 ? -1 : 1) * (w.t / 2 + r + 2) - h; b.x += dy / l * m; b.y -= dx / l * m; return; } } }
  nugget() { const q = this.poo, b = q.b; for (const s of this.spots) if (s.kind === 'gold' && !s.gone && s.layer === q.layer && Math.hypot(b.x - s.x, b.y - s.y) < s.r + q.r + 10) { s.gone = true; q.mult *= SCORE.mult; this.emit('gold', s.x, s.y, { mult: q.mult }); } }

  /* ------------------------------------------------------------ build-up */
  /** How near the nearest fixed thing is that is NOT what (x, y) lies on. Moving parts count with all the room they need. */
  clear(x, y, r) {
    const need = r + BIG + 14, touch = r + 9; let d; const bad = (d) => d > touch && d < need;
    for (const w of LAYOUT.walls) for (let i = 1; i < w.p.length; i++) { d = segD(x, y, w.p[i - 1], w.p[i]) - w.t / 2; if (bad(d)) return false; }
    for (const [a, b, c] of LAYOUT.pins) if (bad(Math.hypot(x - a, y - b) - c)) return false;
    for (const s of this.spots) if (s.kind === 'bumper' && bad(Math.hypot(x - s.x, y - s.y) - s.r)) return false;
    for (const p of this.parts) { if (p.zone) { if (Math.abs(y - p.y) < 90 && Math.abs(x - p.x) < 60) return false; continue; } if (p.pos) { for (const [a, b] of p.pos) if (Math.hypot(x - a, y - b) < p.len / 2 + need) return false; continue; } const R = p.kind === 'tip' || p.kind === 'hatch' ? p.len / 2 + (p.kind === 'hatch' ? 60 : 0) : p.len + (p.half || 0); if (Math.hypot(x - p.x, y - p.y) - R < need) return false; }
    for (const g of this.spots) if (g.kind === 'gate' && Math.abs(y - g.y) < 50 && x > g.x0 - 40 && x < g.x1 + 40) return false;
    for (const s of this.spots) if (s.kind === 'cup' && Math.hypot(x - s.x, y - s.y) < s.r + 40) return false;
    for (const p of LAYOUT.props) { if (p.kind === 'plank') { if (segD(x, y, [p.hx, p.hy], [p.hx + Math.cos(p.a1) * p.len, p.hy + Math.sin(p.a1) * p.len]) - 8 < need) return false; } else if (p.kind !== 'web' && Math.hypot(x - p.x, y - p.y) < Math.max(p.w, p.h) / 2 + r + 6) return false; }
    for (const l of this.lumps) if (l.x !== x || l.y !== y) { d = Math.hypot(x - l.x, y - l.y) - l.r; if (d < need) return false; }
    for (const r of this.rides) if (Math.hypot(x - r.from[0], y - r.from[1]) < r.from[2] + 40) return false;
    return y > 960 && y < SLOT_Y - 260;
  }
  /** A hard hit at (x, y) on something fixed; (nx, ny) points away from it. On anything a poo could come to rest on, nothing grows: a lump there would be a dam. */
  build(x, y, nx, ny, u, w) {
    if (!this.grow || !(u.kind === 'pin' || (u.kind === 'wall' || u.kind === 'side') && ny > -0.35)) return;
    for (const l of this.lumps) if (Math.hypot(x - l.x, y - l.y) < l.r + 22) { if (l.r < LUMP.r) this.swell(l, Math.min(LUMP.r, l.r + 1.6 * w)); return; }
    if (this.lumps.length >= LUMP.max) return; const key = `${Math.round(x / 46)},${Math.round(y / 46)}`, n = (this.hits.get(key) || 0) + w; this.hits.set(key, n); if (n < LUMP.first) return;
    this.hits.delete(key); if (!this.clear(x, y, LUMP.r)) return; const l = { x: x - nx * 3, y: y - ny * 3, r: 0, b: null, c: this.poo.animal }; this.lumps.push(l); this.swell(l, 7); this.emit('lump', l.x, l.y);
  }
  swell(l, r) { l.r = r; if (l.b) this.phys.removeBody(l.b); l.b = this.phys.addBody({ shape: 'circle', r, x: l.x, y: l.y, type: 'static', friction: 0.3, restitution: 0.15, cat: KNOB, user: { kind: 'lump', l } }); l.c = this.poo ? this.poo.animal : l.c; }
  crumble(l) { this.phys.removeBody(l.b); this.lumps.splice(this.lumps.indexOf(l), 1); this.broke++; this.emit('crumble', l.x, l.y); }

  /* ------------------------------------------------------------ one step */
  step() {
    this.t += DT; this.runParts(); this.runProps(); if (this.cool > 0) this.cool -= DT; for (const r of this.rides) { if (r.shut > 0) r.shut -= DT; if (r.boop > 0) r.boop -= DT * 3; } for (const s of this.spots) { if (s.lit > 0) s.lit -= DT * 2.4; if (s.spat > 0) s.spat -= DT * 3; }
    const q = this.poo; if (!q || !q.alive) { this.phys.step(DT); return; }
    q.t += DT; q.fall += DT; if (q.mode === 'bowl') { this.runBowl(); this.phys.step(DT); return; } if (q.mode === 'ride') { this.runRide(); this.phys.step(DT); return; } if (q.mode === 'cup') { this.runCup(); this.phys.step(DT); return; }
    const b = q.b, py = b.y, hit = []; this.phys.step(DT); const C = this.phys.contacts; if (b.vy < 0) q.high = b.y;
    for (let i = 0; i < this.phys.contactN; i++) {
      const c = C[i]; if (c.a !== b && c.b !== b) continue; const o = c.a === b ? c.b : c.a, u = o.user || {}, sg = c.a === b ? 1 : -1, nx = -c.nx * sg, ny = -c.ny * sg, still = !u.id || u.kind === 'gate'; if (u.pay && !u.down && (u.kind === 'stack' || u.kind === 'plank' || u.kind === 'cap')) { hit.push(u); continue; }
      if (!c.began) { const v = Math.abs(b.vx * ny - b.vy * nx); if (still && v > 40) { q.skid += v * DT; if (q.skid > 11) { q.skid = 0; this.emit('skid', c.x, c.y, { nx, ny, speed: v }); } } continue; }
      if (!still && c.speed > 90) this.emit('smack', c.x, c.y, { id: u.id, body: o });
      if (still && c.speed > 70) { this.emit('hit', c.x, c.y, { under: u.r && !u.l ? [u.x, u.y + u.r] : u.t && u.kind !== 'side' && ny < -0.4 ? [c.x, c.y - u.t / ny] : null, soft: u.kind === 'soft', nx, ny, speed: c.speed, fell: b.y - q.high, along: b.vx * -ny + b.vy * nx }); if (c.speed > 170) this.build(c.x, c.y, nx, ny, u, q.r > 28 ? 1.4 : 1); } q.high = b.y;
      const vn = b.vx * nx + b.vy * ny, push = (v) => { if (vn < v) { b.vx += nx * (v - vn); b.vy += ny * (v - vn); } };
      if (u.kind === 'pin') { b.vx += (this.rnd() - 0.5) * 60; b.av += (this.rnd() - 0.5) * 4; this.emit('pin', o.x, o.y, { speed: c.speed }); }
      else if (u.kind === 'bumper') { if (u.lit <= 0.2 && u.rung < 4) { q.bumps++; this.add(u.points, u.x, u.y, 'bumper'); } if (u.lit <= 0.2) { u.rung++; this.emit('bump', u.x, u.y, { n: q.bumps }); } u.lit = 1; push(u.rung > 6 ? 110 : 270 + u.r * 1.6); }
      else if (u.kind === 'spring') { if (c.speed > 50) { push(430); this.emit('boing', c.x, c.y); } }
      else if (u.kind === 'soft') { b.vx *= 0.55; b.vy *= 0.55; if (c.speed > 60) this.emit('bounce', c.x, c.y, { speed: c.speed * 0.5, material: 'soft' }); }
      else if (c.speed > 60) this.emit('bounce', c.x, c.y, { speed: c.speed, material: u.id ? 'wood' : 'clay' });
    }
    for (const u of hit) this.topple(u);
    if (q.free > 0 && (q.free -= DT) <= 0 && !(q.ghost > 0)) b.mask = OPEN;      // thrown: for a moment the flipper itself is out of its way
    if (q.ghost > 0 && (q.ghost -= DT) <= 0) b.mask = OPEN;       // shaken twice in the same place: for a moment the pins let it through
    const v = Math.hypot(b.vx, b.vy); if (v > VMAX) { b.vx *= VMAX / v; b.vy *= VMAX / v; }
    if (b.vy > FALL) b.vy += (FALL - b.vy) * Math.min(1, 8 * DT);
    for (const s of this.snacks) if (!s.gone && Math.hypot(b.x - s.x, b.y - s.y) < s.r + q.r + 6) { s.gone = true; this.add(SCORE.snack, s.x, s.y, 'snack'); this.emit('food', s.x, s.y, { id: 'snack' }); }
    for (const g of this.spots) if (g.kind === 'gate' && !g.gone && b.x > g.x0 && b.x < g.x1 && (g.up ? py > g.y && b.y <= g.y : py < g.y && b.y >= g.y)) { g.gone = true; g.lit = 1; q.gates++; q.path.push(g.id); this.add(SCORE.gate * q.gates, g.x, g.y, 'gate'); this.emit('gate', g.x, g.y, { id: g.id, n: q.gates }); }
    for (const s of this.spots) if (s.kind === 'cup' && !s.full && Math.hypot(b.x - s.x, b.y - s.y) < 42) { this.swallow(s); return; }
    for (const r of this.rides) {
      if (Math.hypot(b.x - r.from[0], b.y - r.from[1]) > r.from[2]) continue;
      // a slide's flap opens to a push, not to a poo that only falls past
      if (r.kind === 'chute') { const f = b.vx * r.dir[0] + b.vy * r.dir[1]; if (r.used || f < r.push) continue; q.slides = (q.slides || 0) + 1; this.board(r); this.emit('chute', b.x, b.y, { id: r.id, name: r.name }); this.add(r.pay, r.from[0], r.from[1], 'slide'); return; }
      if (r.small && (q.def.w || q.r > r.small)) continue; if (r.needs && !this.by[r.needs].on) continue;
      if (r.kind === 'snake' && r.shut > 0) { r.shut = 0; this.emit('spit', b.x, b.y); this.board(this.ride.hop); return; }
      if (r.kind === 'ladder') { const f = this.by.ladderflap; f.on = false; f.worn = true; }
      this.board(r); return;
    }
    // stuck? first any lump beside it breaks off. Then a shake, harder each time; after three quarters of a minute the plunger comes for it
    if (Math.hypot(b.x - q.sx, b.y - q.sy) > STUCK_R) { q.sx = b.x; q.sy = b.y; q.still = 0; }
    else { const was = q.still; q.still += DT; if (was < 0.8 && q.still >= 0.8) for (const l of this.lumps.slice()) if (Math.hypot(b.x - l.x, b.y - l.y) < l.r + q.r + 26) this.crumble(l);
      if (q.still > STUCK_T) { q.still = 0; if (q.nudges && Math.abs(b.y - q.ny) < 60) { q.ghost = 0.3; b.mask = FRONT; } q.ny = b.y; q.nudges++; this.free(b, q.r); const k = Math.min(3, q.nudges); b.vx += (this.rnd() < 0.5 ? -1 : 1) * (90 + 90 * k); b.vy -= 120 + 90 * k; b.av += 4; this.phys.wake(b); this.emit('nudge', b.x, b.y, { n: q.nudges }); } }
    if (q.t > LIMIT && b.y < SLOT_Y - 60) { q.path.push('plunger'); b.x = this.rnd() < 0.5 ? XL + 40 : XR - 40; b.y = SLOT_Y + 10; b.vx = 0; b.vy = 200; b.mask = OPEN; this.emit('plunger', b.x, b.y); }
    if (b.y > SLOT_Y + 46 || (b.y > SLOT_Y && b.y + b.vy * 0.05 > SLOT_Y + 46)) this.land();
    else if (!(b.y < 1e5 && b.x > -200 && b.x < 1100)) { b.x = XL + 40; b.y = SLOT_Y + 10; b.vx = b.vy = 0; q.path.push('lost'); }
  }
  land() {
    const q = this.poo, b = q.b; let i = SLOTS.findIndex((s) => b.x < s.x1); if (i < 0) i = SLOTS.length - 1; const s = SLOTS[i];
    q.alive = false; q.slot = i; q.points = s.points * q.mult; q.total = q.points + q.extra; q.vxEnd = b.vx; q.vyEnd = b.vy; q.x = b.x; q.y = b.y; q.a = b.a;
    this.phys.removeBody(b); this.emit('land', q.x, q.y, { slot: i, id: s.id, points: q.points, total: q.total });
  }
  /** Would a press on p, `ahead` seconds from now, carry the poo into the slot that p can reach? */
  aims(p, ahead = 0) {
    const m = this.rides.find((r) => r.by === p.id), q = this.poo; if (!m || m.used || !q || !q.alive || q.mode !== 'air' || p.ready < 1) return null; let x = q.b.x + q.b.vx * ahead, y = q.b.y + q.b.vy * ahead, vx, vy;
    if (p.kind === 'flipper') { const c = Math.cos(p.ang), s = Math.sin(p.ang), dx = x - p.x, dy = y - p.y, u = dx * c + dy * s; if (u < 16 || u > p.len + 26 || Math.abs(dy * c - dx * s) > q.r + 40 || y > p.y + s * u + 6) return null; const e = clamp((u - 40) / (p.len - 46), 0, 1), k = Math.pow(q.def.lift, 0.22); vx = (p.v0[0] + (p.v1[0] - p.v0[0]) * e) * k; vy = (p.v0[1] + (p.v1[1] - p.v0[1]) * e) * k; }
    else { const z = p.zone; if (x < z[0] || x > z[2] || y < z[1] || y > z[3]) return null; const k = Math.pow(q.def.lift, 0.3); vx = p.v[0] * k; vy = p.v[1] * k; }
    for (let i = 0; i < 130; i++) { vx *= 0.9982; vy = vy * 0.9982 + G / 100; x += vx / 100; y += vy / 100; if (Math.hypot(x - m.from[0], y - m.from[1]) < m.from[2] * 0.7) return vx * m.dir[0] > m.push ? m : null; if ((x - m.from[0]) * m.dir[0] > m.from[2]) return null; } return null;
  }
  /** The part that matters next to a poo at (x, y): the first one, from the top, whose place it is in. */
  next(x, y) { let best = null; for (const p of this.parts) if (!p.auto && !p.worn && p.at && x >= p.at[0] && x <= p.at[2] && y >= p.at[1] && y <= p.at[3] && (!best || p.at[3] < best.at[3])) best = p; return best; }
}
