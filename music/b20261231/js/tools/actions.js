// Power-tool actions that more than one place can trigger (the scissors work from the sequencer and
// from the picker). Each one changes the project through the store and says what happened on the bus.

// Snip a step in two, or join a split step back together.
//   split: the second half starts as a copy of the first, so the plate now plays its sounds twice
//   join:  notes from the second half merge back into the first (no doubles, four at most)
// Emits bus 'snip' { step, did: 'split' | 'join' } so the sequencer can animate it. Returns `did` or null.
export function snip(app, step) {
  const { store, model, bus, audio } = app;
  let did = null;
  store.update((p) => { did = model.toggleSplit(model.currentSong(p), step, { copy: true }); }, 'split');
  if (!did) return null;
  bus.emit('snip', { step, did });

  // let the kid hear what the scissors did (not over a playing song)
  if (!audio.isPlaying()) {
    const song = model.currentSong(store.get());
    const notes = (model.cellOf(song, step, 0) ?? []).slice();
    const hit = () => notes.forEach((n) => audio.preview(n.inst, n.pitch, model.noteOverrides(n) ?? undefined));   // the note's own sound, effects and volume
    if (!notes.length) audio.previewPreset(did === 'split' ? 'hat-zip' : 'bubble-bloop', 0);
    else {
      hit();
      if (did === 'split') setTimeout(hit, Math.max(90, 30000 / song.tempo));
    }
  }
  return did;
}

// One more bar (up to 8) or one fewer (down to 1). Taking a bar away is a normal undo step.
// Returns the new bar count, or 0 when nothing changed.
export function changeBars(app, by) {
  const { store, model } = app;
  let bars = 0;
  store.update((p) => {
    const song = model.currentSong(p);
    if (model.setBars(song, song.bars + by)) bars = song.bars;
  }, 'bars');
  return bars;
}
