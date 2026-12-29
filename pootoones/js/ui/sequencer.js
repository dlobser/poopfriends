// The sequencer: bar cards with round plates (mockup A), the one-bar zoom view (mockup B) and the
// hopping-bug playhead (mockup D). Re-renders from `change`, lights up from `step`.
//
// Staying smooth on a phone (measured with dev tools at 4x CPU slow-down; keep it this way):
//   `step`    moves two small layers (the lit plate, see showLit) and the bug by their transforms,
//             and flips a class on the card when the bar changes. Nothing in a card is restyled, so
//             no card is painted again while the music plays. It never asks the browser where
//             anything is: that comes from `geo`, a table of every spot's place that is measured
//             once per layout (after a re-build, a page flip or a resize), never inside an event
//             handler.
//   `change`  re-builds the cards only when their structure changed (bars, splits, zoom, page
//             count, grid lock). Otherwise it only touches the spots whose notes changed, and in
//             those only the stickers that came or went.
//   presses   a plate squashes on pointer-down, before anything else happens.
//
// Taps that the browser drops: after a fast flick (a sticker thrown off a plate, say) Chrome on a
// phone swallows the next tap for about a third of a second, and a press held a little long never
// becomes a click at all. Both feel like a dead plate, so a touch that went down and came up on
// the same spot without moving counts as a tap even when no click follows (see TAP_WAIT).
//
// Every tap/drop target is a `.spot` with data-step and data-cell, in both views:
//   cards view:  .card[data-bar] > .plates > .plate[data-step] > .spot (two .spot.half when the step is split;
//                then the plate is the button and the halves are plain boxes inside it, see cardsHTML)
//   zoom view:   .zoom > .zbody > .zgrid > .zcol[data-step] > .spot.zspot > 4 x .lane (lane i shows note i)
// A sticker inside a spot is a .hd[data-inst] (see sticker.js).
// The plate that is sounding: .seq-lit > .seq-pop > a lit copy of its .spot (never a tap or drop target).
//
// With the sound lock open a sticker whose note is off the middle rung wears a pitch pip (.pp), and a
// note with settings of its own (a preset or effects of its own, see model.js) a sliders badge (.nb).
//
// One, two or three bars: the cards carry .n1 / .n2 / .n3 and stack in one column on an upright screen
// (css/app.css); a card much wider than it is high lays its four plates out in a row.
//
// Tools (grid lock): setTool('split') turns taps on plates into scissors snips instead of opening
// the plate pop-up; the snip itself is js/tools/actions.js and comes back as bus 'snip' to be animated.
//
// One bar round and round: while a bar is zoomed only that bar plays (audio.setLoop, see syncLoop), and
// the zoomed card wears a pair of chasing arrows. The view does not follow the music then, the music
// follows the view. Zooming out, or another part coming on show, ends it. It rests while the board is not
// what is being listened to: in movie mode, and while a demo is auditioned.
//
// Pages: four bars a page, or two when four would squeeze the stage under STAGE_FLOOR on an upright
// phone (see fitPages; the cards then carry .duo). Use showBar(bar) to turn to the page a bar is on.
// <body> carries seq-paged / seq-duo / seq-many to match (see shape()); the layout reads those.
//
// Exports: init(app), setZoom(barIndex | null), getZoom(), setPage(n), showBar(bar), spotEl(step, cell),
//          setTool(name | null), getTool(), visibleBar(), spotHit(x, y, held)
// Emits:   bus 'zoom' { bar }   (bar is null when showing all the bars)
//          bus 'tool' { tool }  (null when taps are plain taps again)

import { headBox, instSig, instLabel } from './sticker.js';
import { openPicker } from './picker.js';
import { clamp, kick } from './dom.js';
import { pitchPip, noteBadge, loopSVG } from '../tools/glyphs.js';
import { snip } from '../tools/actions.js';

// All the bars in view at once (desktop, tablets on their side). Everything else pages four bar cards
// at a time. Same query as the WIDE blocks in css/app.css and css/tools.css.
const WIDE = '(min-aspect-ratio:1/1) and (min-width:1000px) and (min-height:580px)';
const QUAD = 4, DUO = 2;     // bar cards per page on a phone: four (two rows), or two (one row) when short of room
// A stage lower than this cannot be read any more. Rather than squash it further, the pages go down
// to two bars each, which hands the stage a whole row of cards (see fitPages; css: .cards.duo).
const STAGE_FLOOR = 110;
let perPage = QUAD;
const shapes = new Map();    // what fitPages decided for each screen size and set of open drawers

let app = null, root = null, bug = null, bugArt = null, mq = null;
let zoomBar = null;          // which bar is zoomed, or null
let page = 0;                // phone page when a song has more than four bars
let follow = true;           // auto-follow the playing bar
let structSig = '', pageSig = '';
let wasGridOpen = false;
let tool = null;             // 'split' while the scissors are out
let shownSong = null;        // id of the part on show
let movie = false, demo = false, loopSig = null;      // see syncLoop
let playing = false, playBar = -1, lit = null, hopTimer = 0;

