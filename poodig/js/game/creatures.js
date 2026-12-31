// The creatures: waiting, coming after him, fizzing, being covered and set.   state: 'wait' | 'go' | 'warn' | 'fizz'
import { FIELD as F, MAT, KINDS, COAT, NUGGET, FIZZ, RISE, HERO as H, POINTS } from '../core/catalog.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), out = [0, 0];
export function createCreature(w, p, i, wait) {
  const K = KINDS[p.kind]; return { id: ++w.ids, kind: p.kind, r: K.r, x: p.x, y: p.y, px: p.x, py: p.y, a: p.a, vx: 0, vy: 0, state: 'wait', t: wait, taste: i % 2, coat: 0, tints: [], hold: 0, shedT: 0, grace: 0, chewing: 0, chew: 0, cool: 1, fa: 0, len: 0, washed: [], speed: 0 };
}
const harmless = (c) => c.coat > 0 || c.grace > 0 || c.state === 'wait';
/** a lump has hit it */
export function coat(w, c, l) {
  if (c.state === 'warn' || c.state === 'fizz') { if (c.state === 'fizz') w.say({ type: 'fizzEnd', c: c.id, x: c.x, y: c.y }); c.state = 'go'; c.cool = FIZZ.wait * 0.6; } else if (c.state === 'wait') { c.state = 'go'; w.say({ type: 'wake', c: c.id, kind: c.kind, x: c.x, y: c.y }); }
  c.coat++; c.tints.push(l.tint); c.hold = COAT.hold; c.shedT = COAT.shed; c.grace = 0; const s = Math.hypot(l.vx, l.vy) || 1; w.say({ type: 'coat', c: c.id, k: l.k, kind: c.kind, x: c.x, y: c.y, dx: l.vx / s, dy: l.vy / s, step: c.coat, tint: l.tint, power: c.coat / COAT.steps }); if (c.coat >= COAT.steps) setHard(w, c, l.k);
}
function setHard(w, c, k) {
  const g = w.grid, h = w.heroes[k], band = Math.max(0, w.bandAt(c.y) - 1), pts = POINTS.set[band], n = { id: 100 + (w.nid = (w.nid + 1) % 60000), kind: c.kind, x: c.x, y: c.y, a: c.a, r: NUGGET.r, tints: c.tints.slice(), cells: 0, left: 0, k };
  g.disc(c.x, c.y, NUGGET.r, (i, x, y, m) => { if (m === MAT.SWEET) return; for (const q of w.heroes) if (q.state === 'up' && Math.hypot(x - q.x, y - q.y) < H.r - 2) return; g.set(i, MAT.NUGGET, c.tints[3], n.id); n.cells++; }); n.left = n.cells;
  w.remove(c); w.nuggets.push(n); if (h) { h.stats.set++; w.earn(h, pts); } w.say({ type: 'set', c: c.id, i: n.id, k, kind: c.kind, x: c.x, y: c.y, band, pts, power: 0.6 + 0.1 * band }); w.fell('set', c);
}
export function stepCreatures(w) {
  const g = w.grid, dt = w.dt, up = w.heroes.filter((h) => h.state === 'up'), only = w.creatures.length === 1;
  for (const c of w.creatures.slice()) {
    if (c.gone) continue; const K = KINDS[c.kind]; c.px = c.x; c.py = c.y; if (c.grace > 0) c.grace -= dt; if (c.cool > 0) c.cool -= dt; c.chewing = 0;
    if (c.state === 'wait') { if ((c.t -= dt) <= 0) { c.state = 'go'; w.say({ type: 'wake', c: c.id, kind: c.kind, x: c.x, y: c.y }); } continue; }
    if (c.coat && (c.shedT -= dt) <= 0) { c.coat--; c.tints.pop(); c.shedT = COAT.shed; if (!c.coat) c.grace = COAT.grace; w.say({ type: 'shed', c: c.id, kind: c.kind, x: c.x, y: c.y, step: c.coat, power: (c.coat + 1) / COAT.steps }); }
    if (c.hold > 0) { c.hold -= dt; c.vx = c.vy = c.speed = 0; continue; }
    if (c.state === 'warn') { c.vx = c.vy = c.speed = 0; if ((c.t -= dt) <= 0) { c.state = 'fizz'; c.t = FIZZ.spray; c.len = 0; c.washed.length = 0; w.say({ type: 'fizz', c: c.id, x: c.x, y: c.y, a: c.fa, len: g.reach(c.x, c.y, c.fa, FIZZ.range, 6), power: 0.8 }); } continue; }
    if (c.state === 'fizz') { c.len = Math.min(c.len + FIZZ.grow * dt, g.reach(c.x, c.y, c.fa, FIZZ.range, 6)); spray(w, c, up); if ((c.t -= dt) <= 0) { c.state = 'go'; c.cool = FIZZ.wait; c.len = 0; w.say({ type: 'fizzEnd', c: c.id, x: c.x, y: c.y }); } continue; }
    if (!up.length) { c.vx *= 0.8; c.vy *= 0.8; c.speed = 0; continue; }

    let h = up[0]; for (const q of up) if (Math.hypot(q.x - c.x, q.y - c.y) < Math.hypot(h.x - c.x, h.y - c.y)) h = q; const d = Math.hypot(h.x - c.x, h.y - c.y), sees = d < FIZZ.range && g.clear(c.x, c.y, h.x, h.y, 10);
    if (c.kind === 'fizzer' && sees && d > FIZZ.near && !c.coat && c.cool <= 0 && h.safe <= 0) { c.state = 'warn'; c.t = FIZZ.warn; c.fa = c.a = Math.atan2(h.y - c.y, h.x - c.x); c.speed = 0; w.say({ type: 'fizzWarn', c: c.id, x: c.x, y: c.y, a: c.fa, t: FIZZ.warn, len: g.reach(c.x, c.y, c.fa, FIZZ.range, 6), power: 0.5 }); continue; }
    let tx = h.x, ty = h.y; if (!(sees && d < 220) && d > 14) { const net = w.nav.net(c.kind, c.taste, up, w.tick), p = w.nav.next(net, c.x, c.y, out); if (p && Math.hypot(p[0] - h.x, p[1] - h.y) > 13) { tx = p[0]; ty = p[1]; } }
    const l = Math.hypot(tx - c.x, ty - c.y) || 1; let dx = (tx - c.x) / l, dy = (ty - c.y) / l; g.ahead(c.x, c.y, dx, dy, c.r + 1);
    const rise = w.rise * (only && w.phase === 'play' ? RISE.last : 1), v = Math.min(RISE.cap, g.pace(K.chew) * rise) * (1 - COAT.slow * c.coat); c.speed = v; c.vx += (dx * v - c.vx) * 0.3; c.vy += (dy * v - c.vy) * 0.3; c.x += c.vx * dt; c.y += c.vy * dt; if (v > 5) c.a += wrap(Math.atan2(dy, dx) - c.a) * 0.25;
    for (const o of w.creatures) { if (o === c) continue; const X = c.x - o.x, Y = c.y - o.y, q = Math.hypot(X, Y), need = (c.r + o.r) * 0.92; if (q < need) { const s = Math.min(need - q, 70 * dt) / (q || 1); c.x += (q ? X : 1) * s; c.y += Y * s; } }
    for (const s of w.sweets) if (s.state !== 'fall') { const X = c.x - s.x, Y = c.y - s.y, q = Math.hypot(X, Y) || 1, need = s.r + c.r - 1; if (q < need) { c.x += X / q * (need - q); c.y += Y / q * (need - q); } }
    c.x = Math.max(c.r, Math.min(F.W - c.r, c.x)); c.y = Math.max(F.air - c.r, Math.min(F.H - c.r, c.y));
    let n = 0, m0 = 0, t0 = 0; const bits = new Set(); g.disc(c.x, c.y, c.r + 1, (i, x, y, m) => { if (!m || m === MAT.SWEET) return; n++; m0 = m; t0 = g.tint[i]; if (m === MAT.NUGGET) bits.add(g.own[i]); g.set(i, 0); }); for (const id of bits) w.nibbled(id, null);
    if (n) { c.chewing = m0; if ((c.chew += n) >= 14) { c.chew = 0; w.say({ type: 'chew', c: c.id, kind: c.kind, x: c.x + dx * c.r, y: c.y + dy * c.r, a: c.a, mat: m0, tint: t0, power: 0.3 }); } }
  }
  for (const c of w.creatures) if (!harmless(c)) for (const h of up) if (h.state === 'up' && h.safe <= 0 && Math.hypot(h.x - c.x, h.y - c.y) < (h.r + c.r) * RISE.touch) w.hurt(h, 'touch', c);
}
/** what the jet touches: heroes lose a life, other creatures lose a step of coat, once each */
function spray(w, c, up) {
  const dx = Math.cos(c.fa), dy = Math.sin(c.fa), hits = (o, r) => { const X = o.x - c.x, Y = o.y - c.y, t = X * dx + Y * dy; return t > 0 && t < c.len + r * 0.4 && Math.abs(X * dy - Y * dx) < FIZZ.wide + r * 0.45; };
  for (const h of up) if (h.state === 'up' && h.safe <= 0 && hits(h, h.r)) w.hurt(h, 'fizz', c);
  for (const o of w.creatures) if (o !== c && o.coat && !c.washed.includes(o.id) && hits(o, o.r)) { c.washed.push(o.id); o.coat--; o.tints.pop(); if (!o.coat) o.grace = COAT.grace; w.say({ type: 'wash', c: o.id, by: c.id, x: o.x, y: o.y, step: o.coat, power: 0.5 }); }
}
