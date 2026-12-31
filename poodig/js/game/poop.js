// Lumps in the air, and where they stick.
import { FIELD as F, MAT, HERO as H, POOP } from '../core/catalog.js';
const INTO = ['air', 'cake', 'cake', 'cake', 'cake', 'poop', 'nugget', 'sweet', 'crumb', 'wall'], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** he lets one go. false: there is no room at all behind him */
export function fire(w, h) {
  const g = w.grid, back = h.a + Math.PI, bx = Math.cos(back), by = Math.sin(back); let a = back + w.rng.range(-POOP.spread, POOP.spread);
  const c = w.nearestSeen(h.x, h.y, POOP.range + 20, back, POOP.assist); if (c) a = Math.atan2(c.y - h.y, c.x - h.x) + w.rng.range(-0.04, 0.04);
  const x = h.x + bx * (H.r - 4), y = h.y + by * (H.r - 4), tint = h.gut[0], l = { id: ++w.ids, k: h.k, x, y, px: x, py: y, vx: Math.cos(a) * POOP.speed, vy: Math.sin(a) * POOP.speed, tint, left: POOP.range, drift: false, seed: w.rng() };
  if (g.at(h.x + bx * (H.eat + 5), h.y + by * (H.eat + 5)) && !(c && w.near(c, h, 60)) && !stick(w, l, h.x + bx * (H.eat + 2), h.y + by * (H.eat + 2), true)) return false;
  h.gut.shift(); w.lumps.push(l); w.say({ type: 'poop', k: h.k, x, y, a, tint, left: h.gut.length }); return true;
}
/** fills the empty cells around a point. try: only look whether there is any room. -> did anything fit */
function stick(w, l, x, y, look = false) {
  const g = w.grid; let n = 0; g.disc(x, y, POOP.blob, (i, cx, cy, m) => { if (m || cy < F.air - 46) return; for (const h of w.heroes) if (h.state === 'up' && Math.hypot(cx - h.x, cy - h.y) < H.eat) return; n++; if (!look) g.set(i, MAT.POOP, l.tint); }); return n > 0;
}
export function stepLumps(w) {
  const g = w.grid, dt = w.dt, L = w.lumps;
  for (let q = L.length - 1; q >= 0; q--) {
    const l = L[q]; l.px = l.x; l.py = l.y; let done = false;
    for (let s = 0; s < 3 && !done; s++) {
      if (l.y < F.air && (l.drift || l.vy < 0)) l.vy += 1700 * dt / 3; const X = l.x + l.vx * dt / 3, Y = l.y + l.vy * dt / 3, m = g.at(X, Y), step = Math.hypot(X - l.x, Y - l.y);
      const c = w.creatures.find((o) => Math.hypot(o.x - X, o.y - Y) < o.r + POOP.r); if (c) { w.coat(c, l); done = true; break; }
      if (m) { done = true; stick(w, l, l.x, l.y); w.say({ type: 'lump', k: l.k, x: l.x, y: l.y, tint: l.tint, into: INTO[m], power: l.drift ? 0.25 : 0.4 + 0.6 * l.left / POOP.range }); break; }
      l.x = X; l.y = Y; l.left -= step;
      if (l.left <= 0 && !l.drift) {      // out of breath: it goes to the nearest thing it can stick to; in the open air it falls on the icing
        l.drift = true; l.left = 400; if (l.y < F.air) { l.vx *= 0.2; l.vy = 0; continue; } let best = 1e9, b = Math.PI / 2; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, d = g.reach(l.x, l.y, a, POOP.reach); if (d < best) { best = d; b = a; } } l.vx = Math.cos(b) * POOP.drift; l.vy = Math.sin(b) * POOP.drift;
      } else if (l.left <= 0) { done = true; stick(w, l, l.x, l.y); }
    }
    if (done) L.splice(q, 1);
  }
}
/** the creature nearest to x, y that can be seen from there. a, off: only those within `off` radians of that direction */
export function nearestSeen(w, x, y, most, a = null, off = 4) {
  let best = most, c = null; for (const o of w.creatures) { const d = Math.hypot(o.x - x, o.y - y); if (d < best && (a == null || Math.abs(wrap(Math.atan2(o.y - y, o.x - x) - a)) < off) && w.grid.clear(x, y, o.x, o.y, 4)) { best = d; c = o; } } return c;
}
