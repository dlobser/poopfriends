// The sequencer: bar cards with round plates (mockup A), the one-bar zoom view (mockup B) and the
// hopping-bug playhead (mockup D). Re-renders from `change`, lights up from `step`.
//
// Every tap/drop target is a `.spot` with data-step and data-cell, in both views:
//   cards view:  .card[data-bar] > .plates > .plate[data-step] > .spot (two .spot.half when the step is split)
//   zoom view:   .zoom > .zbody > .zgrid > .zcol[data-step] > .spot.zspot > 4 x .lane (lane i shows note i)
// A sticker inside a spot is a .hd[data-inst] (see sticker.js).
//
// With the sound lock open a sticker whose note is off the middle rung wears a pitch pip (.pp).
//
// Tools (grid lock): setTool('split') turns taps on plates into scissors snips instead of opening
// the picker; the snip itself is js/tools/actions.js and comes back as bus 'snip' to be animated.
//
// Exports: init(app), setZoom(barIndex | null), getZoom(), setPage(n), spotEl(step, cell),
//          setTool(name | null), getTool(), visibleBar()
// Emits:   bus 'zoom' { bar }   (bar is null when showing all the bars)
//          bus 'tool' { tool }  (null when taps are plain taps again)

import { headBox, instSig } from './sticker.js';
import { openPicker } from './picker.js';
import { clamp, kick } from './dom.js';
import { pitchPip } from '../tools/glyphs.js';
import { snip } from '../tools/actions.js';

// All the bars in view at once (desktop, tablets on their side). Everything else pages four bar cards
// at a time. Same query as the WIDE blocks in css/app.css and css/tools.css.
const WIDE = '(min-aspect-ratio:1/1) and (min-width:1000px) and (min-height:580px)';
const PER_PAGE = 4;          // bar cards per page on a phone

let app = null, root = null, bug = null, bugArt = null, mq = null;
let zoomBar = null;          // which bar is zoomed, or null
let page = 0;                // phone page when a song has more than four bars
let follow = true;           // auto-follow the playing bar
let structSig = '';
let wasGridOpen = false;
let tool = null;             // 'split' while the scissors are out
let playing = false, playBar = -1, lit = null, hopTimer = 0;

export function init(a) {
  app = a;
  root = a.els.seq;
  bug = document.createElement('div');
  bug.className = 'bug';
  bug.hidden = true;
  bug.innerHTML = `<div class="bug-art">${a.art.iconSVG('bug')}</div>`;
  bugArt = bug.firstChild;
  root.append(bug);

  mq = matchMedia(WIDE);
  mq.addEventListener('change', render);
  root.addEventListener('click', onClick);
  a.bus.on('change', render);
  a.bus.on('step', onStep);
  a.bus.on('transport', onTransport);
  a.bus.on('snip', onSnip);
  if (globalThis.ResizeObserver) new ResizeObserver(() => placeBug(0)).observe(root);
  render();
}

export function getZoom() { return zoomBar; }

// Zoom one bar to fill the sequencer (4 columns x 4 lanes), or pass null to show every bar again.
export function setZoom(bar) {
  const song = app.model.currentSong(app.store.get());
  zoomBar = bar == null ? null : clamp(Math.floor(bar), 0, song.bars - 1);
  follow = zoomBar == null || !playing || zoomBar === playBar;
  render();
  app.bus.emit('zoom', { bar: zoomBar });
}

export function setPage(n) {
  page = Math.max(0, Math.floor(n));
  follow = !playing || Math.floor(playBar / PER_PAGE) === page;
  render();
}

// The bar the kid is looking at: the one playing, the zoomed one, or the first of the phone page.
export function visibleBar() {
  if (playing && playBar >= 0) return playBar;
  return zoomBar ?? page * PER_PAGE;
}

// 'split' = scissors: a tap on a plate snips it in two, a tap on a split plate joins it again.
export function setTool(name) {
  const next = name || null;
  if (next === tool) return;
  tool = next;
  root.classList.toggle('tool-split', tool === 'split');
  app.bus.emit('tool', { tool });
}
export function getTool() { return tool; }

