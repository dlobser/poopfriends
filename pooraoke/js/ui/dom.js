// Small building blocks for the control desk. el(), esc(), clock(), the set*() helpers and the way faces are kept come from the Studio's js/ui/dom.js.
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const num = (v, or = 0) => (Number.isFinite(v) ? v : or);
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ESC[c]);
export const clock = (s) => { s = Math.max(0, Math.floor(num(s))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Fingers or a mouse? Whatever was used last; before that, what the machine says it has. */
let finger = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true);
export const coarse = () => finger;

let grumbles = 0;
const grumble = (e) => { if (++grumbles < 20) console.warn('ui:', e); };
/** Runs f; a module that is missing or broken must not take the desk down with it. */
export function safely(f, fallback) { try { const v = f(); return v === undefined || v === null ? fallback : v; } catch (e) { grumble(e); return fallback; } }
/** The same for something that may answer later. Never rejects. */
export async function later(f, fallback) { try { const v = await f(); return v === undefined || v === null ? fallback : v; } catch (e) { grumble(e); return fallback; } }

/** These touch the page only when something changed: some of them run every frame. */
export function setText(n, s) { if (n._t !== s) { n._t = s; n.textContent = s; } }
export function setHtml(n, s) { if (n._h !== s) { n._h = s; n.innerHTML = s; } }
export function setOn(n, cls, on) { on = !!on; const k = '_' + cls; if (n[k] !== on) { n[k] = on; n.classList.toggle(cls, on); } }
export function setHidden(n, h) { if (n.hidden !== !!h) n.hidden = !!h; }
export function setAttr(n, a, v) { v = String(v); const k = '_a' + a; if (n[k] !== v) { n[k] = v; n.setAttribute(a, v); } }
/** the filled part of a groove */
export function setFill(n, f) { const p = (clamp(num(f), 0, 1) * 100).toFixed(1) + '%'; if (n._p !== p) { n._p = p; n.style.setProperty('--p', p); } }

const I = (d) => `<svg class="pf-ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  play: I('<path d="M17 11v26l20-13z" fill="currentColor"/>'),
  pause: I('<path d="M17 12v24M31 12v24" stroke-width="8"/>'),
  restart: I('<path d="M12 12v24"/><path d="M36 12v24L19 24z" fill="currentColor"/>'),
  skip: I('<path d="M36 12v24"/><path d="M12 12v24l17-12z" fill="currentColor"/>'),
  wait: I('<path d="M12 24v.1M24 24v.1M36 24v.1" stroke-width="8"/>'),
  full: I('<path d="M10 18v-8h8M38 18v-8h-8M10 30v8h8M38 30v8h-8"/>'),
  plus: I('<path d="M24 10v28M10 24h28"/>'),
  minus: I('<path d="M10 24h28"/>'),
  close: I('<path d="M13 13l22 22M35 13 13 35"/>'),
  tick: I('<path d="M10 25l10 10 18-22"/>'),
  up: I('<path d="M10 30l14-14 14 14"/>'),
  down: I('<path d="M10 18l14 14 14-14"/>'),
  right: I('<path d="M18 10l14 14-14 14"/>'),
  find: I('<circle cx="21" cy="21" r="11"/><path d="M30 30l9 9"/>'),
  folder: I('<path d="M7 37V12h12l4 5h18v20z"/>'),
  list: I('<path d="M11 41V7h18l9 9v25z"/><path d="M19 23h11M19 32h11" stroke-width="4"/>'),
  help: I('<path d="M15 17a9 9 0 1 1 13 8c-3 1.5-4 3-4 6"/><path d="M24 40v.1" stroke-width="7"/>'),
  dice: I('<rect x="9" y="9" width="30" height="30" rx="8"/><path d="M18 18v.1M30 30v.1M30 18v.1M18 30v.1M24 24v.1" stroke-width="6"/>'),
  music: I('<path d="M18 34V12l20-4v21"/><circle cx="13" cy="34" r="5" fill="currentColor"/><circle cx="33" cy="30" r="5" fill="currentColor"/>'),
  queue: I('<path d="M20 13h20M20 24h20M20 35h20"/><path d="M9 13v.1M9 24v.1M9 35v.1" stroke-width="7"/>'),
  cast: I('<path d="M16 17V8M32 17V8" stroke-width="8"/><circle cx="24" cy="27" r="13"/><path d="M19 25v.1M29 25v.1" stroke-width="6"/><path d="M20 33h8" stroke-width="3"/>'),
  set: I('<path d="M6 39h36"/><path d="M8 9h32v4c-4 9-7 14-9 26M8 9v4c4 9 7 14 9 26"/>'),
  show: I('<path d="M12 8v32M24 8v32M36 8v32" stroke-width="4"/><path d="M12 30v.1M24 16v.1M36 26v.1" stroke-width="12"/>'),
  words: I('<path d="M7 14h34M7 25h22"/><path d="M7 36h28" stroke-width="3"/>'),
  screen: I('<rect x="6" y="9" width="36" height="24" rx="4"/><path d="M16 41h16"/>'),
  mic: I('<rect x="17" y="6" width="14" height="22" rx="7" fill="currentColor"/><path d="M10 23a14 14 0 0 0 28 0M24 37v5"/>'),
  // the things the friends can be told to do
  poop: I('<path d="M25 7c5 3 5 7 1 9 7 0 9 6 5 9 7 0 9 8 3 11H14c-6-3-4-11 3-11-4-4-1-8 3-9 4-1 6-4 5-9z" fill="currentColor" stroke-width="3"/>'),
  squirt: I('<path d="M8 34C10 17 24 9 40 14" stroke-width="7"/><path d="M18 38c1-9 9-15 18-14M39 34v.1M28 39v.1" stroke-width="6"/>'),
  flood: I('<path d="M5 17c6-7 12 7 19 0s13 7 19 0M5 29c6-7 12 7 19 0s13 7 19 0M5 41c6-7 12 7 19 0s13 7 19 0"/>'),
  fart: I('<path d="M15 34a8 8 0 0 1 0-16 10 10 0 0 1 19-1 8 8 0 0 1 0 17z" fill="currentColor"/><path d="M10 42h11M29 42h8" stroke-width="4"/>'),
  jump: I('<path d="M24 32V8M13 18 24 7l11 11"/><path d="M12 41h24"/>'),
  spin: I('<path d="M38 24a14 14 0 1 1-5-11"/><path d="M36 5v10H26"/>'),
  cheer: I('<path d="M24 6l5 12 13 1-10 8 3 13-11-7-11 7 3-13L6 19l13-1z" fill="currentColor" stroke-width="3"/>'),
  mop: I('<path d="M38 6 24 25"/><path d="M15 22l18 11M13 25c0 8-3 12-6 15h22c3-3 3-6 3-8" /><path d="M16 39l3-7M23 39l3-5" stroke-width="3"/>'),
};
/** is the jukebox playing this one? (now.dj is only the switch) */
export const juke = (n) => !!(n && n.song && n.song.dj);
export const btn = (act, label, kind = '', extra = '') => `<button type="button" class="pf-btn ${kind}" data-act="${act}" ${extra}>${label}</button>`;
export const round = (act, icon, label, kind = 'po-quiet', extra = '') => `<button type="button" class="pf-btn icon ${kind}" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${ICON[icon]}</button>`;
/** a row of choices, one of them up. opts: [[value, label]] */
export const seg = (name, opts, label) => `<div class="pf-seg" role="group" aria-label="${esc(label)}">${opts.map(([v, t]) => `<button type="button" class="pf-btn" data-seg="${name}" data-v="${esc(v)}" aria-pressed="false">${t}</button>`).join('')}</div>`;

/* ---- faces: a portrait costs time every time it is asked for, so ask once, one after another, and keep a picture of it */
const BLOB = { rabbit: '#e98aa6', wombat: '#8a5a3c', penguin: '#2f5e73', goose: '#d8c9a4', cow: '#6d4a5e', hippo: '#9a7fae', bird: '#6f8fa6', elephant: '#7d8b94', kengo: '#7a4a2a' };
const faces = new Map();
export const face = (id) => (faces.has(id) ? `<img class="po-face" data-face="${id}" alt="" src="${faces.get(id)}">` : `<i class="po-face is-blob" data-face="${id}" style="background-color:${BLOB[id] || '#8a5a3c'}"></i>`);
let facing = false;
export async function loadFaces(app, root) {
  if (facing || faces.size === app.catalog.ANIMAL_IDS.length) return;
  facing = true;
  for (const id of app.catalog.ANIMAL_IDS) {
    if (faces.has(id)) continue;
    const c = await later(() => (app.figures && app.figures.portrait ? app.figures.portrait(id, 144) : null), null);
    const src = c && c.width ? safely(() => c.toDataURL('image/png'), '') : '';
    if (src) { faces.set(id, src); for (const n of root.querySelectorAll(`i[data-face="${id}"]`)) n.replaceWith(el(face(id))); }
    await new Promise((r) => setTimeout(r, 30));
  }
  facing = false;
}
