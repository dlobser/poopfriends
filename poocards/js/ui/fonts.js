// The lettering's fonts: the PICTURE module's loader where it is there, a plain stack where it is not (js/main.js hands it over).
import { FONTS } from '../core/catalog.js';
let real = null;
export const useFonts = (m) => { real = m; };
export const fontStack = (n) => (real?.fontStack ? real.fontStack(n) : `"${n}", ${FONTS[n]?.fallback || 'sans-serif'}`);
export const loadFont = (n, w) => (real?.loadFont ? real.loadFont(n, w) : Promise.resolve());
/** the weight a family really has that is nearest the one wanted */
export const nearestWeight = (n, w) => (FONTS[n]?.w || [400]).reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));
