// The camera: follows you with a little lead, softly, and stops at the edges of the area. What the UI covers (inset, sheet units) does not count as picture.
import { VIEW, AREAS } from '../core/catalog.js';
import { Spring, clamp, num } from './parts.js';

const TOP = 200, ROOF = 180, UPRIGHT = 0.85, LEAD = 130;      // TOP: how much of the far wall it may show above the ground; ROOF: the same indoors, where it pulls back until the whole depth of the room shows
const hold = (v, half, lo, hi) => (hi - lo <= half * 2 ? (lo + hi) / 2 : clamp(v, lo + half, hi - half));

export class Camera {
  constructor(C) { this.C = C; this.cam = { x: 0, y: 0, zoom: 1 }; this.shake = { x: 0, y: 0 }; this.inset = { left: 0, top: 0, right: 0, bottom: 0 }; this.x = new Spring(); this.y = new Spring(); this.lx = new Spring(); this.ly = new Spring(); this.trauma = 0; this.fresh = true; this.view = { x0: 0, y0: 0, x1: 0, y1: 0 }; }
  jolt(k) { this.trauma = Math.min(1, Math.max(this.trauma, k)); }
  step(dt) {
    const C = this.C, A = C.arena, you = C.you, I = this.inset, upright = VIEW.h > VIEW.w, inside = !!(AREAS[C.game.area] || {}).indoors, top = inside ? ROOF : TOP, c = this.cam;
    let zoom = upright ? UPRIGHT : 1; if (inside) zoom = clamp((VIEW.h - I.top - I.bottom) / (A.h + ROOF), 0.6, zoom);
    const hw = Math.max(100, VIEW.w - I.left - I.right) / zoom / 2, hh = Math.max(100, VIEW.h - I.top - I.bottom) / zoom / 2, go = you.moving ? LEAD : 0;
    if (this.fresh) { this.lx.set(0); this.ly.set(0); } else { this.lx.step(go * you.dx, 2.2, dt); this.ly.step(go * you.dy * 0.8, 2.2, dt); }
    const x = hold(you.x + this.lx.x, hw, 0, A.w), y = hold(you.y - 40 + this.ly.x - (upright ? hh * 0.12 : 0), hh, -top, A.h);
    if (this.fresh) { this.x.set(x); this.y.set(y); this.fresh = false; } else { this.x.step(x, 4.5, dt); this.y.step(y, 4.5, dt); }
    this.x.x = clamp(this.x.x, you.x + 60 - hw, you.x - 60 + hw); this.y.x = clamp(this.y.x, you.y + 20 - hh, you.y - 110 + hh);      // whatever the springs do, you are in the picture
    c.zoom = zoom; c.x = num(this.x.x) + (I.right - I.left) / 2 / zoom; c.y = num(this.y.x) + (I.bottom - I.top) / 2 / zoom;
    this.trauma = Math.max(0, this.trauma - dt * 1.7); const s = this.trauma * this.trauma * 12, t = C.time; this.shake.x = s * (Math.sin(t * 61) + 0.5 * Math.sin(t * 97 + 1)); this.shake.y = s * (Math.sin(t * 71 + 2) + 0.5 * Math.sin(t * 89));
    const v = this.view, vw = VIEW.w / zoom / 2 + 20, vh = VIEW.h / zoom / 2 + 20; v.x0 = c.x - vw; v.x1 = c.x + vw; v.y0 = c.y - vh; v.y1 = c.y + vh;
  }
}
