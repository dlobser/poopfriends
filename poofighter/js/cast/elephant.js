// Dumpy: the biggest one, and the hoover.
import { num, face, setFlags, call, sim, beat, layAt, kindOfMat, width, height, color, clamp } from './util.js';

export const megaDump = {
  max: 2,
  start(ctx, p) {
    p.forcePose = 'mega'; setFlags(p, { noControl: true });
    call(ctx, 'sound', 'rumble', { x: p.x, pitch: 0.7 });
  },
  update(ctx, p, ab) {
    const d = ab.data;
    if (d.t < 0.7) {
      p.vx = num(p.vx) * 0.6;
      if (!p.onGround) p.vy = Math.min(num(p.vy), 90);
      if (beat(d, 'sweat', 0.14)) { call(ctx, 'fx', 'sweat', p.x + face(p) * 20, p.y - height(p), {}); call(ctx, 'shake', 1 + d.t * 4); }
      return false;
    }
    if (!d.out) {
      d.out = true;
      const at = layAt(p, 58, 2);
      call(ctx, 'boulder', p, { x: at.x, y: at.y, r: 58, vx: at.dir * 190, vy: at.dir ? -60 : 260, kind: 'mega', color: color(p), life: 30, mult: 1.15 });
      p.vy = Math.min(num(p.vy), at.dir ? -260 : -520);
      p.vx = -at.dir * 160;
      call(ctx, 'popup', at.x, at.y - 80, 'TIMBER!', 'big', p.i);
      call(ctx, 'sound', 'fart', { x: p.x, gain: 1, pitch: 0.55 });
      call(ctx, 'fx', 'dust', at.x, p.y, { r: 90 });
      call(ctx, 'shake', 16);
    }
    return d.t > 1;
  },
  ai: {
    face: 'away',
    good: (c) => (c.me.onGround ? (c.adx > 130 && c.adx < 430 && c.dy > -40 ? 0.6 : 0) : (c.dy > 120 && c.adx < 60 && c.clearDrop ? 0.8 : 0)),
  },
};

const SUCK = 0.5, BLOW = 0.32;

export const trunk = {
  max: 1.8,
  start(ctx, p, ab) {
    Object.assign(ab.data, { got: 0, out: { color: [0, 0, 0], mat: 5 }, sum: [0, 0, 0], mats: {}, dir: face(p) });
    ab.data.shot = call(ctx, 'newShot', p, { kind: 'mush', mult: 1, cap: 12 });
    p.forcePose = 'trunk'; p.speedMul = 0.3;
    call(ctx, 'sound', 'whoosh', { x: p.x, pitch: 0.7 });
  },
  update(ctx, p, ab, dt) {
    const d = ab.data, dir = d.dir;
    p.facing = dir;
    const tipX = clamp(p.x + dir * (width(p) / 2 + 20), 6, 1594), tipY = p.y - height(p) * 0.5;
    if (d.t < SUCK) {
      const cx = p.x + dir * 115, cy = p.y - 45;
      sim(ctx, 'radial', tipX, tipY, 200, -90);
      if (d.got < 80) {
        const n = num(sim(ctx, 'collect', cx, cy, 145, Math.min(6, 80 - d.got), d.out));
        if (n > 0) {
          const c = d.out.color;
          if (c) for (let k = 0; k < 3; k++) d.sum[k] += num(c[k], 0.3) * n;
          const m = num(d.out.mat, 5);
          d.mats[m] = num(d.mats[m]) + n;
          d.got += n;
        }
      }
      // ctx has nothing that moves food: slide it along, and the body eats it when it arrives
      for (const f of (ctx.state && ctx.state.foods) || []) {
        const dx = f.x - p.x, ddx = tipX - f.x, ddy = tipY - f.y, l = Math.hypot(ddx, ddy);
        if (dx * dir < 0 || dx * dir > 250 || Math.abs(f.y - cy) > 120 || l < 1) continue;
        const s = Math.min(l, 520 * dt);
        f.x += ddx / l * s; f.y += ddy / l * s; f.vy = 0; f.landed = false;
      }
      if (beat(d, 'fxT', 0.12)) call(ctx, 'fx', 'gust', cx + dir * 60, cy, { dir: -dir, r: 70 });
      return false;
    }
    if (d.t < SUCK + 0.08) return false; // cheeks full: duck now
    if (!d.kind) {
      let best = 5, most = -1;
      for (const m in d.mats) if (d.mats[m] > most) { most = d.mats[m]; best = +m; }
      d.kind = kindOfMat(best);
      d.color = d.got > 0 ? d.sum.map((v) => v / d.got) : color(p);
      d.left = d.total = Math.max(20, d.got);
      call(ctx, 'sound', 'spatter', { x: p.x, gain: 1, pitch: 0.7 });
      call(ctx, 'shake', 5 + d.total / 10);
      if (d.got >= 50) call(ctx, 'popup', p.x, p.y - height(p) - 30, 'ACHOO!', 'big', p.i);
    }
    if (d.left > 0) {
      const n = Math.min(d.left, Math.max(1, Math.ceil(d.total * dt / BLOW)));
      d.left -= n;
      call(ctx, 'emit', p, { kind: d.kind, n, x: tipX, y: tipY, dx: dir * 0.97, dy: -0.24, speed: 1300, spread: 0.22, jitter: 0.12, color: d.color, strand: false, shot: d.shot });
      p.vx = num(p.vx) - dir * 12;
      return false;
    }
    return d.t > SUCK + 0.6;
  },
  ai: {
    face: 'toward',
    good: (c) => (c.dy > -140 && c.dy < 110 ? (c.adx > 70 && c.adx < 560 ? 0.75 : 0) : 0),
  },
};
