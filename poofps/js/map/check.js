// Can this level be played? Walks Kengo's round body over a net of places 16 apart, opening what he could open on the way, until
// nothing new comes. CONTRACT.md 4.5. It is a little too kind in one way: a machine that has moved once counts as being in both places.
import { FRIENDS, PICKUPS, DECOR, WEAPONS, SKILLS, AMMO, PLAYER } from '../core/catalog.js';
import { sectorAt, linesIn, sight } from './query.js';
const STEP = 16, R = PLAYER.r, H = PLAYER.h;

const from = (l, x, y) => { const t = Math.max(0, Math.min(1, ((x - l.x1) * l.dx + (y - l.y1) * l.dy) / (l.len * l.len))); return Math.hypot(x - l.x1 - l.dx * t, y - l.y1 - l.dy * t); };
const over = (l, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0; return (l.dx * (y0 - l.y1) - l.dy * (x0 - l.x1) < 0) !== (l.dx * (y1 - l.y1) - l.dy * (x1 - l.x1) < 0) && (dx * (l.y1 - y0) - dy * (l.x1 - x0) < 0) !== (dx * (l.y2 - y0) - dy * (l.x2 - x0) < 0); };
const name = (map, s) => `sector ${s.i} (${s.at})`;

/** → { errors: [text], warnings: [text], counts, reached: Set of sector numbers, cells: [{ x, y }] places reached } */
export function checkMap(map) {
  const errors = [], warnings = [...map.warnings], S = map.sectors;
  // heights a sector can have, as far as we could have worked it
  const F = S.map((s) => [s.floor0]), C = S.map((s) => [s.ceil0]), worked = new Set(), calledLift = new Set();
  const hard = (l) => { if (!l.back || l.block) return true; const a = l.front.sector, b = l.back.sector; if (a === b) return false; return Math.min(Math.max(...C[a]), Math.max(...C[b])) - Math.max(Math.min(...F[a]), Math.min(...F[b])) < H; };
  const pass = (l, a, b) => {      // may he go over the line from sector a to b, in some state of both?
    if (l.block) return false; if (a === b) return true; const m = S[b].machine, to = m && m.type === 'lift' && m.by === 'walk' && !calledLift.has(b) ? [S[b].floor0] : F[b];      // a lift you step on does not come down for somebody below
    for (const f of F[a]) for (const g of to) for (const c of C[a]) for (const d of C[b]) { const on = Math.max(f, g); if (on - f <= PLAYER.step && Math.min(c, d) - on >= H) return true; } return false;
  };
  const way = (x0, y0, x1, y1, list) => {      // the lines gone over, in order, or null when one of them will not let him
    const got = []; for (const l of list) if (over(l, x0, y0, x1, y1)) got.push(l); if (!got.length) return got; const at = (l) => (l.nx * (l.x1 - x0) + l.ny * (l.y1 - y0)) / (l.nx * (x1 - x0) + l.ny * (y1 - y0)); got.sort((p, q) => at(p) - at(q));
    for (const l of got) { if (!l.back) return null; const front = l.nx * (x1 - x0) + l.ny * (y1 - y0) < 0; if (!pass(l, front ? l.front.sector : l.back.sector, front ? l.back.sector : l.front.sector)) return null; } return got;
  };
  const around = (x, y, r) => { const l = []; linesIn(map, x - r, y - r, x + r, y + r, (q) => l.push(q)); return l; };

  // the net: a little off the round numbers, so no place ever lies exactly on a line
  const x0 = Math.floor(Math.min(...S.map((s) => s.box[0])) / STEP) * STEP + 4.137, y0 = Math.floor(Math.min(...S.map((s) => s.box[1])) / STEP) * STEP + 4.211, w = Math.ceil((Math.max(...S.map((s) => s.box[2])) - x0) / STEP) + 1, h = Math.ceil((Math.max(...S.map((s) => s.box[3])) - y0) / STEP) + 1;
  const things = map.things.filter((t) => DECOR[t.type] && DECOR[t.type].solid && !DECOR[t.type].burst), cells = new Array(w * h).fill(null);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i * STEP, y = y0 + j * STEP, s = sectorAt(map, x, y); if (s && !things.some((t) => Math.hypot(t.x - x, t.y - y) < DECOR[t.type].r + R)) cells[j * w + i] = { x, y, s: s.i, k: j * w + i, near: around(x, y, 34) }; }
  const near = (x, y, r, fn) => { for (let j = Math.max(0, Math.floor((y - r - y0) / STEP)); j <= Math.min(h - 1, Math.ceil((y + r - y0) / STEP)); j++) for (let i = Math.max(0, Math.floor((x - r - x0) / STEP)); i <= Math.min(w - 1, Math.ceil((x + r - x0) / STEP)); i++) { const c = cells[j * w + i]; if (c && Math.hypot(c.x - x, c.y - y) <= r) fn(c); } };
  const open = (c) => !c.near.some((l) => from(l, c.x, c.y) < R - 0.01 && hard(l));
  const nearest = (x, y) => { let best = null, d = Infinity; near(x, y, 40, (c) => { const e = Math.hypot(c.x - x, c.y - y); if (e < d && open(c) && way(x, y, c.x, c.y, around((c.x + x) / 2, (c.y + y) / 2, 40))) { d = e; best = c; } }); return best; };

  const player = map.things.find((t) => t.type === 'player'), start = player && nearest(player.x, player.y); if (!start) return { errors: ['Kengo has no room to stand where he starts'], warnings, counts: count(map), reached: new Set(), cells: [] };
  const keys = new Set(), fired = new Set(), ins = new Set([start]), exits = new Set(), uses = map.lines.filter((l) => l.act && l.act.on === 'use'), leaving = []; let went, seen, sectors, jumps;
  const work = (s) => { const m = s.machine; if (!m || worked.has(s.i)) return; worked.add(s.i); if (m.type === 'door') C[s.i].push(m.open); if (m.type === 'lift') F[s.i].push(m.low); if (m.type === 'floor') F[s.i].push(m.to); if (m.type === 'ceil') C[s.i].push(m.to); };
  const fire = (a) => { if (fired.has(a)) return false; fired.add(a); if (a.tag != null) for (const s of S) if (s.tag === a.tag) { work(s); calledLift.add(s.i); } if (a.teleport != null && map.spots[a.teleport]) { const p = map.spots[a.teleport], c = nearest(p.x, p.y); if (c) ins.add(c); else errors.push(`no room to stand at the spot "${a.teleport}"`); } return true; };
  // can he press a line from somewhere he has been? gives the places
  const pressed = (l) => { const got = []; near((l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2, l.len / 2 + PLAYER.use, (c) => { if (!seen.has(c.k) || from(l, c.x, c.y) > PLAYER.use - 4) return; const t = Math.max(0.05, Math.min(0.95, ((c.x - l.x1) * l.dx + (c.y - l.y1) * l.dy) / (l.len * l.len))), x = l.x1 + l.dx * t, y = l.y1 + l.dy * t; if (!l.back && (c.x - l.x1) * l.nx + (c.y - l.y1) * l.ny <= 0) return; if (!around((c.x + x) / 2, (c.y + y) / 2, 50).some((q) => q !== l && hard(q) && over(q, c.x, c.y, c.x + (x - c.x) * 0.98, c.y + (y - c.y) * 0.98))) got.push(c); }); return got; };
  const reach = (t, r) => { let ok = false; near(t.x, t.y, r, (c) => { if (!ok && seen.has(c.k) && (Math.hypot(c.x - t.x, c.y - t.y) < 1 || way(c.x, c.y, t.x, t.y, around((c.x + t.x) / 2, (c.y + t.y) / 2, r)))) ok = true; }); return ok; };
  for (let again = true; again;) {
    again = false; seen = new Map(); sectors = new Set(); went = []; jumps = new Map(); const todo = [...ins], ok = new Map(), fit = (c) => { let v = ok.get(c.k); if (v === undefined) ok.set(c.k, v = open(c)); return v; }; for (const c of todo) seen.set(c.k, c);
    while (todo.length) {
      const c = todo.pop(); sectors.add(c.s); const i = c.k % w, j = (c.k - i) / w;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (i + di < 0 || i + di >= w || j + dj < 0 || j + dj >= h) continue; const d = cells[(j + dj) * w + i + di]; if (!d || !fit(d)) continue; const g = way(c.x, c.y, d.x, d.y, c.near); if (!g) continue;
        for (const l of g) { sectors.add(l.front.sector); sectors.add(l.back.sector); const a = l.act; if (!a || a.on !== 'walk') continue; if (fire(a)) again = true; if (a.exit) exits.add(c.k); if (a.teleport != null && map.spots[a.teleport]) jumps.set(c.k, a.teleport); }
        went.push([c.k, d.k]); if (!seen.has(d.k)) { seen.set(d.k, d); todo.push(d); }
      }
    }
    for (const t of map.things) { const k = PICKUPS[t.type] && PICKUPS[t.type].give.key; if (k && !keys.has(k) && reach(t, 32)) { keys.add(k); again = true; } }
    for (const l of uses) if (!fired.has(l.act) && pressed(l).length) { fire(l.act); again = true; }
    for (const s of S) { const m = s.machine; if (!m || worked.has(s.i)) continue; if ((m.by === 'walk' && sectors.has(s.i)) || (m.by === 'use' && (!m.key || keys.has(m.key)) && s.lines.some((i) => { const l = map.lines[i]; return l.back && l.front.sector !== l.back.sector && pressed(l).length; }))) { work(s); again = true; } }
  }
  for (const l of uses) if (l.act.exit) for (const c of pressed(l)) exits.add(c.k);
  const boss = map.things.find((t) => FRIENDS[t.type] && FRIENDS[t.type].boss); if (boss) near(boss.x, boss.y, 120, (c) => { if (seen.has(c.k)) exits.add(c.k); });

  // an arena (1 v 1, CONTRACT.md section 20) has no exit: instead every place in it must lead back to the start, so to everywhere, and so must every place to come in at
  if (map.arena) {
    exits.add(start.k); const all = [['the start', player], ...Object.entries(map.spots).filter(([k]) => k.startsWith('spawn'))];
    for (const [k, t] of all) if (!reach(t, 32)) errors.push(`${k} at (${t.x}, ${t.y}) cannot be reached`);
    all.forEach(([k, a], i) => { const s = sectorAt(map, a.x, a.y), sees = all.filter(([, b], j) => { const q = sectorAt(map, b.x, b.y); return j !== i && s && q && sight(map, a.x, a.y, s.floor0 + 44, b.x, b.y, q.floor0 + 40); }); if (sees.length === all.length - 1) errors.push(`${k} is in sight of every other place to come in at`); else if (sees.length) warnings.push(`${k} sees ${sees.map((q) => q[0]).join(', ')}`); });
    if (all.length < 4) errors.push(`only ${all.length} places to come in at: an arena needs four`);
  }

  // what was not reached, and why
  const doorWants = (k) => S.filter((s) => s.machine && s.machine.key === k);
  for (const t of map.things) {
    const k = PICKUPS[t.type] && PICKUPS[t.type].give.key, far = FRIENDS[t.type] ? 60 : DECOR[t.type] ? DECOR[t.type].r + R + 28 : 32; if (t.type === 'player') continue;
    if (reach(t, far)) { if (t.unreachable) warnings.push(`${t.type} at (${t.x}, ${t.y}) is marked unreachable but can be reached`); continue; }
    if (!t.unreachable) errors.push(k ? `the ${k} key at (${t.x}, ${t.y}) cannot be reached${doorWants(k).length ? `: is it behind its own door, ${doorWants(k).map((s) => name(map, s)).join(', ')}?` : ''}` : `${t.type} at (${t.x}, ${t.y}) cannot be reached (mark it unreachable: true if that is meant)`);
  }
  for (const s of S) if (s.machine && s.machine.key && !keys.has(s.machine.key) && !map.things.some((t) => t.type === 'key_' + s.machine.key)) errors.push(`${name(map, s)} wants the ${s.machine.key} key, but there is none in the level`);
  const way_out = map.lines.some((l) => l.act && l.act.exit); if (map.arena) ; else if (!way_out && !boss) errors.push('there is no exit'); else if (!exits.size) errors.push('the exit cannot be reached');
  for (const s of S) { if (s.secret && !sectors.has(s.i)) errors.push(`the secret ${name(map, s)} cannot be entered`); else if (!sectors.has(s.i) && !s.secret && !s.lines.some((i) => map.lines[i].block) && !map.things.some((t) => t.unreachable && sectorAt(map, t.x, t.y) === s) && s.box[2] - s.box[0] >= 32 && s.box[3] - s.box[1] >= 32) warnings.push(`${name(map, s)} is never entered`); }
  for (const a of new Set(map.lines.map((l) => l.act).filter(Boolean))) if (!fired.has(a)) { const l = map.lines.find((q) => q.act === a); errors.push(`the ${a.on === 'use' ? 'switch' : 'trigger'} at (${l.x1}, ${l.y1}) to (${l.x2}, ${l.y2}) cannot be reached`); }
  for (const s of S) if (s.machine && !worked.has(s.i) && s.machine.by !== 'tag') errors.push(`nobody can work the ${s.machine.type} of ${name(map, s)}`);
  // can the exit still be reached from everywhere he can get to?
  if (exits.size) {
    const back = new Map(); for (const [a, b] of went) { if (!back.has(b)) back.set(b, []); back.get(b).push(a); } for (const [a, spot] of jumps) { const c = nearest(map.spots[spot].x, map.spots[spot].y); if (c) { if (!back.has(c.k)) back.set(c.k, []); back.get(c.k).push(a); } }
    const good = new Set(exits), todo = [...exits]; while (todo.length) for (const a of back.get(todo.pop()) || []) if (!good.has(a)) { good.add(a); todo.push(a); }
    const lost = new Map(); for (const c of seen.values()) if (!good.has(c.k)) { const l = lost.get(c.s) || { n: 0, c }; l.n++; lost.set(c.s, l); } for (const [s, { n, c }] of lost) errors.push(`no way ${map.arena ? 'back' : 'out'}: from (${Math.round(c.x)}, ${Math.round(c.y)}) in ${name(map, S[s])} the ${map.arena ? 'start' : 'exit'} cannot be reached any more (${n} places)`);
  }

  // narrow, dark, tight
  const tight = new Map();
  for (const l of map.lines) for (const side of l.back ? [1, -1] : [1]) {
    if (l.len < 16 || !hard(l)) continue; const s = side > 0 ? l.front.sector : l.back.sector; if (!sectors.has(s)) continue;
    for (const t of [0.25, 0.5, 0.75]) { const x = l.x1 + l.dx * t, y = l.y1 + l.dy * t, nx = l.nx * side, ny = l.ny * side; for (const q of around(x + nx * 32, y + ny * 32, 40)) { if (q === l || !hard(q) || Math.abs(q.nx * nx + q.ny * ny) < 0.7 || !over(q, x + nx * 0.1, y + ny * 0.1, x + nx * 63.9, y + ny * 63.9)) continue; const d = Math.abs(((q.x1 - x) * q.nx + (q.y1 - y) * q.ny) / (nx * q.nx + ny * q.ny)), o = tight.get(s); if (!o || d < o.d) tight.set(s, { d, x: x + nx * d / 2, y: y + ny * d / 2 }); } }
  }
  for (const [s, { d, x, y }] of tight) warnings.push(`only ${Math.round(d)} wide at (${Math.round(x)}, ${Math.round(y)}) in ${name(map, S[s])}`);
  for (const s of S) if (s.light0 < 80) warnings.push(`${name(map, s)} is nearly dark: light ${s.light0}`);
  for (const t of map.things) {
    const d = DECOR[t.type], r = FRIENDS[t.type] ? FRIENDS[t.type].r : t.type === 'player' ? R : d && d.solid ? d.r : 0; if (!r) continue;
    const l = around(t.x, t.y, r).find((q) => from(q, t.x, t.y) < r - 0.5 && (!q.back || q.block || (!d && Math.abs(S[q.front.sector].floor0 - S[q.back.sector].floor0) > PLAYER.step))); if (l) warnings.push(`${t.type} at (${t.x}, ${t.y}) stands in a wall: ${Math.round(from(l, t.x, t.y))} away, it is ${r} round`);
  }
  for (const [k, n] of Object.entries(AMMO)) if (map.things.some((t) => PICKUPS[t.type] && PICKUPS[t.type].give.ammo && PICKUPS[t.type].give.ammo[k] && !PICKUPS[t.type].give.weapon && t.type !== 'bumbag') && k !== 'nuggets' && !map.things.some((t) => WEAPONS.some((g) => g && g.ammo === k && t.type === 'w_' + g.key))) warnings.push(`there are ${n.name} but nothing that shoots them (fine if an earlier level gave it)`);
  return { errors, warnings, counts: count(map), reached: sectors, cells: [...seen.values()].map((c) => ({ x: c.x, y: c.y })) };
}

