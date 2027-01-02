// The eight friends: asleep, woken, coming for Kengo each in its own way, throwing, flinching, flopping. Numbers: FRIENDS in the catalog.
// What each one does is in MIND (how it moves when it has seen somebody, and when it starts something) and in DEEDS (what it starts).
import { FRIENDS } from '../core/catalog.js';
import { TAU, clamp, wrap } from '../core/util.js';
import { sectorAt, sight, slide, stand, linesIn, trace } from '../map/index.js';
import { makeRoom } from './bodies.js';
import { throwShot, splat } from './shots.js';
import { soil } from './player.js';
import { callSector } from './machines.js';
import { createRoutes, opens } from './routes.js';
import { piecesOf } from './pieces.js';

const THINK = 6, SEE = 2200, CONE = Math.cos(78 * Math.PI / 180), FLY = 52, GRUDGE = 6, EARS = 1900;
const QUICK = [1.35, 1, 0.72];          // how long they rest between throws, a skill
const STRIDES = { rabbit: 0.83, penguin: 0.57 };      // one walk loop covers this much of their height

export function createFriends(g) {
  for (const t of g.map.things) {
    const F = FRIENDS[t.type]; if (!F || t.skill > g.skill) continue; const s = sectorAt(g.map, t.x, t.y); if (!s) continue;
    g.friends.push({
      id: g.newId(), type: t.type, x: t.x, y: t.y, z: s.floor + 0, angle: t.angle, home: t, F, r: F.r, h: F.h, step: 20, drop: F.flies ? Infinity : 24, flies: !!F.flies,
      clean: F.clean, full: F.clean, state: 'sleep', t: 0, out: false, down: false, ambush: t.ambush, sector: s, slot: g.friends.length % THINK, size: null, via: { x: 0, y: 0, end: false, none: false }, how: '',
      foe: null, foeUntil: 0, sees: false, seenAt: -99, lx: 0, ly: 0, dist: 9999, trail: 0, cool: 0, deed: null, walked: 0, going: false, speed: 0, kx: 0, ky: 0, vz: 0, free: 0, stuck: 0, still: 0, slipTo: 0, tries: 0, round: 0, roundTo: 0, side: 1, zig: 0, zigTo: 0, alt: 0, winceAt: -9, move: 'stand', f: 0, shown: null, cloudAt: 0,
    });
  }
  const kinds = [...new Set(g.friends.filter((f) => !f.flies).map((f) => f.type))]; g.routes = kinds.length ? createRoutes(g, kinds.map((k) => [k, FRIENDS[k]])) : null; for (const f of g.friends) f.size = g.routes && !f.flies ? g.routes.of(f.type) : null;
  g.stats.friends = g.friends.length; g.bosses = g.friends.filter((f) => f.F.boss); g.heard = { at: -9, s: null }; g.calmAt = 0;
}

/* ───────── waking ───────── */
export function wake(g, f, pause = 0.35 + g.r() * 0.35) {
  if (f.state !== 'sleep' || f.out) return; f.state = 'woke'; f.t = pause; f.cool = 0.3 + g.r() * 0.8; f.seenAt = g.time; f.lx = g.player.x; f.ly = g.player.y; f.trail = g.player.crumb; g.emit('woke', f.x, f.y, f.z + f.h, { who: f.type, id: f.id });
}
/** a shot is heard from place to place through what is open now, and no further than two doors deep */
export function noise(g) {
  const p = g.player, H = g.heard; if (g.time - H.at < 0.2) return; H.at = g.time; if (!p.sector || !g.friends.some((f) => f.state === 'sleep' && !f.ambush)) return;
  const P = piecesOf(g.map), from = P.at(p.x, p.y, p.sector), far = new Map([[from, 0]]), todo = [from];      // by pieces, not sectors: the two halves of a doorway are one sector
  while (todo.length) {
    const a = todo.shift(), s = a.s, n = far.get(a);
    for (const b of a.near) {
      const o = b.s, m = n + (o.machine && o.machine.type === 'door' ? 1 : 0); if (m > 2 || (far.has(b) && far.get(b) <= m)) continue;
      if (Math.min(s.ceil, o.ceil) - Math.max(s.floor, o.floor) <= 4) continue; far.set(b, m); todo.push(b);
    }
  }
  for (const f of g.friends) if (f.state === 'sleep' && !f.ambush && f.sector && Math.hypot(f.x - p.x, f.y - p.y) < EARS && far.has(P.at(f.x, f.y, f.sector))) wake(g, f, 0.3 + g.r() * 0.9);
}

