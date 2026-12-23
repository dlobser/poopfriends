// Picker popup: tap a plate, then toggle which stickers sit in it (max 4). Each tap auditions the sound.
// Exports: init(app), openPicker(step, cell = 0), closePicker(), pickerTarget()
//
// Power tools that show up in here (styles in css/tools.css):
//   split step   the top shows both halves of the plate; tap one to work on it (always, so the thin
//                halves on the cards never have to be hit exactly)
//   grid lock    a scissors button snips the plate in two, or joins it again
//   sound lock   a pitch ladder: the plate's stickers in a row (tap one to choose it and hear it) and
//                the chosen one's eight coloured rungs, low to high. Tap a rung (or slide along
//                them) to move that note and hear it. One ladder at a time keeps every rung a
//                finger wide on a phone.

import { headBox, instSig } from './sticker.js';
import { iconEl, fillBtn, kick } from './dom.js';
import { LADDER, pitchColor, clampRung, pitchPip } from '../tools/glyphs.js';
import { snip } from '../tools/actions.js';

let app = null, veil = null, pop = null, grid = null, cap = null, dishHeads = null, dish = null;
let halves = null, snipBtn = null, ladders = null;
let cur = null;          // { step, cell } while open
let gridSig = '', ladSig = '';
let slide = null;        // a finger sliding along a ladder: { pid, row, moved }
let ladCur = null;       // the instrument whose ladder is showing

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
    '<div class="pop-grid"></div>' +
    '<div class="pop-ladders" aria-label="How high each one plays" hidden></div>' +
    '<button class="btn ok" aria-label="Done" style="--c:var(--mint);--r:6deg"></button></div>';
  pop = veil.firstChild;
  grid = pop.querySelector('.pop-grid');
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
  ladders.addEventListener('pointerdown', onRungDown);
  ladders.addEventListener('click', onLadderClick);
  addEventListener('pointermove', onRungMove);
  addEventListener('pointerup', endSlide);
  addEventListener('pointercancel', endSlide);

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
  ladCur = null;
  render();
  veil.classList.add('open');
  return true;
}

export function closePicker() {
  cur = null;
  slide = null;
  veil.classList.remove('open');
}

// A head sticker for a note, wearing its pitch pip.
function noteHead(inst, note) {
  const box = headBox(app, inst);
  const pp = pitchPip(note.pitch);
  if (pp) box.append(pp);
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
    b.setAttribute('aria-label', inst.character);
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

  // pitch ladder (sound lock): every sticker in the plate has one, the chosen one's shows
  const list = p.locks.sound ? shown(notes) : [];
  if (!list.some((n) => n.inst === ladCur)) ladCur = list.length ? list[list.length - 1].inst : null;
  ladders.hidden = !list.length;
  pop.classList.toggle('lad', list.length > 0);
  const lsig = list.map((n) => instSig(byId.get(n.inst))).join('|');
  if (lsig !== ladSig) {
    ladSig = lsig;
    slide = null;
    ladders.replaceChildren(...list.map((n) => ladderRow(byId.get(n.inst))));
  }
  list.forEach((n, i) => {
    const row = ladders.children[i], at = clampRung(n.pitch);
    row.classList.toggle('cur', n.inst === ladCur);
    row.firstChild.setAttribute('aria-pressed', n.inst === ladCur);
    for (const r of row.querySelectorAll('.rung')) {
      r.classList.toggle('on', +r.dataset.p === at);
      r.setAttribute('aria-pressed', +r.dataset.p === at);
    }
  });
}

function ladderRow(inst) {
  const row = document.createElement('div');
  row.className = 'ladder';
  row.dataset.inst = inst.id;
  const head = document.createElement('button');
  head.className = 'lad-head';
  head.setAttribute('aria-label', `Hear the ${inst.character} and change how high it plays`);
  head.append(headBox(app, inst));
  const rungs = document.createElement('div');
  rungs.className = 'rungs';
  const n = LADDER.max - LADDER.min;
  for (let pch = LADDER.min; pch <= LADDER.max; pch++) {
    const r = document.createElement('button');
    r.className = 'rung';
    r.dataset.p = pch;
    r.style.setProperty('--pc', pitchColor(pch));
    r.style.setProperty('--h', ((pch - LADDER.min) / n).toFixed(3));
    r.setAttribute('aria-label', pch === 0 ? 'Middle' : `${Math.abs(pch)} ${pch > 0 ? 'higher' : 'lower'}`);
    r.append(document.createElement('i'));
    rungs.append(r);
  }
  row.append(head, rungs);
  return row;
}

// ---------- pitch ladder taps and slides ----------
function hear(id, pitch) {
  app.audio.preview(id, pitch);
  app.bus.emit('preview', { inst: id });
}

function setRung(row, rung, first) {
  if (!cur || !row || !rung) return;
  const id = row.dataset.inst, pitch = +rung.dataset.p, { step, cell } = cur;
  const changed = app.store.update((p) => {
    app.model.setNotePitch(app.model.currentSong(p), step, cell, id, pitch);
  }, 'pitch', { undo: first });                       // one slide along the ladder is one undo step
  if (changed || first) hear(id, pitch);
  if (changed) kick(rung, 'ding', 300);
  return changed;
}

function onRungDown(e) {
  const rung = e.target.closest('.rung');
  if (!rung || e.button > 0) return;
  slide = { pid: e.pointerId, row: rung.closest('.ladder'), moved: false };
  slide.moved = !!setRung(slide.row, rung, true);
}
function onRungMove(e) {
  if (!slide || e.pointerId !== slide.pid) return;
  const rung = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.rung');
  if (!rung || rung.closest('.ladder') !== slide.row || rung.classList.contains('on')) return;
  if (setRung(slide.row, rung, !slide.moved)) slide.moved = true;
}
function endSlide(e) {
  if (slide && e.pointerId === slide.pid) slide = null;
}
function onLadderClick(e) {
  const head = e.target.closest('.lad-head');
  if (head && cur) {
    const id = head.parentNode.dataset.inst;
    const note = app.model.noteOf(app.model.currentSong(app.store.get()), cur.step, cur.cell, id);
    hear(id, note?.pitch ?? 0);
    if (ladCur !== id) { ladCur = id; render(); }       // show this one's ladder
    kick(head, 'bump', 320);
    return;
  }
  const rung = e.target.closest('.rung');
  if (rung && e.detail === 0) setRung(rung.closest('.ladder'), rung, true);      // keyboard
}

function onPick(e) {
  const b = e.target.closest('.pick');
  if (!b || !cur) return;
  const id = b.dataset.inst, { step, cell } = cur;
  // adding (or trying to) lets you hear it, and the sound goes out before anything is redrawn
  const adding = !app.model.hasNote(app.model.currentSong(app.store.get()), step, cell, id);
  if (adding) { app.audio.preview(id, 0); ladCur = id; }         // the newcomer's ladder shows
  let refused = false;
  app.store.update((p) => {
    const song = app.model.currentSong(p);
    if (app.model.hasNote(song, step, cell, id)) app.model.removeNote(song, step, cell, id);
    else refused = !app.model.addNote(song, step, cell, id);
  }, 'note');
  if (refused) kick(cap, 'no');                      // already four in this plate
  if (adding) app.bus.emit('preview', { inst: id });
}
