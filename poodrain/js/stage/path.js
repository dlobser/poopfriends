// What the stage needs to know about a drain, worked out once: the direction of every pipe as an angle that never jumps, what comes next, and which stretch lies
// under which bridge.
import { TAU, clamp } from './util.js';

export function createPath(drain) {
  const segs = (drain && drain.segs) || [], th = [], off = [], sib = [], under = segs.map(() => []), RIM = 55;
  for (const s of segs) {      // along one pipe the angle is unwrapped: a loop of a full turn ends 2 pi away from where it began
    const t = new Float32Array(s.n); let last = Math.atan2(s.ty[0], s.tx[0]); t[0] = last;
    for (let i = 1; i < s.n; i++) { const a = Math.atan2(s.ty[i], s.tx[i]); last += a - last - TAU * Math.round((a - last) / TAU); t[i] = last; }
    th.push(t);
  }
  for (const s of segs) {
    off.push((s.next || []).map((n) => TAU * Math.round((th[s.id][s.n - 1] - th[n][0]) / TAU)));
    const from = segs[(s.prev || [])[0]]; sib.push(from && from.next.length > 1 && s.prev.length === 1 ? from.next.find((n) => n !== s.id) : -1);
  }
  // Under the bridges: the stretch of each pipe that a bridge covers (not where the bridge joins on to its own pipe)
  for (const b of segs) if (b.bridge) for (const s of segs) {
    if (s.bridge) continue;
    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9; for (let i = 0; i < b.n; i++) { bx0 = Math.min(bx0, b.x[i]); bx1 = Math.max(bx1, b.x[i]); by0 = Math.min(by0, b.y[i]); by1 = Math.max(by1, b.y[i]); }
    let j0 = -1; const isPrev = b.prev.includes(s.id), isNext = b.next.includes(s.id);
    const close = (j1) => { if (j0 < 0) return; if (!(isPrev && j1 >= s.n - 2) && !(isNext && j0 <= 1)) under[s.id].push({ id: b.id, u0: j0 * s.ds, u1: j1 * s.ds }); j0 = -1; };
    for (let j = 0; j < s.n; j++) {
      const X = s.x[j], Y = s.y[j], m = s.w[j] + b.w[0] + 12; let hit = false;
      if (X > bx0 - m && X < bx1 + m && Y > by0 - m && Y < by1 + m) for (let i = 0; i < b.n && !hit; i += 2) { const dx = b.x[i] - X, dy = b.y[i] - Y, r = b.w[i] + 24; hit = dx * dx + dy * dy < r * r; }
      if (hit) { if (j0 < 0) j0 = j; } else close(j - 1);
    }
    close(s.n - 1);
  }

  const P = { segs, th, under, sib };
  /** Where a place on a pipe is: x, y, tangent, half width. */
  P.point = (id, i, o) => { const s = segs[id]; if (!s) return o; i = clamp(i || 0, 0, s.n - 1); const j = Math.min(s.n - 2, Math.floor(i)), f = i - j, g = 1 - f; o.x = s.x[j] * g + s.x[j + 1] * f; o.y = s.y[j] * g + s.y[j + 1] * f; o.tx = s.tx[j] * g + s.tx[j + 1] * f; o.ty = s.ty[j] * g + s.ty[j + 1] * f; o.w = s.w[j] * g + s.w[j + 1] * f; return o; };
  P.ang = (id, i) => { const s = segs[id], t = th[id]; if (!s) return 0; i = clamp(i || 0, 0, s.n - 1); const j = Math.min(s.n - 2, Math.floor(i)); return t[j] + (t[j + 1] - t[j]) * (i - j); };
  /** The direction of the pipe u units further on, unwrapped from here: at a fork, half way between the two arms. */
  P.ahead = (id, i, u) => {
    const s = segs[id]; if (!s) return 0; const at = i * s.ds + u, end = (s.n - 1) * s.ds; if (at <= end || !s.next.length) return P.ang(id, at / s.ds);
    if (s.next.length === 1) return P.ahead(s.next[0], 0, at - end) + off[id][0];
    return 0.5 * (P.ahead(s.next[0], 0, at - end) + off[id][0] + P.ahead(s.next[1], 0, at - end) + off[id][1]);
  };
  /** In an arm of a fork: how much of the other arm the camera should still think about. 0.5 while they are one opening, 0 once the poop is plainly in this one. */
  P.doubt = (id, i, x, y) => {
    const o = sib[id]; if (o < 0) return 0; const a = segs[id], b = segs[o], j = Math.min(a.n - 1, Math.round(i)), k = Math.min(b.n - 1, Math.round(i * a.ds / b.ds)), sx = b.x[k] - a.x[j], sy = b.y[k] - a.y[j], sep = Math.hypot(sx, sy);
    if (sep < 1 || i > a.n * 0.6) return sep < 1 && i < a.n * 0.4 ? 0.5 : 0; const wide = clamp(sep / (a.w[j] + b.w[k]), 0, 1), nearer = clamp(((x - b.x[k]) ** 2 + (y - b.y[k]) ** 2 - (x - a.x[j]) ** 2 - (y - a.y[j]) ** 2) / (sep * sep), -1, 1);
    return 0.5 * (1 - Math.max(wide * nearer, wide * wide));      // when the arms are quite apart there is nothing left to doubt
  };
  /** Is this place up on a bridge (or on the ramp to one)? Then it is drawn after the bridges. */
  P.up = (id, i) => { const s = segs[id]; if (!s) return false; if (s.bridge) return true; const u = i * s.ds, end = (s.n - 1) * s.ds; return (u > end - RIM && s.next.some(isBridge)) || (u < RIM && s.prev.some(isBridge)); };
  const isBridge = (n) => segs[n].bridge;
  /** The bridges over the pipe between `back` units behind and `far` units ahead. */
  P.bridges = (id, i, back, far, out, depth = 0) => {
    const s = segs[id]; if (!s) return; const u = i * s.ds, U = under[id];
    for (let k = 0; k < U.length; k++) if (u + far > U[k].u0 && u - back < U[k].u1 && !out.includes(U[k].id)) out.push(U[k].id);
    const left = far - ((s.n - 1) * s.ds - u); if (left > 0 && depth < 6) for (let k = 0; k < s.next.length; k++) P.bridges(s.next[k], 0, 0, left, out, depth + 1);
  };
  return P;
}
