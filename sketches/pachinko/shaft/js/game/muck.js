// Everything that drips: drops that hang off ledges and let go, strings that stretch off the poo, runs that creep down a wall, and the house's own leaks and slime. What it leaves behind is stamped into
// the kept picture (Fx.mark), so only what is moving right now costs anything. None of it can be touched by the poo.
import { FIRST, XL, XR } from '../shaft/layout.js';
import { DROP } from './fx.js';
const lerp = (a, b, u) => a + (b - a) * u, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = Math.random;
const mix = (a, b, u) => [16, 8, 0].reduce((o, s) => o | Math.round(lerp((a >> s) & 255, (b >> s) & 255, u)) << s, 0), h1 = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
/** what the house leaks, by how far down: rusty water above, green ooze below */
const OOZE = (y) => (y < 3900 ? mix(0x8a7a4a, 0x7c8a3c, clamp((y - 900) / 3000, 0, 1)) : mix(0x7c8a3c, 0x7fae2e, clamp((y - 3900) / 2600, 0, 1)));
/** the first thing a drop from (x, y) lands on */
export function below(L, x, y) {
  let best = L.slotY + 330; for (const w of L.walls) if (w.kind !== 'side') for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i], lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]); if (x < lo - w.t / 2 || x > hi + w.t / 2) continue; const yy = (hi - lo < 1 ? Math.min(a[1], b[1]) : lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]), 0, 1))) - w.t / 2; if (yy > y + 6 && yy < best) best = yy; }
  for (const [px, py, r] of L.pins) if (Math.abs(x - px) < r && py - r > y + 6 && py - r < best) best = py - r; return best;
}
/** curtains of slime under the lip of a room, longer and thicker the further down; never over the number where a pipe comes out */
function strandsOf(L) { const S = []; L.floors.forEach((f, i) => { if (i < 2) return; const free = (x) => !L.exits.some((e) => e.lands && Math.abs(e.lands[1] - f.y - 60) < 120 && Math.abs(e.lands[0] - x) < 44); const n = Math.ceil(i * 0.8) + 1; for (let k = 0; k < n; k++) { const x = 60 + 720 * h1(i * 13 + k * 3.1), m = 2 + Math.floor(h1(i * 5 + k) * 3); for (let j = 0; j < m; j++) if (free(clamp(x + (j - m / 2) * (13 + 6 * h1(k + j)), XL + 14, XR - 14))) S.push({ x: clamp(x + (j - m / 2) * (13 + 6 * h1(k + j)), XL + 14, XR - 14), y: f.y, l: (14 + 26 * i * h1(i * 7 + k * 5 + j) * 0.5) * (0.6 + 0.5 * h1(j + k)), w: 6 + 1.1 * i * (0.5 + 0.6 * h1(k * 9 + j)), c: OOZE(f.y), p: h1(i + k * 2 + j) * 6 }); } }); return S; }
/** places that leak for good: the end of a strand here and there */
const leaksOf = (S) => S.filter((s, i) => i % 3 === 0).map((s) => ({ x: s.x, y: s.y + s.l, c: s.c, r: 3.4 + s.w * 0.22, T: 2.6 + 4 * h1(s.x) }));

