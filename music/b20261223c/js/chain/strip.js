// The song strip: one compact row in els.chainView, shown while the `song` lock is open.
//
//   [new] [ song tiles, scrolling sideways ...... ] [keep] [shelf] [chain switch] [connector]
//
//   new                 a fresh empty page with a plus: a new empty song (dimmed, and the "full" picture, at MAX_SONGS)
//   tap a tile          show that song
//   long-press a tile   its menu: copy it, keep it in "mine", throw it away (the only song is replaced by
//                       an empty one). Also: right-click, the context-menu key or Shift+F10 on a tile.
//                       Arrow keys move along the menu, Escape or a tap anywhere else closes it.
//   keep                keep the song that is showing in "mine": the shelf opens on that page with it on top
//   shelf (gift box)    the shelf (js/chain/shelf.js): demos, "mine", and the band-file buttons
//   chain switch        beads in chain order; lit = the play button plays the chain, dim = one song loops.
//                       Only there while a chain exists.

import { fillBtn, kick, noRoom } from '../ui/dom.js';
import { MAX_SONGS, songTile, paintTile, songColor, fullHint } from './songs.js';

const PRESS_MS = 550;        // how long a long-press takes
const BEADS_PER_ROW = 4;

export function createStrip({ app, state, actions }) {
  const { store, model, art, els } = app;
  const root = els.chainView;

  root.innerHTML =
    '<div class="sstrip">' +
    '<button class="btn sbtn snew" aria-label="New empty song" style="--c:var(--paper);--r:-3deg"></button>' +
    '<div class="sscroll" role="list" aria-label="Songs"></div>' +
    '<button class="btn sbtn skeep" aria-label="Keep this song in my songs" style="--c:var(--yel);--r:2deg"></button>' +
    '<button class="btn sbtn sdemo" aria-label="Demo songs and my kept songs" style="--c:var(--sky);--r:-2deg"></button>' +
    '<button class="stog" aria-label="Play the chain" aria-pressed="false" hidden><span class="beads"></span></button>' +
    '<button class="btn sbtn sopen" aria-label="Connect songs" style="--c:var(--pink);--r:3deg"></button>' +
    '</div>';
  const scroll = root.querySelector('.sscroll');
  const btnNew = root.querySelector('.snew');
  const btnKeep = root.querySelector('.skeep');
  const btnDemo = root.querySelector('.sdemo');
  const btnTog = root.querySelector('.stog');
  const beads = btnTog.firstChild;
  const btnOpen = root.querySelector('.sopen');
  fillBtn(art, btnNew, 'newBlank');
  fillBtn(art, btnKeep, 'keepSong');
  fillBtn(art, btnDemo, 'demos');
  fillBtn(art, btnOpen, 'chain');
  const EXTRA = `<span class="stamp">${art.iconSVG('save')}</span>`;

  let first = true;
  let shownSong = null;        // the current song at the last render (to scroll a newly chosen one into view)
  let pressTimer = 0, pressAt = null;
  // The tap that ends a long press, or that closes the menu by pressing its own tile, is not a tap on
  // the tile: `eat` marks such a press, and the click straight after its release is dropped.
  let eat = false, eatUntil = 0;

  const tileOf = (id) => [...scroll.children].find((t) => t.dataset.song === id) ?? null;

  // ---------- the menu ----------
  const menu = document.createElement('div');
  menu.className = 'smenu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'This song');
  menu.innerHTML =
    '<button class="btn smb smcopy" role="menuitem" aria-label="Copy this song" style="--c:var(--sky);--r:-3deg"></button>' +
    '<button class="btn smb smkeep" role="menuitem" aria-label="Keep this song in my songs" style="--c:var(--yel);--r:2deg"></button>' +
    '<button class="btn smb smdel" role="menuitem" aria-label="Throw this song away" style="--c:var(--pink);--r:-2deg"></button>';
  const [mCopy, mKeep, mDel] = menu.children;
  fillBtn(art, mCopy, 'copySong');
  fillBtn(art, mKeep, 'keepSong');
  fillBtn(art, mDel, 'trash');
  let menuFor = null, menuFocus = null;

  function openMenu(id, { focus = false } = {}) {
    const tile = tileOf(id);
    if (!tile) return;
    if (menuFor === id) return;
    closeMenu();
    menuFor = id;
    menuFocus = focus ? tile : null;
    tile.classList.add('arm');
    const song = model.getSong(store.get(), id);
    menu.style.setProperty('--sc', songColor(model, song));
    mCopy.classList.toggle('full', store.get().songs.length >= MAX_SONGS);
    els.overlay.append(menu);
    place(tile);
    kick(menu, 'pop', 300);
    addEventListener('pointerdown', outside, true);
    addEventListener('resize', closeMenu);
    if (focus) mCopy.focus();
  }
  function place(tile) {
    const r = tile.getBoundingClientRect();
    const w = menu.offsetWidth, h = menu.offsetHeight;
    const left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2));
    let top = r.bottom + 10;
    if (top + h > innerHeight - 6) top = Math.max(6, r.top - h - 10);
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
    menu.style.setProperty('--ax', `${Math.round(r.left + r.width / 2 - left)}px`);
    menu.classList.toggle('above', top < r.top);
  }
  function closeMenu() {
    if (menuFor == null) return;
    tileOf(menuFor)?.classList.remove('arm');
    menuFor = null;
    menu.remove();
    removeEventListener('pointerdown', outside, true);
    removeEventListener('resize', closeMenu);
    const back = menuFocus;
    menuFocus = null;
    if (back?.isConnected && menu.contains(document.activeElement)) back.focus();
    else if (back?.isConnected) back.focus();
  }
  function outside(e) {
    if (menu.contains(e.target)) return;
    // a press on the tile whose menu is open just closes it (and does not count as a tap)
    if (e.target.closest?.('.stile') && e.target.closest('.stile') === tileOf(menuFor)) eat = true;
    closeMenu();
  }
  menu.addEventListener('keydown', (e) => {
    const items = [...menu.children];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    else if (['ArrowRight', 'ArrowDown'].includes(e.key)) { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (e.key === 'Tab') { e.preventDefault(); items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
  });
  menu.addEventListener('contextmenu', (e) => e.preventDefault());
  // Escape closes the menu wherever the focus is (it was opened with the mouse or a finger)
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuFor != null) { e.preventDefault(); closeMenu(); } });
  mCopy.addEventListener('click', () => {
    const id = menuFor;
    const out = actions.copySong(id);
    if (out === 'full') { fullHint(app, mCopy); return; }
    closeMenu();
  });
  mKeep.addEventListener('click', () => {
    const id = menuFor;
    closeMenu();
    keep(id, mKeep);
  });
  mDel.addEventListener('click', () => {
    const id = menuFor;
    closeMenu();
    actions.deleteSong(id);
  });

  // keeping: the shelf opens on "mine" with the song on top (or with the twin that is already there)
  function keep(id, btn) {
    const out = actions.keepSong(id);
    if (out.error === 'no-room') { noRoom(art); kick(btn, 'no', 350); return out; }
    if (out.error === 'full' || out.error === 'no-song') { kick(btn, 'no', 350); actions.openShelf('mine'); return out; }
    kick(btnKeep, 'wig', 450);
    actions.openShelf('mine', { show: out.id, fresh: !!out.ok });
    return out;
  }

  // ---------- pressing tiles ----------
  const cancelPress = () => { clearTimeout(pressTimer); pressTimer = 0; };

  scroll.addEventListener('pointerdown', (e) => {
    const tile = e.target.closest('.stile');
    cancelPress();
    if (!tile || e.button !== 0) return;
    const id = tile.dataset.song;
    if (menuFor === id) return;
    pressAt = { x: e.clientX, y: e.clientY };
    pressTimer = setTimeout(() => { pressTimer = 0; eat = true; openMenu(id); }, PRESS_MS);
  });
  scroll.addEventListener('pointermove', (e) => {
    if (pressTimer && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 10) cancelPress();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'scroll']) scroll.addEventListener(type, cancelPress);
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, () => { if (eat) { eat = false; eatUntil = performance.now() + 400; } }, true);
  }
  scroll.addEventListener('scroll', () => { if (menuFor != null) closeMenu(); });
  scroll.addEventListener('contextmenu', (e) => {
    const tile = e.target.closest('.stile');
    if (!tile) return;
    e.preventDefault();
    cancelPress();
    const byKey = e.button !== 2 && !e.pointerType && document.activeElement === tile;     // the context-menu key
    if (menuFor !== tile.dataset.song) openMenu(tile.dataset.song, { focus: byKey });
  });
  scroll.addEventListener('keydown', (e) => {
    const tile = e.target.closest('.stile');
    if (!tile) return;
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault();
      openMenu(tile.dataset.song, { focus: true });
    }
  });
  scroll.addEventListener('click', (e) => {
    const tile = e.target.closest('.stile');
    if (!tile) return;
    if (performance.now() < eatUntil) { eatUntil = 0; return; }    // the release that ends a long press, or the tap that closed the menu
    actions.selectSong(tile.dataset.song);
  });
  // mouse wheel scrolls the strip sideways on desktop
  scroll.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || scroll.scrollWidth <= scroll.clientWidth) return;
    scroll.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });

  btnNew.addEventListener('click', () => {
    if (!actions.newSong()) fullHint(app, btnNew);
  });
  btnKeep.addEventListener('click', () => keep(null, btnKeep));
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
    if (!open) { closeMenu(); cancelPress(); return; }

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
      if (menuFor != null && !p.songs.some((s) => s.id === menuFor)) closeMenu();
      scroll.replaceChildren(...tiles);
    }
    const playingId = state.playing && state.mode === 'chain' ? p.chain[state.playIdx] : null;
    tiles.forEach((tile, i) => {
      const song = p.songs[i];
      tile.classList.toggle('cur', song.id === cur.id);
      tile.classList.toggle('play', song.id === playingId);
      tile.setAttribute('aria-label', `Song ${i + 1}${song.id === cur.id ? ', showing' : ''}. Press and hold for copy, keep and throw away`);
      tile.setAttribute('aria-current', song.id === cur.id);
    });
    if (first || shownSong !== cur.id) reveal(tileOf(cur.id), !first);
    shownSong = cur.id;
    if (menuFor != null) { const t = tileOf(menuFor); if (t) place(t); }

    btnNew.classList.toggle('full', p.songs.length >= MAX_SONGS);
    mCopy.classList.toggle('full', p.songs.length >= MAX_SONGS);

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

  return { render, stamp, openMenu, closeMenu };
}
