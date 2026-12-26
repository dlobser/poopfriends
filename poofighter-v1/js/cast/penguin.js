// Squirt: the pressure washer, and the toboggan.
import { WORLD } from '../core/catalog.js';
import { drive, num, face, setFlags, call, sim, enemyOf, hittable, touching, shoveBoulders, drip, beat, width, height, clamp } from './util.js';

const WIND = 0.24, JET = 0.8;

export const jet = {
  max: 2,
  start(ctx, p, ab) {
    ab.data.dir = face(p);
    ab.data.shot = call(ctx, 'newShot', p, { kind: 'squirts', mult: 1, cap: 11 });
    p.forcePose = 'jet'; setFlags(p, { noControl: true });
    call(ctx, 'sound', 'bubble', { x: p.x, pitch: 1.4 });
    call(ctx, 'fx', 'sweat', p.x, p.y - height(p), {});
  },
  update(ctx, p, ab, dt) {
    const d = ab.data, t = d.t - WIND;
    p.facing = d.dir;
    if (t < 0) { p.vx = 0; return false; }
    if (t >= JET) return t > JET + 0.15;
    p.vx = d.dir * 280 * (1 - 0.4 * t / JET); // recoil
    // starts dead flat and lifts a little to reach the far side
    const a = 0.05 + 0.17 * t / JET, n = drip(d, 200, dt);
    if (n) call(ctx, 'emit', p, { kind: 'squirts', n, dx: -d.dir * Math.cos(a), dy: -Math.sin(a), speed: 1700, spread: 0.035, jitter: 0.05, shot: d.shot });
    if (beat(d, 'fxT', 0.16)) { call(ctx, 'shake', 2); call(ctx, 'sound', 'spatter', { x: p.x, gain: 0.7, pitch: 1.4 }); }
    return false;
  },
  ai: {
    face: 'away',
    good: (c) => (c.adx > 90 && c.adx < 950 && c.dy > -110 && c.dy < 70 ? 0.85 : 0),
  },
};

export const bellySlide = {
  max: 2.4,
  start(ctx, p, ab) {
    ab.data.dir = face(p); ab.data.time = 1.1;
    p.forcePose = 'slide'; setFlags(p, { low: true, noSlip: true, noControl: true });
    if (p.onGround) p.vy = Math.min(num(p.vy), -160);
    call(ctx, 'sound', 'whoosh', { x: p.x, pitch: 1.2 });
  },
  update(ctx, p, ab, dt) {
    const d = ab.data, dir = d.dir;
    if (d.t < 0.1) { p.vx = dir * 250; return false; }
    const wet = clamp(num(p.slip), 0, 1);
    if (wet > 0.3) d.time = Math.min(1.6, d.time + dt * 0.7);
    p.facing = dir;
    const left = d.time - d.t;
    drive(p, d, dir * (850 + 280 * wet) * clamp(0.35 + left * 4, 0.35, 1));
    sim(ctx, 'push', p.x + dir * width(p) * 0.6, p.y - 14, 46, dir * 130, -90);
    shoveBoulders(ctx, p, d, dir, 520);
    if (beat(d, 'fxT', 0.12)) call(ctx, 'fx', wet > 0.3 ? 'splat' : 'dust', p.x - dir * width(p) * 0.4, p.y, { dir: -dir, r: 22 });
    const e = enemyOf(ctx, p);
    if (!d.hit && hittable(e) && touching(p, e, 6, -8)) {
      d.hit = true;
      call(ctx, 'knock', e, dir * 280, -480, { stun: 0.5, pose: 'slip' });
      call(ctx, 'fx', 'stars', e.x, e.y - height(e), {});
      call(ctx, 'sound', 'boing', { x: e.x, pitch: 1.3 });
      call(ctx, 'popup', e.x, e.y - height(e) - 20, 'WHOOPS!', 'info', p.i);
    }
    return left <= 0 || (dir > 0 ? p.x + width(p) / 2 > WORLD.w - 6 : p.x - width(p) / 2 < 6);
  },
  ai: {
    face: 'toward',
    good: (c) => (c.sameTier && c.me.onGround && c.adx > 90 && c.adx < 620 ? 0.6 : 0),
  },
};
