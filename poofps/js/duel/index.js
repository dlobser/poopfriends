// 1 v 1. CONTRACT.md section 20. The same engine as the one-player game, played by two: no DOM, runs in node.
//   const g = createDuel({ map, seed, cast, who: ['rabbit', 'goose'], to: 10, minutes: 5 });   g.step([input, input]) once every DT
// How one engine serves two: everything that belongs to ONE player (`player`, what he holds, what he sees, what he is told) lives on a seat,
// and g.player, g.hold, g.scene and so on are windows on the seat that has its turn. g.as(i, f) gives seat i its turn. The parts of js/game are
// used as they are; where the rules differ they ask `g.duel` (a handful of lines there, none of which does anything in the one-player game).
import { DT, AMMO, PLAYER, SKILLS, PICKUPS, FRIENDS } from '../core/catalog.js';
import { rng, clamp } from '../core/util.js';
import { sectorAt, sight } from '../map/index.js';
import { castSheets } from '../cast/index.js';
import { createPlayer, stepPlayer } from '../game/player.js';
import { createMachines, stepMachines } from '../game/machines.js';
import { createWeapons, stepWeapons } from '../game/weapons.js';
import { createShots, stepShots } from '../game/shots.js';
import { createFriends } from '../game/friends.js';
import { createThings, stepThings, useful, take } from '../game/pickups.js';
import { createSeen, stepSeen } from '../game/seen.js';
import { createScene, fillScene } from '../game/scene.js';
import { RULES, POWER, BACK, LATE, AMMO_SHARE, TALL } from './rules.js';

const SEAT = ['player', 'hold', 'scene', 'pool', 'lit', 'litAt', 'glow', 'message', 'messageAt', 'unseen', 'seenAt'];
const num = (v) => (Number.isFinite(v) ? v : 0), NONE = { move: 0, strafe: 0, turn: 0, fire: false, use: false, run: false, weapon: 0 };

/** the places to come in at: the player thing and every spot called spawn... */
export const spawnsOf = (map) => [map.things.find((t) => t.type === 'player'), ...Object.entries(map.spots).filter(([k]) => k.startsWith('spawn')).map(([, s]) => s)];

