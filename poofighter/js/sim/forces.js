// One-shot forces and edits the game uses: they change velocities or ownership now, the next substep does
// the rest. All take a disc (x, y, radius).
import { MAT } from '../core/consts.js';
import { MAX_SPEED } from './params.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

export function createForces(S, rng) {
  const rouse = (i) => { S.still[i] = 0; };
  const order = new Float64Array(S.max);   // distance and slot in one number, for sorting
  const kinds = new Int32Array(MAT.COUNT);

  /** clamped write, so no pile of calls can build up a silly speed */
  function setV(i, u, v) {
    const s2 = u * u + v * v;
    if (!(s2 < MAX_SPEED * MAX_SPEED)) {
      const k = s2 > 0 && s2 < 1e30 ? MAX_SPEED / Math.sqrt(s2) : 0;
      u = k ? u * k : 0; v = k ? v * k : 0;
    }
    S.vx[i] = u; S.vy[i] = v;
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
      const d = Math.sqrt(d2), f = 1 - d2 / R2;
      if (d > 0.01) { dx /= d; dy /= d; } else { const t = rng.next() * 6.2832; dx = Math.cos(t); dy = Math.sin(t); }
      let o = out * f;
      // sucking must not throw things out on the far side: no more than reaches the centre in a few steps
      if (o < 0 && -o > d * 30) o = -d * 30;
      const t = spin * f * Math.min(1, d / (radius * 0.12));
      setV(i, S.vx[i] + dx * o - dy * t, S.vy[i] + dy * o + dx * t);
      rouse(i);
    }
  }

  return {
    push(x, y, radius, dvx, dvy) {
      dvx = num(dvx); dvy = num(dvy);
      const R2 = radius * radius, n = S.n;
      if (!(R2 > 0)) return;
      for (let i = 0; i < n; i++) {
        const dx = S.x[i] - x, dy = S.y[i] - y, d2 = dx * dx + dy * dy;
        if (!(d2 < R2)) continue;
        const f = (1 - d2 / R2) * (1 - d2 / R2);
        setV(i, S.vx[i] + dvx * f, S.vy[i] + dvy * f);
        rouse(i);
      }
    },
    radial(x, y, radius, strength) { swirl(x, y, radius, 0, strength); },
    vortex(x, y, radius, spin, pull) { swirl(x, y, radius, spin, -num(pull)); },
    wake(x, y, radius) {
      const R2 = radius * radius;
      for (let i = 0; i < S.n; i++) {
        const dx = S.x[i] - x, dy = S.y[i] - y;
        if (dx * dx + dy * dy < R2) rouse(i);
      }
    },
    erase(x, y, radius) {
      const R2 = radius * radius, W2 = (radius + 40) * (radius + 40);
      let count = 0;
      if (!(radius > 0)) return 0;
      for (let i = S.n - 1; i >= 0; i--) {
        const dx = S.x[i] - x, dy = S.y[i] - y, d2 = dx * dx + dy * dy;
        if (d2 < R2) { S.remove(i); count++; }
        else if (d2 < W2) S.still[i] = 0; // may have lost what it leaned on
      }
      return count;
    },
    /** Take the nearest `max` particles out of the world. out.color = their mean colour, out.mat = the
     *  commonest material. */
    collect(x, y, radius, max, out) {
      const R2 = radius * radius, W2 = (radius + 40) * (radius + 40);
      max = Math.min(S.max, Math.floor(num(max)));
      let c = 0;
      if (!(R2 > 0) || !(max > 0)) return 0;
      for (let i = 0; i < S.n; i++) {
        const dx = S.x[i] - x, dy = S.y[i] - y, d2 = dx * dx + dy * dy;
        if (d2 < R2) order[c++] = Math.round(d2 * 8) * 8192 + i;
        if (d2 < W2) S.still[i] = 0;
      }
      if (c > max) order.subarray(0, c).sort();
      const k = Math.min(c, max);
      if (k === 0) return 0;
      let cr = 0, cg = 0, cb = 0, best = 0;
      kinds.fill(0);
      for (let q = 0; q < k; q++) {
        const i = order[q] % 8192;
        order[q] = i; cr += S.cr[i]; cg += S.cg[i]; cb += S.cb[i]; kinds[S.mat[i]]++;
      }
      for (let m = 1; m < kinds.length; m++) if (kinds[m] > kinds[best]) best = m;
      order.subarray(0, k).sort();                    // highest slot first: removal swaps the last one in
      for (let q = k - 1; q >= 0; q--) S.remove(order[q]);
      if (out) {
        if (!out.color) out.color = [0, 0, 0];
        out.color[0] = cr / k; out.color[1] = cg / k; out.color[2] = cb / k;
        out.mat = best;
      }
      return k;
    },
    /** Everything in the disc now belongs to `owner`. */
    claim(x, y, radius, owner, opts) {
      const o = opts || {}, R2 = radius * radius, boost = Math.max(0, num(o.boost, 1));
      let nx = 0, ny = 0, count = 0;
      if (o.reflect) {
        nx = num(o.reflect[0]); ny = num(o.reflect[1]);
        const l = Math.hypot(nx, ny);
        if (l > 0) { nx /= l; ny /= l; }
      }
      const mirror = nx !== 0 || ny !== 0;
      if (!(R2 > 0)) return 0;
      for (let i = 0; i < S.n; i++) {
        const dx = S.x[i] - x, dy = S.y[i] - y;
        if (!(dx * dx + dy * dy < R2)) continue;
        count++;
        S.owner[i] = owner === 0 || owner === 1 ? owner : -1;
        if (Number.isFinite(o.shot)) S.shot[i] = o.shot;
        if (Number.isFinite(o.ignore)) { S.ign[i] = o.ignore; S.age[i] = 0; }
        if (o.fresh) { S.fresh[i] = 1; S.ft[i] = 0; S.tb1[i] = S.tb2[i] = -1; if (!S.die[i]) S.lie[i] = 0; }
        rouse(i);
        const vn = S.vx[i] * nx + S.vy[i] * ny;
        // only what is coming in turns round: called every step, it must not send things back again
        if (mirror) { if (vn < 0) setV(i, (S.vx[i] - 2 * vn * nx) * boost, (S.vy[i] - 2 * vn * ny) * boost); }
        else if (boost !== 1) setV(i, S.vx[i] * boost, S.vy[i] * boost);
      }
      return count;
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
