// Looking ahead (CONTRACT.md, Round 2). In the stomach things last, the pool moves and burps shove, so "how far is it to a safe place" is not enough: this
// works out, twentieth of a second by twentieth, which places on the rim somebody can stand in and still get through what is coming. The course maker uses it
// to prove a way through, the bot to find it. A pure function of what the rim shows.
import { TUNE as T, TAU, wrap } from '../core/catalog.js';

export const PN = 120, PC = TAU / PN, DU = 0.05, POOLSIDE = 0.12, SPARE = 0.05;
/** linger: what lasts is taken to last so much longer, so that nobody is asked to dash through the moment it is over. course needs pool(t), mid(t), shove(t, u) (how far the burps take everybody round between two moments) */
export function createPlanner(course, speed = 0.8, linger = 0) {
  const dry = [], live = [], layer = (l, k) => l[k] || (l[k] = new Uint8Array(PN)); let from = 0, n = 0;
  const cut = (o, a, w) => { if (w >= Math.PI) { o.fill(0); return; } const lo = Math.ceil((a - w) / PC + 1e-6), hi = Math.floor((a + w) / PC - 1e-6); for (let i = lo; i <= hi; i++) o[((i % PN) + PN) % PN] = 0; };
  const blown = (u) => (course.shove(u - 0.1, u + DU) ? 0.18 : 0);      // nobody can stand still to a hair in a gale: more room is kept then
  const P = {
    dry, live, get steps() { return n; },
    /** what is in the way from t0 on, `steps` twentieths long. list: things; off: how far off somebody judges them; a place narrower than `slot` cells is not counted on; more: kept further off than need be */
    lay(t0, steps, list, off = 0, slot = 0, more = 0) {
      from = t0; n = steps; for (let k = 0; k <= n; k++) { const o = layer(dry, k), u = t0 + k * DU, w = course.pool(u); o.fill(1); if (w > 0.02) cut(o, course.mid(u), w + POOLSIDE + more + blown(u)); }
      for (const th of list) { if (th.fam === 'pick') continue; const a = Math.max(0, Math.ceil((th.t - t0) / DU - 0.999)), b = Math.min(n, Math.floor((th.t + (th.last ? th.last + linger : 0) - t0) / DU + 0.999)); for (let k = a; k <= b; k++) cut(dry[k], th.a + off, th.w + T.hit + SPARE + more + blown(t0 + k * DU)); }
      if (slot) for (let k = 0; k <= n; k++) { const o = dry[k]; let z = 0; while (z < PN && o[z]) z++; if (z < PN) for (let i = 1, r = 0; i <= PN; i++) { const c = (z + i) % PN; if (o[c]) r++; else { if (r && r < slot) for (let j = 1; j <= r; j++) o[(c - j + PN) % PN] = 0; r = 0; } } }
      return P;
    },
    /** live[k][c]: somebody at c after k steps can still come through to the end */
    solve(v = speed) {
      layer(live, n).set(dry[n]); const V = T.spin * v * DU;
      for (let k = n - 1; k >= 0; k--) {
        const o = layer(live, k), next = live[k + 1], d = dry[k], b = course.shove(from + k * DU, from + k * DU + DU), lo = Math.ceil((b - V) / PC), hi = Math.floor((b + V) / PC), span = hi - lo; let far = 1e9; // how far on the next good place is, going down through the places
        for (let i = PN * 2 - 1; i >= 0; i--) { far = next[i % PN] ? 0 : far + 1; if (i < PN) { const c = ((i - lo) % PN + PN) % PN; o[c] = d[c] && far <= span ? 1 : 0; } }
      }
      return P;
    },
    /** the widest place of a layer, radians */
    widest(l) { let z = 0; while (z < PN && l[z]) z++; if (z === PN) return TAU; let m = 0, r = 0; for (let i = 1; i <= PN; i++) { r = l[(z + i) % PN] ? r + 1 : 0; if (r > m) m = r; } return m * PC; },
    cell: (a) => ((Math.round(a / PC) % PN) + PN) % PN, at: (c) => wrap(c * PC),
  };
  return P;
}
