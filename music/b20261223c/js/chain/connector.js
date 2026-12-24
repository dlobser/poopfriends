// The connector view: put songs in a row so they play one after another, round and round.
// Lives in els.overlay while open.
//
//   start flag     begin a new chain (the old one disappears from the chain strip)
//   song tile      while building: add that song to the end; it flies down into the chain strip.
//                  The same song can go in as often as you like (up to MAX_CHAIN links).
//   a link         while building: take it out again
//   finish flag    keep the new chain, switch chain playback on, close
//   cross          no chain at all: empty it and go back to single-song looping
//
//
// Under those, the file shelf (app.io, js/io/actions.js):
//   song with an arrow out    save the song that is showing (the ringed tile) to a file
//   jar with an arrow out     save the whole band to a file: every song, recorded voice and face photo
//   jar with an arrow in      load a file: its songs are ADDED to the band (nothing is replaced or
//                             deleted) and the first of them is shown. One undo takes it back.
//   the pips                  one per song the band can hold. A file with more songs than there is room
//                             for adds what fits, and the pips shake.
//   A button answers with a tick when it worked and wobbles under a cross when it did not (a file
//   that is not a band changes nothing).
//
// Order is shown by position and the chain-link drawings between the songs; no numbers.
// Forgiving bits: with no chain yet, tapping a song starts building without the start flag;
// tapping outside the card (or Escape) is the same as the finish flag; finishing with nothing
// picked keeps the chain you had. The chain being built lives here until it is finished, so the
// music that is playing carries on while you build, and the whole thing is one undo step.

import { fillBtn, kick, noRoom } from '../ui/dom.js';
import { MAX_CHAIN, songTile, paintTile, songColor, pipsHTML, paintPips } from './songs.js';

