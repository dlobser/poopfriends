// Small building blocks for every screen. el(), num() and clamp01() are copied from poofighter/js/ui/dom.js.
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);
export const rgb = (c, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(255, v * k))).join(',')})`;
/** Strokes against par, as golf writes it: -3 -> "\u22123", 0 -> "level", 2 -> "+2" */
export const vs = (d) => (d > 0 ? '+' + d : d < 0 ? '\u2212' + -d : 'level');
export const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
export const any = (list) => list[Math.floor(Math.random() * list.length)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ESC[c]);
/** Fingers or a mouse? Whatever was used last; before that, what the machine says it has. A laptop with a touch screen has both. */
let finger = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const told = [];
const used = (f) => { if (f !== finger) { finger = f; for (const g of told) g(f); } };
window.addEventListener('pointerdown', (e) => used(e.pointerType !== 'mouse'), true);
window.addEventListener('pointermove', (e) => { if (finger && e.pointerType === 'mouse' && (e.movementX || e.movementY)) used(false); }, { capture: true, passive: true });
/** A controller, if that was used last (js/pad.js says so). The texts then name its buttons. */
let withPad = false;
export const pad = () => withPad;
export function usePad(on) { if (on !== withPad) { withPad = on; for (const g of told) g(coarse()); } }
export const coarse = () => finger && !withPad;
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

/** A clay button of the site's menu kit (/menu/clay-ui.css). kind: '' (paper), or the kit's words: 'pink', 'yel', 'lg pink' ... */
export const btn = (act, label, kind = '', extra = '') => `<button type="button" class="pf-btn ${kind}" data-act="${act}" ${extra}>${label}</button>`;

/** Line drawings for the round buttons. */
const I = (d) => `<svg class="pf-ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  pause: I('<path d="M17 12v24M31 12v24" stroke-width="8"/>'),
  plus: I('<path d="M24 11v26M11 24h26"/>'),
  minus: I('<path d="M11 24h26"/>'),
  left: I('<path d="M29 10 15 24l14 14"/>'),
  right: I('<path d="M19 10l14 14-14 14"/>'),
  look: I('<path d="M5 24q19-26 38 0-19 26-38 0z" stroke-width="5"/><circle cx="24" cy="24" r="6.500" fill="currentColor"/>'),
  full: I('<path d="M10 18v-8h8M38 18v-8h-8M10 30v8h8M38 30v8h-8"/>'),
  sound: I('<path d="M8 19v10h6l9 7V12l-9 7z" fill="currentColor"/><path d="M31 18a8 8 0 0 1 0 12M36 12a16 16 0 0 1 0 24"/>'),
  mute: I('<path d="M8 19v10h6l9 7V12l-9 7z" fill="currentColor"/><path d="M31 19l10 10M41 19 31 29"/>'),
};
