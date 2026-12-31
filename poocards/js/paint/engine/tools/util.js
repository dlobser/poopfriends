// Small maths shared by the tools. No state apart from a fixed noise table.

export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth01 = (t) => { t = sat(t); return t * t * (3 - 2 * t); };
/** frame-rate independent "move this fraction of the way" for a time constant tau (seconds) */
export const ease = (dt, tau) => 1 - Math.exp(-dt / tau);

const TABLE = new Float32Array(256);
for (let i = 0, s = 0x2545f491; i < 256; i++) {
  s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
  TABLE[i] = ((s >>> 0) / 4294967295) * 2 - 1;
}
/** smooth 1D value noise, -1..1 */
export function noise1(x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  const a = TABLE[i & 255], b = TABLE[(i + 1) & 255];
  return a + (b - a) * u;
}