// What is in the DOM right now, so that nothing has to be searched for while the music plays.
let spots = [];              // every .spot, in document order
let spotMap = new Map();     // "step:cell" -> .spot
let cardEls = [], ztabEls = [], pgEls = [];      // by bar, by bar, by page
let litEls = [];             // [element, class] pairs that are lit right now
// The two layers that take turns to show the sounding plate: { el, pop, spot, w, h, anims }.
let lits = [], litTurn = 0, litNow = null, litCard = null;
// Where every visible spot is, in the sequencer's own coordinates (see measure()); null = stale.
let geo = null, geoFrame = 0, bugSize = 30;
let bugWant = null;          // a bug move waiting for `geo`: { spot, ms }
let pressed = null;          // the spot under a finger
// A touch on something tappable in here: { el, id, x, y, clicked }. If it lifts without having moved
// and the browser sends no click within TAP_WAIT ms, the sequencer clicks it itself; a real click
// that turns up after that (within TAP_DEDUPE ms) is dropped, so nothing is ever tapped twice.
let tap = null, lastTap = null, selfClick = null;
const TAP_MOVE = 9, TAP_WAIT = 100, TAP_DEDUPE = 400;

export function init(a) {
  app = a;
  root = a.els.seq;
  bug = document.createElement('div');
  bug.className = 'bug';
  bug.hidden = true;
  bug.innerHTML = `<div class="bug-art">${a.art.iconSVG('bug')}</div>`;
  bugArt = bug.firstChild;
  for (let i = 0; i < 2; i++) {
    const el = document.createElement('div');
    el.className = 'seq-lit';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="seq-pop"></div>';
    root.append(el);
    lits.push({ el, pop: el.firstChild, spot: null, w: 0, h: 0, anims: [] });
  }
  root.append(bug);

  mq = matchMedia(WIDE);
  mq.addEventListener('change', render);
  root.addEventListener('click', onClick);
  // a split plate is a button made of two halves: Enter or Space on it works like a tap on the first
  root.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.plate.split')) { e.preventDefault(); e.target.querySelector('.spot').click(); }
  });
  // a plate answers the finger straight away (the picker only opens when the finger lifts)
  root.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const el = e.target.closest('.spot,[data-zoom],[data-page]');
    tap = el && e.pointerType !== 'mouse' ? { el, id: e.pointerId, x: e.clientX, y: e.clientY, clicked: false } : null;
    const spot = el?.matches('.spot') ? el : null;
    if (!spot) return;
    unpress();
    pressed = spot;
    spot.classList.add('press');
  });
  addEventListener('pointerup', (e) => {
    unpress();
    const t = tap;
    if (!t || t.id !== e.pointerId) return;
    tap = null;
    if (t.dead || Math.hypot(e.clientX - t.x, e.clientY - t.y) >= TAP_MOVE) return;     // a long press or a drag
    lastTap = t;
    setTimeout(() => {
      if (t.clicked || !t.el.isConnected) return;
      selfClick = { x: t.x, y: t.y, until: performance.now() + TAP_DEDUPE };
      t.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: t.x, clientY: t.y }));
    }, TAP_WAIT);
  });
  addEventListener('pointercancel', () => { unpress(); tap = null; });
  // The browser's own click: note that it came. One that turns up after we have stood in for it is
  // dropped wherever it lands (by then the picker may be lying over the plate).
  addEventListener('click', (e) => {
    if (!e.isTrusted) return;
    if (selfClick && performance.now() < selfClick.until && Math.hypot(e.clientX - selfClick.x, e.clientY - selfClick.y) < 2 * TAP_MOVE) {
      selfClick = null;
      e.stopImmediatePropagation();
      e.preventDefault();
      return;
    }
    if (lastTap) lastTap.clicked = true;
  }, true);
  // a long press that opened the sound card (js/ui/drag.js) is not a tap on the plate under it
  a.bus.on('tweak', () => { if (tap) tap.dead = true; });
  a.bus.on('change', render);
  a.bus.on('step', onStep);
  a.bus.on('transport', onTransport);
  a.bus.on('snip', onSnip);
  a.bus.on('shelf', render);                 // the row of padlocks came or went: other pages may fit
  a.bus.on('movie', (e) => { movie = !!e?.on; syncLoop(); });
  a.bus.on('audition', (e) => { demo = !!e?.on; syncLoop(); });
  // The sequencer changed size: the browser has just laid the page out, so reading it here is free.
  // (The stage is watched too: a drawer that opens is paid for by the stage before the sequencer.)
  if (globalThis.ResizeObserver) {
    const ro = new ResizeObserver(() => { measure(); placeBug(0); clearTimeout(fitTimer); fitTimer = setTimeout(fitPages, FIT_WAIT); });
    ro.observe(root);
    if (a.els.stage) ro.observe(a.els.stage);
  }
  else addEventListener('resize', stale);
  render();
}

