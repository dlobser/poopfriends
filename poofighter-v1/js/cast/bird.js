// Splat: bombing runs, and one big flap.
import { num, call, sim, enemyOf, hittable, claimAround, beat, height, width, signOr, face } from './util.js';

const WHITE = [0.95, 0.95, 0.92], DARK = [0.2, 0.16, 0.1];

export const bombRun = {
  max: 3,
  start(ctx, p, ab) {
    ab.data.shot = call(ctx, 'newShot', p, { kind: 'squirts', mult: 1, cap: 11 });
    p.forcePose = 'fly'; p.speedMul = 1.25;
    if (p.onGround) p.vy = Math.min(num(p.vy), -820); // it needs some height to be any use
    call(ctx, 'sound', 'whoosh', { x: p.x, pitch: 1.4 });
  },
  update(ctx, p, ab) {
    const d = ab.data;
    if (d.t < 0.2) return false;
    if (d.t >= 2.2) return true;
    if (!p.onGround && p.vy > 160) p.vy = 160; // gliding
    // separate drops, each a white splat with a dark middle: 80 particles a second in all
    if (!p.onGround && beat(d, 'dropT', 0.1)) {
      const x = p.x - face(p) * width(p) * 0.2, y = p.y - 6;
      call(ctx, 'emit', p, { kind: 'squirts', n: 6, x, y, dx: 0, dy: 1, speed: 480, spread: 0.22, jitter: 0.12, color: WHITE, shot: d.shot });
      call(ctx, 'emit', p, { kind: 'squirts', n: 2, x, y, dx: 0, dy: 1, speed: 480, spread: 0.04, jitter: 0.03, color: DARK, r: 1.2, shot: d.shot });
      if (beat(d, 'plopT', 0.2)) call(ctx, 'sound', 'plop', { x: p.x, gain: 0.5, pitch: 1.5 });
    }
    return false;
  },
  ai: {
    good: (c) => (c.adx < 480 && c.dy > -150 ? (c.dy > 60 ? 0.9 : 0.6) : 0),
    // over their heads and back again, flapping when low
    steer(c, out) {
      if (c.adx > 30) out[c.dir > 0 ? 'right' : 'left'] = true;
      if (c.dy < 190 && c.me.vy > 40 && c.tick % 12 < 5) out.up = true;
    },
  },
};

export const gust = {
  max: 1.2,
  start(ctx, p, ab) {
    ab.data.shot = call(ctx, 'newShot', p, { kind: 'mush', mult: 1, cap: 11 });
    p.forcePose = 'gust'; p.speedMul = 0.4;
    call(ctx, 'sound', 'whoosh', { x: p.x, gain: 0.5, pitch: 1.6 });
  },
  update(ctx, p, ab) {
    const d = ab.data, R = 260, y = p.y - height(p) / 2, e = enemyOf(ctx, p);
    if (d.t < 0.14) return false;
    if (!d.flap) {
      d.flap = true;
      const dir = signOr(e ? e.x - p.x : 0, face(p));
      p.facing = dir;
      claimAround(ctx, p, p.x, y, R, d.shot, { reflect: [dir, 0], boost: 1.1 });
      sim(ctx, 'radial', p.x, y, R, 620);
      if (ctx.gas && ctx.gas.splat) for (let k = -1; k <= 1; k += 2) call(ctx.gas, 'splat', p.x + k * 60, y, k * 900, -80, 90, null);
      // no ctx function moves a cloud, so give it speed and the game drifts it
      for (const c of (ctx.state && ctx.state.clouds) || []) {
        const dx = c.x - p.x, dy = c.y - y, l = Math.hypot(dx, dy);
        if (l > R + num(c.r)) continue;
        c.vx = num(c.vx) + signOr(dx, dir) * 420; c.vy = num(c.vy) + (l > 1 ? dy / l : 0) * 160 - 40;
      }
      if (hittable(e) && Math.hypot(e.x - p.x, e.y - p.y) < R) call(ctx, 'knock', e, dir * 420, -240, { stun: 0 });
      if (!p.onGround) p.vy = Math.min(num(p.vy), -260);
      call(ctx, 'fx', 'gust', p.x, y, { r: R, dir, owner: p.i });
      call(ctx, 'sound', 'whoosh', { x: p.x, gain: 1, pitch: 0.8 });
      call(ctx, 'shake', 6);
    }
    return d.t > 0.42;
  },
  ai: { good: (c) => (c.incoming && c.adx < 620 ? 0.95 : c.inCloud ? 0.8 : c.dist < 130 ? 0.25 : 0) },
};