/* ───────── being covered ───────── */
/** poop on a friend. o: { by: who threw it, tint, dx, dy: which way it came, push, soft: it does not flinch, quiet: the splash was told already } */
export function cover(g, f, amount, o) {
  if (g.duel) { g.duel.hurt(f, amount, o); return; }      // two players (js/duel): other rules
  if (f.out || !(amount > 0)) return; f.clean -= amount; const mud = f.mud || (f.mud = [0, 0, 0, 0, 0]); mud[o.tint || 0] += amount; f.tint = mud.indexOf(Math.max(...mud)); const by = o.by;      // tint: the colour there is most of
  if (!o.quiet) splat(g, f, f.x, f.y, f.z + f.h * 0.6, o.dx, o.dy, amount, 30, o.tint, 'friend');
  if (o.push) { const d = Math.hypot(o.dx, o.dy) || 1, k = o.push * 1.8 * (18 / f.r) * (f.F.big ? 0.4 : 1); f.kx = clamp(f.kx + o.dx / d * k, -500, 500); f.ky = clamp(f.ky + o.dy / d * k, -500, 500); }
  if (f.clean <= 0) { flop(g, f); return; }
  if (f.state === 'sleep') wake(g, f, 0.12);
  if (by && by !== g.player && by !== f && by.F && !by.out && !f.F.boss && !by.F.boss) { f.foe = by; f.foeUntil = g.time + GRUDGE; } else if (by === g.player) { f.foe = null; f.seenAt = g.time; f.lx = g.player.x; f.ly = g.player.y; f.trail = g.player.crumb; }
  if (!o.soft && g.time - f.winceAt > 0.35 && g.r() < f.F.wince) { f.winceAt = g.time; if (f.state !== 'hurt') g.emit('hurt', f.x, f.y, f.z + f.h, { who: f.type, id: f.id }); f.state = 'hurt'; f.t = 0.28; f.deed = null; f.cool = Math.max(f.cool, 0.25); }
  else if (!o.soft && g.time - f.winceAt > 0.7) { f.winceAt = g.time - 0.35; g.emit('hurt', f.x, f.y, f.z + f.h, { who: f.type, id: f.id }); }
}
function flop(g, f) {
  f.clean = 0; f.out = true; f.state = 'flop'; f.t = 0; f.deed = null; f.vz = 0; g.stats.covered++; g.emit('flop', f.x, f.y, f.z + f.h * 0.5, { who: f.type, id: f.id });
  g.emit('spray', f.x, f.y, f.z + f.h * 0.6, { vx: 0, vy: 0, vz: 200, amount: Math.round(10 + f.r * 0.8), tint: f.tint || 0, all: true });
  if (f.F.boss && g.bosses.every((b) => b.out)) { g.bossAt = g.time; }
}

/* ───────── every step ───────── */
export function stepFriends(g, dt) {
  if (g.routes && g.state === 'play') g.routes.step();
  let heat = 0; const p = g.player;
  for (const f of g.friends) {
    if (f.out) { lie(g, f, dt); continue; }
    if (f.state === 'sleep') { if (g.works[f.sector.i].moving || f.z !== f.sector.floor) { f.z = f.sector.floor; } if ((g.steps + f.slot) % THINK === 0 && g.state === 'play') look(g, f); show(f, 'stand', 0); continue; }
    if ((g.steps + f.slot) % THINK === 0) think(g, f);
    f.t -= dt; f.cool -= dt; f.going = false; f.fast = 1; f.shown = null;
    const foe = f.target || p;
    if (g.state !== 'play') { f.deed = null; f.state = 'go'; turn(f, Math.atan2(p.y - f.y, p.x - f.x), dt * 4); go(g, f, 0, 0, 0, dt); show(f, 'stand', 0); continue; }
    switch (f.state) {
      case 'woke': turn(f, Math.atan2(foe.y - f.y, foe.x - f.x), dt * 9); go(g, f, 0, 0, 0, dt); if (f.t <= 0) f.state = 'go'; break;
      case 'hurt': go(g, f, 0, 0, 0, dt); f.shown = ['hurt', 0]; if (f.t <= 0) f.state = 'go'; break;
      case 'daze': go(g, f, 0, 0, 0, dt); f.shown = [f.t > 0.5 ? 'hurt' : 'stand', 0]; if (f.t <= 0) f.state = 'go'; break;
      case 'deed': DEEDS[f.deed.what](g, f, foe, f.deed, dt); if (f.deed && f.deed.over) { if (f.deed.rest2) cools(g, f, ...f.deed.rest2); f.deed = null; if (f.state === 'deed') f.state = 'go'; } break;
      default: come(g, f, foe, dt);
    }
    if (f.shown) show(f, f.shown[0], f.shown[1]); else if (f.going && f.speed > 8) show(f, 'walk', f.walked / (f.h * (STRIDES[f.type] || 1))); else if (f.flies) show(f, 'walk', g.time * 1.9 + f.id * 0.37); else show(f, 'stand', 0);
    if (f.flies && f.going && !f.shown) show(f, 'walk', g.time * 2.4 + f.id * 0.37);
    if (g.time - f.seenAt < 4) heat += (f.F.boss ? 1 : f.F.big ? 0.6 : 0.34) * clamp(1.15 - Math.hypot(f.x - p.x, f.y - p.y) / 1100, 0, 1);
  }
  heat = g.state === 'play' ? Math.min(1, heat) : 0; g.heat += (heat - g.heat) * (1 - Math.exp(-dt / (heat > g.heat ? 0.5 : 2.5))); if (g.heat < 0.001) g.heat = 0;
  if (g.bossAt && g.time - g.bossAt >= 3) g.finish(p.x, p.y, p.z);
}
const show = (f, move, k) => { f.move = move; f.f = k; };
const pose = (i) => (i + 0.5) / 4;      // one of the four throw pictures, or flop
const turn = (f, to, most) => { f.angle = wrap(f.angle + clamp(wrap(to - f.angle), -most, most)); };

