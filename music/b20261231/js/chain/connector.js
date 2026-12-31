// The link menu: make songs by linking parts. Lives in els.overlay while open.
//
//   the records at the top   every song, each with its own picture; the current one (the one the play
//                            button plays) has a ring. Tap one to make it the current song.
//                            Hold it (or right-click, or the context-menu key): copy it, throw it away.
//   the dashed record        a new empty song (an empty one that is already there is used instead)
//   the big tiles            every part. Tap one: it goes on the end of the song, or, with a link
//                            selected, right after that link (and the new link is then the selected one,
//                            so more taps keep going from there). The same part can go in many times.
//   the row of links         the current song. Tap a link to select it, again (or tap anywhere else in
//                            the menu) to let go. Hold it: a bin appears on it that takes just that link out.
//   links under a cross      clear all links of this song. The menu stays open.
//   undo                     takes back what was done here since the menu opened, one step at a time
//   tick, outside, Escape    close
//
// Every action is live and one undo step. The first link of a song switches link play on; taking the last
// one out switches it off. With no song yet, tapping a part makes one. Order is shown by position and the
// link drawings; no numbers. There are no file buttons here: saving is in the chest (js/chain/shelf.js).

import { fillBtn, kick } from '../ui/dom.js';
import { MAX_CHAINS, MAX_CHAIN, songTile, paintTile, songColor, tuneDisc, paintDisc, tuneColor, fullHint } from './songs.js';
import { createBubble } from './bubble.js';

