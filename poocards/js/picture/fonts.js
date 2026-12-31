// Card Shop, PICTURE: lettering fonts from Google Fonts, by the catalog's list. A family is asked for once, in exactly the weights it has
// (one it lacks makes the whole request fail). Offline, or slow, nothing hangs: loadFont answers false and the fallback stands in.
import { FONTS, FONT_DEFAULT } from '../core/catalog.js';

const WAIT = 6000, AGAIN = 20000;      // how long to wait for a font; how long before a failed one is asked for again
const sheets = new Map(), loads = new Map(), ready = new Set(), failed = new Map();
const later = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(false), ms))]);

export const fontStack = (name) => { const f = FONTS[name] || FONTS[FONT_DEFAULT]; return `"${f.name}", ${f.fallback === 'cursive' ? '"Comic Sans MS", "Chalkboard SE", cursive' : f.fallback === 'serif' ? 'Georgia, serif' : '"Trebuchet MS", "Segoe UI", sans-serif'}`; };
/** the weight the family really has that is nearest to the one asked for */
export const fontWeight = (name, w) => (FONTS[name] || FONTS[FONT_DEFAULT]).w.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));
export const fontHref = (name) => { const f = FONTS[name]; return `https://fonts.googleapis.com/css2?family=${f.name.replace(/ /g, '+')}${f.w.length > 1 || f.w[0] !== 400 ? ':wght@' + f.w.join(';') : ''}&display=block`; };
// Google serves a family in slices by alphabet: letters outside plain Latin need their own slice
const extra = (text) => [...new Set((text || '').replace(/[\u0000-\u00ff\u2018-\u201d\u2013\u2014\u2026]/g, ''))].sort().join('').slice(0, 200);
const keyOf = (name, w, text) => name + '|' + fontWeight(name, w) + '|' + extra(text);

function sheet(name) {
  if (!sheets.has(name)) sheets.set(name, new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = fontHref(name); l.crossOrigin = 'anonymous'; l.onload = () => ok(true); l.onerror = () => { l.remove(); sheets.delete(name); ok(false); }; document.head.append(l); }));
  return sheets.get(name);
}
/** is it here now? */
export const fontNow = (name, weight, text) => ready.has(keyOf(name, weight, text));
/** settled either way: here, or not to be had for the moment */
export const fontSettled = (name, weight, text) => { const k = keyOf(name, weight, text); return ready.has(k) || Date.now() - (failed.get(k) ?? -1e9) < AGAIN; };
/** Promise<boolean>: true when the font can be drawn with. Never rejects, never takes longer than a few seconds. */
export function loadFont(name, weight = 400, text = '') {
  if (!FONTS[name]) name = FONT_DEFAULT; const k = keyOf(name, weight, text);
  if (ready.has(k)) return Promise.resolve(true); if (loads.has(k)) return loads.get(k); if (typeof document === 'undefined' || !document.fonts) return Promise.resolve(false);
  const face = async () => { if (!await sheet(name)) return false; const l = await document.fonts.load(`${fontWeight(name, weight)} 40px "${name}"`, 'Aa' + extra(text)); return l.length > 0; };
  const p = later(face().catch(() => false), WAIT).then((ok) => { loads.delete(k); ok ? (ready.add(k), failed.delete(k)) : failed.set(k, Date.now()); return ok; });
  loads.set(k, p); return p;
}