function lie(g, f, dt) {
  f.t += dt; const s = f.sector, at = s ? s.floor : f.z; if (f.z > at + 0.5) { f.vz -= 900 * dt; f.z = Math.max(at, f.z + f.vz * dt); } else { f.z = at; f.vz = 0; }
  if (f.kx || f.ky) { const k = Math.exp(-dt / 0.18); f.kx *= k; f.ky *= k; if (Math.hypot(f.kx, f.ky) < 8) f.kx = f.ky = 0; else { const q = slide(g.map, f, f.kx * dt, f.ky * dt); f.x = q.x; f.y = q.y; f.sector = sectorAt(g.map, f.x, f.y) || f.sector; } }
  if (f.t < 0.62) { show(f, 'flop', f.t / 0.62); return; }
  if (!f.down) { f.down = true; f.state = 'down'; const d = trace(g.map, f.x, f.y, f.z + 8, f.x, f.y, f.z - 40); if (d && !d.sky) g.emit('land', d.x, d.y, d.z, { nx: 0, ny: 0, nz: 1, size: f.r * 4.2, tint: f.tint || 0, kind: 'floor', line: null, side: 0, part: null, sector: d.sector }); }
  show(f, 'down', 0);
}

/** asleep: does it see him? */
function look(g, f) {
  const p = g.player, dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy); if (d > SEE) return;
  if (!f.ambush && d > 44 && (dx * Math.cos(f.angle) + dy * Math.sin(f.angle)) < CONE * d) return;
  if (sight(g.map, f.x, f.y, f.z + f.h * 0.8, p.x, p.y, p.z + 44)) wake(g, f);
}
/** awake, ten times a second: whom it is after, whether it sees them, and where to go if not */
function think(g, f) {
  const p = g.player; if (f.foe && (f.foe.out || g.time > f.foeUntil)) f.foe = null; const q = f.target = f.foe || p, map = g.map;
  f.dist = Math.hypot(q.x - f.x, q.y - f.y); f.sees = f.dist < SEE && sight(map, f.x, f.y, f.z + f.h * 0.7, q.x, q.y, q.z + q.h * 0.65, { shots: true });
  if (f.sees) { f.seenAt = g.time; f.lx = q.x; f.ly = q.y; if (q === p) f.trail = p.crumb; }
  else if (q === p) {      // follow his trail from where he was last seen
    if (Math.hypot(f.lx - f.x, f.ly - f.y) < 40 || f.stuck > 0.6) { const c = p.crumbs.find((o) => o.n > f.trail); if (c) { f.trail = c.n; f.lx = c.x; f.ly = c.y; } }
  }
  plan(g, f, q);
  // room all round? then the next steps need not ask about walls
  f.free = 0; const s = f.sector; if (s && !f.flies && !g.works[s.i].m && f.z === s.floor && s.ceil - s.floor >= f.h) { let near = false; const R = f.r + 34; linesIn(map, f.x - R, f.y - R, f.x + R, f.y + R, () => { near = true; }); if (!near) f.free = 33; }
  // bored: has not seen him for a long while
  if (!f.sees && g.time - f.seenAt > (f.how === 'way' ? 60 : 25) && f.dist > 700 && !f.F.boss) { f.state = 'sleep'; f.deed = null; f.ambush = false; if (!f.flies) return; }
}

/** how to get at him: '' straight (or nobody knows), 'way' by the next place on a way round, 'wait' when this is as near as it can get */
function plan(g, f, q) {
  const C = f.size, p = g.player; f.how = ''; if (!C) return; if (q !== p && !f.sees) { f.foe = null; return; }
  // not one inside the other: whoever stands too close is eased apart
  for (const o of g.friends) { if (o === f || o.out || o.flies) continue; const dx = f.x - o.x, dy = f.y - o.y, R = (f.r + o.r) * 0.86; if (dx * dx + dy * dy >= R * R || Math.abs(f.z - o.z) > 40) continue; const d = Math.hypot(dx, dy) || 1, k = 70 * (d > 0.5 ? 1 / d : 1); f.kx += (d > 0.5 ? dx : Math.cos(f.id)) * k; f.ky += (d > 0.5 ? dy : Math.sin(f.id)) * k; }
  const c = g.routes.here(C, f.x, f.y, f.z); if (c < 0) return;
  if (f.sees && g.routes.straight(C, c, q.x, q.y, q.r + C.r + 24)) return; if (q !== p) return;
  if (g.routes.ask(C, c, f.via)) f.how = f.via.end ? 'wait' : 'way';
}

