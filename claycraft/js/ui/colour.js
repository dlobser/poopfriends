// The colour popover: a saturation / value square, a hue strip, a hex field, an eyedropper and the palette of the document.
// One is open at a time. controls.js opens it for every colour control; the control says how to read and write its value.
import { el, focused, setText, setTitle, togglePopup, closePopup, placePopup, plural } from './util.js';
import { hexToHsv, hsvToHex, parseHex, clamp } from './calc.js';
import { ICONS } from './icons.js';

let app = null, current = null;
export function bindColour(a) { app = a; }
/** Called after every change of the store: the value, the palette, and whether the control is still there. */
export function refreshColour() {
  if (!current) return;
  const a = current.anchor; if (!a.isConnected || a.offsetParent === null || a.matches(':disabled')) closePopup(); else current.refresh();
}
/** ctl: { label, key (coalesce key), get() -> '#rrggbb' or anything else for none / mixed, set(v, opts), start() -> the colour to begin with when there is none } */
export function toggleColour(anchor, ctl) {
  if (current && current.anchor === anchor) return closePopup();
  closePopup(); const p = build(ctl); current = { anchor, refresh: p.refresh }; p.refresh();
  togglePopup(anchor, p.el, 'colour-pop', () => { p.close(); current = null; });
  p.focus();
}

