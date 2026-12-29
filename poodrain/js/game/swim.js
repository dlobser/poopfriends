// Round the Bend, the rules: how a poop moves and where in the drain it is. The race, the planner and the computer player all use
// these same lines, so what the planner proves is what a player gets. Nothing here allocates.
import { TUNE, ZONES } from './tune.js';

/** Speed, lean and heading for one step, then the move. `q`: x, y, a, v, turn, steer; `want`: the speed it is heading for. */
export function move(q, want, dt) {
  const dv = TUNE.accel * dt;
  q.v = q.v < want ? Math.min(want, q.v + dv) : Math.max(want, q.v - dv * 1.5);
  const full = TUNE.turn * (q.v / TUNE.speed), to = -q.steer * full, swing = 2 * Math.max(full, 0.4) * dt / TUNE.turnEase;      // from full one way to full the other in turnEase seconds
  q.turn = q.turn < to ? Math.min(to, q.turn + swing) : Math.max(to, q.turn - swing);
  q.a += q.turn * dt;
  q.x += Math.cos(q.a) * q.v * dt; q.y += Math.sin(q.a) * q.v * dt;
}
export const speedOf = (zone) => TUNE.speed * ZONES[zone].speed;

// where(): results that are not kept on the poop
let _k = 0; const S = new Float64Array(1);      // (a number kept in a typed array is not a new object each time it is written)
function along(g, k, x, y) {      // the nearest point of pipe g to (x, y), walking from point k: sets _k and S[0] (units past that point)
  const ds = g.ds, last = g.n - 1; let t = 0;
  for (let c = 0; c < 60; c++) {
    t = (x - g.x[k]) * g.tx[k] + (y - g.y[k]) * g.ty[k];
    if (t > ds * 0.5 && k < last) k++; else if (t < -ds * 0.5 && k > 0) k--; else break;
  }
  _k = k; S[0] = t;
}
const sideAt = (g, k, x, y) => (x - g.x[k]) * g.ty[k] - (y - g.y[k]) * g.tx[k];
const widthAt = (g, i) => { const k = i | 0; return k >= g.n - 1 ? g.w[g.n - 1] : g.w[k] + (g.w[k + 1] - g.w[k]) * (i - k); };

/**
 * Which pipe a poop is in and where, by a short walk from where it was. Sets seg, k (whole point), i, side, w (half the pipe's width
 * there), room (how far its middle is from the nearest wall) and, near a fork's two ends where the arms lie over one another, alt / k2:
 * the other arm, which counts as well (inside either is inside). Returns true when seg changed.
 */
export function where(q, D) {
  const segs = D.segs, was = q.seg; let g = segs[q.seg];
  along(g, q.k, q.x, q.y); let k = _k, t = S[0];
  for (let c = 0; c < 3; c++) {
    if (k === g.n - 1 && t > 0 && g.next.length) {
      const nx = g.next; let to = nx[0];
      q.alt = -1;
      if (nx.length > 1) { const A = segs[nx[0]], j = 6, sd = sideAt(A, j, q.x, q.y), sb = sideAt(segs[nx[1]], j, q.x, q.y); if (Math.abs(sb) < Math.abs(sd)) to = nx[1]; q.alt = to === nx[0] ? nx[1] : nx[0]; q.k2 = 0; }
      q.seg = to; g = segs[to]; along(g, 0, q.x, q.y); k = _k; t = S[0];
    } else if (k === 0 && t < 0 && g.prev.length) {
      const pv = g.prev; let to = pv[0];
      q.alt = -1;
      if (pv.length > 1) { const A = segs[pv[0]], B = segs[pv[1]]; if (Math.abs(sideAt(B, B.n - 7, q.x, q.y)) < Math.abs(sideAt(A, A.n - 7, q.x, q.y))) to = pv[1]; q.alt = to === pv[0] ? pv[1] : pv[0]; q.k2 = segs[q.alt].n - 1; }
      q.seg = to; g = segs[to]; along(g, g.n - 1, q.x, q.y); k = _k; t = S[0];
    } else break;
  }
  if (g.twin >= 0) {
    if (k > g.part && k < g.meet) q.alt = -1;
    else if (q.alt < 0) { const B = segs[g.twin]; q.alt = g.twin; q.k2 = k <= g.part ? Math.min(k, B.n - 1) : Math.max(0, B.n - 1 - (g.n - 1 - k)); }
  } else q.alt = -1;
  let sd = sideAt(g, k, q.x, q.y), i = Math.max(0, Math.min(g.n - 1, k + t / g.ds)), w = widthAt(g, i), room = w - Math.abs(sd);
  if (q.alt >= 0) {
    const B = segs[q.alt]; along(B, q.k2, q.x, q.y); q.k2 = _k;
    const s2 = sideAt(B, _k, q.x, q.y), i2 = Math.max(0, Math.min(B.n - 1, _k + S[0] / B.ds)), w2 = widthAt(B, i2), room2 = w2 - Math.abs(s2);
    if (Math.abs(s2) < Math.abs(sd) - 0.5) { const o = q.seg, ok = k; q.seg = q.alt; q.alt = o; q.k2 = ok; g = B; k = _k; i = i2; sd = s2; w = w2; }
    if (room2 > room) room = room2;
  }
  q.k = k; q.i = i; q.side = sd; q.w = w; q.room = room;
  q.s = g.s0 + (g.s1 - g.s0) * i / (g.n - 1);
  return q.seg !== was;
}
/** Put (x, y, heading) of a place in a pipe into `out`. */
export function placeAt(g, i, side, out) {
  const n = g.n, k = i <= 0 ? 0 : i >= n - 1 ? n - 2 : i | 0, f = i - k;
  let tx = g.tx[k] + (g.tx[k + 1] - g.tx[k]) * f, ty = g.ty[k] + (g.ty[k + 1] - g.ty[k]) * f; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
  out.x = g.x[k] + (g.x[k + 1] - g.x[k]) * f + ty * side; out.y = g.y[k] + (g.y[k + 1] - g.y[k]) * f - tx * side; out.a = Math.atan2(ty, tx);
  return out;
}
export { widthAt };
