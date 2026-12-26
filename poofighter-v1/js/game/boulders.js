// The enormous hard ones. Balls roll; wombat cubes are square, slide and stack.
import { POO, WORLD, ENV, MATERIALS } from '../core/catalog.js';
import { MAT, BASE_R } from '../core/consts.js';
import { clamp, num, sweep, toward } from './util.js';

export function createBoulders(G) {
  const { T, state, rng } = G;
  const B = T.boulder, list = state.boulders, HALF = Math.PI / 2;
  const mass = (b) => B.mass[b.kind] || 1;
  /** a new one passes through its maker for a moment */
  const ghost = (b, i) => b.maker === i && b.grace > 0;

  function freeId() {
    let id = 2;
    while (list.some((b) => b.id === id)) id++;
    return id;
  }

  function add(p, o = {}) {
    const alive = list.filter((b) => !b.dead);
    if (alive.length >= B.max) crumble(alive.reduce((a, b) => (b.age / b.life > a.age / a.life ? b : a)));
    const kind = o.kind || 'boulder', r = clamp(num(o.r, POO.boulder.r), 10, 90);
    const b = {
      id: freeId(), x: clamp(num(o.x, p ? p.x : 800), r, WORLD.w - r), y: Math.min(num(o.y, p ? p.y - r : 0), T.level.floorY - r), r,
      vx: clamp(num(o.vx), -B.maxV, B.maxV), vy: clamp(num(o.vy), -B.maxV, B.maxV), rot: kind === 'cube' ? 0 : rng.range(0, 6.28), spin: 0,
      owner: p ? p.i : -1, kind, color: (o.color || (p ? p.char.poo : [0.3, 0.2, 0.11])).slice(0, 3), age: 0, life: num(o.life, POO.boulder.life), mult: num(o.mult, 1), onGround: false,
      // private
      maker: p ? p.i : -1, grace: B.grace, fx: num(o.fx), squash: 0, pushT: 0, dead: false, landV: 0,
      body: { id: 0, shape: kind === 'cube' ? 'box' : 'circle', x: 0, y: 0, hw: r, hh: r, r, vx: 0, vy: 0, owner: -1, push: 1, active: true, touch: 0, fx: 0, fy: 0, cover: 0 },
    };
    b.body.id = b.id;
    list.push(b);
    G.emit({ type: 'boulder', what: 'drop', x: b.x, y: b.y, r, speed: Math.hypot(b.vx, b.vy) });
    return b;
  }

  function crumble(b) {
    if (b.dead) return;
    b.dead = true;
    G.emit({ type: 'boulder', what: 'break', x: b.x, y: b.y, r: b.r, speed: 0 });
    G.fx('crack', b.x, b.y, { r: b.r });
    G.poo.spill({ mode: 'burst', x: b.x, y: b.y, n: Math.round(B.crumble * (b.r / 34) ** 1.5), time: 0.05, mat: MAT.B2, color: b.color, fx: b.fx, r: BASE_R * MATERIALS[MAT.B2].size * 1.15, size: b.r * 0.8 });
  }

  /** Contact with something that does not move: n points out of it, d deep. */
  function bounce(b, nx, ny, d) {
    b.x += nx * d; b.y += ny * d;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      const e = -vn > 130 ? B.bounce : 0;
      b.vx -= nx * vn * (1 + e); b.vy -= ny * vn * (1 + e);
      b.landV = Math.max(b.landV, -vn);
    }
    if (ny < -0.6) b.onGround = true;
  }

  function boxPen(b, x0, y0, x1, y1, out) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const ox = (x1 - x0) / 2 + b.r - Math.abs(b.x - cx), oy = (y1 - y0) / 2 + b.r - Math.abs(b.y - cy);
    out.d = 0;
    if (ox <= 0 || oy <= 0) return out;
    if (ox < oy) { out.nx = b.x < cx ? -1 : 1; out.ny = 0; out.d = ox; } else { out.nx = 0; out.ny = b.y < cy ? -1 : 1; out.d = oy; }
    return out;
  }
  function ballPen(b, x0, y0, x1, y1, out) {
    const qx = clamp(b.x, x0, x1), qy = clamp(b.y, y0, y1), dx = b.x - qx, dy = b.y - qy, l = Math.hypot(dx, dy);
    if (l < 1e-6) return boxPen(b, x0, y0, x1, y1, out);
    out.d = Math.max(0, b.r - l); out.nx = dx / l; out.ny = dy / l;
    return out;
  }
  const C = { nx: 0, ny: 0, d: 0 };
  /** How deep b is in a rectangle, and the way out. */
  const pen = (b, x0, y0, x1, y1) => (b.kind === 'cube' ? boxPen : ballPen)(b, x0, y0, x1, y1, C);

  /** Normal and depth between two of them; n points from a to b. */
  function pairPen(a, b) {
    if (b.kind === 'cube') { pen(a, b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r); C.nx = -C.nx; C.ny = -C.ny; return C; }
    if (a.kind === 'cube') return pen(b, a.x - a.r, a.y - a.r, a.x + a.r, a.y + a.r);
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
    C.d = Math.max(0, a.r + b.r - l);
    if (l > 1e-6) { C.nx = dx / l; C.ny = dy / l; } else { C.nx = 0; C.ny = -1; }
    return C;
  }

  function pairs() {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.dead || b.dead) continue;
      const { nx, ny, d } = pairPen(a, b);
      if (!(d > 0)) continue;
      let wa = mass(b) / (mass(a) + mass(b));
      // stacked: only the upper one gives way, or the lower one is hammered into the ledge
      if (ny < -0.7) { wa = 0; b.onGround = b.vy > -60; } else if (ny > 0.7) { wa = 1; a.onGround = a.vy > -60; }
      a.x -= nx * d * wa; a.y -= ny * d * wa;
      b.x += nx * d * (1 - wa); b.y += ny * d * (1 - wa);
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const j2 = -rel * (rel < -150 ? 1.25 : 1);
        a.vx -= nx * j2 * wa; a.vy -= ny * j2 * wa;
        b.vx += nx * j2 * (1 - wa); b.vy += ny * j2 * (1 - wa);
      }
    }
  }

  function fighter(b, p, dt) {
    if (ghost(b, p.i) || p.int.ground === b) return;
    const hw = p.w * 0.42;
    const { nx, ny, d } = pen(b, p.x - hw, p.y - p.h, p.x + hw, p.y); // n: from the fighter to the boulder
    if (!(d > 0)) return;
    const into = -(b.vx * nx + b.vy * ny);     // how fast the boulder itself is coming in
    if (into > T.squash.speed && b.owner !== p.i && !p.flags.unstoppable) {
      if (p.flags.armor) { b.owner = p.i; b.vx = (nx || 1) * into * 1.1; b.vy = -200; return; }
      if (G.scoring.canHit(p)) {
        G.scoring.squash(p, b.owner, POO.boulder.points * b.mult, b.x, b.y);
        b.vx += nx * 160; b.vy = Math.min(b.vy, -into * 0.35);
        return;
      }
    }
    if (ny < -0.6) { // resting on a head: it slides off
      b.y += ny * d;
      if (b.vy > p.vy) b.vy = Math.min(p.vy, -60);
      b.vx += (b.x >= p.x ? 1 : -1) * 900 * dt;
      return;
    }
    if (ny > 0.75) return; // under the feet: standing on it is the fighter's business
    const dir = nx !== 0 ? Math.sign(nx) : b.x >= p.x ? 1 : -1;
    const pw = p.char.weight * (p.flags.unstoppable ? 8 : 1), bm = mass(b), s = pw + bm;
    const half = p.char.size[0] / 2;
    b.x += dir * d * pw / s;
    p.x = clamp(p.x - dir * d * bm / s, half, WORLD.w - half);
    const rel = (p.vx - b.vx) * dir;
    if (rel <= 0) return;
    b.vx += dir * rel * B.push * 2 * pw / s;
    p.vx -= dir * rel * B.push * 2 * bm / s;
    if (rel > 20 && p.vx * dir > 0) {
      b.owner = p.i;
      if (!(b.pushT > 0)) { b.pushT = B.pushEvery; G.emit({ type: 'boulder', what: 'push', x: b.x, y: b.y, r: b.r, speed: Math.abs(b.vx) }); }
    }
  }

  function step(dt) {
    if (!(dt > 0)) return;
    for (const b of list) {
      if (b.dead) continue;
      b.age += dt; b.grace -= dt; b.pushT -= dt; b.squash = Math.max(0, b.squash - dt * 5); b.landV = 0;
      if (b.age > b.life) { crumble(b); continue; }
      const f = Math.abs(num(b.body.fx));
      if (f > 0) b.vx *= 1 - 0.1 * Math.min(1, f / B.plough / mass(b));
      if (b.onGround) b.vx = toward(b.vx, 0, (b.kind === 'cube' ? B.cubeFriction : B.roll) * dt);
      b.onGround = false;
      const h = dt / 2;
      for (let s = 0; s < 2; s++) {
        b.vy = Math.min(B.maxV, b.vy + ENV.gravity[1] * h);
        b.vx = clamp(b.vx, -B.maxV, B.maxV);
        b.x += b.vx * h; b.y += b.vy * h;
        for (const q of state.level.platforms) {
          const c = pen(b, q.x, q.y, q.x + q.w, q.y + q.h);
          if (c.d > 0) bounce(b, c.nx, c.ny, c.d);
        }
        if (b.x < b.r) bounce(b, 1, 0, b.r - b.x);
        if (b.x > WORLD.w - b.r) bounce(b, -1, 0, b.x - WORLD.w + b.r);
        if (b.y > T.level.floorY - b.r) bounce(b, 0, -1, b.y - T.level.floorY + b.r);
      }
    }
    pairs();
    for (const b of list) {
      if (b.dead) continue;
      for (const p of state.players) fighter(b, p, dt);
      // whatever pushed it, it ends inside the world
      b.x = clamp(num(b.x, 800), b.r, WORLD.w - b.r); b.y = Math.min(num(b.y, 0), T.level.floorY - b.r);
      b.vx = num(b.vx); b.vy = num(b.vy);
      if (b.landV > 180) {
        b.squash = Math.min(1, b.landV / 900);
        G.emit({ type: 'boulder', what: 'land', x: b.x, y: b.y, r: b.r, speed: b.landV });
        if (b.landV > 420) { G.shake(T.shake.boulder * b.r / 34 * Math.min(1.5, b.landV / 700)); G.fx('dust', b.x, b.y + b.r, { r: b.r * 1.2 }); }
      }
      if (b.kind === 'cube') {
        b.spin = b.onGround ? 0 : b.vx / b.r * 0.6;
        b.rot += b.spin * dt;
        if (b.onGround) b.rot = toward(b.rot, Math.round(b.rot / HALF) * HALF, 9 * dt);
      } else {
        if (b.onGround) b.spin = b.vx / b.r;
        b.rot += b.spin * dt;
      }
    }
    sweep(list, (b) => b.dead);
  }

  /** For renderer.render: same objects every frame. */
  const props = [], pool = [];
  function toProps() {
    props.length = 0;
    for (let i = 0; i < list.length; i++) {
      const b = list[i], q = pool[i] || (pool[i] = { id: 0, owner: -1, x: 0, y: 0, r: 0, rot: 0, kind: '', color: null, fx: 0, squash: 0 });
      q.id = b.id; q.owner = b.owner; q.x = b.x; q.y = b.y; q.rot = b.rot; q.kind = b.kind; q.color = b.color; q.fx = b.fx; q.squash = b.squash;
      q.r = b.r * Math.min(1, 0.3 + b.age * 6); // it does not pop into being
      props.push(q);
    }
  }
  return { add, crumble, step, ghost, mass, props, toProps, clear: () => { list.length = 0; props.length = 0; } };
}
