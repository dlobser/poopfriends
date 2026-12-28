// The level builder: structures are put together from the ground up, so everything rests where it is put.
// Every "put" takes the x of its middle and the y it stands on (left out: the ground there) and gives back the y of its top.
import { SHAPES, STATICS, TOILETS, CRITTERS, GADGETS, THINGS } from '../core/catalog.js';
import { floorY } from './geom.js';

const UP = Math.PI / 2;
const r1 = (n) => Math.round(n * 10) / 10;

export class Builder {
  constructor({ ground, lumps = [], holes = [], ...rest }) {
    this.L = { ...rest, ground, lumps, holes, sling: null, queue: rest.queue || [], blocks: [], statics: [], toilets: [], critters: [], food: [], gadgets: [], things: [], pins: [], ropes: [], pulleys: [], wires: [], rolls: rest.rolls || [2000, 6000, 10000] };
  }
  /** The ground under something `w` wide: its highest point there, looking down from `from`. */
  floor(x, w = 0, from) {
    let y = 1e9;
    for (let k = 0; k <= 8; k++) y = Math.min(y, floorY(this.L, x + (k / 8 - 0.5) * Math.max(0, w - 4), from));
    return y;
  }
  sling(x, lift = 180) { this.L.sling = { x, y: this.floor(x, 80) - lift }; return this; }
  lump(...pts) { this.L.lumps.push(pts); return this; }
  hole(...pts) { this.L.holes.push(pts); return this; }

  /* ---- blocks */
  /** One block. up: stood on end. */
  put(m, s, x, base, { up = false } = {}) {
    const d = SHAPES[s];
    let w = d.w || d.r * 2, h = d.h || d.r * 2;
    if (up) [w, h] = [h, w];
    const y = base ?? this.floor(x, w);
    this.L.blocks.push({ m, s, x: r1(x), y: r1(y - h / 2), a: up ? UP : 0, ...(this.g == null ? {} : { g: this.g }) });
    return y - h;
  }
  index() { return this.L.blocks.length - 1; }
  /** n blocks on top of each other; m may be a list, taken in turn. */
  tower(m, x, base, n, s = 'square', opt) {
    const ms = [].concat(m);
    let y = base ?? this.floor(x, SHAPES[s].w);
    for (let i = 0; i < n; i++) y = this.put(ms[i % ms.length], s, x, y, opt);
    return y;
  }
  /** Two legs and a top. leg: 'short' (80 high), 'plank' (160 high), 'square', 'big'. */
  table(m, x, base, { leg = 'short', legs = m, top = 'plank', inset = 0 } = {}) {
    const d = SHAPES[leg], up = d.w > d.h, lw = up ? d.h : d.w, w = SHAPES[top].w, off = w / 2 - lw / 2 - inset;
    const y = base ?? this.floor(x, w);
    this.put(legs, leg, x - off, y, { up });
    return this.put(m, top, x, this.put(legs, leg, x + off, y, { up }));
  }
  /** Tables on tables. */
  floors(m, x, base, n, opt) { let y = base; for (let i = 0; i < n; i++) y = this.table([].concat(m)[i % [].concat(m).length], x, y, opt); return y; }
  /** Two towers and a slab over a toilet (the slab reaches from the middle of one to the middle of the other). */
  fort(m, x, base, n = 4, roof = m) {
    const y = base ?? this.floor(x, 290);
    this.tower(m, x - 118, y, n);
    return this.put(roof, 'slab', x, this.tower(m, x + 118, y, n));
  }
  /** Rows of n, n - 1, ... 1. */
  pyramid(m, x, base, n, s = 'square', gap = 4) {
    const w = SHAPES[s].w + gap, ms = [].concat(m);
    let y = base ?? this.floor(x, w * n), top = y;
    for (let r = n; r > 0; r--) { for (let i = 0; i < r; i++) top = this.put(ms[(n - r) % ms.length], s, x + (i - (r - 1) / 2) * w, y); y = top; }
    return y;
  }

