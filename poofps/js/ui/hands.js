// 1 v 1: one controller for one player (CONTRACT.md section 20). The same buttons as in the one-player game (input.js), but every controller keeps to itself.
// The keyboard and the mouse stay with input.js, which also holds the mouse: only the player who has them ever needs the lock.
import { DT } from '../core/catalog.js';
import { clamp, num } from './dom.js';
import { curve } from './input.js';
const DEAD = 0.18, STICK = 3.7, BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'select', 'dup', 'ddown', 'dleft', 'dright'], FIRE = ['rt', 'rb', 'x'], USE = ['a', 'lb'];
export function createHands(app, map) {
  const stale = new Set(); let was = {}, fresh = true, on = false, lx = 0, ly = 0, rx = 0, fire = false, use = false, tapFire = false, tapUse = false, weapon = 0;
  return {
    /** once a picture: what the controller says */
    pad(p) {
      if (fresh) { fresh = false; for (const n of BUTTONS) if (p[n]) stale.add(n); }      // what was held when a menu closed must be let go before it counts
      const now = {}; for (const n of BUTTONS) { if (!p[n]) stale.delete(n); now[n] = !!p[n] && !stale.has(n); } const hit = (n) => now[n] && !was[n];
      lx = num(p.lx); ly = num(p.ly); rx = num(p.rx); fire = FIRE.some((n) => now[n]); use = USE.some((n) => now[n]);
      if (on) { if (FIRE.some(hit)) tapFire = true; if (USE.some(hit)) tapUse = true; if (hit('y') || hit('dright')) weapon = 'next'; if (hit('dleft')) weapon = 'prev'; if (hit('select') || hit('dup')) map.toggle(); if (hit('ddown') && map.on) map.cycle(); } was = now;
    },
    /** once a step: what the game takes */
    read() {
      const o = { move: 0, strafe: 0, turn: 0, fire: false, use: false, run: false, weapon: 0 }; if (!on) return o; const S = app.settings, look = clamp(num(S.look, 1), 0.2, 4), m = Math.hypot(lx, ly);
      if (m > DEAD) { const k = Math.min(1, (m - DEAD) / (0.95 - DEAD)) / m; o.move = clamp(-ly * k, -1, 1); o.strafe = clamp(lx * k, -1, 1); o.run = S.run === false; } o.turn = -curve(rx) * STICK * look * DT || 0;
      o.fire = fire || tapFire; o.use = use || tapUse; o.weapon = weapon; tapFire = tapUse = false; weapon = 0; return o;
    },
    setOn(v) { on = !!v; fresh = true; was = {}; stale.clear(); lx = ly = rx = 0; fire = use = tapFire = tapUse = false; weapon = 0; },
  };
}
