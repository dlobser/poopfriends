// The weak-device path. If the GPU cannot render to float textures there is nowhere to keep a velocity
// field on it, so a small stable-fluids solver runs here and its field is uploaded (uploading half-float
// textures always works in WebGL2). The dye is still advected on the GPU, in 8 bits.

/** Same splat layout as the GPU solver (x, y, r in cells, source ; dirx, diry, speed), GL orientation. */
export function createCpuFlow(w, h, cell) {
  const n = w * h;
  let u = new Float32Array(n), v = new Float32Array(n), u0 = new Float32Array(n), v0 = new Float32Array(n);
  const p = new Float32Array(n), div = new Float32Array(n), curl = new Float32Array(n);
  const rgba = new Float32Array(n * 4);

  const bil = (f, x, y) => {
    x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(h - 1.001, y));
    const i = x | 0, j = y | 0, fx = x - i, fy = y - j, k = j * w + i;
    return (f[k] * (1 - fx) + f[k + 1] * fx) * (1 - fy) + (f[k + w] * (1 - fx) + f[k + w + 1] * fx) * fy;
  };

  function step(dt, decay, count, P, V, time, live, max) {
    for (let s = 0; s < count; s++) {
      const x = P[s * 4], y = P[s * 4 + 1], r = P[s * 4 + 2], dx = V[s * 4], dy = V[s * 4 + 1], sp = V[s * 4 + 2];
      if (sp <= 0) continue;
      for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(h, y + r); j++) {
        for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(w, x + r); i++) {
          const a = i + 0.5 - x, b = j + 0.5 - y, f = 1 - (a * a + b * b) / (r * r);
          if (f <= 0) continue;
          const k = j * w + i, add = Math.max(0, Math.min(sp, sp - u[k] * dx - v[k] * dy)) * f * f;
          u[k] += dx * add; v[k] += dy * add;
        }
      }
    }
    let t = u0; u0 = u; u = t; t = v0; v0 = v; v = t;
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
      const x = i - dt * u0[k], y = j - dt * v0[k];
      let a = bil(u0, x, y), b = bil(v0, x, y);
      if (live > 0) { // same idea as the shader's stir: slow cellular swirls
        const px = i * cell, py = j * cell;
        a += dt / cell * live * 70 * Math.sin(py * 0.021 + time * 0.5) * Math.cos(px * 0.013 - time * 0.3);
        b += dt / cell * live * 70 * Math.sin(px * 0.021 - time * 0.4) * Math.cos(py * 0.013 + time * 0.35);
      }
      a *= decay; b *= decay;
      const m = Math.hypot(a, b), l = m > max ? max / m : 1;
      u[k] = a * l; v[k] = b * l;
    }
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const k = j * w + i;
      curl[k] = 0.5 * (v[k + 1] - v[k - 1] - u[k + w] + u[k - w]);
    }
    for (let j = 2; j < h - 2; j++) for (let i = 2; i < w - 2; i++) {
      const k = j * w + i, gx = Math.abs(curl[k + 1]) - Math.abs(curl[k - 1]), gy = Math.abs(curl[k + w]) - Math.abs(curl[k - w]);
      const l = Math.hypot(gx, gy) + 1e-3, e = 7 * dt * curl[k] / l;
      u[k] += e * gy; v[k] -= e * gx;
    }
    edges();
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const k = j * w + i;
      let d = 0.5 * (u[k + 1] - u[k - 1] + v[k + w] - v[k - w]);
      for (let s = 0; s < count; s++) {
        const a = i + 0.5 - P[s * 4], b = j + 0.5 - P[s * 4 + 1], r = P[s * 4 + 2], f = 1 - (a * a + b * b) / (r * r);
        if (f > 0) d -= P[s * 4 + 3] * f * f;
      }
      div[k] = d;
    }
    for (let it = 0; it < 24; it++) {
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
        const k = j * w + i, l = i > 1 ? p[k - 1] : p[k], r = i < w - 2 ? p[k + 1] : p[k];
        const b = j > 1 ? p[k - w] : p[k], a = j < h - 2 ? p[k + w] : p[k];
        p[k] += 1.6 * (0.25 * (l + r + a + b - div[k]) - p[k]);
      }
    }
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const k = j * w + i;
      u[k] -= 0.5 * ((i < w - 2 ? p[k + 1] : p[k]) - (i > 1 ? p[k - 1] : p[k]));
      v[k] -= 0.5 * ((j < h - 2 ? p[k + w] : p[k]) - (j > 1 ? p[k - w] : p[k]));
    }
    edges();
  }

  function edges() {
    for (let i = 0; i < w; i++) { u[i] = v[i] = 0; const k = n - w + i; u[k] = v[k] = 0; }
    for (let j = 0; j < h; j++) { const k = j * w; u[k] = v[k] = u[k + w - 1] = v[k + w - 1] = 0; }
  }

  /** world units/s, ready for texSubImage2D(RGBA, FLOAT) */
  function pack() {
    for (let k = 0; k < n; k++) { rgba[k * 4] = u[k] * cell; rgba[k * 4 + 1] = v[k] * cell; }
    return rgba;
  }

  /** fill the wind mirror: row 0 = top, y down */
  function toWind(wind) {
    const d = wind.data;
    for (let j = 0, o = 0; j < wind.h; j++) for (let i = 0; i < wind.w; i++, o += 2) {
      const x = (i + 0.5) / wind.w * w - 0.5, y = (1 - (j + 0.5) / wind.h) * h - 0.5;
      d[o] = bil(u, x, y) * cell; d[o + 1] = -bil(v, x, y) * cell;
    }
  }

  function clear() { u.fill(0); v.fill(0); p.fill(0); }
  return { w, h, step, pack, toWind, clear };
}
