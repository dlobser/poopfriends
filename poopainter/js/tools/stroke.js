// One pointer going across the sheet. Turns lumpy pointer events into a smooth path for this frame that
// tools can sample anywhere by arc length, so stuff comes out evenly however fast the hand moves.
//
// Raw samples -> short time-based low-pass (takes the jitter out, about 10 ms) -> quadratic curves
// through the midpoints (rounds the corners between widely spaced events of a fast stroke).
import { clamp, ease, lerp } from './util.js';
import { RATE_CAP, BURST } from './emit.js';

const MAXQ = 256, MAXP = 1024;

export class Stroke {
  constructor(id, tool, type, x, y, pressure, time) {
    this.id = id; this.tool = tool; this.type = type;
    this.downX = x; this.downY = y;
    /** raw pointer position: where the cursor is drawn */
    this.tx = x; this.ty = y;
    /** position the paint comes out of at the end of this frame */
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0; this.speed = 0;
    /** last real drag direction. moved = false until there has been one. */
    this.dirX = 1; this.dirY = 0; this.moved = false;
    this.pen = type === 'pen';
    this.pressure = this.pen ? pressure : 0.4;
    this.t = 0; this.steps = 0;
    /** world units travelled in this frame / so far. `along` also advances while stuff pours out in place. */
    this.len = 0; this.dist = 0; this.along = Math.random() * 400;
    this.tokens = BURST; this.whiffT = 0;
    this.loop = null; this.checked = false; this.data = null;
    /** for the cursor: how hard it is feeding 0..1, one-off jolts, and where the nozzle has wandered */
    this.feed = 0; this.kick = 0; this.nozX = 0; this.nozY = 0;
    this.mouth = null;

    this.fx = x; this.fy = y; this.fp = this.pressure;  // low-passed
    this.rp = pressure;                                  // last raw pressure
    this.lastT = time;
    this.q = new Float64Array(MAXQ * 4); this.qn = 0;
    this.path = new Float32Array(MAXP * 4); this.pn = 0; // x, y, pressure, cumulative length
    this.sx = x; this.sy = y; this.sp = this.pressure;   // result of sample()
  }

  /** queue a raw sample (time in ms) */
  add(x, y, pressure, time) {
    this.tx = x; this.ty = y; this.rp = pressure;
    let n = this.qn;
    if (n === MAXQ) n = MAXQ - 1; // hopelessly behind: keep the newest
    const k = n * 4, q = this.q;
    q[k] = x; q[k + 1] = y; q[k + 2] = pressure; q[k + 3] = time;
    this.qn = n + 1;
  }

  _point(x, y, p) {
    if (this.pn >= MAXP) return;
    const k = this.pn * 4, a = this.path;
    const l = this.pn ? a[k - 1] + Math.hypot(x - a[k - 4], y - a[k - 3]) : 0;
    a[k] = x; a[k + 1] = y; a[k + 2] = p; a[k + 3] = l;
    this.pn++;
  }

  /** curve from the current end to the midpoint of (last filtered, new filtered) */
  _curve(nx, ny, np) {
    const x0 = this.x, y0 = this.y, cx = this.fx, cy = this.fy, p0 = this.pressure;
    const mx = (cx + nx) / 2, my = (cy + ny) / 2;
    const len = Math.hypot(cx - x0, cy - y0) + Math.hypot(mx - cx, my - cy);
    const steps = clamp(Math.ceil(len / 7), 1, 24);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t;
      this._point(u * u * x0 + 2 * u * t * cx + t * t * mx, u * u * y0 + 2 * u * t * cy + t * t * my, lerp(p0, np, t));
    }
    this.x = mx; this.y = my; this.fx = nx; this.fy = ny; this.pressure = np;
  }

  _filter(x, y, p, dt) {
    const k = ease(dt, 0.009);
    this.fp += (this._press(p) - this.fp) * ease(dt, 0.05);
    this._curve(lerp(this.fx, x, k), lerp(this.fy, y, k), this.fp);
  }

  /** Devices without real pressure get it from speed: lean in when slow, skim when fast. */
  _press(p) {
    if (this.pen) return clamp(p, 0.02, 1);
    const fast = clamp(this.speed / 2600, 0, 1);
    return 0.58 - 0.24 * fast;
  }

  /** consume the queue: afterwards path/len/speed/direction describe this frame */
  advance(dt, finish = false) {
    const x0 = this.x, y0 = this.y;
    this.pn = 0;
    this._point(x0, y0, this.pressure);
    if (this.qn) {
      for (let i = 0; i < this.qn; i++) {
        const k = i * 4, q = this.q;
        const d = clamp((q[k + 3] - this.lastT) / 1000 || dt / this.qn, 0.001, 0.05);
        this.lastT = q[k + 3] || this.lastT;
        this._filter(q[k], q[k + 1], q[k + 2], d);
      }
      this.qn = 0;
    } else if (Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y) > 0.05) {
      this._filter(this.tx, this.ty, this.rp, dt); // hand stopped: let the paint catch up with it
    } else {
      this.fp += (this._press(this.rp) - this.fp) * ease(dt, 0.05);
      this.pressure = this.fp;
    }
    if (finish) { this._curve(this.tx, this.ty, this.fp); this._curve(this.tx, this.ty, this.fp); }

    this.len = this.path[this.pn * 4 - 1];
    this.dist += this.len; this.along += this.len;
    const e = ease(dt, 0.04), ivx = (this.x - x0) / dt, ivy = (this.y - y0) / dt;
    if (!finish) {
      this.vx += (ivx - this.vx) * e; this.vy += (ivy - this.vy) * e;
      this.vx = clamp(this.vx, -6000, 6000); this.vy = clamp(this.vy, -6000, 6000);
      this.speed = Math.hypot(this.vx, this.vy);
    }
    if (this.speed > 40 && this.dist > 3) {
      // turn toward the motion instead of snapping, or a shaky hand makes the jet flicker
      const k = this.moved ? ease(dt, 0.05) : 1;
      let dx = lerp(this.dirX, this.vx / this.speed, k), dy = lerp(this.dirY, this.vy / this.speed, k);
      const l = Math.hypot(dx, dy);
      if (l < 0.05) { dx = this.vx / this.speed; dy = this.vy / this.speed; } else { dx /= l; dy /= l; }
      this.dirX = dx; this.dirY = dy; this.moved = true;
    }
    this.t += dt; this.steps++;
    this.tokens = Math.min(BURST, this.tokens + RATE_CAP * dt);
  }

  /** position and pressure at fraction u (0..1) of this frame's path -> sx, sy, sp */
  sample(u) {
    const a = this.path, n = this.pn;
    if (n < 2 || this.len < 1e-4) { this.sx = this.x; this.sy = this.y; this.sp = this.pressure; return; }
    const want = clamp(u, 0, 1) * this.len;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m * 4 + 3] <= want) lo = m; else hi = m; }
    const i = lo * 4, j = hi * 4, span = a[j + 3] - a[i + 3];
    const t = span > 1e-6 ? (want - a[i + 3]) / span : 1;
    this.sx = lerp(a[i], a[j], t); this.sy = lerp(a[i + 1], a[j + 1], t); this.sp = lerp(a[i + 2], a[j + 2], t);
  }
}