function unpress() {
  if (!pressed) return;
  pressed.classList.remove('press');
  pressed = null;
}

export function getZoom() { return zoomBar; }

// Zoom one bar to fill the sequencer (4 columns x 4 lanes), or pass null to show every bar again.
export function setZoom(bar) {
  const song = app.model.currentSong(app.store.get());
  zoomBar = bar == null ? null : clamp(Math.floor(bar), 0, song.bars - 1);
  follow = true;
  render();
  app.bus.emit('zoom', { bar: zoomBar });
}

// Tell the sound engine which bar to go round in, or that there is none. Called after every render;
// it only speaks up when the answer changes.
function syncLoop() {
  const bar = zoomBar == null || movie || demo ? null : zoomBar;
  const sig = bar == null ? 'all' : `${shownSong}:${bar}`;
  if (sig === loopSig) return;
  loopSig = sig;
  app.audio.setLoop?.(bar == null ? null : { bar });
}

export function setPage(n) {
  page = Math.max(0, Math.floor(n));
  follow = !playing || Math.floor(playBar / perPage) === page;
  render();
}

// ---------- how many bars a page ----------
// Four when there is room. When four would leave the stage under STAGE_FLOOR (a small phone with
// more than four bars and the drawers open), two. Called once the page has stopped changing size
// (FIT_WAIT after the last ResizeObserver call above: the drawers and the stage slide for half a
// second), never from an event handler, and it only measures once for each screen size and set of
// open drawers; after that render() knows the answer at once.
const FIT_WAIT = 650;
let fitTimer = 0, fitSeen = '';
function shapeKey() {
  const p = app.store.get();
  // (the bars of the part count too: one to four of them stack differently; the row of padlocks is a drawer)
  const bars = Math.min(app.model.currentSong(p).bars, QUAD + 1);
  return `${innerWidth}x${innerHeight}|${['song', 'sound', 'grid'].map((k) => (p.locks[k] ? 1 : 0)).join('')}|${bars}|${document.body.classList.contains('shelf-open') ? 'shelf' : ''}`;
}
function fitPages() {
  const song = app.model.currentSong(app.store.get());
  // no pages on show, or none possible (two bars or fewer always fit; the zoom and a wide screen never page)
  if (zoomBar != null || mq.matches || song.bars <= DUO || document.body.classList.contains('movie')) return false;
  const key = shapeKey();
  let want = shapes.get(key);
  if (want == null) {
    const cards = root.querySelector('.cards'), stage = app.els.stage;
    if (!cards || !stage) return false;
    // Only a page at rest can be measured: the stage must be done sliding, and as high as it was a
    // moment ago. Otherwise look again shortly.
    const seen = `${key}:${stage.offsetHeight}`;
    const sliding = !!stage.getAnimations?.().some((a) => a.transitionProperty && a.playState === 'running');
    if (sliding || seen !== fitSeen) {
      fitSeen = seen;
      clearTimeout(fitTimer);
      fitTimer = setTimeout(fitPages, 180);
      return false;
    }
    // How high would the stage be with four? (Asked without its slide, which would answer with the
    // height it has now. Only an upright screen stacks the stage on the sequencer.)
    const was = cards.classList.contains('duo');
    if (was) { stage.style.transition = 'none'; cards.classList.remove('duo'); shape(); }
    want = innerHeight >= innerWidth && stage.offsetHeight < STAGE_FLOOR ? DUO : QUAD;
    if (was) { cards.classList.add('duo'); shape(); void stage.offsetHeight; stage.style.transition = ''; }
    if (shapes.size > 40) shapes.clear();
    shapes.set(key, want);
  }
  if (want === perPage) return false;
  page = Math.floor(page * perPage / want);
  perPage = want;
  render();
  return true;
}

// Turn to the page that holds a bar.
export function showBar(bar) {
  setPage(Math.floor(Math.max(0, bar) / perPage));
}

// The bar the kid is looking at: the one playing, the zoomed one, or the first of the phone page.
export function visibleBar() {
  if (playing && playBar >= 0) return playBar;
  return zoomBar ?? page * perPage;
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
  return spotMap.get(`${step}:${cell}`) ?? null;
}

