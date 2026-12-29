// A game controller in PooToones. /menu/pad.js does the work (see /menu/PAD.md); this says what each button is for here.
//   the board        the left stick is the mouse and A its button: hold A to carry a sticker, let go to drop it
//   a pop-up         a mark over its buttons instead; in the plate pop-up LT and RT go to the plate before and the plate after
//   the music video  nothing on the picture: B leaves
// Nothing here does anything, and nothing here shows, until a controller is used.

import * as seq from './sequencer.js';
import { openPicker, pickerTarget } from './picker.js';

const KEYS = [['A', 'press, or hold and carry'], ['X', 'more for a part or a song'], ['B', 'back'], ['Y', 'undo'], ['Start', 'play, stop'], ['Select', 'music video'],
  ['LT RT', 'the bars before and after'], ['RB', 'padlocks'], ['LB', 'slow pointer'], ['Right stick', 'scroll. Press it to see this again']];

export function init(app) {
  const P = window.pfPad;
  if (!P) return;
  const { els, store, model, audio } = app, body = document.body, $ = (s, at = document) => at.querySelector(s);
  const inMovie = () => body.classList.contains('movie');
  let used = false, shown = null, since = 0, twice = false;

  // ---------- what the buttons are ----------
  const card = document.createElement('div');
  card.className = 'padkeys';
  card.setAttribute('role', 'status');
  card.hidden = true;
  card.innerHTML = KEYS.map(([k, what]) => `<span><kbd>${k}</kbd>${what}</span>`).join('');
  body.append(card);
  let cardT = 0;
  const showKeys = (on) => { card.hidden = !on; clearTimeout(cardT); if (on) cardT = setTimeout(() => { card.hidden = true; }, 12000); };
  for (const [el, k] of [[els.btnPlay, 'Start'], [els.btnMovie, 'Select'], [els.btnLock, 'RB'], [$('.btn.undo', els.lockShelf), 'Y']]) if (el) el.dataset.pad = k;
  // small letters on those buttons, for as long as it is the controller that is being used
  const use = (on) => { if (body.classList.contains('pad') !== on) body.classList.toggle('pad', on); if (on && !used) { used = true; showKeys(true); } };

  // ---------- pop-ups ----------
  /** The pop-up on top, or null: { el, kind } */
  function top() {
    const list = [...els.overlay.children].filter((n) => !n.classList.contains('is-inert'));
    const bubble = list.find((n) => n.classList.contains('smenu'));
    if (bubble) return { el: bubble, kind: 'bubble' };
    for (const n of list.reverse()) {
      if (n.classList.contains('tveil')) { if (n.classList.contains('open')) return { el: n, kind: 'card' }; } else if (n.classList.contains('sd-veil')) return { el: n, kind: 'studio' };
      else if (n.classList.contains('dveil')) return { el: n, kind: 'chest' };
      else if (n.classList.contains('cveil')) return { el: n, kind: n.classList.contains('xveil') ? 'film' : 'songs' };
    }
    const v = $('body > .veil.open');
    return v ? { el: v, kind: 'plate' } : null;
  }
  function menu() {
    const t = top();
    if (!t) { shown = null; return null; }
    // a pop-up that is only just sliding in may have nothing under its middle yet: a list of another length makes the helper look again
    // (not for long: a mouse puts the mark away, and it must stay away)
    if (t.el !== shown) { shown = t.el; showKeys(false); since = performance.now(); twice = false; } else if (!P.marked && performance.now() - since < 700) twice = !twice;
    return twice ? [t.el, t.el] : [t.el];
  }
  const escape = () => { for (const type of ['keydown', 'keyup']) body.dispatchEvent(new KeyboardEvent(type, { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })); };
  const visible = (el) => !!el && el.getClientRects().length > 0;
  function back() {
    const t = top();
    // in the studio B takes one step back at a time: the takes, then the camera, then the way out
    const step = t && (t.kind === 'studio' ? ['.sd-no', '.sd-back'] : t.kind === 'chest' ? ['.msure:not([hidden]) .mno'] : []).map((s) => $(s, t.el)).find(visible);
    if (step) step.click(); else escape();
  }
  const home = () => {
    const t = top();
    return t && [...t.el.querySelectorAll({ plate: '.pick', card: '.chip.on, .fxb', studio: '.sd-rec', chest: '.dtab.on', film: '.xgo, .xsend', songs: '.tune.cur, .cnew' }[t.kind] || 'button')].find(visible);
  };

  // ---------- the board ----------
  const press = (fn) => (down) => { if (down) { use(true); fn(); } };
  const play = () => { const t = top(); if (t?.kind === 'studio') return; showKeys(false); els.btnPlay.click(); };
  function bars(by) {
    const song = model.currentSong(store.get()), z = seq.getZoom();
    if (z != null) { seq.setZoom((z + by + song.bars) % song.bars); return; }
    const tabs = [...els.seq.querySelectorAll('.pg')];
    if (tabs.length) seq.setPage((tabs.findIndex((b) => b.classList.contains('view')) + by + tabs.length) % tabs.length);
    else els.tray.scrollBy({ left: by * els.tray.clientWidth * 0.6 });
  }
  function plate(by) {      // in the plate pop-up: the next place to put somebody
    const at = pickerTarget();
    if (!at) return;
    const steps = model.currentSong(store.get()).steps, cells = steps.flatMap((s, step) => s.cells.map((_, cell) => ({ step, cell })));
    const to = cells[(cells.findIndex((c) => c.step === at.step && c.cell === at.cell) + by + cells.length) % cells.length];
    if (seq.getZoom() != null) seq.setZoom(Math.floor(to.step / 4)); else if (els.seq.querySelector('.pg')) seq.showBar(Math.floor(to.step / 4));
    openPicker(to.step, to.cell);
  }
  const undo = () => { const t = top(); if (!t || t.kind === 'plate' || t.kind === 'card') store.undo(); else if (t.kind === 'songs') $('.cundo', t.el)?.click(); };
  const side = (by) => { const t = top(); if (t?.kind === 'plate') plate(by); };
  const tab = (by) => { const t = top(); if (t?.kind === 'chest') { const all = [...t.el.querySelectorAll('.dtab')]; all[all.findIndex((b) => b.classList.contains('on')) + by]?.click(); } };
  const roll = (by) => {
    const t = top(), box = t && [...t.el.querySelectorAll('*')].find((n) => n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY));
    box?.scrollBy({ top: by * box.clientHeight * 0.6 });
  };
  const more = () => { const m = P.marked; if (m) { const [x, y] = middle(m); m.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y })); } };
  const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  // The helper asks for a frame of every beat of the display, for ever, to look whether a controller is there: on a phone that alone keeps the page
  // awake 60 or 120 times a second (2026-12-29, "my phone got hotter than i wanted to"). So it starts when the browser says there is one.
  const start = () => { removeEventListener('gamepadconnected', start); P.setup({
    menu, home, back,
    menuKeys: { start: press(play), y: press(undo), x: press(more), lt: press(() => side(-1)), rt: press(() => side(1)), lb: press(() => tab(-1)), rb: press(() => tab(1)), rup: press(() => roll(-1)), rdown: press(() => roll(1)) },
    // in the music video the clay ball would be in the picture
    pointer: () => !inMovie(),
    keys: {
      b: press(() => { if (inMovie()) escape(); else if (seq.getTool()) seq.setTool(null); else if (seq.getZoom() != null) seq.setZoom(null); else showKeys(false); }),
      y: press(() => { if (!inMovie()) undo(); }), start: press(play), select: press(() => els.btnMovie.click()),
      rb: press(() => { if (!inMovie()) els.btnLock.click(); }), rs: press(() => showKeys(card.hidden)),
      lt: press(() => { if (!inMovie()) bars(-1); }), rt: press(() => { if (!inMovie()) bars(1); }),
    },
    stick() { if (P.pointer.on || inMovie()) { if (!inMovie()) use(true); } else use(false); },
    onPads: (n) => { if (!n) { use(false); showKeys(false); } },
  }); };
  addEventListener('gamepadconnected', start);
  try { if ([...(navigator.getGamepads?.() ?? [])].some(Boolean)) start(); } catch { /* not allowed here */ }
  app.padStart = start;      // for testers with a made-up controller (pfPad.fake)

  // a button pressed with the made-up mouse does not keep the keyboard's focus
  addEventListener('click', (e) => { if (e.pfPad && els.app.contains(document.activeElement)) document.activeElement.blur(); });

  // ---------- the tempo slider ----------
  // The browser moves a slider's knob for a real mouse only, so for the made-up one it is moved here.
  let held = null;
  const slide = (e) => {
    const r = held.getBoundingClientRect(), knob = 14, k = Math.min(1, Math.max(0, (e.clientX - r.left - knob) / (r.width - knob * 2))), was = held.value;
    held.value = +held.min + k * (held.max - held.min);
    if (held.value !== was) held.dispatchEvent(new Event('input', { bubbles: true }));
  };
  addEventListener('pointerdown', (e) => { if (e.pfPad && e.button === 0 && e.target.matches?.('input[type=range]')) { held = e.target; held.setPointerCapture(e.pointerId); slide(e); } }, true);
  addEventListener('pointermove', (e) => { if (held && e.pfPad) slide(e); }, true);
  addEventListener('pointerup', (e) => { if (held && e.pfPad) { const el = held; held = null; el.dispatchEvent(new Event('change', { bubbles: true })); el.blur(); } }, true);
}
