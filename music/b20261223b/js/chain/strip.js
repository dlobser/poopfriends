// The song strip: one compact row in els.chainView, shown while the `song` lock is open.
//
//   [ song tiles, scrolling sideways ...... ] [new song] [demos] [chain switch] [connector]
//
//   tap a tile          show that song
//   long-press a tile   it wobbles and shows the bin; tap it again within 3 seconds to delete it
//                       (right-click does the same with a mouse; the last song cannot be deleted)
//   demos               opens the demo shelf (js/chain/shelf.js)
//   chain switch        beads in chain order; lit = the play button plays the chain, dim = one song loops.
//                       Only there while a chain exists.

import { fillBtn, kick } from '../ui/dom.js';
import { MAX_SONGS, songTile, paintTile, songColor } from './songs.js';

const PRESS_MS = 550;        // how long a long-press takes
const ARM_MS = 3000;         // how long the bin waits for the second tap
const BEADS_PER_ROW = 4;

export function createStrip({ app, state, actions }) {
  const { store, model, art, els } = app;
  const root = els.chainView;

  root.innerHTML =
    '<div class="sstrip">' +
    '<div class="sscroll" role="list" aria-label="Songs"></div>' +
    '<button class="btn sbtn snew" aria-label="New song" style="--c:var(--mint);--r:-3deg"></button>' +
    '<button class="btn sbtn sdemo" aria-label="Demo songs" style="--c:var(--sky);--r:2deg"></button>' +
    '<button class="stog" aria-label="Play the chain" aria-pressed="false" hidden><span class="beads"></span></button>' +
    '<button class="btn sbtn sopen" aria-label="Connect songs" style="--c:var(--pink);--r:3deg"></button>' +
    '</div>';
  const scroll = root.querySelector('.sscroll');
  const btnNew = root.querySelector('.snew');
  const btnDemo = root.querySelector('.sdemo');
  const btnTog = root.querySelector('.stog');
  const beads = btnTog.firstChild;
  const btnOpen = root.querySelector('.sopen');
  fillBtn(art, btnNew, 'newSong');
  fillBtn(art, btnDemo, 'demos');
  fillBtn(art, btnOpen, 'chain');
  const EXTRA = `<span class="stamp">${art.iconSVG('save')}</span><span class="bin">${art.iconSVG('trash')}</span>`;

  let first = true;
  let shownSong = null;        // the current song at the last render (to scroll a newly chosen one into view)
  let armed = null, armTimer = 0;
  let pressTimer = 0, pressAt = null, pressWasArmed = false;

  const tileOf = (id) => [...scroll.children].find((t) => t.dataset.song === id) ?? null;

  // ---------- delete: long-press, then a second tap ----------
  function arm(id) {
    const tile = tileOf(id);
    if (!tile) return;
    if (store.get().songs.length < 2) { kick(tile, 'no', 350); return; }
    disarm();
    armed = id;
    tile.classList.add('arm');
    armTimer = setTimeout(disarm, ARM_MS);
    addEventListener('pointerdown', outside, true);
  }
  function disarm() {
    if (armed == null) return;
    tileOf(armed)?.classList.remove('arm');
    armed = null;
    clearTimeout(armTimer);
    removeEventListener('pointerdown', outside, true);
  }
  function outside(e) {
    if (e.target.closest?.('.stile') !== tileOf(armed)) disarm();
  }
  const cancelPress = () => { clearTimeout(pressTimer); pressTimer = 0; };

  scroll.addEventListener('pointerdown', (e) => {
    const tile = e.target.closest('.stile');
    cancelPress();
    if (!tile || e.button !== 0) return;
    const id = tile.dataset.song;
    pressWasArmed = armed === id;
    if (pressWasArmed) return;
    pressAt = { x: e.clientX, y: e.clientY };
    pressTimer = setTimeout(() => { pressTimer = 0; arm(id); }, PRESS_MS);
  });
  scroll.addEventListener('pointermove', (e) => {
    if (pressTimer && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 10) cancelPress();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'scroll']) scroll.addEventListener(type, cancelPress);
  scroll.addEventListener('contextmenu', (e) => {
    const tile = e.target.closest('.stile');
    if (!tile) return;
    e.preventDefault();
    cancelPress();
    if (armed !== tile.dataset.song) arm(tile.dataset.song);
  });
  scroll.addEventListener('click', (e) => {
    const tile = e.target.closest('.stile');
    if (!tile) return;
    const id = tile.dataset.song;
    const confirmed = pressWasArmed;
    pressWasArmed = false;
    if (armed === id) {
      // the tap that follows the long-press itself does not count; the next one does
      if (confirmed) { disarm(); actions.deleteSong(id); }
      return;
    }
    actions.selectSong(id);
  });
  // mouse wheel scrolls the strip sideways on desktop
  scroll.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || scroll.scrollWidth <= scroll.clientWidth) return;
    scroll.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });

  btnNew.addEventListener('click', () => {
    if (!actions.newSong()) kick(btnNew, 'no', 350);
  });
  btnTog.addEventListener('click', () => {
    actions.setChainOn(!store.get().chainOn);
    kick(btnTog, 'flip', 350);
  });
  btnOpen.addEventListener('click', () => actions.openConnector());
  btnDemo.addEventListener('click', () => actions.openShelf());
  // the row got narrower or wider (the chain switch came or went, the window changed): keep the current song in view
  if (globalThis.ResizeObserver) new ResizeObserver(() => reveal(tileOf(shownSong), false)).observe(scroll);

  // ---------- render ----------
  function render() {
    const p = store.get();
    const open = !!p.masterUnlocked && !!p.locks.song;
    root.hidden = !open;
    if (!open) { disarm(); cancelPress(); return; }

    const cur = model.currentSong(p);
    const have = new Map([...scroll.children].map((t) => [t.dataset.song, t]));
    const tiles = p.songs.map((song) => {
      let tile = have.get(song.id);
      if (!tile) {
        tile = songTile(app, song, '', EXTRA);
        tile.setAttribute('role', 'listitem');
        if (!first) kick(tile, 'born', 500);
      } else paintTile(app, tile, song);
      return tile;
    });
    if (tiles.length !== scroll.children.length || tiles.some((t, i) => scroll.children[i] !== t)) {
      if (armed != null && !p.songs.some((s) => s.id === armed)) disarm();
      scroll.replaceChildren(...tiles);
    }
    const playingId = state.playing && state.mode === 'chain' ? p.chain[state.playIdx] : null;
    tiles.forEach((tile, i) => {
      const song = p.songs[i];
      tile.classList.toggle('cur', song.id === cur.id);
      tile.classList.toggle('play', song.id === playingId);
      tile.setAttribute('aria-label', `Song ${i + 1}${song.id === cur.id ? ', showing' : ''}`);
      tile.setAttribute('aria-current', song.id === cur.id);
    });
    if (first || shownSong !== cur.id) reveal(tileOf(cur.id), !first);
    shownSong = cur.id;

    btnNew.classList.toggle('full', p.songs.length >= MAX_SONGS);

    // chain switch: one bead per link, in the colour of its song
    const chain = p.chain.map((id) => model.getSong(p, id)).filter(Boolean);
    btnTog.hidden = chain.length === 0;
    const on = !!p.chainOn && chain.length > 0;
    btnTog.setAttribute('aria-pressed', on);
    const sig = chain.map((s) => s.color).join(',');
    if (beads.dataset.sig !== sig) {
      beads.dataset.sig = sig;
      beads.style.setProperty('--n', Math.min(BEADS_PER_ROW, Math.max(1, chain.length)));
      beads.innerHTML = chain.map((s) => `<i style="--c:${songColor(model, s)}"></i>`).join('');
    }
    [...beads.children].forEach((b, i) => b.classList.toggle('now', on && i === state.playIdx && state.playing && state.mode === 'chain'));
    btnOpen.classList.toggle('lit', on);
    first = false;
  }

  // Scroll the strip (and only the strip) so a tile is fully in view.
  function reveal(tile, smooth) {
    if (!tile) return;
    const pad = 10;
    const left = tile.offsetLeft - pad, right = tile.offsetLeft + tile.offsetWidth + pad;
    let to = scroll.scrollLeft;
    if (left < to) to = left;
    else if (right > to + scroll.clientWidth) to = right - scroll.clientWidth;
    if (to !== scroll.scrollLeft) scroll.scrollTo({ left: Math.max(0, to), behavior: smooth ? 'smooth' : 'auto' });
  }

  // "Your song is safe": the jar lands on the tile you just left.
  function stamp(id) {
    const tile = tileOf(id);
    if (tile) kick(tile, 'saved', 1400);
  }

  return { render, stamp };
}