// For drags: call once when a drag starts, then ask the returned function which spot is under a
// point (client coordinates) as often as you like. It answers from `geo`, so following a finger
// never makes the browser lay the page out.
// hit(x, y, held): `held` is the spot that is lit as the drop target right now, if any.
// A drop target is never smaller than FINGER, although half of a split plate is drawn as narrow as
// 33px (two of them share a plate, and four plates share a card: there is no room to draw them wider):
//   - the spot that is lit keeps the finger until it is clearly off it: its box, grown to FINGER wide
//     and high, is asked first. So a half that has lit up is a 44px target, and a sticker that
//     wavers on the line between two halves does not flicker between them;
//   - a finger in the gap between two plates, or just off the edge of one, gets the nearest spot
//     whose box grown to FINGER reaches it, instead of nothing (nothing meant "take the sticker out").
const FINGER = 44;
export function spotHit() {
  if (!geo) measure();
  const o = root.getBoundingClientRect();
  const grow = (g) => ({ x: Math.max(0, (FINGER - g.w) / 2), y: Math.max(0, (FINGER - g.h) / 2) });
  return (x, y, held = null) => {
    if (!geo) return null;
    const px = x - o.left - root.clientLeft, py = y - o.top - root.clientTop;
    const h = held && geo.get(held);
    if (h && held.isConnected) {
      const m = grow(h), mx = Math.max(m.x, 4), my = Math.max(m.y, 4);
      if (px >= h.l - mx && px < h.l + h.w + mx && py >= h.t - my && py < h.t + h.h + my) return held;
    }
    let near = null, nearD = Infinity;
    for (const [spot, g] of geo) {
      if (px >= g.l && px < g.l + g.w && py >= g.t && py < g.t + g.h) return spot.isConnected ? spot : null;
      const m = grow(g), mx = Math.max(m.x, 6), my = Math.max(m.y, 6);
      const ox = Math.max(g.l - px, px - (g.l + g.w), 0), oy = Math.max(g.t - py, py - (g.t + g.h), 0);
      if (ox <= mx && oy <= my && ox + oy < nearD && spot.isConnected) { near = spot; nearD = ox + oy; }
    }
    return near;
  };
}

// ---------- render ----------
const barColor = (b) => app.model.PALETTE[app.model.BAR_COLORS[b % app.model.BAR_COLORS.length]];
const pips = (n) => '<i></i>'.repeat(n);

function pageCount(song) {
  if (zoomBar != null || mq.matches || song.bars <= perPage) return 1;
  return Math.ceil(song.bars / perPage);
}

const splitsOf = (song, from, to) => song.steps.slice(from, to).map((s) => s.cells.length).join('');

function render() {
  const p = app.store.get();
  const song = app.model.currentSong(p);
  const gridOpen = !!p.locks.grid;
  const wasZoomed = zoomBar;
  if (wasGridOpen && !gridOpen) { zoomBar = null; setTool(null); }   // relocking puts the simple view back
  if (shownSong !== null && shownSong !== song.id) zoomBar = null;   // another part: all of it
  shownSong = song.id;
  wasGridOpen = gridOpen;
  if (zoomBar != null) zoomBar = clamp(zoomBar, 0, song.bars - 1);
  if (zoomBar !== wasZoomed) queueMicrotask(() => app.bus.emit('zoom', { bar: zoomBar }));
  // a screen and drawers seen before: the pages it had then (fitPages measures the ones not seen yet)
  const known = shapes.get(shapeKey());
  if (known && known !== perPage) { page = Math.floor(page * perPage / known); perPage = known; }
  const pages = pageCount(song);
  page = clamp(page, 0, pages - 1);

  // The structure: what has to be re-built when it changes. The zoom view shows one bar, so only
  // that bar's splits count, and moving to another bar that is split the same way re-uses the
  // view as it stands (retarget()).
  const zoomed = zoomBar != null;
  const sig = zoomed
    ? ['z', song.id, song.bars, splitsOf(song, zoomBar * 4, zoomBar * 4 + 4)].join('|')
    : ['c', song.id, song.bars, splitsOf(song, 0, song.steps.length), pages, perPage, gridOpen ? 1 : 0].join('|');
  let moved = false, same = false;
  if (sig !== structSig) {
    structSig = sig;
    pageSig = '';
    unpress();
    for (const node of [...root.children]) if (node !== bug && !node.classList.contains('seq-lit')) node.remove();
    dropLit();
    const t = document.createElement('template');
    t.innerHTML = zoomed ? zoomHTML(song) : (pages > 1 ? pagerHTML(song, pages) : '') + cardsHTML(song, gridOpen);
    root.insertBefore(t.content, lits[0].el);
    shape();
    index();
    moved = true;
  } else if (zoomed && +root.querySelector('.zoom').dataset.bar !== zoomBar) {
    retarget();
    same = true;                           // other steps in the same places
  }
  if (applyPage(pages)) moved = true;
  fill(p, song);
  light();
  syncLoop();
  // Stickers coming and going never move a spot, so the bug is only put back when the view changed.
  if (moved) stale();
  if (moved || same) placeBug(0);
}

// Tell the page what the sequencer is showing: a pager row, two cards a page, five to eight bars. The
// layout in css/app.css follows these three classes on <body>. (It used to ask with :has(), which
// Safari before 15.4 and Firefox before 121 do not know: there the stage and the plates got the wrong
// sizes.) Called after every re-build, and by fitPages when it tries a page without .duo.
function shape() {
  const cards = root.querySelector('.cards'), list = document.body.classList;
  list.toggle('seq-paged', !!root.querySelector('.seq-pager'));
  list.toggle('seq-duo', !!cards?.classList.contains('duo'));
  list.toggle('seq-many', !!cards?.classList.contains('many'));
}

