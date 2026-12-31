// The list of sprites a frame is made of, written straight into the numbers the graphics card gets (render/index.js: aAt, aAx, aUv, aTint, aMore). Everything here is in SHEET units.
import { MAX, FLOATS } from '../render/index.js';
import { WORDS } from '../render/words.js';
import { VIEW } from '../core/catalog.js';
export function createList(frames) {
  const B = new Float32Array(MAX * FLOATS), L = { B, n: 0, ball: 0 };
  /** the raw thing: middle, kind, e, the two half axes, where it is in its sheet, colour, strength, four more */
  function put(x, y, kind, e, a, b, c, d, f, col, al, m0 = 0, m1 = 0, m2 = 0, m3 = 0) {
    if (L.n >= MAX) return; let o = L.n++ * FLOATS; B[o++] = x; B[o++] = y; B[o++] = kind; B[o++] = e; B[o++] = a; B[o++] = b; B[o++] = c; B[o++] = d; if (f) { B[o++] = f.u; B[o++] = f.v; B[o++] = f.w; B[o++] = f.h; } else { B[o++] = 0; B[o++] = 0; B[o++] = 1; B[o++] = 1; } B[o++] = col[0]; B[o++] = col[1]; B[o++] = col[2]; B[o++] = al; B[o++] = m0; B[o++] = m1; B[o++] = m2; B[o++] = m3;
  }
  return Object.assign(L, {
    put, start() { L.n = L.ball = 0; },
    /** a clay sprite `s` at k times its size, turned by a. glow: 0 lit by the room .. 1 by itself */
    pic(s, x, y, k, a, col, al = 1, glow = 0, kind = 0) { const f = frames[s], h = f.half * k, c = Math.cos(a) * h, n = Math.sin(a) * h; put(x, y, kind, glow, c, n, -n, c, f, col, al); },
    blob(x, y, r, col, al, from = 0.3, ry = r) { put(x, y, 2, from, r, 0, 0, ry, null, col, al); }, ring(x, y, r, thick, col, al) { if (r > 0) put(x, y, 3, Math.min(0.5, thick / r), r, 0, 0, r, null, col, al); },
    line(x0, y0, x1, y1, w, col, al) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < 0.1) return; const h = l / 2 + w, ux = dx / l, uy = dy / l; put((x0 + x1) / 2, (y0 + y1) / 2, 4, h / w, ux * h, uy * h, -uy * w, ux * w, null, col, al); },
    glint(x, y, r, a, col, al) { const c = Math.cos(a) * r, n = Math.sin(a) * r; put(x, y, 9, 0, c, n, -n, c, null, col, al); },
    word(s, x, y, size, al, col = ONE, a = 0) { const w = WORDS.at['#' + s]; if (!w) return; let hw = w.hw * size, hh = w.hh * size; x = Math.max(hw + 6, Math.min(VIEW.w - hw - 6, x)); const c = Math.cos(a), n = Math.sin(a); put(x, y, 1, 0, c * hw, n * hw, -n * hh, c * hh, w, col, al); },
  });
}
export const ONE = [1, 1, 1];
