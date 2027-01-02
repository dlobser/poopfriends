// Kengo: walking, falling, the view that bobs, being hit, and the Use button.
import { PLAYER } from '../core/catalog.js';
import { clamp, wrap } from '../core/util.js';
import { sectorAt, slide, stand, linesIn } from '../map/index.js';
import { makeRoom } from './bodies.js';
import { crossLine, pressLine, callSector, doorNeeds } from './machines.js';

// The catalog gives times, these are the curves: most (nine tenths) of the speed after `accel`, all but a twentieth of it gone after `slide`.
const GO = PLAYER.accel / Math.log(10) * 0.95, STOP = PLAYER.slide / Math.log(20), STRIDE = 160;      // one footfall every STRIDE units at a run

export function createPlayer(g, t) {
  const s = sectorAt(g.map, t.x, t.y);
  g.player = {
    id: 0, type: 'kengo', x: t.x, y: t.y, z: s ? s.floor : 0, angle: t.angle || 0, r: PLAYER.r, h: PLAYER.h, step: PLAYER.step, drop: Infinity,
    clean: PLAYER.clean, coat: 0, coatKind: null, ammo: { nuggets: 0, scoops: 0, logs: 0, gas: 0 }, carry: 1, has: [1, 2], weapon: 2, keys: { red: false, yellow: false, blue: false }, power: {}, flopped: false,
    vx: 0, vy: 0, vz: 0, kx: 0, ky: 0, ground: true, sector: s, speed: 0, phase: 0, bob: 0, ease: 0, sink: 0, eye: PLAYER.eye, used: false, muck: 0, hurtFlash: 0, goodFlash: 0, flashTint: 0, crumbs: [{ x: t.x, y: t.y, n: 0 }], crumb: 0,
  };
}

export function stepPlayer(g, input, dt) {
  const p = g.player, map = g.map;
  p.angle = wrap(p.angle + input.turn);
  // where the feet want to go
  let f = input.move, s = input.strafe; const m = Math.hypot(f, s); if (m > 1) { f /= m; s /= m; }
  const top = (input.run ? PLAYER.walk : PLAYER.run) * (p.swift || 1), c = Math.cos(p.angle), n = Math.sin(p.angle), wx = (f * c + s * n) * top, wy = (f * n - s * c) * top, k = 1 - Math.exp(-dt / (m > 0.01 ? GO : STOP));
  p.vx += (wx - p.vx) * k; p.vy += (wy - p.vy) * k; if (m <= 0.01 && Math.hypot(p.vx, p.vy) < 6) p.vx = p.vy = 0;
  const kk = Math.exp(-dt / 0.14); p.kx *= kk; p.ky *= kk;
  move(g, p, (p.vx + p.kx) * dt, (p.vy + p.ky) * dt, dt);
  if (g.state === 'play') {
    const on = p.sector;
    if (on && on.secret && !on.found) { on.found = true; g.stats.secrets++; g.say('A secret!'); g.emit('secret', p.x, p.y, p.z, { sector: on }); }
    // muck and bleach: half a second's worth at a time, the first bite a little late so that a dash across costs little
    if (on && on.damage && p.ground && p.z <= on.floor + 1) { p.muck += dt; if (p.muck >= 0.5) { p.muck -= 0.5; if (!p.power.boots) soil(g, on.damage * 0.5, null, { plain: true }); } } else p.muck = Math.min(p.muck, 0.25);
    if (input.use && !p.used) use(g, p); p.used = input.use;
    for (const k in p.power) if ((p.power[k] -= dt) <= 0) delete p.power[k];
  }
  // the eye: bobbing with the way gone, easing up steps, down on the floor when he has flopped
  const run = clamp(p.speed / PLAYER.run, 0, 1); p.bob += ((p.ground ? run : 0) - p.bob) * (1 - Math.exp(-dt / 0.1)); p.ease *= Math.exp(-dt / 0.085); if (Math.abs(p.ease) < 0.05) p.ease = 0;
  if (p.flopped) p.sink += (PLAYER.eye - 14 - p.sink) * (1 - Math.exp(-dt / 0.22));
  p.eye = PLAYER.eye - p.sink + p.ease - Math.cos(p.phase * 2) * p.bob * PLAYER.bob / 2;
  const roof = p.sector ? p.sector.ceil - 5 : Infinity; if (p.z + p.eye > roof) p.eye = Math.max(4, roof - p.z);
  for (const q of ['hurtFlash', 'goodFlash']) p[q] = p[q] < 0.01 ? 0 : p[q] * Math.exp(-dt / (q === 'hurtFlash' ? 0.3 : 0.16));
}

function move(g, p, dx, dy, dt) {
  const map = g.map, ox = p.x, oy = p.y;
  const to = makeRoom(g, p, p.x + dx, p.y + dy); dx = to.x - p.x; dy = to.y - p.y; let high = p.z;
  if (dx || dy) {
    const q = slide(map, p, dx, dy), was = Math.hypot(p.vx, p.vy); p.x = q.x; p.y = q.y; high = q.z;
    if (q.hit && was > 1) { let vx = (p.x - ox) / dt - p.kx, vy = (p.y - oy) / dt - p.ky; const v = Math.hypot(vx, vy); if (v > was) { vx *= was / v; vy *= was / v; } p.vx = vx; p.vy = vy; }      // what the wall took away is gone
    if (g.state === 'play') for (const l of q.crossed) if (l.act && l.act.on === 'walk') { crossLine(g, l); if (g.state !== 'play' || p.jumped) { p.jumped = false; break; } }
  }
  const way = Math.hypot(p.x - ox, p.y - oy); p.speed = Math.min(way / dt, PLAYER.run * 1.5);
  p.sector = sectorAt(map, p.x, p.y) || p.sector; settle(g, p, high, dt);
  if (p.ground && way < 40) {
    const before = Math.floor(p.phase / Math.PI); p.phase += way / STRIDE * Math.PI; if (Math.floor(p.phase / Math.PI) !== before && p.speed > 60) g.emit('step', p.x, p.y, p.z, { on: p.sector.ftex });
  }
  const last = p.crumbs[p.crumbs.length - 1]; if (Math.hypot(p.x - last.x, p.y - last.y) > 48) { p.crumbs.push({ x: p.x, y: p.y, n: ++p.crumb }); if (p.crumbs.length > 90) p.crumbs.shift(); }
}

