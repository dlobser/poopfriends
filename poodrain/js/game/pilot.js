// Round the Bend, the rules: which way to lean. One steering law, used by the planner (which proves that a drain can be swum) and by the
// computer's poop (which is given late reactions, a wandering aim and lapses). It looks a little way down the pipe, picks a way past
// whatever is there, and says how far its heading is from where it wants to go. It has only the two leans to answer with.
import { angleOf, sideOf, pointOf } from './things.js';
import { widthAt } from './swim.js';

const wrap = (a) => (a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a);
const EYES = 330;      // how far ahead a thing is steered round
/** The arm to take where pipe g splits: o.arms[g.id] is 0 (left) or 1 (right). */
const nextOf = (g, o) => (g.next.length > 1 ? g.next[o.arms[g.id] ? 1 : 0] : g.next.length ? g.next[0] : -1);

const R = new Float64Array(2); let found = false;      // R[0]: the place across the pipe to make for; R[1]: how far off the thing it is for
function look(g, by, i, off, q, t, o, W) {      // the nearest thing in the way in pipe g; `off` units to its point `i`. Sets R
  const list = by[g.id];
  for (let c = 0; c < list.length; c++) {
    const th = list[c]; if (th.state !== 'there') continue;
    const want = th.solid ? 1 : th.pick ? (o.picks ? 2 : 0) : o.wise ? (th.soft === 'slow' ? 3 : 4) : 0; if (!want) continue;
    let d = (th.i0 - i) * g.ds + off; if (d > EYES + 320 || d < -330) continue;
    const eta = t + Math.max(0, d) / Math.max(120, q.v);
    if (th.move === 2) { d = (pointOf(th, eta) - i) * g.ds + off; }
    const ext = (th.bar === 2 ? Math.abs(Math.cos(angleOf(th, eta) - th.a0)) * th.len : th.move === 2 ? 26 : 0) + th.r * 0.7 + o.r;
    if (d < -ext || d > EYES || (want > 1 && d > 230) || (found && d >= R[1])) continue;
    const w = widthAt(g, Math.max(0, Math.min(g.n - 1, th.i0))) - o.r, s = sideOf(th, eta);
    if (want === 2) { if (found && R[1] < d + 120) continue; if (Math.abs(s - q.side) > d * 0.6 + 12) continue; R[0] = s; R[1] = d; found = true; continue; }
    if (want === 4) { if (found) continue; R[0] = (th.side0 > 0 ? 1 : -1) * w * 0.35; R[1] = d; found = true; continue; }      // a jet: go in on its own side, it will do the rest
    let lo, hi;
    if (th.bar === 1) { if (th.side0 > 0) { lo = th.side0 - th.len; hi = 1e3; } else { lo = -1e3; hi = th.side0 + th.len; } } else if (th.bar === 2) { const e = Math.abs(Math.sin(angleOf(th, eta) - th.a0)) * th.len; lo = s - e; hi = s + e; } else lo = hi = s;
    const pad = th.r + o.r, a = lo - pad + w, b = w - hi - pad;      // the room left on the left and on the right for the poop's middle
    if (want === 3 && Math.max(a, b) < 10) continue;
    const ml = -w + a / 2, mr = w - b / 2, left = b < 4 ? true : a < 4 ? false : Math.abs(ml - q.side) - Math.min(a, 46) * 0.8 < Math.abs(mr - q.side) - Math.min(b, 46) * 0.8;
    const keep = Math.min(30, (left ? a : b) / 2);      // not the far wall: just clear of the thing, or the middle of the gap if it is narrow
    R[0] = left ? Math.min(W, lo - pad - keep) : Math.max(W, hi + pad + keep); R[1] = d; found = true;
  }
}
/** How far the poop's heading is from where it should be, in radians: above 0 it should turn left (steer -1). */
export function steerErr(q, D, by, t, o) {
  let g = D.segs[q.seg], i = q.i;
  if (q.alt >= 0 && g.twin >= 0 && i < g.meet) { const p = D.segs[g.prev[0]], want = nextOf(p, o); if (want === q.alt) { g = D.segs[want]; i = q.k2; } }
  const base = o.off || 0; R[0] = base; R[1] = 1e9; found = false;
  look(g, by, i, 0, q, t, o, base);
  const end = (g.n - 1 - i) * g.ds, ni = nextOf(g, o);
  if (end < EYES && ni >= 0) look(D.segs[ni], by, 0, end, q, t, o, base);
  // the place to make for
  const lead = o.lead, px = q.x + Math.cos(q.a) * q.v * lead, py = q.y + Math.sin(q.a) * q.v * lead, pa = q.a + q.turn * (lead + 0.045);
  let u = i * g.ds + q.v * lead + o.look;
  for (let c = 0; c < 4 && u > (g.n - 1) * g.ds; c++) { const nx = nextOf(g, o); if (nx < 0) break; u -= (g.n - 1) * g.ds; g = D.segs[nx]; }
  const f = Math.max(0, u / g.ds), k = Math.min(g.n - 1, f | 0), over = Math.max(0, u - (g.n - 1) * g.ds), m = Math.max(8, Math.min(g.w[k], g.w[Math.min(g.n - 1, k + 7)]) - o.r - 10), side = R[0] > m ? m : R[0] < -m ? -m : R[0], e = k < g.n - 1 ? (f - k) * g.ds : over;
  const ax = g.x[k] + g.tx[k] * e + g.ty[k] * side, ay = g.y[k] + g.ty[k] * e - g.tx[k] * side;
  return wrap(wrap(Math.atan2(ay - py, ax - px)) - wrap(pa % (2 * Math.PI)));
}