/** moves it: mx, my a direction, speed units a second */
function go(g, f, mx, my, speed, dt) {
  const map = g.map, k = Math.exp(-dt / 0.15); let dx = mx * speed * dt, dy = my * speed * dt; const want = Math.hypot(dx, dy);
  if (f.kx || f.ky) { dx += f.kx * dt; dy += f.ky * dt; f.kx *= k; f.ky *= k; if (Math.abs(f.kx) + Math.abs(f.ky) < 6) f.kx = f.ky = 0; }
  const ox = f.x, oy = f.y; let hit = null, high = f.z, whole = false;
  if (dx || dy) {
    if (f.still > 1.2 && !f.flies && g.time > f.slipTo && g.solids.some((q) => Math.hypot(q.x - f.x, q.y - f.y) < q.r + f.r - 2) && !g.friends.some((o) => o !== f && !o.out && Math.hypot(o.x - f.x, o.y - f.y) < o.r + f.r + 8) && f.dist > 90) f.slipTo = g.time + 0.8;      // wedged behind a plant: for a moment it may squeeze past
    const to = f.flies || g.time < f.slipTo ? { x: f.x + dx, y: f.y + dy } : makeRoom(g, f, f.x + dx, f.y + dy); dx = to.x - f.x; dy = to.y - f.y; const len = Math.sqrt(dx * dx + dy * dy);
    if (f.free > len) { f.free -= len; f.x += dx; f.y += dy; whole = true; }
    else { const q = slide(map, f, dx, dy); f.x = q.x; f.y = q.y; hit = q.hit; high = q.z; f.sector = sectorAt(map, f.x, f.y) || f.sector; }
  }
  const s = f.sector, fell = f.z;
  if (f.flies) { const want = Math.min(s.floor + (f.alt || FLY), s.ceil - f.h - 3); f.z = Math.max(s.floor, Math.max(high, f.z + clamp(want - f.z, -150 * dt, 150 * dt))); if (f.z + f.h > s.ceil) f.z = Math.max(s.floor, s.ceil - f.h); }
  else if (whole) f.z = s.floor;
  else if (dx || dy || f.vz || g.works[s.i].moving || f.z !== s.floor) { const at = stand(map, f.x, f.y, f.r, high, 20, f.h).floor; if (at >= f.z || fell - at <= 24) { f.z = at; f.vz = 0; } else { f.vz -= 900 * dt; f.z = Math.max(at, f.z + f.vz * dt); if (f.z === at) f.vz = 0; } }
  const gone = Math.hypot(f.x - ox, f.y - oy); f.walked += gone; f.speed = gone / dt; f.going = want > 0;
  f.still = want && gone < want * 0.2 ? f.still + dt : 0;
  if (!want) return hit;
  if (((f.x - ox) * mx + (f.y - oy) * my) < want * 0.35) f.stuck += dt; else { f.stuck = Math.max(0, f.stuck - dt * 2); if (!f.stuck && g.time > f.roundTo) f.tries = 0; }
  if (hit && hit.back) for (const q of [hit.front, hit.back]) { const o = map.sectors[q.sector], m = o.machine; if (m && opens(map, o) && (g.works[o.i].st === 'idle' || g.works[o.i].st === 'closing') && o.ceil < m.open) { callSector(g, o, 'friend'); f.stuck = 0; } else if (m && m.type === 'door' && g.works[o.i].st === 'opening') f.stuck = 0; }
  return hit;
}
/** towards a place, going round what is in the way: when it gets nowhere it turns aside for a moment, one side and then the other */
function head(g, f, mx, my, speed, dt) {
  if (f.how === 'wait') { const q = f.target || g.player; turn(f, f.sees ? Math.atan2(q.y - f.y, q.x - f.x) : Math.atan2(f.ly - f.y, f.lx - f.x), dt * 5); f.stuck = 0; return go(g, f, 0, 0, 0, dt); }
  if (f.how === 'way') { const dx = f.via.x - f.x, dy = f.via.y - f.y, d = Math.hypot(dx, dy); if (d > 3) { mx = dx / d; my = dy / d; } }
  if (f.stuck > 0.16 && g.time > f.roundTo) { f.tries++; if (f.tries > 1) f.side = -f.side; else f.side = g.r.sign(); f.round = f.side * g.r.range(0.9, 1.5 + 0.3 * Math.min(4, f.tries)); f.roundTo = g.time + g.r.range(60, 110) * Math.min(4, f.tries) / speed; f.stuck = 0; }
  if (g.time < f.roundTo) { const c = Math.cos(f.round), s = Math.sin(f.round); [mx, my] = [mx * c - my * s, mx * s + my * c]; }
  turn(f, Math.atan2(my, mx), dt * 8); return go(g, f, mx, my, speed, dt);
}