// Note what is in the DOM after a re-build.
function index() {
  spots = [...root.querySelectorAll('.cards .spot, .zoom .spot')];       // (not the lit copies)
  spotMap = new Map(spots.map((s) => [`${s.dataset.step}:${s.dataset.cell}`, s]));
  cardEls = []; ztabEls = []; pgEls = [];
  for (const el of root.querySelectorAll('.card')) cardEls[+el.dataset.bar] = el;
  for (const el of root.querySelectorAll('.ztab:not(.zexit)')) ztabEls[+el.dataset.zoom] = el;
  for (const el of root.querySelectorAll('.pg')) pgEls[+el.dataset.page] = el;
  litEls = [];
}

// The zoom view moves to another bar that is split the same way: same elements, new steps.
function retarget() {
  const zoom = root.querySelector('.zoom');
  zoom.dataset.bar = zoomBar;
  zoom.querySelector('.zbody').style.setProperty('--c', barColor(zoomBar));
  ztabEls.forEach((tab, b) => tab.classList.toggle('view', b === zoomBar));
  [...root.querySelectorAll('.zcol')].forEach((col, k) => {
    const step = zoomBar * 4 + k;
    col.dataset.step = step;
    for (const spot of col.children) {
      spot.dataset.step = step;
      spot.setAttribute('aria-label', `Step ${step + 1}`);
    }
  });
  spotMap = new Map(spots.map((s) => [`${s.dataset.step}:${s.dataset.cell}`, s]));
}

function spotHTML(step, cell, cls, inner) {
  return `<button class="spot${cls}" data-step="${step}" data-cell="${cell}" aria-label="Step ${step + 1}">${inner}</button>`;
}
// Half of a split plate in the cards view. On a phone it is thinner than a finger, so it is not a
// button of its own: the whole plate is (cardsHTML), and a tap on either half opens the picker
// with that half chosen and both shown big. It is still its own place to drop a sticker.
function halfHTML(step, cell, inner) {
  return `<span class="spot half" data-step="${step}" data-cell="${cell}">${inner}</span>`;
}

function cardsHTML(song, gridOpen) {
  const dish = '<span class="dish"><span class="ring"></span><span class="heads" data-n="0"></span></span>';
  const few = song.bars < 4 ? ` few n${song.bars}` : '';
  let html = `<div class="cards${song.bars > 4 ? ' many' : ''}${few}${pageCount(song) > 1 && perPage === DUO ? ' duo' : ''}" style="--bars:${song.bars}">`;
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
      if (n > 1) {
        html += `<div class="plate split" data-step="${step}" role="button" tabindex="0" aria-label="Step ${step + 1}, split in two">`;
        for (let c = 0; c < n; c++) html += halfHTML(step, c, dish);
      } else html += `<div class="plate" data-step="${step}">${spotHTML(step, 0, '', dish)}`;
      html += '</div>';
    }
    html += '</div></section>';
  }
  return html + '</div>';
}

function pagerHTML(song, pages) {
  let html = `<div class="seq-pager${pages >= 3 ? ' pg3' : ''}">`;      // three pages or more: narrower tabs
  for (let g = 0; g < pages; g++) {
    html += `<button class="pg" data-page="${g}" aria-label="Bars ${g * perPage + 1} to ${Math.min(song.bars, (g + 1) * perPage)}">`;
    for (let b = g * perPage; b < Math.min(song.bars, (g + 1) * perPage); b++) html += `<i style="--c:${barColor(b)}"></i>`;
    html += '</button>';
  }
  return html + '</div>';
}

function zoomHTML(song) {
  let html = `<div class="zoom" data-bar="${zoomBar}"><div class="ztabs${song.bars > 4 ? ' many' : ''}">`;
  for (let b = 0; b < song.bars; b++) {
    html += `<button class="ztab${b === zoomBar ? ' view' : ''}" data-zoom="${b}" style="--c:${barColor(b)}" aria-label="Bar ${b + 1}">${pips(b + 1)}</button>`;
  }
  html += `<button class="ztab zexit" data-zoom="exit" aria-label="Show all the bars">${app.art.iconSVG('cross')}</button></div>` +
    `<div class="zbody" style="--c:${barColor(zoomBar)}"><div class="bg wob"></div><span class="zloop" role="img" aria-label="Only this bar plays, round and round">${loopSVG()}</span><div class="zgrid">`;
  const lanes = '<span class="lane"></span>'.repeat(app.model.MAX_NOTES);
  for (let k = 0; k < 4; k++) {
    const step = zoomBar * 4 + k, n = song.steps[step].cells.length;
    html += `<div class="zcol${n > 1 ? ' split' : ''}" data-step="${step}">`;
    for (let c = 0; c < n; c++) html += spotHTML(step, c, ' zspot', lanes);
    html += '</div>';
  }
  return html + '</div></div></div>';
}

