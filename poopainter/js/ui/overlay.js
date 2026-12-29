// Everything that opens on top: pop-up panels, dialogs, the yes/no question, toasts, fact cards.
import { h, clamp } from './dom.js';
import { icon } from './icons.js';

export function createOverlays(ui) {
  const { root } = ui;
  const toasts = h('div', { class: 'pp-toasts', role: 'status', 'aria-live': 'polite' });
  const factBox = h('div', { class: 'pp-facts', role: 'status', 'aria-live': 'polite' });
  root.append(toasts, factBox);

  /** open layers, bottom to top: {id, el, scrim, blocks, close} */
  const stack = [];

  /**
   * o: {id, title, body, anchor (element: a pop-up beside it) | none (a dialog in the middle),
   *     cls, scrim=true (false: painting goes on while it is open), dim, onClose, x=true}
   * Opening an id that is already open closes it.
   */
  function open(o) {
    const again = stack.find((l) => l.id === o.id);
    if (again) { again.close(); return null; }
    if (o.id !== 'confirm') for (const l of stack.slice()) if (l.anchor) l.close();
    if (!o.anchor) factBox.replaceChildren();
    const back = document.activeElement;
    const label = o.title || o.label;
    const close = () => {
      const i = stack.indexOf(layer);
      if (i < 0) return;
      stack.splice(i, 1);
      el.classList.add('bye');
      if (scrim) scrim.classList.add('bye');
      setTimeout(() => { el.remove(); if (scrim) scrim.remove(); }, 170);
      if (o.anchor) o.anchor.setAttribute('aria-expanded', 'false');
      if (back && back.isConnected && back !== document.body && back.matches(':focus-visible')) back.focus();
      if (o.onClose) o.onClose();
    };
    const el = h('div', { class: `pf-slab pp-layer ${o.anchor ? 'pp-pop' : 'pp-dialog'} ${o.cls || ''}`, role: 'dialog', 'aria-modal': o.scrim === false ? null : 'true', 'aria-label': label, tabindex: '-1' },
      h('header', null, o.title && h('h2', { class: 'pf-plate yel' }, o.title), o.x !== false && h('button', { type: 'button', class: 'pf-btn icon pp-x', 'aria-label': 'Close', html: icon('close'), onclick: () => { ui.sfx('click'); close(); } })),
      h('div', { class: 'pf-scroll pp-body' }, o.body));
    let scrim = null;
    if (o.scrim !== false) {
      scrim = h('div', { class: 'pp-scrim' + (o.anchor && !o.dim ? '' : ' pf-table veil dim'), onpointerdown: (e) => { e.preventDefault(); if (o.x !== false) close(); } });
      root.append(scrim);
    }
    const layer = { id: o.id, el, close, blocks: o.scrim !== false, anchor: o.anchor, place };
    function place() {
      if (!o.anchor || ui.is('port')) { el.style.cssText = ''; return; }
      const r = o.anchor.getBoundingClientRect(), W = innerWidth, H = innerHeight;
      el.style.maxHeight = H - 16 + 'px';
      const w = el.offsetWidth, hh = el.offsetHeight, paper = o.anchor.closest('.pp-paper');
      const x = paper ? paper.getBoundingClientRect().left - w - 10 : r.right - w + 8;
      const y = paper ? r.top - 60 : r.bottom + 8;
      el.style.left = clamp(x, 8, Math.max(8, W - w - 8)) + 'px';
      el.style.top = clamp(y, 8, Math.max(8, H - hh - 8)) + 'px';
    }
    stack.push(layer);
    root.append(el);
    place();
    // contents grow and shrink (a second colour, a surface picker): stay on screen
    if (o.anchor && window.ResizeObserver) { const ro = new ResizeObserver(() => (el.isConnected ? place() : ro.disconnect())); ro.observe(el); }
    if (o.anchor) o.anchor.setAttribute('aria-expanded', 'true');
    if (layer.blocks) { const t = ui.app.tools; if (t.cancel) t.cancel(); el.focus({ preventScroll: true }); }
    // keep Tab inside whatever is asking for attention
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !layer.blocks) return;
      const f = [...el.querySelectorAll('button:not([disabled]),a[href],input,[tabindex="0"]')].filter((n) => n.offsetParent);
      if (!f.length) return;
      const first = f[0], end = f[f.length - 1], a = document.activeElement;
      if (e.shiftKey && (a === first || a === el)) { e.preventDefault(); end.focus(); }
      else if (!e.shiftKey && a === end) { e.preventDefault(); first.focus(); }
    });
    return layer;
  }

  function confirm(text, { yes = 'Do it', no = 'Never mind', art = '' } = {}) {
    return new Promise((res) => {
      let answer = false;
      const say = (v) => () => { answer = v; ui.sfx('click'); layer.close(); };
      const yesB = h('button', { type: 'button', class: 'pf-btn pink', onclick: say(true) }, yes);
      const layer = open({
        id: 'confirm', label: text, x: false, cls: 'pp-confirm',
        body: [art && h('div', { class: 'pp-cart', html: art }), h('p', null, text), h('div', { class: 'pp-row' }, h('button', { type: 'button', class: 'pf-btn', onclick: say(false) }, no), yesB)],
        onClose: () => res(answer),
      });
      if (!layer) return res(false);
      yesB.focus({ preventScroll: true });
    });
  }

  function toast(text, opts = {}) {
    if (!text) return;
    for (const t of [...toasts.children]) if (t.textContent === String(text)) t.remove();
    while (toasts.children.length > 2) toasts.firstChild.remove();
    const el = h('div', { class: 'pf-toast pp-toast ' + ({ good: 'mint ', bad: 'pink ' }[opts && opts.kind] || '') + (opts && opts.kind || 'info') }, String(text));
    toasts.append(el);
    setTimeout(() => el.classList.add('bye'), 2600 + String(text).length * 28);
    setTimeout(() => el.remove(), 3000 + String(text).length * 28);
  }

  let factTimer = 0;
  function fact(text, o = {}) {
    if (!text) return;
    clearTimeout(factTimer);
    const shut = () => { clearTimeout(factTimer); el.classList.add('bye'); setTimeout(() => el.remove(), 200); };
    const el = h('button', { type: 'button', class: 'pf-btn yel pp-fact', 'aria-label': 'Fact: ' + text + ' Press to put it away.', onclick: () => { ui.sfx('click'); shut(); } },
      h('span', { class: 'pp-fart', html: o.art || icon('stamp') }),
      h('span', null, h('b', null, o.name || 'Toilet reading'), h('span', null, String(text))));
    factBox.replaceChildren(el);
    factTimer = setTimeout(shut, 4200 + String(text).length * 45);
  }

  return {
    open, confirm, toast, fact,
    place: () => stack.forEach((l) => l.place()),
    get blocking() { return stack.some((l) => l.blocks); },
    get any() { return stack.length > 0; },
    get top() { return stack[stack.length - 1] || null; },
    has: (id) => stack.some((l) => l.id === id),
    closeTop() { const l = stack[stack.length - 1]; if (l) l.close(); return !!l; },
    closeAll() { for (const l of stack.slice()) l.close(); },
    /** close pop-ups that belong to a control (not dialogs) */
    closePops() { for (const l of stack.slice()) if (l.anchor) l.close(); },
  };
}
