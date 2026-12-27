// The plate pop-up: tap a plate, then toggle which stickers sit in it (max 4). Each tap auditions the
// sound. It is the one place where a plate is edited; the sticker library stays put underneath.
// Exports: init(app), openPicker(step, cell = 0), closePicker(), pickerTarget()
// Ways out: the tick, a tap outside it, Escape.
//
// With the sound padlock shut it is just the plate at the top and the animals. Power tools add
// (styles in css/tools.css):
//   split step   the top shows both halves of the plate; tap one to work on it (always, so the thin
//                halves on the cards never have to be hit exactly)
//   grid lock    a scissors button snips the plate in two, or joins it again
//   sound lock   under the animals, the notes in this plate: a pitch line for every one of them, one
//                under the other: the character in the middle is its home note, lower rungs to the left,
//                higher to the right (js/ui/pitchline.js). One note is selected (`who`; a lilac sticker
//                round its line): tap its head or its line. The section under the lines is about that
//                note only: its sound variations, its effects, back to the instrument's own sound
//                (js/tools/notepanel.js). Tapping the head of a note that is not selected yet only
//                selects and plays it; once it is selected its head is its home note, like a rung.
//                A note with settings of its own wears a small sliders badge.
//
// Room (body: .pop-body): on an upright or a big screen one column. The pop-up starts at the top of the
// screen, so it only grows downwards while stickers are added. When it gets too high the animals scroll
// first; when they are down to two rows the whole body does. On a low, wide screen (a phone on its side)
// the animals are on the left and the notes on the right, each scrolling by itself. Whatever
// scrolls fades out under an arrow at the edge that has more (edgeHints).

import { headBox, instSig, instLabel } from './sticker.js';
import { iconEl, fillBtn, kick } from './dom.js';
import { pitchPip, noteBadge } from '../tools/glyphs.js';
import { pitchLine, showPitch, centrePitch, wirePitchLines, edgeHints } from './pitchline.js';
import { snip } from '../tools/actions.js';
import { createNotePanel, hearNote } from '../tools/notepanel.js';

let app = null, veil = null, pop = null, grid = null, cap = null, dishHeads = null, dish = null;
let halves = null, snipBtn = null, ladders = null;
let body = null, notesBox = null, panel = null;
let cur = null;          // { step, cell } while open
let who = null;          // sound lock: the instrument whose note is selected
let gridSig = '', ladSig = '';
let centred = false;     // the pitch lines have been scrolled to their notes since the picker opened

export function init(a) {
  app = a;
  veil = document.createElement('div');
  veil.className = 'veil';
  const half = (c) => `<button class="pop-half" data-cell="${c}" aria-label="${c ? 'Second' : 'First'} half of the step"><span class="ring"></span><span class="heads" data-n="0"></span></button>`;
  veil.innerHTML =
    '<div class="pop" role="dialog" aria-modal="true" aria-label="Choose who plays here"><div class="bg wob"></div>' +
    '<div class="pop-top"><div class="pop-dish"><span class="ring"></span><span class="heads" data-n="0"></span></div>' +
    `<div class="pop-halves" hidden>${half(0)}${half(1)}</div>` +
    `<div class="cap">${'<i></i>'.repeat(a.model.MAX_NOTES)}</div>` +
    '<button class="btn mini pop-snip" aria-label="Split this step in two, or join it again" style="--c:var(--mint);--r:3deg" hidden></button>' +
    '<span class="pop-gap"></span></div>' +
    '<div class="pop-body"><div class="pop-gridw"><div class="pop-grid"></div></div>' +
    '<div class="pop-notesw" hidden><div class="pop-notes"><div class="pop-ladders" role="group" aria-label="How high each one plays"></div></div></div></div>' +
    '<button class="btn ok" aria-label="Done" style="--c:var(--mint);--r:6deg"></button></div>';
  pop = veil.firstChild;
  grid = pop.querySelector('.pop-grid');
  edgeHints(grid, { axis: 'y' });          // when the stickers do not all fit, the cut-off edge fades under an arrow
  cap = pop.querySelector('.cap');
  dish = pop.querySelector('.pop-dish');
  dishHeads = dish.querySelector('.heads');
  halves = pop.querySelector('.pop-halves');
  snipBtn = pop.querySelector('.pop-snip');
  ladders = pop.querySelector('.pop-ladders');
  body = pop.querySelector('.pop-body');
  notesBox = pop.querySelector('.pop-notes');
  panel = createNotePanel(a);
  notesBox.append(panel.el);
  edgeHints(body, { axis: 'y', host: pop });
  edgeHints(notesBox, { axis: 'y' });
  fillBtn(a.art, pop.querySelector('.ok'), 'check');
  fillBtn(a.art, snipBtn, 'split');
  document.body.append(veil);

  grid.addEventListener('click', onPick);
  halves.addEventListener('click', (e) => {
    const h = e.target.closest('.pop-half');
    if (!h || !cur) return;
    cur.cell = +h.dataset.cell;
    render();
    kick(h, 'bump', 320);
  });
  snipBtn.addEventListener('click', () => {
    if (!cur) return;
    const did = snip(app, cur.step);           // the change event redraws us
    if (did) kick(did === 'split' ? halves : dish, 'snipped', 500);
  });
  // (while the lines sit in something that scrolls up and down, a finger that moves is scrolling it)
  const scrolls = (el) => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible';
  wirePitchLines(ladders, setPitch, { tapOnly: () => scrolls(notesBox) || scrolls(body) });
  // the paper of a line, beside its rungs, selects the note too
  ladders.addEventListener('click', (e) => {
    const line = e.target.closest('.pline');
    if (!line || !cur || e.target.closest('.rung') || line.dataset.inst === who) return;
    selectNote(line.dataset.inst);
    hearNote(app, cur.step, cur.cell, who);
  });

  pop.querySelector('.ok').addEventListener('click', closePicker);
  veil.addEventListener('click', (e) => { if (e.target === veil) closePicker(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur) closePicker(); });
  a.bus.on('change', () => { if (cur) render(); });
  // get the sticker grid ready while nothing else is going on, so the first tap on a plate is as quick as the rest
  (globalThis.requestIdleCallback ?? ((fn) => setTimeout(fn, 800)))(() => syncGrid(a.store.get()));
}

