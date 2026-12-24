// The shelf: songs to listen to and to take, in two pages. Lives in els.overlay while open.
//
//   the two tabs at the top   gift box = the demos, treasure chest = "mine" (the songs the kid kept,
//                             js/library). The page that is showing has its tab raised and lit; the other
//                             is dimmed. Tap a tab, swipe the page sideways, or use the arrow keys.
//   up / down arrows          appear at the top or bottom of a page when there is more of it that way,
//                             and bob; tap one to scroll (a finger, the wheel and Page Up/Down work too)
//   cross, outside, Escape    close
//
// DEMOS (one tile each)
//   a tile            its colour and emblem, a little picture of its pattern (taller = more players on
//                     that step), and the heads of everybody who plays in it
//   tap a tile        listen: it plays from a throw-away copy of the project (app.audition), so nothing
//                     of the kid's changes. Tap it again, tap another, or close: it stops.
//   the plus          take it: a fresh copy becomes a new song and the app switches to it (one undo step)
//   the last tile     the demo set: four short songs joined by chain links; taking it adds all four and
//                     makes them the chain.
//   no room           the plus is dimmed and wobbles, and the "full" picture (every pip filled) pops up
//
// MINE
//   keep card         the song that is showing, with the chest: tap to keep a copy of it here
//   a tile            a kept song, newest first: listen (as a demo), the plus adds it back to the band
//                     (one undo step, never changes how a song that is there sounds; js/library addKept),
//                     the bin asks first with pictures only: the bin with a tick, or the cross.
//   file buttons      the jar with an arrow out saves the whole band to a file; with an arrow in, loads
//                     one (the same as in the connector view, js/chain/files.js)
//   empty             a dashed chest under the keep card: this is where kept songs go

import { fillBtn, kick, noRoom } from '../ui/dom.js';
import { headBox } from '../ui/sticker.js';
import { DEMO_SET, shelfOrder, demoThumbnail, previewProject, addDemo, addDemoSet } from '../demos/index.js';
import { addKept, previewKept, entrySong, entryKeys } from '../library/index.js';
import { blobRefs } from '../core/gc.js';
import { MAX_SONGS, songColor, paintTile, fullHint } from './songs.js';
import { fileButton, saveBand, loadBand } from './files.js';

export const PAGES = ['demos', 'mine'];

