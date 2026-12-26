// Patty: one enormous pie, and a charge with the head down.
import { WORLD } from '../core/catalog.js';
import { drive, num, face, setFlags, call, sim, enemyOf, hittable, touching, shoveBoulders, once, beat, width, height, clamp } from './util.js';

const PIE = 110;

export const cowPie = {
  max: 1.6,
  start(ctx, p, ab) {
    ab.data.left = PIE;
    ab.data.shot = call(ctx, 'newShot', p, { kind: 'mush', mult: 1, cap: 14 });
    p.forcePose = 'pie'; p.speedMul = 0.35;
    call(ctx, 'sound', 'toot', { x: p.x, pitch: 0.6 });
    call(ctx, 'fx', 'sweat', p.x, p.y - height(p), {});
  },
  update(ctx, p, ab, dt) {
    const d = ab.data;
    // the tell: a moment of hanging there, straining
    if (d.t < 0.28) { if (!p.onGround) p.vy = clamp(num(p.vy), -200, 60); return false; }
    if (d.left > 0) {
      const n = Math.min(d.left, Math.max(1, Math.round(PIE * dt / 0.13)));
      d.left -= n;
      const air = !p.onGround, x = p.x - (air ? 0 : face(p) * width(p) * 0.55), y = air ? p.y - 8 : p.y - height(p) * 0.35;
      for (let k = -1; k <= 1; k++) {
        const m = Math.floor((n + 1 + k) / 3);
        if (m > 0) call(ctx, 'emit', p, { kind: 'mush', n: m, x: x + k * 20, y, dx: (air ? 0 : -face(p) * 0.6) + k * 0.12, dy: air ? 1 : 0.8,
          speed: air ? 560 : 300, spread: 0.45, jitter: 0.25, r: 1.15, shot: d.shot });
      }
      if (air) p.vy = Math.min(num(p.vy), -320);
      if (once(d, 'boom')) {
        call(ctx, 'sound', 'splat', { x: p.x, gain: 1, pitch: 0.55 });
        call(ctx, 'fx', 'splat', x, y, { r: 80, owner: p.i });
        call(ctx, 'shake', 9);
      }
      return false;
    }
    return d.t > 0.65;
  },
  ai: {
    face: 'away',
    good(c) {
      if (!c.me.onGround) return c.dy > 90 && c.adx < 85 && c.clearDrop ? 1 : 0;
      return c.adx < 105 && Math.abs(c.dy) < 50 ? 0.6 : 0;
    },
  },
};

export const stampede = {
  max: 2.4,
  start(ctx, p, ab) {
    ab.data.dir = face(p);
    p.forcePose = 'charge'; setFlags(p, { noControl: true });
    call(ctx, 'sound', 'rumble', { x: p.x, pitch: 1.1 });
  },
  update(ctx, p, ab, dt) {
    const d = ab.data, dir = d.dir;
    if (d.t < 0.32) { // pawing the ground
      p.vx = 0; p.facing = dir;
      if (beat(d, 'paw', 0.1)) call(ctx, 'fx', 'dust', p.x - dir * width(p) * 0.4, p.y, { dir: -dir });
      return false;
    }
    if (d.stop) { d.after += dt; p.vx = num(p.vx) * 0.85; return d.after > 0.22; }
    setFlags(p, { unstoppable: true });
    p.facing = dir; drive(p, d, dir * 900);
    const front = p.x + dir * width(p) * 0.55;
    sim(ctx, 'push', front + dir * 20, p.y - height(p) * 0.35, 85, dir * 260, -120);
    shoveBoulders(ctx, p, d, dir, 1000);
    if (beat(d, 'dust', 0.09)) { call(ctx, 'fx', 'dust', p.x - dir * width(p) * 0.4, p.y, { dir: -dir }); call(ctx, 'shake', 2.5); }
    const e = enemyOf(ctx, p);
    if (!d.hit && hittable(e) && touching(p, e, 8, -10)) {
      d.hit = true;
      call(ctx, 'knock', e, dir * 950, -640, { stun: 0.4 });
      call(ctx, 'fx', 'stars', e.x, e.y - height(e), {});
      call(ctx, 'sound', 'swat', { x: e.x, pitch: 0.7 });
      call(ctx, 'popup', e.x, e.y - height(e) - 20, 'MOO-VE!', 'info', p.i);
      call(ctx, 'shake', 10);
    }
    const wall = dir > 0 ? p.x + width(p) / 2 > WORLD.w - 6 : p.x - width(p) / 2 < 6;
    if (wall) { // missed: that hurts, and it is the moment to get even
      p.vx = -dir * 260; p.vy = Math.min(num(p.vy), -260);
      call(ctx, 'fx', 'stars', p.x + dir * 30, p.y - height(p), {});
      call(ctx, 'sound', 'swat', { x: p.x, pitch: 0.5 });
      call(ctx, 'popup', p.x - dir * 60, p.y - height(p) - 10, 'BONK!', 'info', p.i);
      call(ctx, 'shake', 12);
      d.stop = true; d.after = 0;
      if (!d.hit) { setFlags(p, { unstoppable: false }); call(ctx, 'stun', p, 0.5); }
      return false;
    }
    if (d.t >= 1.32) { d.stop = true; d.after = 0; }
    return false;
  },
  ai: {
    face: 'toward',
    good: (c) => (c.sameTier && c.me.onGround && c.adx > 110 && c.adx < 620 ? 0.6 : 0),
  },
};
