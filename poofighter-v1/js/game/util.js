export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** A finite number, or the default: other modules may be stubs that return undefined. */
export const num = (v, d = 0) => (typeof v === 'number' && v - v === 0 ? v : d);
export const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));
export const DEG = Math.PI / 180;
/** Remove items from an array in place (the arrays in game.state are never replaced). */
export function sweep(arr, dead) {
  let n = 0;
  for (let i = 0; i < arr.length; i++) if (!dead(arr[i])) arr[n++] = arr[i];
  arr.length = n;
}