export function createConnector({ app, state, actions }) {
  const { store, model, art, els, audio } = app;
  let veil = null, pop = null, tunesEl = null, btnNew = null, songsEl = null, chainEl = null, btnClear = null, btnUndo = null;
  let isOpen = false, fresh = false;
  let sel = -1, selId = null;      // the selected link: its place, and the part it holds
  let edits = 0;                   // undo steps made here since the menu opened
  let firstPlay = false;           // a song got its first link: "now press play" when the menu closes

  const tuneMenu = createBubble(app, {
    label: 'This song',
    target: (id) => [...(tunesEl?.children ?? [])].find((t) => t.dataset.chain === id) ?? null,
    onOpen: (id, el) => el.style.setProperty('--sc', tuneColor(model, model.getChain(store.get(), id))),
    buttons: [
      { cls: 'tmcopy', icon: 'copySong', label: 'Copy this song', color: 'var(--sky)', tilt: -3, keep: true, run: (id, btn) => {
        if (store.get().chains.length >= MAX_CHAINS) { fullHint(app, btn, 'songs'); return; }
        tuneMenu.close();
        edit(() => actions.copyChain(id));
      } },
      { cls: 'tmdel', icon: 'trash', label: 'Throw this song away', color: 'var(--pink)', run: (id) => edit(() => actions.deleteChain(id)) },
    ],
  });
  const linkMenu = createBubble(app, {
    label: 'This link', cls: 'lbin', over: true,
    target: (i) => chainEl?.querySelectorAll('.clink:not(.cslot)')[i] ?? null,
    buttons: [{ cls: 'lmdel', icon: 'trash', label: 'Take this link out', color: 'var(--pink)', run: (i) => edit(() => actions.removeLink(i)) }],
  });

  function build() {
    veil = document.createElement('div');
    veil.className = 'cveil';
    veil.innerHTML =
      '<div class="cpop" role="dialog" aria-label="Link parts into songs"><div class="bg wob"></div>' +
      '<div class="ctop"><div class="ctunes" role="list" aria-label="Songs"></div>' +
      '<button class="btn cnew" aria-label="New song" style="--c:var(--paper);--r:-3deg"></button></div>' +
      '<div class="csongs" role="list" aria-label="Parts"></div>' +
      '<div class="cchain" role="list" aria-label="The links of this song"></div>' +
      '<div class="cbar">' +
      '<button class="btn cclear" aria-label="Clear all the links of this song" style="--c:var(--paper);--r:-2deg"></button>' +
      '<button class="btn cundo" aria-label="Undo" style="--c:var(--sky);--r:2deg"></button>' +
      '<button class="btn cdone" aria-label="Done" style="--c:var(--yel);--r:3deg"></button>' +
      '</div></div>';
    pop = veil.firstChild;
    tunesEl = pop.querySelector('.ctunes');
    btnNew = pop.querySelector('.cnew');
    songsEl = pop.querySelector('.csongs');
    chainEl = pop.querySelector('.cchain');
    btnClear = pop.querySelector('.cclear');
    btnUndo = pop.querySelector('.cundo');
    const btnDone = pop.querySelector('.cdone');
    fillBtn(art, btnNew, 'newTune');
    fillBtn(art, btnClear, 'clearLinks');
    fillBtn(art, btnUndo, 'undo');
    fillBtn(art, btnDone, 'check');

    veil.addEventListener('click', (e) => {
      if (tuneMenu.justClosed() || linkMenu.justClosed()) return;       // that tap was to put the bubble away
      if (e.target === veil) close();
      else if (!e.target.closest('button')) deselect();
    });
    btnDone.addEventListener('click', close);
    btnNew.addEventListener('click', newTune);
    btnClear.addEventListener('click', () => {
      if (!model.chainLinks(store.get()).length) { kick(btnClear, 'no', 350); return; }
      sel = -1;
      edit(() => actions.clearLinks());
      kick(chainEl, 'gone', 350);
    });
    btnUndo.addEventListener('click', () => { if (edits > 0) store.undo(); else kick(btnUndo, 'no', 350); });
    songsEl.addEventListener('click', (e) => {
      const tile = e.target.closest('.stile');
      if (tile) pick(tile);
    });
    tuneMenu.watch(tunesEl, '.tune', { key: (t) => t.dataset.chain, tap: (t) => { sel = -1; actions.selectChain(t.dataset.chain); render(); } });
    linkMenu.watch(chainEl, '.clink:not(.cslot)', { key: (l) => links().indexOf(l), tap: (l) => {
      const i = links().indexOf(l);
      if (sel === i) deselect();
      else { sel = i; selId = l.dataset.song; render(); }
    } });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen && !e.defaultPrevented) close(); });
  }
  const links = () => [...chainEl.querySelectorAll('.clink:not(.cslot)')];
  function deselect() {
    if (sel < 0) return;
    sel = -1;
    render();
  }
  // Runs one action; when it changed something it is one step the undo button here can take back.
  function edit(fn) {
    const out = fn();
    if (out) { edits++; render(); }
    return out;
  }

  function open() {
    if (!veil) build();
    isOpen = true;
    sel = -1;
    edits = 0;
    firstPlay = false;
    fresh = true;
    els.overlay.append(veil);
    render();
    fresh = false;
    tunesEl.querySelector('.cur')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    tuneMenu.close();
    linkMenu.close();
    veil.remove();
    if (firstPlay && store.get().chainOn && !audio.isPlaying()) kick(els.btnPlay, 'pulse', 2200);    // "now press play"
  }

  function newTune() {
    sel = -1;
    const p = store.get();
    const empty = p.chains.find((c) => !model.chainLinks(p, c).length);
    if (empty) {
      actions.selectChain(empty.id);
      render();
      const disc = [...tunesEl.children].find((t) => t.dataset.chain === empty.id);
      disc?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      if (disc) kick(disc, 'here', 500);
      return;
    }
    if (p.chains.length >= MAX_CHAINS) { fullHint(app, btnNew, 'songs'); return; }
    edit(() => actions.newChain());
  }

  function pick(tile) {
    const had = model.chainLinks(store.get()).length;
    if (had >= MAX_CHAIN) { fullHint(app, chainEl, 'links'); return; }
    const at = sel >= 0 ? sel + 1 : had;
    if (sel >= 0) { sel = at; selId = tile.dataset.song; }
    if (!edit(() => actions.addLink(tile.dataset.song, at))) return;
    if (!had) firstPlay = true;
    fly(tile, links()[at]);
  }

  // ---------- render ----------
  // undone: the change was an undo, so the selected link may be a different one now
  function render({ undone = false } = {}) {
    if (!isOpen) return;
    const p = store.get();
    if (!p.masterUnlocked || !p.locks.song) { close(); return; }
    if (undone) { sel = -1; edits = Math.max(0, edits - 1); }
    const chain = model.currentChain(p);

    // the songs
    const haveT = new Map([...tunesEl.children].map((t) => [t.dataset.chain, t]));
    const discs = p.chains.map((c, i) => {
      let disc = haveT.get(c.id);
      if (!disc) {
        disc = tuneDisc(app, c);
        disc.setAttribute('role', 'listitem');
        disc.setAttribute('aria-haspopup', 'menu');
        if (!fresh) kick(disc, 'born', 500);
      } else paintDisc(app, disc, c);
      const cur = c === chain, n = model.chainLinks(p, c).length;
      disc.classList.toggle('cur', cur);
      disc.classList.toggle('empty', !n);
      disc.setAttribute('aria-current', String(cur));
      disc.setAttribute('aria-label', `Song ${i + 1}${cur ? ', chosen' : ''}${n ? '' : ', empty'}. Press and hold for copy and throw away`);
      return disc;
    });
    if (discs.length !== tunesEl.children.length || discs.some((d, i) => tunesEl.children[i] !== d)) {
      tunesEl.replaceChildren(...discs);
      if (!fresh) tunesEl.querySelector('.cur')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    btnNew.classList.toggle('full', p.chains.length >= MAX_CHAINS);
    tuneMenu.el.querySelector('.tmcopy').classList.toggle('full', p.chains.length >= MAX_CHAINS);
    pop.style.setProperty('--sc', chain ? tuneColor(model, chain) : 'var(--lil)');

    // the parts
    const cur = model.currentSong(p);
    const have = new Map([...songsEl.children].map((t) => [t.dataset.song, t]));
    const inserting = sel >= 0;
    const tiles = p.songs.map((song, i) => {
      let tile = have.get(song.id);
      if (!tile) {
        tile = songTile(app, song, 'big');
        tile.setAttribute('role', 'listitem');
      } else paintTile(app, tile, song);
      tile.setAttribute('aria-label', `Part ${i + 1}${song.id === cur.id ? ', showing' : ''}: ${inserting ? 'put it after the chosen link' : 'link it on the end'}`);
      return tile;
    });
    if (tiles.length !== songsEl.children.length || tiles.some((t, i) => songsEl.children[i] !== t)) songsEl.replaceChildren(...tiles);

    // the links of the current song (links are repainted in place, so the focus stays where it is)
    const ids = model.chainLinks(p, chain);
    if (sel >= ids.length || (sel >= 0 && ids[sel] !== selId)) sel = -1;
    for (const slot of chainEl.querySelectorAll('.cslot')) slot.remove();
    while (chainEl.children.length > ids.length) chainEl.lastChild.remove();
    ids.forEach((id, i) => {
      const song = model.getSong(p, id);
      let link = chainEl.children[i];
      if (!link) {
        link = document.createElement('button');
        link.className = 'clink';
        link.setAttribute('role', 'listitem');
        link.setAttribute('aria-haspopup', 'menu');
        chainEl.append(link);
      }
      const look = `${id}|${song.color}|${song.emblem}`;
      if (link.dataset.look !== look) {
        link.dataset.look = look;
        link.dataset.song = id;
        link.style.setProperty('--c', songColor(model, song));
        link.innerHTML = art.iconSVG(song.emblem);
      }
      link.classList.toggle('now', state.playing && state.mode === 'chain' && i === state.playIdx);
      link.classList.toggle('sel', i === sel);
      link.setAttribute('aria-pressed', String(i === sel));
      link.setAttribute('aria-label', `Link ${i + 1}: part ${p.songs.indexOf(song) + 1}${i === sel ? ', chosen: tap a part to put it after this one' : ''}. Press and hold to take it out`);
    });
    if (!ids.length) chainEl.innerHTML = '<span class="clink cslot"></span>'.repeat(3);
    pop.classList.toggle('on', !!p.chainOn && ids.length > 0);
    pop.classList.toggle('picking', inserting);
    btnClear.classList.toggle('dim', !ids.length);
    btnUndo.classList.toggle('dim', edits < 1);
    tuneMenu.settle();
    linkMenu.settle();
  }

  // The picked part flies from its tile down to its new place in the song.
  function fly(tile, link) {
    kick(tile, 'tap', 300);
    if (!link) return;
    link.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (calm || !link.animate) { kick(link, 'land', 320); return; }
    const a = tile.getBoundingClientRect(), b = link.getBoundingClientRect();
    const ghost = link.cloneNode(true);
    ghost.className = 'clink cfly';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.tabIndex = -1;
    ghost.style.left = `${b.left}px`;
    ghost.style.top = `${b.top}px`;
    ghost.style.width = `${b.width}px`;
    ghost.style.height = `${b.height}px`;
    veil.append(ghost);
    const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
    const anim = ghost.animate([
      { transform: `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(1.5) rotate(-14deg)` },
      { transform: `translate(${(dx * 0.35).toFixed(1)}px,${(dy * 0.45 - 26).toFixed(1)}px) scale(1.3) rotate(10deg)`, offset: 0.6 },
      { transform: 'translate(0,0) scale(1) rotate(0deg)' },
    ], { duration: 380, easing: 'cubic-bezier(.4,0,.5,1)' });
    const land = () => { ghost.remove(); if (link.isConnected) kick(link, 'land', 320); };
    anim.onfinish = land;
    anim.oncancel = land;
  }

  return { open, close, render, isOpen: () => isOpen };
}
