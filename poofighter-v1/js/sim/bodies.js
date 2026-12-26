// Fighters and boulders. The game moves them; here they shove poo, catch what is flying, and feel how much
// is against them. A particle is swept against the body in the body's own frame, so neither a fast squirt
// nor a slamming hippo can pass through the other in one substep.
import { EV } from '../core/consts.js';
import { MAX_SPEED } from './params.js';

const MAX_BODIES = 24;
const SECTORS = 16;
const TELEPORT = 90;         // a jump further than this in one step is not a movement
const CLEAR = 0.25;          // seconds out of contact before a touch counts as a new hit
const IGNORE_FOR = 0.4;
const fin = (v, d) => (typeof v === 'number' && v - v === 0 ? v : d);

export function createBodies(S, W, prm, solids, rng) {
  const live = [];                 // this step's working copies
  const pool = [];
  const prev = new Map();          // id -> where it was when the last substep ended
  let stamp = 0;
  const D = { d: 0, nx: 0, ny: 0 };
  for (let i = 0; i < MAX_BODIES; i++) pool.push({ b: null, id: 0, box: false, hw: 0, hh: 0, rc: 0, x0: 0, y0: 0, x1: 0, y1: 0,
    ax: 0, ay: 0, bx: 0, by: 0, vx: 0, vy: 0, push: 1, owner: -1, touch: 0, fx: 0, fy: 0, mask: 0 });

  /** signed distance to the outline (rounded box or circle) and its outward normal, body frame */
  function dist(B, x, y) {
    if (!B.box) {
      const l = Math.sqrt(x * x + y * y);
      if (l > 1e-6) { D.nx = x / l; D.ny = y / l; } else { D.nx = 0; D.ny = -1; }
      return (D.d = l - B.hw);
    }
    const sx = x < 0 ? -1 : 1, sy = y < 0 ? -1 : 1;
    const qx = x * sx - B.hw + B.rc, qy = y * sy - B.hh + B.rc;
    if (qx > 0 && qy > 0) {
      const l = Math.sqrt(qx * qx + qy * qy) || 1e-6;
      D.nx = sx * qx / l; D.ny = sy * qy / l;
      return (D.d = l - B.rc);
    }
    if (qx > qy) { D.nx = sx; D.ny = 0; return (D.d = qx - B.rc); }
    D.nx = 0; D.ny = sy; return (D.d = qy - B.rc);
  }

  function wakeAround(x, y, reach) {
    const R2 = reach * reach;
    for (let i = 0; i < S.n; i++) {
      const dx = S.x[i] - x, dy = S.y[i] - y;
      if (dx * dx + dy * dy < R2) S.still[i] = 0;
    }
  }

  /** Read the game's array. substeps = how many will run now (0: only the forces are reset). */
  function begin(list, substeps) {
    live.length = 0; stamp++;
    const n = Array.isArray(list) ? list.length : 0;
    for (let k = 0; k < n; k++) {
      const b = list[k];
      if (!b) continue;
      b.fx = 0; b.fy = 0;
      if (substeps === 0) { const p = prev.get(b.id); if (p) p.stamp = stamp; continue; }
      b.touch = 0; b.cover = 0;
      const x = fin(b.x, NaN), y = fin(b.y, NaN), box = b.shape !== 'circle';
      const hw = box ? fin(b.hw, 0) : fin(b.r, 0), hh = box ? fin(b.hh, 0) : hw;
      if (b.active === false || !(x > -500 && x < 2500 && y > -2000 && y < 2000 && hw > 0 && hh > 0) || live.length >= MAX_BODIES) continue;
      const B = pool[live.length];
      B.b = b; B.id = fin(b.id, -9) | 0; B.box = box;
      B.hw = Math.min(200, hw); B.hh = Math.min(200, hh); B.rc = 0.5 * Math.min(B.hw, B.hh);
      B.push = Math.min(1, Math.max(0, fin(b.push, 1)));
      B.owner = fin(b.owner, -1); B.touch = 0; B.fx = 0; B.fy = 0; B.mask = 0;
      let p = prev.get(b.id);
      if (!p) prev.set(b.id, (p = { x, y, r: 0, stamp }));
      if (Math.abs(x - p.x) > TELEPORT || Math.abs(y - p.y) > TELEPORT) { wakeAround(p.x, p.y, p.r + 40); p.x = x; p.y = y; }
      B.x0 = p.x; B.y0 = p.y; B.x1 = x; B.y1 = y;
      const lim = (v) => Math.min(MAX_SPEED, Math.max(-MAX_SPEED, v));
      B.vx = lim(fin(b.vx, 0)); B.vy = lim(fin(b.vy, 0));
      p.x = x; p.y = y; p.r = Math.max(B.hw, B.hh); p.stamp = stamp;
      live.push(B);
    }
    for (const [id, p] of prev) if (p.stamp !== stamp) { prev.delete(id); wakeAround(p.x, p.y, p.r + 40); } // what leaned on it falls
  }

  /** Runs on the new positions (W.qx, W.qy) and velocities (W.dx, W.dy) before the solids have their say. */
  function collide(f0, f1, DT, time) {
    const { start, nx: gx, ny: gy, cell, ox, oy, slot, px, py, qx, qy, dx: U, dy: V, r, hard, run, keep, im, ih, moved } = W;
    const { mat, seed, owner, fresh, ign, age, tb1, tb2, tt1, tt2, still, air } = S;
    for (let k = 0; k < live.length; k++) {
      const B = live[k];
      B.touch = 0; B.mask = 0;
      const ax = B.x0 + (B.x1 - B.x0) * f0, ay = B.y0 + (B.y1 - B.y0) * f0;
      const bx = B.x0 + (B.x1 - B.x0) * f1, by = B.y0 + (B.y1 - B.y0) * f1;
      const mx = bx - ax, my = by - ay, moving = mx * mx + my * my > 0.002;
      const reach = 55 + Math.abs(mx) + Math.abs(my);
      const cl = (v, hi) => (v < 0 ? 0 : v > hi ? hi : v);
      const cx0 = cl(((bx - B.hw - reach - ox) / cell) | 0, gx - 1), cx1 = cl(((bx + B.hw + reach - ox) / cell) | 0, gx - 1);
      const cy0 = cl(((by - B.hh - reach - oy) / cell) | 0, gy - 1), cy1 = cl(((by + B.hh + reach - oy) / cell) | 0, gy - 1);
      const EX = B.hw + 24, EY = B.hh + 24;
      for (let cy = cy0; cy <= cy1; cy++) {
        const to = start[cy * gx + cx1 + 1];
        for (let s = start[cy * gx + cx0]; s < to; s++) {
          let cx = qx[s] - bx, c = qy[s] - by;                  // end of its path, body frame
          const a = px[s] - ax, b = py[s] - ay;                 // start of its path
          if ((a > EX && cx > EX) || (a < -EX && cx < -EX) || (b > EY && c > EY) || (b < -EY && c < -EY)) continue;
          const i = slot[s], pr = r[s] * (hard[s] ? 0.95 : 0.7);
          const ex = cx - a, ey = c - b, len = Math.sqrt(ex * ex + ey * ey);
          let d0 = dist(B, a, b) - pr, hitAt = -1, d1;
          if (d0 > 0 && d0 < len) {
            // walk along the path by the distance that is surely free
            let t = 0, d = d0;
            for (let q = 0; q < 12; q++) {
              t += d / len;
              if (t >= 1) break;
              d = dist(B, a + ex * t, b + ey * t) - pr;
              if (d < 0.05) { hitAt = t; break; }
            }
          }
          if (hitAt >= 0) {
            // stop at the surface, keep what is left of the motion along it
            const nx = D.nx, ny = D.ny, rest = 1 - hitAt, ux = ex * rest, uy = ey * rest, un = ux * nx + uy * ny;
            cx = a + ex * hitAt + ux - (un < 0 ? un * nx : 0); c = b + ey * hitAt + uy - (un < 0 ? un * ny : 0);
            d1 = dist(B, cx, c) - pr;
            if (d1 > 0) d1 = 0;
          } else d1 = dist(B, cx, c) - pr;

          if (ign[i] === B.id && age[i] < IGNORE_FOR) {
            if (d0 < 1 || d1 < 1 || hitAt >= 0) { ih[s] = 1; continue; }
          }
          if (d1 < 3.5 && !fresh[i]) { // part of what covers it
            const e = B.box ? cx / B.hw : cx, f = B.box ? c / B.hh : c, l = Math.abs(e) + Math.abs(f) || 1, g = e / l;
            B.mask |= 1 << (((f >= 0 ? 1 - g : 3 + g) * SECTORS / 4) & (SECTORS - 1));
          }
          if (moving && d1 < 10) still[i] = 0;                   // what leaned on it must look again
          if (d1 > 0) continue;
          const nx = D.nx, ny = D.ny;

          B.touch++;
          let ru = U[s] - B.vx, rv = V[s] - B.vy;
          const speed = Math.sqrt(ru * ru + rv * rv), wx = cx + bx, wy = c + by;
          const own = owner[i] >= 0 && owner[i] === B.owner;
          let slot1 = tb1[i] === B.id ? 1 : tb2[i] === B.id ? 2 : 0;
          if (slot1 === 0 || time - (slot1 === 1 ? tt1[i] : tt2[i]) > CLEAR) {
            if (!(own && fresh[i])) {
              S.hit(B.id, i, wx - nx * pr, wy - ny * pr, speed);
              if (speed > 130 && still[i] === 0) S.event(hard[s] ? EV.BOUNCE : EV.LAND, wx, wy, speed / 1500 * Math.min(1.4, r[s] / 4.5), mat[i]);
            }
          }
          if (slot1 === 0) { tb2[i] = tb1[i]; tt2[i] = tt1[i]; tb1[i] = B.id; slot1 = 1; }
          if (slot1 === 1) tt1[i] = time; else tt2[i] = time;
          if (!own) { fresh[i] = 0; air[i] = 0; }

          // out of the body: all the way for a boulder, gradually for a fighter, who wades
          const swept = hitAt >= 0, pen = -d1;
          let out = swept ? pen : B.push >= 1 ? Math.min(pen, 9) : Math.min(pen * 0.5 * B.push, 3.5);
          const m = 1 / (16 * im[s]);
          let gu = 0, gv = 0;
          const vn = ru * nx + rv * ny;
          if (vn < 0) {
            const t = mat[i], fast = -vn > 260;
            const full = B.push >= 1 || (swept && fast) ? 1 : 0.35 + 0.65 * B.push;
            const back = hard[s] ? 0.32 : fast ? run[s] * 0.16 * seed[i] : 0;
            const jn = -vn * full * (1 + back);
            ru += nx * jn; rv += ny * jn;
            // friction: it takes on the body's sideways speed
            const tx = -ny, ty = nx, vt = ru * tx + rv * ty;
            let jt = prm.mu[t] * jn + 0.05 * prm.sticky[t] * Math.abs(vt);
            if (jt > Math.abs(vt)) jt = Math.abs(vt);
            let nt = vt - Math.sign(vt) * jt;
            if (fast) { // a splat spreads; what a slamming body lands on squirts out sideways
              const slam = -(B.vx * nx + B.vy * ny) < -500 ? 1 : 0;
              const dir = slam ? (cx * tx + c * ty >= 0 ? 1 : -1) * rng.next() : rng.signed();
              nt += dir * -vn * (0.45 * prm.spread[t] + 0.3 * slam);
              if (slam && !hard[s]) { ru -= nx * jn * 0.5 * rng.next(); rv -= ny * jn * 0.5 * rng.next(); }
            }
            ru += tx * (nt - vt); rv += ty * (nt - vt);
            gu = ru + B.vx - U[s]; gv = rv + B.vy - V[s];
            U[s] += gu; V[s] += gv;
            const v2 = U[s] * U[s] + V[s] * V[s];
            if (v2 > MAX_SPEED * MAX_SPEED) { const f = MAX_SPEED / Math.sqrt(v2); U[s] *= f; V[s] *= f; }
          }
          qx[s] = wx + nx * out; qy[s] = wy + ny * out;
          B.fx += m * (nx * out + gu * DT); B.fy += m * (ny * out + gv * DT);
          if (moving || out > 0.05 || speed > 20) { still[i] = 0; keep[s] = 0; moved[s] = 1; }
        }
      }
    }
  }

  /** the area each body needs to know about this step */
  function each(fn) {
    for (let k = 0; k < live.length; k++) {
      const B = live[k];
      fn(Math.min(B.x0, B.x1) - B.hw - 16, Math.min(B.y0, B.y1) - B.hh - 16, Math.max(B.x0, B.x1) + B.hw + 16, Math.max(B.y0, B.y1) + B.hh + 16);
    }
  }

  /** Hand the results over. Outline that lies against the level is no place poo could cover. */
  function end() {
    for (let k = 0; k < live.length; k++) {
      const B = live[k], b = B.b;
      let open = 0, hit = 0;
      for (let q = 0; q < SECTORS; q++) {
        const g = (q + 0.5) * 4 / SECTORS;             // the pseudo-angle used above, backwards
        let e = g < 2 ? 1 - g : g - 3, f = g < 2 ? 1 - Math.abs(e) : Math.abs(e) - 1;
        if (B.box) { const l = Math.max(Math.abs(e), Math.abs(f)); e /= l; f /= l; } else { const l = Math.hypot(e, f); e /= l; f /= l; }
        if (solids.inside(B.x1 + e * (B.hw + 5), B.y1 + f * (B.hh + 5))) continue;
        open++;
        if (B.mask & (1 << q)) hit++;
      }
      b.touch = B.touch; b.fx = B.fx; b.fy = B.fy;
      b.cover = open > 0 ? hit / Math.max(open, 6) : 0;
      B.b = null;
    }
  }

  return { begin, collide, each, end, clear() { prev.clear(); live.length = 0; } };
}
