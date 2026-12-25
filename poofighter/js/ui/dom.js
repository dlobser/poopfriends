// Small building blocks every screen uses: elements, key caps, icons, and drawing through app.art with
// a fallback, because the art module may be missing.
import { KEYS, KEY_LABEL, CAST_BY_ID, FOOD_BY_ID, POO } from '../core/catalog.js';

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);
export const rgb = (c, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join(',')})`;

/** A key cap in player i's colour. */
export const cap = (i, btn, cls = '') => `<kbd class="pf-cap pf-p${i} ${cls}">${KEY_LABEL(KEYS[i][btn])}</kbd>`;
/** A cap for a key that belongs to nobody (Enter, Tab...). */
export const capText = (text) => `<kbd class="pf-cap pf-cap-any">${text}</kbd>`;

export const TOILET = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M8 6h15a3 3 0 0 1 3 3v24H8a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="#fff" stroke="#6b4527" stroke-width="3"/>
  <path d="M10 12h7" stroke="#e5b53a" stroke-width="4" stroke-linecap="round"/>
  <path d="M20 34h38c0 11-7 17-15 18l2 8H23l2-9c-4-3-6-9-5-17z" fill="#fff" stroke="#6b4527" stroke-width="3" stroke-linejoin="round"/>
  <rect x="17" y="28" width="44" height="8" rx="4" fill="#f3e6d2" stroke="#6b4527" stroke-width="3"/>
  <path d="M27 43c1 4 3 6 6 7" stroke="#cfdbe6" stroke-width="4" stroke-linecap="round" fill="none"/></svg>`;

export const FLY = `<svg viewBox="0 0 60 50" aria-hidden="true">
  <g fill="#dff1ff" stroke="#54708a" stroke-width="2" opacity=".9">
    <ellipse class="pf-wing" cx="19" cy="15" rx="9" ry="15" transform="rotate(-38 19 15)"/>
    <ellipse class="pf-wing" cx="41" cy="15" rx="9" ry="15" transform="rotate(38 41 15)"/></g>
  <ellipse cx="30" cy="30" rx="12" ry="15" fill="#2d2a33"/><path d="M20 32h20M22 38h16" stroke="#5b5566" stroke-width="3"/>
  <circle cx="24" cy="18" r="6.5" fill="#d8402c"/><circle cx="36" cy="18" r="6.5" fill="#d8402c"/>
  <circle cx="22.500" cy="16" r="2" fill="#fff"/><circle cx="34.500" cy="16" r="2" fill="#fff"/></svg>`;

export const ART = {
  app: null,
  checked: {},      // kinds of picture the art module has proved it can draw

  /** Runs art[fn]; if nothing got painted, paints the fallback instead. */
  draw(fn, canvas, args, fallback) {
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    const art = this.app.art;
    if (art && !art.isStub) {
      try {
        art[fn](canvas, ...args);
        if (this.checked[fn]) return;
        // reading pixels back is slow, so only until it has worked once
        const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        for (let k = 3; k < d.length; k += 68) if (d[k]) { this.checked[fn] = true; return; }
      } catch (err) { /* fall through */ }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    fallback(g, canvas.width, canvas.height);
  },

  portrait(canvas, id, opts = {}) {
    const c = CAST_BY_ID[id];
    if (!c) return;
    this.draw('portrait', canvas, [id, { pose: 'idle', facing: 1, bg: true, ...opts }], (g, w, h) => {
      const r = Math.min(w, h) * 0.4;
      if (opts.bg !== false) { g.fillStyle = rgb(c.accent); g.fillRect(0, 0, w, h); }
      disc(g, w / 2, h / 2, r, rgb(c.color));
      letter(g, c.name[0], w / 2, h / 2, r * 1.2, '#4a2a13');
    });
  },
  food(canvas, id) {
    const f = FOOD_BY_ID[id];
    if (!f) return;
    this.draw('foodIcon', canvas, [id], (g, w, h) => {
      disc(g, w / 2, h / 2, w * 0.4, rgb(f.color, 1.4));
      letter(g, f.name[0], w / 2, h / 2, w * 0.5, '#fff');
    });
  },
  poo(canvas, id, color = [0.36, 0.24, 0.1]) {
    if (!POO[id]) return;
    this.draw('pooIcon', canvas, [id, color], (g, w, h) => {
      disc(g, w / 2, h / 2, w * 0.38, rgb(color));
      letter(g, POO[id].name[0], w / 2, h / 2, w * 0.45, '#fff');
    });
  },
};

function disc(g, x, y, r, fill) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill; g.fill();
  g.lineWidth = r * 0.1; g.strokeStyle = '#4a2a13'; g.stroke();
}
function letter(g, s, x, y, size, fill) {
  g.fillStyle = fill; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${size}px "Arial Black", Impact, system-ui`;
  g.fillText(s, x, y + size * 0.05);
}

/** A column (or row) of buttons that the keyboard, a pad and the mouse all drive. */
export function menuOf(root, onPick) {
  const items = [...root.querySelectorAll('[data-act]')];
  let at = 0;
  const show = () => items.forEach((b, k) => b.classList.toggle('is-on', k === at));
  items.forEach((b, k) => {
    b.addEventListener('pointerenter', () => { at = k; show(); });
    b.addEventListener('click', () => onPick(b.dataset.act));
  });
  return {
    reset() { at = 0; show(); },
    move(d) { at = (at + d + items.length) % items.length; show(); },
    pick() { onPick(items[at].dataset.act); },
  };
}
