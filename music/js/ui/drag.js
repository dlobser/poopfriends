// Pointer-based sticker dragging (touch and mouse), plus the tray tap.
//   tray sticker, tap        -> audition it and emit `preview`
//   tray sticker, drag       -> drop on a plate to add it
//   sticker in a plate, drag -> drop on another plate to move it, anywhere else to take it out
//   any sticker, long press  -> with the sound lock open: bus 'tweak' { inst } (js/tools opens its card)
// A plain tap on a plate is left alone: the sequencer's click handler opens the picker.
// The tweak badge on a tray sticker (.twk) is not part of the sticker: tray.js handles its taps.

import { headBox } from './sticker.js';
import { kick } from './dom.js';

const START = 9;         // px of movement before a press becomes a drag
const HOLD = 520;        // ms a still press takes to count as a long press
let app = null;
let d = null;            // the press/drag in progress
let eatClick = false;

export function init(a) {
  app = a;
  a.els.tray.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.stk');
    if (b && e.button <= 0 && !e.target.closest('.twk')) begin(e, b.dataset.inst, b, null);
  });
  a.els.seq.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.hd');
    const spot = h?.closest('.spot');
    if (spot && e.button <= 0) begin(e, h.dataset.inst, h, { step: +spot.dataset.step, cell: +spot.dataset.cell });
  });
  addEventListener('pointermove', move);
  addEventListener('pointerup', (e) => end(e, false));
  addEventListener('pointercancel', (e) => end(e, true));
  // a drag that starts on a plate must not also count as a tap on it
  addEventListener('click', (e) => {
    if (!eatClick) return;
    eatClick = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // keyboard users: Enter or Space on a tray sticker auditions it
  a.els.tray.addEventListener('click', (e) => {
    const b = e.target.closest('.stk');
    if (b && e.detail === 0) audition(b.dataset.inst, b);
  });
}

function begin(e, inst, el, from) {
  if (d) return;
  const press = { inst, el, from, pid: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', ghost: null, hold: 0 };
  d = press;
  if (app.store.get().locks.sound) press.hold = setTimeout(() => longPress(press), HOLD);
}

// A still press on a sticker while the sound lock is open: open that instrument's card.
function longPress(press) {
  if (d !== press || press.ghost) return;
  d = null;
  // letting go must not also count as a tap on the plate underneath
  if (press.from) {
    const eat = (e) => {
      if (e.pointerId !== press.pid) return;
      removeEventListener('pointerup', eat, true);
      removeEventListener('pointercancel', eat, true);
      eatClick = true;
      setTimeout(() => { eatClick = false; }, 80);
    };
    addEventListener('pointerup', eat, true);
    addEventListener('pointercancel', eat, true);
  }
  kick(press.from ? press.el.closest('.spot') ?? press.el : press.el, press.from ? 'bump' : 'popping', 500);
  app.bus.emit('tweak', { inst: press.inst });
}

function spotAt(x, y) {
  return document.elementFromPoint(x, y)?.closest?.('.spot') ?? null;
}
function clearDrop() {
  for (const el of document.querySelectorAll('.spot.drop')) el.classList.remove('drop');
}

function move(e) {
  if (!d || e.pointerId !== d.pid) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.ghost) {
    if (Math.hypot(dx, dy) < START) return;
    clearTimeout(d.hold);
    if (d.touch && !d.from && Math.abs(dx) > Math.abs(dy)) { d = null; return; }    // sideways swipe = scrolling the tray
    const inst = app.model.getInstrument(app.store.get(), d.inst);
    if (!inst) { d = null; return; }
    d.ghost = document.createElement('div');
    d.ghost.className = 'ghost';
    d.ghost.append(headBox(app, inst));
    document.body.append(d.ghost);
    if (d.from) d.el.classList.add('lift');
  }
  d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) rotate(-9deg)`;
  clearDrop();
  spotAt(e.clientX, e.clientY)?.classList.add('drop');
}

function end(e, cancelled) {
  if (!d || e.pointerId !== d.pid) return;
  const drag = d;
  d = null;
  clearTimeout(drag.hold);
  clearDrop();
  if (!drag.ghost) {
    if (!cancelled && !drag.from) audition(drag.inst, drag.el);
    return;
  }
  drag.ghost.remove();
  drag.el.classList.remove('lift');
  if (drag.from) { eatClick = true; setTimeout(() => { eatClick = false; }, 80); }
  if (cancelled) return;

  const spot = spotAt(e.clientX, e.clientY);
  const to = spot && { step: +spot.dataset.step, cell: +spot.dataset.cell };
  const m = app.model;
  if (drag.from) {
    if (to && to.step === drag.from.step && to.cell === drag.from.cell) return;
    app.store.update((p) => {
      const song = m.currentSong(p);
      const note = m.cellOf(song, drag.from.step, drag.from.cell)?.find((n) => n.inst === drag.inst);
      if (!note) return;
      if (!to) m.removeNote(song, drag.from.step, drag.from.cell, drag.inst);
      else if (m.addNote(song, to.step, to.cell, drag.inst, note.pitch)) m.removeNote(song, drag.from.step, drag.from.cell, drag.inst);
    }, 'note');
    if (spot) kick(spot, 'bump', 320);
  } else if (to) {
    const added = app.store.update((p) => { m.addNote(m.currentSong(p), to.step, to.cell, drag.inst); }, 'note');
    if (added) { app.audio.preview(drag.inst, 0); app.bus.emit('preview', { inst: drag.inst }); }
    kick(spot, 'bump', 320);
  }
}

function audition(inst, el) {
  app.audio.preview(inst, 0);
  app.bus.emit('preview', { inst });
  if (el) kick(el, 'popping', 500);
}
