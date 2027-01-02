// The park that does not move: what stands where, what a poop or a pigeon meets there, and where a pigeon can sit. Made once from a world's `places` (js/core/worlds.js).
//   thing = { id, kind, x, flip, color, more, shapes, perches, cups }
//   shape = { t: thing, x0, x1, y0, y1 } or a circle { t, x, y, r }, with roof (a pigeon bumps into it; it covers what is under it), special (its name in
//           catalog.SPECIALS), name (what a card may call it), owner (a person, set by people.js)

const B = (x0, x1, y0, y1, more) => ({ x0, x1, y0, y1, ...more }), O = (x, y, r, more) => ({ x, y, r, ...more }), ROOF = { roof: true }, NONE = () => ({ shapes: [] });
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
  /* Tokyo. Houses are only behind people: what juts out over the path is what a pigeon meets */
  towera: NONE, towerb: NONE, vend: NONE, flag: NONE, konbini: () => ({ shapes: [B(-270, 270, 300, 340, ROOF)] }), noodle: () => ({ shapes: [B(-236, 236, 286, 330, ROOF)] }),
  pole: () => ({ shapes: [], perches: [{ x: 0, y: 580 }] }), signal: () => ({ shapes: [], perches: [{ x: 0, y: 404 }] }), torii: () => ({ shapes: [B(-236, 236, 392, 446, ROOF)] }), rail: () => ({ shapes: [B(-300, 300, 250, 300, ROOF)] }),
  cat: () => ({ shapes: [O(0, 236, 48, { special: 'cat', name: 'cat' }), O(0, 150, 64, { special: 'cat', name: 'cat' }), B(-84, 84, 0, 92)] }),
  /* the mountain village */
  chalet: NONE, church: NONE, pine: (o) => ({ shapes: [O(0, 190 * (o.k || 1), 100 * (o.k || 1), ROOF), O(0, 330 * (o.k || 1), 84 * (o.k || 1), ROOF), O(0, 450 * (o.k || 1), 50 * (o.k || 1), ROOF)] }), goat: () => ({ shapes: [B(-56, 62, 34, 96, { special: 'goat' })] }),
  fence: () => ({ shapes: [B(-190, 190, 54, 70)] }), rock: () => ({ shapes: [B(-96, 96, 0, 84)] }), trough: () => ({ shapes: [B(-116, 116, 0, 62)] }), station: () => ({ shapes: [B(-220, 220, 322, 366, ROOF)] }), pylon: () => ({ shapes: [], perches: [{ x: 0, y: 640 }] }),
  snowman: () => ({ shapes: [O(0, 128, 30, { special: 'snowman', name: 'snowman' }), O(0, 52, 50, { special: 'snowman', name: 'snowman' })] }),
  /* Park Slope */
  brown: NONE, grandarch: NONE, pond: NONE, hydrant: () => ({ shapes: [B(-24, 24, 0, 66)] }), subway: () => ({ shapes: [B(-130, 130, 0, 92)] }), bodega: () => ({ shapes: [B(-246, 246, 292, 338, ROOF)] }),
  cart: () => ({ shapes: [B(-124, 124, 262, 304, ROOF), B(-104, 104, 30, 112)] }), picnic: () => ({ shapes: [B(-120, 120, 0, 12)] }),
  /* the suburbs */
  rancho: NONE, colonial: NONE, sprinkler: NONE, flamingo: NONE, letter: () => ({ shapes: [B(-24, 24, 70, 112)] }), picket: () => ({ shapes: [B(-196, 196, 0, 78)] }), hoop: () => ({ shapes: [], perches: [{ x: 0, y: 430 }] }),
  grill: () => ({ shapes: [B(-54, 54, 78, 146, { special: 'grill', name: 'grill' }), B(-60, 60, 0, 78)] }), pool: () => ({ shapes: [B(-236, 236, 84, 104, { special: 'pool', name: 'pool' }), B(-270, 270, 0, 84)] }),
  gnome: () => ({ shapes: [O(0, 84, 24, { special: 'gnome', name: 'gnome' }), B(-28, 28, 0, 64, { special: 'gnome', name: 'gnome' })] }),
  cake: () => ({ shapes: [B(-46, 46, 90, 222, { special: 'cake', name: 'cake' }), B(-100, 100, 74, 92)] }),
};
const BIN = 400;

