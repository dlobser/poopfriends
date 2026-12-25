// Cubby: square blocks, and a rear end nothing gets through.
import { num, face, setFlags, call, sim, enemyOf, butt, beat, layAt, claimAround, signOr, width, height } from './util.js';

const MAX_CUBES = 4;

export const cube = {
  max: 1.2,
  start(ctx, p) {
    p.forcePose = 'lay'; p.speedMul = 0.2;
    call(ctx, 'sound', 'squish', { x: p.x, pitch: 1.3 });
  },
  update(ctx, p, ab) {
    const d = ab.data;
    if (d.t < 0.12) return false;
    if (!d.laid) {
      d.laid = true;
      // the oldest one goes when there are too many: shorten its life and the game crumbles it
      const mine = ((ctx.state && ctx.state.boulders) || []).filter((b) => b.kind === 'cube' && (b.maker === undefined ? b.owner : b.maker) === p.i);
      mine.sort((a, b) => num(b.age) - num(a.age));
      for (let i = 0; i <= mine.length - MAX_CUBES; i++) mine[i].life = Math.min(num(mine[i].life, 0), num(mine[i].age));
      const at = layAt(p, 26);
      const b = call(ctx, 'boulder', p, { x: at.x, y: at.y, r: 26, vx: at.dir ? 0 : num(p.vx) * 0.3, vy: at.dir ? 0 : Math.max(200, num(p.vy)),
        kind: 'cube', color: p.char && p.char.poo, life: 22, mult: 0.75 });
      if (b) b.maker = p.i; // `owner` changes hands when somebody pushes it
      if (!at.dir) p.vy = Math.min(num(p.vy), -300);
      call(ctx, 'sound', 'pop', { x: p.x, pitch: 0.6 });
      call(ctx, 'fx', 'dust', at.x, at.y + 26, {});
    }
    return d.t > 0.32;
  },
  ai: {
    good(c) {
      if (!c.me.onGround) return c.dy > 90 && c.adx < 60 && c.clearDrop ? 0.95 : 0;
      return c.adx > 140 && c.adx < 520 && Math.abs(c.dy) < 120 ? 0.3 : 0;
    },
  },
};

export const buttShield = {
  max: 2.6,
  start(ctx, p, ab) {
    ab.data.shot = call(ctx, 'newShot', p, { kind: 'mush', mult: 1, cap: 12 });
    p.forcePose = 'shield'; p.speedMul = 0.45; setFlags(p, { armor: true });
    call(ctx, 'sound', 'ding', { x: p.x, pitch: 0.7 });
    call(ctx, 'fx', 'sparkle', butt(ctx, p).x, butt(ctx, p).y, { r: 40 });
  },
  update(ctx, p, ab) {
    const d = ab.data, e = enemyOf(ctx, p);
    if (e) p.facing = -signOr(e.x - p.x, -face(p));
    const out = -face(p), b = butt(ctx, p);
    const x = p.x + out * width(p) * 0.45, y = p.y - height(p) * 0.5, r = height(p) * 0.62;
    // the bum is only armoured on its own side: from above or in front the wombat is as soft as anyone
    const n = num(sim(ctx, 'countIn', x + out * 14, y, r));
    claimAround(ctx, p, x + out * 14, y, r, d.shot, { reflect: [out * 0.94, -0.34], boost: 1.05 });
    if (n > num(d.seen) + 2 && beat(d, 'ding', 0.14)) {
      call(ctx, 'fx', 'sparkle', b.x + out * 12, b.y, { dir: out });
      call(ctx, 'sound', 'boing', { x: p.x, gain: 0.6, pitch: 1.5 });
    }
    d.seen = n;
    for (const k of (ctx.state && ctx.state.boulders) || []) {
      if (k.owner === p.i || (k.x - p.x) * out < 0 || num(k.vx) * out > 0) continue;
      if (Math.abs(k.x - p.x) > k.r + width(p) / 2 + 24 || Math.abs(k.y - y) > k.r + height(p) / 2) continue;
      if (!beat(d, 'clang', 0.4)) break;
      call(ctx, 'blast', p.x, y, k.r * 2 + 90, 700, { by: p, players: false, boulders: true, lift: 0.3 });
      call(ctx, 'popup', p.x, p.y - 100, 'CLANG!', 'info', p.i);
      call(ctx, 'sound', 'ding', { x: p.x, pitch: 0.5 });
      call(ctx, 'shake', 6);
    }
    return d.t >= 2;
  },
  ai: { good: (c) => (c.incoming ? 0.95 : 0) },
};
