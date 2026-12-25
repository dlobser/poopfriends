// The immediate, one-shot forces the tools use: they change velocities now, the next substep does the rest.
import { EV } from '../core/consts.js';
import { MAX_AIR_SPEED } from './params.js';

const AIR = 0.3; // airborne stuff feels a tool on the sheet only a little
const num = (v) => (Number.isFinite(v) ? v : 0);

export function createForces(S, sim, prm, rng) {
  const rouse = (i) => { S.still[i] = 0; S.rest[i] = 0; };

  /** clamped write, so no pile of calls can build up a silly speed */
  function setV(i, u, v) {
    const s2 = u * u + v * v;
    if (!(s2 < MAX_AIR_SPEED * MAX_AIR_SPEED)) {
      const k = s2 > 0 && s2 < 1e30 ? MAX_AIR_SPEED / Math.sqrt(s2) : 0;
      u = k ? u * k : 0; v = k ? v * k : 0;
    }
    S.vx[i] = u; S.vy[i] = v;
  }

  function push(x, y, radius, dvx, dvy) {
    dvx = num(dvx); dvy = num(dvy);
    const R2 = radius * radius, n = S.n;
    if (!(R2 > 0)) return;
    for (let i = 0; i < n; i++) {
      const dx = S.x[i] - x, dy = S.y[i] - y, d2 = dx * dx + dy * dy;
      if (!(d2 < R2)) continue;
      let f = 1 - d2 / R2; f *= f;
      if (S.z[i] > 0) f *= AIR;
      setV(i, S.vx[i] + dvx * f, S.vy[i] + dvy * f);
      rouse(i);
    }
  }

  /** spin: tangential, out: along the radius (negative = toward the centre) */
  function swirl(x, y, radius, spin, out) {
    spin = num(spin); out = num(out);
    const R2 = radius * radius, n = S.n;
    if (!(R2 > 0)) return;
    for (let i = 0; i < n; i++) {
      let dx = S.x[i] - x, dy = S.y[i] - y;
      const d2 = dx * dx + dy * dy;
      if (!(d2 < R2)) continue;
      const d = Math.sqrt(d2);
      let f = 1 - d2 / R2;
      if (S.z[i] > 0) f *= AIR;
      if (d > 0.01) { dx /= d; dy /= d; } else { const t = rng.next() * 6.2832; dx = Math.cos(t); dy = Math.sin(t); }
      let o = out * f;
      // sucking must not throw things out on the far side: no more than reaches the centre in a frame or two
      if (o < 0 && -o > d * 30) o = -d * 30;
      const t = spin * f * Math.min(1, d / (radius * 0.12));
      setV(i, S.vx[i] + dx * o - dy * t, S.vy[i] + dy * o + dx * t);
      rouse(i);
    }
  }

  function drag(x, y, radius, vx, vy, grip) {
    vx = num(vx); vy = num(vy); grip = Math.min(1, Math.max(0, num(grip)));
    const R2 = radius * radius, n = S.n, target = Math.hypot(vx, vy);
    if (!(R2 > 0) || grip === 0) return;
    let squished = 0;
    for (let i = 0; i < n; i++) {
      const dx = S.x[i] - x, dy = S.y[i] - y, d2 = dx * dx + dy * dy;
      if (!(d2 < R2)) continue;
      // nearly flat across the fingertip, so it ploughs: a soft centre would just slip over the paint
      const q = d2 / R2;
      let f = grip * (1 - q * q * q);
      if (S.z[i] > 0) f *= AIR;
      const rho = S.rho[i];
      // a thick mound lags behind the finger, a thin film comes along at once
      if (rho > 3) f /= 1 + 0.16 * (rho - 3);
      if (target < 6 && S.vx[i] * S.vx[i] + S.vy[i] * S.vy[i] < 100) {
        // held still (hair dryer): that is drying, not stirring
        S.vx[i] *= 1 - f; S.vy[i] *= 1 - f; S.rest[i] += 0.05 * f;
        continue;
      }
      // what trails behind the centre is hooked along a little faster, so a lump stays with the finger
      const lag = target > 6 ? -(dx * vx + dy * vy) / target : 0;
      const k = lag > 0 ? 1 + 9 * lag / target : 1;
      setV(i, S.vx[i] + (vx * k - S.vx[i]) * f, S.vy[i] + (vy * k - S.vy[i]) * f);
      rouse(i);
      if (f > S.held[i]) S.held[i] = f;
      if (rho > 4.5 && target > 60 && squished < 2 && rng.next() < 0.02) {
        squished++;
        S.event(EV.SQUISH, S.x[i], S.y[i], Math.min(1, 0.2 + target / 900), S.mat[i]);
      }
    }
  }

  return {
    push,
    radial(x, y, radius, strength) { swirl(x, y, radius, 0, strength); },
    vortex(x, y, radius, spin, pull) { swirl(x, y, radius, spin, -num(pull)); },
    drag,
    wake(x, y, radius) {
      const R2 = radius * radius, n = S.n;
      for (let i = 0; i < n; i++) {
        const dx = S.x[i] - x, dy = S.y[i] - y;
        if (dx * dx + dy * dy < R2) rouse(i);
      }
    },
    erase(x, y, radius) {
      const R2 = radius * radius, W2 = (radius + 40) * (radius + 40);
      let count = 0;
      for (let i = S.n - 1; i >= 0; i--) {
        const dx = S.x[i] - x, dy = S.y[i] - y, d2 = dx * dx + dy * dy;
        if (d2 < R2) { S.remove(i); count++; }
        else if (d2 < W2) S.still[i] = 0; // may have lost what it leaned on
      }
      return count;
    },
    shake(strength) {
      strength = Math.min(4000, Math.max(0, num(strength)));
      const env = sim.lastEnv, grip = env && Number.isFinite(env.grip) ? env.grip : 0;
      for (let i = 0; i < S.n; i++) {
        const m = S.mat[i], loose = 1 - 0.6 * grip * prm.sticky[m];
        const t = rng.next() * 6.2832, v = strength * loose * (0.35 + 0.65 * rng.next());
        setV(i, S.vx[i] + Math.cos(t) * v, S.vy[i] + Math.sin(t) * v);
        if (prm.solid[m] || prm.runny[m] > 0.6) { // hard bits hop, drops jump
          S.vz[i] += strength * loose * 0.45 * rng.next();
          if (S.z[i] <= 0) S.z[i] = 0.01;
        }
        rouse(i);
      }
    },
    countIn(x, y, radius) {
      const R2 = radius * radius, n = S.n;
      let c = 0;
      for (let i = 0; i < n; i++) {
        const dx = S.x[i] - x, dy = S.y[i] - y;
        if (dx * dx + dy * dy < R2) c++;
      }
      return c;
    },
  };
}
