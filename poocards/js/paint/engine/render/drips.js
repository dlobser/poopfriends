/**
 * Drips dry as a string of copies, thousands on one spot. This coarse map remembers how much runny
 * paint has just dried where, so the later copies count for less and a drip does not grow into a wall.
 */
const CELL = 3;      // world units
const FADE = 0.35;   // per second: a second spray a few seconds later counts in full again
const ENOUGH = 1.1;  // paint area per cell area before the thinning starts

export function createDrips(doc) {
  const nx = Math.ceil(doc.w / CELL) + 1, ny = Math.ceil(doc.h / CELL) + 1;
  const sum = new Float32Array(nx * ny), when = new Float32Array(nx * ny);
  return {
    /** how much of this drying drop still counts, 0..1 */
    share(x, y, r, now) {
      const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
      if (!(cx >= 0 && cy >= 0 && cx < nx && cy < ny)) return 1;
      let near = 0;
      for (let j = Math.max(0, cy - 1); j <= cy + 1 && j < ny; j++) for (let i = Math.max(0, cx - 1); i <= cx + 1 && i < nx; i++) {
        const n = j * nx + i;
        if (sum[n] > 0) near += sum[n] * Math.exp((when[n] - now) * FADE);
      }
      const cover = near / (9 * CELL * CELL), c = cy * nx + cx;
      const s = cover > ENOUGH ? 1 / (1 + (cover - ENOUGH) * 6) : 1;
      sum[c] = sum[c] * Math.exp((when[c] - now) * FADE) + Math.PI * r * r * s; when[c] = now;
      return s;
    },
    /** the paint here was taken away (or, without arguments, all of it): new paint counts in full */
    forget(x, y, r) {
      if (x === undefined) { sum.fill(0); return; }
      const a = Math.max(0, Math.floor((x - r) / CELL)), b = Math.min(nx - 1, Math.floor((x + r) / CELL));
      const c = Math.max(0, Math.floor((y - r) / CELL)), d = Math.min(ny - 1, Math.floor((y + r) / CELL));
      if (a <= b) for (let j = c; j <= d; j++) sum.fill(0, j * nx + a, j * nx + b + 1);
    },
  };
}
