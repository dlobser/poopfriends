// A player made of rules, for tests and for level designers: createBot(game) -> { input() }. It plays through the same input a person
// gives. It knows the whole map (a person who has played it before), where the keys lie and what each switch does; it does not know where
// friends are until it sees them. When it cannot go on it says so: bot.gaveUp is the reason, bot.goal what it was after.
import { WEAPONS, PICKUPS, FRIENDS, PLAYER, DT } from '../core/catalog.js';
import { rng, wrap, clamp } from '../core/util.js';
import { slide, sight, sectorAt, stand } from '../map/index.js';
import { createWays } from './ways.js';
import { doorNeeds } from './machines.js';
import { useful } from './pickups.js';

const TURN = 0.13, PATIENCE = 75;      // the most it turns in a step; how long it tries for one thing before it gives up

export function createBot(g, { seed = 5 } = {}) {
  const W = createWays(g), r = rng(seed), p = g.player, map = g.map, exitActs = W.levers.filter((l) => l.a.exit), boss = () => g.friends.find((f) => f.F.boss && !f.out);
  const bot = { goal: 'nothing yet', gaveUp: null, ways: W, log: [], path: null, k: 0, input };
  const out = { move: 0, strafe: 0, turn: 0, fire: false, use: false, run: false, weapon: 0 };
  let plan = null, planAt = 0, aimAt = 0, foe = null, foeSince = 0, foeClean = 0, useAt = 0, weaponAt = 0, lookAt = null, goX = 0, goY = 0, stuckAt = 0, sx = p.x, sy = p.y, wiggle = 0, wx = 0, wy = 0, wiggles = 0, waiting = 0, goalSince = 0, goalName = '', goalBest = Infinity, foes = 0;
  const shun = new Map(), ban = new Map(), was = new Map(), bored = new Map();

  /* ───────── what to do next ───────── */
  const nearestOf = (s, list) => { let best = -1, d = Infinity; for (const i of list) if (s.dist[i] < d) { d = s.dist[i]; best = i; } return best; };
  const leverGoal = (s, l, name) => { const i = nearestOf(s, l.cells.keys()); return i < 0 ? null : { cell: i, cost: s.dist[i], path: s.path(i), lever: l, at: l.cells.get(i), name }; };
  const where = (l) => `(${Math.round((l.x1 + l.x2) / 2)}, ${Math.round((l.y1 + l.y2) / 2)})`;
  function decide() {
    const from = W.here(p.x, p.y); if (from < 0) return null; const s = W.search(from), extra = errand(s); if (extra) return extra;
    const wants = []; for (const l of exitActs) { const q = l.a.on === 'walk' ? W.search(from, { allow: l.a }) : s, v = leverGoal(q, l, 'the exit'); if (v) wants.push(v); } wants.sort((a, b) => a.cost - b.cost); if (wants.length) return wants[0];
    const b = boss(); if (b && !exitActs.length) { const i = nearestOf(s, W.near(b.x, b.y, 620).filter((c) => sight(map, c.x, c.y, (c.s ? c.s.floor : 0) + 44, b.x, b.y, b.z + 50, { shots: true })).map((c) => c.i)); if (i >= 0) return { cell: i, cost: s.dist[i], path: s.path(i), name: `the ${FRIENDS[b.type].name}` }; }
    // the way is shut: what opens it? and what opens the way to that?
    const ends = new Set(); for (const l of exitActs) for (const i of l.cells.keys()) ends.add(i); if (b && !exitActs.length) for (const c of W.near(b.x, b.y, 200)) ends.add(c.i);
    const h = W.search(from, { hope: true }); let to = ends; const asked = new Set(); let why = 'no way to the exit at all';
    for (let deep = 0; deep < 16; deep++) {
      const i = nearestOf(h, to); if (i < 0) break; const path = h.path(i); let need = null; for (let k = 0; k + 1 < path.length && !need; k++) { const e = W.edge(path[k], path[k + 1]), n = e && W.needs(e, null); if (n && (n.how === 'key' || n.how === 'tag')) need = n; } if (!need) break;
      const id = need.how + (need.key || need.tag); if (asked.has(id)) { why = `the ${need.how === 'key' ? need.key + ' key' : `switch for "${need.tag}"`} lies behind what it opens`; break; } asked.add(id);
      if (need.how === 'key') { const lie = W.keys[need.key].flatMap((t) => W.around(t)); const c = nearestOf(s, lie); if (c >= 0) return { cell: c, cost: s.dist[c], path: s.path(c), name: `the ${need.key} key`, item: W.keys[need.key][0] }; to = lie; why = `the ${need.key} key cannot be got at`; }
      else { const ls = W.levers.filter((l) => l.a.tag === need.tag && !(l.a.once && l.a.done)), got = ls.map((l) => leverGoal(s, l, `the ${l.a.on === 'use' ? 'switch' : 'line'} at ${where(l.lines[0])} for "${need.tag}"`)).filter((v) => v && !(ban.get(v.lever) > g.time)).sort((x, y) => x.cost - y.cost)[0]; if (got) return got; to = new Set(ls.flatMap((l) => [...l.cells.keys()])); why = `nothing that works "${need.tag}" can be reached`; }
    }
    // no chain of reasons: try whatever has not been tried, nearest first
    const any = [...W.levers.filter((l) => !l.a.done && !l.a.exit && !l.a.secretExit && !(ban.get(l) > g.time)).map((l) => leverGoal(s, l, `the ${l.a.on === 'use' ? 'switch' : 'line'} at ${where(l.lines[0])}, to see what it does`)), ...Object.entries(W.keys).filter(([k]) => !p.keys[k]).map(([k, ts]) => { const c = nearestOf(s, ts.flatMap((t) => W.around(t))); return c < 0 ? null : { cell: c, cost: s.dist[c], path: s.path(c), name: `the ${k} key`, item: ts[0] }; })].filter(Boolean).sort((a, b) => a.cost - b.cost)[0];
    if (any) return any; bot.stuck = why; return null;
  }
  /** something worth fetching on the way? */
  function errand(s) {
    let best = null, least = 1; const few = WEAPONS.filter((w) => w && w.ammo && w.id !== 7 && p.has.includes(w.id)).reduce((v, w) => v + p.ammo[w.ammo] / { nuggets: 60, scoops: 12, logs: 8, gas: 80 }[w.ammo], 0);
    for (const it of g.items) {
      const v = it.give; if (v.key || v.map || !useful(p, v) || shun.get(it.id) > g.time) continue; let far = 0;
      const giant = g.friends.some((f) => f.F.boss && !f.out && f.state !== 'sleep'); if (v.clean && giant && p.clean < 75) far = 5000; else if (v.clean) far = p.clean < 35 ? 4000 : p.clean < 60 ? 1400 : p.clean < 85 ? 450 : 160; if (v.coat) far = Math.max(far, p.coat < 40 ? 700 : 200); if (v.weapon && !p.has.includes(v.weapon)) far = 1600; else if (v.ammo) far = Math.max(far, few < 0.6 ? 1600 : few < 1.5 ? 500 : 160); if (v.carry) far = 500; if (v.power) far = v.power === 'boots' ? 0 : 200;
      if (!far) continue; const i = nearestOf(s, W.around(it)); if (i < 0) continue; const k = s.dist[i] / far; if (k < least) { least = k; best = { cell: i, cost: s.dist[i], path: s.path(i), name: PICKUPS[it.type].name, item: it, errand: true }; }
    }
    return best;
  }

  /* ───────── getting there ───────── */
  const ghost = { x: 0, y: 0, z: 0, r: p.r, h: p.h, step: p.step, drop: Infinity };
  /** could he walk straight there, over nothing but what the path goes over? */
  let brink = false;      // brink: the last answer was no because of a drop
  /** does the floor along the way stay within a step of where he stands? falls: the drops the route itself makes, 'from>to' */
  function level(x, y, falls) {
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy), n = Math.ceil(d / 5), ox = -dy / (d || 1) * 4, oy = dx / (d || 1) * 4; let s = p.sector, h = p.z;
    for (let i = 1; i <= n; i++) {
      const px = p.x + dx * i / n, py = p.y + dy * i / n, o = sectorAt(map, px, py); if (!o) return false;
      if (o !== s) { if (o.floor < h - PLAYER.step && !falls.has(`${s ? s.i : -1}>${o.i}`)) return false; s = o; } h = o.floor;
      if (i < n) for (const k of [-1, 1]) { const q = sectorAt(map, px + ox * k, py + oy * k); if (q && q !== o && q.floor < h - PLAYER.step && !falls.has(`${o.i}>${q.i}`)) return false; }
    }
    return true;
  }
  function straight(x, y, acts, hurts, falls) {
    brink = !level(x, y, falls); if (brink) return false;
    ghost.x = p.x; ghost.y = p.y; ghost.z = p.z; const q = slide(map, ghost, x - p.x, y - p.y); if (Math.hypot(q.x - x, q.y - y) > 5 || q.hit) return false; for (const l of q.crossed) { if (l.act && l.act.on === 'walk' && !acts.has(l)) return false; if (!hurts && (map.sectors[l.front.sector].damage || map.sectors[l.back.sector].damage)) return false; } for (const s of g.solids) { const t = clamp(((s.x - p.x) * (x - p.x) + (s.y - p.y) * (y - p.y)) / ((x - p.x) ** 2 + (y - p.y) ** 2 || 1), 0, 1); if (Math.hypot(s.x - p.x - (x - p.x) * t, s.y - p.y - (y - p.y) * t) < s.r + p.r - 1) return false; } return true; }
  const go = (x, y, v = 1) => { const d = Math.hypot(x - p.x, y - p.y); if (d < 2) return; goX = (x - p.x) / d * v; goY = (y - p.y) / d * v; };
  const face = (x, y) => { lookAt = [x, y]; };
  const pressUse = () => { if (g.time - useAt > 0.45) { useAt = g.time; out.use = true; } };
  const facing = (x, y, tol = 0.2) => Math.abs(wrap(Math.atan2(y - p.y, x - p.x) - p.angle)) < tol;
  const onLine = (l, a = 0.15) => { const t = clamp(((p.x - l.x1) * l.dx + (p.y - l.y1) * l.dy) / (l.len * l.len), a, 1 - a); return [l.x1 + l.dx * t, l.y1 + l.dy * t]; };

  function follow() {
    const path = plan.path, C = W.cells; waiting = Math.max(0, waiting - DT);
    // where on the path is he? the furthest place he is at
    for (let k = Math.min(path.length - 1, bot.k + 6); k > bot.k; k--) if (Math.hypot(C[path[k]].x - p.x, C[path[k]].y - p.y) < 10) { bot.k = k; break; }
    const k = bot.k, c = C[path[k]]; if (Math.hypot(c.x - p.x, c.y - p.y) > 130) { plan = null; return; }
    // how far can he see along it? no further than the first thing that is shut
    let end = Math.min(path.length - 1, k + 16), shut = null; const acts = new Set(), falls = new Set(); let hurts = !!(c.s && c.s.damage) || !!(p.sector && p.sector.damage);
    for (let i = k; i < end; i++) { const e = W.edge(path[i], path[i + 1]); if (!e) { plan = null; return; } if (e.over) { const n = W.needs(e, plan.lever ? plan.lever.a : null); if (n === false) { plan = null; return; } if (n || e.jump) { shut = n || { how: 'jump', l: e.jump, i }; shut.i = i; end = i; break; } const o = e.over.find((q) => q.B.machine && q.B.machine.type === 'crusher' && g.works[q.B.i].st !== 'idle' && p.sector !== q.B); if (o) { let n = 2; for (let m = i + 1; m < path.length && C[path[m]].s === o.B; m++) n++; const w = g.works[o.B.i], air = o.B.ceil - o.B.floor, take = n * 16 / 430 * o.B.machine.speed; if (air < PLAYER.h + 6 + (w.st === 'down' ? take : 0)) { shut = { how: 'wait', s: o.B, l: o.l, i }; end = i; break; } } for (const q of e.over) { acts.add(q.l); if (q.A.floor - q.B.floor > PLAYER.step) falls.add(`${q.A.i}>${q.B.i}`); } } const o = C[path[i + 1]]; if (o.s && o.s.damage) hurts = true; }
    if (shut && end - k <= 2 && Math.hypot(C[path[end]].x - p.x, C[path[end]].y - p.y) < 30) { if (unlock(shut, C[path[end]], path)) return; }
    if (k >= path.length - 1 && Math.hypot(c.x - p.x, c.y - p.y) < 14) { arrive(); return; }
    let edge = false; for (const d of [end - k, 8, 4, 2, 1]) { const j = k + d; if (d < 1 || j > end) continue; const o = C[path[j]]; const ok = straight(o.x, o.y, acts, hurts, falls); edge = edge || brink; if (d === 1 || ok) { go(o.x, o.y, edge && d < 4 ? 0.55 : 1);      // slower along a brink: he slides
      face(o.x, o.y); return; } }
    go(c.x, c.y);
  }
  /** at something shut that can be seen to on the spot. true: that is what he is busy with */
  function unlock(n, c) {
    const [x, y] = onLine(n.l); stuckAt = Math.max(stuckAt, g.time - 1.5); waiting = 1; if (!goalWait) goalWait = g.time;
    if (n.how === 'jump') { const d = Math.hypot(x - p.x, y - p.y) || 1; go(x + (x - p.x) / d * 20, y + (y - p.y) / d * 20); face(x, y); return true; }
    busyAt = n.how === 'use' || n.how === 'lift'; const on = p.sector === n.s; if (Math.hypot(c.x - p.x, c.y - p.y) > 6) go(c.x, c.y, 0.5); face(x, y);
    if (n.how === 'use' || n.how === 'lift') { const s = n.s, d = doorNeeds(g, s); if (on || facing(x, y)) { if (d === 'go') pressUse(); } if (on && s.machine.by === 'walk' && g.works[s.i].st === 'high' && !g.works[s.i].armed) { waiting = 0; } }
    return true;
  }
  let goalWait = 0, busyAt = false;
  function arrive() {
    if (plan.lever) { const { line, x, y } = plan.at; if (plan.lever.a.on === 'walk') { go(x + (x - p.x) * 0.5, y + (y - p.y) * 0.5); face(x, y); if (plan.lever.a.done) plan = null; return; } busyAt = true; const [lx, ly] = onLine(line, 0.3); face(lx, ly); if (facing(lx, ly, 0.12)) { pressUse(); if (out.use) { planAt = g.time + 0.12; plan.pressed = (plan.pressed || 0) + 1; if (plan.pressed > 4 || (!plan.lever.a.exit && plan.lever.a.done)) { ban.set(plan.lever, g.time + 6); plan = null; } } } return; }
    if (plan.item) { go(plan.item.x, plan.item.y); face(plan.item.x, plan.item.y); if (plan.errand && !g.items.includes(plan.item)) { plan = null; return; } plan.here = (plan.here || 0) + DT; if (plan.here > 1.2) { shun.set(plan.item.id, g.time + 20); plan = null; } return; }
    plan.here = (plan.here || 0) + DT; if (plan.here > 1) plan = null;
  }

  /* ───────── fighting ───────── */
  function lookOut() {
    let best = null, least = Infinity; foes = 0;
    for (const f of g.friends) {
      if (f.out || (shun.get(f.id) > g.time)) continue; const d = Math.hypot(f.x - p.x, f.y - p.y); if (d > (f.state === 'sleep' ? 620 : 1100)) continue; if (!sight(map, p.x, p.y, p.z + 33, f.x, f.y, f.z + f.h * 0.6, { shots: true })) continue;
      foes++; const v = d * (f.F.boss ? 1.5 : 1) * (f.state === 'sleep' ? 1.6 : 1) * (f === foe ? 0.75 : 1); if (v < least) { least = v; best = f; }
    }
    if (best !== foe) { foe = best; foeSince = g.time; foeClean = best ? best.clean : 0; } else if (foe) { if (foe.clean < foeClean - 1) { foeClean = foe.clean; foeSince = g.time; } else if (g.time - foeSince > (p.weapon === 1 ? 5 : 9)) { const k = (bored.get(foe.id) || 0) + 1; bored.set(foe.id, k); shun.set(foe.id, g.time + 12 * 2 ** k); foe = null; } }      // cannot be got at from here (bars, a pit): leave it, each time for longer
  }
  function arm(d) {
    const A = p.ammo, can = (i) => p.has.includes(i) && A[WEAPONS[i].ammo] >= WEAPONS[i].use, big = foe.clean > 130; let w = 1;
    if (can(7) && (foe.F.boss || foes >= 4) && d > 130 && d < 700) w = 7; else if (can(3) && d < 250) w = 3; else if (can(5) && d > 230 && d < 750 && (big || foes > 2)) w = 5; else if (can(6) && A.gas > 15 && d < 280 && big && !(p.has.includes(7) && g.bosses.some((b) => !b.out))) w = 6; else if (can(4) && d < 750) w = 4; else if (can(2)) w = 2; else if (can(3) && d < 420) w = 3; else if (can(6) && d < 300) w = 6; else if (can(5) && d > 200) w = 5;
    if (w !== p.weapon && g.time > weaponAt) { weaponAt = g.time + 0.9; out.weapon = w; }
  }
  /** may he step that way? not off a ledge, into muck, over a line that does something */
  function safe(x, y) { ghost.x = p.x; ghost.y = p.y; ghost.z = p.z; const q = slide(map, ghost, x * 34, y * 34); if (Math.hypot(q.x - p.x, q.y - p.y) < 14) return false; for (const l of q.crossed) if (l.act || map.sectors[l.front.sector].damage || map.sectors[l.back.sector].damage || [l.front, l.back].some((q) => { const o = map.sectors[q.sector]; return o.machine && p.sector !== o && !(o.machine.type === 'door' && o.ceil >= o.machine.open); })) return false; return p.z - stand(map, q.x, q.y, p.r, q.z, 20, p.h).floor <= 20; }
  /** where to step while fighting: of twelve ways (and none) the one with the least coming at him, at a good distance, with room to go on */
  let dirX = 0, dirY = 0, dirAt = 0;
  function dance(f, lo, hi) {
    let best = null, least = Infinity; const bad = []; for (const s of g.shots) if (!s.mine && Math.hypot(s.x - p.x, s.y - p.y) < 800) bad.push(s);
    for (let i = -1; i < 12; i++) {
      const c = i < 0 ? 0 : Math.cos(i / 12 * 6.2832), n = i < 0 ? 0 : Math.sin(i / 12 * 6.2832); let v = r() * 5 - (c * dirX + n * dirY) * 9, x = p.x, y = p.y;
      if (i >= 0) { if (!safe(c, n)) continue; ghost.x = p.x; ghost.y = p.y; ghost.z = p.z; const q = slide(map, ghost, c * 110, n * 110), went = Math.hypot(q.x - p.x, q.y - p.y); v += (110 - went) * 0.3; x = p.x + (q.x - p.x) * 0.75; y = p.y + (q.y - p.y) * 0.75; } else v += 14;
      for (const s of bad) { const vx = s.vx - c * 470, vy = s.vy - n * 470, rx = p.x - s.x, ry = p.y - s.y, v2 = vx * vx + vy * vy || 1, t = (rx * vx + ry * vy) / v2, wide = s.burst ? 110 : 38; if (t < 0 || t > 0.9) continue; const miss = Math.hypot(rx - vx * t, ry - vy * t); if (miss < wide) v += (1 - miss / wide) * (s.burst ? 90 : 60) * (1.2 - t) + 15; }
      for (const o of g.friends) { if (o.out || o.state === 'sleep') continue; const d = Math.hypot(o.x - x, o.y - y); if (d > 700) continue; if (o === f) v += d < lo ? (lo - d) * 0.3 : d > hi ? (d - hi) * 0.06 : 0; if (o.F.stomp && d < (o.F.boss ? 185 : 155)) v += 90; else if (o.F.melee && d < 110) v += 35; else if (d < 70) v += 20; if (o.deed && o.deed.what === 'charge' && d < 500) { const k = Math.cos(o.angle), l = Math.sin(o.angle), a = (x - o.x) * k + (y - o.y) * l, w = Math.abs((x - o.x) * l - (y - o.y) * k); if (a > 0 && w < 60) v += 80 - w; } }
      if (v < least) { least = v; best = [c, n]; }
    }
    if (!best) return false; [dirX, dirY] = best; return true;
  }
  function fight() {
    const f = foe, dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy) || 1, w = WEAPONS[p.weapon], old = was.get(f.id), T = Math.min(0.9, d / w.speed); let ax = f.x, ay = f.y; if (old && g.time - old.t < 0.5) { ax += old.vx * T; ay += old.vy * T; } face(ax, ay); arm(d);
    const reach = p.weapon === 1 ? 420 : p.weapon === 6 ? 300 : p.weapon === 3 ? 520 : 1100, off = Math.abs(wrap(Math.atan2(ay - p.y, ax - p.x) - p.angle)); out.fire = d < reach && off < Math.max(0.05, Math.atan2(f.r * 0.8, d)) && !(p.weapon === 5 && d < 170);
    const low = (p.clean < 45 && plan && plan.errand) || (p.sector && p.sector.machine && p.sector.machine.type !== 'light');      // never stand and fight in a doorway, on a lift or under a crusher 
    if (low || d > reach * 0.9) return false;      // keep going, looking and throwing back over the shoulder
    const lo = f.F.boss ? 360 : f.F.big ? 260 : f.F.melee ? 230 : 150, hi = f.F.boss ? 620 : p.weapon === 3 ? 280 : 480;
    if (g.time >= dirAt) { dirAt = g.time + 0.08; if (!dance(f, lo, hi)) { dirX = dirY = 0; return false; } } goX = dirX; goY = dirY; return true;
  }

  /* ───────── one step ───────── */
  function input() {
    out.move = out.strafe = out.turn = out.weapon = 0; out.fire = out.use = out.run = false; goX = goY = 0; lookAt = null; if (g.state !== 'play' || bot.gaveUp) return out;
    if (g.steps % 6 === 0) { lookOut(); for (const f of g.friends) if (!f.out && f.state !== 'sleep') { const o = was.get(f.id); was.set(f.id, { x: f.x, y: f.y, t: g.time, vx: o ? (f.x - o.x) / (g.time - o.t || 1) : 0, vy: o ? (f.y - o.y) / (g.time - o.t || 1) : 0 }); } }
    if (!plan || g.time > planAt) {
      const old = plan; plan = decide(); planAt = g.time + 1; bot.k = 0; bot.path = plan && plan.path; if (plan && old && old.cell === plan.cell && old.name === plan.name) { plan.here = old.here; plan.pressed = old.pressed; }
      if (!plan) { if (!bot.lostAt) bot.lostAt = g.time; if (g.time - bot.lostAt > 20) give(bot.stuck || 'it cannot find a place to stand'); } else { bot.lostAt = 0; bot.goal = plan.name; if (plan.name !== goalName) { bot.log.push([+g.time.toFixed(1), plan.name]); goalName = plan.name; goalSince = g.time; goalBest = Infinity; goalWait = 0; } if (plan.cost < goalBest - 40) { goalBest = plan.cost; goalSince = g.time; } }
    }
    let busy = false; if (foe && !foe.out) { busy = fight(); if (foe.clean < foeClean) goalSince = g.time; }
    if (!busy && plan) { const look = lookAt; busyAt = false; follow(); if (look && !busyAt) lookAt = look; else if (busyAt) out.fire = false; }      // a door or a switch has to be faced, whoever is looking on
    // nowhere for a while: a step to the side, and think again
    if (Math.hypot(p.x - sx, p.y - sy) > 26 || busy) { sx = p.x; sy = p.y; stuckAt = g.time; if (!busy && g.time > wiggle + 3) wiggles = 0; }
    else if (g.time - stuckAt > (waiting > 0 ? 9 : 2.2) && g.time > wiggle) { wiggles++; wiggle = g.time + r.range(0.3, 0.7); for (let i = 0; i < 8; i++) { const a = r() * 6.283; wx = Math.cos(a); wy = Math.sin(a); if (safe(wx, wy)) break; } stuckAt = g.time; const was = plan; plan = null; if (was && was.item) shun.set(was.item.id, g.time + 10); if (wiggles > 14) give('it is stuck in one place'); }      // not that thing again for a while
    if (g.time < wiggle) { goX = wx; goY = wy; if (wiggles > 2) { const q = g.solids.find((s) => s.pot && Math.hypot(s.x - p.x, s.y - p.y) < 90); if (q) { lookAt = [q.x, q.y]; out.fire = true; } if (wiggles % 3 === 0) pressUse(); } }
    if (g.time - goalSince > PATIENCE) give('it tried for more than a minute and got no nearer');
    if (lookAt) { const d = wrap(Math.atan2(lookAt[1] - p.y, lookAt[0] - p.x) - p.angle); out.turn = clamp(d, -TURN, TURN); }
    const a = p.angle + out.turn, c = Math.cos(a), s = Math.sin(a); out.move = goX * c + goY * s; out.strafe = goX * s - goY * c; return out;
  }
  function give(why) { const s = sectorAt(map, p.x, p.y); bot.gaveUp = `${why}${W.proof.errors.length ? ` (the checker says: ${W.proof.errors[0]})` : ''}: after ${bot.goal}, standing at (${Math.round(p.x)}, ${Math.round(p.y)}, height ${Math.round(p.z)}) in sector ${s ? `${s.i} (${s.at})` : '?'}${foe ? `, with a ${foe.type} in front of it` : ''}`; }
  return bot;
}
