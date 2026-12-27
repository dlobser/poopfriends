// What has to be painted: the run's stamps, passed on. A plop of the trail waits until it has really fallen; anything that cleans the place it is falling to lets it land first,
// so the picture is painted in the same order as the game's own grid. Our own additions are small: drips round a big splat, a smear where a brush dashed through mess.
import { clamp, num } from './parts.js';

const MOST = 20000, FALL = 0.15;
const stamp = () => ({ kind: 'plop', x: 0, y: 0, r: 0, a: 0, len: 0, amount: 0, color: 0, p: -1 });
const copy = (o, s) => { o.kind = s.kind; o.x = num(s.x); o.y = num(s.y); o.r = num(s.r, 10); o.a = num(s.a); o.len = num(s.len); o.amount = num(s.amount, 0.5); o.color = s.color >>> 0; o.p = num(s.p, -1); return o; };

export class Floor {
  constructor(C) { this.C = C; this.paint = { stamps: [], stampN: 0, reset: true }; this.wait = []; this.free = []; this.last = 0; }
  reset() { this.paint.reset = true; this.paint.stampN = 0; for (const w of this.wait) this.done(w); this.wait.length = 0; }
  put(s) { const P = this.paint; if (P.stampN >= MOST) return null; const o = P.stamps[P.stampN] || (P.stamps[P.stampN] = stamp()); P.stampN++; return copy(o, s); }
  extra(kind, x, y, r, amount, color, p, a = 0, len = 0) { const P = this.paint; if (P.stampN >= MOST) return; const o = P.stamps[P.stampN] || (P.stamps[P.stampN] = stamp()); P.stampN++; o.kind = kind; o.x = x; o.y = y; o.r = r; o.a = a; o.len = len; o.amount = amount; o.color = color; o.p = p; }
  done(w) { if (w.it) { this.C.stand.give(w.it); w.it = null; } this.free.push(w); }
  land(w) { const C = this.C; this.put(w.st); if (w.it && w.it.on) { C.emit('land', w.st.x, w.st.y, w.st.p); if (C.fx.q > 0.5) C.fx.burst(C.DROP, w.st.x, w.st.y - 2, 2, 60, 0.22, 0.6, 0.3, w.st.color, 500, 0, 0.9, 80, 2, w.st.y + 4); } this.done(w); }
  /** the game's grid here, 0..255 */
  dirt(x, y) { const m = this.C.run.mess; if (!m || !m.a) return 0; const c = Math.floor(x / m.cell), r = Math.floor(y / m.cell); return c < 0 || r < 0 || c >= m.cols || r >= m.rows ? 0 : m.a[r * m.cols + c]; }
  step(dt) {
    const C = this.C, m = C.run.mess, W = this.wait, R = C.R;
    let k = 0; for (let i = 0; i < W.length; i++) {
      const w = W[i]; w.t += dt; if (w.t >= FALL) { this.land(w); continue; } W[k++] = w; const u = w.t / FALL, o = w.it;
      o.x = w.x + (w.st.x - w.x) * u; o.y = w.y + (w.st.y - w.y) * u * u; o.sy = w.st.y - 1; o.ky = 1.35 - 0.3 * u; o.on = C.see(o.x, o.y, 40);
    } W.length = k;
    if (!m || !m.stamps) return; const n = Math.min(num(m.stampN), m.stamps.length);
    for (let i = 0; i < n; i++) {
      const s = m.stamps[i]; if (!s) continue; const f = s.kind === 'plop' ? C.friends[s.p] : null;
      if (s.color) this.last = s.color;
      if (f && W.length < 60 && !f.away) {
        const w = this.free.pop() || { t: 0, x: 0, y: 0, it: null, st: stamp() }, b = f.butt(); copy(w.st, s); w.t = 0; w.x = b.x; w.y = Math.min(b.y, s.y - 6);
        const o = w.it = C.stand.take('drop.1'); o.tint = s.color; o.k = clamp(num(s.r, 20) / 13, 0.7, 2.2); o.x = w.x; o.y = w.y; o.sy = s.y - 1; W.push(w); continue;
      }
      if (!s.color || s.kind === 'clean' || s.kind === 'wipe' || s.kind === 'bleach') { let j = 0; const far = num(s.r) + num(s.len) + 24; for (let q = 0; q < W.length; q++) { const w = W[q]; if (Math.abs(w.st.x - s.x) < far && Math.abs(w.st.y - s.y) < far) this.land(w); else W[j++] = w; } W.length = j; }
      this.put(s);
      if (s.kind === 'splat' && s.r > 60 && C.fx.q > 0.3) { const c = s.r > 150 ? 7 : 3; for (let q = 0; q < c; q++) { const a = R.range(0, 6.283), d = s.r * R.range(0.95, 1.2); const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d; if (x > 6 && y > 6 && x < C.arena.w - 6 && y < C.arena.h - 6) this.extra('drip', x, y, R.range(4, 9), 0.5, s.color, num(s.p, -1)); } }
    }
  }
}