export function createConnector({ app, state, actions }) {
  const { store, model, art, els, audio } = app;
  let veil = null, pop = null, songsEl = null, chainEl = null, btnStart = null, btnCross = null, btnEnd = null;
  let isOpen = false, building = false, draft = [];
  let btnSong = null, btnSave = null, btnLoad = null, pipsEl = null, fresh = false;

  function build() {
    veil = document.createElement('div');
    veil.className = 'cveil';
    veil.innerHTML =
      '<div class="cpop" role="dialog" aria-label="Connect songs"><div class="bg wob"></div>' +
      '<div class="csongs" role="list" aria-label="Songs"></div>' +
      '<div class="cchain" role="list" aria-label="Chain"></div>' +
      '<div class="cbar">' +
      '<button class="btn cstart" aria-label="Start a new chain" style="--c:var(--mint);--r:-3deg"></button>' +
      '<button class="btn ccross" aria-label="No chain" style="--c:var(--paper);--r:2deg"></button>' +
      '<button class="btn cend" aria-label="Finish" style="--c:var(--yel);--r:3deg"></button>' +
      '</div>' +
      '<div class="cfile">' +
      '<button class="btn cfbtn cfsong" aria-label="Save this song to a file" style="--r:-3deg"></button>' +
      `<span class="spips" aria-hidden="true">${pipsHTML()}</span>` +
      '<button class="btn cfbtn cfsave" aria-label="Save the whole band to a file" style="--c:var(--paper);--r:2deg"></button>' +
      '<button class="btn cfbtn cfload" aria-label="Load a band or a song from a file" style="--c:var(--paper);--r:-2deg"></button>' +
      '</div></div>';
    pop = veil.firstChild;
    songsEl = pop.querySelector('.csongs');
    chainEl = pop.querySelector('.cchain');
    btnStart = pop.querySelector('.cstart');
    btnCross = pop.querySelector('.ccross');
    btnEnd = pop.querySelector('.cend');
    fillBtn(art, btnStart, 'chainStart');
    fillBtn(art, btnCross, 'cross');
    fillBtn(art, btnEnd, 'chainEnd');
    btnSong = pop.querySelector('.cfsong');
    btnSave = pop.querySelector('.cfsave');
    btnLoad = pop.querySelector('.cfload');
    pipsEl = pop.querySelector('.spips');
    const MARKS = `<span class="cmark yes">${art.iconSVG('check')}</span><span class="cmark nope">${art.iconSVG('cross')}</span>`;
    for (const [btn, icon] of [[btnSong, 'saveSong'], [btnSave, 'saveFile'], [btnLoad, 'loadFile']]) {
      fillBtn(art, btn, icon);
      btn.insertAdjacentHTML('beforeend', MARKS);
    }
    btnSong.addEventListener('click', () => save(btnSong, 'song'));
    btnSave.addEventListener('click', () => save(btnSave, 'band'));
    btnLoad.addEventListener('click', load);

    veil.addEventListener('click', (e) => { if (e.target === veil) done(); });
    btnStart.addEventListener('click', start);
    btnEnd.addEventListener('click', done);
    btnCross.addEventListener('click', clear);
    songsEl.addEventListener('click', (e) => {
      const tile = e.target.closest('.stile');
      if (tile) pick(tile);
    });
    chainEl.addEventListener('click', (e) => {
      const link = e.target.closest('.clink:not(.cslot)');
      if (!link) return;
      if (!building) { nudgeStart(); return; }
      draft.splice([...chainEl.children].indexOf(link), 1);
      render();
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) done(); });
  }

  function open() {
    if (!veil) build();
    building = false;
    draft = [];
    isOpen = true;
    fresh = true;
    els.overlay.append(veil);
    render();
    fresh = false;
  }
  function close() {
    isOpen = false;
    building = false;
    draft = [];
    veil?.remove();
  }

  function start() {
    building = true;
    draft = [];
    kick(btnStart, 'wig', 450);
    render();
  }
  const nudgeStart = () => kick(btnStart, 'pulse', 2200);

  function pick(tile) {
    if (!building) {
      if (store.get().chain.length) { kick(tile, 'no', 350); nudgeStart(); return; }
      building = true;                       // nothing to lose yet: start building straight away
      draft = [];
    }
    if (draft.length >= MAX_CHAIN) { kick(chainEl, 'no', 350); return; }
    draft.push(tile.dataset.song);
    render();
    fly(tile, chainEl.lastElementChild);
  }

  // ---------- files ----------
  const answer = (btn, ok) => kick(btn, ok ? 'did' : 'bad', 1500);

  async function save(btn, kind) {
    if (!app.io || app.io.busy()) return;
    btn.classList.add('busy');
    const out = await app.io.save(kind, kind === 'song' ? model.currentSong(store.get()).id : null);
    btn.classList.remove('busy');
    btn.dataset.via = out.via ?? out.error ?? '';           // for testers: 'share', 'download', 'cancel' or the error
    if (out.ok) answer(btn, true);
    else if (out.error) answer(btn, false);            // (closing the share sheet is neither)
  }

  async function load() {
    if (!app.io || app.io.busy()) return;
    // the chooser opens inside this tap; the rest happens when (and if) a file comes back
    const out = await app.io.pickAndLoad();
    if (out.cancelled) return;
    if (!out.ok) {
      answer(btnLoad, false);
      if (out.error === 'full') kick(pipsEl, 'over', 900);
      if (out.error === 'no-room') noRoom(app.art);        // the device is full: nothing was added
      return;
    }
    answer(btnLoad, true);
    if (out.left || out.voicesLeft) kick(pipsEl, 'over', 1600);      // not everything fitted
    // show what arrived
    if (isOpen) {
      const tiles = out.songs.map((id) => [...songsEl.children].find((t) => t.dataset.song === id)).filter(Boolean);
      tiles[tiles.length - 1]?.scrollIntoView?.({ block: 'nearest' });
      tiles[0]?.scrollIntoView?.({ block: 'nearest' });
    }
  }

  // Finish flag (also: tapping outside, Escape).
  function done() {
    const picked = building && draft.length > 0;
    if (picked) actions.setChain(draft, true);
    close();
    if (picked && !audio.isPlaying()) kick(els.btnPlay, 'pulse', 2200);    // "now press play"
  }

  function clear() {
    building = false;
    draft = [];
    actions.setChain([], false);
    kick(btnCross, 'wig', 450);
    render();
  }

  // ---------- render ----------
  function render() {
    if (!isOpen) return;
    const p = store.get();
    if (!p.masterUnlocked || !p.locks.song) { close(); return; }

    // every song, big; the one that is showing wears a ring (it is the one "save this song" saves)
    const cur = model.currentSong(p);
    const have = new Map([...songsEl.children].map((t) => [t.dataset.song, t]));
    const tiles = p.songs.map((song, i) => {
      let tile = have.get(song.id);
      if (!tile) {
        tile = songTile(app, song, 'big');
        tile.setAttribute('role', 'listitem');
        if (!fresh) kick(tile, 'born', 500);           // it arrived while the view was open (a loaded file)
      } else paintTile(app, tile, song);
      tile.setAttribute('aria-label', `Song ${i + 1}${song.id === cur.id ? ', showing' : ''}`);
      tile.classList.toggle('cur', song.id === cur.id);
      return tile;
    });
    btnSong.style.setProperty('--c', songColor(model, cur));
    paintPips(app, pipsEl, p);
    if (tiles.length !== songsEl.children.length || tiles.some((t, i) => songsEl.children[i] !== t)) songsEl.replaceChildren(...tiles);

    // the chain strip: the chain being built, or the one that is saved
    if (building) draft = draft.filter((id) => model.getSong(p, id));
    const ids = building ? draft : p.chain.filter((id) => model.getSong(p, id));
    const kids = [...chainEl.children];
    let keep = 0;
    while (keep < ids.length && kids[keep] && !kids[keep].classList.contains('cslot') && kids[keep].dataset.song === ids[keep]) keep++;
    for (const stale of kids.slice(keep)) stale.remove();
    for (let i = keep; i < ids.length; i++) chainEl.append(linkEl(model.getSong(p, ids[i])));
    if (!ids.length) chainEl.innerHTML = '<span class="clink cslot"></span>'.repeat(3);
    const live = !building && state.playing && state.mode === 'chain';
    [...chainEl.children].forEach((link, i) => {
      link.classList.toggle('now', live && i === state.playIdx);
      if (!link.classList.contains('cslot')) link.setAttribute('aria-label', `Link ${i + 1}${building ? ': take out' : ''}`);
    });

    pop.classList.toggle('building', building);
    pop.classList.toggle('on', !building && !!p.chainOn && ids.length > 0);
    btnStart.classList.toggle('hint', !building && !ids.length);
    btnEnd.classList.toggle('hint', building && ids.length > 0);
    btnCross.classList.toggle('dim', !building && !ids.length);
    btnStart.setAttribute('aria-pressed', building);
  }

  function linkEl(song) {
    const b = document.createElement('button');
    b.className = 'clink';
    b.dataset.song = song.id;
    b.setAttribute('role', 'listitem');
    b.style.setProperty('--c', songColor(model, song));
    b.innerHTML = art.iconSVG(song.emblem);
    return b;
  }

  // The picked song flies from its tile down to its new place at the end of the chain.
  function fly(tile, link) {
    kick(tile, 'tap', 300);
    if (!link) return;
    const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (calm || !link.animate) { kick(link, 'land', 320); return; }
    chainEl.scrollTop = chainEl.scrollHeight;
    const a = tile.getBoundingClientRect(), b = link.getBoundingClientRect();
    const ghost = link.cloneNode(true);
    ghost.className = 'clink cfly';
    ghost.style.left = `${b.left}px`;
    ghost.style.top = `${b.top}px`;
    ghost.style.width = `${b.width}px`;
    ghost.style.height = `${b.height}px`;
    veil.append(ghost);
    link.classList.add('wait');
    const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
    const anim = ghost.animate([
      { transform: `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(1.5) rotate(-14deg)` },
      { transform: `translate(${(dx * 0.35).toFixed(1)}px,${(dy * 0.45 - 26).toFixed(1)}px) scale(1.3) rotate(10deg)`, offset: 0.6 },
      { transform: 'translate(0,0) scale(1) rotate(0deg)' },
    ], { duration: 420, easing: 'cubic-bezier(.4,0,.5,1)' });
    const land = () => {
      ghost.remove();
      link.classList.remove('wait');
      if (link.isConnected) kick(link, 'land', 320);
    };
    anim.onfinish = land;
    anim.oncancel = land;
  }

  return { open, close, render, isOpen: () => isOpen };
}
