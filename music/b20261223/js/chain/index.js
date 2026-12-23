// Songs and the song chain (PLAN.md section 4, the `song` lock group).
//
//   strip.js       the one-row song strip in els.chainView: a tile per song, new song, demos, chain switch, connector button
//   connector.js   the connector view (overlay): start flag, tap songs in order, finish flag; and the file
//                  buttons: save this song, save the band, load a file (app.io, js/io/actions.js)
//   shelf.js       the demo shelf (overlay): listen to a ready-made song, take a copy
//   songs.js       limits, new-song looks, the song tile, the pips
//
// Everything on screen here shows only while the `song` lock is open. What it sets up keeps working
// after relocking: the play button plays the chain while project.chainOn is true (js/ui/transport.js),
// and this module makes the sequencer and stage follow the chain from song to song.
//
// Songs save themselves: the store keeps every song as it is made. Leaving a song that has notes
// stamps its tile with the jar so the kid can see it is safe. The file buttons are for taking a band
// to another device or keeping a copy; loading a file only ever adds to what is here.
//
// Undo: making or deleting a song, taking a demo, loading a file and every chain edit are one undo
// step each; just looking at another song, or listening to a demo, is not.

import { createStrip } from './strip.js';
import { createConnector } from './connector.js';
import { createShelf } from './shelf.js';
import { MAX_SONGS, MAX_CHAIN, nextLook, songHasNotes } from './songs.js';

export function init(app) {
  const { store, bus, audio, model } = app;
  const state = { playing: false, mode: 'song', playIdx: -1 };

  const chainLive = () => state.playing && state.mode === 'chain';

  const actions = {
    // Show another song. While a chain is playing this means "I want this one": loop it on its own.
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

    // A fresh empty song with the next unused colour and emblem, at the speed of the one you were on.
    newSong() {
      const p = store.get();
      if (p.songs.length >= MAX_SONGS) return false;
      const from = model.currentSong(p);
      const look = nextLook(model, p);
      const leave = chainLive();
      store.update((q) => {
        const song = model.addSong(q, { ...look, tempo: from.tempo });
        q.currentSongId = song.id;
        if (leave) q.chainOn = false;
      }, 'song-new');
      if (leave) audio.play('song');
      if (songHasNotes(from)) strip.stamp(from.id);
      return true;
    },

    // Never the last song. The song leaves the chain too.
    deleteSong(id) {
      if (store.get().songs.length < 2) return false;
      return store.update((q) => {
        model.removeSong(q, id);          // also takes it out of the chain, and an empty chain stops chain playback
      }, 'song-delete');
    },

    // Flip between chain playback and single-song looping without touching the chain itself.
    setChainOn(on) {
      const changed = store.update((q) => { q.chainOn = !!on && q.chain.length > 0; }, 'chain-toggle');
      if (changed && audio.isPlaying()) audio.play(store.get().chainOn ? 'chain' : 'song');
      return changed;
    },

    // Replace the chain (the connector's finish flag, or its cross with an empty list).
    setChain(ids, on) {
      const changed = store.update((q) => {
        q.chain = ids.filter((id) => model.getSong(q, id)).slice(0, MAX_CHAIN);
        q.chainOn = !!on && q.chain.length > 0;
      }, 'chain-set');
      const p = store.get();
      if (audio.isPlaying() && (changed || chainLive() !== p.chainOn)) audio.play(p.chainOn ? 'chain' : 'song');
      return changed;
    },

    openConnector: () => connector.open(),
    openShelf: () => shelf.open(),
  };

  const ctx = { app, state, actions };
  const strip = createStrip(ctx);
  const connector = createConnector(ctx);
  const shelf = createShelf(ctx);

  const render = () => { strip.render(); connector.render(); shelf.render(); };

  bus.on('change', (e) => {
    // undo can switch chain playback on or off, or empty the chain, under music that is playing
    if (e?.tag === 'undo' && state.playing) {
      const p = store.get();
      const want = p.chainOn && p.chain.length ? 'chain' : 'song';
      if (want !== state.mode) audio.play(want);
    }
    render();
  });
  bus.on('transport', (e) => {
    // a demo being listened to on the shelf is not the band playing: the strip stays as it is
    state.playing = !!e?.playing && !app.audition?.active();
    state.mode = e?.mode === 'chain' ? 'chain' : 'song';
    if (!chainLive()) state.playIdx = -1;
    render();
  });
  // The chain moved on to its next song: show that song, and light its link.
  bus.on('songstart', (e) => {
    if (!chainLive() || !e) return;
    state.playIdx = e.chainIndex;
    const moved = store.update((p) => { if (model.getSong(p, e.songId)) p.currentSongId = e.songId; }, 'chain-follow', { undo: false });
    if (!moved) render();
  });
  render();
}