/** numbers for the designer, each list on Easy, Normal, Messy */
function count(map) {
  const mid = (r) => (r[0] + r[1]) / 2;
  // clean a unit of each ammo takes off friends, if everything hits: the plainest weapon that eats it
  const worth = { nuggets: mid(WEAPONS[2].damage), scoops: mid(WEAPONS[3].damage) * WEAPONS[3].count, logs: mid(WEAPONS[5].damage) + WEAPONS[5].burst.damage / 2, gas: WEAPONS[6].cloud.persecond * WEAPONS[6].cloud.life / 2 };
  const on = (k, f) => map.things.filter((t) => t.skill <= k).reduce((v, t) => v + (f(t) || 0), 0), give = (t) => (PICKUPS[t.type] ? PICKUPS[t.type].give : {}), skills = [1, 2, 3], dmg = (o, k) => Object.entries(o || {}).reduce((v, [a, n]) => v + n * worth[a] * SKILLS[k - 1].ammo, 0);
  return {
    sectors: map.sectors.length, lines: map.lines.length, triangles: map.sectors.reduce((v, s) => v + s.tris.length / 6, 0), things: map.things.length, secrets: map.stats.secrets, friends: map.stats.friends, items: map.stats.items,
    kinds: Object.fromEntries(Object.keys(FRIENDS).map((f) => [f, skills.map((k) => on(k, (t) => t.type === f))]).filter(([, n]) => n[2])),
    need: skills.map((k) => on(k, (t) => FRIENDS[t.type] && FRIENDS[t.type].clean)), ammo: skills.map((k) => Math.round(on(k, (t) => dmg(give(t).ammo, k)))), start: Math.round(AMMO.nuggets.start * worth.nuggets), clean: skills.map((k) => on(k, (t) => give(t).clean)), coat: skills.map((k) => on(k, (t) => give(t).coat)),
  };
}