export function createPark(W) {
  const things = [], shapes = [], roofs = [], perches = [], bins = Array.from({ length: Math.ceil(W.w / BIN) + 1 }, () => []);
  for (const [kind, x, more = {}] of W.places) {
    const k = KIND[kind](more), s = more.flip ? -1 : 1, t = { id: things.length, kind, x, y: W.at(x), flip: !!more.flip, color: more.color || null, more, shapes: [], cups: [] }; things.push(t);
    const put = (q) => { const c = { roof: false, special: '', name: '', owner: -1, ...q, t }; if (c.r) { c.y += t.y; c.x = x + s * q.x; c.lo = c.x - c.r; c.hi = c.x + c.r; } else { c.y0 += t.y; c.y1 += t.y; c.x0 = x + (s < 0 ? -q.x1 : q.x0); c.x1 = x + (s < 0 ? -q.x0 : q.x1); c.lo = c.x0; c.hi = c.x1; } t.shapes.push(c); shapes.push(c); if (c.roof) roofs.push(c); return c; };
    // the cups come first: a poop meets them before it meets the table
    if (k.cups) k.cups.forEach((n, i) => { if (n) t.cups.push(put(O((i ? 1 : -1) * 34, 104, 15, { special: 'coffee' }))); else t.cups.push(null); });
    k.shapes.forEach(put); for (const p of k.perches || []) perches.push({ x: x + s * p.x, y: p.y + t.y, berries: !!p.berries, t });
  }
  for (const c of shapes) for (let i = Math.max(0, Math.floor((c.lo - 30) / BIN)); i <= Math.min(bins.length - 1, Math.floor((c.hi + 30) / BIN)); i++) bins[i].push(c);
  return { things, shapes, roofs, perches, mover: W.mover ? createMover(W.mover) : null, near: (x) => bins[Math.max(0, Math.min(bins.length - 1, Math.floor(x / BIN)))] };
}
/** the one thing in a world that goes to and fro: a train, a cable car, a swan boat, a mower. Its shape goes with it; `vx`, `vy` are its speed just now */
function createMover(m) {
  const t = { id: -7, kind: m.kind, x: m.x0, y: m.y0 }, l = Math.hypot(m.x1 - m.x0, m.y1 - m.y0), q = { ...m, t, l, u: 0, way: 1, wait: m.rest, x: m.x0, y: m.y0, vx: 0, vy: 0, shape: { roof: false, special: m.special, name: m.name || '', owner: -1, t, rides: true } };
  q.step = (dt) => { if (dt) { if (q.wait > 0) { q.wait -= dt; q.vx = q.vy = 0; } else { q.u += q.way * m.v * dt / l; q.vx = q.way * m.v * (m.x1 - m.x0) / l; q.vy = q.way * m.v * (m.y1 - m.y0) / l; if (q.u >= 1 || q.u <= 0) { q.u = q.u >= 1 ? 1 : 0; q.way = -q.way; q.wait = m.rest; } } } q.x = m.x0 + (m.x1 - m.x0) * q.u; q.y = m.y0 + (m.y1 - m.y0) * q.u; const c = q.shape; c.x0 = c.lo = q.x - m.half; c.x1 = c.hi = q.x + m.half; c.y0 = q.y; c.y1 = q.y + m.h; };
  q.step(0); return q;
}
/** how far a point is from a shape (0 inside it) */
export function gap(c, x, y) { if (c.r) return Math.max(0, Math.hypot(x - c.x, y - c.y) - c.r); const dx = x < c.x0 ? c.x0 - x : x > c.x1 ? x - c.x1 : 0, dy = y < c.y0 ? c.y0 - y : y > c.y1 ? y - c.y1 : 0; return Math.hypot(dx, dy); }
/** is somebody at x, whose head is at y, covered from above? */
export function covered(park, x, y) { for (const c of park.roofs) if (x > c.lo && x < c.hi && (c.r ? c.y : c.y0) > y) return true; return false; }
