// Small building blocks for every screen. (From poodrain/js/ui/dom.js.)
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);
export const rgb = (c, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(255, v * k))).join(',')})`;
export const any = (list) => list[Math.floor(Math.random() * list.length)];
/** 83.4 -> "1:23.4", 41.27 -> "41.3 s" */
export const clock = (s) => { const t = Math.round(num(s) * 10) / 10; return t >= 60 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}` : `${t.toFixed(1)} s`; };
/** Fingers or a mouse? Whatever was used last; before that, what the machine says it has. A laptop with a touch screen has both. */
let finger = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const told = [];
const used = (f) => { if (f !== finger) { finger = f; for (const g of told) g(f); } };
window.addEventListener('pointerdown', (e) => used(e.pointerType !== 'mouse'), true);
window.addEventListener('keydown', (e) => { if (!e.pfPad && e.isTrusted) used(false); }, true);
export const coarse = () => finger;
export const onCoarse = (g) => { told.push(g); };
/** Runs f; a module that is missing or broken must not take the menus down with it. */
export function safely(f, fallback) { try { const v = f(); return v === undefined ? fallback : v; } catch (e) { console.warn('ui:', e); return fallback; } }
/** These touch the DOM only when something changed: the HUD runs every frame. */
export function setText(n, s) { if (n._t !== s) { n._t = s; n.textContent = s; } }
export function setOn(n, cls, on) { on = !!on; const k = '_' + cls; if (n[k] !== on) { n[k] = on; n.classList.toggle(cls, on); } }
export function setHidden(n, h) { h = !!h; if (n._h !== h || n.hidden !== h) { n._h = h; n.hidden = h; } }

/** A clay button of the site's menu kit (/menu/CLAY-UI.md). kind: '' (paper), or any of the kit's words for one ('pink lg', 'yel', ...). */
export const btn = (act, label, kind = '', extra = '') => `<button type="button" class="pf-btn ${kind}" data-act="${act}" ${extra}>${label}</button>`;
/** A key cap. */
export const cap = (label) => `<kbd class="pf-key">${label}</kbd>`;

/** Line drawings for the round buttons. */
const I = (d) => `<svg class="pf-ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  goL: I('<path d="M40 24H9M22 11 9 24l13 13" stroke-width="7"/>'), goR: I('<path d="M8 24h31M26 11l13 13-13 13" stroke-width="7"/>'),
  pause: I('<path d="M17 12v24M31 12v24" stroke-width="8"/>'), plus: I('<path d="M24 11v26M11 24h26"/>'), minus: I('<path d="M11 24h26"/>'),
  left: I('<path d="M29 10 15 24l14 14" stroke-width="8"/>'), right: I('<path d="M19 10l14 14-14 14" stroke-width="8"/>'), full: I('<path d="M10 18v-8h8M38 18v-8h-8M10 30v8h8M38 30v8h-8"/>'),
};
ICON.look = I('<path d="M5 24q19-24 38 0-19 24-38 0z"/><circle cx="24" cy="24" r="5" fill="currentColor"/>');
/** 12500 -> "12,500" */
export const fmt = (n) => String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
