// How the pigeon flies. It has a speed `s` along its path and the angle `g` of that path (up is +); what is held only says which angle it wants. Height and
// speed are traded for each other, so a dive that is let go of swoops back up by itself. `h` runs from -1 to 1 through a turn.
import { TUNE as T } from '../core/catalog.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const createBird = (p, x, y) => ({ p, x, y, s: 0, g: 0, d: 1, h: 1, vx: 0, vy: 0, sat: null, satT: 0, hx: 0, hy: 0, since: 9, dizzy: 0, beat: 0, flapping: false, diving: false, swooping: false, belly: T.belly, held: false, aimT: 0, aiming: false, cool: 0, bumps: 0 });
/** hand: what is held while it lands. The same thing still held does not take off again at once (it does when the belly has had time to fill) */
export function sit(b, perch, hand = null) { b.sat = perch; b.satT = 0; b.hx = hand ? hand.x : 0; b.hy = hand ? hand.y : 0; b.x = perch.x; b.y = perch.y + 26; b.s = b.g = b.vx = b.vy = 0; b.h = b.d; b.flapping = b.diving = b.swooping = false; }

export function stepBird(run, b, hand, dt) {
  const WORLD = run.world, over = b.y - Math.max(WORLD.at(b.x), WORLD.at(b.x + b.vx * 0.35));      // how far up it is, over the ground it is coming to
  b.since += dt;
  if (b.sat) {
    b.satT += dt; if (b.sat.berries && b.belly < T.belly && b.satT >= T.peck) { b.belly = T.belly; run.emit('full', b.p, b.x, b.y); }
    if (hand.x !== b.hx && !hand.x) b.hx = 0; if (hand.y !== b.hy && !hand.y) b.hy = 0; if (!hand.x && !hand.y) return;
    if (hand.x === b.hx && hand.y === b.hy ? b.satT < T.peck + 0.15 : b.satT < 0.12) return;
    if (hand.x) b.d = b.h = hand.x; b.sat = null; b.since = 0; b.s = T.hop; b.g = hand.y < 0 ? -0.7 : hand.y > 0 ? 0.85 : 0.3; run.emit('takeoff', b.p, b.x, b.y);
  }
  if (b.dizzy > 0) b.dizzy -= dt; const x = b.dizzy > 0 ? 0 : hand.x, y = b.dizzy > 0 ? 0 : hand.y;
  /* ---- which way: a quick bank, never a jump */
  if (x && x !== b.d) { b.d = x; run.emit('turn', b.p, b.x, b.y); } if (b.h !== b.d) { b.h = clamp(b.h + b.d * dt * 2 / T.turn, -1, 1); b.s -= b.s * 0.32 * dt; }
  /* ---- the angle it wants, and how fast it may bend towards it */
  const spare = clamp((b.s - T.cruise * 1.06) / 620, 0, 1), was = b.diving; let want, rate; b.diving = y < 0; b.flapping = false;
  if (y < 0) { want = -T.dive; rate = T.tip; if (!was) run.emit('dive', b.p, b.x, b.y); }
  else {
    if (y > 0) { want = Math.max(T.climb, T.swoop * spare); b.flapping = spare < 0.35; } else { want = -T.sink + (T.swoop + T.sink) * Math.sqrt(spare); if (over < T.low && !spare) want = clamp((T.low - over) / 240, 0, 0.5); }
    rate = T.bend; if (b.g < 0) { const room = Math.max(12, over - 62), need = b.s * (1 - Math.cos(b.g)) / room; rate = clamp(need * 1.12, T.bend, T.bendMax); }      // let go in time and it always gets round
  }
  b.swooping = y >= 0 && spare > 0.08; if (was && y >= 0 && b.g < -0.3) run.emit('swoop', b.p, b.x, b.y);
  if (b.y > WORLD.top - 160 && want > 0) want *= clamp((WORLD.top - b.y) / 160, 0, 1); b.g += clamp((want - b.g) * 9 * dt, -rate * dt, rate * dt);
  /* ---- the speed */
  const up = Math.sin(b.g);
  if (y < 0) b.s = Math.min(T.top, b.s - T.fall * up * dt);
  else if (b.flapping) { const beat = b.beat; b.beat += dt * T.beat; if (Math.floor(beat) !== Math.floor(b.beat)) run.emit('flap', b.p, b.x, b.y); b.s += (T.climbSpeed * (1 + 0.2 * Math.sin(b.beat * 6.283)) - b.s) * 1.9 * dt; }
  else { b.s -= T.fall * (up > 0 ? T.rise : 0.6) * up * dt; b.s += (T.cruise - b.s) * (b.s > T.cruise ? T.drag : T.gain) * dt; }
  b.s = Math.max(180, b.s); b.vx = b.s * Math.cos(b.g) * b.h; b.vy = b.s * Math.sin(b.g); b.x += b.vx * dt; b.y += b.vy * dt;
  /* ---- what is in the way */
  const floor = WORLD.at(b.x) + T.bird + 4; if (b.y < floor) { const hard = b.vy < -260; b.y = floor; if (hard) bump(run, b); b.g = Math.max(b.g, 0.5); }
  if (b.y > WORLD.top) { b.y = WORLD.top; b.g = Math.min(b.g, 0); }
  if (b.x < WORLD.edge) { b.x = WORLD.edge; if (b.d < 0) { b.d = 1; bump(run, b); } } else if (b.x > WORLD.w - WORLD.edge) { b.x = WORLD.w - WORLD.edge; if (b.d > 0) { b.d = -1; bump(run, b); } }
  // three bumps in a row in one spot (wedged between an awning and a parasol): for a moment it slips through
  b.jam = Math.max(0, (b.jam || 0) - dt * 0.8); b.slip = Math.max(0, (b.slip || 0) - dt); if (!b.slip) for (const c of run.park.roofs) { if (b.x < c.lo - T.bird || b.x > c.hi + T.bird) continue; knock(run, b, c); }
  /* ---- a branch */
  if (b.since > T.off && y >= 0) for (const q of run.park.perches) { const dx = q.x - b.x; if (dx > T.perch || dx < -T.perch) continue; const dy = q.y + 26 - b.y; if (dx * dx + dy * dy < T.perch * T.perch && b.s < (q.berries ? T.perchSpeed : T.lampSpeed) && (q.berries || y > 0)) { sit(b, q, hand); run.emit('perch', b.p, b.x, b.y, q.berries ? 1 : 0); break; } }
}
/** off something hard: pushed out of it, most of the speed gone if it was met head on, and a few feathers */
function knock(run, b, c) {
  let nx, ny, deep; const R = T.bird;
  if (c.r) { nx = b.x - c.x; ny = b.y - c.y; const l = Math.hypot(nx, ny) || 1; deep = c.r + R - l; if (deep <= 0) return; nx /= l; ny /= l; }
  else { const qx = clamp(b.x, c.x0, c.x1), qy = clamp(b.y, c.y0, c.y1), dx = b.x - qx, dy = b.y - qy, l = Math.hypot(dx, dy); if (l >= R) return; if (l > 0.01) { nx = dx / l; ny = dy / l; deep = R - l; } else { ny = b.y > (c.y0 + c.y1) / 2 ? 1 : -1; nx = 0; deep = ny > 0 ? c.y1 + R - b.y : b.y - c.y0 + R; } }
  b.x += nx * deep; b.y += ny * deep; const into = -(b.vx * nx + b.vy * ny); if (into <= 0) return;
  // it goes on along the surface, over or under, the way it was heading: nothing in the air turns the pigeon round or holds it
  const way = b.h < 0 ? -1 : 1; let tx = -ny, ty = nx; if (Math.abs(tx) < 0.3 ? (ty > 0) !== (b.y > (c.r ? c.y - c.r * 0.25 : (c.y0 + c.y1) / 2)) : tx * way < 0) { tx = -tx; ty = -ty; }
  const v = Math.hypot(b.vx, b.vy); b.g = clamp(Math.atan2(ty, Math.max(0.12, tx * way)), -1.4, 1.4); if (into > 300) { b.s = v * 0.86; bump(run, b); b.s = Math.max(420, v * 0.6); } else b.s = Math.max(330, v - into * 0.15);
}
function bump(run, b) { if (b.dizzy > 0) return; b.dizzy = T.bump; b.s = Math.max(330, b.s * 0.45); b.bumps++; b.jam = (b.jam || 0) + 1; if (b.jam > 2.2) { b.jam = 0; b.slip = 0.7; } run.emit('bump', b.p, b.x, b.y); }
