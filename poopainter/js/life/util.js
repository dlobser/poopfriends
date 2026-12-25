// Small shared helpers for life/. Pure functions, no state.
export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

/** wrap an angle to -PI..PI */
export function wrap(a) {
  a = (a + Math.PI) % TAU;
  return a < 0 ? a + Math.PI : a - Math.PI;
}

/** a finite number within limits, or the default. For everything that comes from outside. */
export function num(v, def, lo = -Infinity, hi = Infinity) {
  return typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : def;
}

/** a fresh clean colour triple */
export function rgb(c, def) {
  const s = c && c.length >= 3 ? c : def;
  return [num(+s[0], def[0], 0, 1), num(+s[1], def[1], 0, 1), num(+s[2], def[2], 0, 1)];
}

export const css = (r, g, b, a = 1) =>
  `rgba(${Math.round(clamp(r, 0, 1) * 255)},${Math.round(clamp(g, 0, 1) * 255)},${Math.round(clamp(b, 0, 1) * 255)},${a})`;

export const luma = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/** rotate the hue of `c` by `turns` keeping its saturation and value lively enough to read as a rainbow */
export function rainbow(c, turns, out) {
  const max = Math.max(c[0], c[1], c[2]), min = Math.min(c[0], c[1], c[2]), d = max - min;
  let h = 0;
  if (d > 1e-4) {
    if (max === c[0]) h = ((c[1] - c[2]) / d + 6) % 6;
    else if (max === c[1]) h = (c[2] - c[0]) / d + 2;
    else h = (c[0] - c[1]) / d + 4;
  }
  h = (((h / 6 + turns) % 1) + 1) % 1;
  const v = Math.max(max, 0.75), s = Math.max(max > 0 ? d / max : 0, 0.7);
  for (let i = 0; i < 3; i++) {
    const k = (((i === 0 ? 5 : i === 1 ? 3 : 1) + h * 6) % 6);
    out[i] = v - v * s * clamp(Math.min(k, 4 - k), 0, 1);
  }
  return out;
}

/** unit-square hash for looks that must stay the same after saving (craters, cracks) */
export function hash(n, seed) {
  const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
