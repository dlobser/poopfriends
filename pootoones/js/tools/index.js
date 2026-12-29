// Locks and power tools.
//
//   big padlock      shows or hides the row (shelf) of group padlocks, nothing else. What is unlocked
//                    stays unlocked and usable while the row is away. Its picture is an open padlock while
//                    any group is unlocked; a yellow ring says that the row is showing.
//   group padlock    toggles project.locks[key]  (song, sound, grid)
//   the snowflake    cool mode on or off (js/core/cool.js): fewer pictures a second, so that a phone does not get hot
//   lock everything  the button before that, a bunch of shut padlocks: every group shut at once.
//                    Nothing is deleted; tempo, effects, pitches, splits and extra bars made while
//                    unlocked all keep playing. The row stays, so the padlocks are seen to snap shut.
// Where it is kept:
//   the row showing     how this device's screen is set up, not part of the band: localStorage SHELF_KEY,
//                       and body.shelf-open. Bus 'shelf' { open } when it changes.
//   masterUnlocked      follows the groups: true while any of them is unlocked (never "the row shows"),
//                       so `masterUnlocked && locks.song` elsewhere means just what it says.
// Lock changes are saved but are not undo steps. The shell mirrors them onto <body> as `unlocked` (any)
// and `open-song` / `open-sound` / `open-grid` (see css/app.css).
//
// Each group's tools live next to the thing they change, so nothing piles up in one drawer:
//   song    in the shelf itself: tempo slider (turtle to rabbit) and undo                 (this file).
//           Where there is no room for the slider beside the padlocks (see WIDE and LAND below), a speed button
//           pops it out of els.toolsDrawer, floating over the tray until the kid taps elsewhere.
//   sound   tweak badges on the tray stickers and an "everyone" button (js/ui/tray.js);
//           they open the instrument card / master effects card (card.js): "change it everywhere";
//           in the plate pop-up (js/ui/picker.js) pitch lines and, for the selected note, its own
//           sound and effects (notepanel.js): "change just this one note"; pitch pips on the plates
//   grid    a tool belt beside the sequencer (a flex item of .board): scissors, zoom, add bar,
//           remove bar (1 to 8 bars) (this file; the scissors also sit in the plate pop-up)
// Opening any group padlock shows what it did: the controls it revealed pop and pulse once
// (body.fresh-<group> for a moment, css/tools.css; nothing moves under prefers-reduced-motion).
// els.toolsDrawer never takes any room: it is a zero-height anchor for the tempo pop-out.
// Styles: css/tools.css (the shelf's three shapes: row, panel behind the transport, rail).

import { fillBtn, iconEl, kick, setInert } from '../ui/dom.js';
import * as seq from '../ui/sequencer.js';
import { changeBars } from './actions.js';
import { createCard } from './card.js';
import { coolSVG, lockAllSVG } from './glyphs.js';

const GROUPS = [
  { key: 'song', icon: 'lockSong', color: 'var(--pink)', label: 'Part and song tools' },
  { key: 'sound', icon: 'lockSound', color: 'var(--yel)', label: 'Sound tools' },
  { key: 'grid', icon: 'lockGrid', color: 'var(--mint)', label: 'Grid tools' },
];
const SHELF_KEY = 'pootoones:shelf';        // '1' while the row of padlocks is showing
const readShelf = () => { try { return localStorage.getItem(SHELF_KEY); } catch { return null; } };
const saveShelf = (on) => { try { localStorage.setItem(SHELF_KEY, on ? '1' : '0'); } catch { /* no storage: it just does not last */ } };
// The page has three shapes (media queries in css/app.css and css/tools.css; keep these two in step):
// WIDE, where the shelf is a panel behind the transport row; LAND, where it is a rail; and upright,
// where it is a row above the transport. The tempo slider sits in the shelf where it fits: a row
// 560px wide, or the panel once the window is 1200px wide. Elsewhere the speed button pops it out.
const WIDE = '(min-aspect-ratio:1/1) and (min-width:1000px) and (min-height:580px)';
const LAND = '(min-aspect-ratio:1/1) and (max-height:579px), (min-aspect-ratio:1/1) and (max-width:999px) and (max-height:740px)';

