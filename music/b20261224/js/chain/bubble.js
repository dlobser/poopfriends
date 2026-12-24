// The long-press bubble: a few picture buttons that pop up at the thing that was held (a part on the
// strip, a song in the link menu, a link of a song).
//
//   const bubble = createBubble(app, { label, cls, over, buttons: [{ cls, icon, label, color, run }], target })
//     run(key, button)   what the button does; the bubble closes first, unless run is marked keep: true
//     target(key)        the element the bubble belongs to, or null when it is gone
//     over               true: it sits on the thing itself instead of pointing at it
//   bubble.open(key, { focus })   focus: opened with the keyboard: the first button gets the focus
//   bubble.close()   bubble.key()   bubble.settle() (after a render: follow the target, or close)
//   bubble.justClosed()  true for a moment after a tap outside closed it (that tap should do nothing else)
//   bubble.watch(box, selector, { key, tap })   makes everything in `box` that matches holdable: a long
//     press, a right-click, the context-menu key or Shift+F10 opens the bubble; an ordinary tap calls tap(el).
//
// Arrow keys move along the bubble, Escape or a tap anywhere else closes it.

import { fillBtn, kick } from '../ui/dom.js';

const PRESS_MS = 550;        // how long a long press takes

export function createBubble(app, { label, cls = '', over = false, buttons, target, onOpen = null }) {
  const { art, els } = app;
  const el = document.createElement('div');
  el.className = `smenu ${cls}`.trim();
  el.setAttribute('role', 'menu');
  el.setAttribute('aria-label', label);
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.className = `btn smb ${b.cls}`;
    btn.setAttribute('role', 'menuitem');
    btn.setAttribute('aria-label', b.label);
    btn.style.setProperty('--c', b.color);
    btn.style.setProperty('--r', `${b.tilt ?? -2}deg`);
    fillBtn(art, btn, b.icon);
    btn.addEventListener('click', () => {
      const at = key;
      if (at == null) return;
      if (!b.keep) close();
      b.run(at, btn);
    });
    el.append(btn);
  }
  let key = null, back = null, closedAt = -1e9;
  // The tap that ends a long press, or that closes the bubble by pressing its own thing, is not a tap:
  // `eat` marks such a press, and the click straight after its release is dropped.
  let eat = false, eatUntil = 0;

  function place(t) {
    const r = t.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    const left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2));
    let top = over ? Math.max(6, r.top + r.height / 2 - h / 2) : r.bottom + 10;
    if (!over && top + h > innerHeight - 6) top = Math.max(6, r.top - h - 10);
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    el.style.setProperty('--ax', `${Math.round(r.left + r.width / 2 - left)}px`);
    el.classList.toggle('above', top < r.top);
  }
  function open(k, { focus = false } = {}) {
    const t = target(k);
    if (!t || key === k) return;
    close();
    key = k;
    back = focus ? t : null;
    t.classList.add('arm');
    onOpen?.(k, el);
    els.overlay.append(el);
    place(t);
    kick(el, 'pop', 300);
    addEventListener('pointerdown', outside, true);
    addEventListener('resize', close);
    if (focus) el.firstChild.focus();
  }
  function close() {
    if (key == null) return;
    target(key)?.classList.remove('arm');
    for (const x of document.querySelectorAll('.arm')) x.classList.remove('arm');
    key = null;
    el.remove();
    removeEventListener('pointerdown', outside, true);
    removeEventListener('resize', close);
    const to = back;
    back = null;
    if (to?.isConnected) to.focus();
  }
  function outside(e) {
    if (el.contains(e.target)) return;
    const t = target(key);
    if (t?.contains(e.target)) eat = true;       // a press on the thing whose bubble is open just closes it
    closedAt = performance.now();
    close();
  }
  function settle() {
    if (key == null) return;
    const t = target(key);
    if (t) { t.classList.add('arm'); place(t); } else close();
  }
  el.addEventListener('keydown', (e) => {
    const items = [...el.children];
    const i = items.indexOf(document.activeElement);
    const go = (n) => { e.preventDefault(); items[(n + items.length) % items.length].focus(); };
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Tab') go(i + (e.shiftKey ? -1 : 1));
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(-1);
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  // Escape closes the bubble wherever the focus is, and only the bubble (not the pop-up under it)
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && key != null) { e.preventDefault(); e.stopImmediatePropagation(); close(); }
  }, true);
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, () => { if (eat) { eat = false; eatUntil = performance.now() + 400; } }, true);
  }

  function watch(box, selector, { key: keyOf, tap }) {
    let timer = 0, at = null, from = null;          // from: where the box was scrolled to when the press began
    const scrolled = () => !from || Math.hypot(box.scrollLeft - from.x, box.scrollTop - from.y) > 10;
    const mark = () => { from = { x: box.scrollLeft, y: box.scrollTop }; };
    const cancel = () => { clearTimeout(timer); timer = 0; };
    const find = (e) => e.target.closest?.(selector);
    box.addEventListener('pointerdown', (e) => {
      cancel();
      const t = find(e);
      if (!t || e.button !== 0) return;
      const k = keyOf(t);
      mark();
      at = { x: e.clientX, y: e.clientY };
      if (eat) return;
      timer = setTimeout(() => { timer = 0; eat = true; open(k); }, PRESS_MS);
    });
    box.addEventListener('pointermove', (e) => {
      if (timer && Math.hypot(e.clientX - at.x, e.clientY - at.y) > 10) cancel();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(type, cancel);
    // a finger scrolling the box is no long press; the box settling by a pixel or two is not scrolling
    box.addEventListener('scroll', () => { if (scrolled()) { cancel(); close(); } else settle(); });
    box.addEventListener('contextmenu', (e) => {
      const t = find(e);
      if (!t) return;
      e.preventDefault();
      cancel();
      mark();
      open(keyOf(t), { focus: e.button !== 2 && !e.pointerType && document.activeElement === t });      // focus: the context-menu key
    });
    box.addEventListener('keydown', (e) => {
      const t = find(e);
      if (!t || !(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) return;
      e.preventDefault();
      mark();
      open(keyOf(t), { focus: true });
    });
    box.addEventListener('click', (e) => {
      const t = find(e);
      if (!t) return;
      if (performance.now() < eatUntil) { eatUntil = 0; e.stopPropagation(); return; }
      tap(t, e);
    });
    return { cancel };
  }

  return { open, close, settle, watch, key: () => key, justClosed: () => performance.now() - closedAt < 500, el };
}
