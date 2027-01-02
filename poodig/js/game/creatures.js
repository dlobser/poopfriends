// The creatures: waiting, coming after him, each in its own way, being covered and set.
//   state: 'wait' | 'go' | 'warn' | 'fizz' (fizzer) | 'lurk' | 'aim' | 'lunge' | 'tired' (lurker) | 'eat' (guzzler).   daze > 0: it lies there and sees stars (a slippery patch, a sticky trap, a snail on its back) and hurts nobody
import { FIELD as F, MAT, KINDS, COAT, NUGGET, FIZZ, RISE, HERO as H, POINTS, BIG, SLICK, TOOLS, needOf } from '../core/catalog.js';
import { drop } from './sweets.js';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), out = [0, 0];
export function createCreature(w, p, i, wait) {
  const K = KINDS[p.kind]; return { id: ++w.ids, kind: p.kind, r: K.r, x: p.x, y: p.y, px: p.x, py: p.y, a: p.a, vx: 0, vy: 0, state: p.kind === 'lurker' ? 'lurk' : 'wait', t: wait, taste: K.taste ?? i % 2, coat: 0, tints: [], hold: 0, shedT: 0, grace: 0, chewing: 0, chew: 0, cool: p.kind === 'lurker' ? 0 : 1, fa: 0, len: 0, washed: [], speed: 0, daze: 0, glued: false, slid: 0, carried: 0, meals: 0, meal: null, at: -1, still: 0 };
}
export const harmless = (c) => c.coat > 0 || c.grace > 0 || c.state === 'wait' || c.daze > 0 || c.carried > 0;
const stop = (w, c) => { if (c.state === 'fizz') w.say({ type: 'fizzEnd', c: c.id, x: c.x, y: c.y }); if (c.state === 'warn' || c.state === 'fizz') c.cool = FIZZ.wait * 0.6; else if (c.state === 'aim' || c.state === 'lunge' || c.state === 'tired') c.cool = KINDS[c.kind].cool; c.state = 'go'; c.meal = null; };
/** it lies there for s seconds */
export function daze(w, c, s, why) { if (c.state === 'wait') w.say({ type: 'wake', c: c.id, kind: c.kind, x: c.x, y: c.y }); stop(w, c); c.daze = Math.max(c.daze, s); c.glued = why === 'trap'; w.say({ type: 'daze', c: c.id, kind: c.kind, why, x: c.x, y: c.y, t: s, power: 0.6 }); }
/** a lump has hit it. hits: how many it counts for */
export function coat(w, c, l, hits = 1) {
  if (c.gone) return; const s = Math.hypot(l.vx, l.vy) || 1, dx = l.vx / s, dy = l.vy / s, need = needOf(c.kind);
  if (c.kind === 'snail' && c.daze <= 0 && dx * Math.cos(c.a) + dy * Math.sin(c.a) < -0.3) {      // on the shell: it slides off. The Big One turns it over
    if (!l.big) { c.hold = Math.max(c.hold, 0.1); w.say({ type: 'clink', c: c.id, k: l.k, x: c.x + Math.cos(c.a) * c.r, y: c.y + Math.sin(c.a) * c.r, tint: l.tint, power: 0.4 }); return; } daze(w, c, BIG.flip, 'flip'); hits = 1;
  }
  if (c.state === 'wait') w.say({ type: 'wake', c: c.id, kind: c.kind, x: c.x, y: c.y }); if (c.state !== 'go') stop(w, c);
  for (let q = 0; q < hits && !c.gone; q++) { c.coat++; c.tints.push(l.tint); c.hold = COAT.hold; c.shedT = COAT.shed; c.grace = 0; w.say({ type: 'coat', c: c.id, k: l.k, kind: c.kind, x: c.x, y: c.y, dx, dy, step: c.coat, of: need, tint: l.tint, power: c.coat / need }); if (c.coat >= need) (KINDS[c.kind].splits ? split : setHard)(w, c, l.k); }
}
function split(w, c, k) {
  const h = w.heroes[k], kids = []; w.remove(c); w.fell('set', c, true); if (h) w.earn(h, POINTS.split);
  for (const s of [-1, 1]) { const q = createCreature(w, { kind: KINDS[c.kind].splits, x: c.x + Math.cos(c.a) * s * 15, y: c.y + Math.sin(c.a) * s * 15, a: c.a + (s < 0 ? Math.PI : 0) }, 0, 0); q.x = Math.max(q.r, Math.min(F.W - q.r, q.x)); q.y = Math.max(F.air - q.r, Math.min(F.H - q.r, q.y)); q.state = 'go'; q.daze = 0.8; q.vx = Math.cos(c.a) * s * 90; q.vy = Math.sin(c.a) * s * 90; w.grid.disc(q.x, q.y, q.r, (i, x, y, m) => { if (m !== MAT.SWEET && m !== MAT.NUGGET) w.grid.set(i, 0); }); w.creatures.push(q); kids.push(q.id); }
  w.say({ type: 'split', c: c.id, k, kids, kind: KINDS[c.kind].splits, x: c.x, y: c.y, pts: POINTS.split, tint: c.tints.at(-1), power: 0.8 });
}
function setHard(w, c, k) {
  const g = w.grid, h = w.heroes[k], band = Math.max(0, w.bandAt(c.y) - 1), pts = POINTS.set[band], tints = [0, 1, 2, 3].map((i) => c.tints[i % c.tints.length]), n = { id: 100 + (w.nid = (w.nid + 1) % 60000), kind: c.kind, x: c.x, y: c.y, a: c.a, r: NUGGET.r, tints, cells: 0, left: 0, k };
  g.disc(c.x, c.y, NUGGET.r, (i, x, y, m) => { if (m === MAT.SWEET) return; for (const q of w.heroes) if (q.state === 'up' && Math.hypot(x - q.x, y - q.y) < H.r - 2) return; g.set(i, MAT.NUGGET, tints[3], n.id); n.cells++; }); n.left = n.cells;
  w.remove(c); w.nuggets.push(n); if (h) { h.stats.set++; w.earn(h, pts); } w.say({ type: 'set', c: c.id, i: n.id, k, kind: c.kind, x: c.x, y: c.y, band, pts, power: 0.6 + 0.1 * band }); w.fell('set', c);
}
/** what a guzzler would like best: whatever hangs there, lies there or has been dug out, the nearest of it */
function food(w, c) { let best = 1e9, o = null; for (const l of [w.sweets, w.things, w.nuggets, w.treats]) for (const q of l) { if (l === w.sweets && q.state !== 'rest') continue; if (l === w.treats && !q.seen) continue; const d = Math.hypot(q.x - c.x, q.y - c.y); if (d < best) { best = d; o = q; } } return o; }
function swallow(w, c) { const o = c.meal; c.meal = null; c.state = 'go'; let what = ''; if (w.sweets.includes(o)) { if (o.state !== 'rest') return; drop(w, o); what = o.type; } else if (w.things.includes(o)) { w.things.splice(w.things.indexOf(o), 1); what = o.what; } else if (w.treats.includes(o)) { w.treats.splice(w.treats.indexOf(o), 1); what = 'treat'; } else if (w.nuggets.includes(o)) { w.nibbled(o.id, null, true); what = 'nugget'; } else return; c.meals++; w.say({ type: 'gulp', c: c.id, kind: c.kind, i: o.i, what, x: o.x, y: o.y, tint: o.tint || 0, power: 0.7 }); }
/** a plasterer fills the tunnel behind it, as the cake was */
function plaster(w, c, dx, dy) {
  const g = w.grid, X = c.x - dx * 42, Y = c.y - dy * 42, free = (o, x, y, r) => Math.hypot(o.x - x, o.y - y) > r; if (Y < F.air + 10) return; let n = 0, tint = 0;
  g.disc(X, Y, 25, (i, x, y, m) => { if (m || y < F.air + 2 || !w.heroes.every((h) => h.state !== 'up' || free(h, x, y, h.r + 16)) || !w.creatures.every((o) => free(o, x, y, o.r + 2)) || !w.sweets.every((s) => s.state === 'rest' || free(s, x, y, s.r + 8))) return; g.set(i, g.base[i] || MAT.SPONGE, tint = g.baseTint[i]); n++; }); if (n > 5) w.say({ type: 'plaster', c: c.id, x: X, y: Y, tint, power: 0.3 });
}
export function stepCreatures(w) {
  const g = w.grid, dt = w.dt, up = w.heroes.filter((h) => h.state === 'up'), only = w.creatures.length === 1, lazy = w.creatures.every((c) => c.kind === 'scooter' || c.kind === 'lurker' || c.kind === 'plasterer');      // lazy: nobody is left who comes by himself, so these begin to
  for (const c of w.creatures.slice()) {
    if (c.gone) continue; const K = KINDS[c.kind]; c.px = c.x; c.py = c.y; if (c.grace > 0) c.grace -= dt; if (c.cool > 0) c.cool -= dt; c.chewing = 0;
    if (c.state === 'wait') { if ((c.t -= dt) <= 0) { c.state = 'go'; w.say({ type: 'wake', c: c.id, kind: c.kind, x: c.x, y: c.y }); } continue; }
    if (c.coat && (c.shedT -= dt) <= 0) { c.coat--; c.tints.pop(); c.shedT = COAT.shed; if (!c.coat) c.grace = COAT.grace; w.say({ type: 'shed', c: c.id, kind: c.kind, x: c.x, y: c.y, step: c.coat, power: (c.coat + 1) / needOf(c.kind) }); }
    if (c.carried > 0) { c.carried--; c.vx = c.vy = c.speed = 0; continue; }
    if (c.state !== 'lurk' && c.daze <= 0) {
      const t = w.traps.find((q) => Math.hypot(q.x - c.x, q.y - c.y) < q.r + c.r * 0.5); if (t) { w.traps.splice(w.traps.indexOf(t), 1); c.x += (t.x - c.x) * 0.5; c.y += (t.y - c.y) * 0.5; c.vx = c.vy = 0; daze(w, c, TOOLS.trap.holds, 'trap'); }
      const s = w.slicks.find((q) => c.slid !== q.id && Math.hypot(q.x - c.x, q.y - c.y) < q.r); if (s && c.state === 'go') { c.slid = s.id; daze(w, c, SLICK.daze, 'slick'); const v = Math.hypot(c.vx, c.vy) || 1; c.vx *= 190 / v; c.vy *= 190 / v; }
    }
    if (c.daze > 0) { c.daze -= dt; c.speed = 0; if (c.daze <= 0) { c.glued = false; c.grace = Math.max(c.grace, 0.3); } const X = c.x + c.vx * dt, Y = c.y + c.vy * dt; if (Math.hypot(c.vx, c.vy) > 4 && g.clear(c.x, c.y, X, Y, c.r * 0.7)) { c.x = Math.max(c.r, Math.min(F.W - c.r, X)); c.y = Math.max(F.air - c.r, Math.min(F.H - c.r, Y)); } c.vx *= 0.97; c.vy *= 0.97; continue; }
    if (c.hold > 0) { c.hold -= dt; c.vx = c.vy = c.speed = 0; continue; }
    if (c.state === 'warn') { c.vx = c.vy = c.speed = 0; if ((c.t -= dt) <= 0) { c.state = 'fizz'; c.t = FIZZ.spray; c.len = 0; c.washed.length = 0; w.say({ type: 'fizz', c: c.id, x: c.x, y: c.y, a: c.fa, len: g.reach(c.x, c.y, c.fa, FIZZ.range, 6), power: 0.8 }); } continue; }
    if (c.state === 'fizz') { c.len = Math.min(c.len + FIZZ.grow * dt, g.reach(c.x, c.y, c.fa, FIZZ.range, 6)); spray(w, c, up); if ((c.t -= dt) <= 0) { c.state = 'go'; c.cool = FIZZ.wait; c.len = 0; w.say({ type: 'fizzEnd', c: c.id, x: c.x, y: c.y }); } continue; }
    if (c.state === 'aim') { if ((c.t -= dt) <= 0) { c.state = 'lunge'; c.t = K.far; c.a = c.fa; w.say({ type: 'lunge', c: c.id, x: c.x, y: c.y, a: c.fa, power: 0.8 }); } continue; }
    if (c.state === 'lunge') { c.t -= dt; const dx = Math.cos(c.fa), dy = Math.sin(c.fa), X = c.x + dx * K.lunge * dt, Y = c.y + dy * K.lunge * dt; if (c.t <= 0 || X < c.r || X > F.W - c.r || Y < F.air - c.r || Y > F.H - c.r || w.sweets.some((s) => Math.hypot(s.x - X, s.y - Y) < s.r + c.r)) { c.state = 'tired'; c.t = K.tired; w.say({ type: 'tired', c: c.id, x: c.x, y: c.y }); continue; } c.x = X; c.y = Y; chew(w, c, dx, dy); continue; }
    if (c.state === 'tired') { if ((c.t -= dt) <= 0) { c.state = 'go'; c.cool = K.cool; } continue; }
    if (c.state === 'eat') { c.chewing = MAT.SWEET; if ((c.t -= dt) <= 0) swallow(w, c); else if ((c.chew += 1) % 12 === 0 && c.meal) w.say({ type: 'chew', c: c.id, kind: c.kind, x: c.meal.x, y: c.meal.y, a: c.a, mat: MAT.SWEET, tint: c.meal.tint || 1, power: 0.5 }); continue; }

    /* whom or what it is after */
    let goals = up, tag = ''; if (w.bell) { goals = [w.bell]; tag = 'b'; if (c.state === 'lurk') { c.state = 'go'; w.say({ type: 'wake', c: c.id, kind: c.kind, x: c.x, y: c.y }); } }
    else if (c.kind === 'guzzler' && !only) { const o = food(w, c); if (o) { goals = [o]; tag = 'f' + c.id; } }
    else if (c.kind === 'plasterer' && !lazy) { const T = w.trail; if (T.length < 4) { c.vx = c.vy = c.speed = 0; continue; } if (c.at < T[0].n) { c.at = T[0].n; } const p = T[Math.min(T.length - 1, c.at - T[0].n)]; if (Math.hypot(p.x - c.x, p.y - c.y) < 26 && c.at < T.at(-1).n - 3) c.at++; if (c.at >= T.at(-1).n - 3 && Math.hypot(p.x - c.x, p.y - c.y) < 30) { c.vx *= 0.8; c.vy *= 0.8; c.speed = 0; if (!up.length || Math.hypot(up[0].x - c.x, up[0].y - c.y) > 130) continue; } else { goals = [p]; tag = 'p' + c.id; } }
    if (!goals.length) { c.vx *= 0.8; c.vy *= 0.8; c.speed = 0; continue; }
    let h = goals[0]; for (const q of goals) if (Math.hypot(q.x - c.x, q.y - c.y) < Math.hypot(h.x - c.x, h.y - c.y)) h = q; const d = Math.hypot(h.x - c.x, h.y - c.y), man = goals === up;
    if (c.kind === 'lurker') { const ready = man && d < K.sees && d > 30 && !c.coat && c.cool <= 0 && h.safe <= 0 && w.phase === 'play'; if (ready) { c.state = 'aim'; c.t = K.aim; c.fa = c.a = Math.atan2(h.y - c.y, h.x - c.x); c.speed = 0; w.say({ type: 'aim', c: c.id, x: c.x, y: c.y, a: c.fa, t: K.aim, power: 0.6 }); continue; } if (c.state === 'lurk') { c.a += wrap((Math.cos(Math.atan2(h.y - c.y, h.x - c.x)) < 0 ? Math.PI : 0) - c.a) * 0.1; if (lazy && (c.still += dt) > 12) { c.state = 'go'; w.say({ type: 'wake', c: c.id, kind: c.kind, x: c.x, y: c.y }); } continue; } }      // the last one does not hide for ever
    if (tag[0] === 'b' && d < 34) { c.vx *= 0.7; c.vy *= 0.7; c.a += 0.12; c.speed = 0; continue; }
    if (tag[0] === 'f' && d < h.r + c.r + 7) { c.state = 'eat'; c.meal = h; c.t = K.eats; c.a = Math.atan2(h.y - c.y, h.x - c.x); c.vx = c.vy = 0; continue; }
    const sees = d < FIZZ.range && g.clear(c.x, c.y, h.x, h.y, 10);
    if (c.kind === 'fizzer' && man && sees && d > FIZZ.near && !c.coat && c.cool <= 0 && h.safe <= 0) { c.state = 'warn'; c.t = FIZZ.warn; c.fa = c.a = Math.atan2(h.y - c.y, h.x - c.x); c.speed = 0; w.say({ type: 'fizzWarn', c: c.id, x: c.x, y: c.y, a: c.fa, t: FIZZ.warn, len: g.reach(c.x, c.y, c.fa, FIZZ.range, 6), power: 0.5 }); continue; }
    let tx = h.x, ty = h.y; if (!(sees && d < 220) && d > 14) { const net = w.nav.net(c.kind, c.taste, goals, w.tick, tag[0] === 'f' ? 30 : 11, tag), p = w.nav.next(net, c.x, c.y, out); if (p && Math.hypot(p[0] - h.x, p[1] - h.y) > 13) { tx = p[0]; ty = p[1]; } }
    const l = Math.hypot(tx - c.x, ty - c.y) || 1; let dx = (tx - c.x) / l, dy = (ty - c.y) / l; const wall = g.ahead(c.x, c.y, dx, dy, c.r + 1);
    const rise = w.rise * (only && w.phase === 'play' ? RISE.last : 1) * (1 + (K.more || 0) * Math.min(3, c.meals)), last = lazy && K.last; let v = Math.min(RISE.cap, g.pace(K.chew) * rise) * (1 - COAT.slow * c.coat);
    if (K.last && wall > 0.3) { if (last) v = Math.max(v, K.last); else { c.speed = 0; c.vx *= 0.5; c.vy *= 0.5; c.still += dt; c.a += wrap(Math.atan2(dy, dx) - c.a) * 0.25; continue; } } c.still = 0;      // a scooter does not dig: it stands where the tunnel ends
    c.speed = v; c.vx += (dx * v - c.vx) * 0.3; c.vy += (dy * v - c.vy) * 0.3; c.x += c.vx * dt; c.y += c.vy * dt; if (v > 5) c.a += wrap(Math.atan2(dy, dx) - c.a) * (c.kind === 'snail' ? 0.07 : 0.25);
    for (const o of w.creatures) { if (o === c || o.state === 'lurk') continue; const X = c.x - o.x, Y = c.y - o.y, q = Math.hypot(X, Y), need = (c.r + o.r) * 0.92; if (q < need) { const s = Math.min(need - q, 70 * dt) / (q || 1); c.x += (q ? X : 1) * s; c.y += Y * s; } }
    for (const s of w.sweets) if (s.state === 'rest' || s.state === 'wobble') { const X = c.x - s.x, Y = c.y - s.y, q = Math.hypot(X, Y) || 1, need = s.r + c.r - 1; if (q < need) { c.x += X / q * (need - q); c.y += Y / q * (need - q); } }
    c.x = Math.max(c.r, Math.min(F.W - c.r, c.x)); c.y = Math.max(F.air - c.r, Math.min(F.H - c.r, c.y)); chew(w, c, dx, dy);
    if (tag[0] === 'p' && (w.tick + c.id) % 5 === 0) plaster(w, c, Math.cos(c.a), Math.sin(c.a));
  }
  for (const c of w.creatures) if (!harmless(c) && c.state !== 'lurk') for (const h of up) if (h.state === 'up' && h.safe <= 0 && h.dash <= 0 && Math.hypot(h.x - c.x, h.y - c.y) < (h.r + c.r) * RISE.touch) w.hurt(h, 'touch', c);
}
/** what it stands in is gone */
function chew(w, c, dx, dy) {
  const g = w.grid, bits = new Set(); let n = 0, m0 = 0, t0 = 0; g.disc(c.x, c.y, c.r + 1, (i, x, y, m) => { if (!m || m === MAT.SWEET) return; n++; m0 = m; t0 = g.tint[i]; if (m === MAT.NUGGET) bits.add(g.own[i]); g.set(i, 0); }); for (const id of bits) w.nibbled(id, null);
  if (n) { c.chewing = m0; if ((c.chew += n) >= 14) { c.chew = 0; w.say({ type: 'chew', c: c.id, kind: c.kind, x: c.x + dx * c.r, y: c.y + dy * c.r, a: c.a, mat: m0, tint: t0, power: 0.3 }); } }
}
/** what the jet touches: heroes lose a life, other creatures lose a step of coat, once each */
function spray(w, c, up) {
  const dx = Math.cos(c.fa), dy = Math.sin(c.fa), hits = (o, r) => { const X = o.x - c.x, Y = o.y - c.y, t = X * dx + Y * dy; return t > 0 && t < c.len + r * 0.4 && Math.abs(X * dy - Y * dx) < FIZZ.wide + r * 0.45; };
  for (const h of up) if (h.state === 'up' && h.safe <= 0 && hits(h, h.r)) w.hurt(h, 'fizz', c);
  for (const o of w.creatures) if (o !== c && o.coat && !c.washed.includes(o.id) && hits(o, o.r)) { c.washed.push(o.id); o.coat--; o.tints.pop(); if (!o.coat) o.grace = COAT.grace; w.say({ type: 'wash', c: o.id, by: c.id, x: o.x, y: o.y, step: o.coat, power: 0.5 }); }
}
