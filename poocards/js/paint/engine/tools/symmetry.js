// Symmetry copies of a point or a vector. Copy 0 is always the pointer itself.
//   1 = off, 2 = mirror about the vertical centre line, n >= 3 = n turns about the centre.
import { TAU } from './util.js';

export const MAX_COPIES = 12;

export function createSymmetry(app) {
  const a = new Float64Array(MAX_COPIES), b = new Float64Array(MAX_COPIES);
  const c = new Float64Array(MAX_COPIES), d = new Float64Array(MAX_COPIES);
  let built = -1, cx = 0, cy = 0;

  const sym = {
    n: 1,
    /** results of map() and vec(): read them right after the call */
    x: 0, y: 0, vx: 0, vy: 0,
    /** pick up the current brush setting and document; `fixed` forces a number of copies */
    update(fixed) {
      const want = Math.max(1, Math.min(MAX_COPIES, Math.round(fixed || app.store.state.brush.symmetry) || 1));
      cx = app.doc.w / 2; cy = app.doc.h / 2;
      sym.n = want;
      if (want === built) return;
      built = want;
      for (let i = 0; i < want; i++) {
        if (want === 2) { a[i] = i ? -1 : 1; b[i] = 0; c[i] = 0; d[i] = 1; continue; }
        const t = (i / want) * TAU, co = i ? Math.cos(t) : 1, si = i ? Math.sin(t) : 0;
        a[i] = co; b[i] = -si; c[i] = si; d[i] = co;
      }
    },
    map(i, x, y) {
      if (i === 0) { sym.x = x; sym.y = y; return; }
      const dx = x - cx, dy = y - cy;
      sym.x = cx + a[i] * dx + b[i] * dy;
      sym.y = cy + c[i] * dx + d[i] * dy;
    },
    vec(i, vx, vy) {
      if (i === 0) { sym.vx = vx; sym.vy = vy; return; }
      sym.vx = a[i] * vx + b[i] * vy;
      sym.vy = c[i] * vx + d[i] * vy;
    },
  };
  return sym;
}
