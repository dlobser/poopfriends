// Card Shop's page: small tools for making elements, the pictures on the buttons, and a queue that draws pictures only for what is in view.

/** el('button.pf-btn.pink', { onclick, title, style: {...} }, ...children) */
export function el(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (name === 'button') e.type = 'button';
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'style') for (const [p, x] of Object.entries(v)) p.startsWith('--') ? e.style.setProperty(p, x) : (e.style[p] = x);
    else if (k === 'html') e.innerHTML = v;
    else if (k in e && !k.startsWith('aria') && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
}

// One colour (the words' own) for small buttons; the drawer buttons get pictures with colours of their own.
const L = (d, w = 3) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const F = (d, c = 'currentColor') => `<path d="${d}" fill="${c}"/>`;
const ICONS = {
  undo: L('M9 5 4 10l5 5M4.500 10H14a5.500 5.500 0 0 1 0 11h-3'), redo: L('M15 5l5 5-5 5M19.500 10H10a5.500 5.500 0 0 0 0 11h3'), menu: L('M4 6h16M4 12h16M4 18h16', 3.4), close: L('M6 6l12 12M18 6 6 18', 3.600), plus: L('M12 4.500v15M4.500 12h15', 3.800),
  flip: F('M10 4v16L2 20zM14 4v16l8 0z') + L('M12 3v18', 1.6), up: F('M9 9h12v12H9z') + `<path d="M3 3h12v4H7v8H3z" fill="currentColor" opacity=".45"/>`, down: `<path d="M9 9h12v12H9z" fill="currentColor" opacity=".45"/>` + F('M3 3h12v12H3z'),
  copy: F('M8 8h13v13H8z') + L('M4.500 16V4.500H16', 2.800), bin: F('M5 8h14l-1.200 13H6.200z') + L('M4 5.500h16M9.500 3h5', 2.800), pencil: F('M4 20l1.200-5L16 4.200a2 2 0 0 1 2.800 0l1 1a2 2 0 0 1 0 2.800L9 18.800z'), dice: `<path fill-rule="evenodd" d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM8 6.200a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zM16 6.200a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zM12 10.100a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zM8 14a1.900 1.900 0 1 0 0 3.800A1.900 1.900 0 0 0 8 14zM16 14a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800z" fill="currentColor"/>`,
  guides: `<path d="M3 3h18v18H3z" fill="none" stroke="currentColor" stroke-width="2.200"/><path d="M7 7h10v10H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="2.600 2.200"/>`, pair: F('M2.500 5.500 11 4v16l-8.500-1.500zM21.500 5.500 13 4v16l8.500-1.500z'),
  size: L('M9 4H4v5M15 20h5v-5M4.500 4.500l15 15', 2.800), turn: L('M19 12a7 7 0 1 1-2.600-5.400M17 3v4.200h-4.200', 2.800), wrap: L('M8 7l-5 5 5 5M16 7l5 5-5 5', 2.800), save: L('M12 3v11M7 10l5 5 5-5M4 20h16'), open: F('M2.500 5h7l2 2.500h10V20h-19z'), link: L('M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.600-5.600L12 7M14 10a4 4 0 0 0-6-.4l-3 3A4 4 0 0 0 10.600 18L12 17', 2.800),
  play: F('M7 4l13 8-13 8z'),
  image: `<path fill-rule="evenodd" d="M3 4h18v16H3zM5.500 6.500v9l4-4 3.500 3.500 2.500-2 3 2.500v-9z" fill="currentColor"/>`, cards: F('M4 6l9-3 5 15-9 3z') + `<path d="M15.500 5.500 20 7v13h-6z" fill="currentColor" opacity=".5"/>`,
};
export const icon = (n) => { const s = el('span.ico', { html: `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>` }); return s; };
// The bar's pictures: lumps of clay, 48 x 48. A light edge and a shadow come from CSS.
const poo = 'M24 6c4 2 5.500 5 4.300 8.500 5.200.600 8 3.700 7.600 8.500 4.800 1.200 7.100 4.300 7.100 8.500C43 37 38 41 24 41S5 37 5 31.500c0-4.200 2.300-7.300 7.100-8.500-.400-4.800 2.400-7.900 7.600-8.500C20.500 11 23 9.500 24 6z';
const BAR = {
  friends: `<path d="M16 17C11 4 17 1 21 15zM32 17C37 4 31 1 27 15z" fill="#E07A93"/><circle cx="24" cy="28" r="15" fill="#F3B3BC"/><circle cx="18.500" cy="26" r="4" fill="#fff"/><circle cx="29.500" cy="26" r="4" fill="#fff"/><circle cx="19.500" cy="26.500" r="2.100" fill="#432536"/><circle cx="28.500" cy="26.500" r="2.100" fill="#432536"/><path d="M18 33c3.500 4.500 8.500 4.500 12 0z" fill="#432536"/>`,
  things: `<path d="${poo}" fill="#96603C"/><path d="M14 24c7 2.500 13 2 20-1M10 34c9 3 19 3 28-.500" stroke="#6B3B26" stroke-width="2.600" fill="none" stroke-linecap="round"/>`,
  ground: `<path d="M5 9h38v30H5z" fill="#7CC4E8"/><circle cx="33" cy="18" r="5.500" fill="#F8BC34"/><path d="M5 39V30c8-8 14-6 19 0 6-5 13-5 19 1v8z" fill="#6CC08C"/>`,
  paint: `<path d="M30 5l12 8-14 17-9-7z" fill="#F8BC34"/><path d="M19 23l9 7-3 4.500-9.500-6.500z" fill="#F6EBD6"/><path d="M16 28.500l8.500 6C22 42 14 43 6 42c4-2 4-10 10-13.500z" fill="#6B3B26"/>`,
  words: `<path d="M4 38 15 9h7l11 29h-7l-2-6H13l-2 6zM15 26h7l-3.500-10z" fill="#F0307F" fill-rule="evenodd"/><path d="M38 22a8 8 0 1 0 0 16c1.500 0 2.500-.500 3-1v1h4V22h-4v1c-.500-.500-1.500-1-3-1zm.500 4.500a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7z" fill="#73397A" fill-rule="evenodd"/>`,
  size: `<path d="M6 32 32 6l10 10-26 26z" fill="#F8BC34"/><path d="M13 27l4 4M18 22l6 6M23 17l4 4M28 12l6 6" stroke="#432536" stroke-width="2.600" stroke-linecap="round"/>`,
  share: `<path d="M6 9h15v31H6z" fill="#F6EBD6"/><path d="M21 9l15-5v31l-15 5z" fill="#F0307F"/><path d="M28.500 24c-5-4-4-8.500-1-8 1 .200 1.500 1 1.700 1.800.500-1.200 1.500-2.400 2.800-2.600 3-.500 3 4.300-3.500 8.800z" fill="#fff"/><path d="M40 13c3 3 3 9 0 12M43.500 9c5 5 5 15 0 20" stroke="#F8BC34" stroke-width="2.800" fill="none" stroke-linecap="round"/>`,
  print: `<path d="M13 5h22v12H13z" fill="#F6EBD6"/><path d="M5 16h38v18H5z" fill="#3D9DC8"/><path d="M12 27h24v16H12z" fill="#F6EBD6"/><path d="M16.500 33h15M16.500 38h10" stroke="#432536" stroke-width="2.400" stroke-linecap="round"/><circle cx="37.500" cy="21" r="2" fill="#F8BC34"/>`,
};
export const picto = (n) => el('span.picto', { html: `<svg viewBox="0 0 48 48" aria-hidden="true">${BAR[n]}</svg>` });