/** heights: up steps at once (the view eases), down small ones too, off ledges by falling */
export function settle(g, p, high, dt) {
  const at = stand(g.map, p.x, p.y, p.r, high, p.step, p.h).floor, was = p.z;
  if (at >= p.z) { p.z = at; land(); }
  else if (p.ground && p.z - at <= p.step) p.z = at;
  else { p.ground = false; p.vz -= PLAYER.gravity * dt; p.z += p.vz * dt; if (p.z <= at) { p.z = at; land(); } return; }
  const d = p.z - was; if (Math.abs(d) > 4) p.ease = clamp(p.ease - d, -36, 36);
  function land() { if (!p.ground && p.vz < -150) { p.ease = Math.max(-16, p.vz * 0.022); g.emit('step', p.x, p.y, p.z, { on: p.sector ? p.sector.ftex : '' }); } p.ground = true; p.vz = 0; }
}

/** Kengo is hit by `amount`. from: { x, y } where it came from, or null. o.plain: nothing he wears helps (muck underfoot, a crusher) */
export function soil(g, amount, from, o = {}) {
  if (g.duel) return g.duel.hurt(g.player, amount, { ...o, by: null, from });      // two players (js/duel): other rules
  const p = g.player; if (p.flopped || g.state !== 'play' || p.power.fresh || !(amount > 0)) return 0;
  amount = Math.max(1, Math.round(amount)); const soak = o.plain ? 0 : Math.min(p.coat, Math.ceil(amount / 2)), lose = amount - soak;
  p.hurtFlash = clamp(p.hurtFlash + 0.12 + amount * 0.018, 0, 0.75); p.flashTint = o.tint || 0;
  g.emit('ouch', p.x, p.y, p.z + 40, { amount, from: from ? { x: from.x, y: from.y } : null }); if (g.god) return 0;
  p.coat -= soak; if (p.coat <= 0) { p.coat = 0; p.coatKind = null; } p.clean = Math.max(0, p.clean - lose);
  if (p.clean <= 0) { p.flopped = true; g.state = 'flopped'; g.emit('flopped', p.x, p.y, p.z); g.tell('Covered!'); }
  return lose;
}

/** the Use button: the nearest thing that answers, straight ahead or a little to the side */
const FAN = [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7];
export function findUse(g, p = g.player) {
  let locked = null;
  for (const a of FAN) {
    const c = Math.cos(p.angle + a), s = Math.sin(p.angle + a), x1 = p.x + c * PLAYER.use, y1 = p.y + s * PLAYER.use, got = [];
    linesIn(g.map, Math.min(p.x, x1), Math.min(p.y, y1), Math.max(p.x, x1), Math.max(p.y, y1), (l) => {
      const den = (x1 - p.x) * l.dy - (y1 - p.y) * l.dx; if (Math.abs(den) < 1e-9) return;
      const t = ((l.x1 - p.x) * l.dy - (l.y1 - p.y) * l.dx) / den, u = ((l.x1 - p.x) * (y1 - p.y) - (l.y1 - p.y) * (x1 - p.x)) / den; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) got.push({ t, l });
    });
    got.sort((a, b) => a.t - b.t);
    for (const { l } of got) {
      const side = (p.x - l.x1) * l.nx + (p.y - l.y1) * l.ny >= 0 ? 0 : 1; if (side && !l.back) break;
      if (l.act && l.act.on === 'use' && !(l.act.once && l.act.done)) return { line: l, side };
      if (!l.back) break;
      const A = g.map.sectors[(side ? l.back : l.front).sector], B = g.map.sectors[(side ? l.front : l.back).sector];
      for (const q of [B, A]) { if (A === B) break; const w = doorNeeds(g, q); if (w === 'go') return { line: l, side, sector: q }; if (w && !locked) locked = { line: l, side, sector: q, locked: w }; }
      if (l.block || Math.min(A.ceil, B.ceil) - Math.max(A.floor, B.floor) < 8) break;
    }
  }
  if (!locked && p.sector && p.sector.machine && p.sector.machine.type === 'lift' && doorNeeds(g, p.sector) === 'go') return { line: null, side: 0, sector: p.sector };      // standing on it will do
  return locked;
}
function use(g, p) {
  const u = findUse(g, p); if (!u) return; const x = u.line ? (u.line.x1 + u.line.x2) / 2 : p.x, y = u.line ? (u.line.y1 + u.line.y2) / 2 : p.y;
  if (u.locked) { const key = u.locked === 'tag' ? null : u.locked; g.emit('door', x, y, p.z + 40, { what: 'locked', key, sector: u.sector }); g.tell(key ? `You need the ${key} key.` : 'It will not open from here.'); return; }
  if (u.sector) callSector(g, u.sector, 'use'); else pressLine(g, u.line, u.side);
}
