// Parts, songs, and saving them (the `song` lock group, PLAN.md section 4). A part is one loop (a `song` in
// the data), a song is linked parts (a `chain` in the data): js/core/model.js.
//
//   strip.js       the one-row part strip in els.chainView: a tile per part, new part, the chest, link play, link menu
//   connector.js   the link menu (overlay): the songs, and the links of the current one, edited live
//   shelf.js       the chest (overlay), two tabs: "mine" (the one save button, what is kept, the band file)
//                  and the demos (listen, take a copy)
//   bubble.js      the long-press bubble all three use    files.js   the band-file buttons
//   songs.js       limits, new-part looks, the part tile, the song disc, the "full" picture
//
// Everything on screen here shows only while the `song` lock is open. What it sets up keeps working
// after relocking: the play button plays the current song while project.chainOn is true ("link play",
// js/ui/transport.js), and this module makes the sequencer and stage follow it from part to part.
//
// The store saves every part and song as it is made. Leaving a part that has notes stamps its tile with
// the jar so the kid can see it is safe. The chest keeps copies apart from the band (js/library).
//
// Undo: making, copying or deleting a part or a song, each change to the links, taking a demo or a kept
// thing, and loading a file are one undo step each; looking at another part, choosing another song,
// listening, or keeping something in the chest is not.

import { createStrip } from './strip.js';
import { createConnector } from './connector.js';
import { createShelf } from './shelf.js';
import { MAX_SONGS, MAX_CHAIN, MAX_CHAINS, nextLook, copyLook, songHasNotes } from './songs.js';
import { createLibrary } from '../library/index.js';

const clone = (v) => JSON.parse(JSON.stringify(v));

