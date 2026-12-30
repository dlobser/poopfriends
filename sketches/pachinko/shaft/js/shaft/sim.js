// The shaft at work: physics and rules, nothing to look at. Plain numbers in, plain numbers out, the same for the same seed and the same presses.
//   const sim = new Sim({ seed, level }); sim.launch('rabbit', aim, power); sim.step(); sim.hold('L', true); sim.hold('L', false); sim.poo; sim.events
// level: one of js/shaft/levels.js; nothing in here knows which.
//   sim.table(n, 'rabbit')   the poo starts above table n (0 .. 4), in its pins or out of a chute      sim.shot(p)   where the poo would go if flipper p were flipped now
import { createPhys } from '../phys/index.js';
import { POOS, XL, XR, CX, BOWL, BIG, FIRST, TALL, BAND, toss, topOf, pinsOf } from './layout.js';

export const G = 940, HZ = 120, VMAX = 1600, FALL = 730, DAMP = 0.12;      // FALL: no poo drops much faster than this, so it arrives where it looks as if it will
/** One step of game time. Slower play means smaller steps, as many a second: everything slows down together and still moves on every picture. */
export let DT = 1 / HZ;
export const setPace = (k = 1) => { DT = k / HZ; };
export const SCORE = { snack: 200, pin: 5, gold: 50, gate: 300 };
export const LUMP = { max: 24, r: 14, first: 2 };        // build-up: at most so many, so big; the second hard hit on one spot starts one
/** Patience. Game seconds (0.8 of the player's): after WIDE on one table its flippers begin to droop, so the bottom paths open wider, a step every WIDER, at most DROOP. LIMIT: then the plunger comes */
export const WIDE = 16, WIDER = 3, DROOP = 0.42, LIMIT = 60;
export const BAR = 22, SWING = 13;      // a flipper: how thick, how fast it turns (radians a second)
const FRONT = 1, POO = 4, KNOB = 8, FLIP = 16, OPEN = FRONT | KNOB | FLIP, STUCK_T = 1.5, STUCK_R = 26, STICKY = 0.82;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, u) => a + (b - a) * u;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u); };
export const tableAt = (y) => clamp(Math.floor((y - topOf(0)) / TALL), 0, 4);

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
  constructor({ seed = 1, lumps = true, level } = {}) {
    if (!level) throw new Error('Sim: which level?'); this.L = level;
    this.rnd = rng(seed); this.events = []; this.t = 0; this.poo = null; this.grow = lumps; this.lumps = []; this.hits = new Map(); this.broke = 0; this.hands = { L: false, R: false };
    const ph = this.phys = createPhys({ gravity: G, iterations: 8, positionIterations: 4, sleep: false });
    for (const w of this.L.walls) ph.addChain(hull(w.p, w.t / 2), { loop: true, oneSided: true, friction: w.kind === 'soft' ? 0.35 : 0.10, restitution: w.kind === 'soft' ? 0 : 0.12, cat: FRONT, user: w });
    this.nails = []; for (const [x, y, r, o] of this.L.pins) { const u = { kind: 'pin', x, y, r, lit: 0, ...o }; if (o) this.nails.push(u); ph.addBody({ shape: 'circle', r, x, y, type: 'static', friction: 0.1, restitution: o ? 0.22 : 0.5, cat: KNOB, user: u }); }
    this.parts = this.L.parts.map((d) => this.part(d)); this.by = Object.fromEntries(this.parts.map((p) => [p.id, p])); this.flippers = this.parts.filter((p) => p.kind === 'flipper');
    this.spots = this.L.spots.map((d) => { const s = { ...d, lit: 0, rung: 0 }; if (d.kind === 'bumper') s.b = ph.addBody({ shape: 'circle', r: d.r, x: d.x, y: d.y, type: d.slide ? 'kinematic' : 'static', restitution: 0.6, friction: 0.1, cat: KNOB, user: s }); s.st = 0; return s; }); this.gates = this.parts.filter((p) => p.kind === 'gate'); this.reset();
    this.exits = this.L.exits.map((d) => { let l = 0; const at = [0], p = d.path || []; for (let i = 1; i < p.length; i++) at.push(l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { ...d, at, len: l, used: 0 }; }); this.exit = Object.fromEntries(this.exits.map((r) => [r.id, r]));
    this.snacks = []; this.props = this.L.props.map((d) => this.prop(d)); this.prop1 = Object.fromEntries(this.props.map((p) => [p.id, p]));
  }
  emit(type, x, y, o) { this.events.push({ type, x, y, ...o }); }

  /* ------------------------------------------------------------ the parts */
  part(d) {
    const ph = this.phys, p = { ...d, on: false, t: 0, bodies: [], uses: 0, wait: 0 }, K = { type: 'kinematic', friction: 0.12, restitution: 0.1, cat: FRONT, user: p }, box = (o) => p.bodies.push(ph.addBody({ ...K, shape: 'box', ...o }));
    if (p.kind === 'tip') { p.side = 1; p.ang = p.a[1]; box({ w: p.len, h: 18, x: p.x, y: p.y, a: p.ang }); }
    if (p.kind === 'flipper') { p.s = p.a[0]; p.ang = this.bar(p, p.s); p.up = 0; p.tire = 0; p.beat = 0; p.limp = 0; const c = Math.cos(p.ang), s = Math.sin(p.ang); box({ w: p.len, h: BAR, x: p.x + c * p.len / 2, y: p.y + s * p.len / 2, a: p.ang, friction: 0.12, restitution: 0.12, cat: FLIP }); }
    if (p.kind === 'gate') { p.open = 0; }
    if (p.kind === 'cross') { p.ang = Math.PI / 4; for (const q of [0, Math.PI / 2]) box({ w: p.len * 2, h: 16, x: p.x, y: p.y, a: p.ang + q }); }
    return p;
  }
  /** For each poo: the plates up again, the gates shut */
  reset() {
    for (const s of this.spots) { if (s.kind === 'target' && !s.b) s.b = this.phys.addBody({ shape: 'box', w: s.w, h: s.h, x: s.x, y: s.y, type: 'static', restitution: 0.2, friction: 0.1, cat: KNOB, user: s }); s.down = false; }
    for (const p of this.gates || []) { p.open = 0; if (!p.g) p.g = this.phys.addBody({ shape: 'box', w: p.len, h: 14, x: p.x, y: p.y, a: Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]), type: 'static', restitution: 0.2, friction: 0.1, cat: FRONT, user: p }); }
  }
  /** A plate is hit: it drops. The last of a set opens its gate. */
  plate(s) {
    if (s.down) return; s.down = true; s.lit = 1; this.phys.removeBody(s.b); s.b = null; this.add(s.points, s.x, s.y, 'target'); this.emit('target', s.x, s.y, { gate: s.gate }); if (this.spots.some((o) => o.gate === s.gate && !o.down)) return;
    const p = this.by[s.gate]; if (!p || !p.g) return; this.phys.removeBody(p.g); p.g = null; p.open = 0.001; this.add(SCORE.gate, p.x, p.y, 'gate'); this.emit('gate', p.x, p.y, { id: p.id, name: p.name });
  }
  /** a slope (+ is down towards the tip) as an angle */
  bar(p, s) { return p.dir > 0 ? s : Math.PI - s; }
  /** The two hands. 'L' or 'R': every flipper of that hand on the table the poo is in; an id works one alone. Held, they stay up. */
  hold(hand, on) {
    const q = this.poo, n = q && q.alive ? q.table : -1; if (hand in this.hands) this.hands[hand] = on;
    for (const p of this.flippers) if (p.id === hand || (p.hand === hand || p.hand === 'B') && (!on || p.table === n)) {
      const want = p.hand === 'B' && !on ? this.hands.L || this.hands.R : on; if (p.on === want || want && !on) continue; p.on = want; p.up = 0; p.hit = false; if (want && p.limp > 0) { p.on = false; continue; } if (want) { if ((p.beat += 0.22) > 1.5) p.limp = 1.1; p.uses++; this.emit('flip', p.x, p.y, { id: p.id }); if (q) q.flips = (q.flips || 0) + 1; } else this.emit('drop', p.x, p.y, { id: p.id, what: 'flipper' });
    }
  }
  /** How far a poo reaches towards the bar (a cube depends on how it stands). */
  reach(q, ang) { if (!q.def.w) return q.r; const a = q.b.a - ang; return q.def.w / 2 * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))); }
  /** Where the poo is along flipper p (u: from the hinge) and how far above it (h: 0 = touching), with the bar at slope s. */
  along(p, q, s = p.s) { const a = this.bar(p, s), c = Math.cos(a), n = Math.sin(a), dx = q.b.x - p.x, dy = q.b.y - p.y; return { u: dx * c + dy * n, h: (dx * n - dy * c) * p.dir - BAR / 2 - this.reach(q, a) }; }
  /** What a swinging flipper does to a poo at u, met with the bar at slope s: near the hinge it barely moves and carries the poo round with it, so that goes up and back over the hinge; the tip is fast and
      throws it off at once, across the table. Nothing else goes into it but a little of the speed it came with: the same moment gives the same shot. -> [vx, vy] */
  throwAt(p, q, u, s) {
    const e = clamp((u - 26) / (p.len - 26), 0, 1), late = clamp((p.a[0] - s) / (p.a[0] - p.a[1]), 0, 1), phi = lerp(p.phi[0], p.phi[1], e) - 0.22 * late * e, f = Math.min(1, e / 0.42), k = p.v * (0.34 + 0.66 * f * (2 - f)) * Math.pow(q.def.lift, 0.16) * (p.weak || 1);
    return [Math.sin(phi) * p.dir * k + q.b.vx * 0.06, -Math.cos(phi) * k + Math.min(0, q.b.vy * 0.06)];
  }
  runFlipper(p, air) {
    const q = this.poo, tired = air && q.table === p.table ? clamp((q.tt - WIDE) / WIDER, 0, 7) : 0; p.tire = p.len > 250 ? Math.min(0.1, tired * 0.02) : Math.min(DROOP, tired * 0.06); p.beat = Math.max(0, p.beat - 0.5 * DT); if (p.limp > 0) p.limp -= DT; if (p.on && ((p.up += DT) > 6 || p.limp > 0 && p.up > 0.1)) { p.on = false; if (p.up > 6) p.limp = 0.6; }      // nobody holds one up for ever, and one that is hammered hangs limp for a moment
    const goal = p.on ? p.a[1] : p.a[0] + p.tire, was = p.s; p.s += clamp(goal - p.s, -SWING * DT, SWING * 0.7 * DT);
    if (p.on && was > p.s && air && !p.hit && !(q.free > 0)) {      // the bar comes round: does it meet the poo on the way?
      const a = this.along(p, q, was), b = this.along(p, q, p.s), u = b.u; if (u > 6 && u < p.len + this.reach(q, 0) * 0.6 && b.h <= 3 && a.h > -this.reach(q, 0) * 0.9) { const [vx, vy] = this.throwAt(p, q, u, was); p.hit = true; q.b.vx = vx; q.b.vy = vy; q.b.av = p.dir * 6; q.free = 0.16; q.b.mask = OPEN & ~FLIP; q.shots = (q.shots || 0) + 1; q.last = { id: p.id, u, t: this.t }; this.emit('shot', q.b.x, q.b.y, { id: p.id, u: u / p.len, x0: p.x, y0: p.y, speed: Math.hypot(vx, vy) }); }
    }
    p.ang = this.bar(p, p.s); this.drive(p.bodies[0], p.x + Math.cos(p.ang) * p.len / 2, p.y + Math.sin(p.ang) * p.len / 2, p.ang);
  }
  /** The flipper the poo lies on (or rolls along), if any. */
  under() { const q = this.poo; if (!q || !q.alive || q.mode !== 'air') return null; for (const p of this.flippers) if (p.table === q.table) { const { u, h } = this.along(p, q); if (u > 10 && u < p.len + 8 && h < 5 && h > -14) return p; } return null; }
  /** Flip p now: where does it go? -> { xy: [x, y, x, y ...] every 4th step, n, exit: the chute it would go into, or null, wall: it hit something at the end }. Straight physics up to the first thing in the way; out: an array to fill. */
  shot(p, out = [], steps = 190) {
    const q = this.poo, { u } = this.along(p, q); if (u < 6 || u > p.len + 14) return null; let [vx, vy] = this.throwAt(p, q, u, p.s), { x, y } = q.b, n = 0; const h = 1 / HZ, r = q.def.w ? q.def.w * 0.56 : q.r, k = 1 / (1 + h * DAMP);
    for (let i = 0; i < steps; i++) {
      vy = (vy + G * h) * k; vx *= k; if (vy > FALL) vy += (FALL - vy) * Math.min(1, 8 * h); x += vx * h; y += vy * h; if (i % 4 === 3) { out[n++] = x; out[n++] = y; }
      for (const e of this.exits) if (e.table === p.table && e.kind === 'chute' && !e.used && Math.hypot(x - e.from[0], y - e.from[1]) < e.from[2] && vx * e.dir[0] + vy * e.dir[1] > e.push) return { xy: out, n, exit: e, x, y, t: i * h, miss: this.passes(e, x, y, vx, vy) };
      if (i > 12 && this.blocked(x, y, r - 1, p.table, i * h)) return { xy: out, n, exit: null, x, y, t: i * h };
    } return { xy: out, n, exit: null, x, y, t: steps * h };
  }
  /** how far from the middle of a mouth a poo on this line would pass */
  passes(e, x, y, vx, vy) { const l = Math.hypot(vx, vy) || 1; return Math.abs((e.from[0] - x) * vy - (e.from[1] - y) * vx) / l; }
  blocked(x, y, r, table, t = 0) {
    if (x - r < XL || x + r > XR) return true; const y0 = topOf(table), y1 = y0 + 1440; if (y - r < y0) return true;
    for (const w of this.L.walls) if (w.kind !== 'side') for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i]; if (Math.max(a[1], b[1]) < y - 80 || Math.min(a[1], b[1]) > y + 80) continue; if (segD(x, y, a, b) < r + w.t / 2) return true; }
    for (const [a, b, c] of this.L.pins) if (b > y0 && b < y1 && Math.hypot(x - a, y - b) < r + c) return true;
    for (const s of this.spots) if (s.kind === 'bumper' && s.table === table && Math.hypot(x - s.x, y - s.y) < r + s.r) return true;
    for (const s of this.spots) if (s.kind === 'target' && s.table === table && !s.down && Math.abs(x - s.x) < r + s.w / 2 && Math.abs(y - s.y) < r + s.h / 2) return true;
    for (const p of this.gates) if (p.g && p.table === table && segD(x, y, p.a, p.b) < r + 7) return true;
    for (const s of this.spots) if (s.kind === 'cup' && s.table === table && !s.full && Math.hypot(x - s.x, y - s.y) < 42) return true;
    for (const p of this.props) if (p.table === table && p.body && Math.abs(x - p.x) < r + p.w / 2 && Math.abs(y - p.y) < r + p.h / 2) return true;
    for (const l of this.lumps) if (Math.hypot(x - l.x, y - l.y) < r + l.r) return true;
    for (const p of this.parts) if (p.table === table && p.kind !== 'jet' && p.kind !== 'gate') { if (p.kind === 'cross') { if (Math.hypot(x - p.x, y - p.y) < p.len + r) for (const q of [0, Math.PI / 2]) { const a = p.ang + p.rate * t + q, c = Math.cos(a) * p.len, s = Math.sin(a) * p.len; if (segD(x, y, [p.x - c, p.y - s], [p.x + c, p.y + s]) < r + 9) return true; } } else { const b = p.bodies[0], c = Math.cos(b.a) * b.w / 2, s = Math.sin(b.a) * b.w / 2; if (segD(x, y, [b.x - c, b.y - s], [b.x + c, b.y + s]) < r + BAR / 2 - 2) return true; } }
    return false;
  }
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
  swallow(s) { const q = this.poo; q.mode = 'cup'; q.cup = s; q.ct = 0; q.ticks = 0; q.layer = 0; q.fromX = q.b.x; q.fromY = q.b.y; q.b.mask = 0; s.full = true; s.lit = 1; q.cups = (q.cups || 0) + 1; q.path.push(s.id); this.emit('cup', s.x, s.y, { id: s.id, name: s.name }); }
  runCup() {
    const q = this.poo, s = q.cup, b = q.b, k = clamp(q.ct / 0.12, 0, 1); q.ct += DT; q.still = 0; b.x = q.fromX + (s.x - q.fromX) * k; b.y = q.fromY + (s.y + 3 - q.fromY) * k; b.vx = b.vy = 0; b.a += 5 * DT; q.vis = 1 - 0.12 * k; this.phys.wake(b);
    const n = Math.min(3, Math.floor(q.ct / s.hold * 3.6)); if (n > q.ticks) { q.ticks = n; const v = Math.round(s.pay / 3 / 5) * 5, w = n < 3 ? v : s.pay - 2 * v; q.extra += w; this.emit('tick', s.x, s.y, { n, points: w }); }
    if (q.ct >= s.hold) { q.mode = 'air'; q.cup = null; q.layer = 1; q.vis = 1; b.vx = s.out[0]; b.vy = s.out[1]; b.mask = OPEN; q.high = b.y; s.spat = 1; this.emit('spat', s.x, s.y, { id: s.id, vx: b.vx, vy: b.vy }); }
  }
  drive(b, x, y, a) { b.vx = (x - b.x) / DT; b.vy = (y - b.y) / DT; b.av = (a - b.a) / DT; }
  runParts() {
    const q = this.poo, air = q && q.alive && q.mode === 'air';
    for (const s of this.spots) if (s.slide) { s.st += DT; const [a, b, T] = s.slide, u = 0.5 - 0.5 * Math.cos(s.st / T * Math.PI * 2); s.x = a + (b - a) * u; this.drive(s.b, s.x, s.y, 0); }
    for (const p of this.parts) {
      if (p.kind === 'flipper') this.runFlipper(p, air); else if (p.kind === 'gate') { if (p.open) p.open = Math.min(1, p.open + DT * 4); }
      else if (p.kind === 'cross') { p.ang += p.rate * DT; this.drive(p.bodies[0], p.x, p.y, p.ang); this.drive(p.bodies[1], p.x, p.y, p.ang + Math.PI / 2); }
      else if (p.kind === 'tip') {      // it lies one way till a poo has rolled off it, then the other
        const near = air && Math.hypot(q.b.x - p.x, q.b.y - p.y) < p.len / 2 + q.r; if (near && Math.abs(q.b.y - p.y) < q.r + 70) p.wait = 0.35; else if (p.wait > 0 && (p.wait -= DT) <= 0) { p.side = -p.side; this.emit('switch', p.x, p.y, { id: p.id, on: p.side > 0 }); }
        p.ang += clamp(p.a[p.side > 0 ? 1 : 0] - p.ang, -3.2 * DT, 3.2 * DT); this.drive(p.bodies[0], p.x, p.y, p.ang);
      } else if (p.kind === 'jet') {
        const was = p.t; p.t = (p.t + DT) % p.every; const blows = p.t < p.blow; if (blows && was > p.t && q && q.alive && q.table === p.table) this.emit('jet', p.x, p.y, { id: p.id }); p.on = blows; const z = p.zone;
        if (blows && air && q.b.x > z[0] && q.b.x < z[2] && q.b.y > z[1] && q.b.y < z[3]) { const u = Math.min(1, 12 * DT), k = Math.pow(q.def.lift, 0.3); q.b.vy += (p.v[1] * k - q.b.vy) * u; q.b.vx += (q.b.x < p.x ? -1 : 1) * 240 * u; }
      }
    }
  }

  /* ------------------------------------------------------------ a poo */
  make(animal, x, y) {
    const d = POOS[animal], box = !!d.w, b = this.phys.addBody({ shape: box ? 'box' : 'circle', r: d.r, w: d.w, h: d.w, x, y, av: 3, density: 1, friction: box ? 0.3 : 0.5, restitution: d.rest * STICKY, rolling: 0.012, linearDamping: DAMP, angularDamping: 0.6, bullet: true, cat: POO, mask: 0 });
    this.snacks = this.L.snacks.map((l) => { const s = l[Math.floor(this.rnd() * l.length)]; return { x: s[0], y: s[1], r: 24, gone: false }; });
    this.reset(); for (const s of this.spots) { s.rung = 0; s.full = false; } for (const r of this.exits) r.used = 0; for (const p of this.flippers) p.on = false;
    this.poo = { animal, def: d, b, r: d.r || d.w * 0.6, mode: 'bowl', pins: false, pt: 0, nails: 0, bt: 0, k: 1, layer: 1, t: 0, tt: 0, table: 0, fall: 0, extra: 0, nudges: 0, bumps: 0, chutes: 0, row: 0, still: 0, sx: 0, sy: 0, ny: 0, ghost: 0, path: [], log: [], alive: true, vis: 1, high: 0, skid: 0, bonus: 1 }; return this.poo;
  }
  launch(animal, aim, power) { const sp = toss(POOS[animal], aim, power, (this.rnd() - 0.5) * 0.06), a = sp.at(0), q = this.make(animal, a.x, a.y); q.toss = sp; this.emit('fire', a.x, a.y, { power, animal }); return q; }
  /** For trying one table: above it, where the way out `via` of the table above would put it (or one of them; for the first, out of the bowl). */
  table(n, animal, via) {
    const l = this.L.exits.filter((e) => e.to === n && e.path && (e.table < n)), e = via ? this.exit[via] : n ? l[Math.floor(this.rnd() * l.length)] : null, a = e ? 0 : this.rnd() * 2 - 1, q = this.make(animal, e ? e.lands[0] : BOWL.x + a * 40, e ? e.lands[1] : BOWL.mouth + 40);
    q.mode = 'air'; q.table = n; q.b.mask = OPEN; q.b.vx = e ? e.out[0] : a * 520; q.b.vy = e ? e.out[1] : 150; q.pins = !e || e.kind === 'bottom'; q.sx = q.b.x; q.sy = q.high = q.b.y; this.emit('drop', q.b.x, q.b.y, { vx: q.b.vx }); return q;
  }
  add(n, x, y, what) { this.poo.extra += n; this.emit('score', x, y, { points: n, what }); }
  runBowl() {
    const q = this.poo, b = q.b, s = q.toss, was = q.bt; q.bt += DT; const a = s.at(q.bt); if (was < s.fly && q.bt >= s.fly) this.emit('rim', a.x, a.y);
    if (q.bt < s.time) { b.x = a.x; b.y = a.y; b.a += 7 * DT * (s.side < 0 ? -1 : 1); q.k = a.k; q.round = a; }
    else if (q.bt < s.time + s.gulp) { const u = (q.bt - s.time) / s.gulp; if (was < s.time) this.emit('drain', BOWL.x, BOWL.y + BOWL.deep); b.x = BOWL.x; b.y = BOWL.y + BOWL.deep + 20 * u; q.k = 0.7 * (1 - u); }
    else { q.mode = 'air'; q.k = 1; b.x = s.out.x; b.y = BOWL.mouth + q.r + 12; q.pins = true; q.pt = 0; b.vx = s.out.vx; b.vy = s.out.vy; b.mask = OPEN; q.sx = b.x; q.sy = b.y; q.high = b.y; q.tt = 0; this.emit('drop', b.x, b.y, { vx: b.vx }); return; }
    b.vx = b.vy = 0; this.phys.wake(b);
  }
  /** Out of the table by e. Chutes pay more for each one in a row; the bottom breaks the row. */
  leave(e) {
    const q = this.poo, v = Math.hypot(q.b.vx, q.b.vy), n = q.table; e.used++; q.path.push(e.id);
    if (e.kind === 'chute') { q.chutes++; q.row++; this.emit('chute', e.from[0], e.from[1], { id: e.id, name: e.name, n: q.row, no: e.no, skip: e.to > e.table + 1 }); this.add(e.pay * q.row, e.from[0], e.from[1], 'chute'); if (e.table === 4) q.royal = e.id; }
    else { q.row = 0; this.emit('out', q.b.x, q.b.y, { id: e.id, name: e.name, no: e.no }); if (e.pay) this.add(e.pay, q.b.x, q.b.y - 30, 'out'); }
    q.log.push({ table: n, exit: e.id, t: q.tt, points: q.extra - (q.was || 0) }); q.was = q.extra; q.mode = 'ride'; q.ride = e; q.s = 0; q.v = clamp(v, 200, e.speed); q.fromX = q.b.x; q.fromY = q.b.y; q.b.mask = 0; q.layer = 0; this.emit('ride', q.b.x, q.b.y, { id: e.id, kind: e.kind, out: false }); this.letGo();
  }
  letGo() { for (const p of this.flippers) if (p.on) { p.on = false; this.emit('drop', p.x, p.y, { id: p.id, what: 'flipper' }); } this.hands.L = this.hands.R = false; }
  runRide() {
    const q = this.poo, r = q.ride, b = q.b; q.v += clamp(r.speed - q.v, -900 * DT, 1500 * DT); q.s += q.v * DT; q.still = 0;
    let i = 1; while (i < r.path.length - 1 && q.s > r.at[i]) i++; const u = clamp((q.s - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1), 0, 1), a = r.path[i - 1], c = r.path[i], k = clamp(q.s / 60, 0, 1);
    b.x = lerp(a[0], c[0], u) + (q.fromX - r.path[0][0]) * (1 - k); b.y = lerp(a[1], c[1], u) + (q.fromY - r.path[0][1]) * (1 - k); b.vx = b.vy = 0; b.a += 4 * DT; this.phys.wake(b); q.vis = 1 - (r.kind === 'chute' ? Math.max(0.2, 1 - 13 / q.r) : 0.10) * Math.min(1, q.s / 60, Math.max(0, r.len - q.s) / 60);
    if (r.to > q.table && b.y > topOf(q.table + 1) - 100 && q.table < 4) { q.table++; q.tt = 0; }      // the camera goes by this
    if (q.s >= r.len) { q.mode = 'air'; q.ride = null; q.layer = 1; q.vis = 1; q.table = Math.min(4, r.to); q.tt = r.to > r.table ? 0 : q.tt; q.pins = r.kind === 'bottom'; q.pt = 0; b.x = r.path.at(-1)[0]; b.y = r.path.at(-1)[1]; b.vx = r.out[0]; b.vy = r.out[1]; b.mask = OPEN; q.sx = b.x; q.sy = q.high = b.y; this.emit('ride', b.x, b.y, { id: r.id, kind: r.kind, out: true }); }
  }
  /** Squeezed into a wall by something that moves: out again on the side its middle is on. */
  free(b, r) { for (const w of this.L.walls) for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], c = w.p[i], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy), u = ((b.x - a[0]) * dx + (b.y - a[1]) * dy) / l, h = ((b.x - a[0]) * dy - (b.y - a[1]) * dx) / l; if (u > 0 && u < l && Math.abs(h) < w.t / 2 + 4) { const m = (h < 0 ? -1 : 1) * (w.t / 2 + r + 2) - h; b.x += dy / l * m; b.y -= dx / l * m; return; } } }

  /* ------------------------------------------------------------ build-up */
  /** How near the nearest fixed thing is that is NOT what (x, y) lies on. Moving parts count with all the room they need. */
  clear(x, y, r) {
    const need = r + BIG + 14, touch = r + 9, n = tableAt(y); let d; const bad = (d) => d > touch && d < need; if (y - topOf(n) < 160 || y - topOf(n) > 700) return false;      // never near the bottom flippers, never under a pipe's end
    for (const w of this.L.walls) for (let i = 1; i < w.p.length; i++) { d = segD(x, y, w.p[i - 1], w.p[i]) - w.t / 2; if (bad(d)) return false; }
    for (const [a, b, c] of this.L.pins) if (bad(Math.hypot(x - a, y - b) - c)) return false;
    for (const s of this.spots) if (s.kind === 'bumper' && bad(Math.hypot(x - s.x, y - s.y) - s.r)) return false;
    for (const p of this.parts) if (p.kind !== 'jet' && Math.hypot(x - p.x, y - p.y) - (p.kind === 'tip' ? p.len / 2 : p.len) < need) return false;
    for (const s of this.spots) if (s.kind === 'cup' && Math.hypot(x - s.x, y - s.y) < s.r + 40) return false;
    for (const p of this.L.props) if (p.kind !== 'web' && Math.hypot(x - p.x, y - p.y) < Math.max(p.w, p.h) / 2 + need) return false;
    for (const l of this.lumps) if (l.x !== x || l.y !== y) { d = Math.hypot(x - l.x, y - l.y) - l.r; if (d < need) return false; }
    for (const e of this.exits) if (e.from && Math.hypot(x - e.from[0], y - e.from[1]) < e.from[2] + 90) return false;
    return true;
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
    this.t += DT; this.runParts(); this.runProps(); for (const s of this.spots) { if (s.lit > 0) s.lit -= DT * 2.4; if (s.spat > 0) s.spat -= DT * 3; } for (const u of this.nails) if (u.lit > 0) u.lit -= DT * 2;
    const q = this.poo; if (!q || !q.alive) { this.phys.step(DT); return; }
    q.t += DT; q.fall += DT; if (q.mode === 'bowl') { this.runBowl(); this.phys.step(DT); return; } if (q.mode === 'ride') { this.runRide(); this.phys.step(DT); return; } if (q.pins) q.pt += DT; else q.tt += DT; if (q.mode === 'cup') { this.runCup(); this.phys.step(DT); return; }
    const b = q.b, hit = []; let lying = null; this.phys.step(DT); const C = this.phys.contacts; if (b.vy < 0) q.high = b.y;
    for (let i = 0; i < this.phys.contactN; i++) {
      const c = C[i]; if (c.a !== b && c.b !== b) continue; const o = c.a === b ? c.b : c.a, u = o.user || {}, sg = c.a === b ? 1 : -1, nx = -c.nx * sg, ny = -c.ny * sg; if (u.kind === 'belt') { const [p, r] = u.p, l = Math.hypot(r[0] - p[0], r[1] - p[1]), tx = (r[0] - p[0]) / l, ty = (r[1] - p[1]) / l, g = (u.v - b.vx * tx - b.vy * ty) * Math.min(1, 7 * DT); b.vx += tx * g; b.vy += ty * g; } if (u.band !== undefined && Math.abs(b.vx) + Math.abs(b.vy) < 30) b.vx += (b.x >= o.x ? 1 : -1) * 420 * DT;      /* nothing sits on a nail */ if (u.kind === 'target') { if (c.speed > 40 || c.began) hit.push(u); if (c.began) { const vn = b.vx * nx + b.vy * ny; if (vn < 120) { b.vx += nx * (120 - vn); b.vy += ny * (120 - vn); } } continue; } const still = !u.id || u.kind === 'bumper'; if (u.kind === 'flipper') lying = u; if (u.pay && !u.down && (u.kind === 'stack' || u.kind === 'plank' || u.kind === 'cap')) { hit.push(u); continue; }
      if (!c.began) { const v = Math.abs(b.vx * ny - b.vy * nx); if (still && v > 40) { q.skid += v * DT; if (q.skid > 11) { q.skid = 0; this.emit('skid', c.x, c.y, { nx, ny, speed: v }); } } continue; }
      if (!still && c.speed > 90) this.emit('smack', c.x, c.y, { id: u.id, body: o });
      if (still && c.speed > 70) { this.emit('hit', c.x, c.y, { under: u.r && !u.l ? [u.x, u.y + u.r] : u.t && u.kind !== 'side' && ny < -0.4 ? [c.x, c.y - u.t / ny] : null, soft: u.kind === 'soft', nx, ny, speed: c.speed, fell: b.y - q.high, along: b.vx * -ny + b.vy * nx }); if (c.speed > 170 && !q.pins) this.build(c.x, c.y, nx, ny, u, q.r > 28 ? 1.4 : 1); } q.high = b.y;
      const vn = b.vx * nx + b.vy * ny, push = (v) => { if (vn < v) { b.vx += nx * (v - vn); b.vy += ny * (v - vn); } };
      if (u.band !== undefined) { const k = q.def.live; b.vx += (this.rnd() - 0.5) * 190 * k; b.av += (this.rnd() - 0.5) * 6; if (u.lit < 0.3) { q.nails++; if (u.gold && u.for !== q) { u.for = q; this.add(SCORE.gold, u.x, u.y, 'gold'); } else q.extra += SCORE.pin; this.emit('pin', o.x, o.y, { speed: Math.max(130, c.speed), nail: q.nails, gold: u.gold }); } u.lit = 1; }
      else if (u.kind === 'pin') { b.vx += (this.rnd() - 0.5) * 60; b.av += (this.rnd() - 0.5) * 4; this.emit('pin', o.x, o.y, { speed: c.speed }); }
      else if (u.kind === 'bumper') { if (u.lit <= 0.2 && u.rung < 4) { q.bumps++; this.add(u.points, u.x, u.y, 'bumper'); } if (u.lit <= 0.2) { u.rung++; this.emit('bump', u.x, u.y, { n: q.bumps }); } u.lit = 1; push(u.rung > 4 ? 110 : 190 + u.r * 1.6); }
      else if (u.kind === 'spring') { if (c.speed > 50) { push(u.push || 330); this.emit('boing', c.x, c.y); } }
      else if (u.kind === 'soft') { b.vx *= 0.55; b.vy *= 0.55; if (c.speed > 60) this.emit('bounce', c.x, c.y, { speed: c.speed * 0.5, material: 'soft' }); }
      else if (c.speed > 60) this.emit('bounce', c.x, c.y, { speed: c.speed, material: u.id ? 'wood' : 'clay' });
    }
    for (const u of hit) u.kind === 'target' ? this.plate(u) : this.topple(u);
    if (q.pins) { if (b.y > topOf(q.table) + q.r * 0.5) { q.pins = false; q.tt = 0; q.was = q.extra; q.start = b.x; q.starts = [...(q.starts || []), [q.table, b.x, q.pt]]; this.emit('enter', b.x, b.y, { table: q.table }); } else if (q.pt > 9) { q.ghost = 0.3; b.mask = FRONT; } }
    else if (b.y < topOf(q.table) + q.r + 2 && b.vy < 0) { b.y = topOf(q.table) + q.r + 2; b.vy *= -0.25; this.emit('lid', b.x, topOf(q.table)); }      // the flaps under the pins only open downwards
    if (q.free > 0 && (q.free -= DT) <= 0 && !(q.ghost > 0)) b.mask = OPEN;      // thrown: for a moment the flipper itself is out of its way
    if (q.ghost > 0 && (q.ghost -= DT) <= 0) b.mask = OPEN;       // shaken twice in the same place: for a moment the pins let it through
    const v = Math.hypot(b.vx, b.vy); if (v > VMAX) { b.vx *= VMAX / v; b.vy *= VMAX / v; }
    if (b.vy > FALL) b.vy += (FALL - b.vy) * Math.min(1, 8 * DT);
    for (const s of this.snacks) if (!s.gone && Math.hypot(b.x - s.x, b.y - s.y) < s.r + q.r + 6) { s.gone = true; this.add(SCORE.snack, s.x, s.y, 'snack'); this.emit('food', s.x, s.y, { id: 'snack' }); }
    for (const s of this.spots) { if (s.kind === 'cup' && !s.full && Math.hypot(b.x - s.x, b.y - s.y) < 42) { this.swallow(s); return; } if (s.kind === 'tulip' && !s.full && Math.hypot(b.x - s.x, b.y - s.y) < s.r + q.r * 0.4) { s.full = true; s.lit = 1; b.vx *= 0.3; b.vy *= 0.3; this.add(s.pay, s.x, s.y, 'tulip'); this.emit('tulip', s.x, s.y); } }
    for (const e of this.exits) if (e.table === q.table) {
      if (e.kind === 'chute') { if (!e.used && Math.hypot(b.x - e.from[0], b.y - e.from[1]) < e.from[2] && b.vx * e.dir[0] + b.vy * e.dir[1] > e.push) { this.leave(e); return; } }
      else if (e.kind === 'bottom' && b.y > e.zone[2] && b.x > e.zone[0] - 9 && b.x < e.zone[1] + 9) { this.leave(e); return; }
    }
    // stuck? A poo that lies in the crook of a flipper somebody holds up is not. First any lump beside it breaks off, then a shake, harder each time
    if (Math.hypot(b.x - q.sx, b.y - q.sy) > STUCK_R || lying && lying.on) { q.sx = b.x; q.sy = b.y; q.still = 0; }
    else { const was = q.still; q.still += DT; if (was < 0.6 && q.still >= 0.6) for (const l of this.lumps.slice()) if (Math.hypot(b.x - l.x, b.y - l.y) < l.r + q.r + 26) this.crumble(l);
      if (q.still > STUCK_T) { q.still = 0; if (q.nudges && Math.abs(b.y - q.ny) < 60) { q.ghost = 0.3; b.mask = FRONT; } q.ny = b.y; q.nudges++; this.free(b, q.r); const k = Math.min(3, q.nudges); b.vx += (this.rnd() < 0.5 ? -1 : 1) * (90 + 90 * k); b.vy -= 120 + 90 * k; b.av += 4; this.phys.wake(b); this.emit('nudge', b.x, b.y, { n: q.nudges, on: lying && lying.id }); } }
    if (q.tt > LIMIT && b.y < this.L.slotY) { q.path.push('plunger'); this.emit('plunger', b.x, b.y); const e = this.exits.find((e) => e.table === q.table && e.kind === 'bottom'); if (e) { this.leave(e); return; } b.x = CX - 200; b.y = this.L.slotY + 10; b.vx = 0; b.vy = 200; }
    if (b.y > this.L.slotY + 46 || (b.y > this.L.slotY && b.y + b.vy * 0.05 > this.L.slotY + 46)) this.land();
    else if (!(b.y < 1e5 && b.x > -200 && b.x < 1100)) { b.x = XL + 40; b.y = topOf(q.table) + 60; b.vx = b.vy = 0; q.path.push('lost'); }
  }
  land() {
    const q = this.poo, b = q.b; let i = this.L.slots.findIndex((s) => b.x < s.x1); if (i < 0) i = this.L.slots.length - 1; const s = this.L.slots[i], e = this.exits.find((e) => e.kind === 'slot' && e.slot === i); q.log.push({ table: 4, exit: q.royal && i === 2 ? q.royal : e.id, t: q.tt, points: q.extra - (q.was || 0) + s.points }); q.path.push(e.id);
    q.alive = false; q.slot = i; q.points = s.points; q.total = q.points + q.extra; q.vxEnd = b.vx; q.vyEnd = b.vy; q.x = b.x; q.y = b.y; q.a = b.a; this.letGo();
    this.phys.removeBody(b); this.emit('land', q.x, q.y, { slot: i, id: s.id, points: q.points, total: q.total });
  }
}