export function spotEl(step, cell = 0) {
  return root.querySelector(`.spot[data-step="${step}"][data-cell="${cell}"]`);
}

// ---------- render ----------
const barColor = (b) => app.model.PALETTE[app.model.BAR_COLORS[b % app.model.BAR_COLORS.length]];
const pips = (n) => '<i></i>'.repeat(n);

function pageCount(song) {
  return zoomBar == null && !mq.matches && song.bars > PER_PAGE ? Math.ceil(song.bars / PER_PAGE) : 1;
}

function render() {
  const p = app.store.get();
  const song = app.model.currentSong(p);
  const gridOpen = !!p.locks.grid;
  if (wasGridOpen && !gridOpen) { zoomBar = null; setTool(null); }   // relocking puts the simple view back
  wasGridOpen = gridOpen;
  if (zoomBar != null) zoomBar = clamp(zoomBar, 0, song.bars - 1);
  const pages = pageCount(song);
  page = clamp(page, 0, pages - 1);

  const sig = [song.id, song.bars, song.steps.map((s) => s.cells.length).join(''), zoomBar, pages, gridOpen ? 1 : 0].join('|');
  if (sig !== structSig) {
    structSig = sig;
    for (const node of [...root.children]) if (node !== bug) node.remove();
    const t = document.createElement('template');
    t.innerHTML = zoomBar != null ? zoomHTML(song) : (pages > 1 ? pagerHTML(song, pages) : '') + cardsHTML(song, gridOpen);
    root.insertBefore(t.content, bug);
  }
  applyPage(pages);
  fill(p, song);
  light();
  placeBug(0);
}

function spotHTML(step, cell, cls, inner) {
  return `<button class="spot${cls}" data-step="${step}" data-cell="${cell}" aria-label="Step ${step + 1}">${inner}</button>`;
}

function cardsHTML(song, gridOpen) {
  const dish = '<span class="dish"><span class="ring"></span><span class="heads" data-n="0"></span></span>';
  let html = `<div class="cards${song.bars > 4 ? ' many' : ''}" style="--bars:${song.bars}">`;
  for (let b = 0; b < song.bars; b++) {
    html += `<section class="card" data-bar="${b}" style="--c:${barColor(b)}" aria-label="Bar ${b + 1}"><div class="bg wob"></div>` +
      // the bar's tab counts the bar in pips; with the grid lock open it is also the way into the zoom view
      (gridOpen
        ? `<button class="tab zoomtab" data-zoom="${b}" aria-label="Zoom in on bar ${b + 1}">${pips(b + 1)}${app.art.iconSVG('zoom')}</button>`
        : `<div class="tab">${pips(b + 1)}</div>`) +
      // .sa / .sb: the left / right column of plates has a split step in it (tools.css widens it)
      `<div class="plates${[0, 2].some((k) => song.steps[b * 4 + k].cells.length > 1) ? ' sa' : ''}${[1, 3].some((k) => song.steps[b * 4 + k].cells.length > 1) ? ' sb' : ''}">`;
    for (let k = 0; k < 4; k++) {
      const step = b * 4 + k, n = song.steps[step].cells.length;
      html += `<div class="plate${n > 1 ? ' split' : ''}" data-step="${step}">`;
      for (let c = 0; c < n; c++) html += spotHTML(step, c, n > 1 ? ' half' : '', dish);
      html += '</div>';
    }
    html += '</div></section>';
  }
  return html + '</div>';
}

function pagerHTML(song, pages) {
  let html = '<div class="seq-pager">';
  for (let g = 0; g < pages; g++) {
    html += `<button class="pg" data-page="${g}" aria-label="Bars ${g * PER_PAGE + 1} to ${Math.min(song.bars, (g + 1) * PER_PAGE)}">`;
    for (let b = g * PER_PAGE; b < Math.min(song.bars, (g + 1) * PER_PAGE); b++) html += `<i style="--c:${barColor(b)}"></i>`;
    html += '</button>';
  }
  return html + '</div>';
}

