// Everything in the building that moves or answers: doors, lifts, sinking floors, crushers, lights, and the lines and switches that
// call them. CONTRACT.md 4.3. It changes only sector.floor, sector.ceil and sector.light; everybody else reads those.
import { SWITCHED, FRIENDS } from '../core/catalog.js';
import { rng, clamp } from '../core/util.js';
import { sectorAt } from '../map/index.js';
import { touches, standing } from './bodies.js';
import { soil } from './player.js';
import { wake, cover } from './friends.js';

const SQUASH = 30, SQUASH_FRIEND = 120;      // clean a second under a crusher

export function createMachines(g) {
  g.works = g.map.sectors.map((s) => ({ s, m: s.machine, st: s.machine && s.machine.type === 'lift' ? 'high' : 'idle', t: 0, moving: false, armed: true, light: s.light0, lightTo: s.light0, fxT: 0, fxV: 1, bite: 0 }));
  g.busy = new Set(); g.fx = g.works.filter((w) => w.s.fx); g.fxr = rng(77); g.popping = [];
  g.walkLifts = g.works.filter((w) => w.m && w.m.type === 'lift' && w.m.by === 'walk');
}
const mid = (s) => [(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2];
const tellDoor = (g, w, what) => { const [x, y] = mid(w.s); g.emit('door', x, y, w.s.floor + 40, { what, key: null, sector: w.s }); };
const tellLift = (g, w, what) => { const [x, y] = mid(w.s); g.emit('lift', x, y, w.s.floor, { what, sector: w.s }); };

/** what a sector says to somebody pressing Use on it: 'go', a key's name, 'tag' (only a switch opens it), or null (nothing to do) */
export function doorNeeds(g, s) {
  const m = s.machine, w = g.works[s.i]; if (!m) return null;
  if (m.type === 'door') { if (w.st === 'open' || w.st === 'opening' || s.ceil >= m.open) return null; if (w.st === 'closing') return 'go'; if (m.by === 'tag') return 'tag'; return m.key && !g.player.keys[m.key] ? m.key : 'go'; }
  if (m.type === 'lift' && m.by === 'use') { const on = g.player.sector === s; return w.st === 'high' || (w.st === 'low' && on) || (w.st === 'up' && !on) ? 'go' : null; }
  return null;
}
/** works a sector. how: 'use' | 'walk' | 'tag' | 'friend' */
export function callSector(g, s, how) {
  const m = s.machine, w = g.works[s.i]; if (!m) return false;
  switch (m.type) {
    case 'door': if (w.st === 'open') { w.t = m.wait; return false; } if (w.st === 'opening' || s.ceil >= m.open) return false; w.st = 'opening'; g.busy.add(w); tellDoor(g, w, 'open'); return true;
    case 'lift':
      if (w.st === 'high' || (w.st === 'up' && how !== 'walk')) { w.st = 'down'; g.busy.add(w); tellLift(g, w, 'down'); return true; }
      if (w.st === 'low') { if (how === 'use') { w.st = 'up'; tellLift(g, w, 'up'); } else w.t = m.wait; return true; } return false;
    case 'floor': case 'ceil': if (w.st !== 'idle') return false; w.st = 'going'; g.busy.add(w); if (m.type === 'ceil' && m.to > s.ceil) tellDoor(g, w, 'open'); else tellLift(g, w, m.type); return true;
    case 'crusher': if (w.st !== 'idle') return false; w.st = 'down'; g.busy.add(w); tellLift(g, w, 'crusher'); return true;
    case 'light': w.lightTo = w.lightTo === m.to ? s.light0 : m.to; g.busy.add(w); return true;
  }
  return false;
}
export function callTag(g, tag) { for (const s of g.map.sectors) if (s.tag === tag && s.machine) callSector(g, s, 'tag'); }

/** what a line does when it is pressed or walked over */
function run(g, l, x, y, z) {
  const a = l.act; if (a.once && a.done) return false; a.done = true; const p = g.player;
  if (a.tag != null) callTag(g, a.tag);
  if (a.wake != null) for (const f of g.friends) if (f.state === 'sleep') { const s = sectorAt(g.map, f.x, f.y); if (s && s.tag === a.wake) wake(g, f, 0.1 + g.r() * 0.35); }
  if (a.teleport != null) { const t = g.map.spots[a.teleport]; if (t) jump(g, t); }
  if (a.exit || a.secretExit) g.finish(x, y, z, !!a.secretExit && !a.exit);
  return true;
}
function jump(g, t) {
  const p = g.player; g.emit('teleport', p.x, p.y, p.z + 30, { end: 'from' }); g.puff('puff', p.x, p.y, p.z + 30, 2);
  p.x = t.x; p.y = t.y; p.angle = t.angle; p.vx = p.vy = p.vz = p.kx = p.ky = 0; p.ease = 0; p.sector = sectorAt(g.map, t.x, t.y) || p.sector; p.z = p.sector.floor; p.ground = true; p.jumped = true; p.crumbs.length = 0; p.crumbs.push({ x: p.x, y: p.y, n: ++p.crumb });
  g.emit('teleport', p.x, p.y, p.z + 30, { end: 'to' }); g.puff('puff', p.x + Math.cos(t.angle) * 40, p.y + Math.sin(t.angle) * 40, p.z + 30, 2);
}
export const crossLine = (g, l) => run(g, l, g.player.x, g.player.y, g.player.z);

/** a switch: its plate changes on the side it was pressed. One that can be used again clicks back after a moment */
export function pressLine(g, l, side) {
  const a = l.act, x = (l.x1 + l.x2) / 2, y = (l.y1 + l.y2) / 2, z = g.player.z + 40;
  const flip = () => { for (const q of g.map.lines) if (q.act === a) { const s = q === l ? (side ? q.back : q.front) : (q.nx * l.nx + q.ny * l.ny) * (side ? -1 : 1) >= 0 || !q.back ? q.front : q.back; if (s) for (const k of ['upper', 'mid', 'lower']) if (SWITCHED[s[k]]) s[k] = SWITCHED[s[k]]; } };
  if (g.popping.some((q) => q.a === a)) return false;
  flip(); g.emit('switch', x, y, z, { line: l, side });
  if (!a.once && a.tag != null && g.map.sectors.some((s) => s.tag === a.tag && s.machine && (s.machine.type === 'lift' || (s.machine.type === 'door' && !s.machine.stay)))) g.popping.push({ a, at: g.time + 1.2, flip });
  return run(g, l, x, y, z);
}

const under = (g, s) => { const out = []; for (const b of standing(g)) if (touches(g.map, s, b)) out.push(b); return out; };

export function stepMachines(g, dt) {
  const p = g.player;
  if (!g.duel) for (const w of g.walkLifts) { const on = p.sector === w.s && p.ground && p.z <= w.s.floor + 1; if (!on) { if (p.sector !== w.s) w.armed = true; } else if (w.armed && w.st === 'high' && !p.flopped) { w.armed = false; callSector(g, w.s, 'walk'); } else if (w.st !== 'high') w.armed = false; }
  for (const w of g.busy) { w.moving = false; WORK[w.m.type](g, w, w.s, w.m, dt); }
  for (let i = g.popping.length; i--;) if (g.time >= g.popping[i].at) { g.popping[i].flip(); g.popping.splice(i, 1); }
  for (const w of g.fx) glimmer(g, w, dt);
}
const WORK = {
  door(g, w, s, m, dt) {
    if (w.st === 'opening') { s.ceil = Math.min(m.open, s.ceil + m.speed * dt); w.moving = true; if (s.ceil >= m.open) { w.st = 'open'; w.t = m.wait; if (m.stay) g.busy.delete(w); } }
    else if (w.st === 'open') { if ((w.t -= dt) <= 0) { if (under(g, s).length) w.t = 0.4; else { w.st = 'closing'; tellDoor(g, w, 'close'); } } }
    else if (w.st === 'closing') {
      if (under(g, s).some((b) => b.z + b.h > s.ceil - m.speed * dt - 1)) { w.st = 'opening'; tellDoor(g, w, 'open'); return; }
      s.ceil = Math.max(s.floor, s.ceil - m.speed * dt); w.moving = true; if (s.ceil <= s.floor) { w.st = 'idle'; g.busy.delete(w); }
    }
  },
  lift(g, w, s, m, dt) {
    if (w.st === 'down') { s.floor = Math.max(m.low, s.floor - m.speed * dt); w.moving = true; if (s.floor <= m.low) { w.st = 'low'; w.t = m.wait; } }
    else if (w.st === 'low') { if ((w.t -= dt) <= 0) { w.st = 'up'; tellLift(g, w, 'up'); } }
    else if (w.st === 'up') {
      const to = Math.min(m.high, s.floor + m.speed * dt); if (under(g, s).some((b) => b.z < to && b.z > s.floor - 21 && to + b.h > s.ceil)) { w.st = 'down'; return; }
      s.floor = to; w.moving = true; if (to >= m.high) { w.st = 'high'; g.busy.delete(w); }
    }
  },
  floor(g, w, s, m, dt) {
    const d = clamp(m.to - s.floor, -m.speed * dt, m.speed * dt); if (d > 0 && under(g, s).some((b) => b.z < s.floor + d && s.floor + d + b.h > s.ceil)) return;
    s.floor += d; w.moving = true; if (s.floor === m.to) { w.st = 'there'; g.busy.delete(w); }
  },
  ceil(g, w, s, m, dt) {
    const d = clamp(m.to - s.ceil, -m.speed * dt, m.speed * dt); if (d < 0 && under(g, s).some((b) => b.z + b.h > s.ceil + d)) return;
    s.ceil += d; w.moving = true; if (s.ceil === m.to) { w.st = 'there'; g.busy.delete(w); }
  },
  crusher(g, w, s, m, dt) {
    w.moving = true; if (w.st === 'down') { s.ceil = Math.max(m.low, s.ceil - m.speed * dt); if (s.ceil <= m.low) w.st = 'up'; } else { s.ceil = Math.min(s.ceil0, s.ceil + m.speed * dt); if (s.ceil >= s.ceil0) w.st = 'down'; }
    w.bite += dt; if (w.bite < 0.25) return; w.bite = 0;
    for (const b of under(g, s)) if (sectorAt(g.map, b.x, b.y) === s && b.z + b.h > s.ceil + 2) { if (b === g.player) soil(g, SQUASH * 0.25, null, { plain: true }); else cover(g, b, SQUASH_FRIEND * 0.25, { tint: FRIENDS[b.type].tint, by: null, x: b.x, y: b.y, z: s.ceil, dx: 0, dy: 0 }); }
  },
  light(g, w, s, m, dt) { const d = clamp(w.lightTo - w.light, -500 * dt, 500 * dt); w.light += d; if (!s.fx) s.light = w.light; if (w.light === w.lightTo) g.busy.delete(w); },
};
/** lights that are not steady */
function glimmer(g, w, dt) {
  const s = w.s, r = g.fxr; w.fxT -= dt;
  if (s.fx === 'pulse') { s.light = w.light * (0.8 + 0.2 * Math.sin(g.time * 2.6)); return; }
  if (s.fx === 'flicker') { if (w.fxT <= 0) { const dark = w.fxV === 1 && r() < 0.6; w.fxV = dark ? r.range(0.45, 0.75) : 1; w.fxT = dark ? r.range(0.03, 0.1) : r.range(0.05, r() < 0.3 ? 1.4 : 0.25); } }
  else if (w.fxT <= 0) { const lit = w.fxV === 1; w.fxV = lit ? 0.5 : 1; w.fxT = lit ? 0.55 : 0.14; }
  s.light = w.light * w.fxV;
}