export function pickerTarget() { return cur && { ...cur }; }

export function openPicker(step, cell = 0) {
  const song = app.model.currentSong(app.store.get());
  if (!app.model.cellOf(song, step, cell)) return false;
  cur = { step, cell };
  who = null;
  centred = false;
  render();
  body.scrollTop = notesBox.scrollTop = grid.scrollTop = 0;
  veil.classList.add('open');
  return true;
}

export function closePicker() {
  cur = null;
  veil.classList.remove('open');
}

// A head sticker for a note, wearing its pitch pip (and its badge when it has settings of its own).
function noteHead(inst, note) {
  const box = headBox(app, inst);
  const pp = pitchPip(note.pitch);
  if (pp) box.append(pp);
  if (app.model.noteIsTweaked(note)) box.append(noteBadge());
  return box;
}

// One button per instrument. Built ahead of the first tap (see init) and again only when the
// library changes, so opening the picker is just a few class flips.
function syncGrid(p) {
  const sig = p.instruments.map(instSig).join('|');
  if (sig === gridSig) return;
  gridSig = sig;
  grid.replaceChildren(...p.instruments.map((inst) => {
    const b = document.createElement('button');
    b.className = 'pick';
    b.dataset.inst = inst.id;
    b.setAttribute('aria-label', instLabel(app, inst));
    const tick = document.createElement('span');
    tick.className = 'tick';
    tick.append(iconEl(app.art, 'check'));
    b.append(headBox(app, inst), tick);
    return b;
  }));
}

