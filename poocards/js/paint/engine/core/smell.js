// Smell map: a coarse grid over the document that says how much paint is lying around each spot.
// main feeds it (every particle that lands or dries adds a little); it fades over about ten minutes.
// Flies steer up its gradient, wisps of gas rise where it is strong.
import { SMELL_W, SMELL_H } from './consts.js';

export function createSmell(doc) {
  const data = new Float32Array(SMELL_W * SMELL_H);
  let cw = doc.w / SMELL_W, ch = doc.h / SMELL_H;
  const smell = {
    w: SMELL_W, h: SMELL_H, data,
    setDoc(d) { cw = d.w / SMELL_W; ch = d.h / SMELL_H; data.fill(0); },
    /** add `amount` (about 0..1) at a world position */
    add(x, y, amount) {
      const i = Math.floor(x / cw), j = Math.floor(y / ch);
      if (i < 0 || j < 0 || i >= SMELL_W || j >= SMELL_H) return;
      const k = j * SMELL_W + i;
      data[k] = Math.min(4, data[k] + amount);
    },
    /** remove smell within a radius (wiping, washing) */
    clearAt(x, y, r) {
      const i0 = Math.max(0, Math.floor((x - r) / cw)), i1 = Math.min(SMELL_W - 1, Math.floor((x + r) / cw));
      const j0 = Math.max(0, Math.floor((y - r) / ch)), j1 = Math.min(SMELL_H - 1, Math.floor((y + r) / ch));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) data[j * SMELL_W + i] *= 0.2;
    },
    clear() { data.fill(0); },
    /** bilinear sample, 0..4 */
    at(x, y) {
      const fx = Math.max(0, Math.min(SMELL_W - 1.001, x / cw - 0.5));
      const fy = Math.max(0, Math.min(SMELL_H - 1.001, y / ch - 0.5));
      const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
      const k = j * SMELL_W + i;
      return (data[k] * (1 - u) + data[k + 1] * u) * (1 - v) + (data[k + SMELL_W] * (1 - u) + data[k + SMELL_W + 1] * u) * v;
    },
    /** gradient at a world position, written to out[0], out[1] (points toward stronger smell) */
    grad(x, y, out) {
      out[0] = smell.at(x + cw, y) - smell.at(x - cw, y);
      out[1] = smell.at(x, y + ch) - smell.at(x, y - ch);
      return out;
    },
    /** the strongest cell: {x, y, v} in world units */
    peak() {
      let best = 0, bk = 0;
      for (let k = 0; k < data.length; k++) if (data[k] > best) { best = data[k]; bk = k; }
      return { x: ((bk % SMELL_W) + 0.5) * cw, y: (Math.floor(bk / SMELL_W) + 0.5) * ch, v: best };
    },
    /** fade: call once a frame */
    update(dt) {
      const f = Math.exp(-dt / 600);
      for (let k = 0; k < data.length; k++) data[k] *= f;
    },
  };
  return smell;
}