// Show the right page of cards. Returns whether the page changed (the cards on show moved).
function applyPage(pages) {
  const sig = `${pages}:${page}`;
  if (sig === pageSig) return false;
  pageSig = sig;
  cardEls.forEach((card, b) => { card.hidden = pages > 1 && Math.floor(b / perPage) !== page; });
  pgEls.forEach((tab, g) => tab.classList.toggle('view', g === page));
  return true;
}

// Put the right stickers in every spot. Only touches spots whose contents changed, and in those
// keeps every sticker that is still there (a sticker is an <img>: making one again costs a decode).
function fill(p, song) {
  const byId = new Map(p.instruments.map((i) => [i.id, i]));
  for (const spot of spots) {
    const notes = (app.model.cellOf(song, +spot.dataset.step, +spot.dataset.cell) ?? []).filter((n) => byId.has(n.inst));
    const sigs = notes.map((n) => `${instSig(byId.get(n.inst))}^${n.pitch}${app.model.noteIsTweaked(n) ? '^t' : ''}`);
    const sig = sigs.join('|');
    if (spot.tagName === 'BUTTON') {          // say who is on the plate (a split plate's halves are not buttons)
      const label = `Step ${+spot.dataset.step + 1}${notes.length ? `: ${notes.map((n) => instLabel(app, byId.get(n.inst))).join(', ')}` : ''}`;
      if (spot.getAttribute('aria-label') !== label) spot.setAttribute('aria-label', label);
    }
    if (spot._sig === sig) continue;
    spot._sig = sig;
    spot._notes = notes;                     // kept for the lit copy of this spot (showLit)
    spot._sigs = sigs;
    put(spot, notes, sigs, byId);
  }
}

// The stickers of one spot (or of its lit copy).
function put(spot, notes, sigs, byId) {
  const head = (i) => {
    const box = headBox(app, byId.get(notes[i].inst));
    const pp = pitchPip(notes[i].pitch);   // only shown while the sound lock is open (tools.css)
    if (pp) box.append(pp);
    if (app.model.noteIsTweaked(notes[i])) box.append(noteBadge());      // (the same)
    box._sig = sigs[i];
    return box;
  };
  if (spot.classList.contains('zspot')) {
    [...spot.children].forEach((lane, i) => {
      if ((lane._sig ?? '') === (sigs[i] ?? '')) return;
      lane._sig = sigs[i] ?? '';
      lane.replaceChildren(...(notes[i] ? [head(i)] : []));
      lane.classList.toggle('full', !!notes[i]);
    });
  } else {
    const heads = spot._heads ??= spot.querySelector('.heads');
    const old = new Map([...heads.children].map((el) => [el._sig, el]));
    const next = sigs.map((s, i) => old.get(s) ?? head(i));
    for (const el of [...heads.children]) if (!next.includes(el)) el.remove();
    next.forEach((el, i) => { if (heads.children[i] !== el) heads.insertBefore(el, heads.children[i] ?? null); });
    heads.dataset.n = notes.length;
  }
  spot.classList.toggle('full', notes.length > 0);
}

