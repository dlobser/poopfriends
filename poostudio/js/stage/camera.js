// The camera. It eases from what it showed to what it is told to show, and never shows anything outside the frame.
// With no camera line so far it keeps everybody in view, slowly, and leans in a little when somebody squats.
import { CAMERA } from '../core/catalog.js';
import { clamp, num, mix, ease } from './parts.js';

export class Camera {
  constructor(S) { this.S = S; this.cam = { x: 0, y: 0, zoom: 1 }; this.clear(); }
  clear() { const S = this.S; this.x = num(S.W, 900) / 2; this.y = num(S.H, 1600) / 2; this.z = 1; this.move = null; this.auto = true; this.follow = null; this.jolts = 0; this.shakeT = 0; this.shakeD = 1; this.lean = null; this.az = 1; this.up = 0; this.ax = this.x; this.apply(); }
  /** a knock: something heavy came down */
  jolt(k) { this.jolts = Math.min(1.4, Math.max(this.jolts, k)); }
  /** lean in on somebody for a while (only while no line has said what the camera does) */
  push(o, by, dur) { this.lean = { o, by, until: this.S.time + dur }; }
  spot(on) {                                                        // what a line points at -> { o } or { x }
    const S = this.S, o = S.target(on); if (o) return { o }; if (typeof on === 'number' && Number.isFinite(on)) return { x: clamp(on, 0, 1) * S.W }; return null;
  }
  aimX(s) { return s.o ? s.o.x : s.x; }
  aimY(s, z) { const S = this.S, o = s.o, up = o ? (o.isFriend ? o.lift + o.tall * 0.6 : S.floor - (S.eyeY(o))) : 110 * S.U; return S.floor - Math.max(-20 * S.U, up) - 0.07 * S.H / z; }      // a little over their heads: words go there
  busiest() { const S = this.S, F = S.focus, c = S.cast; if (F.o && F.o.on && !F.o.spot) return { o: F.o }; return c.length ? { o: c[c.length - 1] } : { x: S.W / 2 }; }
  begin(c, D) {
    const S = this.S, m = c.move, on = this.spot(c.on), z0 = this.z, given = num(c.zoom, 0); this.lean = null; S.emit('camera', on ? this.aimX(on) : S.W / 2, { move: m });
    if (m === 'shake') { this.shakeT = this.shakeD = Math.max(0.25, D); return; }
    this.auto = false; this.follow = null; const M = this.move = { t0: c.t0, dur: Math.max(0.2, D), x0: this.x, y0: this.y, z0, z1: 1, s: on, snap: false };
    if (m === 'cut') { M.z1 = given || (on ? CAMERA.push : 1); M.snap = true; } else if (m === 'pull') { M.z1 = given || (on ? Math.max(1, z0 / 1.5) : 1); if (!on) M.s = { x: this.x }; } else if (m === 'wide') { M.z1 = 1; M.s = null; } else if (m === 'pan') M.z1 = given || Math.max(z0, 1.35); else if (m === 'follow') { M.z1 = given || Math.max(z0, 1.35); M.stay = true; M.dur = Math.min(M.dur, 0.8); } else M.z1 = given || Math.min(CAMERA.near, Math.max(CAMERA.push, z0 * 1.25));
    if (!M.s && m !== 'wide' && !(m === 'cut' && M.z1 <= 1)) M.s = this.busiest(); M.z1 = clamp(M.z1, 1, CAMERA.near);
  }
  step(dt) {
    const S = this.S, M = this.move, k = 1 - Math.exp(-dt * 2.2);
    if (M) {
      const u = M.snap ? 1 : clamp((S.time - M.t0) / M.dur, 0, 1), e = ease(ease(u) * 0.5 + u * 0.5), s = M.s; if (s && (!s.o || s.o.on)) { M.x1 = this.aimX(s); M.y1 = this.aimY(s, M.z1); } if (M.x1 == null) { M.x1 = S.W / 2; M.y1 = S.H / 2; }
      if (u < 1 || !M.done) { this.z = Math.exp(mix(Math.log(M.z0), Math.log(M.z1), e)); this.x = mix(M.x0, M.x1, e); this.y = mix(M.y0, M.y1, e); if (M.z1 === 1 && u >= 1) { this.x = S.W / 2; this.y = S.H / 2; } if (u >= 1) M.done = true; }
      else if (s && s.o && M.stay) { const third = S.W / this.z / 7, d = M.x1 - this.x, over = Math.abs(d) > third ? d - Math.sign(d) * third : 0; this.x += over * Math.min(1, dt * 7) + d * k * 0.35; this.y += (M.y1 - this.y) * k; }
      else if (s && s.o) { this.x += (M.x1 - this.x) * k * 0.5; this.y += (M.y1 - this.y) * k * 0.4; }      // it breathes with whoever it is on
      this.fit(); this.ax = this.x; this.az = this.z;
    } else {
      let lo = 1e9, hi = -1e9, up = 0; for (const f of S.cast) { if (f.task && f.lift > 50 * S.U) up = Math.max(up, f.lift + f.tall * 1.15); let x = f.x, m = f.motion; if (m && m.x1 != null) { lo = Math.min(lo, clamp(m.x1, 0, S.W)); hi = Math.max(hi, clamp(m.x1, 0, S.W)); } x = clamp(x, 0, S.W); lo = Math.min(lo, x); hi = Math.max(hi, x); } for (const p of S.things.list) if (p.on && !p.fly) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); }
      let z = 1, x = S.W / 2; if (hi >= lo) { z = clamp(S.W * 0.86 / (hi - lo + 300 * S.U), 1, 1.34); x = (lo + hi) / 2; } const L = this.lean; let q = 1.1; if (L) { if (S.time > L.until || !L.o.on) this.lean = null; else { z = Math.max(z, Math.min(z * L.by, S.W * 0.97 / Math.max(1, hi - lo + 170 * S.U))); x = mix(x, L.o.x, 0.6); q = 2.6; } }
      this.up += (up - this.up) * (1 - Math.exp(-dt * (up > this.up ? 7 : 1.5))); if (this.up > 1) { const most = S.H * 0.97 / (this.up + 90 * S.U); if (z > most) { z = Math.max(1, most); q = 5; } }      // whoever is up on something stays in the picture
      const e = 1 - Math.exp(-dt * q); this.az += (z - this.az) * e; this.ax += (x - this.ax) * e; this.z = this.az * (1.006 + 0.006 * Math.sin(S.time * 0.37)); this.x = this.ax + Math.sin(S.time * 0.23) * 5 * S.U; this.y = S.floor - 115 * S.U - 0.09 * S.H / this.z; this.y = Math.min(this.y, S.floor - this.up - 12 * S.U + S.H / this.z / 2); this.fit();
    }
    this.jolts *= Math.exp(-dt * 7); if (this.jolts < 0.01) this.jolts = 0; if (this.shakeT > 0) this.shakeT -= dt; this.apply();
  }
  fit() { const S = this.S; this.z = clamp(num(this.z, 1), 1, CAMERA.near * 1.2); const w = S.W / this.z / 2, h = S.H / this.z / 2; this.x = clamp(num(this.x, S.W / 2), w, S.W - w); this.y = clamp(num(this.y, S.H / 2), h, S.H - h); }
  /** what is seen: the shake is laid over it (and the view drawn in a hair, so that it has room to shake) */
  apply() {
    const S = this.S, t = num(S.time), q = this.shakeT > 0 ? 0.55 + 0.45 * this.shakeT / this.shakeD : 0, a = Math.max(q, this.jolts * 0.55), z = clamp(this.z + a * 0.03, 1, CAMERA.near * 1.2), W = num(S.W, 900), H = num(S.H, 1600), w = W / z / 2, h = H / z / 2, r = a * 15 * num(S.U, 1) / Math.sqrt(z);
    const c = this.cam; c.zoom = z; c.x = clamp(this.x + Math.sin(t * 71) * r, w, W - w); c.y = clamp(this.y + Math.sin(t * 83 + 1) * r, h, H - h);
  }
}