  /* ---- things that never move */
  /** A shelf with its TOP at y. */
  shelf(x, y, w = 160) { this.L.statics.push({ s: `shelf${w}`, x, y: y + 14, a: 0 }); return y; }
  crate(x, base, n = 1) { let y = base ?? this.floor(x, 120); for (let i = 0; i < n; i++) { this.L.statics.push({ s: 'crate', x, y: y - 60, a: 0 }); y -= 120; } return y; }
  /** A wall of posts, `h` high (rounded up to whole posts, the rest is sunk into what it stands on). */
  wall(x, base, h) {
    const y = base ?? this.floor(x, 28), n = Math.ceil(h / 200);
    for (let i = 0; i < n; i++) this.L.statics.push({ s: 'post', x, y: y - h + 100 + i * 200, a: 0 });
    return y - h;
  }
  fixed(s, x, y, a = 0) { this.L.statics.push({ s, x, y, a }); return y; }

  /* ---- toilets: give back their index */
  toilet(t, x, base, { face = -1, lid = false, goal = true, on = null, hang = null } = {}) {
    const d = TOILETS[t], y = (base ?? this.floor(x, d.w * 0.6)) - d.h / 2;
    this.L.toilets.push({ t, x, y, face, a: 0, goal, lid, on, hang });
    return this.L.toilets.length - 1;
  }
  /** A urinal by its middle; face 1 is open to the upper right, -1 to the upper left. */
  urinal(x, y, face = -1, opt = {}) { return this.toilet('urinal', x, y + 85, { face, ...opt }); }
  /** A toilet riding a lift from (x, top) to (x2, top2). */
  lift(t, x, top, x2, top2, opt = {}) {
    const g = this.gadget({ t: 'mover', x, y: top + 14, x2, y2: top2 + 14 });
    return this.toilet(t, x, top, { ...opt, on: g });
  }
  /** A toilet on a rope of length `rope` below a hook. swing: how far to the side it starts (it swings for ever by itself). */
  hanging(t, x, hookY, rope, opt = {}) {
    const d = TOILETS[t];
    const { swing = 0, ...rest } = opt, l = rope + d.h / 2;
    return this.toilet(t, x + swing, hookY + Math.sqrt(l * l - swing * swing) + d.h / 2, { ...rest, hang: { x, y: hookY } });
  }

  /* ---- creatures, food */
  critter(t, x, base, opt = {}) {
    const d = CRITTERS[t], h = d.h || d.r * 2, y = (base ?? this.floor(x, d.w || d.r)) - h / 2;
    this.L.critters.push({ t, x, y, x2: opt.x2 ?? x, y2: opt.y2 ?? y, food: opt.food || null });
    return y - h / 2;
  }
  flyer(t, x, y, x2 = x, y2 = y, food = null) { this.L.critters.push({ t, x, y, x2, y2, food }); return this; }
  bubble(food, x, y) { return this.flyer('bubble', x, y, x, y, food); }
  snack(id, x, y) { this.L.food.push({ id, x, y }); return this; }

  /* ---- gadgets: give back their index */
  gadget(g) { this.L.gadgets.push(g); return this.L.gadgets.length - 1; }
  /** A bouncer by its middle. */
  pad(x, y, a = 0) { return this.gadget({ t: 'bouncer', x, y, a }); }
  /** A bouncer standing on the ground, tilted by a. */
  padOn(x, a = 0, base) {
    const w = 130, h = 30, half = Math.abs(Math.sin(a)) * w / 2 + Math.abs(Math.cos(a)) * h / 2;
    return this.pad(x, (base ?? this.floor(x, w * Math.abs(Math.cos(a)))) - half, a);
  }
  fan(x, y, a) { return this.gadget({ t: 'fan', x, y, a }); }
  fanOn(x, a, base) { return this.fan(x, (base ?? this.floor(x, 76)) - (Math.abs(Math.sin(2 * a)) > 0.1 ? 53 : 38), a); }
  pipe(x, y, a, x2, y2, a2) { return this.gadget({ t: 'pipe', x, y, a, x2, y2, a2 }); }
  spinner(x, y, speed = GADGETS.spinner.speed) { return this.gadget({ t: 'spinner', x, y, speed }); }
  beans(x, base) { const y = base ?? this.floor(x, 46); this.gadget({ t: 'beans', x, y: y - 31 }); return y - 62; }
  gate(x, y, a = 0) { return this.gadget({ t: 'gate', x, y, a }); }
  /** A lever standing on `base` that opens gate `gate` (an index). */
  lever(x, base, gate) { return this.gadget({ t: 'lever', x, y: (base ?? this.floor(x, 22)) - 38, gate }); }
  balloon(x, y, kind, index) { return this.gadget({ t: 'balloon', x, y, holds: { kind, index } }); }

