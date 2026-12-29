// Pointer-based sticker dragging (touch and mouse), plus the tray tap.
//   tray sticker, tap        -> audition it and emit `preview`
//   tray sticker, drag       -> drop on a plate to add it
//                               A finger picks a tray sticker up by moving up (or down) off it, even
//                               on a slant (up to SLANT off level), or in any direction after resting
//                               on it for PICK ms. A level swipe scrolls the tray: see intent().
//   sticker in a plate, drag -> drop on another plate to move it, anywhere else to take it out
//   any sticker, long press  -> with the sound lock open: bus 'tweak' { inst } (js/tools opens its card)
// A plain tap on a plate is left alone: the sequencer's click handler opens the picker.
// The tweak badge on a tray sticker (.twk): tray.js handles its taps; a drag that starts on it carries the sticker.
//
// Following the finger costs two style writes and nothing else: the ghost's transform (it has its
// own layer, see .ghost in app.css) and, only when the plate under the finger changes, one class.
// Which plate is under the finger comes from the sequencer's table of places (spotHit), not from
// asking the browser, so a drag never makes the page lay itself out.

import { headBox } from './sticker.js';
import { kick } from './dom.js';
import { spotHit } from './sequencer.js';

const START = 9;         // px of movement before a press becomes a drag
const HOLD = 520;        // ms a still press takes to count as a long press
const PICK = 220;        // ms a finger rests on a tray sticker before any direction carries it off
const SLANT = 0.36;      // going up at least this much per px sideways (20 degrees off level) is a drag, not a scroll
let app = null;
let d = null;            // the press/drag in progress
let eatClick = false;

export function init(a) {
  app = a;
  a.els.tray.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.stk');
    // The tweak badge sits on the sticker's corner and its finger-sized target covers a good part of
    // a small sticker. A tap there is the badge's (tray.js), but a drag that starts there still
    // carries the sticker, so the badge never gets in the way of dragging.
    if (b && e.button <= 0) begin(e, b.dataset.inst, b, null, !!e.target.closest('.twk'));
  });
  a.els.seq.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.hd');
    const spot = h?.closest('.spot');
    if (spot && e.button <= 0) begin(e, h.dataset.inst, h, { step: +spot.dataset.step, cell: +spot.dataset.cell });
  });
  // The tray scrolls sideways by itself (touch-action: pan-x), and the browser takes any swipe that is
  // more sideways than up for a scroll. That lost stickers dragged up on a slant, which is how you
  // reach most plates. So the first move of a finger is judged here (intent) and, when it is a drag,
  // the browser is told not to scroll. It can only be told on the first touchmove, hence this listener.
  // (It is on the document, not on the tray: Chrome only lets a touchmove be cancelled where it knows
  // of a listener that may cancel, and it did not count one on the tray itself; measured, tests/e2e.mjs.
  // It does nothing unless a finger is down on a tray sticker.)
  document.addEventListener('touchmove', (e) => {
    if (!d || !d.touch || d.from) return;
    const t = [...e.changedTouches].find((c) => c.identifier === d.tid) ?? e.changedTouches[0];
    const dx = t.clientX - d.x, dy = t.clientY - d.y;
    if (d.will == null && Math.hypot(dx, dy) < 3) { if (e.cancelable) e.preventDefault(); return; }     // too small to tell yet
    if (d.will == null) d.will = intent(d, dx, dy);
    if (d.will === 'drag') { if (e.cancelable) e.preventDefault(); } else { unhold(d); d = null; }
  }, { passive: false });
  document.addEventListener('touchstart', (e) => { if (d && d.touch && !d.from && d.tid == null) d.tid = e.changedTouches[0]?.identifier; }, { passive: true });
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
    if (b && e.detail === 0 && !e.pfPad) audition(b.dataset.inst, b);
  });
}

function begin(e, inst, el, from, badge = false) {
  if (d) return;
  const press = { inst, el, from, badge, pid: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), touch: e.pointerType === 'touch', ghost: null, hold: 0, hit: null, over: null, will: null, tid: null };
  d = press;
  if (app.store.get().locks.sound && !badge) press.hold = setTimeout(() => longPress(press), HOLD);
  // a finger that rests on a tray sticker has it in hand: the sticker shows it
  if (press.touch && !from) press.pick = setTimeout(() => { if (d === press && !press.ghost) el.classList.add('held'); }, PICK);
}