function render() {
  const p = app.store.get();
  const song = app.model.currentSong(p);
  if (!app.model.cellOf(song, cur.step, cur.cell)) cur.cell = 0;      // the step was joined under us
  const notes = app.model.cellOf(song, cur.step, cur.cell);
  if (!notes) { closePicker(); return; }             // the bars were cut under us

  syncGrid(p);
  const inCell = new Set(notes.map((n) => n.inst));
  for (const b of grid.children) {
    b.classList.toggle('in', inCell.has(b.dataset.inst));
    b.setAttribute('aria-pressed', inCell.has(b.dataset.inst));
  }
  [...cap.children].forEach((c, i) => c.classList.toggle('f', i < notes.length));
  const byId = new Map(p.instruments.map((i) => [i.id, i]));
  const shown = (list) => list.filter((n) => byId.has(n.inst));
  const putHeads = (el, list) => {
    el.dataset.n = list.length;
    el.replaceChildren(...list.map((n) => noteHead(byId.get(n.inst), n)));
  };
  pop.classList.toggle('fullup', notes.length >= app.model.MAX_NOTES);
  const bar = Math.floor(cur.step / 4);
  const color = app.model.PALETTE[app.model.BAR_COLORS[bar % app.model.BAR_COLORS.length]];

  // the plate at the top: one dish, or its two halves when the step is split
  const cells = song.steps[cur.step].cells;
  const split = cells.length > 1;
  dish.hidden = split;
  halves.hidden = !split;
  dish.style.setProperty('--c', color);
  halves.style.setProperty('--c', color);
  if (split) {
    [...halves.children].forEach((h, c) => {
      putHeads(h.querySelector('.heads'), shown(cells[c] ?? []));
      h.classList.toggle('cur', c === cur.cell);
      h.setAttribute('aria-pressed', c === cur.cell);
    });
  } else putHeads(dishHeads, shown(notes));

  // scissors (grid lock)
  snipBtn.hidden = !p.locks.grid;
  snipBtn.classList.toggle('on', split);
  snipBtn.setAttribute('aria-pressed', split);
  pop.classList.toggle('tools', !snipBtn.hidden || split);

  // pitch lines (sound lock): one for every sticker in the plate, all showing
  const sound = !!p.locks.sound, list = sound ? shown(notes) : [];
  if (!list.some((n) => n.inst === who)) who = list.at(-1)?.inst ?? null;       // (the newest one)
  notesBox.parentNode.hidden = !sound;
  notesBox.parentNode.classList.toggle('none', !list.length);
  veil.classList.toggle('lad', sound);
  pop.classList.toggle('lad', sound);
  const lsig = list.map((n) => instSig(byId.get(n.inst))).join('|');
  if (lsig !== ladSig) {
    ladSig = lsig;
    centred = false;
    ladders.replaceChildren(...list.map((n) => pitchLine(app, byId.get(n.inst))));
  }
  list.forEach((n, i) => {
    const line = ladders.children[i], on = n.inst === who;
    showPitch(line, n.pitch, { tweaked: app.model.noteIsTweaked(n) });
    line.classList.toggle('cur', on);
    line.setAttribute('aria-current', on);
  });
  panel.show(who ? { step: cur.step, cell: cur.cell, inst: who } : null);
  if (!centred) {
    centred = true;
    requestAnimationFrame(() => { for (const line of ladders.children) centrePitch(line); });
  }
  requestAnimationFrame(() => { grid._hints(); body._hints(); notesBox._hints(); });
}

// Choose which note of the plate the section under the lines is about.
function selectNote(id) {
  if (who === id) return false;
  who = id;
  render();
  return true;
}

// ---------- pitch lines ----------
// A tap on a rung (or a slide reaching one). One slide along a line is one undo step.
function setPitch(line, pitch, first) {
  if (!cur || !line) return false;
  const id = line.dataset.inst, { step, cell } = cur;
  // the head of a note that was not selected: choose it and hear it, but leave its pitch alone
  if (first && who !== id && pitch === 0) {
    selectNote(id);
    hearNote(app, step, cell, id);
    kick(line.querySelector('.rung.home'), 'bump', 300);
    return false;
  }
  who = id;
  const changed = app.store.update((p) => {
    app.model.setNotePitch(app.model.currentSong(p), step, cell, id, pitch);
  }, 'pitch', { undo: first });
  if (!changed) render();                            // (it may have been selected just now)
  if (changed || first) hearNote(app, step, cell, id);
  const rung = line.querySelector(`.rung[data-p="${pitch}"]`);
  if (rung) kick(rung, changed ? 'ding' : 'bump', 300);
  return changed;
}

function onPick(e) {
  const b = e.target.closest('.pick');
  if (!b || !cur) return;
  const id = b.dataset.inst, { step, cell } = cur;
  // adding (or trying to) lets you hear it, and the sound goes out before anything is redrawn
  const adding = !app.model.hasNote(app.model.currentSong(app.store.get()), step, cell, id);
  if (adding) app.audio.preview(id, 0);
  let refused = false;
  app.store.update((p) => {
    const song = app.model.currentSong(p);
    if (app.model.hasNote(song, step, cell, id)) app.model.removeNote(song, step, cell, id);
    else refused = !app.model.addNote(song, step, cell, id);
    if (adding && !refused) who = id;                // the new one is the one to work on
  }, 'note');
  if (refused) kick(cap, 'no');                      // already four in this plate
  if (adding) app.bus.emit('preview', { inst: id });
}
