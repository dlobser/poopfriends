// Picker popup: tap a plate, then toggle which stickers sit in it (max 4). Each tap auditions the sound.
// Exports: init(app), openPicker(step, cell = 0), closePicker(), pickerTarget()
// When the stickers do not all fit, their grid scrolls, and the cut-off edge fades under an arrow.
//
// Power tools that show up in here (styles in css/tools.css):
//   split step   the top shows both halves of the plate; tap one to work on it (always, so the thin
//                halves on the cards never have to be hit exactly)
//   grid lock    a scissors button snips the plate in two, or joins it again
//   sound lock   a pitch line for every sticker in the plate, all at once, one under the other: the
//                character in the middle is its home note, lower rungs to the left, higher to the
//                right (js/ui/pitchline.js). Tap a rung, or the character, to move that note and hear it.
//                A sticker whose note has settings of its own wears a small sliders badge.

import { headBox, instSig, instLabel } from './sticker.js';
import { iconEl, fillBtn, kick } from './dom.js';
import { pitchPip, noteBadge } from '../tools/glyphs.js';
import { pitchLine, showPitch, centrePitch, wirePitchLines, edgeHints } from './pitchline.js';
import { snip } from '../tools/actions.js';

let app = null, veil = null, pop = null, grid = null, cap = null, dishHeads = null, dish = null;
let halves = null, snipBtn = null, ladders = null;
let cur = null;          // { step, cell } while open
let gridSig = '', ladSig = '';
let centred = false;     // the pitch lines have been scrolled to their notes since the picker opened

export function init(a) {
  app = a;
  veil = document.createElement('div');
  veil.className = 'veil';
  const half = (c) => `<button class="pop-half" data-cell="${c}" aria-label="${c ? 'Second' : 'First'} half of the step"><span class="ring"></span><span class="heads" data-n="0"></span></button>`;
  veil.innerHTML =
    '<div class="pop" role="dialog" aria-label="Choose who plays here"><div class="bg wob"></div>' +
    '<div class="pop-top"><div class="pop-dish"><span class="ring"></span><span class="heads" data-n="0"></span></div>' +
    `<div class="pop-halves" hidden>${half(0)}${half(1)}</div>` +
    `<div class="cap">${'<i></i>'.repeat(a.model.MAX_NOTES)}</div>` +
    '<button class="btn mini pop-snip" aria-label="Split this step in two, or join it again" style="--c:var(--mint);--r:3deg" hidden></button>' +
    '<span class="pop-gap"></span></div>' +
    '<div class="pop-gridw"><div class="pop-grid"></div></div>' +
    '<div class="pop-ladders" role="group" aria-label="How high each one plays" hidden></div>' +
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
  wirePitchLines(ladders, setPitch);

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
  centred = false;
  render();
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
  const list = p.locks.sound ? shown(notes) : [];
  ladders.hidden = !list.length;
  pop.classList.toggle('lad', list.length > 0);
  const lsig = list.map((n) => instSig(byId.get(n.inst))).join('|');
  if (lsig !== ladSig) {
    ladSig = lsig;
    centred = false;
    ladders.replaceChildren(...list.map((n) => pitchLine(app, byId.get(n.inst))));
  }
  list.forEach((n, i) => showPitch(ladders.children[i], n.pitch, { tweaked: app.model.noteIsTweaked(n) }));
  if (!centred) {
    centred = true;
    requestAnimationFrame(() => { for (const line of ladders.children) centrePitch(line); grid._hints(); });
  }
}

// ---------- pitch lines ----------
function hear(id, pitch, note) {
  const own = app.model.noteOverrides(note);
  if (own) app.audio.preview(id, pitch, own); else app.audio.preview(id, pitch);
  app.bus.emit('preview', { inst: id });
}

// A tap on a rung (or a slide reaching one). One slide along a line is one undo step.
function setPitch(line, pitch, first) {
  if (!cur || !line) return false;
  const id = line.dataset.inst, { step, cell } = cur;
  const changed = app.store.update((p) => {
    app.model.setNotePitch(app.model.currentSong(p), step, cell, id, pitch);
  }, 'pitch', { undo: first });
  const note = app.model.noteOf(app.model.currentSong(app.store.get()), step, cell, id);
  if (changed || first) hear(id, note?.pitch ?? pitch, note);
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
  }, 'note');
  if (refused) kick(cap, 'no');                      // already four in this plate
  if (adding) app.bus.emit('preview', { inst: id });
}
