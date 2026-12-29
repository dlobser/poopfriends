// One drop, played by one player. Time here is the PLAYER's: the game runs at `pace` (see main.js: 0.8 is what the settings call 100%), a player who is `late` sees everything that many real
// seconds late, guesses ahead for most of it, misjudges where the poo is by a few units, and does not press quite when they meant to.
import { Sim, DT, setPace } from '../js/shaft/sim.js';
import { PLAYERS } from './players.mjs';
export const PACE = 0.8;
const TIMED = new Set(['kick', 'puff', 'jet', 'flipper', 'hatch', 'arms', 'slide']);      // the parts that have to be pressed at the right moment
export function drop({ player, animal, seed, late = 0, pace = PACE, sim = new Sim({ seed }), heat = null, track = null }) {
  setPace(pace); const log = { presses: 0, times: [], tries: [] }; let n = 0, z = seed * 7919 + 13; const rnd = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296; }, bell = () => rnd() + rnd() + rnd() + rnd() - 2, soon = [];      // bell: spread about 0.58
  const act = (f) => { const w = late ? Math.max(0, Math.round(bell() * 0.07 * 120)) : 0; w ? soon.push([n + w, f]) : f(); };
  const note = (id) => { log.presses++; if (sim.poo && sim.poo.mode !== 'bowl') log.times.push(sim.poo.t); };
  const watch = (id) => { const p = sim.by[id], q = sim.poo; if (p && TIMED.has(p.kind) && q && q.mode === 'air') log.tries.push({ id, kind: p.kind, p, until: sim.t + (p.kind === 'arms' ? 1.4 : p.kind === 'flipper' ? 0.45 : 0.8), ok: false, thrown: q.thrown, y: q.b.y }); };
  const io = { tap: (id, s) => act(() => { note(id); watch(id); sim.press(id, s); }), shove: (dx, dy) => act(() => { if (sim.cool > 0) return; log.shoves = (log.shoves || 0) + 1; if (sim.shove(dx, dy)) log.times.push(sim.poo.t); }), pick: (s) => act(() => sim.pick(s)), hold: (id, on) => { if (on) act(() => { note(id); sim.hold(id, on); }); else act(() => sim.hold(id, on)); } };
  const me = PLAYERS[player](sim, seed, io), [a, p] = me.aim(animal); for (let k = 0; k < 40; k++) sim.step(); const q = sim.launch(animal, a, p), past = [], back = Math.round(late * 120); let out = 0;
  while (q.alive && n < 16000) {
    if (!out && q.mode === 'air') out = q.t;
    past.push({ x: q.b.x, y: q.b.y, vx: q.b.vx, vy: q.b.vy, mode: q.mode, ride: q.ride && q.ride.id, cup: q.cup, def: q.def, t: q.t }); if (past.length > back + 1) past.shift();
    if (n % 4 === 0) { const o = past[0], g = late * pace * 0.85, e = late ? 9 : 0; me.act(late && o.mode === 'air' ? { ...o, x: o.x + o.vx * g + bell() * e, y: o.y + o.vy * g + bell() * e } : o); }
    for (let i = soon.length; i--;) if (soon[i][0] <= n) soon.splice(i, 1)[0][1]();
    const y0 = q.b.y; sim.events.length = 0; sim.step(); n++; if (track && q.mode !== 'bowl') track(q); if (heat) { const k = `${Math.round(q.b.x / 60) * 60},${Math.round(q.b.y / 60) * 60}`; heat[k] = (heat[k] || 0) + 1 / 120; }
    for (const t of log.tries) if (!t.ok && sim.t < t.until) { const p = t.p;      // did the press do what it was for?
      if (p.zone) t.ok = p.hit; else if (p.kind === 'flipper') t.ok = q.b.vy < -300 && Math.hypot(q.b.x - p.x, q.b.y - p.y) < p.len + 130; else if (p.kind === 'hatch') t.ok = p.off > 60 && y0 < 3345 && q.b.y >= 3345 && q.b.x > 462 && q.b.x < 612; else if (p.kind === 'arms') t.ok = p.on && q.b.y > 6850 && Math.abs(q.b.x - 420) < 76; else if (p.kind === 'slide') t.ok = p.on && Math.hypot(q.b.x - p.to[0], q.b.y - p.to[1]) < p.len / 2 + q.r && Math.abs(q.b.y - p.to[1]) < 60; }
  }
  for (const f of sim.parts) if (f.kind === 'flipper') sim.hold(f.id, false);
  let idle = 0, was = out; for (const t of [...log.times, q.t]) { if (t > was) idle = Math.max(idle, t - was); was = Math.max(was, t); }
  return { q, sim, presses: log.presses, shoves: log.shoves || 0, tries: log.tries, idle: idle / pace, secs: q.t / pace, out, plunged: q.path.includes('plunger') || q.path.includes('lost') || q.alive };
}

/** Everything that can fall over has fallen, as late in a game. */
export const wreck = (sim) => { for (const p of sim.props) { p.down = true; p.t = 9; if (p.body) sim.phys.removeBody(p.body); p.body = null; } return sim; };
