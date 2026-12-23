// The demo shelf: ready-made songs to listen to and take. Lives in els.overlay while open.
//
//   a tile            one demo: its colour and emblem, a little picture of its pattern (taller = more
//                     players on that step), and the heads of everybody who plays in it
//   tap a tile        listen: the demo plays from a throw-away copy of the project (app.audition), so
//                     nothing of the kid's changes. Tap it again, tap another, or close: it stops.
//   the plus          take it: a fresh copy becomes a new song and the app switches to it (one undo step)
//   the last tile     the demo set: four short songs joined by chain links. Taking it adds all four
//                     and makes them the chain.
//   the pips          one per song the band can hold; when they are all full the plus is dimmed and
//                     wobbles instead
//   cross, outside, Escape    close

import { fillBtn, kick } from '../ui/dom.js';
import { headBox } from '../ui/sticker.js';
import { DEMO_SET, shelfOrder, demoThumbnail, previewProject, addDemo, addDemoSet } from '../demos/index.js';
import { MAX_SONGS, pipsHTML, paintPips } from './songs.js';

export function createShelf({ app, state }) {
  const { store, model, art, els, audio, bus, audition } = app;
  const deps = { model, presets: app.presets };
  const items = shelfOrder();
  let veil = null, pop = null, listEl = null, pipsEl = null;
  let isOpen = false;
  let now = null;            // what is being listened to: { item, tile, songIds, cols, lit, chip, bead }

  const color = (key) => model.PALETTE[key] ?? model.PALETTE.pink;
  const head = (character) => headBox(app, { id: model.builtinId(character), character, hue: null, faces: [] });
  const badge = () => `<span class="dbadge">${art.iconSVG('play')}${art.iconSVG('stop')}</span>`;
  const castHTML = (cast) => `<span class="dcast" style="--n:${cast.length}"></span>`;
  const takeHTML = (label) => `<button class="btn dtake" aria-label="${label}" style="--c:var(--mint);--r:3deg"></button>`;

  // ---------- build (once) ----------
  function songTile(item, n) {
    const { demo } = item;
    const thumb = demoThumbnail(demo);
    const tile = document.createElement('div');
    tile.className = 'dtile';
    tile.style.setProperty('--c', color(demo.color));
    const map = thumb.levels.map((level) => (level ? `<i style="--l:${level}"></i>` : '<i class="z" style="--l:0"></i>')).join('');
    tile.innerHTML =
      `<button class="dplay" aria-label="Listen to demo song ${n}" aria-pressed="false">` +
      `<span class="dem">${art.iconSVG(demo.emblem)}${badge()}</span>` +
      `<span class="dmap">${map}</span>${castHTML(thumb.cast)}</button>${takeHTML(`Add demo song ${n}`)}`;
    item.cast = thumb.cast;
    return tile;
  }

  function setTile(item) {
    const tile = document.createElement('div');
    tile.className = 'dtile dset';
    const chips = item.demos.map((d) => `<span class="dchip" data-demo="${d.id}" style="--c:${color(d.color)}">${art.iconSVG(d.emblem)}</span>`).join('');
    const beads = DEMO_SET.chain.map((id) => `<i style="--c:${color(item.demos.find((d) => d.id === id).color)}"></i>`).join('');
    const cast = [];
    for (const d of item.demos) for (const ch of demoThumbnail(d).cast) if (!cast.includes(ch)) cast.push(ch);
    tile.innerHTML =
      '<button class="dplay" aria-label="Listen to the demo set" aria-pressed="false">' +
      `<span class="dem">${art.iconSVG('demoSet')}${badge()}</span>` +
      `<span class="dmid"><span class="dchips">${chips}</span><span class="dbeads">${beads}</span></span>${castHTML(cast)}</button>${takeHTML('Add the demo set')}`;
    item.cast = cast;
    return tile;
  }

  function build() {
    veil = document.createElement('div');
    veil.className = 'cveil dveil';
    veil.innerHTML =
      '<div class="cpop dpop" role="dialog" aria-label="Demo songs"><div class="bg wob"></div>' +
      `<div class="dtop"><span class="spips" aria-hidden="true">${pipsHTML()}</span>` +
      '<button class="btn dclose" aria-label="Close" style="--c:var(--paper);--r:2deg"></button></div>' +
      '<div class="dlist" role="list" aria-label="Demo songs"></div></div>';
    pop = veil.firstChild;
    pipsEl = pop.querySelector('.spips');
    listEl = pop.querySelector('.dlist');
    fillBtn(art, pop.querySelector('.dclose'), 'cross');

    let n = 0;
    for (const item of items) {
      const tile = item.kind === 'set' ? setTile(item) : songTile(item, ++n);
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
      listEl.append(tile);
    }

    veil.addEventListener('click', (e) => { if (e.target === veil) close(); });
    pop.querySelector('.dclose').addEventListener('click', close);
    listEl.addEventListener('click', (e) => {
      const tile = e.target.closest('.dtile');
      const item = tile && items.find((it) => it.tile === tile);
      if (!item) return;
      if (e.target.closest('.dtake')) take(item);
      else if (e.target.closest('.dplay')) listen(item);
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) close(); });
  }

  // ---------- open and close ----------
  function open() {
    if (!veil) build();
    isOpen = true;
    els.overlay.append(veil);
    listEl.scrollTop = 0;
    render();
  }
  function close() {
    if (!isOpen) return;
    hush();
    isOpen = false;
    veil.remove();
  }

  // ---------- listening ----------
  function listen(item) {
    if (now?.item === item) { hush(); return; }
    const preview = previewProject(store.get(), item.id, deps);
    if (!preview) return;
    unmark();
    audio.unlock();
    now = { item, tile: item.tile, songIds: preview.songIds, cols: [...item.tile.querySelectorAll('.dmap i')], lit: null, chip: null, bead: null };
    item.tile.classList.add('aud');
    item.tile.querySelector('.dplay').setAttribute('aria-pressed', 'true');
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
    now.tile.querySelector('.dplay').setAttribute('aria-pressed', 'false');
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
    if (now.item.kind === 'set') {
      swap('chip', now.tile.querySelectorAll('.dchip')[part]);
      swap('bead', now.tile.querySelectorAll('.dbeads i')[e.chainIndex]);
    } else swap('lit', now.cols[e.step]);
    for (const n of e.notes ?? []) {
      const hd = now.tile.querySelector(`.dcast .hd[data-ch="${String(n.inst).replace(/^i-/, '')}"]`);
      if (hd) kick(hd, 'hit', 200);
    }
  });
  // the music was stopped some other way (space bar, the tab went away)
  bus.on('audition', (e) => { if (!e?.on) unmark(); });

  // ---------- taking ----------
  const roomFor = (item) => store.get().songs.length + (item.kind === 'set' ? DEMO_SET.ids.length : 1) <= MAX_SONGS;

  function full(item) {
    kick(item.tile.querySelector('.dtake'), 'no', 350);
    kick(pipsEl, 'over', 900);
  }

  function take(item) {
    if (!roomFor(item)) { full(item); return; }
    const heard = now?.item === item;                       // it is playing right now: keep it playing once it is theirs
    const chainLive = state.playing && state.mode === 'chain';
    const going = heard || (audio.isPlaying() && !audition.active());
    hush();
    let made = false;
    store.update((p) => {
      const opts = { ...deps, open: true, maxSongs: MAX_SONGS };
      made = item.kind === 'set' ? !!addDemoSet(p, opts) : !!addDemo(p, item.id, opts);
      if (made && item.kind !== 'set' && chainLive) p.chainOn = false;      // "I want this one": the chain stops leading (as for a new song)
    }, 'demo-add');
    if (!made) { full(item); return; }
    close();
    if (going) audio.play(item.kind === 'set' ? 'chain' : 'song');
    else kick(els.btnPlay, 'pulse', 2200);                  // "now press play"
  }

  // ---------- render ----------
  function render() {
    if (!isOpen) return;
    const p = store.get();
    if (!p.masterUnlocked || !p.locks.song) { close(); return; }
    paintPips(app, pipsEl, p);
    for (const item of items) item.tile.querySelector('.dtake').classList.toggle('full', !roomFor(item));
  }

  return { open, close, render, isOpen: () => isOpen };
}