// ---------- taps ----------
function onClick(e) {
  const z = e.target.closest('[data-zoom]');
  if (z) { setZoom(z.dataset.zoom === 'exit' ? null : +z.dataset.zoom); return; }
  const pg = e.target.closest('[data-page]');
  if (pg) { setPage(+pg.dataset.page); return; }
  const spot = e.target.closest('.spot');
  if (!spot) return;
  if (tool === 'split') { snip(app, +spot.dataset.step); return; }
  openPicker(+spot.dataset.step, +spot.dataset.cell);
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
// Light the sounding spot (showLit), its card and its tabs. The card and the tabs are class flips on
// known elements, and they only change when the bar does.
function light() {
  const next = [];
  if (lit) {
    const bar = Math.floor(lit.step / 4);
    const want = (el, cls) => { if (el) next.push([el, cls]); };
    want(cardEls[bar], 'on');
    want(ztabEls[bar], 'playing');
    want(pgEls[Math.floor(bar / perPage)], 'playing');
  }
  for (const [el, cls] of litEls) if (!next.some((n) => n[0] === el)) el.classList.remove(cls);
  for (const [el, cls] of next) if (!litEls.some((n) => n[0] === el)) el.classList.add(cls);
  litEls = next;
  showLit();
}

// ---------- the lit plate ----------
// The plate that is sounding is not restyled: that painted its whole card again on every step, twice
// (on and off). A copy of the plate, drawn lit, lies over it instead on a layer of its own. There are
// two such layers and they take turns, so the last one shrinks away while the next one pops. Moving,
// popping and fading are transforms and opacity, which the compositor does without the main thread;
// what is painted is one plate-sized layer when its stickers differ from the last plate it showed.
// A copy stands exactly where its plate does, the tilt and lift of the playing card included
// (pose), and is as big and as opaque as the lit plate always was, so it hides the plate under it.
const UNPOP = { dish: 'scale(.8333) rotate(5deg)', zspot: 'scale(.9524) rotate(1deg)' };     // undoes .spot.on .dish / .zspot.on (app.css)
// In cool mode (js/core/cool.js) nothing here glides: two or three positions and done, so there is nothing for the screen to do in between.
const inSteps = (n, or = 'linear') => (app?.cool?.on() ? `steps(${n}, jump-both)` : or);
const POP_EASE = 'cubic-bezier(.3,1.9,.5,1)', POP_MS = 120;                                 // as .dish and .zspot move
const CARD_EASE = 'cubic-bezier(.3,1.7,.5,1)', CARD_MS = 160, CARD_ON = { lift: -6, turn: -2.6, grow: 1.035 };     // as .card.on (app.css)

// The lit copy of a spot: the same boxes with .on, filled like the spot itself. Made once per spot.
function replica(spot) {
  let rep = spot._rep;
  if (!rep) {
    const z = spot.classList.contains('zspot');
    rep = spot._rep = document.createElement('span');
    rep.className = `spot on${z ? ' zspot' : ''}${spot.classList.contains('half') ? ' half' : ''}${spot.parentNode.classList.contains('split') ? ' cut' : ''}`;
    rep.innerHTML = z ? '<span class="lane"></span>'.repeat(app.model.MAX_NOTES) : '<span class="dish"><span class="ring"></span><span class="heads" data-n="0"></span></span>';
  }
  if (rep._sig !== spot._sig) {
    rep._sig = spot._sig;
    put(rep, spot._notes ?? [], spot._sigs ?? [], new Map(app.store.get().instruments.map((i) => [i.id, i])));
  }
  return rep;
}

// The transform that lays a layer the size of spot `g` over it, with its card playing (on) or at rest.
function pose(g, on) {
  const c = g.card;
  if (!c) return `translate(${g.l.toFixed(1)}px,${g.t.toFixed(1)}px)`;
  const turn = on ? c.rot * CARD_ON.turn : c.rot, k = on ? CARD_ON.grow : 1, a = turn * Math.PI / 180;
  const dx = g.l + g.w / 2 - c.cx, dy = g.t + g.h / 2 - c.cy;
  const x = c.cx + k * (dx * Math.cos(a) - dy * Math.sin(a)), y = c.cy + (on ? CARD_ON.lift : 0) + k * (dx * Math.sin(a) + dy * Math.cos(a));
  return `translate(${(x - g.w / 2).toFixed(1)}px,${(y - g.h / 2).toFixed(1)}px) rotate(${turn.toFixed(2)}deg) scale(${k})`;
}

function stopAnims(L) {
  for (const a of L.anims) { try { a.cancel(); } catch { /* over already */ } }
  L.anims.length = 0;
}

// A re-build threw the spots away: the copies of the old ones go too.
function dropLit() {
  for (const L of lits) { stopAnims(L); L.pop.replaceChildren(); L.spot = null; L.el.style.opacity = '0'; }
  litNow = null;
  litCard = null;
}

function showLit() {
  if (!geo) return;                                         // measure() calls back when it knows where things are
  const spot = lit ? spotEl(lit.step, lit.cell) : null, g = spot && geo.get(spot);
  const want = g ? spot : null;
  const card = want ? cardEls[Math.floor(lit.step / 4)] ?? null : null;
  const cardWas = litCard;
  litCard = card;
  const cur = litNow;
  if (cur && cur.spot === want) {                           // the same plate (an edit, a resize): keep it up to date
    replica(want);
    cur.el.style.transform = pose(g, true);
    size(cur, g);
    return;
  }
  const kind = want?.classList.contains('zspot') ? 'zspot' : 'dish';
  if (cur) {                                                // the last one shrinks away
    stopAnims(cur);
    cur.el.style.opacity = '0';
    if (cur.el.animate) {
      cur.anims.push(cur.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: inSteps(2) }),
        cur.pop.animate([{ transform: 'none' }, { transform: UNPOP[cur.kind] }], { duration: POP_MS, easing: inSteps(2, POP_EASE) }));
    }
    cur.spot = null;
  }
  litNow = null;
  if (!want) return;
  const L = lits[litTurn = 1 - litTurn];
  stopAnims(L);
  const rep = replica(want);
  if (L.pop.firstChild !== rep) L.pop.replaceChildren(rep);
  size(L, g);
  L.spot = want;
  L.kind = kind;
  const to = pose(g, true);
  L.el.style.transform = to;
  L.el.style.opacity = '1';
  if (L.el.animate) {
    // its card has only just started to lift: go up with it
    if (card && card !== cardWas) L.anims.push(L.el.animate([{ transform: pose(g, false) }, { transform: to }], { duration: CARD_MS, easing: inSteps(2, CARD_EASE) }));
    L.anims.push(L.pop.animate([{ transform: UNPOP[kind] }, { transform: 'none' }], { duration: POP_MS, easing: inSteps(2, POP_EASE) }));
  }
  litNow = L;
}