function zoomHTML(song) {
  let html = `<div class="zoom"><div class="ztabs${song.bars > 4 ? ' many' : ''}">`;
  for (let b = 0; b < song.bars; b++) {
    html += `<button class="ztab${b === zoomBar ? ' view' : ''}" data-zoom="${b}" style="--c:${barColor(b)}" aria-label="Bar ${b + 1}">${pips(b + 1)}</button>`;
  }
  html += `<button class="ztab zexit" data-zoom="exit" aria-label="Show all the bars">${app.art.iconSVG('cross')}</button></div>` +
    `<div class="zbody" style="--c:${barColor(zoomBar)}"><div class="bg wob"></div><div class="zgrid">`;
  const lanes = '<span class="lane"></span>'.repeat(app.model.MAX_NOTES);
  for (let k = 0; k < 4; k++) {
    const step = zoomBar * 4 + k, n = song.steps[step].cells.length;
    html += `<div class="zcol${n > 1 ? ' split' : ''}" data-step="${step}">`;
    for (let c = 0; c < n; c++) html += spotHTML(step, c, ' zspot', lanes);
    html += '</div>';
  }
  return html + '</div></div></div>';
}

function applyPage(pages) {
  for (const card of root.querySelectorAll('.card')) {
    card.hidden = pages > 1 && Math.floor(+card.dataset.bar / PER_PAGE) !== page;
  }
  for (const tab of root.querySelectorAll('.pg')) tab.classList.toggle('view', +tab.dataset.page === page);
}

// Put the right stickers in every spot; only touches spots whose contents changed.
function fill(p, song) {
  const byId = new Map(p.instruments.map((i) => [i.id, i]));
  for (const spot of root.querySelectorAll('.spot')) {
    const notes = (app.model.cellOf(song, +spot.dataset.step, +spot.dataset.cell) ?? []).filter((n) => byId.has(n.inst));
    const sig = notes.map((n) => `${instSig(byId.get(n.inst))}^${n.pitch}`).join('|');
    if (spot.dataset.sig === sig) continue;
    spot.dataset.sig = sig;
    const head = (n) => {
      const box = headBox(app, byId.get(n.inst));
      const pp = pitchPip(n.pitch);          // only shown while the sound lock is open (tools.css)
      if (pp) box.append(pp);
      return box;
    };
    if (spot.classList.contains('zspot')) {
      [...spot.children].forEach((lane, i) => {
        lane.replaceChildren(...(notes[i] ? [head(notes[i])] : []));
        lane.classList.toggle('full', !!notes[i]);
      });
    } else {
      const heads = spot.querySelector('.heads');
      heads.dataset.n = notes.length;
      heads.replaceChildren(...notes.map(head));
    }
    spot.classList.toggle('full', notes.length > 0);
  }
}

// ---------- taps ----------
function onClick(e) {
  const z = e.target.closest('[data-zoom]');
  if (z) { setZoom(z.dataset.zoom === 'exit' ? null : +z.dataset.zoom); return; }
  const pg = e.target.closest('[data-page]');
  if (pg) { setPage(+pg.dataset.page); return; }
  const spot = e.target.closest('.spot');
  if (!spot) return;
  if (tool === 'split') snip(app, +spot.dataset.step);
  else openPicker(+spot.dataset.step, +spot.dataset.cell);
}

// A step was just snipped or joined (the cards are already redrawn): play the little show.
function onSnip({ step, did }) {
  const el = root.querySelector(`.plate[data-step="${step}"], .zcol[data-step="${step}"]`);
  if (!el) return;
  if (did === 'split') {
    const sc = document.createElement('span');
    sc.className = 'snipper';
    sc.innerHTML = app.art.iconSVG('split');
    el.append(sc);
    setTimeout(() => sc.remove(), 600);
    kick(el, 'snipped', 600);
  } else kick(el, 'joined', 450);
}