function unhold(press) {
  clearTimeout(press.pick);
  if (!press.from) press.el.classList.remove('held');
}

// A still press on a sticker while the sound lock is open: open that instrument's card.
function longPress(press) {
  if (d !== press || press.ghost) return;
  d = null;
  unhold(press);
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

// What a finger that has just started to move on a tray sticker means: 'drag' or 'scroll'.
function intent(press, dx, dy) {
  if (performance.now() - press.t >= PICK) return 'drag';              // it rested there first
  const up = -dy;
  if (up > 0) return up >= Math.abs(dx) * SLANT ? 'drag' : 'scroll';
  return Math.abs(dy) >= Math.abs(dx) ? 'drag' : 'scroll';             // downwards: only when it is clearly down
}

// Light the plate the sticker would land on (null = none).
function setOver(drag, spot) {
  if (drag.over === spot) return;
  drag.over?.classList.remove('drop');
  spot?.classList.add('drop');
  drag.over = spot;
}

function move(e) {
  if (!d || e.pointerId !== d.pid) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.ghost) {
    if (Math.hypot(dx, dy) < START) return;
    clearTimeout(d.hold);
    if (d.touch && !d.from) {                                // a level swipe = scrolling the tray
      if (d.will == null) d.will = intent(d, dx, dy);
      if (d.will !== 'drag') { unhold(d); d = null; return; }
    }
    unhold(d);
    const inst = app.model.getInstrument(app.store.get(), d.inst);
    if (!inst) { d = null; return; }
    d.hit = spotHit();                    // the one look at the layout this drag takes
    d.ghost = document.createElement('div');
    d.ghost.className = 'ghost';
    d.ghost.append(headBox(app, inst));
    document.body.append(d.ghost);
    if (d.from) d.el.classList.add('lift');
  }
  d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) rotate(-9deg)`;
  setOver(d, d.hit(e.clientX, e.clientY, d.over));
}

function end(e, cancelled) {
  if (!d || e.pointerId !== d.pid) return;
  const drag = d;
  d = null;
  clearTimeout(drag.hold);
  unhold(drag);
  const lit = drag.over;
  setOver(drag, null);
  if (!drag.ghost) {
    if (!cancelled && !drag.from && !drag.badge) audition(drag.inst, drag.el);
    return;
  }
  drag.ghost.remove();
  drag.el.classList.remove('lift');
  if (drag.from || drag.badge) { eatClick = true; setTimeout(() => { eatClick = false; }, 80); }
  if (cancelled) return;

  // it lands on the plate that was lit, if the finger is still on it (the view may have changed under the drag)
  const spot = drag.hit(e.clientX, e.clientY, lit) ?? spotHit()(e.clientX, e.clientY);
  const to = spot && { step: +spot.dataset.step, cell: +spot.dataset.cell };
  const m = app.model;
  if (drag.from) {
    if (to && to.step === drag.from.step && to.cell === drag.from.cell) return;
    app.store.update((p) => {
      const song = m.currentSong(p);
      const note = m.cellOf(song, drag.from.step, drag.from.cell)?.find((n) => n.inst === drag.inst);
      if (!note) return;
      if (!to) m.removeNote(song, drag.from.step, drag.from.cell, drag.inst);
      else if (m.addNote(song, to.step, to.cell, drag.inst, note.pitch, note)) m.removeNote(song, drag.from.step, drag.from.cell, drag.inst);
    }, 'note');
    if (spot) kick(spot, 'bump', 320);
  } else if (to) {
    // the sound first, then the redraw: the ear notices a late sound sooner than the eye a late sticker
    const notes = m.cellOf(m.currentSong(app.store.get()), to.step, to.cell);
    const fits = !!notes && notes.length < m.MAX_NOTES && !notes.some((n) => n.inst === drag.inst);
    if (fits) app.audio.preview(drag.inst, 0);
    const added = app.store.update((p) => { m.addNote(m.currentSong(p), to.step, to.cell, drag.inst); }, 'note');
    if (added) app.bus.emit('preview', { inst: drag.inst });
    kick(spot, 'bump', 320);
  }
}

function audition(inst, el) {
  app.audio.preview(inst, 0);
  app.bus.emit('preview', { inst });
  if (el) kick(el, 'popping', 500);
}
