// Static problems of a level: overlaps, things in the air, things outside, toilets nothing can reach. An empty list is a clean level.
import { ANIMALS, BLOCKS, CRITTERS, FOOD, GADGETS, STATICS, THEMES, TOILETS } from '../core/catalog.js';
import { parts, bounds, overlap, shifted, solid, inPoly, floorY, toiletBox, toiletMouth } from './geom.js';

const TOUCH = 2.5;        // rounding and the 6-unit dirt grid
export function check(L) {
  const bad = [], say = (s) => { if (!bad.includes(s)) bad.push(s); };
  if (!THEMES[L.theme]) say(`unknown theme ${L.theme}`);
  if (!(L.W >= 2400 && L.W <= 5200 && L.H >= 900 && L.H <= 2000)) say(`size ${L.W} x ${L.H} outside the contract`);
  if (L.ground[0][0] !== 0 || L.ground[L.ground.length - 1][0] !== L.W) say('ground does not run from 0 to W');
  for (let i = 1; i < L.ground.length; i++) if (L.ground[i][0] < L.ground[i - 1][0]) say('ground runs backwards');
  for (const a of L.queue || []) if (!ANIMALS[a]) say(`unknown animal ${a}`);
  for (const b of L.blocks || []) if (!BLOCKS.includes(`${b.m}.${b.s}`)) say(`no such block ${b.m}.${b.s}`);
  for (const [list, cat, key] of [[L.statics, STATICS, 's'], [L.toilets, TOILETS, 't'], [L.critters, CRITTERS, 't'], [L.gadgets, GADGETS, 't'], [L.food, FOOD, 'id']])
    for (const o of list || []) if (!cat[o[key]]) say(`unknown ${key} ${o[key]}`);
  for (const c of L.critters || []) if (c.food && !FOOD[c.food]) say(`unknown food ${c.food}`);
  if (bad.length) return bad;

  const P = parts(L).filter((p) => !(p.kind === 'gadget' && L.gadgets[p.i].of != null)), at = (p) => `${p.kind} ${p.i} (${p.name}) at ${Math.round(p.x)}, ${Math.round(p.y)}`;
  // outside the level
  for (const p of P) { const b = bounds(p); if (b[0] < 0 || b[2] > L.W || b[1] < 0 || (b[3] > L.H && p.kind !== 'static')) say(`${at(p)} is outside the level`); }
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
  for (const p of P) if (p.loose && !held.has(`${p.kind} ${p.i}`) && !(p.kind === 'block' && L.blocks[p.i].nail && L.blocks[p.i].on)) stands([p], at(p), p.x);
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
  // can a small poo get from the sling to every toilet at all? (moving things, blocks, gates and lids do not count)
  if (L.sling) {
    const reach = flood(L, P, L.sling.x, L.sling.y);
    (L.toilets || []).forEach((t, i) => {
      if (t.hang || t.on != null || held.has(`toilet ${i}`)) return;
      const s = toiletBox(t, TOILETS[t.t].sensor), cx = (s[0][0] + s[2][0]) / 2, cy = (s[0][1] + s[2][1]) / 2;
      if (!reach(cx, cy)) say(`toilet ${i} (${t.t}): no way in for a poo`);
    });
    if (solid(L, L.sling.x, L.sling.y)) say('the sling is in the dirt');
    const h = floorY(L, L.sling.x, L.sling.y) - L.sling.y;
    if (h < 120 || h > 240) say(`the pouch hangs ${Math.round(h)} above the ground`);
  }
  if (L.rolls && !(L.rolls[0] <= L.rolls[1] && L.rolls[1] <= L.rolls[2])) say('rolls are not in order');
  return bad;
}

const CELL = 10, R = 17;
function flood(L, P, sx, sy) {
  const top = -600, w = Math.ceil(L.W / CELL), h = Math.ceil((L.H - top) / CELL), g = new Uint8Array(w * h);
  const hard = P.filter((p) => p.still && !['spinner', 'mover', 'gate', 'lever', 'seesaw', 'pipe'].includes(p.name)).map((p) => [p, bounds(p)]);
  const open = (cx, cy) => {
    const i = cy * w + cx;
    if (g[i]) return g[i] === 1;
    const x = (cx + 0.5) * CELL, y = top + (cy + 0.5) * CELL, c = { x, y, r: R };
    let ok = !solid(L, x, y);
    for (let k = 0; ok && k < 8; k++) ok = !solid(L, x + R * Math.cos(k * Math.PI / 4), y + R * Math.sin(k * Math.PI / 4));
    for (let k = 0; ok && k < hard.length; k++) { const b = hard[k][1]; if (x + R > b[0] && x - R < b[2] && y + R > b[1] && y - R < b[3] && overlap(c, hard[k][0]) > 0) ok = false; }
    g[i] = ok ? 1 : 2;
    return ok;
  };
  const seen = new Uint8Array(w * h), todo = [];
  const push = (x, y) => { const cx = Math.floor(x / CELL), cy = Math.floor((y - top) / CELL); if (cx < 0 || cy < 0 || cx >= w || cy >= h || seen[cy * w + cx]) return; if (open(cx, cy)) { seen[cy * w + cx] = 1; todo.push(cx, cy); } };
  const around = (x, y) => { for (let k = 0; k < 16; k++) for (const r of [20, 50, 70]) push(x + r * Math.cos(k * Math.PI / 8), y + r * Math.sin(k * Math.PI / 8)); };
  const pipes = (L.gadgets || []).filter((p) => p.t === 'pipe').map((p) => ({ p, used: false }));
  push(sx, sy);
  while (todo.length) {
    const cy = todo.pop(), cx = todo.pop(), x = (cx + 0.5) * CELL, y = top + (cy + 0.5) * CELL;
    push(x + CELL, y); push(x - CELL, y); push(x, y + CELL); push(x, y - CELL);
    for (const q of pipes) if (!q.used) {
      if (Math.hypot(x - q.p.x, y - q.p.y) < 60) { q.used = true; around(q.p.x2, q.p.y2); }
      else if (Math.hypot(x - q.p.x2, y - q.p.y2) < 60) { q.used = true; around(q.p.x, q.p.y); }
    }
  }
  return (x, y) => {
    for (let dy = -15; dy <= 15; dy += 5) for (let dx = -25; dx <= 25; dx += 5) {
      const cx = Math.floor((x + dx) / CELL), cy = Math.floor((y + dy - top) / CELL);
      if (cx >= 0 && cy >= 0 && cx < w && cy < h && seen[cy * w + cx]) return true;
    }
    return false;
  };
}
