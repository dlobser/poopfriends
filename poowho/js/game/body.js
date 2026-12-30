// What every animal's body obeys. Nothing in this file knows, or may ever know, who is a player: a body gets a wish (a direction or none) and that is all.
import { TUNE as T, DIRX, DIRY } from '../core/catalog.js';

export function makeBody(id, x, y, face) {
  return { id, x, y, vx: 0, vy: 0, face, aim: face, notch: 0, want: -1, moving: false, still: 0, idle: 0, ax: x, ay: y, spot: -1, sit: 0, fidget: 0,
    waveIn: 0, waveT: 0, wobbleT: 0, blushT: 0, pointT: 0, huff: false, flee: false, gone: false, pose: 'idle', poseT: 0, seat: false, walked: 0, act: '' };
}
/** out of a chair (or away from the cooler) */
export function leave(b, spots) { if (b.spot >= 0) { const s = spots[b.spot]; s.by = -1; b.spot = -1; if (b.seat) { b.x = s.ax + (b.x - s.ax) * 0.5; b.y = s.ay + (b.y - s.ay) * 0.5; } b.seat = false; } }

/** everybody one step on. `room`: the furniture. */
export function stepBodies(B, room, dt) {
  const S = room.spots, q = 1 - Math.exp(-dt / T.ease);
  for (const b of B) {
    if (b.gone) continue; const stuck = b.blushT > 0 || b.pointT > 0 || b.act !== '', want = stuck ? -1 : b.want, k = b.huff ? T.huff : b.flee ? 2.1 : 1;
    b.wobbleT = Math.max(0, b.wobbleT - dt); b.blushT = Math.max(0, b.blushT - dt); b.pointT = Math.max(0, b.pointT - dt);
    if (want >= 0) { if (b.spot >= 0) leave(b, S); b.aim = want; }
    if (b.face !== b.aim) { b.notch += dt; if (b.notch >= T.notch) { b.notch = 0; const d = (b.aim - b.face + 8) % 8; b.face = (b.face + (d <= 4 ? 1 : 7)) % 8; } } else b.notch = 0;
    const vx = want >= 0 ? DIRX[want] * T.speed * k : 0, vy = want >= 0 ? DIRY[want] * T.speed * k : 0;
    b.vx += (vx - b.vx) * q; b.vy += (vy - b.vy) * q; const v = Math.hypot(b.vx, b.vy); b.moving = want >= 0 || v > 30;
    if (b.seat) { const s = S[b.spot], e = 1 - Math.exp(-dt * 14); b.x += (s.x - b.x) * e; b.y += (s.y - b.y) * e; b.vx = b.vy = 0; b.moving = false; }
    else { b.x += b.vx * dt; b.y += b.vy * dt; b.walked += v * dt; }
    b.still = b.moving ? 0 : b.still + dt;
  }
  // nobody walks through anybody. Whoever walks gives way more than whoever stands; whoever sits does not budge
  const D = T.r * 2 - 4;
  for (let i = 0; i < B.length; i++) {
    const a = B[i]; if (a.gone || a.huff || a.flee) continue;
    for (let j = i + 1; j < B.length; j++) {
      const b = B[j]; if (b.gone || b.huff || b.flee) continue; const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= D * D) continue; const d = Math.sqrt(d2) || 0.01, over = (D - d) * 0.35;
      const fa = a.seat || a.blushT > 0 ? 0 : a.moving ? 1 : 0.25, fb = b.seat || b.blushT > 0 ? 0 : b.moving ? 1 : 0.25, s = fa + fb; if (!s) continue; const ux = d2 ? dx / d : 1, uy = d2 ? dy / d : 0;
      // a little to one side as well, so that two who meet head on slide past each other
      const side = a.moving || b.moving ? 0.45 : 0; a.x -= (ux - uy * side) * over * fa / s; a.y -= (uy + ux * side) * over * fa / s; b.x += (ux - uy * side) * over * fb / s; b.y += (uy + ux * side) * over * fb / s;
    }
  }
  for (const b of B) {
    if (b.gone) continue; if (!b.seat && !b.flee) keepIn(b, room);
    // has he got anywhere? turning on the spot or stepping to and fro is not getting anywhere
    b.idle += dt; if (Math.hypot(b.x - b.ax, b.y - b.ay) > T.shift) { b.ax = b.x; b.ay = b.y; b.idle = 0; }
    b.fidget = b.act || b.blushT > 0 || b.huff ? 0 : Math.max(0, Math.min(1, (b.idle - (b.seat ? T.fidgetSit : T.fidget)) / 1.2));
    // at a chair he sits down, at the cooler he turns to it
    if (b.spot < 0 && !b.moving && !b.huff && !b.flee && !b.act && b.still > T.settle && b.blushT <= 0 && b.pointT <= 0) for (let i = 0; i < S.length; i++) {
      const s = S[i]; if (s.by >= 0 || Math.abs(s.ax - b.x) > T.near || Math.hypot(s.ax - b.x, s.ay - b.y) > T.near) continue; s.by = b.id; b.spot = i; b.seat = s.seat; b.aim = s.face; b.ax = b.x; b.ay = b.y; break;
    }
    if (b.waveIn > 0) { b.waveIn -= dt; if (b.waveIn <= 0 && !b.moving && !b.seat && b.blushT <= 0 && b.pointT <= 0) b.waveT = T.wave; }
    b.waveT = b.moving ? 0 : Math.max(0, b.waveT - dt);
    const pose = b.act || (b.pointT > 0 ? 'point' : b.blushT > 0 ? 'blush' : b.moving ? 'walk' : b.seat ? 'sit' : b.waveT > 0 ? 'wave' : b.fidget > 0 ? 'fidget' : 'idle');
    if (pose !== b.pose) { b.pose = pose; b.poseT = 0; } else b.poseT += dt;
  }
}
/** inside the walls and out of the furniture */
export function keepIn(b, room) {
  const r = T.r; b.x = Math.max(room.x0 + r, Math.min(room.x1 - r, b.x)); b.y = Math.max(room.y0 + r, Math.min(room.y1 - r, b.y));
  for (const t of room.things) {
    if (!t.solid) continue; const hw = t.w / 2, hd = t.d / 2, dx = b.x - t.x, dy = b.y - t.y; if (Math.abs(dx) >= hw + r || Math.abs(dy) >= hd + r) continue;
    const cx = Math.max(-hw, Math.min(hw, dx)), cy = Math.max(-hd, Math.min(hd, dy)), ex = dx - cx, ey = dy - cy, d = Math.hypot(ex, ey); if (d >= r) continue;
    if (d > 0.01) { b.x = t.x + cx + ex / d * r; b.y = t.y + cy + ey / d * r; }
    else { const px = hw + r - Math.abs(dx), py = hd + r - Math.abs(dy); if (px < py) b.x = t.x + (dx < 0 ? -1 : 1) * (hw + r); else b.y = t.y + (dy < 0 ? -1 : 1) * (hd + r); }
  }
  b.x = Math.max(room.x0 + r, Math.min(room.x1 - r, b.x)); b.y = Math.max(room.y0 + r, Math.min(room.y1 - r, b.y));
}
/** whom would b be pointing at? The nearest within reach and in front. list: bodies, or what is seen of them (watch.js) */
export function inFront(b, list) {
  let best = null, bs = 1e9;
  for (const o of list) { if (o.id === b.id || o.gone || o.huff || o.there === false) continue; const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 1; if (d > T.reach) continue; const a = Math.acos(Math.max(-1, Math.min(1, (dx * DIRX[b.face] + dy * DIRY[b.face]) / d))); if (a > T.cone) continue; const s = d * (1 + a); if (s < bs) { bs = s; best = o; } }
  return best;
}
