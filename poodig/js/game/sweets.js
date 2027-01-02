// Everything that drops.   state: 'rest' | 'wobble' | 'fall', and for some of them afterwards 'roll' | 'hop' | 'fuse'. All of them wait in the cake as cells of their own and come down when the cake below is eaten.
//   boil    flattens whoever is under it and breaks into crumbs          roller  lands and rolls on along the tunnel, away from whoever let it down
//   mallow  floats down, takes along whom it touches, never hurts a hero   jelly   lands, bounces once to the side, lands again
//   toffee  stays where it lands, sticky and in the way                  popper  lands, fizzes for a moment and bursts: a round hole, and everybody near is spattered
//   glass   breaks into a slippery patch                                 bead    four on a string, one after another
//   nug     a nugget somebody carried here and let go (js/game/extras.js)
// Landings on the way (before the last one) say 'thud'; the last one says 'land' ('burst' for a popper) and the thing is gone.
import { FIELD as F, MAT, SWEET as S, DROPS, POINTS, TINT, SLICK, tintOf } from '../core/catalog.js';
const TAR = new Set([MAT.SWEET]);
export function createSweet(w, p, i) { const type = p.type || 'boil', D = DROPS[type], s = { i: i + 1, type, D, chain: p.chain || 0, x: p.x, y: p.y, px: p.x, py: p.y, r: D.r, state: 'rest', t: 0, vy: 0, vx: 0, y0: p.y, flat: [], caught: [], tint: type === 'boil' ? tintOf(w.cake.flavour, 5) : TINT[type] || p.tint || TINT.biscuit, cells: 0, left: 0, k: -1, thuds: 0 }; if (type !== 'nug') w.grid.disc(s.x, s.y, s.r, (k) => { w.grid.set(k, MAT.SWEET, s.tint, s.i); s.cells++; }); s.left = s.cells; return s; }
/** the share of the strip right below it that is filled */
export function under(g, s, deep = S.deep) { const wide = s.r * 0.8; let n = 0, f = 0; for (let x = -wide + 3; x < wide; x += 6) for (let r = 0; r < deep; r++) { n++; if (g.at(s.x + x, s.y + s.r + 3 + r * 6)) f++; } return f / n; }
const lift = (w, s) => w.grid.disc(s.x, s.y, s.r + 4, (k) => { if (w.grid.own[k] === s.i) w.grid.set(k, 0); });
const clearOf = (w, x, y, r = 0) => w.heroes.every((h) => h.state !== 'up' || Math.hypot(x - h.x, y - h.y) >= h.r + r);
/** out of the cake, nothing left of it */
export function drop(w, s) { lift(w, s); const i = w.sweets.indexOf(s); if (i >= 0) w.sweets.splice(i, 1); }
/** to crumbs where it is */
export function crumble(w, s) { drop(w, s); if (s.type === 'glass') return; w.grid.disc(s.x, s.y, s.r * 0.92, (k, x, y, m) => { if (!m && clearOf(w, x, y)) w.grid.set(k, MAT.CRUMB, s.tint); }); }
function flatten(w, s, c) { s.flat.push(c.kind); w.remove(c); w.say({ type: 'flat', c: c.id, kind: c.kind, i: s.i, x: c.x, y: c.y, count: s.flat.length, stay: s.state !== 'fall' || s.D.roll > 0, power: Math.min(1, 0.5 + 0.2 * s.flat.length) }); const h = w.heroes[s.k]; if (h) h.stats.flat++; w.fell('flat', c); }
/** the last landing: the points, and what is left of it */
function done(w, s) {
  const n = s.flat.length, pts = POINTS.flat[Math.min(3, n)], fell = Math.max(0, s.y - s.y0), g = w.grid, e = { type: 'land', i: s.i, k: s.k, what: s.type, tint: s.tint, x: s.x, y: s.y + s.r, n, heroes: s.squashed || 0, pts, drop: fell, power: Math.min(1, (s.type === 'boil' ? 0.3 : 0.15) + fell / 900 + 0.25 * n) }; if (pts && w.heroes[s.k]) w.earn(w.heroes[s.k], pts);
  if (s.type === 'toffee') { drop(w, s); g.disc(s.x, s.y, s.r + 1, (k, x, y, m) => { if (!TAR.has(m) && clearOf(w, x, y)) g.set(k, MAT.TOFFEE, TINT.toffee); }); } else crumble(w, s);
  if (s.type === 'glass') { w.slicks.push({ id: ++w.ids, x: s.x, y: s.y + s.r - 8, r: SLICK.r, t: SLICK.secs }); w.say({ type: 'slick', x: s.x, y: s.y + s.r, power: 0.7 }); } w.say(e);
}
function burst(w, s) {
  const g = w.grid, D = s.D; drop(w, s); const nug = new Set(); g.disc(s.x, s.y, D.clear, (k, x, y, m) => { if (!m || m === MAT.SWEET || y < F.air - 40) return; if (m === MAT.NUGGET) { nug.add(g.own[k]); return; } g.set(k, 0); }); for (const id of nug) w.nibbled(id, null, true);
  for (const c of w.creatures.slice()) { const d = Math.hypot(c.x - s.x, c.y - s.y); if (d < 46) flatten(w, s, c); else if (d < D.hits) w.coat(c, { k: Math.max(0, s.k), tint: s.tint, vx: c.x - s.x, vy: c.y - s.y, big: true }, 2); } const n = s.flat.length, pts = POINTS.flat[Math.min(3, n)]; if (pts && w.heroes[s.k]) w.earn(w.heroes[s.k], pts);
  for (const h of w.heroes) if (h.state === 'up' && Math.hypot(h.x - s.x, h.y - s.y) < D.hurts) w.hurt(h, 'sweet', s); w.say({ type: 'burst', i: s.i, k: s.k, tint: s.tint, x: s.x, y: s.y, r: D.clear, n, pts, heroes: s.squashed || 0, power: 1 });
}
/** which way is away from him: 1 or -1; the other way if that is shut */
function away(w, s) { const h = w.heroes[w.nearestHero(s.x, s.y)], d = h && h.state === 'up' ? (h.x > s.x ? -1 : 1) : 1, room = (q) => w.grid.reach(s.x, s.y, q > 0 ? 0 : Math.PI, 200, s.r - 8); return room(d) < 40 && room(-d) > 60 ? -d : d; }
function landed(w, s) {
  const thud = (power) => w.say({ type: 'thud', i: s.i, k: s.k, what: s.type, tint: s.tint, x: s.x, y: s.y + s.r, n: s.flat.length, power });
  if (s.type === 'roller') { if (!s.dir) { s.dir = away(w, s); s.t = s.D.secs; } else if (s.t <= 0) return done(w, s); s.state = 'roll'; s.vy = 0; return thud(0.5); }
  if (s.type === 'jelly' && !s.thuds++) { const d = away(w, s); s.state = 'hop'; s.vx = s.D.hop[0] * d; s.vy = s.D.hop[1]; s.t = 1.4; return thud(0.6); }
  if (s.type === 'popper') { s.state = 'fuse'; s.t = s.D.fuse; thud(0.4); w.say({ type: 'fuse', i: s.i, x: s.x, y: s.y, t: s.t, power: 0.6 }); return; }
  if (s.type === 'mallow') for (const c of s.caught) if (!c.gone) flatten(w, s, c); done(w, s);
}
/** it makes its way: whatever it passes is pressed out of the way */
const plough = (w, s) => w.grid.disc(s.x, s.y, s.r - 2, (k, cx, cy, m) => { if (m === MAT.NUGGET) w.nibbled(w.grid.own[k], null, true); if (m && m !== MAT.SWEET) w.grid.set(k, 0); });
export function stepSweets(w) {
  const g = w.grid, dt = w.dt;
  for (const s of w.sweets.slice()) {
    s.px = s.x; s.py = s.y; const D = s.D;
    if (s.state === 'rest') { if ((w.tick + s.i) % 3 === 0 && under(g, s) < S.least) { s.state = 'wobble'; s.t = s.quick ? D.quick : S.wobble; s.k = s.quick ? s.k : w.nearestHero(s.x, s.y); w.say({ type: 'wobble', i: s.i, k: s.k, what: s.type, x: s.x, y: s.y, t: s.t, power: s.quick ? 0.2 : 0.5 }); } continue; }
    if (s.state === 'wobble') { if (under(g, s) > S.firm) { s.state = 'rest'; w.say({ type: 'settle', i: s.i, x: s.x, y: s.y }); } else if ((s.t -= dt) <= 0) { s.state = 'fall'; s.vy = 60; s.y0 = s.y; lift(w, s); for (const o of w.sweets) if (s.chain && o.chain === s.chain) { o.quick = true; o.k = s.k; } w.say({ type: 'fall', i: s.i, k: s.k, what: s.type, x: s.x, y: s.y, power: 0.6 }); } continue; }
    if (s.state === 'fuse') { if ((s.t -= dt) <= 0) burst(w, s); continue; }
    let down = false;
    if (s.state === 'roll') {
      s.t -= dt; const wall = g.ahead(s.x, s.y, s.dir, 0, s.r - 3); let full = 0; for (let m = 1; m < g.front.length; m++) if (m !== MAT.CRUMB && m !== MAT.NUGGET && m !== MAT.GOO) full += g.front[m]; void wall; s.x += s.dir * D.roll * dt; plough(w, s); hits(w, s);
      if (full > 0.4 || s.t <= 0 || s.x < s.r || s.x > F.W - s.r) { s.x = Math.max(s.r, Math.min(F.W - s.r, s.x)); done(w, s); } else if (under(g, s, 1) < S.least) { s.state = 'fall'; s.vy = 40; } continue;
    }
    if (s.state === 'hop') { s.t -= dt; s.vy += 1500 * dt; s.x = Math.max(s.r, Math.min(F.W - s.r, s.x + s.vx * dt)); s.y = Math.max(40, Math.min(F.H - s.r, s.y + s.vy * dt)); plough(w, s); if (s.vy > 0) hits(w, s); if ((s.vy > 0 && under(g, s, 1) >= S.least) || s.t <= 0) { s.state = 'fall'; down = true; } if (!down) continue; }
    else { s.vy = Math.min(D.top || S.top, s.vy + (D.pull || S.pull) * dt); const y = s.y + s.vy * dt; while (s.y < y) { if (under(g, s, 1) >= S.least) { down = true; break; } s.y = Math.min(y, s.y + 3); plough(w, s); } hits(w, s); }
    if (down) landed(w, s);
  }
}
/** whom it touches */
function hits(w, s) {
  const on = (o, k) => (s.state === 'fall' ? o.y > s.y - 14 : true) && Math.hypot(o.x - s.x, o.y - s.y) < s.r + o.r * k;
  if (s.type === 'mallow') { for (const c of w.creatures) { if (!s.caught.includes(c) && on(c, 0.8)) { s.caught.push(c); w.say({ type: 'stuck', c: c.id, kind: c.kind, x: c.x, y: c.y, to: 'mallow' }); } if (s.caught.includes(c)) { c.carried = 2; c.x += (Math.max(c.r, Math.min(F.W - c.r, s.x + (c.id % 3 - 1) * 9)) - c.x) * 0.2; c.y = Math.min(F.H - c.r, Math.max(c.y, s.y + s.r * 0.55)); } } return; }
  for (const c of w.creatures.slice()) if (on(c, S.reach[0])) flatten(w, s, c);
  for (const h of w.heroes) if (h.state === 'up' && h.safe <= 0 && s.mine !== h.k && on(h, S.reach[1])) w.hurt(h, 'sweet', s);
}
