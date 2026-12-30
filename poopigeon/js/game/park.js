// The park that does not move: what stands where, what a poop or a pigeon meets there, and where a pigeon can sit. Made once from catalog.PLACES.
//   thing = { id, kind, x, flip, color, more, shapes, perches, cups }
//   shape = { t: thing, x0, x1, y0, y1 } or a circle { t, x, y, r }, with roof (a pigeon bumps into it; it covers what is under it), special (its name in
//           catalog.SPECIALS), name (what a card may call it), owner (a person, set by people.js)
import { PLACES, WORLD } from '../core/catalog.js';

const B = (x0, x1, y0, y1, more) => ({ x0, x1, y0, y1, ...more }), O = (x, y, r, more) => ({ x, y, r, ...more }), ROOF = { roof: true };
/* round a thing's own middle, on the ground */
const KIND = {
  endtree: () => ({ shapes: [O(0, 760, 250, ROOF), O(0, 1080, 230, ROOF), O(0, 1380, 180, ROOF)] }),
  // a berry tree: the branch sticks out to `side`
  tree: (o) => ({ shapes: [O(-60, 740, 180, ROOF), O(75, 790, 185, ROOF), O(0, 900, 165, ROOF)], perches: [{ x: 330 * o.side, y: 540, berries: true }] }),
  lamp: () => ({ shapes: [], perches: [{ x: 0, y: 452 }] }),
  bin: () => ({ shapes: [B(-34, 34, 0, 88)] }), bush: () => ({ shapes: [B(-90, 90, 0, 74)] }),
  bench: () => ({ shapes: [B(-105, 105, 36, 54)] }),
  shelter: () => ({ shapes: [B(-215, 215, 268, 296, ROOF)] }),
  cafe: () => ({ shapes: [B(-250, 250, 326, 372, ROOF)] }),
  table: (o) => ({ shapes: [B(-62, 62, 78, 90), ...(o.parasol ? [B(-165, 165, 272, 318, ROOF)] : [])], cups: o.cups }),
  fountain: () => ({ shapes: [B(-185, 185, 0, 72), B(-62, 62, 150, 172), B(-16, 16, 72, 236)] }),
  statue: () => ({ shapes: [B(-92, 92, 0, 210), B(-44, 44, 210, 372), O(0, 408, 40, { special: 'general', name: 'general' })] }),
  stall: () => ({ shapes: [B(-190, 190, 246, 304, ROOF), B(-165, 165, 58, 96)] }),
  bandstand: () => ({ shapes: [B(-330, 330, 440, 500, ROOF), O(0, 520, 90, ROOF), B(-320, 320, 0, 52)] }),
  car: () => ({ shapes: [B(70, 132, 96, 146, { special: 'windscreen' }), B(-108, 82, 92, 160), B(-196, 196, 22, 98)] }),
  open: () => ({ shapes: [B(-104, 58, 84, 122, { special: 'convertible' }), B(-196, 196, 22, 98)] }),
  arch: () => ({ shapes: [B(-150, 150, 372, 424, ROOF)] }),
  cake: () => ({ shapes: [B(-46, 46, 90, 222, { special: 'cake', name: 'cake' }), B(-100, 100, 74, 92)] }),
};
const BIN = 400;

export function createPark() {
  const things = [], shapes = [], roofs = [], perches = [], bins = Array.from({ length: Math.ceil(WORLD.w / BIN) + 1 }, () => []);
  for (const [kind, x, more = {}] of PLACES) {
    const k = KIND[kind](more), s = more.flip ? -1 : 1, t = { id: things.length, kind, x, flip: !!more.flip, color: more.color || null, more, shapes: [], cups: [] }; things.push(t);
    const put = (q) => { const c = { roof: false, special: '', name: '', owner: -1, ...q, t }; if (c.r) { c.x = x + s * q.x; c.lo = c.x - c.r; c.hi = c.x + c.r; } else { c.x0 = x + (s < 0 ? -q.x1 : q.x0); c.x1 = x + (s < 0 ? -q.x0 : q.x1); c.lo = c.x0; c.hi = c.x1; } t.shapes.push(c); shapes.push(c); if (c.roof) roofs.push(c); return c; };
    // the cups come first: a poop meets them before it meets the table
    if (k.cups) k.cups.forEach((n, i) => { if (n) t.cups.push(put(O((i ? 1 : -1) * 34, 104, 15, { special: 'coffee' }))); else t.cups.push(null); });
    k.shapes.forEach(put); for (const p of k.perches || []) perches.push({ x: x + s * p.x, y: p.y, berries: !!p.berries, t });
  }
  for (const c of shapes) for (let i = Math.max(0, Math.floor((c.lo - 30) / BIN)); i <= Math.min(bins.length - 1, Math.floor((c.hi + 30) / BIN)); i++) bins[i].push(c);
  return { things, shapes, roofs, perches, near: (x) => bins[Math.max(0, Math.min(bins.length - 1, Math.floor(x / BIN)))] };
}
/** how far a point is from a shape (0 inside it) */
export function gap(c, x, y) { if (c.r) return Math.max(0, Math.hypot(x - c.x, y - c.y) - c.r); const dx = x < c.x0 ? c.x0 - x : x > c.x1 ? x - c.x1 : 0, dy = y < c.y0 ? c.y0 - y : y > c.y1 ? y - c.y1 : 0; return Math.hypot(dx, dy); }
/** is somebody at x, whose head is at y, covered from above? */
export function covered(park, x, y) { for (const c of park.roofs) if (x > c.lo && x < c.hi && (c.r ? c.y : c.y0) > y) return true; return false; }