  /* ================================================================ V2: buildings (CONTRACT.md 14.1) */
  /** Everything put while `make` runs belongs to one building: how much of it is down is counted, and bringing it down pays. */
  building(make) { this.g = this.groups = (this.groups ?? -1) + 1; const y = make(this); this.g = null; return y; }
  /** One floor of a building: uprights at the places `at` (from its middle), what stands between them, and a lid of planks or beams over it.
   *  up: 'pillar' (150 high), 'domino' (110), 'peg' (44); m: its material, or one for each upright; fill: [[x, material, shape], ...], piled where the x is the same;
   *  top: 'beam' (320), 'slab' (240), 'plank' (160), 'short'; tm: its material; tops: the middles of the lids. Returns the y of the new floor. */
  storey(x, base, { at = [-146, 0, 146], up = 'pillar', m = 'wood', fill = [], top = 'beam', tm = 'wood', tops = [0] } = {}) {
    const y = base ?? this.floor(x, 320), ms = [].concat(m), pile = {}; let t = y; at.forEach((d, i) => { t = this.put(ms[i % ms.length], up, x + d, y); });
    for (const [d, fm, fs = 'square'] of fill) pile[d] = this.put(fm, fs, x + d, pile[d] ?? y);
    for (const d of tops) { const e = this.put(tm, top, x + d, t); if (d === tops[tops.length - 1]) t = e; } return t;
  }
  /** The weak point: the one leg under an end, that everything stands on. The other end lies on a bracket on the wall (which never moves). Returns the y of the floor on them. */
  weak(x, base, { leg = 'glass', side = 1, w = 292, top = 'beam', tm = 'wood', s = 'pillar' } = {}) {
    const y = base ?? this.floor(x + side * w / 2, 30), t = this.put(leg, s, x + side * w / 2, y); this.fixed('hook', x - side * w / 2, t + 13); return this.put(tm, top, x, t);
  }

