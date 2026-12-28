// Small helpers shared by every ui file: element builder, colour maths, preferences.

/** h('button', {class, onclick, 'aria-label', html}, ...children) */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const k of Object.keys(attrs)) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'html') el.innerHTML = v;
      else if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') for (const s of Object.keys(v)) el.style.setProperty(s, v[s]);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c);
  return el;
}

/** The way back to the main page: the same lump on every page of the site (/menu/clay-ui.js). */
export const home = () => (window.pfClay ? window.pfClay.home() : h('a', { href: '/' }, 'Poop Friends'));

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const css = (c) => `rgb(${c.map((v) => Math.round(clamp(v) * 255)).join(' ')})`;
export const lerp3 = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t);

export function hsv2rgb(hue, s, v) {
  const f = (n) => { const k = (n + hue * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)];
}
export function rgb2hsv([r, g, b]) {
  const v = Math.max(r, g, b), c = v - Math.min(r, g, b);
  let hue = 0;
  if (c) hue = v === r ? ((g - b) / c) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return [((hue / 6) + 1) % 1, v ? c / v : 0, v];
}
export const toHex = (c) => '#' + c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
export function fromHex(s) {
  let t = s.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(t)) t = t.replace(/./g, '$&$&');
  if (!/^[0-9a-f]{6}$/i.test(t)) return null;
  return [0, 2, 4].map((i) => parseInt(t.slice(i, i + 2), 16) / 255);
}

/** Chrome preferences only (never the painting). Private browsing may refuse storage: then nothing is kept. */
export const prefs = {
  get(k, d) { try { const v = localStorage.getItem('poopainter.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('poopainter.' + k, JSON.stringify(v)); } catch { /* fine */ } },
};

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
