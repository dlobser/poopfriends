// The camera. One friend: follows with a little lead, softly. Two: holds both with room around them. It would rather not show what is beyond the floor
// (a little at the sides, more at the top, where the far wall is) and never shows more than ARENA.edge of it. C.headroom (stage.headroom, sheet units, set by
// the HUD): how far down the HUD reaches. Nobody's head goes higher than that: near the top wall the camera looks further up instead.
import { VIEW, ARENA } from '../core/catalog.js';
import { Spring, clamp, num, mix } from './parts.js';

const SIDE = 70, TOP = 220, BOTTOM = 80, HEAD = 110;      // HEAD: a friend's head, and a little air, above their feet
const hold = (v, half, lo, hi) => (hi - lo <= half * 2 ? (lo + hi) / 2 : clamp(v, lo + half, hi - half));

export class Camera {
  constructor(C) { this.C = C; this.cam = { x: 0, y: 0, zoom: 1 }; this.shake = { x: 0, y: 0 }; this.x = new Spring(); this.y = new Spring(); this.z = new Spring(1); this.lx = new Spring(); this.ly = new Spring(); this.trauma = 0; this.punch = 0; this.fresh = true; this.view = { x0: 0, y0: 0, x1: 0, y1: 0 }; }
  jolt(k) { this.trauma = Math.min(1, Math.max(this.trauma, k)); }
  /** the furthest it pulls back: the whole width of the floor and a little over */
  widest() { const A = this.C.arena; return clamp(VIEW.w / (A.w + 2 * SIDE + 40), 0.5, 1); }
  step(dt) {
    const C = this.C, A = C.arena, F = C.friends, W = VIEW.w, H = VIEW.h, top = clamp(num(C.headroom), 0, H * 0.3), upright = H > W, scene = C.scene, n = F.length;
    let x = A.w / 2, y = A.h / 2, z = 1, wp = 4.5, most = 9;
    if (n) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const f = F[i]; x0 = Math.min(x0, f.x); x1 = Math.max(x1, f.x); y0 = Math.min(y0, f.y); y1 = Math.max(y1, f.y); }
      x = (x0 + x1) / 2; y = (y0 + y1) / 2 - 34; if (n > 1) most = Math.max(0.5, Math.min(W / (x1 - x0 + 90), (H - top) / (y1 - y0 + 150)) / (1 + this.punch));      // however fast they part
      if (n === 1) {
        const f = F[0], go = f.moving && scene === 'wave' ? 1 : 0, u = W / 1600; this.lx.step(go * f.dx * (upright ? 110 : 150 * u), 2.2, dt); this.ly.step(go * f.dy * (upright ? 130 : 100), 2.2, dt);
        x += this.lx.x; y += this.ly.x; if (upright) y -= H * 0.05;
      } else z = Math.min(1, Math.max(W / (x1 - x0 + (upright ? 400 : 620)), this.widest()), Math.max((H - top * 0.5) / (y1 - y0 + (upright ? 520 : 460)), upright ? this.widest() : clamp((H - top) / (A.h + 110), 0.5, 1)));      // lying down, one at the top wall and one at the bottom need a little more than the width does
      const b = C.boss; if (b && scene === 'wave') { z = Math.min(z, n > 1 ? 0.82 : 0.88); const dx = b.x - (x0 + x1) / 2, dy = b.y - (y0 + y1) / 2, k = Math.min(0.3, (n > 1 ? 110 : 150) / (Math.hypot(dx, dy) || 1)); x += dx * k; y += dy * k; }      // a boss: a little further back, and leaning its way
      if (scene === 'break') z = Math.min(z * 1.12, 1.12); else if (scene === 'end') z = Math.min(z * (C.lost ? 1.18 : 1.06), 1.2);
      if (C.exit) { const e = C.exit; x = mix(x, e.x, n === 1 ? 0.6 : 0.3); y = mix(y, e.y - 60, n === 1 ? 0.6 : 0.3); wp = 3; }      // a boss going to pieces is worth a look
    }
    if (this.fresh) this.z.set(z); else this.z.step(z, z < this.z.x ? 5 : 1.7, dt); if (this.z.x > most) this.z.x = most;
    this.punch *= Math.exp(-dt * 6); if (this.punch < 0.001) this.punch = 0; const zoom = this.z.x * (1 + this.punch), hw = W / zoom / 2, hh = H / zoom / 2;
    x = hold(x, hw, -SIDE, A.w + SIDE); y = hold(y, hh, -Math.max(TOP, top / zoom + HEAD), A.h + BOTTOM);
    if (this.fresh) { this.x.set(x); this.y.set(y); this.fresh = false; } else { const w = n > 1 ? 5 : wp; this.x.step(x, w, dt); this.y.step(y, w, dt); }
    // whatever the springs do, a friend is never out of the picture and the camera never out of the surround (unless the picture is wider than all of it)
    let lo = -1e9, hi = 1e9; for (let i = 0; i < n; i++) { const f = F[i]; if (f.away > 0) continue; const m = Math.min(70, hw * 0.3); this.x.x = clamp(this.x.x, f.x + m - hw, f.x - m + hw); lo = Math.max(lo, f.y + m * 0.6 - hh); hi = Math.min(hi, f.y - HEAD - top / zoom + hh); }
    if (hi > -1e9 && lo > -1e9) this.y.x = lo < hi ? clamp(this.y.x, lo, hi) : lo;      // (too far apart for both: feet first, and the HUD fades)
    this.x.x = hold(this.x.x, hw, -ARENA.edge, A.w + ARENA.edge); this.y.x = hold(this.y.x, hh, -ARENA.edge, A.h + ARENA.edge);
    const c = this.cam; c.x = num(this.x.x); c.y = num(this.y.x); c.zoom = clamp(num(zoom, 1), 0.3, 2);
    this.trauma = Math.max(0, this.trauma - dt * 1.7); const s = this.trauma * this.trauma * 17 / Math.sqrt(c.zoom), t = C.time; this.shake.x = s * (Math.sin(t * 61) + 0.5 * Math.sin(t * 97 + 1)) * 0.67; this.shake.y = s * (Math.sin(t * 71 + 2) + 0.5 * Math.sin(t * 89)) * 0.67;
    this.look();
  }
  look() { const c = this.cam, v = this.view, hw = VIEW.w / c.zoom / 2 + 24, hh = VIEW.h / c.zoom / 2 + 24; v.x0 = c.x - hw; v.x1 = c.x + hw; v.y0 = c.y - hh; v.y1 = c.y + hh; }
}