  /* ================================================================ V2: what is not poo */
  /** A thing standing on `base`; a: turned by so much (a quarter turn lies it down or stands it up). Gives back the y of its top; `last('thing')` is what to tie a rope to. */
  thing(id, x, base, { a = 0 } = {}) {
    const d = THINGS[id], w = d.r ? d.r * 2 : d.w, h = d.r ? d.r * 2 : d.h, c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a)), H = d.r ? h : w * n + h * c, y = base ?? this.floor(x, d.r ? 4 : w * c + h * n);
    this.L.things.push({ id, x: r1(x), y: r1(y - H / 2), a }); return y - H;
  }
  /** A reference to what was put last: 'block', 'thing', 'toilet', 'gadget'. */
  last(kind) { return [kind, this.L[kind + 's'].length - 1]; }
  /** The body itself. */
  at([kind, i]) { return this.L[kind + 's'][i]; }
  /** Half the height of it as it stands. */
  half([kind, i]) { const o = this.L[kind + 's'][i], d = kind === 'block' ? SHAPES[o.s] : kind === 'thing' ? THINGS[o.id] : kind === 'toilet' ? TOILETS[o.t] : GADGETS[o.t]; if (d.r) return d.r; const c = Math.abs(Math.cos(o.a || 0)), n = Math.abs(Math.sin(o.a || 0)); return (d.w * n + d.h * c) / 2; }

  /* ================================================================ V2: machines (CONTRACT.md 14.3) */
  /** A row of dominoes from x on, `n` of them, `gap` apart (55 to 70 always falls); dir -1: the row runs to the left. Gives back the x of the last. */
  dominoes(m, x, base, n, { gap = 60, dir = 1 } = {}) { const ms = [].concat(m); for (let i = 0; i < n; i++) this.put(ms[i % ms.length], 'domino', x + dir * i * gap, base); return x + dir * (n - 1) * gap; }
  /** A rail whose TOP runs from (x0, y0) to x1, `deg` down (never under 8; a poo needs 12, it rolls worse than a marble), or down to y1. Made of whole rails, the last pushed back over the one before (so at least 240 long). Gives back the y of its low end. */
  rail(x0, y0, x1, { deg = 8, y1 = -1e9 } = {}) {
    const run = Math.abs(x1 - x0), dir = Math.sign(x1 - x0), drop = Math.max(y1 - y0, run * Math.tan(Math.max(8, deg) * Math.PI / 180)), len = Math.hypot(run, drop), a = Math.atan2(drop, run) * dir, c = Math.cos(a), n = Math.sin(a);
    const list = Array(Math.floor(len / 480)).fill(480), rest = len - list.length * 480; if (rest > 240) list.push(240); if (rest > 1) list.push(240); let from = 0;
    list.forEach((l, i) => { if (i === list.length - 1) from = Math.max(0, len - l); const s = from + l / 2, px = x0 + dir * s * Math.cos(a), py = y0 + s * Math.abs(n); this.L.statics.push({ s: 'rail' + l, x: r1(px - 7 * n), y: r1(py + 7 * c), a }); from += l; });
    return y0 + drop;
  }
  /** A wall of posts from y0 down to y1 exactly (200 or more). */
  posts(x, y0, y1) { for (let y = y0; ; y += 200) { const last = y + 200 >= y1; this.fixed('post', x, last ? Math.max(y0, y1 - 200) + 100 : y + 100); if (last) return y0; } }
  /** A bracket on the wall by its middle: ropes hang from its foot. */
  hook(x, y) { this.fixed('hook', x, y); return [x, y + 13]; }
  /** Ties what `ref` names to a hook straight above it (or at hx). cut: a poo that crosses the rope cuts it. Gives back the index of the rope. */
  hang(ref, hookY, { cut = true, hx = null, dx = 0 } = {}) { const o = this.at(ref), h = this.half(ref), up = ref[0] === 'gadget' && o.t === 'bucket' ? 94 : h, [bx, by] = this.hook(hx ?? o.x + dx, hookY); return this.rope(ref, o.x + dx, o.y - up, null, bx, by, cut); }
  rope(a, ax, ay, b, bx, by, cut = true) { this.L.ropes.push({ a, ax, ay, b, bx, by, cut }); return this.L.ropes.length - 1; }
  /** One rope over two wheels, from the top of `a` to the top of `b`: as a sinks, b rises. wy, wy2: how high the wheels are. */
  pulley(a, b, wy, wy2 = wy) { const p = this.at(a), q = this.at(b), top = (r, o) => o.y - (r[0] === 'gadget' && o.t === 'bucket' ? 94 : this.half(r)); this.L.pulleys.push({ a, ax: p.x, ay: top(a, p), wx: p.x, wy, b, bx: q.x, by: top(b, q), wx2: q.x, wy2 }); return this.L.pulleys.length - 1; }
  /** A hinge to the world at (x, y). min, max: how far it turns. */
  pin(on, x, y, min, max) { this.L.pins.push({ on, x, y, ...(min == null ? {} : { min }), ...(max == null ? {} : { max }) }); return this.L.pins.length - 1; }
  /** What a trigger does. from: a gadget index; to: a gadget index, or a reference; does: 'open' | 'cut' | 'on' | 'off' | 'toggle' | 'fire'. */
  wire(from, to, does) { this.L.wires.push({ from, to: typeof to === 'number' ? ['gadget', to] : to, does }); return this; }
  /** A button lying on `base`. */
  button(x, base) { return this.gadget({ t: 'button', x, y: (base ?? this.floor(x, 90)) - 9, a: 0 }); }
  /** A button on a wall, by its middle; a: the way it faces (-PI / 2: to the left, at whoever shoots). */
  buttonAt(x, y, a) { return this.gadget({ t: 'button', x, y, a }); }
  /** A trapdoor with its top at y, from x (the hinge) to the right (side 1) or to the left (-1). */
  trapdoor(x, y, side = 1) { return this.gadget({ t: 'trapdoor', x: x + side * 100, y: y + 10, a: 0, face: side }); }
  /** A spring standing on `base`; dir: which way it flings (an angle of flight: -PI / 2 is up). */
  spring(x, base, { dir = null, power, delay, a = 0 } = {}) { return this.gadget({ t: 'spring', x, y: (base ?? this.floor(x, 90)) - 20, a, ...(dir == null ? {} : { dir }), ...(power ? { power } : {}), ...(delay ? { delay } : {}) }); }
  /** A belt with its top at y, by its middle. speed: negative carries to the left. on: false waits for a wire. */
  belt(x, y, { speed = 160, on = true, a = 0 } = {}) { return this.gadget({ t: 'belt', x, y: y + 13, a, speed, ...(on ? {} : { on: false }) }); }
  /** A funnel whose foot is at y. */
  funnel(x, y) { return this.gadget({ t: 'funnel', x, y: y - 65, a: 0 }); }
  /** A bucket standing on `base`; hang it with hang() or pulley(). */
  bucket(x, base) { return this.gadget({ t: 'bucket', x, y: (base ?? this.floor(x, 110)) - 50, a: 0 }); }

  /* ================================================================ V2: locks. A goal behind one takes more than one shot: first what opens it, then what goes in. */
  /** A bowl in a shaft under a trapdoor that a trigger opens: nothing gets in before that. at: how high the door is above the ground; id: what lies on it (or nothing: then a poo has to follow). Gives back the index of the door. */
  stash(x, { up = 330, id = null, t = 'toilet', base, left = 0 } = {}) {
    const g = base ?? this.floor(x, 170), y = g - up; this.toilet(t, x, g); const d = this.trapdoor(x - 100, y); if (id) this.thing(id, x - 16, y);
    this.posts(x - 116, y - left, g); this.posts(x + 116, y - 60, g); return d;
  }
  /** A bowl at the end of a rail, behind a gate and under a roof. The rail runs from (x0, y0) down to the gate at x. Gives back the index of the gate; `lift`: the gate hangs on a pulley instead of being wired. */
  sluice(x0, y0, x, { deg = 12, t = 'toilet' } = {}) {
    const y = this.rail(x0, y0, x + 16, { deg }), T = x + 104, g = this.floor(T, 170); this.toilet(t, T, g);
    this.fixed('shelf320', x + 180, y - 196); this.posts(T + 99, y - 182, g); this.posts(x + 2, y + 36, Math.max(g, y + 234)); return this.gate(x, y - 96);
  }
  /** A button on a post, facing the sling, under a hood: it takes a flat shot. Gives back the index of the button. */
  panel(x, y, { foot = y + 100, hood = 160, over = 74 } = {}) { this.posts(x + 23, y - over, Math.max(foot, y - over + 200)); this.shelf(x + 37 - hood / 2, y - over - 28, hood); return this.buttonAt(x, y, -Math.PI / 2); }
  /** A bowl in a shaft that is open above: only what comes down steeply gets in. up: how high the walls are; gap: how wide. */
  shaft(x, { up = 420, gap = 190, t = 'toilet', base, right = up } = {}) { const g = base ?? this.floor(x, 170); this.toilet(t, x, g); this.posts(x - gap / 2 - 14, g - up, g); this.posts(x + gap / 2 + 14, g - right, g); }

  /** For the solver: what this level promises. { perfect: false } | { machine: { first: [steps that show it was set off], sink: toilet, thing }, stages: [{ goal: toilet, done: ['gate' | 'door' | 'button' | 'rope' | 'lid' | 'flat' | 'on', index] }] } */
  proof(p) { this.L.proof = p; return this; }

  done() { return this.L; }
}