export function init(app) {
  const { store, bus, audio, model } = app;
  // the kid's kept parts and songs; js/core/gc.js asks it which blobs they use (main.js sweeps after every init)
  const library = app.library = createLibrary({ model, presets: app.presets });
  // playIdx: which link of the current song is sounding, or -1. After another song is chosen the old one
  // plays its part to the end (js/audio/engine.js); until then no link of the new one is the sounding one.
  let heard = { idx: -1, chain: null };
  const state = { playing: false, mode: 'song', get playIdx() { return heard.chain === store.get().currentChainId ? heard.idx : -1; } };

  const chainLive = () => state.playing && state.mode === 'chain';

  // what the play button plays now: 'chain' (the current song) or 'song' (one part, round and round)
  const want = () => { const p = store.get(); return p.chainOn && model.chainLinks(p).length ? 'chain' : 'song'; };
  // Music that is playing goes along with a change (not when a demo or a kept song is being listened to).
  // Only going from one part to a song, or back, starts it again: from song to song the sound engine
  // changes over by itself when the sounding part ends.
  function follow() {
    if (!audio.isPlaying() || app.audition?.active()) return;
    if (want() !== state.mode) audio.play(want());
  }

  const actions = {
    // Show another part. While a song is playing this means "I want this one": loop it on its own.
    selectSong(id) {
      const p = store.get();
      const from = model.currentSong(p);
      if (!model.getSong(p, id) || from.id === id) return false;
      const leave = chainLive();
      store.update((q) => { q.currentSongId = id; if (leave) q.chainOn = false; }, 'song-switch', { undo: leave });
      if (leave) audio.play('song');
      if (songHasNotes(from)) strip.stamp(from.id);
      return true;
    },

    // A fresh empty part with the next unused colour and emblem, at the speed of the one you were on.
    newSong() {
      const p = store.get();
      if (p.songs.length >= MAX_SONGS) return false;
      const from = model.currentSong(p);
      const look = nextLook(model, p);
      const leave = chainLive();
      store.update((q) => {
        const song = model.addSong(q, { ...look, tempo: from.tempo, bars: model.DEFAULT_BARS ?? 4 });
        q.currentSongId = song.id;
        if (leave) q.chainOn = false;
      }, 'song-new');
      if (leave) audio.play('song');
      if (songHasNotes(from)) strip.stamp(from.id);
      return true;
    },

    // A copy of the part, notes and their own sounds included, right after it; it becomes the one
    // showing. Returns 'full' when the band has no room.
    copySong(id) {
      const p = store.get();
      const src = model.getSong(p, id);
      if (!src) return false;
      if (p.songs.length >= MAX_SONGS) return 'full';
      const leave = chainLive();
      store.update((q) => {
        const from = model.getSong(q, id);
        const song = model.addSong(q, { ...copyLook(model, q, from), tempo: from.tempo, bars: from.bars });
        song.steps = clone(from.steps);
        q.songs.splice(q.songs.indexOf(song), 1);
        q.songs.splice(q.songs.indexOf(from) + 1, 0, song);
        q.currentSongId = song.id;
        if (leave) q.chainOn = false;
      }, 'song-copy');
      if (leave) audio.play('song');
      return true;
    },

    // Throws a part away (it leaves every song too). The only part is replaced by a fresh empty one, at
    // its speed: a clean start. One undo step either way.
    deleteSong(id) {
      const p = store.get();
      const gone = model.getSong(p, id);
      if (!gone) return false;
      if (p.songs.length > 1) {
        const done = store.update((q) => { model.removeSong(q, id); }, 'song-delete');
        follow();                            // a song with nothing left to play stops link play
        return done;
      }
      const look = nextLook(model, p);
      const done = store.update((q) => {
        const song = model.addSong(q, { ...look, tempo: gone.tempo, bars: model.DEFAULT_BARS ?? 4 });
        model.removeSong(q, id);
        q.currentSongId = song.id;
      }, 'song-delete');
      follow();
      return done;
    },

    // What the save button in the chest keeps: the current song while link play is on, else the part that
    // is showing. Not an undo step: the chest is not the band. -> as js/library keepPart and keepSong
    keepNow() {
      const p = store.get();
      return want() === 'chain' ? library.keepSong(p, p.currentChainId) : library.keepPart(p, model.currentSong(p).id);
    },

    // Link play on (the play button plays the current song) or off (it loops one part).
    setChainOn(on) {
      const changed = store.update((q) => { model.setChainOn(q, on); }, 'chain-toggle');
      if (changed) follow();
      return changed;
    },

    // ---- songs (js/chain/connector.js) ----
    // Make a song the current one, and what the play button plays (if it has links). Like looking at
    // another part, not an undo step.
    selectChain(id) {
      const changed = store.update((q) => { model.selectChain(q, id); model.setChainOn(q, true); }, 'chain-select', { undo: false });
      if (changed) follow();
      return changed;
    },
    // A new empty song; it becomes the current one.
    newChain() {
      if (store.get().chains.length >= MAX_CHAINS) return false;
      const done = store.update((q) => { model.selectChain(q, model.addChain(q).id); }, 'chain-new');
      follow();
      return done;
    },
    copyChain(id) {
      if (store.get().chains.length >= MAX_CHAINS) return false;
      const done = store.update((q) => { const c = model.copyChain(q, id); if (c) { model.selectChain(q, c.id); model.setChainOn(q, true); } }, 'chain-copy');
      follow();
      return done;
    },
    // Throws a song away; its parts stay.
    deleteChain(id) {
      const done = store.update((q) => { model.removeChain(q, id); }, 'chain-delete');
      follow();
      return done;
    },
    // Puts a part into the current song at place `at` (a song is made when there is none). The first link
    // of a song switches link play on.
    addLink(partId, at) {
      const p = store.get();
      if (!model.getSong(p, partId) || model.chainLinks(p).length >= MAX_CHAIN) return false;
      const done = store.update((q) => {
        const chain = model.currentChain(q) ?? model.addChain(q);
        const ids = model.chainLinks(q, chain), empty = !ids.length;
        ids.splice(at, 0, partId);
        model.setChainLinks(q, chain.id, ids);
        if (empty) model.setChainOn(q, true);
      }, 'chain-link');
      follow();
      return done;
    },
    removeLink(i) {
      const done = store.update((q) => {
        const ids = model.chainLinks(q);
        ids.splice(i, 1);
        model.setChainLinks(q, q.currentChainId, ids);
      }, 'chain-unlink');
      follow();
      return done;
    },
    clearLinks() {
      const done = store.update((q) => { model.setChainLinks(q, q.currentChainId, []); }, 'chain-clear');
      follow();
      return done;
    },

    openConnector: () => connector.open(),
    openShelf: (page, opts) => shelf.open(page, opts),
  };

  const ctx = { app, state, actions };
  const strip = createStrip(ctx);
  const connector = createConnector(ctx);
  const shelf = createShelf(ctx);

  const render = (opts) => { strip.render(); connector.render(opts); shelf.render(); };
  library.onChange(() => shelf.render());

  bus.on('change', (e) => {
    // undo can switch link play on or off, or empty the song, under music that is playing
    if (e?.tag === 'undo' && state.playing) follow();
    render({ undone: e?.tag === 'undo' });
  });
  bus.on('transport', (e) => {
    // a demo being listened to in the chest is not the band playing: the strip stays as it is
    state.playing = !!e?.playing && !app.audition?.active();
    state.mode = e?.mode === 'chain' ? 'chain' : 'song';
    if (!chainLive()) heard = { idx: -1, chain: null };
    render();
  });
  // The song moved on to its next part: show that part, and light its link.
  bus.on('songstart', (e) => {
    if (!chainLive() || !e) return;
    // (a start that was already on its way when another song was chosen is not one of its links)
    const p0 = store.get();
    heard = { idx: model.chainLinks(p0)[e.chainIndex] === e.songId ? e.chainIndex : -1, chain: p0.currentChainId };
    const moved = store.update((p) => { if (model.getSong(p, e.songId)) p.currentSongId = e.songId; }, 'chain-follow', { undo: false });
    if (!moved) render();
  });
  render();
}