export function createShelf({ app, state }) {
  const { store, model, art, els, audio, bus, audition } = app;
  const library = app.library;
  const deps = { model, presets: app.presets };
  const items = shelfOrder();
  let veil = null, pop = null, pager = null, tabs = [], pages = [], lists = [], btnUp = null, btnDown = null;
  let mineList = null, keepCard = null, keepTile = null, emptyEl = null, btnSave = null, btnLoad = null;
  let isOpen = false;
  let page = 0;              // the page that is showing
  let now = null;            // what is being listened to: { key, tile, songIds, cols, lit, chip, bead, chars }
  const mine = new Map();    // kept entry id -> its tile
  let sure = null;           // the kept tile asking "really throw it away?"

  const color = (key) => model.PALETTE[key] ?? model.PALETTE.pink;
  const head = (character) => headBox(app, { id: model.builtinId(character), character, hue: null, faces: [] });
  const badge = () => `<span class="dbadge">${art.iconSVG('play')}${art.iconSVG('stop')}</span>`;
  const castHTML = (n) => `<span class="dcast" style="--n:${n}"></span>`;
  const takeHTML = (label) => `<button class="btn dtake" aria-label="${label}" style="--c:var(--mint);--r:3deg"></button>`;
  const mapHTML = (levels) => levels.map((level) => (level ? `<i style="--l:${level}"></i>` : '<i class="z" style="--l:0"></i>')).join('');
  const levelsOf = (song) => song.steps.map((s) => Math.min(4, Math.max(...s.cells.map((cell) => cell.length))));

  // ---------- demo tiles (built once) ----------
  function songTileHTML(item, n) {
    const { demo } = item;
    const thumb = demoThumbnail(demo);
    item.cast = thumb.cast;
    return `<button class="dplay" aria-label="Listen to demo song ${n}" aria-pressed="false">` +
      `<span class="dem">${art.iconSVG(demo.emblem)}${badge()}</span>` +
      `<span class="dmap">${mapHTML(thumb.levels)}</span>${castHTML(thumb.cast.length)}</button>${takeHTML(`Add demo song ${n}`)}`;
  }
  function setTileHTML(item) {
    const chips = item.demos.map((d) => `<span class="dchip" data-demo="${d.id}" style="--c:${color(d.color)}">${art.iconSVG(d.emblem)}</span>`).join('');
    const beads = DEMO_SET.chain.map((id) => `<i style="--c:${color(item.demos.find((d) => d.id === id).color)}"></i>`).join('');
    const cast = [];
    for (const d of item.demos) for (const ch of demoThumbnail(d).cast) if (!cast.includes(ch)) cast.push(ch);
    item.cast = cast;
    return '<button class="dplay" aria-label="Listen to the demo set" aria-pressed="false">' +
      `<span class="dem">${art.iconSVG('demoSet')}${badge()}</span>` +
      `<span class="dmid"><span class="dchips">${chips}</span><span class="dbeads">${beads}</span></span>${castHTML(cast.length)}</button>${takeHTML('Add the demo set')}`;
  }

  function build() {
    veil = document.createElement('div');
    veil.className = 'cveil dveil';
    veil.innerHTML =
      '<div class="cpop dpop" role="dialog" aria-label="Demo songs and my kept songs"><div class="bg wob"></div>' +
      '<div class="dtop"><div class="dtabs" role="tablist" aria-label="Shelf pages">' +
      '<button class="dtab" role="tab" id="dtab-demos" aria-controls="dpage-demos" aria-label="Demo songs" data-page="0"></button>' +
      '<button class="dtab" role="tab" id="dtab-mine" aria-controls="dpage-mine" aria-label="My kept songs" data-page="1"></button>' +
      '</div><button class="btn dclose" aria-label="Close" style="--c:var(--paper);--r:2deg"></button></div>' +
      '<div class="dbody"><div class="dpages">' +
      '<section class="dpage" id="dpage-demos" role="tabpanel" aria-labelledby="dtab-demos"><div class="dlist" role="list" aria-label="Demo songs"></div></section>' +
      '<section class="dpage dminep" id="dpage-mine" role="tabpanel" aria-labelledby="dtab-mine"><div class="dlist mlist" role="list" aria-label="My kept songs"></div>' +
      '<div class="mfile"><button class="btn cfbtn lfsave" aria-label="Save the whole band to a file" style="--c:var(--paper);--r:2deg"></button>' +
      '<button class="btn cfbtn lfload" aria-label="Load a band or a song from a file" style="--c:var(--paper);--r:-2deg"></button></div></section>' +
      '</div>' +
      '<button class="dmore dup" aria-label="Scroll up" hidden></button><button class="dmore ddown" aria-label="Scroll down" hidden></button>' +
      '</div></div>';
    pop = veil.firstChild;
    pager = pop.querySelector('.dpages');
    tabs = [...pop.querySelectorAll('.dtab')];
    pages = [...pop.querySelectorAll('.dpage')];
    lists = pages.map((pg) => pg.querySelector('.dlist'));
    [btnUp, btnDown] = pop.querySelectorAll('.dmore');
    btnUp.innerHTML = art.iconSVG('arrowUp');
    btnDown.innerHTML = art.iconSVG('arrowDown');
    tabs[0].innerHTML = `<span class="dtface">${art.iconSVG('demos')}</span>`;
    tabs[1].innerHTML = `<span class="dtface">${art.iconSVG('mine')}</span>`;
    fillBtn(art, pop.querySelector('.dclose'), 'cross');
    mineList = lists[1];
    btnSave = pop.querySelector('.lfsave');
    btnLoad = pop.querySelector('.lfload');
    fileButton(app, btnSave, 'saveFile');
    fileButton(app, btnLoad, 'loadFile');
    btnSave.addEventListener('click', () => saveBand(app, btnSave));
    btnLoad.addEventListener('click', async () => {
      const out = await loadBand(app, btnLoad);
      if (out?.ok && isOpen) close();                    // show what arrived
    });

    let n = 0;
    for (const item of items) {
      const tile = document.createElement('div');
      tile.className = item.kind === 'set' ? 'dtile dset' : 'dtile';
      if (item.kind !== 'set') tile.style.setProperty('--c', color(item.demo.color));
      tile.innerHTML = item.kind === 'set' ? setTileHTML(item) : songTileHTML(item, ++n);
      tile.dataset.demo = item.id;
      tile.setAttribute('role', 'listitem');
      fillBtn(art, tile.querySelector('.dtake'), 'plus');
      const castEl = tile.querySelector('.dcast');
      for (const ch of item.cast) {
        const hd = head(ch);
        hd.dataset.ch = ch;
        castEl.append(hd);
      }
      item.tile = tile;
      lists[0].append(tile);
    }

    // "mine": the keep card and the empty picture
    keepCard = document.createElement('div');
    keepCard.className = 'mkeep';
    keepCard.setAttribute('role', 'listitem');
    keepCard.innerHTML = '<button class="mkeepb" aria-label="Keep the song that is showing in my songs"><span class="mksong"></span><span class="mkicon"></span></button>';
    keepCard.querySelector('.mkicon').innerHTML = art.iconSVG('keepSong');
    emptyEl = document.createElement('div');
    emptyEl.className = 'mempty';
    emptyEl.setAttribute('aria-hidden', 'true');
    emptyEl.innerHTML = `<span class="mearrow">${art.iconSVG('arrowDown')}</span><span class="mechest">${art.iconSVG('mine')}</span>`;
    mineList.append(keepCard, emptyEl);

    veil.addEventListener('click', (e) => { if (e.target === veil) close(); });
    pop.querySelector('.dclose').addEventListener('click', close);
    tabs.forEach((tab, i) => tab.addEventListener('click', () => go(i, { smooth: true })));
    lists[0].addEventListener('click', (e) => {
      const tile = e.target.closest('.dtile');
      const item = tile && items.find((it) => it.tile === tile);
      if (!item) return;
      if (e.target.closest('.dtake')) take(item);
      else if (e.target.closest('.dplay')) listen({ key: item.id, tile, item });
    });
    mineList.addEventListener('click', (e) => {
      if (e.target.closest('.mkeepb')) { keepCurrent(); return; }
      const tile = e.target.closest('.mtile');
      const entry = tile && library.get(tile.dataset.kept);
      if (!entry) return;
      if (e.target.closest('.myes')) { removeKept(entry, tile); return; }
      if (e.target.closest('.mno')) { unsure(); tile.querySelector('.mdel')?.focus(); return; }
      if (e.target.closest('.mdel')) { askSure(tile); return; }
      unsure();
      if (e.target.closest('.dtake')) addBack(entry, tile);
      else if (e.target.closest('.dplay')) listen({ key: entry.id, tile, entry });
    });

    // paging: the pager is a sideways scroller that snaps to a page; the tabs follow it
    let settle = 0;
    pager.addEventListener('scroll', () => {
      const i = Math.round(pager.scrollLeft / Math.max(1, pager.clientWidth));
      if (i !== page && i >= 0 && i < pages.length) { page = i; paintTabs(); }
      clearTimeout(settle);
      settle = setTimeout(more, 80);
    }, { passive: true });
    for (const list of lists) list.addEventListener('scroll', more, { passive: true });
    btnUp.addEventListener('click', () => scrollList(-1));
    btnDown.addEventListener('click', () => scrollList(1));
    pop.addEventListener('keydown', onKey);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen && !e.defaultPrevented) close(); });
    if (globalThis.ResizeObserver) new ResizeObserver(() => { if (isOpen) { snap(); more(); } }).observe(pager);
  }

  function onKey(e) {
    if (e.target.closest?.('input, textarea')) return;
    const onTab = e.target.classList?.contains('dtab');
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const to = page + (e.key === 'ArrowRight' ? 1 : -1);
      e.preventDefault();
      if (to < 0 || to >= pages.length) { kick(tabs[page], 'no', 350); return; }
      go(to, { smooth: true });
      if (onTab || pages[page - (to - page)]?.contains(e.target)) tabs[to].focus();
    } else if (e.key === 'Home' && onTab) { e.preventDefault(); go(0, { smooth: true }); tabs[0].focus(); }
    else if (e.key === 'End' && onTab) { e.preventDefault(); go(pages.length - 1, { smooth: true }); tabs[pages.length - 1].focus(); }
    else if (e.key === 'PageDown' || (e.key === 'ArrowDown' && onTab)) { e.preventDefault(); scrollList(1); }
    else if (e.key === 'PageUp' || (e.key === 'ArrowUp' && onTab)) { e.preventDefault(); scrollList(-1); }
    else if (e.key === 'Escape' && sure) { e.preventDefault(); unsure(); }
  }

  function paintTabs() {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === page));
      tab.tabIndex = i === page ? 0 : -1;
      tab.classList.toggle('on', i === page);
    });
    pop.dataset.page = PAGES[page];
    unsure();
  }
  // Show page i. smooth: slide there (a tap or a key); otherwise jump.
  // (A jump, not a smooth scroll: a smooth scroll that is cut short by the next key or tap can be
  // snapped back to the page it came from. The page that comes in slides a little instead.)
  function go(i, { smooth = false } = {}) {
    const from = page;
    page = Math.max(0, Math.min(pages.length - 1, i));
    paintTabs();
    const left = page * pager.clientWidth;
    if (Math.abs(pager.scrollLeft - left) > 1) {
      pager.scrollLeft = left;
      if (smooth && from !== page) { pages[page].style.setProperty('--from', page > from ? '40px' : '-40px'); kick(pages[page], 'slide', 300); }
    }
    more();
  }
  const snap = () => { const left = page * pager.clientWidth; if (Math.abs(pager.scrollLeft - left) > 1) pager.scrollLeft = left; };
  const list = () => lists[page];
  function scrollList(dir) {
    const l = list();
    if (!l) return;
    const room = l.scrollHeight - l.clientHeight;
    const to = Math.max(0, Math.min(room, l.scrollTop + dir * Math.max(60, l.clientHeight * 0.8)));
    if (to === l.scrollTop) { kick(dir > 0 ? btnDown : btnUp, 'no', 350); return; }
    const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    l.scrollTo({ top: to, behavior: calm ? 'auto' : 'smooth' });
  }
  // the up and down arrows: only where there is more to see that way
  function more() {
    if (!isOpen) return;
    const l = list();
    const up = !!l && l.scrollTop > 4;
    const down = !!l && l.scrollTop + l.clientHeight < l.scrollHeight - 4;
    btnUp.hidden = !up;
    btnDown.hidden = !down;
    for (const x of lists) x.classList.toggle('fup', x.scrollTop > 4);
    for (const x of lists) x.classList.toggle('fdown', x.scrollTop + x.clientHeight < x.scrollHeight - 4);
  }

  // ---------- open and close ----------
  // which: 'demos' | 'mine' | undefined (the page that was showing last time)
  // opts.show: id of a kept song to bring into view (and opts.fresh: it was just kept: it pops in)
  function open(which, opts = {}) {
    if (!veil) build();
    const was = isOpen;
    isOpen = true;
    if (!was) els.overlay.append(veil);
    render();
    const want = which ? Math.max(0, PAGES.indexOf(which)) : page;
    if (!was) for (const l of lists) l.scrollTop = 0;
    go(want);
    if (opts.show && mine.has(opts.show)) {
      const tile = mine.get(opts.show);
      tile.scrollIntoView?.({ block: 'nearest' });
      kick(tile, opts.fresh ? 'born' : 'here', 900);
    }
    requestAnimationFrame(more);
  }
  function close() {
    if (!isOpen) return;
    hush();
    unsure();
    isOpen = false;
    veil.remove();
  }

  // ---------- listening ----------
  function listen(what) {
    if (now?.key === what.key) { hush(); return; }
    let preview = null;
    if (what.item) preview = previewProject(store.get(), what.item.id, deps);
    else {
      const out = previewKept(store.get(), what.entry, deps);
      if (out) preview = { project: out.project, mode: 'song', songIds: [out.songId] };
    }
    if (!preview) { kick(what.tile, 'no', 350); return; }
    unmark();
    audio.unlock();
    const chars = new Map(preview.project.instruments.map((i) => [i.id, i]));
    now = { key: what.key, item: what.item, tile: what.tile, songIds: preview.songIds, cols: [...what.tile.querySelectorAll('.dmap i')], lit: null, chip: null, bead: null, chars };
    what.tile.classList.add('aud');
    what.tile.querySelector('.dplay').setAttribute('aria-pressed', 'true');
    audition.start(preview.project, preview.mode);
  }
  // Stop listening (the music stops too).
  function hush() {
    unmark();
    audition.stop();
  }
  function unmark() {
    if (!now) return;
    now.tile.classList.remove('aud');
    now.tile.querySelector('.dplay')?.setAttribute('aria-pressed', 'false');
    now.lit?.classList.remove('on');
    now.chip?.classList.remove('on');
    now.bead?.classList.remove('on');
    now = null;
  }
  const swap = (key, el) => {
    if (now[key] === el) return;
    now[key]?.classList.remove('on');
    el?.classList.add('on');
    now[key] = el ?? null;
  };
  // the tile follows the music: the step in the pattern, the part of the set, and whoever is playing
  bus.on('step', (e) => {
    if (!now || !e) return;
    const part = now.songIds.indexOf(e.songId);
    if (part < 0) return;
    if (now.item?.kind === 'set') {
      swap('chip', now.tile.querySelectorAll('.dchip')[part]);
      swap('bead', now.tile.querySelectorAll('.dbeads i')[e.chainIndex]);
    } else swap('lit', now.cols[e.step]);
    for (const n of e.notes ?? []) {
      const inst = now.chars.get(n.inst);
      const hd = inst?.builtin === false
        ? now.tile.querySelector(`.dcast .hd[data-kind="voice"][data-ch="${inst.character}"]`)
        : now.tile.querySelector(`.dcast .hd[data-ch="${String(n.inst).replace(/^i-/, '')}"]`);
      if (hd) kick(hd, 'hit', 200);
    }
  });
  // the music was stopped some other way (space bar, the tab went away)
  bus.on('audition', (e) => { if (!e?.on) unmark(); });

  // ---------- taking a demo ----------
  const roomFor = (item) => store.get().songs.length + (item.kind === 'set' ? DEMO_SET.ids.length : 1) <= MAX_SONGS;

  function take(item) {
    const btn = item.tile.querySelector('.dtake');
    if (!roomFor(item)) { fullHint(app, btn); return; }
    const heard = now?.key === item.id;                     // it is playing right now: keep it playing once it is theirs
    const chainLive = state.playing && state.mode === 'chain';
    const going = heard || (audio.isPlaying() && !audition.active());
    hush();
    let made = false;
    store.update((p) => {
      const opts = { ...deps, open: true, maxSongs: MAX_SONGS };
      made = item.kind === 'set' ? !!addDemoSet(p, opts) : !!addDemo(p, item.id, opts);
      if (made && item.kind !== 'set' && chainLive) p.chainOn = false;      // "I want this one": the chain stops leading (as for a new song)
    }, 'demo-add');
    if (!made) { fullHint(app, btn); return; }
    close();
    if (going) audio.play(item.kind === 'set' ? 'chain' : 'song');
    else kick(els.btnPlay, 'pulse', 2200);                  // "now press play"
  }

  // ---------- mine ----------
  function keepCurrent() {
    const out = library.keep(store.get(), model.currentSong(store.get()).id);
    if (out.error === 'no-room') { noRoom(art); kick(keepCard, 'no', 350); return; }
    if (out.error) { kick(keepCard, 'no', 350); }
    render();
    const tile = mine.get(out.id);
    if (tile) { tile.scrollIntoView?.({ block: 'nearest' }); kick(tile, out.ok ? 'born' : 'here', 900); }
    more();
  }

  async function addBack(entry, tile) {
    const btn = tile.querySelector('.dtake');
    if (store.get().songs.length >= MAX_SONGS) { fullHint(app, btn); return; }
    const heard = now?.key === entry.id;
    const chainLive = state.playing && state.mode === 'chain';
    const going = heard || (audio.isPlaying() && !audition.active());
    hush();
    // a voice or photo that is not in the blob store any more is left off rather than pointed at
    const present = new Set();
    for (const key of entryKeys(entry)) { try { if (await app.blobs.get(key)) present.add(key); } catch { /* left off */ } }
    try { await app.swept; } catch { /* the sweep failed: nothing was deleted */ }
    let out = null;
    store.update((p) => {
      out = addKept(p, entry, { ...deps, open: true, maxSongs: MAX_SONGS, present, takenKeys: blobRefs(store, library) });
      if (!out.error && chainLive) p.chainOn = false;
    }, 'library-add');
    if (!out || out.error) { fullHint(app, btn); return; }
    if (!store.flush()) { store.undo(); noRoom(art); return; }        // the band itself did not fit: take it back
    for (const key of present) if (key.startsWith('voice')) { try { audio.invalidateSample?.(key); } catch { /* not loaded yet */ } }
    close();
    if (going) audio.play('song');
    else kick(els.btnPlay, 'pulse', 2200);
  }

  function askSure(tile) {
    unsure();
    sure = tile;
    tile.classList.add('sure');
    tile.querySelector('.msure').hidden = false;
    tile.querySelector('.mno').focus();
  }
  function unsure() {
    if (!sure) return;
    sure.classList.remove('sure');
    const box = sure.querySelector('.msure');
    if (box) box.hidden = true;
    sure = null;
  }
  function removeKept(entry, tile) {
    if (now?.key === entry.id) hush();
    unsure();
    const out = library.remove(entry.id);
    if (out.error === 'no-room') { noRoom(art); kick(tile, 'no', 350); return; }
    render();
    more();
  }

  function keptTile(entry, n) {
    const song = entrySong(entry);
    const tile = document.createElement('div');
    tile.className = 'dtile mtile';
    tile.dataset.kept = entry.id;
    tile.setAttribute('role', 'listitem');
    tile.style.setProperty('--c', songColor(model, song));
    const cast = [];
    const insts = new Map(entry.project.instruments.map((i) => [i.id, i]));
    for (const id of model.usedInstrumentIds(song)) if (insts.has(id) && !cast.includes(id)) cast.push(id);
    tile.innerHTML =
      `<button class="dplay" aria-label="Listen to my song ${n}" aria-pressed="false">` +
      `<span class="dem">${art.iconSVG(song.emblem)}${badge()}</span>` +
      `<span class="dmap">${mapHTML(levelsOf(song))}</span>${castHTML(cast.length)}</button>` +
      `<span class="mside">${takeHTML(`Add my song ${n} to the band`)}` +
      `<button class="btn mdel" aria-label="Throw my song ${n} out of my songs" style="--c:var(--paper);--r:-3deg"></button></span>` +
      '<span class="msure" hidden>' +
      `<button class="btn myes" aria-label="Yes, throw my song ${n} away" style="--c:var(--pink);--r:-2deg"></button>` +
      `<button class="btn mno" aria-label="No, keep my song ${n}" style="--c:var(--paper);--r:3deg"></button></span>`;
    fillBtn(art, tile.querySelector('.dtake'), 'plus');
    fillBtn(art, tile.querySelector('.mdel'), 'trash');
    fillBtn(art, tile.querySelector('.myes'), 'binYes');
    fillBtn(art, tile.querySelector('.mno'), 'cross');
    const castEl = tile.querySelector('.dcast');
    for (const id of cast) {
      const inst = insts.get(id);
      const hd = inst.builtin ? head(inst.character) : headBox(app, inst);
      hd.dataset.ch = inst.character;
      if (!inst.builtin) hd.dataset.kind = 'voice';
      castEl.append(hd);
    }
    return tile;
  }

  function renderMine() {
    const entries = library.list();
    const keep = new Set(entries.map((e) => e.id));
    for (const [id, tile] of mine) if (!keep.has(id)) { if (now?.key === id) hush(); if (sure === tile) unsure(); tile.remove(); mine.delete(id); }
    const tiles = entries.map((entry, i) => {
      let tile = mine.get(entry.id);
      if (!tile) { tile = keptTile(entry, entries.length - i); mine.set(entry.id, tile); }
      return tile;
    });
    const want = [keepCard, ...tiles, emptyEl];
    if (want.length !== mineList.children.length || want.some((el, i) => mineList.children[i] !== el)) mineList.replaceChildren(...want);
    emptyEl.hidden = entries.length > 0;
    pop.classList.toggle('mnone', entries.length === 0);
    // the keep card wears the song that is showing
    const cur = model.currentSong(store.get());
    if (!keepTile) {
      keepTile = document.createElement('span');                 // a picture of the song tile (not a second button)
      keepTile.className = 'stile big';
      keepTile.innerHTML = '<span class="em"></span><span class="dots"></span>';
      keepCard.querySelector('.mksong').append(keepTile);
    }
    paintTile(app, keepTile, cur);
    keepCard.classList.toggle('full', entries.length >= library.max);
    const room = store.get().songs.length < MAX_SONGS;
    for (const tile of tiles) tile.querySelector('.dtake').classList.toggle('full', !room);
  }

  // ---------- render ----------
  function render() {
    if (!isOpen) return;
    const p = store.get();
    if (!p.masterUnlocked || !p.locks.song) { close(); return; }
    for (const item of items) item.tile.querySelector('.dtake').classList.toggle('full', !roomFor(item));
    renderMine();
    more();
  }

  return { open, close, render, isOpen: () => isOpen, page: () => PAGES[page], go: (which) => go(Math.max(0, PAGES.indexOf(which)), { smooth: true }) };
}