function build(ctl) {
  const S = app.store, cmd = app.cmd;
  const box = el('div', { role: 'dialog', 'aria-label': ctl.label });
  let hsv = { h: 0, s: 0, v: 0.5 }, known, dragging = false, stopSort = null, sorted = false, drawn = null;   // known: the value hsv was last in step with, so grey and black keep their hue
  const colour = () => { const v = ctl.get(); return typeof v === 'string' ? v : null; };
  const put = (c, opts) => { if (ctl.get() !== c) ctl.set(c, opts); };
  const commit = opts => { put(hsvToHex(hsv), opts); known = ctl.get(); refresh(); };
  const choose = c => { put(c, {}); refresh(); };

  // ---- the square and the strip ----
  /** move(fx, fy): the pointer at these parts of the width and height. nudge(dx, dy): the arrow keys. */
  function pad(cls, label, title, move, nudge) {
    const dot = el('span', { class: 'dot' }), e = el('div', { class: cls, tabindex: '0', role: 'slider', 'aria-label': label, title }, dot);
    const at = x => { const r = e.getBoundingClientRect(); move(clamp((x.clientX - r.left) / r.width, 0, 1), clamp((x.clientY - r.top) / r.height, 0, 1)); commit({ coalesce: ctl.key }); };
    e.addEventListener('pointerdown', x => { if (x.button) return; e.setPointerCapture(x.pointerId); dragging = true; S.beginGesture(ctl.key); at(x); });
    e.addEventListener('pointermove', x => { if (dragging) at(x); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(t, endDrag);
    e.addEventListener('keydown', x => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[x.key]; if (!d) return;
      x.preventDefault(); x.stopPropagation(); const k = x.shiftKey ? 10 : 1; nudge(d[0] * k, d[1] * k); commit({ coalesce: ctl.key });
    });
    return { e, dot };
  }
  function endDrag() { if (!dragging) return; dragging = false; S.endGesture(); refresh(); }
  const square = pad('sv', 'Saturation and value', 'Left to right: saturation. Bottom to top: value. Arrow keys move by 1 percent, with Shift by 10', (x, y) => { hsv.s = x; hsv.v = 1 - y; }, (x, y) => { hsv.s = clamp(hsv.s + x / 100, 0, 1); hsv.v = clamp(hsv.v + y / 100, 0, 1); });
  const strip = pad('hue', 'Hue', 'Hue. Arrow keys turn it by 1 degree, with Shift by 10', x => { hsv.h = x * 360; }, (x, y) => { hsv.h = clamp(hsv.h + x + y, 0, 360); });

  // ---- hex and eyedropper ----
  const now = el('span', { class: 'now' }), hex = el('input', { type: 'text', class: 'hex', spellcheck: 'false', maxlength: '9', 'aria-label': 'Hex', title: 'The colour as hex: 6 or 3 digits, with or without #' });
  const type = s => { const c = parseHex(s); if (c) choose(c); return c; };
  hex.addEventListener('focus', () => hex.select());
  hex.addEventListener('change', () => { type(hex.value); });
  hex.addEventListener('blur', () => refresh());
  hex.addEventListener('paste', e => { const c = type(e.clipboardData ? e.clipboardData.getData('text') : ''); if (c) { e.preventDefault(); hex.value = c; } });
  hex.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { type(hex.value); hex.value = colour() || ''; hex.select(); } });
  const dropper = 'EyeDropper' in globalThis ? el('button', { class: 'icon', html: ICONS.dropper, title: 'Pick a colour from anywhere on the screen. Escape cancels', 'aria-label': 'Pick a colour from the screen', onclick: async () => {
    try { const c = parseHex((await new globalThis.EyeDropper().open()).sRGBHex); if (c && current) choose(c); } catch { /* cancelled */ }
  } }) : null;

  // ---- the palette ----
  const grid = el('div', { class: 'palette', role: 'group', 'aria-label': 'Palette' }), plus = el('button', { class: 'pal add', html: ICONS.plus, 'aria-label': 'Add this colour to the palette', onclick: () => { const c = colour(); if (c) cmd.paletteAdd(c); } });
  const loose = () => { const have = new Set(S.doc.palette); return [...new Set(S.doc.materials.flatMap(m => [m.color, m.color2]))].filter(c => c && !have.has(c)); };
  const from = el('button', { class: 'small', text: 'From materials', title: 'Add every colour of the materials that is not in the palette yet', onclick: () => {
    const c = loose().slice(0, app.doc.PALETTE_MAX - S.doc.palette.length); if (!c.length) return app.status('The palette is full', 'warn');
    cmd.paletteSet([...S.doc.palette, ...c], 'Palette from materials'); app.status(`${plural(c.length, 'colour')} added to the palette`);
  } });
  const swatches = () => [...grid.children].filter(e => e !== plus);
  function swatch(c, i) {
    const e = el('button', { class: 'pal', title: `${c}\nClick to use it, drag to move it, right-click or Alt-click to remove it`, 'aria-label': c });
    e.style.background = c;
    e.addEventListener('click', x => { if (sorted) return; if (x.altKey) cmd.paletteRemove(i); else choose(c); });
    e.addEventListener('contextmenu', x => { x.preventDefault(); if (!stopSort) cmd.paletteRemove(i); });
    e.addEventListener('keydown', x => { if (x.key === 'Delete' || x.key === 'Backspace') { x.preventDefault(); cmd.paletteRemove(i); swatches()[Math.min(i, S.doc.palette.length - 1)]?.focus(); } });
    e.addEventListener('pointerdown', x => { if (!x.button) sort(x, e, i); });
    return e;
  }
  /** Drag swatch i onto another one: it takes that place. */
  function sort(e, sw, i) {
    let on = false, to = -1; sorted = false;
    const move = m => {
      if (!on && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 4) return;
      on = true; sw.classList.add('moving'); const all = swatches(), hit = document.elementFromPoint(m.clientX, m.clientY); to = all.indexOf(hit);
      all.forEach((s, k) => { s.classList.toggle('before', k === to && to < i); s.classList.toggle('after', k === to && to > i); });
    };
    const up = () => { stop(); if (!on) return; sorted = true; setTimeout(() => { sorted = false; }, 0); if (to >= 0 && to !== i) cmd.paletteMove(i, to); };
    const stop = stopSort = () => { stopSort = null; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); for (const s of swatches()) s.classList.remove('moving', 'before', 'after'); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', stop);
  }

  function refresh() {
    const v = ctl.get(), c = colour(), inside = box.contains(document.activeElement);
    if (!dragging && v !== known) {
      known = v; const n = hexToHsv(c || (ctl.start && ctl.start()) || '#7f7f7f');
      if (!n.s || !n.v) n.h = hsv.h; if (!n.v) n.s = hsv.s; hsv = n;
    }
    square.e.style.backgroundColor = hsvToHex({ h: hsv.h, s: 1, v: 1 });
    square.dot.style.left = hsv.s * 100 + '%'; square.dot.style.top = (1 - hsv.v) * 100 + '%'; strip.dot.style.left = hsv.h / 3.6 + '%';
    square.e.setAttribute('aria-valuetext', `saturation ${Math.round(hsv.s * 100)}, value ${Math.round(hsv.v * 100)}`); strip.e.setAttribute('aria-valuenow', Math.round(hsv.h));
    now.style.background = c || 'none'; hex.placeholder = v === null || v === undefined ? 'none' : c ? '' : 'mixed'; if (!focused(hex) || dragging) hex.value = c || '';
    const pal = S.doc.palette, sig = pal.join();
    if (sig !== drawn) { const grew = drawn !== null; drawn = sig; if (stopSort) stopSort(); grid.replaceChildren(...pal.map(swatch), plus); setText(count, pal.length ? `Palette (${pal.length})` : 'Palette'); if (grew) placePopup(); }
    swatches().forEach((s, i) => s.classList.toggle('current', pal[i] === c));
    const at = pal.indexOf(c); plus.disabled = !c || at >= 0; setTitle(plus, at >= 0 ? 'This colour is in the palette' : 'Add this colour to the palette. The palette is kept with the document'); from.disabled = !loose().length;
    const f = document.activeElement; if (inside && (!box.contains(f) || f.disabled)) square.e.focus();   // the button that had the keyboard is gone or greyed out
  }
  const count = el('h3', { text: 'Palette' });
  box.append(square.e, strip.e, el('div', { class: 'hex-row' }, [now, hex, dropper].filter(Boolean)), el('div', { class: 'pop-head' }, [count, from]), grid);
  box.addEventListener('contextmenu', e => { if (e.target !== hex) e.preventDefault(); });
  box.addEventListener('keydown', e => { if (e.key === 'Delete' || e.key === 'Backspace') e.stopPropagation(); });   // never the selection behind it
  return { el: box, refresh, focus: () => square.e.focus(), close() { endDrag(); if (stopSort) stopSort(); } };
}