// ---------- playhead ----------
function light() {
  for (const el of root.querySelectorAll('.spot.on,.card.on,.ztab.playing,.pg.playing')) el.classList.remove('on', 'playing');
  if (!lit) return;
  const bar = Math.floor(lit.step / 4);
  spotEl(lit.step, lit.cell)?.classList.add('on');
  root.querySelector(`.card[data-bar="${bar}"]`)?.classList.add('on');
  root.querySelector(`.ztab[data-zoom="${bar}"]`)?.classList.add('playing');
  root.querySelector(`.pg[data-page="${Math.floor(bar / PER_PAGE)}"]`)?.classList.add('playing');
}

function onStep(ev) {
  const song = app.model.currentSong(app.store.get());
  clearTimeout(hopTimer);
  if (ev.songId !== song.id || !song.steps[ev.step]) {      // another song of the chain is playing
    if (lit) { lit = null; playBar = -1; light(); placeBug(0); }
    return;
  }
  const bar = Math.floor(ev.step / 4);
  if (bar !== playBar) {
    playBar = bar;
    if (follow && zoomBar != null && zoomBar !== bar) { zoomBar = bar; lit = null; render(); app.bus.emit('zoom', { bar }); }
    else if (follow && zoomBar == null && pageCount(song) > 1 && Math.floor(bar / PER_PAGE) !== page) { page = Math.floor(bar / PER_PAGE); render(); }
  }
  lit = { step: ev.step, cell: ev.cell ?? 0 };
  light();
  moveBug(spotEl(lit.step, lit.cell), 0);

  // the bug waits on the beat, then hops so that it lands just as the next sound plays
  const ms = Math.max(60, (ev.dur || 0.3) * 1000);
  const cells = song.steps[ev.step].cells.length;
  const next = lit.cell + 1 < cells ? { step: ev.step, cell: lit.cell + 1 } : { step: (ev.step + 1) % song.steps.length, cell: 0 };
  hopTimer = setTimeout(() => { if (playing) moveBug(spotEl(next.step, next.cell), ms * 0.6); }, ms * 0.36);
}

function onTransport(ev) {
  playing = !!ev?.playing;
  clearTimeout(hopTimer);
  if (playing) { follow = true; return; }
  lit = null;
  playBar = -1;
  light();
  placeBug(220);
}

// ---------- the bug ----------
// Where the bug rests: the plate that is sounding, or the very first plate while stopped.
function placeBug(ms) {
  moveBug(lit ? spotEl(lit.step, lit.cell) : spotEl(0, 0), ms);
}

function moveBug(spot, ms) {
  const r = spot?.getBoundingClientRect();
  if (!r || !r.width) { bug.hidden = true; return; }        // not on this page / not in the zoomed bar
  const o = root.getBoundingClientRect();
  const size = bug.offsetWidth || 30;
  // sit on the plate's upper right shoulder, clear of the bar tab (the dish is centred in its spot
  // and may be smaller than it); in the zoom view sit on top of the column
  const dish = spot.querySelector('.dish');
  const topEdge = dish ? r.top + r.height / 2 - dish.offsetHeight * 0.46 : r.top;
  const x = r.left - o.left + r.width / 2 + (dish ? dish.offsetWidth * 0.26 : 0), y = topEdge - o.top + size * 0.12;
  const from = bug.hidden ? null : bug._at;
  bug.hidden = false;
  bug._at = { x, y };
  const glide = from && ms > 0 && (Math.abs(from.x - x) > 1 || Math.abs(from.y - y) > 1);
  bug.style.transitionDuration = `${glide ? ms : 0}ms`;
  bug.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  if (glide && playing && bugArt.animate) {
    const hop = clamp(Math.hypot(x - from.x, y - from.y) * 0.3, size * 0.5, size * 1.5);
    bugArt.animate([
      { transform: 'translateY(0) scale(1,1)' },
      { transform: `translateY(${-hop.toFixed(1)}px) scale(.9,1.14)`, offset: 0.5 },
      { transform: 'translateY(0) scale(1.16,.84)', offset: 0.94 },
      { transform: 'translateY(0) scale(1,1)' },
    ], { duration: ms, easing: 'ease-in-out' });
  }
}
