// Small building blocks for the editor. el(), clamp(), esc(), coarse(), safely() and the set*() helpers come from the puzzle's js/ui/dom.js.
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ESC[c]);
/** Fingers or a mouse? Whatever was used last; before that, what the machine says it has. A laptop with a touch screen has both. */
let finger = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const told = [];
// The page is laid out for the other one only after the press is over: whatever is moved or drawn again under a finger that is down never gets its click.
let owed = false;
const tell = () => setTimeout(() => { if (owed) { owed = false; for (const g of told) g(finger); } }, 60);
window.addEventListener('pointerdown', (e) => { const f = e.pointerType !== 'mouse'; if (f !== finger) { finger = f; owed = true; } }, true);
for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, tell, true);
export const coarse = () => finger;
export const onCoarse = (g) => { told.push(g); };
/** Runs f; a module that is missing or broken must not take the editor down with it. */
let grumbles = 0;
export function safely(f, fallback) {
  try { const v = f(); return v === undefined ? fallback : v; } catch (e) { if (++grumbles < 20) console.warn('ui:', e); return fallback; }
}
/** These touch the DOM only when something changed: some of them run every frame. */
export function setText(n, s) { if (n._t !== s) { n._t = s; n.textContent = s; } }
export function setOn(n, cls, on) { on = !!on; const k = '_' + cls; if (n[k] !== on) { n[k] = on; n.classList.toggle(cls, on); } }
export function setHidden(n, h) { if (n.hidden !== !!h) n.hidden = !!h; }
export const clock = (s) => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Buttons of the site's clay kit (menu/clay-ui.css). kind: '' (paper), 'plain' (quiet plum), or a colour of the kit: 'pink', 'teal', ... */
export const btn = (act, label, kind = '', extra = '') => `<button type="button" class="pf-btn ps-btn ${kind === 'plain' ? 'ps-quiet' : kind}" data-act="${act}" ${extra}>${label}</button>`;
export const round = (act, icon, label, extra = '') => `<button type="button" class="pf-btn icon ps-round ps-quiet" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${ICON[icon]}</button>`;

const I = (d) => `<svg class="pf-ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  play: I('<path d="M17 11v26l20-13z" fill="currentColor"/>'),
  pause: I('<path d="M17 12v24M31 12v24" stroke-width="8"/>'),
  top: I('<path d="M12 12v24"/><path d="M36 12v24L19 24z" fill="currentColor"/>'),
  here: I('<path d="M8 13h32M8 35h32"/><path d="M8 19v10l9-5z" fill="currentColor" stroke-width="3"/><path d="M24 24h16"/>'),
  full: I('<path d="M10 18v-8h8M38 18v-8h-8M10 30v8h8M38 30v8h-8"/>'),
  plus: I('<path d="M24 10v28M10 24h28"/>'),
  close: I('<path d="M13 13l22 22M35 13 13 35"/>'),
  back: I('<path d="M29 10 15 24l14 14"/>'),
  down: I('<path d="M10 17l14 14 14-14"/>'),
  enter: I('<path d="M38 12v14H12M20 17l-9 9 9 9"/>'),
  help: I('<path d="M16 17a8 8 0 1 1 12 7c-3 2-4 3-4 6"/><path d="M24 38v.2" stroke-width="7"/>'),
  dice: I('<rect x="9" y="9" width="30" height="30" rx="8"/><path d="M18 18v.1M30 30v.1M30 18v.1M18 30v.1M24 24v.1" stroke-width="6"/>'),
  film: I('<rect x="7" y="13" width="24" height="22" rx="5"/><path d="M31 22l10-6v16l-10-6"/>'),
  cast: I('<path d="M16 17V8M32 17V8" stroke-width="8"/><circle cx="24" cy="27" r="13"/><path d="M19 25v.1M29 25v.1" stroke-width="6"/><path d="M20 33h8" stroke-width="3"/>'),
  set: I('<path d="M7 33h34M12 33V11h24v22"/><path d="M20 33V21h8v12" stroke-width="4"/>'),
  music: I('<path d="M18 34V12l20-4v21"/><circle cx="13" cy="34" r="5" fill="currentColor"/><circle cx="33" cy="30" r="5" fill="currentColor"/>'),
  shape: I('<rect x="8" y="8" width="17" height="32" rx="4"/><path d="M31 21h9v19H31"/>'),
  pen: I('<path d="M11 37l2-9L31 10l7 7-18 18z"/>'),
  copy: I('<rect x="9" y="9" width="21" height="21" rx="4"/><path d="M37 19v14a5 5 0 0 1-5 5H18"/>'),
  bin: I('<path d="M9 14h30M19 14V8h10v6M14 14l2 26h16l2-26"/>'),
  link: I('<path d="M20 28l8-8M22 14l4-4a8 8 0 0 1 12 12l-4 4M26 34l-4 4a8 8 0 0 1-12-12l4-4"/>'),
  camera: I('<rect x="7" y="14" width="34" height="25" rx="6"/><path d="M17 14l3-6h8l3 6"/><circle cx="24" cy="26" r="6"/>'),
};

/* ---- faces: a portrait is marched every time it is asked for, so ask once and keep a picture of it */
const BLOB = { rabbit: '#e98aa6', wombat: '#8a5a3c', penguin: '#2f5e73', goose: '#d8c9a4', cow: '#6d4a5e', hippo: '#9a7fae', bird: '#6f8fa6', elephant: '#7d8b94' };
const faces = new Map();
export function face(app, id) {
  let src = faces.get(id);
  if (src === undefined) {
    const f = app.figures;
    if (f && typeof f.portrait === 'function') {
      src = safely(() => { const c = f.portrait(id, 160); return c && c.width && c.toDataURL ? c.toDataURL('image/png') : ''; }, '');
      faces.set(id, src);
    }
  }
  return src ? `<img class="ps-face" alt="" src="${src}">` : `<i class="ps-face is-blob" style="background:${BLOB[id] || '#8a5a3c'}"></i>`;
}
