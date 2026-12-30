// Scripted players for the tests, written apart from the crowd's brain on purpose (see tell-test.mjs).
import { open } from '../js/game/path.js';
const D8 = Math.PI / 4;
export function person(kind, r) {
  const slack = r.range(0.42, 0.85), idle = r.range(0.7, 1.4); let to = null, wait = r.range(0.5, 3), dir = -1, react = 0, stuck = 0, lx = 0, ly = 0, t = 0;
  const step8 = (b, x, y) => (Math.round(Math.atan2(y - b.y, x - b.x) / D8) + 8) % 8;
  return (b, R, dt) => {
    t += dt; const m = R.room;
    if (kind === 'runner') { if (!to || Math.abs(b.x - to[0]) < 30) to = [b.x > (m.x0 + m.x1) / 2 ? m.x0 + 30 : m.x1 - 30, m.y1 - 40]; return b.y < m.y1 - 60 ? 2 : b.x < to[0] ? 0 : 4; }
    if (kind === 'spinner') return ((t * 6) | 0) % 8;
    if (kind === 'statue') return -1;
    if (kind === 'dither') return ((t * 3) | 0) % 2 ? 0 : 4;
    // a person: picks a place to be (one can see it is free), pushes the stick there, looks again a few times a second, goes round what is in the way by feel
    if (wait > 0) { wait -= dt; if (b.fidget > 0.3 && wait > 0.8) wait = r.range(0.2, 0.8); return -1; }
    if (!to) {
      for (let k = 0; k < 60; k++) { let x, y; const u = r(); if (kind === 'careful' ? u < 0.3 : u < 0.15) { const s = m.spots[r.int(m.spots.length)]; if (s.by >= 0) continue; x = s.ax; y = s.ay; } else { const d = kind === 'careful' ? r.range(60, 420) : r.range(50, 230), a = r() * 6.283; x = b.x + Math.cos(a) * d; y = b.y + Math.sin(a) * d; } if (open(m.grid, x, y)) { to = [x, y]; break; } } if (!to) return -1; stuck = 0; lx = -1e4; ly = 0; react = 0;
    }
    react -= dt; const d = Math.hypot(to[0] - b.x, to[1] - b.y);
    if (d < 20 || stuck > 2) { to = null; dir = -1; wait = kind === 'careful' ? (r() < 0.3 ? r.range(0.3, 1.5) : idle * r.range(1.5, 7)) : idle * r.range(0.4, 5); return -1; }
    if (react <= 0) { react = r.range(0.15, 0.32); if (Math.hypot(b.x - lx, b.y - ly) < 8) { stuck++; dir = (dir + (r() < 0.5 ? 2 : 6) + 8) % 8; react = 0.4; } else { const a = step8(b, to[0], to[1]), dx = to[0] - b.x, dy = to[1] - b.y, off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - dir * D8), Math.cos(Math.atan2(dy, dx) - dir * D8))); if (dir < 0 || off > slack) dir = a; } lx = b.x; ly = b.y; }
    return dir;
  };
}

/** a first evening: stands about for 3 to 15 s wondering which one he is, then goes a long way in one line */
export function beginner(r) { let wait = r.range(1, 5), dir = -1, go = 0; return (b, R, dt) => { if (wait > 0) { wait -= dt; if (wait <= 0) { dir = r.int(8); go = r.range(0.6, 2.8); } return -1; } go -= dt; if (go <= 0) wait = r.range(3, 15); return dir; }; }
/** the hands of somebody who hides and deals: taps when the gas is there and he has company (or is tired of waiting), then strolls on. He never accuses. */
export function dealer(r) { let t = r.range(1, 5), hold = 0; return (R, p, dt) => { const b = R.bodies[R.me[p]]; if (R.phase !== 'run' || R.hidden.gas[p] < 1) { t = r.range(0.5, 5); return false; } if (hold > 0) { hold -= dt; if (hold <= 0) t = r.range(1, 6); return hold > 0; } t -= dt; if (t > 0) return false; let n = 0; for (const o of R.bodies) if (o !== b && !o.gone && Math.hypot(o.x - b.x, o.y - b.y) < 110) n++; if (n > 0 || t < -4) hold = 0.15; return false; }; }