function size(L, g) {
  if (L.w === g.w && L.h === g.h) return;
  L.w = g.w; L.h = g.h;
  L.el.style.width = `${g.w}px`;
  L.el.style.height = `${g.h}px`;
}

let turn = 0;
const cool = () => !!app.cool?.on();
function onStep(ev) {
  if (cool()) { turn = (turn + 360 / 28 * 2.5) % 360; for (const el of [app.els.btnPlay.querySelector('.burst'), root.querySelector('.zloop svg')]) el?.style.setProperty('--turn', `${turn.toFixed(1)}deg`); }      // (two and a half of its 28 points: seen to move, never the same place)
  const song = app.model.currentSong(app.store.get());
  clearTimeout(hopTimer);
  if (ev.songId !== song.id || !song.steps[ev.step]) {      // another part of the song is playing
    if (lit) { lit = null; playBar = -1; light(); placeBug(0); }
    return;
  }
  const bar = Math.floor(ev.step / 4);
  if (bar !== playBar) {
    playBar = bar;
    // following the music to another page only shows and hides cards that are already there
    if (follow && zoomBar == null && pageCount(song) > 1 && Math.floor(bar / perPage) !== page) { page = Math.floor(bar / perPage); render(); }
  }
  lit = { step: ev.step, cell: ev.cell ?? 0 };
  light();
  moveBug(spotEl(lit.step, lit.cell), 0);

  // the bug waits on the beat, then hops so that it lands just as the next sound plays
  const ms = Math.max(60, (ev.dur || 0.3) * 1000);
  const cells = song.steps[ev.step].cells.length;
  const after = zoomBar === bar && !movie ? bar * 4 + (ev.step + 1) % 4 : (ev.step + 1) % song.steps.length;      // (round the zoomed bar)
  const next = lit.cell + 1 < cells ? { step: ev.step, cell: lit.cell + 1 } : { step: after, cell: 0 };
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

// ---------- where things are ----------
// The one place that reads layout. It runs when the layout has changed (stale() asks for it on
// the next frame; the resize observer calls it straight after a layout) and never in the middle
// of a step, a tap or a drag. Places are in the sequencer's own coordinates and leave out the
// cards' little tilts and the lift of the card that is playing, so they hold while the music runs.
function measure() {
  cancelAnimationFrame(geoFrame);
  geoFrame = 0;
  bugSize = parseFloat(getComputedStyle(root).getPropertyValue('--bs')) || 30;
  geo = new Map();
  const place = (el) => {
    let l = 0, t = 0;
    for (let at = el; at && at !== root; at = at.offsetParent) {
      l += at.offsetLeft + (at === el ? 0 : at.clientLeft);
      t += at.offsetTop + (at === el ? 0 : at.clientTop);
    }
    return { l, t };
  };
  // the cards: their middles and their tilts, which a lit plate needs to stand where its plate is (pose)
  const cards = new Map();
  for (const card of cardEls) {
    if (!card || !card.offsetParent) continue;              // on another page
    const { l, t } = place(card);
    cards.set(card, { cx: l + card.offsetWidth / 2, cy: t + card.offsetHeight / 2, rot: parseFloat(getComputedStyle(card).getPropertyValue('--rot')) || 0 });
  }
  for (const spot of spots) {
    if (!spot.offsetParent) continue;                       // on another page
    const { l, t } = place(spot);
    const dish = spot._dish ??= spot.querySelector('.dish');
    if (spot._card === undefined) spot._card = spot.closest('.card');
    geo.set(spot, { l, t, w: spot.offsetWidth, h: spot.offsetHeight, dw: dish?.offsetWidth ?? 0, dh: dish?.offsetHeight ?? 0, dish: !!dish, card: cards.get(spot._card) ?? null });
  }
  if (bugWant) { const w = bugWant; bugWant = null; moveBug(w.spot, w.ms); }
  showLit();
}

// The layout changed (or is about to): measure again on the next frame.
function stale() {
  geo = null;
  if (!geoFrame) geoFrame = requestAnimationFrame(measure);
}

// ---------- the bug ----------
// Where the bug rests: the plate that is sounding, or the very first plate while stopped.
function placeBug(ms) {
  moveBug(lit ? spotEl(lit.step, lit.cell) : spotEl(0, 0), ms);
}

function moveBug(spot, ms) {
  if (!geo) { bugWant = { spot, ms }; return; }             // measure() will send the bug on its way
  bugWant = null;
  const g = spot && geo.get(spot);
  if (!g) { bug.hidden = true; return; }                    // not on this page / not in the zoomed bar
  const size = bugSize;
  // sit on the plate's upper right shoulder, clear of the bar tab (the dish is centred in its spot
  // and may be smaller than it); in the zoom view sit on top of the column
  const topEdge = g.dish ? g.t + g.h / 2 - g.dh * 0.46 : g.t;
  const x = g.l + g.w / 2 + (g.dish ? g.dw * 0.26 : 0), y = topEdge + size * 0.12;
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
    ], { duration: ms, easing: inSteps(4, 'ease-in-out') });
  }
}