/* ───────── how each one comes ───────── */
const start = (g, f, what, wind, o) => { f.state = 'deed'; f.deed = { what, t: 0, wind, step: 0, n: 0, over: false, ...o }; };
const cools = (g, f, a, b) => { f.cool = g.r.range(a, b) * QUICK[g.skill - 1]; };
const level = (f, q) => Math.abs(f.z - q.z) < 40;

function come(g, f, q, dt) {
  const F = f.F; let dx, dy;
  if (f.sector.machine && f.sector.machine.type !== 'light' && Math.hypot(q.x - f.x, q.y - f.y) > 130 && f.cool < 0.2) f.cool = 0.2;      // not in a doorway: others want to come through
  if (!f.sees && f.how) { head(g, f, 0, 0, F.speed, dt); return; }
  if (!f.sees) {      // to the last place it knows of
    dx = f.lx - f.x; dy = f.ly - f.y; const d = Math.hypot(dx, dy); if (d < 14) { f.stuck += dt; go(g, f, 0, 0, 0, dt); return; } f.alt = FLY; head(g, f, dx / d, dy / d, F.speed * (f.type === 'rabbit' ? 0.9 : 1), dt); return;
  }
  dx = q.x - f.x; dy = q.y - f.y; const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d; MIND[f.type](g, f, q, d, ux, uy, dt);
}
const MIND = {
  // in fast, this way and that, and a slap; then a hop back out
  rabbit(g, f, q, d, ux, uy, dt) {
    if (d < f.r + q.r + 20 && level(f, q)) { if (f.cool <= 0) { start(g, f, 'slap', 0.2); return; } turn(f, Math.atan2(uy, ux), dt * 10); go(g, f, 0, 0, 0, dt); return; }
    if (g.time > f.zigTo) { f.zigTo = g.time + g.r.range(0.28, 0.6); f.zig = (f.zig > 0 ? -1 : 1) * g.r.range(0.5, 1.05); } const z = d < 90 ? 0 : f.zig, c = Math.cos(z), s = Math.sin(z);
    const hop = 0.75 + 0.5 * Math.abs(Math.sin(f.walked / (f.h * 0.83) * Math.PI)); head(g, f, ux * c - uy * s, ux * s + uy * c, f.F.speed * hop, dt);
  },
  // waddles up and lobs
  penguin(g, f, q, d, ux, uy, dt) { if (f.cool <= 0 && d < 900) { start(g, f, 'throw', 0.5, { rest: 0.5 }); cools(g, f, 1.5, 2.6); return; } if (d > 130) head(g, f, ux, uy, f.F.speed, dt); else { turn(f, Math.atan2(uy, ux), dt * 7); go(g, f, 0, 0, 0, dt); } },
  // keeps its distance: in when too far, backwards when too near, sideways in between
  goose(g, f, q, d, ux, uy, dt) {
    if (f.cool <= 0 && d < 1500 && d > 90) { start(g, f, 'throw', 0.7, { rest: 0.35, lead: 0.35 }); cools(g, f, 1.6, 2.6); return; }
    if (d < 340) { turn(f, Math.atan2(uy, ux), dt * 7); const a = f.stuck > 0.2 ? f.side * 1.2 : 0, c = Math.cos(a), s = Math.sin(a); if (f.stuck > 0.9) { f.stuck = 0.25; f.side = -f.side; } go(g, f, -(ux * c - uy * s), -(ux * s + uy * c), f.F.speed * 1.15, dt); }
    else if (d > 620) head(g, f, ux, uy, f.F.speed, dt);
    else { if (f.stuck > 0.2 || g.time > f.zigTo) { f.side = -f.side; f.stuck = 0; f.zigTo = g.time + g.r.range(1.2, 2.6); } turn(f, Math.atan2(uy, ux), dt * 7); go(g, f, -uy * f.side, ux * f.side, f.F.speed * 0.6, dt); }
  },
  // circles at head height, then a straight run over the top
  bird(g, f, q, d, ux, uy, dt) {
    f.alt = FLY; if (f.cool <= 0 && d < 330 && d > 60) { start(g, f, 'swoop', 0.32, { dx: ux, dy: uy, far: d }); cools(g, f, 1.1, 2.0); return; }
    const near = clamp((d - 210) / 120, -1, 1); if (g.time > f.zigTo) { f.zigTo = g.time + g.r.range(1.5, 3); f.side = g.r.sign(); } if (f.stuck > 0.25) { f.side = -f.side; f.stuck = 0; }
    let mx = ux * near - uy * f.side * 0.9, my = uy * near + ux * f.side * 0.9; const m = Math.hypot(mx, my) || 1; mx /= m; my /= m; turn(f, Math.atan2(my, mx), dt * 6); go(g, f, mx, my, f.F.speed, dt);
  },
  // plods; three pats in a fan
  cow(g, f, q, d, ux, uy, dt) { if (f.cool <= 0 && d < 500) { start(g, f, 'throw', 0.95, { rest: 0.8 }); cools(g, f, 1.7, 2.8); return; } if (d > 110) head(g, f, ux, uy, f.F.speed, dt); else { turn(f, Math.atan2(uy, ux), dt * 4); go(g, f, 0, 0, 0, dt); } },
  // trots up until it has a clear run, then goes
  wombat(g, f, q, d, ux, uy, dt) { if (f.cool <= 0 && d < 620 && level(f, q)) { start(g, f, 'charge', d < 90 ? 0.4 : 0.7); return; } if (d > f.r + q.r + 14) head(g, f, ux, uy, f.F.speed, dt); else { turn(f, Math.atan2(uy, ux), dt * 5); go(g, f, 0, 0, 0, dt); } },
  elephant(g, f, q, d, ux, uy, dt) {
    if (f.cool <= 0 && d < 125 && level(f, q)) { start(g, f, 'stomp', 0.6, { reach: 125 }); cools(g, f, 0.7, 1.2); return; } if (f.cool <= 0 && d < 640) { start(g, f, 'hose', 0.9); cools(g, f, 1.8, 2.8); return; }
    if (d > 90) head(g, f, ux, uy, f.F.speed, dt); else { turn(f, Math.atan2(uy, ux), dt * 3); go(g, f, 0, 0, 0, dt); }
  },
  // near: stomp. Middle: the tail. Far: big ones that burst. Half covered it gets cross and rests less
  hippo(g, f, q, d, ux, uy, dt) {
    const cross = f.clean < f.full / 2 ? 0.65 : 1, rest = [1.1 * cross, 1.9 * cross];
    if (f.cool <= 0) { if (d < 150 && level(f, q)) { start(g, f, 'stomp', 0.65, { reach: 150, rest2: [0.5 * cross, 0.9 * cross] }); return; } if (d < 480 && g.r() < 0.6) start(g, f, 'spin', 0.8, { rest2: rest }); else if (d < 1500) start(g, f, 'lobs', 0.8, { count: cross < 1 ? 3 : 2, rest2: rest }); if (f.state === 'deed') return; }
    if (d > 110) head(g, f, ux, uy, f.F.speed * (cross < 1 ? 1.35 : 1), dt); else { turn(f, Math.atan2(uy, ux), dt * 3); go(g, f, 0, 0, 0, dt); }
  },
};

