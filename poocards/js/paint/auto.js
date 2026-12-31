// The automatic paintings with no window on screen: one hidden context, used in turn, let go a few seconds after the last one.
import { createHost, maxPixels } from './host.js';
import { createPen, player } from './pen.js';
import { autoOf } from './autos.js';

const IDLE = 6000, LEAST = 0.9e6;
export const recipe = (doc, { kind, seed, color, text }) => { const pen = createPen(doc.w, doc.h, seed | 0, color); autoOf(kind).go(pen, text); return pen.done(); };

export function createAuto() {
  let host = null, timer = 0, line = Promise.resolve();
  const letGo = () => { clearTimeout(timer); if (host) host.destroy(); host = null; };
  function paint(auto, w, h, least) {
    const aspect = w / h, px = Math.max(least, Math.min(maxPixels(), w * h));
    if (host && host.lost) letGo();
    if (!host) host = createHost({ aspect, pixels: px }); else host.setShape(aspect, px);
    const { R, app, doc } = host;
    R.restart(); app.rng.seed = 7;
    player(R, recipe(doc, auto))();
    R.age(0.5); host.show(0, 0); // half a second later: set, still wet
    const c = R.exportImage({ transparent: true });
    R.clear();
    return c;
  }
  /** one after another, with a breath between them so the page is not held up */
  const queue = (job) => { const p = line.then(() => new Promise((r) => setTimeout(r, 0))).then(() => { clearTimeout(timer); try { return job(); } finally { timer = setTimeout(letGo, IDLE); } }); line = p.catch(() => {}); return p; };
  return {
    auto: (auto, { w, h }) => queue(() => paint(auto || {}, w, h, LEAST)),
    /** a small one for a picker: long side about px */
    thumb: (auto, { w, h }, px = 160) => queue(() => {
      const big = paint(auto || {}, w, h, 0.42e6), s = px / Math.max(big.width, big.height), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(big.width * s)); c.height = Math.max(1, Math.round(big.height * s));
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, c.width, c.height); big.width = 1; return c;
    }),
    release: letGo,
    get live() { return !!host; },
  };
}
