// One camera for each poop. It rides the MIDDLE LINE of the pipe, not the poop (so a waggle is something the poop does on the screen, not something the world does), and turns
// with the average direction of the pipe over the next second or so, through a spring. The angle is unwrapped, so a full loop turns the world once round and never back.
import { TUNE } from '../core/catalog.js';
import { Spring, HALF, TAU, clamp, ease, num } from './util.js';
import { zoomFor, speedOf } from './layout.js';

// STEADY (the owner, 2026-12-29: "round the bend rotating camera makes it too hard"): by default the camera no longer turns. The world stays the way up it is (drains run down it
// about 70% of the time, sideways 26%, up 4%), and the camera only slides, so that there is more of the picture AHEAD of the poop than behind it. The old turning camera is kept
// (cam.steady = false, a setting) for whoever liked it.
const FROM = 0.0, TO = 0.95, N = 12, TURN = 7.5, KEEP = 0.3, LEAD = 2.6;      // the stretch of pipe it looks at (seconds ahead), samples in it, the spring, how much of the poop's own way across the pipe it follows

export const MOUTH = 0.2, endZoom = (V) => clamp(V.h / 700, V.w / 900, 1.5);      // the end scene: how far down the view the outfall's mouth is, and how close

export class Camera {
  constructor(path) { this.path = path; this.out = { x: 0, y: 0, rot: 0, zoom: 1 }; this.dim = 0; this.rot = new Spring(); this.zoom = new Spring(1); this.jx = new Spring(); this.jy = new Spring(); this.side = new Spring(); this.fast = new Spring(TUNE.speed); this.base = 0; this.first = true; this.pt = { x: 0, y: 0, tx: 0, ty: 1, w: 60 }; this.lx = this.ly = 0; this.end = 0; this.steady = true; this.dx = new Spring(0); this.dy = new Spring(1); }
  /** Everything where it would come to rest (the start; a new shape of sheet; a warp). */
  settle() { this.first = true; }
  step(dt, q, view, bowl, time, end) {
    const P = this.path, inBowl = q.state === 'bowl', id = inBowl ? 0 : q.seg | 0, i = inBowl ? 0 : num(q.i), pt = P.point(id, i, this.pt), v = speedOf(inBowl ? 0 : q.zone);
    const speed = this.fast.step(inBowl ? v : Math.max(v, num(q.v, v)), 3, dt), side = inBowl ? 0 : clamp(num(q.x) - pt.x, -200, 200) * pt.ty - clamp(num(q.y) - pt.y, -200, 200) * pt.tx;
    // a jump (put back after a hit; the other arm of a fork): the camera slides over to the new place instead of jumping with it
    if (!this.first) { const dx = pt.x - this.lx, dy = pt.y - this.ly, d = Math.hypot(dx, dy), step = num(q.v) * dt * 1.6 + 5; if (d > 700) this.first = true; else if (d > step) { this.jx.x -= dx * (1 - step / d); this.jy.x -= dy * (1 - step / d); } }
    this.lx = pt.x; this.ly = pt.y;
    const th = P.ang(id, i); this.base = this.first ? th : th + TAU * Math.round((this.base - th) / TAU); const turn = this.base - th;
    const doubt = P.doubt(id, i, num(q.x), num(q.y)), other = P.sib[id]; let sum = 0;
    for (let k = 0; k < N; k++) {
      const u = speed * (FROM + (TO - FROM) * (k + 0.5) / N), a = P.ahead(id, i, u);
      if (doubt > 0.001) { const b = P.ahead(other, i * P.segs[id].ds / P.segs[other].ds, u); sum += a + (b - a - TAU * Math.round((b - a) / TAU)) * doubt; } else sum += a;
    }
    const avg = sum / N + turn, ax = Math.cos(avg), ay = Math.sin(avg), steady = this.steady; let goal = steady ? 0 : HALF - avg, want = zoomFor(view, v) * (1 - 0.14 * clamp((speed / v - 1) * 2, 0, 1));
    const lead = view.y + view.h / 2 - view.ay, leadX = Math.min(lead, view.w * 0.28);
    if (steady && !this.first) {      // a pipe running across a narrow view has less picture ahead of it than one running down: stand back a little there
      const X = view.w / 2 + leadX, Y = view.h / 2 + lead, far = 1 / Math.max(Math.abs(this.dx.x) / X, Math.abs(this.dy.x) / Y, 1e-6); want *= clamp(far / Y, 0.72, 1);
    }
    if (this.first) { this.rot.set(goal); this.zoom.set(want); this.jx.set(0); this.jy.set(0); this.side.set(side); this.dx.set(ax); this.dy.set(ay); this.first = false; }
    const o = this.out, s = this.side.step(side * KEEP, 6, dt); this.rot.step(goal, TURN, dt); this.zoom.step(want, 2, dt); this.jx.step(0, 6, dt); this.jy.step(0, 6, dt);
    o.x = pt.x + this.jx.x + pt.ty * s; o.y = pt.y + this.jy.x - pt.tx * s; o.rot = this.rot.x; o.zoom = this.zoom.x;
    this.dx.step(ax, LEAD, dt); this.dy.step(ay, LEAD, dt);
    if (steady) {      // the poop sits a fifth of the view back from the middle, on the side it is coming from: heading down it is where the turning camera had it
      o.x += leadX * this.dx.x / o.zoom; o.y += lead * (this.dy.x - 1) / o.zoom;
    }
    if (time < 0.3 && bowl) {      // the count: the whole bowl; then down through the hole with them
      const b = 1 - ease((time + 0.8) / 1.0), z = Math.min(view.w / (780 * bowl.k), view.h / (920 * bowl.k)), up = (view.y + view.h / 2 - view.ay) / z;
      const bx = steady ? 0 : bowl.dx, by = steady ? 1 : bowl.dy; o.x += (bowl.cx - bx * up - o.x) * b; o.y += (bowl.cy - by * up - o.y) * b; o.zoom += (z - o.zoom) * b;
    }
    if (end) {      // out in the open: the mouth of the pipe near the top, the water below it
      this.end = Math.min(1, this.end + dt / 0.9); const e = ease(this.end), z = endZoom(view), r = steady ? 0 : HALF - end.a, up = (view.y + view.h * MOUTH - view.ay) / z;
      o.x += (end.x - Math.cos(end.a) * up - o.x) * e; o.y += (end.y - Math.sin(end.a) * up - o.y) * e; o.zoom += (z - o.zoom) * e; o.rot += (r + TAU * Math.round((o.rot - r) / TAU) - o.rot) * e;
    }
    return o;
  }
}