function mini(art, cls, icon, label, color, rot) {
  const b = document.createElement('button');
  b.className = `btn mini ${cls}`;
  b.setAttribute('aria-label', label);
  b.style.setProperty('--c', color);
  b.style.setProperty('--r', `${rot}deg`);
  fillBtn(art, b, icon);
  return b;
}

export function init(app) {
  const { els, art, store, bus, model } = app;
  const shelf = els.lockShelf;
  const card = createCard(app);

  // ---------- shelf: the three group padlocks and lock everything ----------
  const locks = document.createElement('div');
  locks.className = 'glocks';
  GROUPS.forEach((g, i) => {
    const b = document.createElement('button');
    b.className = 'btn glock';
    b.dataset.lock = g.key;
    b.style.setProperty('--c', g.color);
    b.style.setProperty('--r', `${i % 2 ? 3 : -3}deg`);
    b.style.setProperty('--i', i);
    fillBtn(art, b, g.icon);
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.append(iconEl(art, 'lock', 'i-shut'), iconEl(art, 'unlock', 'i-open'));
    b.append(badge);
    b._label = g.label;
    locks.append(b);
  });
  const padlocks = [...locks.children];
  const lockAll = document.createElement('button');
  lockAll.className = 'btn lockall';
  lockAll.setAttribute('aria-label', 'Lock everything');
  lockAll.style.setProperty('--c', 'var(--paper)');
  lockAll.style.setProperty('--r', '3deg');
  lockAll.style.setProperty('--i', GROUPS.length);
  lockAll.innerHTML = `<span class="face">${lockAllSVG()}</span>`;
  locks.append(lockAll);
  // The snowflake: cool mode (js/core/cool.js), for a phone that gets hot (the owner, 2026-12-29). On by itself on phones; what is pressed here is kept.
  const cooler = document.createElement('button');
  cooler.className = 'btn coolsw';
  cooler.style.setProperty('--c', 'var(--sky)');
  cooler.style.setProperty('--r', '-3deg');
  cooler.style.setProperty('--i', GROUPS.length + 1);
  cooler.innerHTML = `<span class="face">${coolSVG()}</span>`;
  const showCool = () => {
    const on = !!app.cool?.on();
    cooler.classList.toggle('t-dim', !on);
    cooler.setAttribute('aria-pressed', on);
    cooler.setAttribute('aria-label', `Keep this device cool: ${on ? 'on, the band moves in clay steps' : 'off, everything moves smoothly'}`);
  };
  cooler.addEventListener('click', () => { app.cool?.set(!app.cool.on()); kick(cooler, 'wig', 450); });
  bus.on('cool', showCool);
  showCool();
  if (app.cool) locks.append(cooler);

  // ---------- song tools: tempo and undo ----------
  const songTools = document.createElement('div');
  songTools.className = 'songtools';
  const slow = mini(art, 'tempo-end', 'turtle', 'Slower', 'var(--mint)', -3);
  const fast = mini(art, 'tempo-end', 'rabbit', 'Faster', 'var(--pink)', 3);
  const tempo = document.createElement('input');
  tempo.type = 'range';
  tempo.className = 'tempo';
  tempo.min = model.TEMPO.min;
  tempo.max = model.TEMPO.max;
  tempo.step = 5;
  tempo.setAttribute('aria-label', 'How fast this part goes');
  const tempoBox = document.createElement('div');
  tempoBox.className = 'tempo-box';
  tempoBox.append(slow, tempo, fast);
  // phones: this button pops the slider out; its face is a turtle or a rabbit, whichever the song is nearer to
  const speed = mini(art, 'speed', 'turtle', 'Speed', 'var(--sky)', -3);
  speed.querySelector('.face').append(iconEl(art, 'rabbit'));
  const undo = mini(art, 'undo', 'undo', 'Undo', 'var(--yel)', 2);
  songTools.append(speed, undo);

  const drawer = els.toolsDrawer;
  const mq = { wide: matchMedia(WIDE), land: matchMedia(LAND), row: matchMedia('(min-width:560px)'), panel: matchMedia('(min-width:1200px)') };
  let roomy = false;
  const showTempo = (on) => {
    drawer.classList.toggle('open', !!on);
    speed.classList.toggle('on', !!on);
    speed.setAttribute('aria-expanded', !!on);
    setInert(tempoBox, !roomy && !on);
  };
  const place = () => {                       // beside the padlocks when there is room, else in the pop-out
    roomy = !mq.land.matches && (mq.wide.matches ? mq.panel.matches : mq.row.matches);
    shelf.classList.toggle('roomy', roomy);
    if (roomy) songTools.insertBefore(tempoBox, undo); else drawer.append(tempoBox);
    showTempo(false);
  };
  for (const q of Object.values(mq)) q.addEventListener('change', place);
  place();
  speed.addEventListener('click', () => { showTempo(!drawer.classList.contains('open')); kick(speed, 'wig', 450); });
  addEventListener('pointerdown', (e) => {     // a tap anywhere else puts the slider away
    if (drawer.classList.contains('open') && !tempoBox.contains(e.target) && !speed.contains(e.target)) showTempo(false);
  }, true);

  const row = document.createElement('div');
  row.className = 'shelf-row';
  row.append(locks, songTools);
  const inner = document.createElement('div');
  inner.className = 'shelf-in';
  inner.append(row);
  shelf.append(inner);

  let sliding = false;        // one drag of the tempo slider is one undo step
  const setTempo = (value, undoable) => store.update((p) => { model.setTempo(model.currentSong(p), value); }, 'tempo', { undo: undoable });
  tempo.addEventListener('input', () => { setTempo(+tempo.value, !sliding); sliding = true; });
  tempo.addEventListener('change', () => { sliding = false; });
  const nudge = (btn, by) => {
    const changed = setTempo(model.currentSong(store.get()).tempo + by, true);
    kick(btn, changed ? 'wig' : 'no', 450);
  };
  slow.addEventListener('click', () => nudge(slow, -25));
  fast.addEventListener('click', () => nudge(fast, 25));
  undo.addEventListener('click', () => kick(undo, store.undo() ? 'wig' : 'no', 450));

  // ---------- grid tools: a tool belt beside the sequencer ----------
  const belt = document.createElement('div');
  belt.className = 'gridbelt';
  belt.setAttribute('aria-label', 'Grid tools');
  const snipB = mini(art, 'snip', 'split', 'Scissors: tap a step to split it in two, tap again to join it', 'var(--mint)', -3);
  const zoomB = mini(art, 'zoomb', 'zoom', 'Zoom in on one bar, or back out', 'var(--yel)', 3);
  const moreB = mini(art, 'more', 'addBar', 'Add a bar', 'var(--sky)', -2);
  const lessB = mini(art, 'less', 'minus', 'Take the last bar away', 'var(--tan)', 2);
  [snipB, zoomB, moreB, lessB].forEach((b, i) => b.style.setProperty('--i', i));
  belt.append(snipB, zoomB, moreB, lessB);
  els.seq.parentNode.append(belt);

  snipB.addEventListener('click', () => {
    seq.setTool(seq.getTool() === 'split' ? null : 'split');
    kick(snipB, 'wig', 450);
  });
  zoomB.addEventListener('click', () => {
    seq.setZoom(seq.getZoom() == null ? seq.visibleBar() : null);
    kick(zoomB, 'wig', 450);
  });
  const bars = (btn, by) => {
    const n = changeBars(app, by);
    kick(btn, n ? 'wig' : 'no', 450);
    if (!n) return;
    // show the end of the part, where the bar came or went
    if (seq.getZoom() != null) seq.setZoom(n - 1); else seq.showBar(n - 1);
    if (by > 0) {
      const fresh = els.seq.querySelector(`.card[data-bar="${n - 1}"], .ztab[data-zoom="${n - 1}"]`);
      if (fresh) kick(fresh, 'fresh', 600);
    }
  };
  moreB.addEventListener('click', () => bars(moreB, 1));
  lessB.addEventListener('click', () => bars(lessB, -1));
  bus.on('tool', ({ tool }) => {
    snipB.classList.toggle('on', tool === 'split');
    snipB.setAttribute('aria-pressed', tool === 'split');
  });
  bus.on('zoom', ({ bar }) => {
    zoomB.classList.toggle('on', bar != null);
    zoomB.setAttribute('aria-pressed', bar != null);
  });

  // ---------- cards (sound lock) ----------
  bus.on('tweak', (t) => {
    if (!store.get().locks.sound) return;
    card.open(t?.master ? { master: true } : { inst: t?.inst });
  });

  // ---------- the row of padlocks, and what is unlocked ----------
  const anyOpen = (p) => GROUPS.some((g) => p.locks[g.key]);
  const setLocks = (fn) => store.update((p) => { fn(p.locks); p.masterUnlocked = anyOpen(p); }, 'locks', { undo: false });
  // (nothing kept yet, a project from before: the row shows if it was left unlocked)
  let shelfOpen = (readShelf() ?? (store.get().masterUnlocked ? '1' : '0')) === '1';
  if (shelfOpen) saveShelf(true);
  document.body.classList.toggle('shelf-open', shelfOpen);
  if (store.get().masterUnlocked !== anyOpen(store.get())) setLocks(() => {});

  // ---------- keep everything in step with the project ----------
  function render() {
    const p = store.get();
    const song = model.currentSong(p);
    setInert(shelf, !shelfOpen);
    for (const b of padlocks) {
      const open = !!p.locks[b.dataset.lock];
      b.classList.toggle('open', open);
      b.setAttribute('aria-pressed', open);
      b.setAttribute('aria-label', `${b._label}: ${open ? 'unlocked' : 'locked'}`);
    }
    const any = anyOpen(p);
    lockAll.classList.toggle('t-dim', !any);
    lockAll.setAttribute('aria-disabled', !any);
    els.btnLock.setAttribute('aria-label', `${shelfOpen ? 'Hide' : 'Show'} the padlocks: ${any ? 'some tools are unlocked' : 'everything is locked'}`);
    els.btnLock.setAttribute('aria-expanded', shelfOpen);
    setInert(songTools, !p.locks.song);
    if (!p.locks.song || !shelfOpen) showTempo(false);
    setInert(belt, !p.locks.grid);
    if (!sliding) tempo.value = song.tempo;
    tempo.style.setProperty('--t', ((song.tempo - model.TEMPO.min) / (model.TEMPO.max - model.TEMPO.min)).toFixed(3));
    speed.classList.toggle('quick', song.tempo >= model.TEMPO.def);
    slow.classList.toggle('t-dim', song.tempo <= model.TEMPO.min);
    fast.classList.toggle('t-dim', song.tempo >= model.TEMPO.max);
    undo.classList.toggle('t-dim', !store.canUndo());
    moreB.classList.toggle('t-dim', song.bars >= model.MAX_BARS);
    lessB.classList.toggle('t-dim', song.bars <= model.MIN_BARS);
    if (!p.locks.sound) card.close();
  }

  els.btnLock.addEventListener('click', () => {
    shelfOpen = !shelfOpen;
    saveShelf(shelfOpen);
    document.body.classList.toggle('shelf-open', shelfOpen);
    render();
    bus.emit('shelf', { open: shelfOpen });
    kick(els.btnLock, 'wig', 450);
  });

  locks.addEventListener('click', (e) => {
    if (e.target.closest('.lockall')) {
      const shut = padlocks.filter((b) => b.classList.contains('open'));
      if (shut.length) setLocks((l) => { for (const g of GROUPS) l[g.key] = false; });
      for (const b of shut) kick(b, 'wig', 450);
      kick(lockAll, shut.length ? 'wig' : 'no', 450);
      return;
    }
    const b = e.target.closest('.glock');
    if (!b) return;
    const key = b.dataset.lock, opening = !store.get().locks[key];
    setLocks((l) => { l[key] = opening; });
    kick(b, 'wig', 450);
    // a group padlock that opens shows what it did: what it revealed pops and pulses once (css: body.fresh-<key>)
    if (opening) kick(document.body, `fresh-${key}`, 1600);
  });

  bus.on('change', render);
  render();
}
