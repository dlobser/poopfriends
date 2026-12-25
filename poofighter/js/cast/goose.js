// Honk: loud, and regular.
import { num, face, call, enemyOf, hittable, drip, beat, butt, height, midY } from './util.js';

const RANGE = 320;

export const honk = {
  max: 1.6,
  start(ctx, p) {
    p.forcePose = 'honk'; p.speedMul = 0.15;
    call(ctx, 'sound', 'whoosh', { x: p.x, gain: 0.5, pitch: 1.8 }); // breathing in
    call(ctx, 'fx', 'gust', p.x, midY(p), { r: 60, dir: face(p) });
  },
  update(ctx, p, ab) {
    const d = ab.data;
    if (d.t < 0.34) return false; // time to run, if you know what is coming
    if (!d.done) {
      d.done = true;
      const e = enemyOf(ctx, p);
      call(ctx, 'fx', 'honk', p.x + face(p) * 30, p.y - height(p), { r: RANGE, dir: face(p), owner: p.i });
      call(ctx, 'popup', p.x + face(p) * 50, p.y - height(p) - 30, 'HONK!', 'big', p.i);
      call(ctx, 'shake', 11);
      if (hittable(e) && Math.hypot(e.x - p.x, midY(e) - midY(p)) < RANGE) {
        const full = e.gut && e.gut.length > 0;
        call(ctx, 'stun', e, 0.7);
        if (full) call(ctx, 'dump', e);
        call(ctx, 'popup', e.x, e.y - height(e) - 30, full ? 'SCARED POOPLESS!' : 'EEK!', full ? 'big' : 'info', p.i);
      }
    }
    return d.t > 0.7;
  },
  ai: { good: (c) => (c.dist < 270 && !(num(c.en.stun) > 0) ? (c.en.gut && c.en.gut.length ? 0.9 : 0.5) : 0) },
};

export const carpet = {
  max: 2.8,
  start(ctx, p, ab) {
    ab.data.shot = call(ctx, 'newShot', p, { kind: 'softserve', mult: 1, cap: 12 });
    p.forcePose = 'carpet'; p.speedMul = 1.45;
    call(ctx, 'sound', 'toot', { x: p.x, pitch: 1.3 });
  },
  update(ctx, p, ab, dt) {
    const d = ab.data;
    if (d.t < 0.12) return false;
    if (d.t >= 2.12) return true;
    const n = drip(d, 42, dt), b = butt(ctx, p);
    // low and backwards: it scores on whoever is chasing, and on whoever is jumped over
    if (n) call(ctx, 'emit', p, { kind: 'softserve', n, x: b.x, y: b.y, dx: -face(p) * 0.55, dy: 0.83, speed: 190, spread: 0.06, jitter: 0.05, strand: true, shot: d.shot });
    if (beat(d, 'fxT', 0.3)) call(ctx, 'sound', 'squish', { x: p.x, gain: 0.5 });
    return false;
  },
  ai: {
    good: (c) => (c.adx < 360 && Math.abs(c.dy) < 160 ? 0.55 : 0),
    // straight over the top of them, then on
    steer(c, out) {
      const go = c.run || (c.run = c.dir);
      out[go > 0 ? 'right' : 'left'] = true;
      if (c.adx < 190 && c.dir === go && c.tick % 40 < 22) out.up = true;
      if ((go > 0 && c.me.x > 1500) || (go < 0 && c.me.x < 100)) c.run = -go;
    },
  },
};