export function createDuel({ map, seed = 1, cast = null, who = ['rabbit', 'goose'], to = 10, minutes = 5, near = null }) {
  let ids = 0, own = false; const seats = [{}, {}];
  const g = {
    map, skill: 2, god: false, SK: { ...SKILLS[1], hurt: 1, ammo: AMMO_SHARE }, r: rng(seed), sheets: cast && cast.rabbit ? cast : castSheets(), seats, turn: 0,
    time: 0, steps: 0, state: 'ready', heat: 0, events: [], secretExit: false, doneAt: -1, left: minutes * 60, to, minutes, over: false, winner: -1,
    stats: { covered: 0, friends: 0, items: 0, itemsAll: 0, secrets: 0, secretsAll: map.stats.secrets, time: 0, par: 0 },
    friends: [], players: [], items: [], pads: [], decor: [], shots: [], clouds: [], waves: [], puffs: [], spawns: spawnsOf(map),
    newId: () => ++ids,
    /** seat: whose it is (his screen shows it), or -1 for both */
    emit(type, x, y, z, more) { const e = { type, x, y, z, seat: own ? g.turn : -1 }; if (more) Object.assign(e, more); g.events.push(e); return e; },
    say(text) { g.message = text; g.messageAt = g.time; g.emit('say', g.player.x, g.player.y, g.player.z, { text, seat: g.turn }); },
    tell(text) { g.message = text; g.messageAt = g.time; },
    shout(text) { g.tell(text); seats[g.turn].loud = g.time; },      // in big letters: who covered whom, and the like
    finish() {},
    as(i, f) { const was = g.turn, o = own; g.turn = i; own = true; try { return f(); } finally { g.turn = was; own = o; } },
  };
  for (const k of SEAT) Object.defineProperty(g, k, { get: () => seats[g.turn][k], set: (v) => { seats[g.turn][k] = v; }, enumerable: true });
  /** whose ears: the nearer of those who sit in front of this screen */
  const ears = near || [0, 1]; g.near = (e) => { let best = null, d = Infinity; for (const i of ears) { const p = seats[i].player, q = e && Number.isFinite(e.x) ? Math.hypot(e.x - p.x, e.y - p.y) : 0; if (q < d) { d = q; best = p; } } return best; };

  // ---- two players, who are also what the other one fights
  g.duel = { hurt, draw };
  for (let i = 0; i < 2; i++) g.as(i, () => {
    createPlayer(g, g.spawns[0]); const p = g.player, sh = g.sheets[who[i]] || g.sheets.rabbit, f = sh.frames.stand_r0;
    Object.assign(p, { id: g.newId(), seat: i, type: who[i], F: FRIENDS[who[i]], name: FRIENDS[who[i]].name, full: PLAYER.clean, out: false, state: 'stand', move: 'stand', f: 0, tall: TALL / f.h, mud: [0, 0, 0, 0, 0], tint: 0, score: 0, downAt: -9, hurtAt: -9, threwAt: -9, safe: 0, hide: false, blink: false, swift: 1, lastBy: null });
    p.tally = { hits: 0, given: 0, flops: 0, items: 0, run: 0, best: 0, far: 0 };
    g.players.push(p); g.message = ''; g.messageAt = 0;
  });
  g.turn = 0; createMachines(g); createThings(g); createFriends(g); createShots(g); g.friends = g.players;
  for (let i = 0; i < 2; i++) g.as(i, () => { createWeapons(g); createSeen(g); createScene(g); g.scene.view.fov = 84; });

  // the map in both pockets is the whole arena, but for what is behind the odd walls
  const odd = new Set(map.sectors.filter((s) => s.secret).map((s) => s.i)); for (const l of map.lines) l.seen = !(odd.has(l.front.sector) || (l.back && odd.has(l.back.sector))); for (const s of seats) s.unseen = map.lines.filter((l) => !l.seen);

  // ---- what comes back
  for (const it of g.items) {
    it.every = BACK[it.type] || 20; if (it.give.power) it.give = { ...it.give, time: POWER[it.give.power] || it.give.time };
    it.pad = { id: g.newId(), it, x: it.x, y: it.y, sector: it.sector }; it.at = LATE[it.type] ? it.every * LATE[it.type] + RULES.ready : 0; it.from = 0; it.here = !it.at; g.pads.push(it.pad);
  }
  g.all = g.items; g.items = g.all.filter((i) => i.here); g.stats.itemsAll = g.all.length; map.who = [...new Set(who)]; map.marks = () => g.all.map((i) => [i.x, i.y, i.here]); g.takes = new Map(g.all.map((i) => [i.id, 0]));
  /** how near a thing is to being back: 0..1 */
  g.ripe = (it) => (it.here ? 1 : clamp((g.time - it.from) / Math.max(0.01, it.at - it.from), 0, 1));
  function items() {
    let change = false;
    for (const it of g.all) {
      it.z = it.sector.floor; if (!it.here) { if (g.time >= it.at) { it.here = change = true; g.emit('back', it.x, it.y, it.z + 12, { what: it.type, id: it.id, seat: -1 }); g.puff('puff', it.x, it.y, it.z + 14, 0.8); } continue; }
      // whoever is nearer gets it
      let best = null, d = RULES.reach; for (const p of g.players) { if (p.out) continue; const q = Math.hypot(it.x - p.x, it.y - p.y); if (q < d && it.z <= p.z + 50 && it.z >= p.z - 30 && useful(p, it.give) && sight(map, p.x, p.y, p.z + 30, it.x, it.y, it.z + 12)) { best = p; d = q; } }
      if (!best) continue; g.as(best.seat, () => take(g, it)); best.tally.items++; g.takes.set(it.id, g.takes.get(it.id) + 1); it.here = false; it.from = g.time; it.at = g.time + it.every; change = true;
    }
    if (change) g.items = g.all.filter((i) => i.here);
  }
  function draw(put) {
    for (const q of g.pads) { const k = g.ripe(q.it), n = q.it.here ? 8 : Math.min(7, Math.floor(k * 8)), soon = !q.it.here && q.it.at - g.time < 2 && Math.sin(g.time * 14) > 0, p = g.player, dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1; put(q.id, q.x + dx / d * 5, q.y + dy / d * 5, q.sector.floor + 0.5, 'things', 'pad' + (soon ? 8 : n), 1, q.sector, 0, q.it.here || soon); }
  }

  // ---- coming in
  function farthest(p, o) {
    // as far from the other one as can be, out of his sight, and not where he himself has just lain
    let best = g.spawns[0], most = -Infinity;
    for (const s of g.spawns) { const sec = sectorAt(map, s.x, s.y), d = Math.hypot(s.x - o.x, s.y - o.y), seen = sight(map, o.x, o.y, o.z + 44, s.x, s.y, sec.floor + 40), v = d - (seen ? 900 : 0) - (Math.hypot(s.x - p.x, s.y - p.y) < 300 ? 300 : 0) + g.r() * 260; if (v > most) { most = v; best = s; } }
    return best;
  }
  function enter(p, s) {
    const i = p.seat; g.as(i, () => {
      const sec = sectorAt(map, s.x, s.y); Object.assign(p, { x: s.x, y: s.y, z: sec.floor, sector: sec, angle: s.angle || 0, vx: 0, vy: 0, vz: 0, kx: 0, ky: 0, ground: true, clean: PLAYER.clean, coat: 0, coatKind: null, carry: 1, has: [1, 2], weapon: 2, power: {}, flopped: false, out: false, sink: 0, ease: 0, muck: 0, hurtFlash: 0, goodFlash: 0, used: true, tint: 0, mud: [0, 0, 0, 0, 0], safe: RULES.safe, swift: 1, hide: false, state: 'stand', move: 'stand', f: 0, hurtAt: -9, lastBy: null });
      for (const k in AMMO) p.ammo[k] = AMMO[k].start; p.crumbs.length = 0; p.crumbs.push({ x: p.x, y: p.y, n: ++p.crumb }); createWeapons(g); g.litAt = -1;
      if (g.time > 0) { g.emit('teleport', p.x, p.y, p.z + 30, { end: 'to', seat: i }); g.puff('puff', p.x + Math.cos(p.angle) * 40, p.y + Math.sin(p.angle) * 40, p.z + 30, 2); }
    });
  }
  { // the first two: the pair of places furthest apart, and a coin for who gets which
    let pair = [g.spawns[0], g.spawns[1] || g.spawns[0]], most = -1; const list = [];
    for (const a of g.spawns) for (const b of g.spawns) if (a !== b) { const s = sectorAt(map, a.x, a.y), t = sectorAt(map, b.x, b.y), d = Math.hypot(a.x - b.x, a.y - b.y) - (sight(map, a.x, a.y, s.floor + 44, b.x, b.y, t.floor + 40) ? 1e5 : 0); list.push([d, a, b]); most = Math.max(most, d); }
    const good = list.filter((q) => q[0] > most * 0.8); if (good.length) { const q = g.r.pick(good); pair = [q[1], q[2]]; } enter(g.players[0], pair[0]); enter(g.players[1], pair[1]);
  }

  // ---- being hit
  function hurt(b, amount, o = {}) {
    const by = o.by && o.by.tally ? o.by : null; if (b.out || g.state !== 'play' || !(amount > 0) || b.safe > 0 || b.power.fresh) return 0;
    amount = Math.max(1, Math.round(amount * (o.plain ? 1 : RULES.hurt) * (o.tint === 4 ? RULES.gold : 1))); const soak = o.plain ? 0 : Math.min(b.coat, Math.ceil(amount / 2)), lose = Math.min(b.clean, amount - soak), from = o.from || by;
    b.mud[o.tint || 0] += amount; b.tint = b.mud.indexOf(Math.max(...b.mud)); b.hurtFlash = clamp(b.hurtFlash + 0.12 + amount * 0.016, 0, 0.7); b.flashTint = o.tint || 0; b.hurtAt = g.time; if (by && by !== b) b.lastBy = by;
    if (o.push) { const d = Math.hypot(o.dx, o.dy) || 1; b.kx = clamp(b.kx + o.dx / d * o.push * RULES.push, -520, 520); b.ky = clamp(b.ky + o.dy / d * o.push * RULES.push, -520, 520); }
    b.coat -= soak; if (b.coat <= 0) { b.coat = 0; b.coatKind = null; } b.clean -= lose; g.heat = Math.min(1, g.heat + amount / 90);
    if (by && by !== b) { by.tally.hits++; by.tally.given += lose; by.tally.far = Math.max(by.tally.far, Math.hypot(by.x - b.x, by.y - b.y)); }
    g.emit('ouch', b.x, b.y, b.z + 40, { amount, seat: b.seat, from: from && from !== b ? { x: from.x, y: from.y } : null }); if (by && by !== b) g.emit('hitting', b.x, b.y, b.z + 40, { amount, seat: by.seat });
    if (b.clean <= 0) flop(b, by || b.lastBy || b); return lose;
  }
  function flop(b, by) {
    const o = g.players[1 - b.seat], own = by === b; b.clean = 0; b.flopped = b.out = true; b.downAt = g.time; b.power = {}; b.tally.run = 0; b.tally.flops++; g.stats.covered++;
    o.score++; o.tally.run++; o.tally.best = Math.max(o.tally.best, o.tally.run);
    g.emit('flop', b.x, b.y, b.z + b.h * 0.5, { who: b.type, id: b.id, seat: -1 }); g.emit('spray', b.x, b.y, b.z + b.h * 0.6, { vx: 0, vy: 0, vz: 210, amount: 28, tint: b.tint, all: true, seat: -1 });
    g.emit('score', b.x, b.y, b.z, { seat: -1, by: o.seat, of: b.seat, own, run: o.tally.run });
    g.as(o.seat, () => g.shout(own ? `${b.name} covered himself!` : o.tally.run > 2 ? `${o.tally.run} in a row!` : `You covered ${b.name}!`)); g.as(b.seat, () => g.shout(own ? 'Your own poop!' : `${o.name} covered you!`));
    if (o.score >= g.to || g.over) end(o.seat);
  }
  function end(w) { if (g.state !== 'play') return; g.state = 'done'; g.doneAt = g.time; g.winner = w; g.emit('over', 0, 0, 0, { seat: -1, by: w }); for (const p of g.players) g.as(p.seat, () => g.shout(w < 0 ? 'A draw!' : w === p.seat ? 'You win!' : `${g.players[w].name} wins!`)); }

  // ---- how he looks from outside
  function pose(p, dt) {
    if (p.out) { const t = g.time - p.downAt, n = 0.5; if (t < n) { p.move = 'flop'; p.f = t / n; } else { p.move = 'down'; p.f = 0; } p.blink = false; return; }
    if (g.hold.show && g.hold.showT < 0.25) p.threwAt = g.time; const quick = p.speed > 40;
    if (g.time - p.hurtAt < 0.16) { p.move = 'hurt'; p.f = 0; } else if (g.time - p.threwAt < 0.22 && !quick) { p.move = 'throw'; p.f = clamp((g.time - p.threwAt) / 0.22, 0, 0.99); } else if (quick) { p.move = 'walk'; p.f = p.phase / Math.PI * 0.5; } else { p.move = 'stand'; p.f = 0; }
    p.hide = p.power.steam > 0 && g.time - p.hurtAt > 0.3 && g.time - p.threwAt > 0.35; p.blink = p.safe > 0 && Math.sin(g.time * 40) > 0; void dt;
  }

  g.step = function step(inputs = []) {
    g.time += DT; g.steps++; if (g.state === 'ready' && g.time >= RULES.ready) { g.state = 'play'; g.emit('go', 0, 0, 0, { seat: -1 }); for (const p of g.players) { p.safe = 0; g.as(p.seat, () => g.shout('Go!')); } }
    if (g.state === 'play') { g.stats.time += DT; g.left -= DT; if (g.left <= 0) { const [a, b] = g.players; if (a.score !== b.score) end(a.score > b.score ? 0 : 1); else if (!g.over) { g.over = true; g.left = RULES.over; g.emit('last', 0, 0, 0, { seat: -1 }); for (const p of g.players) g.as(p.seat, () => g.shout('All square. The next one wins!')); } else end(-1); } }
    const state = g.state;
    for (const p of g.players) g.as(p.seat, () => {
      const q = inputs[p.seat] || NONE, on = state === 'play' && !p.out, c = on ? { move: clamp(num(q.move), -1, 1), strafe: clamp(num(q.strafe), -1, 1), turn: num(q.turn), fire: !!q.fire, use: !!q.use, run: !!q.run, weapon: q.weapon || 0 } : { ...NONE, turn: p.out || state === 'done' ? 0 : num(q.turn) };
      p.swift = p.power.skates > 0 ? RULES.swift : 1; if (p.safe > 0) { p.safe -= DT; if (c.fire) p.safe = 0; }
      if (!on && g.state === 'play') g.state = 'held';      // somebody who has flopped: his weapon goes down and the floor does nothing to him
      stepPlayer(g, c, DT); stepWeapons(g, c, DT); if (g.state === 'held') g.state = 'play'; if (state === 'ready') { g.hold.st = 'up'; g.hold.t = 1; }
    });
    g.turn = 0; stepMachines(g, DT); stepShots(g, DT); stepThings(g, DT); if (g.state === 'play') items(); g.heat = Math.max(0, g.heat - DT / 7);
    for (const p of g.players) if (p.out && g.state === 'play' && g.time - p.downAt >= RULES.down) enter(p, farthest(p, g.players[1 - p.seat]));
    for (const p of g.players) g.as(p.seat, () => { stepSeen(g); pose(p, DT); });
    for (const p of g.players) g.as(p.seat, () => fillScene(g, DT));
  };
  for (const p of g.players) g.as(p.seat, () => { g.shout(`First to ${to}`); pose(p, 0); fillScene(g, 0); });
  void PICKUPS; return g;
}
