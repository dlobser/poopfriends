// The two friends: where they stand, what they do, when they change their minds. The figure module does the acting; this only says which pose.
import { clamp, num, ease } from './parts.js';

// how tall each one stands without its ears, and how big its head is, in the figure module's world units (js/figure/cast.js: SIZE x SCALE)
const BODY = { rabbit: [117, 36], wombat: [136, 48], cow: [152, 43], bird: [126, 39], hippo: [150, 48], penguin: [139, 39], goose: [140, 25], elephant: [180, 50] };
const TALL = 196;                                                    // how tall they are to be, in a box 290 high

export class Friend {
  constructor(p, id, stage) {
    this.p = p; this.st = stage; this.id = id; this.body = BODY[id] || BODY.cow; this.k = clamp(TALL / this.body[0], 1.06, 1.55);
    this.fig = { id, player: p, x: 0, y: 0, face: p ? 1 : -1, pose: 'box', poseT: 0, mood: 'calm', scale: 1, look: p ? 1 : -1, lookY: 0, layer: 1 };      // look, lookY: -1..1, right and DOWN; layer: 3 while out of the box
    this.act = ''; this.actT = 0; this.rank = 0; this.worry = false; this.at = { x: 0, y: 0 }; this.lift = 0; this.eyes = 0;      // lift: standing on tiptoe in what fills the box, so the eyes stay out of it (frame units); eyes: how high they are above the feet
  }
  home() { const b = this.st.layout.portraits[this.p], f = this.fig; f.x = b.cx; f.y = b.floor + (3 - this.lift) * b.k; f.scale = this.k * b.k; f.layer = 1; }
  /** surface: how deep it is where he stands. */
  float(surface, k, dt) { const f = this.fig; if (f.layer === 3) { this.lift = 0; return; } const h = (f.y - this.point('eyes').y) / k; this.eyes = this.eyes ? this.eyes + (h - this.eyes) * Math.min(1, dt * 2) : h; this.lift += (clamp(surface > 5 ? surface + 24 - this.eyes : 0, 0, 80) - this.lift) * Math.min(1, dt * 5); }
  pose(name, mood) { const f = this.fig; if (f.pose !== name) { f.pose = name; f.poseT = 0; } if (mood) f.mood = mood; }
  /** Something happened: do this for a while, unless something more important is going on. */
  react(pose, time, rank, mood) { if (this.actT > 0 && rank < this.rank) return; if (this.act !== pose || this.actT <= 0) this.fig.poseT = 0; this.act = pose; this.actT = time; this.rank = rank; this.actMood = mood; }
  still() { this.act = ''; this.actT = 0; this.rank = 0; }
  play(board, dt) {                                                  // at home, minding the well
    const f = this.fig, L = this.st.layout, w = L.wells[this.p], b = L.portraits[this.p], d = num(board && board.danger); this.home(); f.poseT += dt; f.face = this.p ? 1 : -1;
    const pr = board && board.pair, tx = w.x + (pr ? pr.col + 0.5 : 3) * w.cell, ty = w.y + w.h - (pr ? num(pr.row) : 3) * w.cell, hy = b.y + b.h * 0.42; f.look += (clamp((tx - b.cx) / 330, -1, 1) - f.look) * Math.min(1, dt * 6); f.lookY += (clamp((ty - hy) / 420, -1, 1) - f.lookY) * Math.min(1, dt * 6); if (Math.abs(f.look) > 0.25) f.face = f.look < 0 ? -1 : 1;
    this.worry = d > (this.worry ? 0.42 : 0.6);
    if (this.actT > 0) { this.actT -= dt; this.pose(this.act, this.actMood); if (this.actT > 0) return; this.still(); }
    if (this.worry) this.pose('worry', 'scared'); else this.pose('box', this.st.goo && this.st.goo[this.p].fill > 0 ? 'angry' : d < 0.2 ? 'happy' : 'calm');
  }
  /** Where a part of him is on the sheet: asked of the figure module, or guessed. */
  point(name, out = this.at) {
    const f = this.fig, b = this.body, s = f.scale; let q = null; try { q = this.st.ask ? this.st.ask(f, name) : null; } catch { q = null; }
    if (q && Number.isFinite(q.x) && Number.isFinite(q.y) && Math.abs(q.x - f.x) < 220 * s && Math.abs(q.y - f.y) < 330 * s) { out.x = q.x; out.y = q.y; return out; }
    const low = f.pose === 'perch' || f.pose === 'push'; out.x = f.x + (name === 'butt' ? 0 : f.face * b[1] * 0.12 * s);
    out.y = f.y - (name === 'butt' ? b[0] * (low ? 0.16 : 0.36) : name === 'top' ? b[0] * (low ? 0.72 : 1.02) : low ? b[0] * 0.55 : b[0] - b[1] * (name === 'eyes' ? 0.95 : 1.08)) * s; return out;
  }
  headR() { return this.body[1] * this.fig.scale; }
  /** On the way from a to b, u 0..1, over the top of a hump h high. */
  fly(ax, ay, bx, by, h, u) { const f = this.fig, e = ease(u) * 0.35 + u * 0.65; f.x = ax + (bx - ax) * e; f.y = ay + (by - ay) * u - 4 * h * u * (1 - u); this.pose('hop', 'manic'); f.poseT = u; if (Math.abs(bx - ax) > 1) f.face = bx < ax ? -1 : 1; }
}
