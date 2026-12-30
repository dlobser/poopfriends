// How one of the game's own animals gets about. It walks with the same eight-way stick a person has, and it is as untidy with it as a person: late to
// change direction, a little past the place, a stop half way for no reason, a tap to turn round. The computer player walks with this too.
import { TUNE as T } from '../core/catalog.js';
import { findPath, clear } from './path.js';
const EIGHTH = Math.PI / 4, off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class Brain {
  constructor(r, room, id) {
    this.r = r; this.room = room; this.id = id; this.path = []; this.i = 0; this.dir = -1; this.next = -1; this.nextT = 0; this.tick = 0; this.stop = 20; this.slack = 0.6; this.pause = 0; this.lastD = 1e9; this.bias = 0; this.gx = 0; this.gy = 0;
    this.mode = 'stay'; this.left = r.range(0.2, 5); this.tap = 0; this.fidgetLeft = -1; this.after = 0; this.chkT = 0; this.cx = 0; this.cy = 0; this.jams = 0; this.side = 0; this.flee = 0; this.fx = 0; this.fy = 0; this.order = false; this.rest = 0;
    // Nobody is the same in how he goes about it, so that whatever habits a player has, somebody in the crowd has them too (dev/tell-test.mjs)
    this.lazy = r.range(0.5, 1.9);        // how long he stands about
    this.brief = r.range(0, 0.36);      // how many of his stops are short ones
    this.sloppy = r.range(0.37, 0.85);    // how far off course before he corrects
    this.slow = r.range(0.9, 1.9);        // how quick his hand is
    this.far = r.range(0.32, 1.05);       // how far he goes
    this.likes = r.range(0.02, 0.5);      // chairs, the cooler, the board
    this.halts = Math.max(0, r.range(-0.03, 0.12)); this.taps = Math.max(0, r.range(-0.05, 0.16)); this.dodgy = r.range(0, 0.35);
  }
  /** off to (x, y). rest: how long to stay there (0: think of something) */
  go(b, x, y, { stop = 0, rest = 0, order = false } = {}) {
    if (!findPath(this.room.grid, b.x, b.y, x, y, this.path)) return false; const r = this.r;
    this.mode = 'go'; this.i = 0; this.gx = x; this.gy = y; this.rest = rest; this.order = order; this.stop = stop || r.range(8, 30); this.slack = this.sloppy + r.range(-0.05, 0.05); this.tick = 0; this.lastD = 1e9; this.chkT = 0; this.cx = b.x; this.cy = b.y; this.jams = 0; this.side = 0; this.pause = 0; this.bias = r.range(-1, 1) * this.dodgy; return true;
  }
  stay(t) { this.mode = 'stay'; this.left = t; this.order = false; this.fidgetLeft = -1; this.next = -1; this.dir = -1; }
  /** has a reason to be off soon */
  hurry(t) { if (this.mode === 'stay') this.left = Math.min(this.left, t); }
  idleTime(b) { const r = this.r, u = r(), k = this.lazy; if (b.seat) return r.range(3, 15) * k; return u < this.brief ? r.range(0.25, 1.3) : u < 0.8 ? r.range(1.4, 5) * k : r.range(4.5, 9) * k; }
  /** a cloud has shown at (x, y) */
  smell(b, c) {
    const d = Math.hypot(b.x - c.x, b.y - c.y); if (d > (c.big ? T.bigSmell : T.smell) || this.order || this.mode !== 'stay') return;
    if (this.r() < (b.seat ? 0.3 : 0.66)) { this.flee = this.r.range(0.5, 1.9); this.fx = c.x; this.fy = c.y; }
  }
  /** somewhere to go */
  pick(b, B) {
    const r = this.r, R = this.room, must = b.idle > T.fidget - 1.5, u = must ? 0.25 + 0.75 * r() : r();
    for (let n = 0; n < 12; n++) {
      if (u < 0.18 && n < 6) { const a = r() * 6.283, d = r.range(45, 125); if (this.try(b, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 40)) return true; }
      else if (u < 0.18 + this.likes && n < 6) { const s = R.spots[r.int(R.spots.length)]; if (s.by < 0 && this.try(b, s.ax, s.ay, 70, r.range(6, 18))) return true; }
      else if (u < 0.3 + this.likes && n < 6) {      // over to somebody, to stand by them
        const o = B[r.int(B.length)]; if (o === b || o.gone || o.huff) continue; const a = Math.atan2(b.y - o.y, b.x - o.x) + r.range(-0.9, 0.9), d = r.range(54, 92); if (this.try(b, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, 70, r.range(8, 22))) return true;
      } else {
        const d = (80 + 400 * r() * r() + 240 * r()) * this.far, a = r() * 6.283; if (this.try(b, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 60)) return true;
      }
    }
    return this.try(b, r.range(R.x0 + 60, R.x1 - 60), r.range(R.y0 + 60, R.y1 - 40), 0);
  }
  try(b, x, y, least, stop = 0) {
    const R = this.room; if (x < R.x0 + 28 || x > R.x1 - 28 || y < R.y0 + 28 || y > R.y1 - 28 || Math.hypot(x - b.x, y - b.y) < least) return false;
    for (const t of R.things) if (t.solid && Math.abs(x - t.x) < t.w / 2 + 24 && Math.abs(y - t.y) < t.d / 2 + 24) return false;
    return this.go(b, x, y, { stop });
  }
  /** -> the direction to hold now, or -1 */
  think(b, B, dt) {
    const r = this.r;
    if (this.flee > 0) { this.flee -= dt; if (this.flee <= 0 && this.mode === 'stay') { const a = Math.atan2(b.y - this.fy, b.x - this.fx) + r.range(-0.8, 0.8), d = r.range(90, 260); if (!this.try(b, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 40)) this.pick(b, B); } }
    if (this.mode === 'stay') {
      this.left -= dt; if (b.fidget > 0 && this.fidgetLeft < 0) this.fidgetLeft = r.range(0.25, T.fidgetMost - 0.9); if (this.fidgetLeft >= 0) this.left = Math.min(this.left, this.fidgetLeft); if (this.fidgetLeft >= 0) this.fidgetLeft -= dt;
      if (this.left <= 0) { if (!this.pick(b, B)) this.left = 0.3; return -1; }
      if (this.tap > 0) { this.tap -= dt; return this.dir; }
      if (!b.seat && b.spot < 0 && b.still > 0.3 && r() < this.taps * dt) { this.dir = r.int(8); this.tap = r.range(0.03, 0.13); return this.dir; }
      return -1;
    }
    // on the way
    if (this.pause > 0) { this.pause -= dt; if (this.pause <= 0 && !this.order && r() < 0.3) this.pick(b, B); return -1; }
    if (this.side > 0) { this.side -= dt; if (this.side <= 0) { if (!findPath(this.room.grid, b.x, b.y, this.gx, this.gy, this.path)) { this.stay(1); return -1; } this.i = 0; this.lastD = 1e9; } return this.dir; }
    const P = this.path; let x = P[this.i], y = P[this.i + 1], d = Math.hypot(x - b.x, y - b.y), last = this.i >= P.length - 2;
    while (!last && (d < 26 || clear(this.room.grid, b.x, b.y, P[this.i + 2], P[this.i + 3]))) { this.i += 2; x = P[this.i]; y = P[this.i + 1]; d = Math.hypot(x - b.x, y - b.y); last = this.i >= P.length - 2; this.lastD = 1e9; }
    if (last && (d < this.stop || (d < 60 && d > this.lastD + 3))) { const rest = this.rest; this.stay(rest || this.idleTime(b)); this.after = 1; return -1; }
    this.lastD = Math.min(this.lastD, d);
    this.chkT += dt; if (this.chkT > 0.7) {      // something is in the way
      if (Math.hypot(b.x - this.cx, b.y - this.cy) < 24) { this.jams++; if (this.jams > 3 || (last && d < 75 && !this.order)) { this.stay(this.idleTime(b) * 0.5); return -1; } this.dir = ((this.dir < 0 ? r.int(8) : this.dir) + (r() < 0.5 ? 2 : 6)) % 8; this.side = r.range(0.22, 0.5); this.chkT = 0; return this.dir; }
      this.chkT = 0; this.cx = b.x; this.cy = b.y;
    }
    if (r() < this.halts * dt && !this.order) { this.pause = r.range(0.15, 1.1); this.dir = -1; this.chkT = 0; this.cx = -1e4; return -1; }
    if (this.nextT > 0) { this.nextT -= dt; if (this.nextT <= 0) this.dir = this.next; return this.dir; }
    this.tick -= dt; if (this.tick <= 0) {
      this.tick = r.range(0.08, 0.2) * this.slow; const a = Math.atan2(y - b.y, x - b.x) + (d > 70 ? this.bias : 0), o = (Math.round(a / EIGHTH) + 8) % 8;
      if (this.dir < 0) this.dir = o;
      else if (o !== this.dir && off(a, this.dir * EIGHTH) > this.slack) {      // two keys never change over at the same moment: for an instant it is the way between
        const t = (o - this.dir + 8) % 8; if (t === 2 || t === 6) { this.next = o; this.nextT = r.range(0.03, 0.12); this.dir = (this.dir + (t === 2 ? 1 : 7)) % 8; } else this.dir = o;
      }
    }
    return this.dir;
  }
}
