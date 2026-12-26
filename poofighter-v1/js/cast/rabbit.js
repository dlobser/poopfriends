// Bun-Bun: a stream of pellets in a sweeping arc, and a giant hop.
import { num, face, setFlags, call, butt, drip, beat, hop, hopRise, landed, groundShock, claimAround } from './util.js';

const STORM = 1.5, WIND = 0.18;

export const pelletStorm = {
  max: 3,
  start(ctx, p, ab) {
    ab.data.shot = call(ctx, 'newShot', p, { kind: 'pellets', mult: 1, cap: 12 });
    p.forcePose = 'storm'; p.speedMul = 0.75;
    call(ctx, 'sound', 'rattle', { x: p.x, gain: 0.8, pitch: 1.3 });
    call(ctx, 'fx', 'sweat', p.x, p.y - 80, {});
  },
  update(ctx, p, ab, dt) {
    const d = ab.data, t = d.t - WIND;
    if (t < 0) return false;
    if (t >= STORM) { p.forcePose = null; return t >= STORM + 0.12; }
    // the arc climbs and sinks, so it rakes the arena instead of hitting one spot: walk in under it
    const a = 0.55 - 0.27 * Math.cos(t * 4.2), n = drip(d, 30, dt);
    if (n) call(ctx, 'emit', p, { kind: 'pellets', n, dx: -face(p) * Math.cos(a), dy: -Math.sin(a), speed: 1150, spread: 0.1, jitter: 0.08, shot: d.shot });
    if (beat(d, 'fxT', 0.25)) { const b = butt(ctx, p); call(ctx, 'fx', 'steam', b.x, b.y, { dir: -face(p) }); call(ctx, 'shake', 1.5); }
    return false;
  },
  ai: {
    face: 'away',
    good: (c) => (c.adx > 170 && c.adx < 850 && c.dy > -260 && c.dy < 150 ? 0.8 : 0),
    steer(c, out) { if (c.facing === c.dir) out[c.dir > 0 ? 'left' : 'right'] = true; },
  },
};

export const thump = {
  max: 3.2,
  start(ctx, p) {
    p.forcePose = 'thump'; setFlags(p, { noControl: true });
    call(ctx, 'sound', 'boing', { x: p.x, pitch: 0.8 });
    call(ctx, 'fx', 'dust', p.x, p.y, {});
  },
  update(ctx, p, ab, dt) {
    const d = ab.data;
    if (d.t < 0.14 && !d.up) { p.vx = num(p.vx) * 0.8; return false; }
    if (!d.up) {
      d.up = true;
      setFlags(p, { noControl: false });
      hop(p, d, num(p.char && p.char.jump, 1200) * 1.27); // 1.6 times as high as a jump
      return false;
    }
    if (d.hit) {
      d.after += dt;
      // what the thump threw up is still leaving the floor: keep it ours for a moment
      if (d.after < 0.1) claimAround(ctx, p, p.x, p.y - 60, 210, d.shot);
      return d.after > 0.25;
    }
    if (hopRise(ctx, p, d, dt)) return false;
    if (!landed(p, d)) { if (p.vy > 0) p.vy = Math.max(p.vy, Math.min(1500, p.vy + 2200 * dt)); return d.t > 3; }
    d.hit = true; d.after = 0;
    d.shot = call(ctx, 'newShot', p, { kind: 'pellets', mult: 1, cap: 10 });
    p.vx = 0; setFlags(p, { noControl: true });
    const got = groundShock(ctx, p, { r: 200, strength: 750, up: 900, out: 260, stun: 0.25, shot: d.shot });
    call(ctx, 'fx', 'shock', p.x, p.y, { r: 200, owner: p.i });
    call(ctx, 'sound', 'rumble', { x: p.x, gain: 1, pitch: 1.2 });
    call(ctx, 'shake', 12);
    if (got) call(ctx, 'popup', p.x, p.y - 110, 'THUMP!', 'info', p.i);
    return false;
  },
  ai: {
    good: (c) => (c.adx < 380 && Math.abs(c.dy) < 230 ? (c.adx < 220 ? 0.7 : 0.4) : 0),
    steer(c, out) { if (c.adx > 25) out[c.dir > 0 ? 'right' : 'left'] = true; },
  },
};
