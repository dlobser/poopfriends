// The level builder: structures are put together from the ground up, so everything rests where it is put.
// Every "put" takes the x of its middle and the y it stands on (left out: the ground there) and gives back the y of its top.
import { SHAPES, STATICS, TOILETS, CRITTERS, GADGETS } from '../core/catalog.js';
import { floorY } from './geom.js';

const UP = Math.PI / 2;
const r1 = (n) => Math.round(n * 10) / 10;

export class Builder {
  constructor({ ground, lumps = [], holes = [], ...rest }) {
    this.L = { ...rest, ground, lumps, holes, sling: null, queue: rest.queue || [], blocks: [], statics: [], toilets: [], critters: [], food: [], gadgets: [], rolls: rest.rolls || [2000, 6000, 10000] };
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
    this.L.blocks.push({ m, s, x: r1(x), y: r1(y - h / 2), a: up ? UP : 0 });
    return y - h;
  }
  index() { return this.L.blocks.length - 1; }
  /** A block that is nailed: it does not move until something strong knocks it off, or one of `on` (indices) goes, or (without `on`) the ground under it. Gives back { y: its top, i: its index }. */
  nail(m, s, x, base, on = null, opt) { const y = this.put(m, s, x, base, opt), i = this.index(), o = this.L.blocks[i]; o.nail = true; o.on = on; return { y, i }; }
  /** Something on a rope of `rope` under a hook under nailed block `of`. */
  hook(m, s, x, y, rope, of) { const d = SHAPES[s], h = d.h || d.r * 2; this.put(m, s, x, y + rope + h); return this.gadget({ t: 'balloon', x, y, of, holds: { kind: 'block', index: this.index() } }); }
  /** Something on a balloon; (x, y) is the balloon. */
  float(m, s, x, y, rope = 90) { const d = SHAPES[s], h = d.h || d.r * 2; this.put(m, s, x, y + rope + h); return this.balloon(x, y, 'block', this.index()); }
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

  done() { return this.L; }
}