/** Pictures drawn a few at a time and only for what is in view (or nearly). It asks again on every scroll and after every picture, so
 *  nothing depends on frames being drawn. A job that never comes back stops counting after a while. */
export function createPump(root, n = 2) {
  const jobs = []; let busy = 0, dead = false, set = 0;
  const near = (e, R) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > R.top - 200 && r.top < R.bottom + 260 && r.right > R.left - 120 && r.left < R.right + 200; };
  function pump() {
    set = 0; if (dead || busy >= n || !jobs.length) return;
    const R = root.getBoundingClientRect(); if (!R.width) return;
    while (busy < n) {
      const i = jobs.findIndex((j) => near(j.at, R)); if (i < 0) return;
      const [j] = jobs.splice(i, 1); busy++;
      Promise.race([Promise.resolve().then(() => !dead && j.run()), new Promise((r) => setTimeout(r, 20000))]).catch((e) => console.log('Card Shop: a small picture failed', e)).finally(() => { busy--; soon(); });
    }
  }
  const soon = () => { if (!set && !dead) set = setTimeout(pump, 0); };
  root.addEventListener('scroll', soon, { passive: true });
  return { add(at, run) { jobs.push({ at, run }); soon(); }, soon, /** how many are being drawn or are in view and waiting */ get left() { const R = root.getBoundingClientRect(); return busy + jobs.filter((j) => near(j.at, R)).length; }, end() { dead = true; jobs.length = 0; root.removeEventListener('scroll', soon); } };
}

/** draw a studio sprite into a w x h tile, fitted by the thing's own box */
export function fitSprite(cv, sp, box, pad = 0.06) {
  if (!sp || !sp.img) return false;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  const b = box && box.w > 0 && box.h > 0 ? box : { w: sp.img.width / sp.ppu, h: sp.img.height / sp.ppu, ax: sp.ax / sp.ppu, ay: sp.ay / sp.ppu };
  const s = Math.min(W * (1 - pad * 2) / b.w, H * (1 - pad * 2) / b.h), x = (W - b.w * s) / 2 + b.ax * s, y = (H - b.h * s) / 2 + b.ay * s, k = s / sp.ppu;
  g.drawImage(sp.img, x - sp.ax * k, y - sp.ay * k, sp.img.width * k, sp.img.height * k); return true;
}
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const dpr = () => Math.min(2, window.devicePixelRatio || 1);
export function download(blob, name) { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
/** small settings: never throws */
export const keep = { get(k, d) { try { const v = localStorage.getItem('poocards.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('poocards.' + k, JSON.stringify(v)); } catch { /* no storage */ } } };
