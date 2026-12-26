// The clay fighters. art/ queues whoever is on screen, render/ asks for the picture of them.
//   ?flat      the old flat drawings instead            ?clay=0..3   pin the sampling level (0 = finest)
import { createCamera } from './gpu.js';
import { createLumps, STRIDE } from './lumps.js';
import { sculpt } from './figure.js';

export function createClay(gl, doc) {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  if (!gl || q.has('flat')) return null;
  let cam = null;
  try { cam = createCamera(gl, doc); } catch (err) { console.error('[clay] falling back to the flat drawings', err); }
  if (!cam) return null;
  if (q.has('clay')) cam.level(Math.max(0, Math.min(3, Number(q.get('clay')) || 0)));

  const pool = [createLumps(), createLumps()], spare = createLumps(), figs = [], peeks = [0, 0, 0, 0, 0, 0, 0, 0];
  let n = 0, complained = 0;
  return {
    stats: cam.stats, level: cam.level, SS: cam.SS,
    get ok() { return cam.ok; },
    begin() { n = 0; },
    /** p: a player; drawn in the order added. */
    add(p, T) {
      if (n >= pool.length) return;
      try {
        const k = pool[n], s = sculpt(k, p, T), buried = p.pose === 'buried';
        figs[n++] = { k, f: s.f, x: p.x, y: p.y, tint: s.tint, wet: s.wet, flash: s.flash, peek: buried ? s.peek : 0, reach: s.reach };
      } catch (err) { if (complained++ < 5) console.error('[clay]', err); }
    },
    /** -> the layer's texture (premultiplied, y up) or null. */
    render(dt) { if (figs.length !== n) figs.length = n; if (n) cam.late(dt); return cam.layer(figs); },
    /** For the shader: whoever is buried shows his head in front of the heap. centre x, half width, lowest y (0..1, y up), on. */
    get peeks() {
      for (let i = 0; i < 2; i++) {
        const g = i < n ? figs[i] : null, o = i * 4;
        peeks[o] = g ? g.x / doc.w : 0; peeks[o + 1] = g ? g.reach / doc.w : 0; peeks[o + 2] = g ? 1 - (g.y - g.peek) / doc.h : 2; peeks[o + 3] = g && g.peek ? 1 : 0;
      }
      return peeks;
    },
    /** How far a figure reaches, units from the feet, facing right; and where the head is. */
    extent(p, T) {
      const r = sculpt(spare, p, T, false); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < spare.n; i++) for (let j = 0, d = i * 12; j < spare.discN[i]; j++, d += 3) {
        const x = spare.discs[d], y = spare.discs[d + 1], q = spare.discs[d + 2] * 0.94; if (spare.data[i * STRIDE + 17] > 0.5) continue;
        x0 = Math.min(x0, x - q); x1 = Math.max(x1, x + q); y0 = Math.min(y0, y - q); y1 = Math.max(y1, y + q);
      }
      return { x0, x1, y0, y1, head: r.head };
    },
    /** One figure as ImageData, w x h px: feet at x, y (from the bottom), s px to a unit. */
    still(p, T, w, h, x, y, s, extra = true) { const r = sculpt(spare, p, T, extra); return cam.still(spare, r.f, w, h, x, y, s); },
  };
}
