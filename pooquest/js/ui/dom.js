// Small building blocks for every screen (from ../poohorde/js/ui/dom.js).
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v) => clamp(num(v), 0, 1);
export const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ESC[c]);
/** Runs f; a module that is missing or broken must not take the menus down with it. */
export function safely(f, fallback) { try { const v = f(); return v === undefined ? fallback : v; } catch (e) { console.warn('ui:', e); return fallback; } }

/** Fingers, a mouse or a controller? Whatever was used last; before that, what the machine says it has. A laptop with a touch screen has both. */
let finger = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, pad = false;
const told = [], tell = () => { for (const g of told) g(coarse()); };
const used = (f) => { if (f === finger && !pad) return; finger = f; pad = false; tell(); };
addEventListener('pointerdown', (e) => used(e.pointerType !== 'mouse'), true);
addEventListener('pointermove', (e) => { if (finger && e.pointerType === 'mouse' && (e.movementX || e.movementY)) used(false); }, { capture: true, passive: true });
export const coarse = () => finger && !pad;
/** A controller was used last (until a key, a finger or a mouse button is). */
export const padOn = () => pad;
export const setPad = (v) => { if (pad !== v) { pad = v; tell(); } };
/** The controller in hand: what its buttons are called, whether its d-pad is free while a stick walks (js/ui/padread.js). */
let kind = { names: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', select: 'Select', start: 'Start' }, two: false };
export const padTwo = () => kind.two;
export const padName = (b) => kind.names[b] || b;
export const setPadKind = (names, two) => { if (kind.two === two && kind.names === names) return; kind = { names, two }; tell(); };
/** Told whenever coarse(), padOn() or the kind of controller changes. */
export const onCoarse = (g) => { told.push(g); };

/** These touch the DOM only when something changed: the HUD runs every frame. */
export function setText(n, s) { s = String(s); if (n._t !== s) { n._t = s; n.textContent = s; } }
export function setHTML(n, s) { if (n._h !== s) { n._h = s; n.innerHTML = s; return true; } return false; }
export function setOn(n, cls, on) { on = !!on; const k = '_' + cls; if (n[k] !== on) { n[k] = on; n.classList.toggle(cls, on); } }
export function setHidden(n, h) { if (n.hidden !== !!h) n.hidden = !!h; }
export function setOff(n, off) { setOn(n, 'off', off); }

/** A clay button of the menu kit. kind: its colour and size there. act: what index.js does with it. */
export const btn = (act, label, kind = '', extra = '') => `<button type="button" class="pf-btn ${kind}" data-act="${act}" ${extra}>${label}</button>`;
export const cap = (label) => `<kbd class="pf-key">${esc(label)}</kbd>`;
const PLAIN = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', ShiftLeft: 'Shift', ShiftRight: 'Shift', Escape: 'Esc', Backquote: '~' };
export const keyName = (code) => PLAIN[code] || String(code).replace(/^(Key|Digit)/, '');

/** 45 s, 10 minutes, 8 hours */
export function howLong(s) { s = Math.max(0, num(s)); return s < 90 ? many(Math.round(s), 'second') : s < 5400 ? many(Math.round(s / 60), 'minute') : many(Math.round(s / 360) / 10, 'hour'); }

const I = (d) => `<svg class="pf-ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  pause: I('<path d="M17 12v24M31 12v24" stroke-width="8"/>'), plus: I('<path d="M24 11v26M11 24h26"/>'), minus: I('<path d="M11 24h26"/>'), close: I('<path d="M13 13l22 22M35 13 13 35"/>'),
  full: I('<path d="M10 18v-8h8M38 18v-8h-8M10 30v8h8M38 30v8h-8"/>'),
};
