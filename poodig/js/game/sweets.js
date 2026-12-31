// The big hard sweets.   state: 'rest' | 'wobble' | 'fall'; on landing one is gone and its crumbs lie there.
import { MAT, SWEET as S, POINTS, tintOf } from '../core/catalog.js';
export function createSweet(w, p, i) { const s = { i: i + 1, x: p.x, y: p.y, px: p.x, py: p.y, r: S.r, state: 'rest', t: 0, vy: 0, y0: p.y, flat: [], tint: tintOf(w.cake.flavour, 5), cells: 0, left: 0, k: -1 }; w.grid.disc(s.x, s.y, s.r, (k) => { w.grid.set(k, MAT.SWEET, s.tint, s.i); s.cells++; }); s.left = s.cells; return s; }
/** the share of the strip right below it that is filled */
export function under(g, s, deep = S.deep) { let n = 0, f = 0; for (let x = -S.wide + 3; x < S.wide; x += 6) for (let r = 0; r < deep; r++) { n++; if (g.at(s.x + x, s.y + s.r + 3 + r * 6)) f++; } return f / n; }
const lift = (w, s) => w.grid.disc(s.x, s.y, s.r + 4, (k) => { if (w.grid.own[k] === s.i) w.grid.set(k, 0); });
/** to crumbs where it is */
export function crumble(w, s) { lift(w, s); w.sweets.splice(w.sweets.indexOf(s), 1); w.grid.disc(s.x, s.y, s.r * 0.92, (k, x, y, m) => { if (m) return; for (const h of w.heroes) if (h.state === 'up' && Math.hypot(x - h.x, y - h.y) < h.r) return; w.grid.set(k, MAT.CRUMB, s.tint); }); }
export function stepSweets(w) {
  const g = w.grid, dt = w.dt;
  for (const s of w.sweets.slice()) {
    s.px = s.x; s.py = s.y;
    if (s.state === 'rest') { if ((w.tick + s.i) % 3 === 0 && under(g, s) < S.least) { s.state = 'wobble'; s.t = S.wobble; s.k = w.nearestHero(s.x, s.y); w.say({ type: 'wobble', i: s.i, k: s.k, x: s.x, y: s.y, t: S.wobble, power: 0.5 }); } continue; }
    if (s.state === 'wobble') { if (under(g, s) > S.firm) { s.state = 'rest'; w.say({ type: 'settle', i: s.i, x: s.x, y: s.y }); } else if ((s.t -= dt) <= 0) { s.state = 'fall'; s.vy = 60; s.y0 = s.y; lift(w, s); w.say({ type: 'fall', i: s.i, k: s.k, x: s.x, y: s.y, power: 0.6 }); } continue; }
    s.vy = Math.min(S.top, s.vy + S.pull * dt); let y = s.y + s.vy * dt, down = false; while (s.y < y) { if (under(g, s, 1) >= S.least) { down = true; break; } s.y = Math.min(y, s.y + 3); g.disc(s.x, s.y, s.r - 2, (k, cx, cy, m) => { if (m === MAT.NUGGET) w.nibbled(g.own[k], null, true); if (m && m !== MAT.SWEET) g.set(k, 0); }); }
    const hit = (o, k) => o.y > s.y - 14 && Math.hypot(o.x - s.x, o.y - s.y) < s.r + o.r * k;
    for (const c of w.creatures.slice()) if (hit(c, S.reach[0])) { s.flat.push(c.kind); w.remove(c); w.say({ type: 'flat', c: c.id, kind: c.kind, i: s.i, x: c.x, y: c.y, count: s.flat.length, power: Math.min(1, 0.5 + 0.2 * s.flat.length) }); const h = w.heroes[s.k]; if (h) h.stats.flat++; w.fell('flat', c); }
    for (const h of w.heroes) if (h.state === 'up' && h.safe <= 0 && hit(h, S.reach[1])) w.hurt(h, 'sweet', s);
    if (down) { const n = s.flat.length, pts = POINTS.flat[Math.min(3, n)], drop = s.y - s.y0; if (pts && w.heroes[s.k]) w.earn(w.heroes[s.k], pts); crumble(w, s); w.say({ type: 'land', i: s.i, k: s.k, x: s.x, y: s.y + s.r, n, heroes: s.squashed || 0, pts, drop, power: Math.min(1, 0.3 + drop / 900 + 0.25 * n) }); }
  }
}
