// Poo leaving a body: the only file that calls sim.emit. Loads, spills (things that fall out all at once)
// and the open-ended emit the abilities use.
import { POO, MATERIALS } from '../core/catalog.js';
import { MAT, BASE_R } from '../core/consts.js';
import { buttOf } from './butt.js';
import { clamp, num, sweep } from './util.js';

const CORN = [0.97, 0.80, 0.22];
export const radiusOf = (kind) => BASE_R * MATERIALS[kind.mat].size * kind.r;

export function createEmitter(G) {
  const { T, state, rng } = G;
  const o = { x: 0, y: 0, vx: 0, vy: 0, color: [0, 0, 0], mat: 0, fx: 0, r: 4, strand: 0, owner: -1, shot: 0, ignore: -1 };
  const bum = { x: 0, y: 0, dx: 0, dy: 0 };

  /** One particle. Everything passes here, so a NaN or a point outside the arena stops here. */
  function one(x, y, vx, vy, mat, color, fx, r, strand, owner, shot, ignore) {
    if (!(x - x === 0 && y - y === 0 && vx - vx === 0 && vy - vy === 0 && r > 0)) return false;
    o.x = clamp(x, 2, 1598); o.y = clamp(y, -200, T.level.floorY - 2);
    o.vx = vx; o.vy = vy; o.mat = mat; o.fx = fx | 0; o.r = r;
    // every bit a slightly different brown, or a pile is one flat blob
    const v = 1 + rng.signed() * 0.07;
    o.color[0] = clamp(num(color[0], 0.36) * v, 0, 1); o.color[1] = clamp(num(color[1], 0.22) * v, 0, 1); o.color[2] = clamp(num(color[2], 0.11) * v, 0, 1);
    o.strand = strand || 0; o.owner = owner; o.shot = shot; o.ignore = ignore;
    G.app.sim.emit(o);
    return true;
  }

  /** One particle of a load, `ago` seconds after it left (so a tube is evenly spaced, not clumped per frame). */
  function ofLoad(p, load, kind, x, y, vx, vy, spread, jitter, strand, ago) {
    const a = spread ? (rng.next() - 0.5) * spread : 0, s = 1 + (jitter ? rng.signed() * jitter : 0);
    const c = Math.cos(a) * s, d = Math.sin(a) * s;
    const ux = vx * c - vy * d, uy = vx * d + vy * c;
    const corn = load.corn && load.done % 6 === 3;
    const w = kind.strand ? 0 : radiusOf(kind) * rng.signed();
    const l = Math.hypot(vx, vy) || 1;
    one(x + ux * ago - (vy / l) * w, y + uy * ago + (vx / l) * w, ux, uy,
      corn ? MAT.CORN : kind.mat, corn ? CORN : load.color, load.fx, corn ? BASE_R * MATERIALS[MAT.CORN].size * 1.2 : radiusOf(kind),
      corn ? 0 : strand, p.i, load.shot, p.i);
  }

  /** Pour from the bum: `rate` per second along (dx, dy) at `speed`. Returns how many came out. */
  function pour(p, load, m, dt, rate, speed, bvx, bvy) {
    const kind = POO[load.poo], sp = T.spread[load.poo] || [0, 0], b = p.butt, r = radiusOf(kind);
    if (load.hot) speed *= T.hotSpeed;
    if (kind.strand) {
      // a tube tears when its bits leave too far apart and jams when they leave too close
      speed = Math.max(speed, rate * T.strandGap[0] * r);
      rate = Math.max(rate, speed / (T.strandGap[1] * r));
    }
    m.acc += rate * dt;
    let n = 0;
    while (m.acc >= 1 && load.done < kind.count) {
      m.acc -= 1;
      ofLoad(p, load, kind, b.x, b.y, b.dx * speed + bvx, b.dy * speed + bvy, sp[0], sp[1], kind.strand ? m.strand : 0, Math.min(dt, m.acc / rate));
      load.done++; n++;
    }
    load.left = Math.max(0, 1 - load.done / kind.count);
    return n;
  }

  // things that come out all at once, over a few steps so the sim is not handed 100 bits in one point
  const spills = [];
  /** mode: 'splash' (out to both sides along the floor), 'dump' (straight down), 'over' (on somebody's head), 'burst' (all round) */
  function spill(s) {
    if (spills.length > 12) spills.shift();
    spills.push({ mode: 'dump', x: 0, y: 0, n: 0, done: 0, time: 0.12, t: 0, mat: MAT.B4, color: CORN, fx: 0, r: 4, owner: -1, shot: 0, ignore: -1, follow: null, speed: 1, corn: false, size: 30, ...s });
  }
  function spillLoad(load, s) {
    const kind = POO[load.poo], n = kind.count - load.done;
    if (n > 0 && kind.mat >= 0) spill({ n, mat: kind.mat, color: load.color, fx: load.fx, r: radiusOf(kind), corn: load.corn, speed: kind.speed, size: Math.sqrt(n) * radiusOf(kind) * 0.9, ...s });
  }

  function stepSpills(dt) {
    for (const s of spills) {
      s.t += dt;
      const want = Math.min(s.n, Math.ceil(s.n * Math.min(1, s.t / s.time)));
      const x = s.follow ? s.follow.x : s.x, y = s.follow ? s.follow.y : s.y;
      while (s.done < want) {
        const k = s.done++, side = k & 1 ? 1 : -1;
        const mat = s.corn && k % 6 === 3 ? MAT.CORN : s.mat, col = mat === MAT.CORN ? CORN : s.color;
        let px, py, vx, vy;
        if (s.mode === 'splash') {
          const a = rng.range(0.15, 0.85), v = rng.range(T.slam.splashSpeed[0], T.slam.splashSpeed[1]) * s.speed;
          px = x + side * (18 + rng.next() * 16); py = y - 6 - rng.next() * 16;
          vx = side * Math.cos(a) * v; vy = -Math.sin(a) * v;
        } else {
          const a = rng.next() * Math.PI * 2, d = Math.sqrt(rng.next()) * s.size;
          px = x + Math.cos(a) * d; py = y + Math.sin(a) * d * 0.6;
          if (s.mode === 'burst') { vx = Math.cos(a) * 260 * rng.next(); vy = Math.sin(a) * 260 * rng.next() - 160; }
          else if (s.mode === 'over') { py = y - s.size * 0.6 + Math.sin(a) * d * 0.6; vx = rng.signed() * 120; vy = 60 + rng.next() * 120; }
          else { py = y - 8 - Math.abs(Math.sin(a)) * d * 0.7; vx = rng.signed() * 90; vy = 80; }
        }
        one(px, py, vx, vy, mat, col, s.fx, s.r, 0, s.owner, s.shot, s.ignore);
      }
    }
    sweep(spills, (s) => s.done >= s.n);
  }

  /** ctx.emit: see the contract. */
  function emit(p, q = {}) {
    const kind = POO[q.kind] || POO.mush;
    if (kind.mat < 0) return 0;
    const want = num(q.n, 1), n = Math.min(200, Math.floor(want) + (rng.next() < want % 1 ? 1 : 0));
    if (n <= 0) return 0;
    buttOf(p, bum);
    const x = num(q.x, bum.x), y = num(q.y, bum.y);
    let dx = num(q.dx, bum.dx), dy = num(q.dy, bum.dy);
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const speed = num(q.speed, 500), spread = num(q.spread), jitter = num(q.jitter), r = radiusOf(kind) * num(q.r, 1);
    let strand = 0;
    if (q.strand === true) {
      const k = p.int;
      if (!(k.strandT > 0)) k.strand = num(G.app.sim.newStrand());
      k.strandT = 0.12; strand = k.strand;
    } else strand = num(q.strand);
    let made = 0;
    for (let i = 0; i < n; i++) {
      const a = spread ? (rng.next() - 0.5) * spread : 0, v = speed * (1 + rng.signed() * jitter);
      const c = Math.cos(a), s = Math.sin(a), ux = dx * c - dy * s, uy = dx * s + dy * c;
      // spread one call along the path it would have flown in this step
      const along = v / 60 * (1 - (i + 0.5) / n), w = strand ? 0 : r * rng.signed();
      // a big batch at once (a cow pie) needs room, or it explodes
      const fat = n > 8 && !strand ? Math.sqrt(n) * r * 0.8 : 0;
      const fa = fat ? rng.next() * Math.PI * 2 : 0, fd = fat ? Math.sqrt(rng.next()) * fat : 0;
      if (one(x + ux * along - uy * w + Math.cos(fa) * fd, y + uy * along + ux * w + Math.sin(fa) * fd * 0.6, ux * v, uy * v,
        kind.mat, q.color || p.char.poo, num(q.fx), r, strand, p.i, num(q.shot), q.ignoreSelf === false ? -1 : p.i)) made++;
    }
    return made;
  }

  return { pour, spill, spillLoad, stepSpills, emit, one, clear: () => { spills.length = 0; } };
}
