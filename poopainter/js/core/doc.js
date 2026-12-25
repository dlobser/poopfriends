// The document: one fixed-size sheet. World units are what the sim, tools and props work in;
// pixels are what the renderer allocates. A document never changes size; a new one is made instead.
import { WORLD_AREA } from './consts.js';

export const SHAPES = {
  square: 1,
  wide: 16 / 9,
  tall: 9 / 16,
};

/**
 * @param {number} aspect  width / height
 * @param {{maxPixels?: number, screenPixels?: number}} [o]
 * @returns {{w:number,h:number,pw:number,ph:number,pxPerUnit:number,aspect:number}}
 */
export function createDoc(aspect, o = {}) {
  aspect = Math.max(0.3, Math.min(3.4, aspect || 1.6));
  const h = Math.sqrt(WORLD_AREA / aspect);
  const w = h * aspect;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const maxPixels = o.maxPixels || (coarse ? 1.6e6 : 3.7e6);
  const want = Math.min(maxPixels, Math.max(0.9e6, o.screenPixels || 2.1e6));
  const pxPerUnit = Math.sqrt(want / WORLD_AREA);
  return {
    w, h, aspect,
    pw: Math.round(w * pxPerUnit),
    ph: Math.round(h * pxPerUnit),
    pxPerUnit,
  };
}

/** Aspect of the window, or of a named shape. */
export function aspectFor(shape) {
  if (SHAPES[shape]) return SHAPES[shape];
  return (window.innerWidth || 16) / (window.innerHeight || 9);
}

/** Device pixels the window covers right now (what a "fit the screen" document should aim for). */
export function screenPixels() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  return window.innerWidth * window.innerHeight * dpr * dpr;
}
