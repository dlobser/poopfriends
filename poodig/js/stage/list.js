// Poop Dig: the list of sprites a frame is made of, written straight into the numbers the graphics card gets (render/index.js: aAt, aAx, aUv, aTint, aMore). Everything here is in FIELD units.
import { MAX, FLOATS } from '../render/index.js';
import { WORDS } from '../render/words.js';
export const ONE = [1, 1, 1];
export function createList(frames) {
  const B = new Float32Array(MAX * FLOATS), L = { B, n: 0 }, at = { x: 0, y: 0, ax: 1, ay: 0, bx: 0, by: 1 };
  /** the raw thing: middle, kind, e, the two half axes, where it is in its sheet, colour, strength, one more */
  function put(x, y, kind, e, a, b, c, d, f, col, al, m0 = 0) {
    if (L.n >= MAX) return; let o = L.n++ * FLOATS; B[o++] = x; B[o++] = y; B[o++] = kind; B[o++] = e; B[o++] = a; B[o++] = b; B[o++] = c; B[o++] = d; if (f) { B[o++] = f.u; B[o++] = f.v; B[o++] = f.w; B[o++] = f.h; } else { B[o++] = 0; B[o++] = 0; B[o++] = 1; B[o++] = 1; } B[o++] = col[0]; B[o++] = col[1]; B[o++] = col[2]; B[o++] = al; B[o++] = m0; B[o++] = 0; B[o++] = 0; B[o++] = 0;
  }
  return Object.assign(L, {
    put, start() { L.n = 0; },
    /** a clay sprite at k times its size, turned by a. glow: 0 lit by the room .. 1 white */
    pic(s, x, y, k, a, col = ONE, al = 1, glow = 0, kind = 0, sx = 1, sy = 1) { const f = frames[s], h = f.half * k, c = Math.cos(a) * h, n = Math.sin(a) * h; put(x, y, kind, glow, c * sx, n * sx, -n * sy, c * sy, f, col, al); },
    /** somebody's own frame for the parts that follow: his middle, the way he faces (radians), how long and how high he is drawn (negative: mirrored) */
    frame(x, y, a, sx, sy) { const c = Math.cos(a), n = Math.sin(a); at.x = x; at.y = y; at.ax = c * sx; at.ay = n * sx; at.bx = -n * sy; at.by = c * sy; },
    /** a part of him: x ahead, y up, r counter-clockwise */
    part(s, x, y, r = 0, k = 1, ky = k, col = ONE, al = 1, glow = 0, kind = 0, ox = 0, oy = 0) { const f = frames[s], c = Math.cos(r), n = Math.sin(r), h = f.half * k, v = f.half * ky; put(at.x + at.ax * x - at.bx * y + ox, at.y + at.ay * x - at.by * y + oy, kind, glow, (at.ax * c - at.bx * n) * h, (at.ay * c - at.by * n) * h, (at.ax * n + at.bx * c) * v, (at.ay * n + at.by * c) * v, f, col, al); },
    spot(x, y) { return [at.x + at.ax * x - at.bx * y, at.y + at.ay * x - at.by * y]; },
    blob(x, y, r, col, al, from = 0.3, ry = r) { put(x, y, 2, from, r, 0, 0, ry, null, col, al); }, ring(x, y, r, thick, col, al, ry = r) { if (r > 0) put(x, y, 3, Math.min(0.5, thick / r), r, 0, 0, ry, null, col, al); },
    line(x0, y0, x1, y1, w, col, al) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < 0.1) return; const h = l / 2 + w, ux = dx / l, uy = dy / l; put((x0 + x1) / 2, (y0 + y1) / 2, 4, h / w, ux * h, uy * h, -uy * w, ux * w, null, col, al); },
    glint(x, y, r, a, col, al) { const c = Math.cos(a) * r, n = Math.sin(a) * r; put(x, y, 9, 0, c, n, -n, c, null, col, al); }, bubble(x, y, r, col, al, t = 0) { put(x, y, 10, 0, r, 0, 0, r, null, col, al, t); },
    word(s, x, y, size, al, col = ONE, a = 0) { const w = WORDS.at[s]; if (!w) return; const hw = w.hw * size, hh = w.hh * size, c = Math.cos(a), n = Math.sin(a); put(x, y, 1, 0, c * hw, n * hw, -n * hh, c * hh, w, col, al); },
    /** half as wide as it will be */
    half(s, size) { return (WORDS.at[s] ? WORDS.at[s].hw : 1) * size; },
    /** +1234, out of single figures. gold: the big ones */
    points(n, x, y, size, al, gold) { const t = '+' + n, g = gold ? 'g' : ''; let w = 0; for (const c of t) w += WORDS.at[g + c].adv; let X = x - w * size / 2; for (const c of t) { const d = WORDS.at[g + c].adv * size; L.word(g + c, X + d / 2, y, size, al); X += d; } },
  });
}
