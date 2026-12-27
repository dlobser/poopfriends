// What is wrong with a hole: overlaps, things in the air, water that would run away, a tee in the dirt, a cup nothing can reach.
// An empty list is a clean hole. (The overlap and standing tests are Angry Poop's js/levels/check.js.)
import { BLOCKS, CRITTERS, FOOD, GADGETS, GOLF, STATICS, THEMES, TOILETS } from '../core/catalog.js';
import { parts, bounds, overlap, shifted, solid, inPoly, floorY, lineY, toiletBox, toiletMouth } from './geom.js';
import { plan } from './plan.js';

const TOUCH = 2.5;        // rounding and the 6-unit dirt grid
/** The tests that need no flying. */
export function inspect(L) {
  const bad = [], say = (s) => { if (!bad.includes(s)) bad.push(s); };
  if (!THEMES[L.theme]) say(`unknown theme ${L.theme}`);
  if (!(L.W >= GOLF.W[0] && L.W <= GOLF.W[1] && L.H >= GOLF.H[0] && L.H <= GOLF.H[1])) say(`size ${L.W} x ${L.H} outside the contract`);
  if (L.ground[0][0] !== 0 || L.ground[L.ground.length - 1][0] !== L.W) say('ground does not run from 0 to W');
  for (let i = 1; i < L.ground.length; i++) if (L.ground[i][0] < L.ground[i - 1][0]) say('ground runs backwards');
  for (const p of L.ground) if (!(p[1] > 0 && p[1] < L.H - 20)) { say('ground leaves the sheet'); break; }
  for (const b of L.blocks || []) if (!BLOCKS.includes(`${b.m}.${b.s}`)) say(`no such block ${b.m}.${b.s}`);
  for (const [list, cat, key] of [[L.statics, STATICS, 's'], [L.toilets, TOILETS, 't'], [L.critters, CRITTERS, 't'], [L.gadgets, GADGETS, 't'], [L.food, FOOD, 'id']])
    for (const o of list || []) { if (!cat[o[key]]) say(`unknown ${key} ${o[key]}`); for (const k of ['x', 'y']) if (!Number.isFinite(o[k])) say(`${o[key]} has no ${k}`); }
  for (const c of L.critters || []) if (c.food && !FOOD[c.food]) say(`unknown food ${c.food}`);
  const cup = (L.toilets || [])[L.cup];
  if (!cup) say('no cup'); else if (cup.lid) say('a lid on the cup');
  if ((L.toilets || []).filter((t) => t.goal).length !== 1 || (cup && !cup.goal)) say('the cup is not the only goal');
  if (!(L.par >= GOLF.parMin && L.par <= GOLF.parMax && Number.isInteger(L.par))) say(`par ${L.par}`);
  if (bad.length) return bad;

  // the tee
  const t = L.tee;
  if (t.x < 200 || t.x > 420) say(`the tee is ${t.x} from the left end`);
  if (Math.abs(floorY(L, t.x) - t.y) > 1.5) say('the tee is not on the ground');
  for (let dx = -60; dx <= 60; dx += 15) if (Math.abs(floorY(L, t.x + dx) - t.y) > 3) { say('the tee is not level'); break; }
  for (let dy = 30; dy < 420; dy += 26) for (const dx of [-50, 0, 60, 120, 200]) if (solid(L, t.x + dx, t.y - dy)) say('no room at the tee');
  // the cup and the end
  const cb = Math.max(...toiletBox(cup, [-TOILETS[cup.t].w / 2, 0, TOILETS[cup.t].w / 2, 1]).map((p) => p[0]), cup.on != null ? L.gadgets[cup.on].x2 + 100 : 0);
  if (L.W - cb < GOLF.edge) say(`the cup is ${Math.round(L.W - cb)} from the right end`);
  if (Math.abs(L.far - (L.W - 80)) > 0.5) say('the far line is not at W - 80');
  if (cup.x - t.x < 600) say('the cup is on top of the tee');
  // water sits in a dip: dirt under it all the way, a bank at both ends
  for (const p of L.ponds || []) {
    if (!(p.x1 - p.x0 > 80)) say(`a pond ${Math.round(p.x1 - p.x0)} wide at ${p.x0}`);
    for (let k = 1; k < 60; k++) { const x = p.x0 + (p.x1 - p.x0) * k / 60, g = lineY(L.ground, x); if (g <= p.y) { say(`the pond at ${Math.round(p.x0)} has dirt over its surface at ${Math.round(x)}`); break; } }
    for (const [x, o] of [[p.x0, -1], [p.x1, 1]]) if (lineY(L.ground, x + o * 16) > p.y) say(`the pond at ${Math.round(p.x0)} runs out at ${Math.round(x)}`);
    if (t.x > p.x0 - 60 && t.x < p.x1 + 60) say('the tee is at the water');
    if (cup.on == null && cup.x > p.x0 && cup.x < p.x1) say('the cup is in the water');
  }

  const P = parts(L), at = (p) => `${p.kind} ${p.i} (${p.name}) at ${Math.round(p.x)}, ${Math.round(p.y)}`;
  // outside the level
  for (const p of P) { const b = bounds(p); if (b[0] < 0 || b[2] > L.W || b[1] < -20 || (b[3] > L.H && p.kind !== 'static')) say(`${at(p)} is outside the level`); }
  // overlaps
  const free = new Set(['food']), lifts = (t) => t.on != null;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const p = P[i], q = P[j];
    if (p.kind === q.kind && (p.i === q.i || p.kind === 'static')) continue;
    if ((p.kind === 'lid' && q.kind === 'toilet' || q.kind === 'lid' && p.kind === 'toilet') && p.i === q.i) continue;
    if (free.has(p.kind) || free.has(q.kind)) { if ((p.still || q.still) && overlap(p, q) > 8) say(`${at(p)} is inside ${at(q)}`); continue; }
    if (overlap(p, q) > TOUCH) say(`${at(p)} overlaps ${at(q)}`);
  }
  // in the dirt (statics may be buried, that is how walls and shelves are fixed)
  for (const p of P) {
    if (p.kind === 'static' || p.name === 'pipe') continue;
    const pts = p.pts ? p.pts.flatMap((a, i) => { const b = p.pts[(i + 1) % p.pts.length]; return [0, 0.25, 0.5, 0.75].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); })
      : Array.from({ length: 16 }, (_, i) => [p.x + p.r * Math.cos(i / 8 * Math.PI), p.y + p.r * Math.sin(i / 8 * Math.PI)]);
    for (const [x, y] of pts) {
      const dx = p.x - x, dy = p.y - y, l = Math.hypot(dx, dy) || 1;
      if (solid(L, x + dx / l * 4, y + dy / l * 4)) { say(`${at(p)} is buried in the dirt`); break; }
    }
  }
  // nothing under it
  const held = new Set((L.gadgets || []).filter((g) => g.t === 'balloon' && g.holds).map((g) => `${g.holds.kind} ${g.holds.index}`));
  const stands = (list, name, cx) => {
    let lo = 1e9, hi = -1e9;
    for (const p of list) {
      const b = bounds(p), n = 16;
      for (let k = 0; k <= n; k++) { const x = b[0] + (b[2] - b[0]) * k / n; if (solid(L, x, b[3] + TOUCH + 1)) { lo = Math.min(lo, x); hi = Math.max(hi, x); } }
      const low = shifted(p, 0, TOUCH + 1);
      for (const q of P) {
        if (q.soft || list.includes(q) || (q.kind === p.kind && q.i === p.i)) continue;
        if (overlap(low, q) > 0 && bounds(q)[1] > b[1]) { const c = bounds(q); lo = Math.min(lo, Math.max(b[0], c[0])); hi = Math.max(hi, Math.min(b[2], c[2])); }
      }
    }
    if (lo > hi) say(`${name} has nothing under it`);
    else if (cx < lo - 1 || cx > hi + 1) say(`${name} would tip over (held from ${Math.round(lo)} to ${Math.round(hi)})`);
  };
  for (const p of P) if (p.loose && !held.has(`${p.kind} ${p.i}`)) stands([p], at(p), p.x);
  (L.toilets || []).forEach((t, i) => {
    if (held.has(`toilet ${i}`) || t.hang || t.on != null || t.t === 'urinal') return;       // urinals hang on walls
    const mine = P.filter((p) => p.kind === 'toilet' && p.i === i), low = Math.max(...mine.map((p) => bounds(p)[3]));
    stands(mine.filter((p) => bounds(p)[3] > low - 2), `toilet ${i} (${t.t})`, t.x);
  });
  for (const t of L.toilets || []) if (lifts(t) && (L.gadgets[t.on] || {}).t !== 'mover') say(`toilet at ${t.x} rides gadget ${t.on}, which is not a lift`);
  for (const g of L.gadgets || []) if (g.t === 'lever' && (L.gadgets[g.gate] || {}).t !== 'gate') say(`lever at ${g.x} has no gate`);

  // the mouth and what is above it
  (L.toilets || []).forEach((t, i) => {
    const m = toiletMouth(t), nx = m[1][1] - m[0][1], ny = -(m[1][0] - m[0][0]), l = Math.hypot(nx, ny) || 1, f = (t.face || 1);
    let shut = 0;
    for (const u of [0.25, 0.5, 0.75]) {
      const x = m[0][0] + (m[1][0] - m[0][0]) * u + nx / l * 24 * f, y = m[0][1] + (m[1][1] - m[0][1]) * u + ny / l * 24 * f;
      if (solid(L, x, y) || P.some((p) => p.kind === 'static' && inPoly(p.pts, x, y))) shut++;
    }
    if (shut > 1) say(`toilet ${i} (${t.t}): its mouth is buried`);
  });
  return bad;
}
/** Everything, flying included. done: a plan of this hole if there is one already. */
export function check(L, done = null) {
  const bad = inspect(L); if (bad.length) return bad;
  const p = done || plan(L);
  if (!(p.strokes < 14)) bad.push('nothing gets into the cup');
  for (const s of p.stuck) bad.push(`no way on from ${Math.round(s.x)}, ${Math.round(s.y)}`);
  return bad;
}
