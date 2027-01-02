// What he finds, carries and leaves about, and what the cake does by itself: bells, sticky traps, slippery patches, carried nuggets, food that lasts a while, jam that flows, dough that rises.
import { FIELD as F, MAT, HERO as H, PUSH, TOOLS, FOODS, NUGGET, DOUGH, SLICK, POINTS, THING_R } from '../core/catalog.js';
import { createSweet } from './sweets.js';
const TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** a new cake: nothing of the last one is lying about. What somebody carries he keeps */
export function freshExtras(w) { w.slicks.length = w.traps.length = w.trail.length = 0; w.bell = null; w.things.length = 0; w.cake.things.forEach((t, i) => w.things.push({ i, x: t.x, y: t.y, r: THING_R, what: t.what, food: t.food })); }
/** the nugget he could pick up from where he stands, or null */
export function atHand(w, h) { let best = H.r + NUGGET.r + 26, n = null; if (!h.item) for (const q of w.nuggets) { const d = Math.hypot(q.x - h.x, q.y - h.y); if (d < best) { best = d; n = q; } } return n; }
/** the Use button */
export function use(w, h) {
  const g = w.grid, it = h.item, back = [h.x - Math.cos(h.a) * 20, h.y - Math.sin(h.a) * 20];
  if (!it) { const n = atHand(w, h); if (!n) { w.say({ type: 'nothing', k: h.k, x: h.x, y: h.y }); return; } g.disc(n.x, n.y, n.r + 6, (k) => { if (g.own[k] === n.id) g.set(k, 0); }); w.nuggets.splice(w.nuggets.indexOf(n), 1); h.item = { what: 'nugget', kind: n.kind, tints: n.tints }; w.say({ type: 'lift', k: h.k, i: n.id, kind: n.kind, x: n.x, y: n.y, power: 0.5 }); return; }
  h.item = null; h.stats.tools++;
  if (it.what === 'bell') { w.bell = { x: h.x, y: h.y, t: TOOLS.bell.secs }; w.say({ type: 'bell', k: h.k, x: h.x, y: h.y, power: 0.9 }); }
  else if (it.what === 'trap') { w.traps.push({ id: ++w.ids, x: back[0], y: back[1], r: TOOLS.trap.r, t: TOOLS.trap.secs }); w.say({ type: 'trap', k: h.k, x: back[0], y: back[1], power: 0.5 }); }
  else {      // it goes straight down from his feet, if there is anywhere to go; else it stays there, a lump in the way
    const i = Math.max(60, ...w.sweets.map((s) => s.i)), s = createSweet(w, { x: h.x, y: h.y, type: 'nug', tint: it.tints[3] }, i); Object.assign(s, { state: 'fall', vy: 90, k: h.k, mine: h.k, kind: it.kind, tints: it.tints }); w.sweets.push(s); w.say({ type: 'letgo', k: h.k, i: s.i, kind: it.kind, x: h.x, y: h.y, power: 0.5 });
  }
}
/** the wind of a dash: whoever is close behind is blown to a stop */
export function blow(w, h) { const back = h.a + Math.PI; for (const c of w.creatures) { const d = Math.hypot(c.x - h.x, c.y - h.y); if (c.state !== 'wait' && c.state !== 'lurk' && d < PUSH.blow && Math.abs(wrap(Math.atan2(c.y - h.y, c.x - h.x) - back)) < 1.1) { c.hold = Math.max(c.hold, PUSH.blown); w.say({ type: 'blown', c: c.id, x: c.x, y: c.y }); } } }
function touchThings(w) {
  for (const t of w.things.slice()) for (const h of w.heroes) {
    if (h.state !== 'up' || Math.hypot(h.x - t.x, h.y - t.y) > h.r + t.r - 2) continue; if (!t.food && h.item) continue;
    w.things.splice(w.things.indexOf(t), 1); if (!t.food) { h.item = { what: t.what }; w.say({ type: 'pick', k: h.k, i: t.i, what: t.what, x: t.x, y: t.y, power: 0.6 }); break; }
    h.stats.foods++; if (t.what === 'jelly') h.jelly = true; else h[t.what] = FOODS[t.what].secs; w.earn(h, POINTS.food); w.say({ type: 'power', k: h.k, i: t.i, what: t.what, x: t.x, y: t.y, power: 0.8 }); break;
  }
}
/* jam: a cell of it goes down, or down to the side, or to the side with more of it on top; what has nowhere to go sleeps until something next to it is opened (grid.set) */
function flow(w) {
  const g = w.grid, { NX, NY } = g, near = (i) => { const x = (i % NX + 0.5) * g.C, y = (((i / NX) | 0) + 0.5) * g.C; return w.heroes.some((h) => h.state === 'up' && Math.hypot(h.x - x, h.y - y) < h.r) || w.creatures.some((c) => Math.hypot(c.x - x, c.y - y) < c.r - 3); };
  for (const i of [...g.loose].sort((a, b) => b - a)) {
    g.loose.delete(i); if (g.mat[i] !== MAT.GOO) continue; const x = i % NX, y = (i / NX) | 0, side = w.rng() < 0.5 ? 1 : -1, open = (q) => g.mat[q] === 0, in_ = (d) => x + d >= 0 && x + d < NX; let to = -1, waits = false;
    const tryIt = (q) => { if (to >= 0 || !open(q)) return; if (near(q)) waits = true; else to = q; };
    if (y < NY - 1) { tryIt(i + NX); for (const d of [side, -side]) if (in_(d) && open(i + d)) tryIt(i + NX + d); } if (g.mat[i - NX] === MAT.GOO) for (const d of [side, -side]) if (in_(d)) tryIt(i + d);
    if (to >= 0) { const t = g.tint[i]; g.set(to, MAT.GOO, t); g.set(i, 0); g.loose.add(to); if (!w.flowing) { w.flowing = true; w.say({ type: 'flow', x: (x + 0.5) * g.C, y: (y + 0.5) * g.C, power: 0.5 }); } w.flowT = 0.6; } else if (waits) g.loose.add(i);
  }
}
/* dough: a hole in it closes from its edges inward, but never on top of anybody */
function rise(w) {
  const g = w.grid, { NX, NY } = g, list = g.holes, keep = []; for (let q = 0; q < list.length; q += 2) {
    const i = list[q], t = list[q + 1]; if (g.now - t < DOUGH.rise) { keep.push(i, t); continue; } if (g.mat[i]) continue; const x = (i % NX + 0.5) * g.C, y = (((i / NX) | 0) + 0.5) * g.C, clear = (o, r = o.r) => Math.hypot(o.x - x, o.y - y) > r + DOUGH.room;
    const edge = i % NX === 0 || i % NX === NX - 1 || i >= NX * (NY - 1) || g.mat[i - 1] || g.mat[i + 1] || g.mat[i - NX] || g.mat[i + NX]; if (edge && w.rng() < 0.3 && w.heroes.every((h) => h.state !== 'up' || clear(h)) && w.creatures.every((c) => clear(c)) && w.sweets.every((s) => s.state === 'rest' || clear(s)) && w.traps.every((s) => clear(s, 6))) g.set(i, MAT.DOUGH, g.baseTint[i]); else keep.push(i, t);
  } g.holes = keep;
}
export function stepExtras(w) {
  const g = w.grid, dt = w.dt; g.now += dt; if (g.wet && w.tick % 2 === 0) { if (g.loose.size) flow(w); if (w.flowing && (w.flowT -= 2 * dt) <= 0) w.flowing = false; } if (g.holes.length && w.tick % 4 === 0) rise(w); touchThings(w);
  if (w.bell && (w.bell.t -= dt) <= 0) { w.say({ type: 'bellEnd', x: w.bell.x, y: w.bell.y }); w.bell = null; }
  for (const l of [w.slicks, w.traps]) for (let i = l.length; i--;) if ((l[i].t -= dt) <= 0) l.splice(i, 1);
  if (w.tick % 6 === 0) { const h = w.heroes.find((q) => q.state === 'up'), l = w.trail.at(-1); if (h && (!l || Math.hypot(h.x - l.x, h.y - l.y) > 22)) { w.trail.push({ x: h.x, y: h.y, n: w.trail.length ? w.trail.at(-1).n + 1 : 0 }); if (w.trail.length > 90) w.trail.shift(); } }
}
void TAU; void SLICK;
