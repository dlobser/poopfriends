// Round the Bend, the rules: the shapes a pipe's middle line is made of. A shape is a list of curvatures, one for every DS units of
// pipe, so that pieces can be strung together and every point of a pipe is DS from the next. A bend's curvature is eased in and out
// (the turn asked of a player ramps, it never jumps) and every piece starts and ends straight.
import { TUNE } from './tune.js';

export const DS = TUNE.ds, RAD = Math.PI / 180;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export function straight(out, len) { const n = Math.max(1, Math.round(len / DS)); for (let i = 0; i < n; i++) out.push(0); return out; }
/** A bend through `angle` (radians; positive turns left as the poop sees it, the heading grows), never tighter than radius R, eased over `ease` units at each end. */
export function bend(out, angle, R, ease = 80) {
  const e = Math.max(3, Math.round(ease / DS)), f = Math.max(0, Math.ceil(Math.abs(angle) * R / DS - e)), n = f + 2 * e, k = angle / (DS * (e + f));
  for (let i = 0; i < n; i++) out.push(k * (i < e ? smooth((i + 0.5) / e) : i >= n - e ? smooth((n - i - 0.5) / e) : 1));
  return out;
}
/** Walk a list of curvatures from a place and a heading: n + 1 points { x, y, h (heading), k (curvature at the point) }. `f` scales the whole shape. */
export function walk(ks, x, y, h, f = 1) {
  const n = ks.length + 1, P = { n, x: new Float64Array(n), y: new Float64Array(n), h: new Float64Array(n), k: new Float64Array(n), w: new Float64Array(n), ds: DS * f, k1: ks };
  P.x[0] = x; P.y[0] = y; P.h[0] = h;
  for (let i = 0; i < n - 1; i++) { const d = ks[i] * DS, m = h + d / 2; x += Math.cos(m) * DS * f; y += Math.sin(m) * DS * f; h += d; P.x[i + 1] = x; P.y[i + 1] = y; P.h[i + 1] = h; }
  for (let i = 0; i < n; i++) P.k[i] = ((i > 0 ? ks[i - 1] : 0) + (i < n - 1 ? ks[i] : 0)) / 2 / f;
  return P;
}
/** The two arms of a fork, each its own list of curvatures leaving to one side and coming back to the same line, scaled so that both end at the same place and heading. */
export function forkArm(sgn, { angle, R, mid, wiggle = 0 }) {
  const ks = [];
  bend(ks, sgn * angle, R); bend(ks, -sgn * angle, R);
  if (wiggle) { straight(ks, mid / 2); bend(ks, sgn * wiggle, R); bend(ks, -sgn * wiggle, R); bend(ks, -sgn * wiggle, R); bend(ks, sgn * wiggle, R); straight(ks, mid / 2); } else straight(ks, mid);
  bend(ks, -sgn * angle, R); bend(ks, sgn * angle, R);
  return ks;
}
export function reach(ks) { let x = 0, h = 0; for (let i = 0; i < ks.length; i++) { const d = ks[i] * DS; x += Math.cos(h + d / 2) * DS; h += d; } return x; }
export { smooth };
