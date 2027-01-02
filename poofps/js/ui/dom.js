// Small building blocks for the screens (from poodig/js/ui/dom.js).
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const upper = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
/** 83.4 -> 1:23 */
export const clock = (s) => { s = Math.max(0, Math.round(num(s))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** A finger, or keys and a mouse? Whatever was used last. Nothing used yet: no finger (the touch controls wait for one), but `likely()` guesses for the help page. */
let finger = false, said = false; const told = [];
const guess = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** a telephone or a tablet: no keyboard to share */
export const phone = guess;
const used = (f) => { said = true; if (f !== finger) { finger = f; for (const g of told) g(f); } };
addEventListener('pointerdown', (e) => { if (!e.pfPad) used(e.pointerType === 'touch' || e.pointerType === 'pen'); }, true);
addEventListener('keydown', (e) => { if (!e.pfPad && e.isTrusted) used(false); }, true);
export const coarse = () => finger;
export const onCoarse = (g) => { told.push(g); };
export const likely = () => (window.pfPad && window.pfPad.active ? 'pad' : said ? (finger ? 'touch' : 'keys') : window.pfPad && window.pfPad.connected ? 'pad' : guess ? 'touch' : 'keys');

/** Runs f; a part that is missing or broken must not take the menus down with it. */
export function safely(f, fallback) { try { const v = f(); return v === undefined ? fallback : v; } catch (e) { console.warn('[ui]', e); return fallback; } }

/** A clay button of the site's menu kit (/menu/CLAY-UI.md). */
export const btn = (act, label, kind = '', extra = '') => `<button type="button" class="pf-btn ${kind}" data-act="${act}" ${extra}>${label}</button>`;
export const cap = (label) => `<kbd class="pf-key">${label}</kbd>`;
const I = (d) => `<svg class="pf-ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  left: I('<path d="M30 11L16 24l14 13"/>'), right: I('<path d="M18 11l14 13-14 13"/>'),
  pause: I('<path d="M17 12v24M31 12v24" stroke-width="8"/>'), plus: I('<path d="M24 11v26M11 24h26"/>'), minus: I('<path d="M11 24h26"/>'),
  map: I('<path d="M8 13l10-4 12 5 10-4v26l-10 4-12-5-10 4zM18 9v26M30 14v26" stroke-width="4.5"/>'), view: I('<circle cx="21" cy="21" r="12"/><path d="M30 30l10 10"/>'),
};