export class Muck {
  constructor(fxs, L) { this.X = fxs; this.L = L; this.strands = strandsOf(L); this.beads = []; this.falls = []; this.strings = []; this.runs = []; this.creeps = 0; this.next = 2; this.leaks = leaksOf(this.strands).map((l) => ({ ...l, t: l.T * rnd(), to: 0 })); }
  /** a drop that swells where it hangs, lets go, and does it again a few times, smaller */
  bead(x, y, r, c, n = 1) { if (this.beads.length < 44 && x > XL + 6 && x < XR - 6) this.beads.push({ x, y, r, c, n, t: 0, T: 0.5 + 1.1 * rnd() }); }
  fall(x, y, r, c, to) { if (this.falls.length < 60) this.falls.push({ x, y, r, c, v: 20, to: to || below(this.L, x, y) }); }
  /** a run down a wall: it slows as it goes, and leaves itself behind */
  run(x, y, r, left, v, c, slow = 0.4) { if (this.runs.length < 90) this.runs.push({ x, y, r, left, v, c, last: 99, slow, w: rnd() * 9 }); }
  /** from a place to the poo, for as long as it holds */
  string(x, y, c, w = 12) { if (this.strings.length < 8) for (let i = 0; i < 3; i++) this.strings.push({ x: x + (i - 1) * 11, y: y + 6 * rnd(), c, w: w * (1 - 0.25 * i), len: 170 + 130 * rnd(), t: 0, off: (i - 1) * 7 }); }
  step(dt, poo, y0, y1, caps) {
    const X = this.X;
    for (let i = this.runs.length; i--;) { const d = this.runs[i], s = d.v * dt; d.y += s; d.left -= s; d.last += s; d.v *= 1 - d.slow * dt; d.x = clamp(d.x + Math.sin(d.y * 0.05 + d.w) * s * 0.12, XL + 5, XR - 5); if (d.last > d.r * 1.15) { d.last = 0; X.mark(2, d.x, d.y, d.r * (0.85 + 0.2 * Math.sin(d.y * 0.11 + d.w)), d.r * 1.75, 0, d.c); } if (d.left <= 0 || d.v < 5) { X.mark(2, d.x, d.y, d.r * 1.5, d.r * 1.95, 0, d.c); this.runs.splice(i, 1); } }
    for (let i = this.beads.length; i--;) { const b = this.beads[i]; b.t += dt; if (b.t < b.T) continue; this.fall(b.x, b.y + b.r, b.r, b.c); b.t = 0; b.T *= 1.35; b.r *= 0.86; if (--b.n <= 0) this.beads.splice(i, 1); }
    for (let i = this.falls.length; i--;) { const f = this.falls[i]; f.v = Math.min(620, f.v + 900 * dt); f.y += f.v * dt; if (f.y < f.to) continue; if (rnd() < 0.5) X.mark(0, f.x, f.to, f.r * 2.1, f.r * 1.1, 0, f.c); if (f.to > y0 && f.to < y1) X.burst(DROP, f.x, f.to - 3, 3, 90, 0.3, 0.3, 0.1, f.c, 700, 0.3); if (f.r > 4.5 && rnd() < 0.5) this.run(f.x, f.to + 6, f.r * 0.55, 20 + 40 * rnd(), 30, f.c); this.falls.splice(i, 1); }
    for (let i = this.strings.length; i--;) { const s = this.strings[i], b = poo && poo.alive ? poo.b : null; s.t += dt; if (b && s.t < 1.1 && Math.hypot(b.x - s.x, b.y - s.y) < s.len) { s.bx = b.x; s.by = b.y; continue; } if (s.bx != null) for (let k = 1; k < 4; k++) X.part(DROP[k & 1], lerp(s.x, s.bx, k / 4), lerp(s.y, s.by, k / 4) + 8, (rnd() - 0.5) * 60, 30, 0.6, 0.6, 0.25, s.c, 900, 0.2); this.bead(s.x, s.y + 8, 5 + 3 * rnd(), s.c, 2); this.strings.splice(i, 1); }
    for (const l of this.leaks) { l.t += dt; if (l.t > l.T) { l.t = 0; if (l.y > y0 && l.y < y1) this.fall(l.x, l.y + 4, l.r, l.c, l.to || (l.to = below(this.L, l.x, l.y))); } }
    for (const p of caps) if (p.down) { p.drip = (p.drip || 0) - dt; if (p.drip <= 0) { p.drip = 0.55 + 0.5 * rnd(); if (p.y > y0 - 300 && p.y < y1) this.fall(p.x + p.side * 14, p.y + 14, 6.5, OOZE(p.y)); } }
    if ((this.next -= dt) <= 0) { this.next = 2.2 + 2.5 * rnd(); if (this.creeps < 80) { this.creeps++; const y = lerp(Math.max(FIRST, y0), Math.max(FIRST + 700, y1), rnd()); if (y < this.L.slotY) this.run(rnd() < 0.5 ? XL + 6 + 16 * rnd() : XR - 6 - 16 * rnd(), y, 4 + 4 * rnd(), 120 + 260 * rnd(), 26 + 16 * rnd(), OOZE(y), 0.06); } }
  }
  draw(X, t, y0, y1, poo) {
    const shine = (c) => mix(c, 0xffffff, 0.45); X.u = true;
    for (const s of this.strands) if (s.y > y0 - 200 && s.y < y1) { const l = s.l * (1 + 0.06 * Math.sin(t * 1.3 + s.p)), dx = Math.sin(t * 0.9 + s.p) * 2; X.band(s.x, s.y, s.x + dx * 0.4, s.y + l * 0.55, s.w, s.c, 1); X.band(s.x + dx * 0.4, s.y + l * 0.5, s.x + dx, s.y + l, s.w * 0.6, s.c, 1); X.pip(s.x + dx, s.y + l, s.w * 0.62, s.c, 1); X.pip(s.x + dx - s.w * 0.16, s.y + l - s.w * 0.1, s.w * 0.17, shine(s.c), 1); }
    X.u = false; const drop = (x, y, r, c, k) => { X.band(x, y - r * k, x, y, r * 0.9, c, 1); X.pip(x, y, r, c, 1); X.pip(x - r * 0.3, y - r * 0.25, r * 0.28, shine(c), 1); };
    for (const l of this.leaks) if (l.y > y0 && l.y < y1) { const u = l.t / l.T; drop(l.x, l.y + 3 * u, l.r * (0.4 + 0.75 * u), l.c, 1.1); }
    for (const b of this.beads) if (b.y > y0 && b.y < y1) { const u = b.t / b.T; drop(b.x, b.y + b.r * (0.2 + 1.1 * u * u), b.r * (0.45 + 0.6 * u), b.c, 1.4); }
    for (const f of this.falls) if (f.y > y0 && f.y < y1) drop(f.x, f.y, f.r * 0.85, f.c, 1 + f.v / 260);
    for (const s of this.strings) if (s.bx != null) { const d = Math.hypot(s.bx - s.x, s.by - s.y), k = 1 - d / (s.len * 1.12), sag = 34 * k; let px = s.x, py = s.y; for (let i = 1; i <= 7; i++) { const u = i / 7, x = lerp(s.x, s.bx + s.off, u), y = lerp(s.y, s.by, u) + sag * 4 * u * (1 - u), thin = 0.32 + 0.68 * Math.abs(2 * u - 1); X.band(px, py, x, y, Math.max(2.4, s.w * k * thin), s.c, 1); px = x; py = y; } X.pip(s.x, s.y, 5 + s.w * 0.3, s.c, 1); }
  }
}