/* ───────── what they do ───────── */
/** a poop from f to where q is (lead: a part of how far it will have gone by then). a: turned aside by; up: where on its body it leaves */
function fling(g, f, q, o = {}) {
  const F = f.F, v = o.speed || F.shotSpeed, z = f.z + f.h * (o.up ?? 0.62); let tx = q.x, ty = q.y; const arc = o.arc ?? F.arc;
  if (o.lead && q.vx !== undefined) { const T = f.dist / v; tx += q.vx * T * o.lead; ty += q.vy * T * o.lead; }
  const a = (o.angle ?? Math.atan2(ty - f.y, tx - f.x)) + (o.a || 0), d = Math.max(24, o.far ?? Math.hypot(tx - f.x, ty - f.y)), T = d / v, vz = clamp((q.z + q.h * 0.6 - z) / T + arc * T / 2, -v, v * 1.1);
  return throwShot(g, { owner: f, x: f.x, y: f.y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz, arc, damage: F.damage || [5, 9], size: o.size || (F.big ? 30 : 28), tint: F.tint, sprite: o.sprite || F.shot, scale: o.scale || 1, fat: o.fat || 5, burst: o.burst || null }, f.r);
}
const cry = (g, f) => g.emit('throw', f.x, f.y, f.z + f.h * 0.7, { who: f.type, id: f.id });
/** hits q with no poop in the air: a slap, a charge, a stomp */
function bump(g, f, q, [a, b], push) {
  const n = g.r.range(a, b), dx = q.x - f.x, dy = q.y - f.y, d = Math.hypot(dx, dy) || 1, x = q.x - dx / d * q.r, y = q.y - dy / d * q.r, z = q.z + Math.min(40, q.h * 0.6);
  if (q === g.player) { splat(g, q, x, y, z, dx, dy, n, 30, f.F.tint, 'player'); q.kx += dx / d * push; q.ky += dy / d * push; soil(g, n * g.SK.hurt, f, { tint: f.F.tint }); } else { splat(g, q, x, y, z, dx, dy, n, 30, f.F.tint, 'friend'); cover(g, q, n, { by: f, tint: f.F.tint, dx, dy, push, quiet: true }); }
}
const DEEDS = {
  slap(g, f, q, D, dt) {
    D.t += dt; const d = Math.hypot(q.x - f.x, q.y - f.y); if (D.t < D.wind) { turn(f, Math.atan2(q.y - f.y, q.x - f.x), dt * 9); go(g, f, 0, 0, 0, dt); f.shown = ['throw', pose(D.t < D.wind / 2 ? 0 : 1)]; return; }
    if (!D.step) { D.step = 1; cry(g, f); if (d < f.r + q.r + 30 && level(f, q)) bump(g, f, q, f.F.melee, 60); D.back = f.angle + Math.PI + g.r.range(-0.7, 0.7); }
    if (D.t < D.wind + 0.14) { go(g, f, 0, 0, 0, dt); f.shown = ['throw', pose(2)]; return; }
    go(g, f, Math.cos(D.back), Math.sin(D.back), f.F.speed, dt); if (D.t > D.wind + 0.14 + 0.3) { D.over = true; f.cool = 0.15 * QUICK[g.skill - 1]; }
  },
  throw(g, f, q, D, dt) {
    D.t += dt; go(g, f, 0, 0, 0, dt); const late = D.t - D.wind; if (late < 0.16) turn(f, Math.atan2(q.y - f.y, q.x - f.x), dt * (f.type === 'cow' ? 5.5 : 7));
    if (late < 0) { f.shown = ['throw', pose(D.t < D.wind * 0.55 ? 0 : 1)]; return; }
    if (!D.step) { D.step = 1; cry(g, f); const n = f.F.count || 1; for (let i = 0; i < n; i++) fling(g, f, q, { a: n > 1 ? (i - (n - 1) / 2) * f.F.fan : 0, lead: D.lead, scale: f.type === 'goose' ? 1.3 : 1.15, up: f.type === 'goose' ? 0.85 : 0.62 }); }
    f.shown = late < 0.18 ? ['throw', pose(2)] : late < 0.4 ? ['throw', pose(3)] : ['stand', 0]; if (late > D.rest * QUICK[g.skill - 1]) D.over = true;
  },
  // a straight run over where he was when it began; one drop on the way
  swoop(g, f, q, D, dt) {
    D.t += dt; f.alt = 84; if (D.t < D.wind) { turn(f, Math.atan2(q.y - f.y, q.x - f.x), dt * 9); D.dx = Math.cos(f.angle); D.dy = Math.sin(f.angle); D.far = Math.hypot(q.x - f.x, q.y - f.y); D.x = f.x; D.y = f.y; go(g, f, 0, 0, 0, dt); f.shown = ['throw', pose(D.t < D.wind / 2 ? 0 : 1)]; return; }
    const v = f.F.speed * 1.45; go(g, f, D.dx, D.dy, v, dt); const gone = (f.x - D.x) * D.dx + (f.y - D.y) * D.dy, fall = Math.sqrt(Math.max(0.01, 2 * Math.max(6, f.z - q.z - 30) / f.F.arc));
    if (!D.step && (gone >= D.far - v * 0.55 * fall - 4 || f.stuck > 0.1)) { D.step = 1; D.at = D.t; cry(g, f); throwShot(g, { owner: f, x: f.x, y: f.y, z: f.z + 4, vx: D.dx * v * 0.55, vy: D.dy * v * 0.55, vz: 0, arc: f.F.arc, damage: f.F.damage, size: 34, tint: f.F.tint, sprite: f.F.shot, scale: 1.25, fat: 6 }); }
    f.shown = D.step && D.t - D.at < 0.15 ? ['throw', pose(2)] : ['walk', g.time * 3]; if (gone > D.far + 190 || f.stuck > 0.25 || D.t > 3) D.over = true;
  },
  // head down, then straight on. It cannot turn: past him, or into a wall, and it has to gather itself
  charge(g, f, q, D, dt) {
    D.t += dt; if (D.t < D.wind) { if (D.t < D.wind - 0.12) turn(f, Math.atan2(q.y - f.y, q.x - f.x), dt * 6); go(g, f, 0, 0, 0, dt); f.shown = ['throw', pose(D.t < D.wind / 2 ? 0 : 1)]; return; }
    if (!D.step) { D.step = 1; cry(g, f); D.dx = Math.cos(f.angle); D.dy = Math.sin(f.angle); D.far = f.dist + 190; D.from = f.walked; f.stuck = 0; }
    if (D.step === 1) {
      const ran = D.t - D.wind, v = f.F.charge * Math.min(1, 0.35 + ran * 4); let met = null; for (const b of [g.player, ...g.friends]) if (b !== f && !b.out && !b.flopped && Math.abs(b.z - f.z) < 40 && Math.hypot(b.x - f.x - D.dx * 8, b.y - f.y - D.dy * 8) < (b.r + f.r) * 0.92 + 6 && (b.x - f.x) * D.dx + (b.y - f.y) * D.dy > 0) { met = b; break; }
      if (met) { bump(g, f, met, f.F.melee, 420); D.step = 2; D.end = D.t + 0.75; return; }
      const hit = go(g, f, D.dx, D.dy, v, dt); f.shown = ['throw', pose(2)]; if (f.stuck > 0.07) { D.step = 2; f.state = 'daze'; f.t = 1.1; f.deed = null; f.cool = 0.9 * QUICK[g.skill - 1]; g.puff('puff', f.x + D.dx * f.r, f.y + D.dy * f.r, f.z + 34, 1.8); g.emit('hurt', f.x, f.y, f.z + 40, { who: f.type, id: f.id }); return hit; }
      if (f.walked - D.from > D.far || ran > 1.8) { D.step = 2; D.end = D.t + 0.85; D.v = v; } return;
    }
    D.v = (D.v || 0) * Math.exp(-dt / 0.16); go(g, f, D.dx, D.dy, D.v, dt); f.shown = ['throw', pose(3)]; if (D.t > D.end) { D.over = true; f.cool = g.r.range(0.6, 1.3) * QUICK[g.skill - 1]; }
  },
  // eight quick ones, swept across him from one side to the other
  hose(g, f, q, D, dt) {
    D.t += dt; go(g, f, 0, 0, 0, dt); const to = Math.atan2(q.y - f.y, q.x - f.x); if (D.t < D.wind) { turn(f, to, dt * 4); D.to = to; D.way = D.way || g.r.sign(); f.shown = ['throw', pose(D.t < D.wind / 2 ? 0 : 1)]; return; }
    const n = f.F.burstOf, k = D.t - D.wind; if (!D.step) { D.step = 1; cry(g, f); } turn(f, D.to, dt * 4);
    while (D.n < n && k >= D.n * 0.085) { const w = D.n / (n - 1) * 2 - 1, wide = clamp(130 / Math.max(60, f.dist), 0.12, 0.4); fling(g, f, q, { angle: D.to + w * D.way * wide, up: 0.6, size: 24 }); D.n++; }
    f.shown = D.n < n ? ['throw', pose(2)] : ['throw', pose(3)]; if (D.n >= n && k > n * 0.085 + 0.5 * QUICK[g.skill - 1]) D.over = true;
  },
  stomp(g, f, q, D, dt) {
    D.t += dt; go(g, f, 0, 0, 0, dt); if (D.t < D.wind) { turn(f, Math.atan2(q.y - f.y, q.x - f.x), dt * 3); f.shown = ['stomp', D.t < D.wind / 2 ? 0.1 : 0.5]; return; }
    if (!D.step) {
      D.step = 1; cry(g, f); g.emit('stomp', f.x, f.y, f.z, { who: f.type, id: f.id, radius: D.reach }); g.puff('puff', f.x + Math.cos(f.angle) * f.r, f.y + Math.sin(f.angle) * f.r, f.z + 12, 3);
      for (const b of [g.player, ...g.friends]) if (b !== f && !b.out && !b.flopped && !b.flies && Math.abs(b.z - f.z) < 30 && Math.hypot(b.x - f.x, b.y - f.y) < D.reach && (b === q || b === g.player)) bump(g, f, b, f.F.stomp, 320);
    }
    f.shown = ['stomp', 0.9]; if (D.t > D.wind + 0.55) D.over = true;
  },
  // round and round, three rings of poop out of it
  spin(g, f, q, D, dt) {
    D.t += dt; go(g, f, 0, 0, 0, dt); if (D.t < D.wind) { f.shown = ['throw', pose(D.t < D.wind / 2 ? 0 : 1)]; f.angle = wrap(f.angle + dt * 16 * (D.t / D.wind)); return; }
    f.angle = wrap(f.angle + dt * 16); f.shown = ['walk', D.t * 2]; const k = D.t - D.wind, N = 14;
    while (D.n < 3 && k >= D.n * 0.5) { cry(g, f); for (let i = 0; i < N; i++) fling(g, f, q, { angle: (i + (D.n & 1) * 0.5) / N * TAU, speed: 340, arc: 60, far: clamp(f.dist, 150, 500), up: 0.5, sprite: 'shot_blob', scale: 1.3, size: 34 }); D.n++; }
    if (k > 1.6) D.over = true;
  },
  lobs(g, f, q, D, dt) {
    D.t += dt; go(g, f, 0, 0, 0, dt); turn(f, Math.atan2(q.y - f.y, q.x - f.x), dt * 3); if (D.t < D.wind) { f.shown = ['throw', pose(D.t < D.wind / 2 ? 0 : 1)]; return; }
    const k = D.t - D.wind; if (D.n < D.count && k >= D.n * 0.55) { cry(g, f); fling(g, f, q, { up: 0.8, size: 80, scale: 1.2, fat: 10, burst: { ...f.F.burst, drops: 24 } }); D.n++; }
    f.shown = k % 0.55 < 0.2 && D.n <= D.count && k < D.count * 0.55 ? ['throw', pose(2)] : ['throw', pose(D.n < D.count ? 1 : 3)]; if (k > D.count * 0.55 + 0.3) D.over = true;
  },
};
