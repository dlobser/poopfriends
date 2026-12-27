// The mess: the game's coarse picture of the floor, and the stamps that change it (CONTRACT 3.4). One function changes both.
import { T } from './tune.js';

export function makeMess(g) {
  const { w, h } = g.run.arena, cell = T.MESS.cell, cols = Math.ceil(w / cell), rows = Math.ceil(h / cell), a = new Uint8Array(cols * rows), DIRTY = T.MESS.dirty;
  const m = { cols, rows, cell, a, covered: 0, stamps: [], stampN: 0 };
  let dirtyN = 0, end = 0;
  const PAINT = { plop: 1, splat: 1, streak: 1, drip: 1 };
  /**
   * Lay a stamp. (x, y) is its middle; a streak or a wipe reaches len / 2 each way along `ang`, `r` is half its width.
   * Painting returns how many cells it newly made dirty; cleaning returns how much it took off, in full cells.
   */
  m.stamp = (kind, x, y, r, ang, len, amount, color, p) => {
    const s = m.stamps[m.stampN] || (m.stamps[m.stampN] = { kind: '', x: 0, y: 0, r: 0, a: 0, len: 0, amount: 0, color: 0, p: -1 }); m.stampN++;
    s.kind = kind; s.x = x; s.y = y; s.r = r; s.a = ang; s.len = len; s.amount = amount; s.color = color; s.p = p;
    const add = PAINT[kind] === 1, hx = Math.cos(ang) * len / 2, hy = Math.sin(ang) * len / 2, L2 = hx * hx + hy * hy, full = amount * 255, R = r + cell / 2;
    let x0 = ((x - Math.abs(hx) - R) / cell) | 0, x1 = ((x + Math.abs(hx) + R) / cell) | 0, y0 = ((y - Math.abs(hy) - R) / cell) | 0, y1 = ((y + Math.abs(hy) + R) / cell) | 0;
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= cols) x1 = cols - 1; if (y1 >= rows) y1 = rows - 1;
    let made = 0, off = 0;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      let dx = (cx + 0.5) * cell - x, dy = (cy + 0.5) * cell - y;
      if (L2 > 0) { let t = (dx * hx + dy * hy) / L2; t = t < -1 ? -1 : t > 1 ? 1 : t; dx -= hx * t; dy -= hy * t; }
      const d = Math.sqrt(dx * dx + dy * dy); if (d >= R) continue;
      const f = Math.min(1, (R - d) / cell), i = cy * cols + cx, was = a[i];
      if (add) { const v = Math.min(255, was + full * f) | 0; a[i] = v; if (was < DIRTY && v >= DIRTY) made++; }
      else if (was) { const v = Math.max(0, was - full * f) | 0; a[i] = v; off += was - v; if (was >= DIRTY && v < DIRTY) made--; }
    }
    dirtyN += made; m.covered = dirtyN / a.length;
    return add ? made : off / 255;
  };
  m.at = (x, y) => { const cx = (x / cell) | 0, cy = (y / cell) | 0; return x < 0 || y < 0 || cx >= cols || cy >= rows ? 0 : a[cy * cols + cx]; };
  /** Stamps laid between two steps wait for the next one. */
  m.begin = () => { const keep = m.stampN - end; for (let i = 0; i < keep; i++) { const s = m.stamps[i]; m.stamps[i] = m.stamps[end + i]; m.stamps[end + i] = s; } m.stampN = keep; };
  m.finish = () => { end = m.stampN; };
  m.wipe = () => { a.fill(0); dirtyN = 0; m.covered = 0; m.stampN = end = 0; };
  m.save = () => { let s = ''; for (let i = 0; i < a.length; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16); return s; };
  m.load = (s) => { m.wipe(); if (typeof s !== 'string' || s.length !== a.length * 2) return; for (let i = 0; i < a.length; i++) { a[i] = parseInt(s.substr(i * 2, 2), 16) || 0; if (a[i] >= DIRTY) dirtyN++; } m.covered = dirtyN / a.length; };
  return m;
}
