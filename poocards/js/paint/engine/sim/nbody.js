// Every particle pulls on every other one: Barnes-Hut on a quadtree over the sheet.
// The tree is stored dense (a pyramid of grids, 64x64 leaves down to 4x4), which builds in one pass
// without pointers. Leaves are about as big as the softening length, so nothing is lost by stopping
// there. The sheet wraps in the space room, so distances are to the nearest image, and the pull fades out
// toward half a sheet away: there the image on the other side pulls the opposite way, and without the
// fade long clumps are stretched between their own images instead of rounding off into moons.
const LEAF = 64, NODES = LEAF + 1, TOP = 4, THETA2 = 0.7 * 0.7;
const G = 9000;            // units³/s² per unit mass (a base-size particle has mass 1)
const SOFT2 = 26 * 26;
const MAX_ACC = 2600;

export function createNBody(S) {
  const levels = [];
  for (let s = LEAF; s >= TOP; s >>= 1) {
    levels.push({ s, m: new Float64Array(s * s), mx: new Float64Array(s * s), my: new Float64Array(s * s) });
  }
  const top = levels.length - 1;
  const stack = new Int32Array(1024);
  const fx = new Float64Array(NODES * NODES), fy = new Float64Array(NODES * NODES);
  let phase = 0;

  function build(w, h, dens) {
    for (const L of levels) { L.m.fill(0); L.mx.fill(0); L.my.fill(0); }
    const { x, y, r, mat, n } = S;
    const L0 = levels[0], kx = LEAF / w, ky = LEAF / h;
    for (let i = 0; i < n; i++) {
      let cx = (x[i] * kx) | 0, cy = (y[i] * ky) | 0;
      if (cx < 0) cx = 0; else if (cx >= LEAF) cx = LEAF - 1;
      if (cy < 0) cy = 0; else if (cy >= LEAF) cy = LEAF - 1;
      const c = cy * LEAF + cx, m = r[i] * r[i] * 0.0625 * dens[mat[i]];
      L0.m[c] += m; L0.mx[c] += m * x[i]; L0.my[c] += m * y[i];
    }
    for (let l = 0; l < top; l++) {
      const a = levels[l], b = levels[l + 1];
      for (let cy = 0; cy < a.s; cy++) for (let cx = 0; cx < a.s; cx++) {
        const c = cy * a.s + cx;
        if (a.m[c] === 0) continue;
        const d = (cy >> 1) * b.s + (cx >> 1);
        b.m[d] += a.m[c]; b.mx[d] += a.mx[c]; b.my[d] += a.my[c];
      }
    }
    for (const L of levels) for (let c = 0; c < L.m.length; c++) {
      if (L.m[c] > 0) { L.mx[c] /= L.m[c]; L.my[c] /= L.m[c]; }
    }
  }

  /** Refresh an eighth of the field per call (it changes slowly), then read it at every particle.
   *  The field is kept on a grid and not per particle: a remembered force would lag behind a particle
   *  that circles, always pointing a little forward, and wind every moon up until it flew apart. */
  return function gravity(strength, w, h, wrap, dens, all) {
    build(w, h, dens);
    // very big crowds would crush themselves: beyond a few thousand, surface gravity stops growing
    const g = G * strength * Math.min(1, Math.sqrt(3000 / Math.max(1, S.n))), hw = w / 2, hh = h / 2;
    const step = all ? 1 : 8;
    phase = (phase + 1) & 7;
    for (let i = all ? 0 : phase; i < NODES * NODES; i += step) {
      const px = (i % NODES) * w / LEAF, py = ((i / NODES) | 0) * h / LEAF;
      let ax = 0, ay = 0, sp = 0;
      for (let c = 0; c < TOP * TOP; c++) stack[sp++] = (top << 16) | c;
      while (sp > 0) {
        const e = stack[--sp], l = e >> 16, c = e & 0xffff, L = levels[l];
        const m = L.m[c];
        if (m === 0) continue;
        let dx = L.mx[c] - px, dy = L.my[c] - py;
        if (wrap) {
          if (dx > hw) dx -= w; else if (dx < -hw) dx += w;
          if (dy > hh) dy -= h; else if (dy < -hh) dy += h;
        }
        const d2 = dx * dx + dy * dy;
        let fade = 1;
        if (wrap) {
          const a = dx / hw, b = dy / hh, a2 = a * a, b2 = b * b;
          fade = (1 - a2 * a2) * (1 - b2 * b2);
        }
        const s = (w > h ? w : h) / L.s;
        if (l === 0 || s * s < THETA2 * d2) {
          const q = d2 + SOFT2, f = fade * m / (q * Math.sqrt(q));
          ax += dx * f; ay += dy * f;
        } else {
          const cs = L.s, cx = (c % cs) << 1, cy = ((c / cs) | 0) << 1, fs = cs << 1, b = (l - 1) << 16;
          stack[sp++] = b | (cy * fs + cx); stack[sp++] = b | (cy * fs + cx + 1);
          stack[sp++] = b | ((cy + 1) * fs + cx); stack[sp++] = b | ((cy + 1) * fs + cx + 1);
        }
      }
      ax *= g; ay *= g;
      const a2 = ax * ax + ay * ay;
      if (a2 > MAX_ACC * MAX_ACC) { const k = MAX_ACC / Math.sqrt(a2); ax *= k; ay *= k; }
      fx[i] = ax; fy[i] = ay;
    }
    const { x, y, gx, gy, n } = S, kx = LEAF / w, ky = LEAF / h;
    for (let i = 0; i < n; i++) {
      let u = x[i] * kx, v = y[i] * ky;
      if (!(u > 0)) u = 0; else if (u > LEAF - 0.001) u = LEAF - 0.001;
      if (!(v > 0)) v = 0; else if (v > LEAF - 0.001) v = LEAF - 0.001;
      const cx = u | 0, cy = v | 0, a = u - cx, b = v - cy, c = cy * NODES + cx;
      const p = (1 - a) * (1 - b), q = a * (1 - b), s = (1 - a) * b, t = a * b;
      gx[i] = fx[c] * p + fx[c + 1] * q + fx[c + NODES] * s + fx[c + NODES + 1] * t;
      gy[i] = fy[c] * p + fy[c + 1] * q + fy[c + NODES] * s + fy[c + NODES + 1] * t;
    }
  };
}
