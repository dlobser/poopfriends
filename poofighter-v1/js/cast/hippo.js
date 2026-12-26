// Propeller: the tail, and the belly.
import { num, setFlags, call, sim, drip, beat, hop, hopRise, landed, groundShock, claimAround, height, width } from './util.js';

const WIND = 0.28, SPIN = 1.6;

export const propeller = {
  max: 3,
  start(ctx, p, ab) {
    ab.data.shot = call(ctx, 'newShot', p, { kind: 'mush', mult: 1, cap: 12 });
    p.forcePose = 'spin'; p.speedMul = 0.35;
    call(ctx, 'sound', 'whoosh', { x: p.x, pitch: 0.6 });
    call(ctx, 'popup', p.x, p.y - height(p) - 20, 'STAND BACK!', 'info', p.i);
  },
  update(ctx, p, ab, dt) {
    const d = ab.data, t = d.t - WIND;
    if (t < 0) return false;
    if (t >= SPIN) return t > SPIN + 0.25; // dizzy for a moment
    const a = t * 13, y = p.y - height(p) * 0.5, n = drip(d, 130, dt);
    if (n) {
      const dx = Math.cos(a);
      let dy = Math.sin(a);
      if (p.onGround && dy > 0) dy = -dy; // the half that would go into the floor
      call(ctx, 'emit', p, { kind: 'mush', n, x: p.x + dx * width(p) * 0.5, y: y + dy * 30, dx, dy, speed: 800, spread: 0.2, jitter: 0.2, shot: d.shot });
    }
    if (beat(d, 'fxT', 0.2)) { call(ctx, 'shake', 2.5); call(ctx, 'sound', 'spatter', { x: p.x, gain: 0.7 }); }
    return false;
  },
  ai: {
    good: (c) => (c.adx < 330 && Math.abs(c.dy) < 220 ? 0.75 : 0),
    steer(c, out) { if (c.adx > 90) out[c.dir > 0 ? 'right' : 'left'] = true; },
  },
};

export const bellyFlop = {
  max: 3.2,
  start(ctx, p) {
    p.forcePose = 'flop';
    call(ctx, 'sound', 'boing', { x: p.x, pitch: 0.5 });
  },
  update(ctx, p, ab, dt) {
    const d = ab.data;
    if (!d.up) {
      if (d.t < 0.12) return false;
      d.up = true;
      hop(p, d, p.onGround ? num(p.char && p.char.jump, 1080) * 0.85 : 420);
      return false;
    }
    if (d.hit) {
      d.after += dt; p.vx = 0;
      if (d.after < 0.1) claimAround(ctx, p, p.x, p.y - 80, 290, d.shot);
      return d.after > 0.42; // flat on its belly: hit it now
    }
    if (hopRise(ctx, p, d, dt)) return false;
    if (!landed(p, d)) {
      // hangs a beat at the top, then comes down like a piano
      d.fall = num(d.fall) + dt;
      if (!d.fell && d.fall < 0.12) p.vy = 0;
      else { d.fell = true; p.vy = Math.max(num(p.vy), 1450); }
      return d.t > 3;
    }
    d.hit = true; d.after = 0;
    const wet = num(sim(ctx, 'countIn', p.x, p.y - 20, 110)) > 25;
    d.shot = call(ctx, 'newShot', p, { kind: 'mush', mult: 1, cap: wet ? 12 : 9 });
    setFlags(p, { noControl: true });
    const got = groundShock(ctx, p, { r: 280, strength: wet ? 1150 : 850, up: 1000, out: 420, stun: 0.5, shot: d.shot });
    call(ctx, 'fx', 'shock', p.x, p.y, { r: 280, owner: p.i });
    call(ctx, 'fx', wet ? 'splat' : 'dust', p.x, p.y, { r: 120 });
    call(ctx, 'sound', wet ? 'splat' : 'rumble', { x: p.x, gain: 1, pitch: 0.6 });
    call(ctx, 'shake', wet ? 20 : 16);
    if (got || wet) call(ctx, 'popup', p.x, p.y - height(p) - 30, wet ? 'KER-SPLOSH!' : 'FLOP!', 'info', p.i);
    return false;
  },
  ai: {
    good: (c) => (c.adx < 230 && c.dy > -70 && c.dy < 260 && c.en.onGround ? 0.8 : 0),
    steer(c, out) { if (c.adx > 30) out[c.dir > 0 ? 'right' : 'left'] = true; },
  },
};
