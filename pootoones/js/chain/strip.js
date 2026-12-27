// The part strip: one compact row in els.chainView, shown while the `song` lock is open.
//
//   [new] [ part tiles, scrolling sideways ...... ] [chest] [link play switch] [link menu]
//
//   new                 a fresh empty page with a plus: a new empty part (dimmed, and the "full" picture, at MAX_SONGS)
//   tap a tile          show that part
//   long-press a tile   its bubble: copy it, throw it away (the only part is replaced by an empty one).
//                       Also: right-click, the context-menu key or Shift+F10 on a tile (js/chain/bubble.js).
//   chest               the one place for saving and loading (js/chain/shelf.js): save this part or song,
//                       what is kept, the band file, and the demos on its second tab
//   link play switch    beads: the links of the current song in order; lit = the play button plays the song,
//                       dim = one part loops. Only there while the current song has links.
//   link menu           make songs by linking parts (js/chain/connector.js)

import { fillBtn, kick } from '../ui/dom.js';
import { MAX_SONGS, songTile, paintTile, songColor, fullHint } from './songs.js';
import { createBubble } from './bubble.js';

const BEADS_PER_ROW = 4;

export function createStrip({ app, state, actions }) {
  const { store, model, art, els } = app;
  const root = els.chainView;
  root.setAttribute('aria-label', 'Parts');

  root.innerHTML =
    '<div class="sstrip">' +
    '<button class="btn sbtn snew" aria-label="New empty part" style="--c:var(--paper);--r:-3deg"></button>' +
    '<div class="sscroll" role="list" aria-label="Parts"></div>' +
    '<button class="btn sbtn schest" aria-label="Save and load: my parts and songs, the band file, demos" style="--c:var(--sky);--r:-2deg"></button>' +
    '<button class="stog" aria-label="Play the linked song" aria-pressed="false" hidden><span class="beads"></span></button>' +
    '<button class="btn sbtn sopen" aria-label="Link parts into songs" style="--c:var(--pink);--r:3deg"></button>' +
    '</div>';
  const scroll = root.querySelector('.sscroll');
  const btnNew = root.querySelector('.snew');
  const btnChest = root.querySelector('.schest');
  const btnTog = root.querySelector('.stog');
  const beads = btnTog.firstChild;
  const btnOpen = root.querySelector('.sopen');
  fillBtn(art, btnNew, 'newBlank');
  fillBtn(art, btnChest, 'mine');
  fillBtn(art, btnOpen, 'chain');
  const EXTRA = `<span class="stamp">${art.iconSVG('save')}</span>`;

  let first = true;
  let shownSong = null;        // the current part at the last render (to scroll a newly chosen one into view)

  const tileOf = (id) => [...scroll.children].find((t) => t.dataset.song === id) ?? null;

  const menu = createBubble(app, {
    label: 'This part',
    target: tileOf,
    onOpen: (id, el) => {
      el.style.setProperty('--sc', songColor(model, model.getSong(store.get(), id)));
      el.querySelector('.smcopy').classList.toggle('full', store.get().songs.length >= MAX_SONGS);
    },
    buttons: [
      { cls: 'smcopy', icon: 'copySong', label: 'Copy this part', color: 'var(--sky)', tilt: -3, keep: true, run: (id, btn) => {
        if (actions.copySong(id) === 'full') fullHint(app, btn, 'parts'); else menu.close();
      } },
      { cls: 'smdel', icon: 'trash', label: 'Throw this part away', color: 'var(--pink)', run: (id) => actions.deleteSong(id) },
    ],
  });
  const press = menu.watch(scroll, '.stile', { key: (t) => t.dataset.song, tap: (t) => actions.selectSong(t.dataset.song) });

  // mouse wheel scrolls the strip sideways on desktop
  scroll.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || scroll.scrollWidth <= scroll.clientWidth) return;
    scroll.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });

  btnNew.addEventListener('click', () => {
    if (!actions.newSong()) fullHint(app, btnNew, 'parts');
  });
  btnTog.addEventListener('click', () => {
    actions.setChainOn(!store.get().chainOn);
    kick(btnTog, 'flip', 350);
  });
  btnOpen.addEventListener('click', () => actions.openConnector());
  btnChest.addEventListener('click', () => actions.openShelf());
  // the row got narrower or wider (the link play switch came or went, the window changed): keep the current part in view
  if (globalThis.ResizeObserver) new ResizeObserver(() => reveal(tileOf(shownSong), false)).observe(scroll);

  // ---------- render ----------
  function render() {
    const p = store.get();
    const open = !!p.masterUnlocked && !!p.locks.song;
    root.hidden = !open;
    if (!open) { menu.close(); press.cancel(); return; }

    const cur = model.currentSong(p);
    const have = new Map([...scroll.children].map((t) => [t.dataset.song, t]));
    const tiles = p.songs.map((song) => {
      let tile = have.get(song.id);
      if (!tile) {
        tile = songTile(app, song, '', EXTRA);
        tile.setAttribute('role', 'listitem');
        tile.setAttribute('aria-haspopup', 'menu');
        if (!first) kick(tile, 'born', 500);
      } else paintTile(app, tile, song);
      return tile;
    });
    if (tiles.length !== scroll.children.length || tiles.some((t, i) => scroll.children[i] !== t)) {
      scroll.replaceChildren(...tiles);
    }
    const links = model.chainLinks(p);
    const playingId = state.playing && state.mode === 'chain' ? links[state.playIdx] : null;
    tiles.forEach((tile, i) => {
      const song = p.songs[i];
      tile.classList.toggle('cur', song.id === cur.id);
      tile.classList.toggle('play', song.id === playingId);
      tile.setAttribute('aria-label', `Part ${i + 1}${song.id === cur.id ? ', showing' : ''}. Press and hold for copy and throw away`);
      tile.setAttribute('aria-current', song.id === cur.id);
    });
    if (first || shownSong !== cur.id) reveal(tileOf(cur.id), !first);
    shownSong = cur.id;
    menu.settle();

    btnNew.classList.toggle('full', p.songs.length >= MAX_SONGS);

    // link play switch: one bead per link, in the colour of its part
    const chain = links.map((id) => model.getSong(p, id));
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

  // "Your part is safe": the jar lands on the tile you just left.
  function stamp(id) {
    const tile = tileOf(id);
    if (tile) kick(tile, 'saved', 1400);
  }

  return { render, stamp };
}
