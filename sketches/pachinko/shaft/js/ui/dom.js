// Small building blocks for every screen. el(), num() and clamp01() are copied from poofighter/js/ui/dom.js.
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);
export const rgb = (c, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(255, v * k))).join(',')})`;
/** 12345 -> "12,345" */
export const fmt = (v) => String(Math.round(num(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const any = (list) => list[Math.floor(Math.random() * list.length)];
/** The same pick for the same number: a line must not change while it is being read. */
export const pick = (list, n) => list[Math.abs(Math.floor(num(n))) % list.length];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ESC[c]);
/** Fingers or a mouse? Whatever was used last; before that, what the machine says it has. A laptop with a touch screen has both. */
let finger = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const told = [];
const used = (f) => { if (f !== finger) { finger = f; for (const g of told) g(f); } };
window.addEventListener('pointerdown', (e) => used(e.pointerType !== 'mouse'), true);
window.addEventListener('pointermove', (e) => { if (finger && e.pointerType === 'mouse' && (e.movementX || e.movementY)) used(false); }, { capture: true, passive: true });
export const coarse = () => finger;
export const onCoarse = (g) => { told.push(g); };
/** Texts are written for fingers ("tap"); with a mouse the word is "click". */
export const words = (s) => (finger ? String(s) : String(s).replace(/\bTap\b/g, 'Click').replace(/\btap\b/g, 'click'));
/** Runs f; a module that is missing or broken must not take the menus down with it. */
export function safely(f, fallback) {
  try { const v = f(); return v === undefined ? fallback : v; } catch (e) { console.warn('ui:', e); return fallback; }
}
/** These touch the DOM only when something changed: the HUD runs every frame. */
export function setText(n, s) { if (n._t !== s) { n._t = s; n.textContent = s; } }
export function setOn(n, cls, on) { on = !!on; const k = '_' + cls; if (n[k] !== on) { n[k] = on; n.classList.toggle(cls, on); } }
export function setHidden(n, h) { if (n.hidden !== !!h) n.hidden = !!h; }

/** A clay button (/menu/clay-ui.css). kind: '' (paper), 'pink', 'yel', 'mint', 'sky', 'tan'..., with 'sm' or 'lg'. */
export const btn = (act, label, kind = '', extra = '') => `<button type="button" class="pf-btn ${kind}" data-act="${act}" ${extra}>${label}</button>`;

/** Line drawings for the round buttons. */
const I = (d) => `<svg class="pf-ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  pause: I('<path d="M17 12v24M31 12v24" stroke-width="8"/>'),
  retry: I('<path d="M37 24a13 13 0 1 1-4-9.500"/><path d="M35 6v10H25"/>'),
  plus: I('<path d="M24 11v26M11 24h26"/>'),
  minus: I('<path d="M11 24h26"/>'),
  left: I('<path d="M29 10 15 24l14 14"/>'),
  right: I('<path d="M19 10l14 14-14 14"/>'),
  fast: I('<path d="M9 12l12 12L9 36zM25 12l12 12-12 12z" fill="currentColor"/>'),
  tick: I('<path d="M12 25l8 9 16-20" stroke-width="8"/>'),
  lock: I('<path d="M15 22v-6a9 9 0 0 1 18 0v6"/><rect x="11" y="22" width="26" height="18" rx="5" fill="currentColor"/>'),
  look: I('<path d="M5 24q19-26 38 0-19 26-38 0z" stroke-width="5"/><circle cx="24" cy="24" r="6.500" fill="currentColor"/>'),
  full: I('<path d="M10 18v-8h8M38 18v-8h-8M10 30v8h8M38 30v8h-8"/>'),
  sound: I('<path d="M8 19v10h6l9 7V12l-9 7z" fill="currentColor"/><path d="M31 18a8 8 0 0 1 0 12M36 12a16 16 0 0 1 0 24"/>'),
  mute: I('<path d="M8 19v10h6l9 7V12l-9 7z" fill="currentColor"/><path d="M31 19l10 10M41 19 31 29"/>'),
};
