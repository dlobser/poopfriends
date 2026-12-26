// Small DOM helpers shared by the interface files.
import { clamp, round } from './calc.js';
export { clamp, round };

/** el('div', { class: 'x', onclick: fn, title: 't' }, [children | 'text']) */
export function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  if (tag === 'button' && !attrs.type) e.type = 'button';
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;                       // only ever our own icons
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of [].concat(children)) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}

export const plural = (n, w) => `${n.toLocaleString('en')} ${w}${n === 1 ? '' : 's'}`;
export const focused = e => !!e && document.activeElement === e;
export const setText = (e, s) => { if (e.textContent !== s) e.textContent = s; };
/** Tooltip, and the accessible name of buttons that only show an icon. */
export const setTitle = (e, s) => { if (e.title !== s) e.title = s; };

/** True when the event goes to something that takes typed text. */
export function isTyping(e) {
  const t = e.target; if (!t || !t.tagName) return false;
  if (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return true;
  return t.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'range', 'color', 'file'].includes(t.type);
}

export function readJSON(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } }
export function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage off: settings last for this visit only */ } }

/** Replace the text of `span` with an input until Enter / click away (keep) or Escape (cancel). */
export function renameInPlace(span, commit, done) {
  if (span.querySelector('input')) return;
  const old = span.textContent, inp = el('input', { type: 'text', class: 'rename-input', 'aria-label': 'Name' });
  inp.value = old; span.textContent = ''; span.append(inp);
  let over = false;
  const finish = keep => { if (over) return; over = true; const v = inp.value.trim(); inp.remove(); span.textContent = old; if (keep && v && v !== old) commit(v); done && done(); };
  for (const t of ['click', 'dblclick', 'pointerdown', 'keyup']) inp.addEventListener(t, x => x.stopPropagation());
  inp.addEventListener('keydown', x => { x.stopPropagation(); if (x.key === 'Enter') finish(true); else if (x.key === 'Escape') finish(false); });
  inp.addEventListener('blur', () => finish(true));
  inp.focus(); inp.select();
}

// ---- menus and popovers: one open at a time, closed by a click elsewhere or Escape ----
let open = null;
export function closePopup() { if (!open) return; const o = open; open = null; o.box.remove(); o.anchor.classList.remove('on'); o.anchor.setAttribute('aria-expanded', 'false'); o.onclose && o.onclose(); }
export const popupOpen = () => !!open;
export function togglePopup(anchor, content, cls = '', onclose) {
  if (open && open.anchor === anchor) { closePopup(); return; }
  closePopup();
  const box = el('div', { class: 'popup ' + cls }, content);
  (anchor.closest('dialog') || document.body).append(box);         // a modal dialog covers everything outside it
  anchor.classList.add('on'); anchor.setAttribute('aria-expanded', 'true');
  open = { anchor, box, onclose }; placePopup();
}
/** Put the open popup under its button, or above it, inside the window. Call it again when its size changed. */
export function placePopup() {
  if (!open) return; const { anchor, box } = open, r = anchor.getBoundingClientRect(), b = box.getBoundingClientRect();
  box.style.left = clamp(r.left, 4, Math.max(4, innerWidth - b.width - 4)) + 'px';
  box.style.top = (r.bottom + 2 + b.height > innerHeight ? Math.max(4, r.top - b.height - 2) : r.bottom + 2) + 'px';
}
/** items: [{ label, key, title, run, disabled } | null (separator)] */
export function toggleMenu(anchor, items) {
  togglePopup(anchor, items.map(i => i ? el('button', { class: 'menu-item', title: i.title, disabled: i.disabled, onclick: () => { closePopup(); i.run(); } }, [el('span', { text: i.label }), i.key ? el('span', { class: 'key', text: i.key }) : null]) : el('div', { class: 'menu-sep' })), 'menu');
}
addEventListener('pointerdown', e => { if (open && !open.box.contains(e.target) && !open.anchor.contains(e.target)) closePopup(); }, true);
addEventListener('keydown', e => {
  if (!open) return;
  if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); const a = open.anchor, inside = open.box.contains(document.activeElement); closePopup(); if (inside) a.focus(); else a.blur(); }
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && open.box.classList.contains('menu')) {
    e.stopImmediatePropagation(); e.preventDefault();
    const list = [...open.box.querySelectorAll('button:not(:disabled)')], i = list.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : -1;
    list[i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length]?.focus();
  }
}, true);
