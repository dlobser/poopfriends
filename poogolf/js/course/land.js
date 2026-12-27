// The land of a hole, laid down from left to right like a tape: flats, slopes, cliffs, ponds. Heights are relative until settle().
const r1 = (n) => Math.round(n * 10) / 10;

export class Land {
  /** style: how open ground looks in this place (see open). rand: dice. */
  constructor(style = 'plain', rand = () => 0) { this.style = style; this.rand = rand; this.tall = 1;      // tall: every rise and fall is multiplied by it, to fit a hole into the height there is
    this.x = 0; this.y = 0; this.pts = [[0, 0]]; this.ponds = []; this.flats = []; this.spots = []; this.top = 0; this.low = 0; this.H = 0; }
  to(x, y) { this.pts.push([x, y]); this.x = x; this.y = y; if (y < this.top) this.top = y; if (y > this.low) this.low = y; return this; }
  /** Something up to h high will stand or hang here: keep that much of the sheet above it. */
  need(h) { this.top = Math.min(this.top, this.y - h); return this; }
  /** Level ground. use: false keeps small things (creatures, snacks) off it. */
  flat(w, use = true) { const x0 = this.x; this.to(x0 + w, this.y); if (use) this.flats.push({ x0, x1: this.x, y: this.y }); return this; }
  /** Open ground nothing has to stand on, the way this place has it: rolling in the garden, stepped in the bathroom, level in the kitchen
   *  (where things get left lying about), with a gutter in it in the sewer. It ends at the height it began. */
  open(w) {
    const r = this.rand;
    if (w < 300 || this.style === 'plain') return this.flat(w);
    if (this.style === 'garden') { const k = Math.max(1, Math.round(w / 420)); this.flat(50); this.hills(w - 100, Array.from({ length: k }, () => (r(0, 1) < 0.35 ? -1 : 1) * r(26, 74))); return this.flat(50); }
    if (this.style === 'bathroom') { const h = (r(0, 1) < 0.65 ? -1 : 1) * r(56, 100), a = w * r(0.25, 0.4), b = w * r(0.25, 0.4); this.flat(a); this.cliff(h); this.flat(b); this.cliff(-h); return this.flat(w - a - b - 20); }
    if (this.style === 'sewer') { const g = Math.min(230, w * 0.45), a = (w - g) * r(0.3, 0.7); this.flat(a); this.to(this.x + 10, this.y + 34); this.pond(g - 20, 70); this.to(this.x + 10, this.y - 34); return this.flat(w - g - a); }
    this.spots.push([this.x + 60, this.x + w - 60]); return this.flat(w);
  }
  /** A smooth slope: dy > 0 goes down. */
  slope(w, dy) {
    dy *= this.tall;
    const x0 = this.x, y0 = this.y, n = Math.max(4, Math.round(w / 26));
    for (let i = 1; i <= n; i++) { const u = i / n; this.to(x0 + w * u, y0 + dy * (0.35 * u + 0.65 * u * u * (3 - 2 * u))); }
    return this;
  }
  /** A straight one. */
  ramp(w, dy) { return this.to(this.x + w, this.y + dy * this.tall); }
  /** A step in the ground (dy < 0: up). A high one has a steep heap at its foot, so that no poo comes to rest right against the wall:
   *  from there hardly any stroke would clear it. */
  cliff(dy) {
    dy *= this.tall;
    const h = Math.abs(dy), foot = h > 70 ? Math.min(100, h * 0.45) : 0, run = foot * 1.12, wall = Math.sign(dy) * (h - foot), lean = Math.max(10, h * 0.07);
    if (dy < 0) { if (foot) this.to(this.x + run, this.y - foot); this.to(this.x + lean, this.y + wall); } else { this.to(this.x + lean, this.y + wall); if (foot) this.to(this.x + run, this.y + foot); }
    return this;
  }
  /** k humps (amp > 0) or dips (amp < 0) that begin and end at this height. */
  hills(w, amps) {
    const x0 = this.x, y0 = this.y, k = amps.length, n = Math.round(w / 24);
    for (let i = 1; i <= n; i++) { const u = i / n * k, j = Math.min(k - 1, Math.floor(u)), s = Math.sin((u - j) * Math.PI); this.to(x0 + w * i / n, y0 - amps[j] * this.tall * s * s); }
    return this;
  }
  /** Water w wide with its surface just under this height. bank2: the far bank ends this much higher (negative) or lower. */
  pond(w, depth, rise = 0) {
    const x0 = this.x, y0 = this.y, y1 = y0 + rise, s = Math.max(y0, y1) + 16, d = Math.max(y0, y1) + depth, n = Math.max(3, Math.round(w / 130));
    this.to(x0 + 14 + (s - y0) * 0.35, s + 12);
    const a = this.x + 26, b = x0 + w - 14 - (s - y1) * 0.35;
    for (let i = 0; i <= n; i++) { const u = i / n; this.to(a + (b - 26 - a) * u, s + (d - s) * (0.62 + 0.38 * Math.sin(u * Math.PI)) + (i % 2 ? 7 : 0)); }
    this.to(b, s + 12); this.to(x0 + w, y1);
    this.ponds.push({ x0, x1: x0 + w, y: s });
    return this;
  }
  /** A square recess for something w wide and h deep to be let into the ground. Gives back the x of its middle and the y of its bottom. */
  recess(w, h) {
    const x0 = this.x, y = this.y, g = 7;
    this.to(x0 + 1, y); this.to(x0 + 2, y + h); this.to(x0 + w + g * 2 - 2, y + h); this.to(x0 + w + g * 2 - 1, y); this.to(x0 + w + g * 2, y);
    return { x: x0 + w / 2 + g, base: y + h };
  }
  /** Fix the heights: the lowest dirt `floor` above the bottom of a hole as low as it can be. Gives back dy, what was added to every y. */
  settle(min, max, floor = 170) {
    this.H = Math.max(min, Math.ceil((this.low - this.top + floor) / 10) * 10);
    const dy = this.H - floor - this.low;
    this.pts = this.pts.map(([x, y]) => [r1(x), r1(y + dy)]);
    // the pond's ends: where the banks go under
    for (const p of this.ponds) {
      p.y = r1(p.y + dy);
      let a = null, b = null;
      for (let i = 1; i < this.pts.length; i++) {
        const [xa, ya] = this.pts[i - 1], [xb, yb] = this.pts[i]; if (xb < p.x0 - 0.2 || xa > p.x1 + 0.2 || xa === xb) continue;
        if ((ya <= p.y) !== (yb <= p.y)) { const x = xa + (xb - xa) * (p.y - ya) / (yb - ya); if (a === null) a = x; b = x; }
      }
      p.x0 = r1(a); p.x1 = r1(b);
      p.depth = 0; for (const [x, y] of this.pts) if (x > p.x0 && x < p.x1) p.depth = Math.max(p.depth, r1(y - p.y));
    }
    for (const f of this.flats) f.y = r1(f.y + dy);
    this.x = Math.round(this.x); this.pts[this.pts.length - 1][0] = this.x;
    this.fits = this.H <= max;
    return dy;
  }
}
