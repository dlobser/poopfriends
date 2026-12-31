// Pure functions over the PLAN.md §5 data shapes. No DOM, no storage, no audio.
// Functions that take a song or project mutate it in place (call them inside store.update()).
//
// WORDS. A PART is one loop of 1-8 bars: an entry of `project.songs` (the code and the saved data still
// call it `song`: newSong, addSong, currentSongId). A SONG is a list of parts that play one after another:
// an entry of `project.chains` (`chain` in the code). The BAND is the whole project.
import { CAST, CAST_ORDER, PALETTE, familyOf } from './cast.js';

export { CAST, CAST_ORDER, PALETTE, familyOf };

export const VERSION = 1;
export const STEPS_PER_BAR = 4;
export const MAX_NOTES = 4;
export const MAX_CELLS = 2;
export const MIN_BARS = 1;
export const MAX_BARS = 8;
export const DEFAULT_BARS = 4;                             // a new part has four bars
export const TEMPO = { min: 90, max: 320, def: 200 };      // steps per minute
export const PITCH = { min: -5, max: 7 };                  // steps on a major pentatonic ladder
export const PITCH_LADDER = { min: -4, max: 4 };           // the rungs a pitch line shows: home (0) in the middle
export const GAIN_STEPS = [0.3, 0.6, 1, 1.4, 1.8];         // the five volume positions on the instrument card
export const LOCK_KEYS = ['song', 'sound', 'grid'];
export const FX_KEYS = ['echo', 'reverb', 'crunch', 'underwater', 'wobble', 'pitch'];
export const SONG_COLORS = ['pink', 'yellow', 'mint', 'sky', 'tangerine', 'lilac'];
export const EMBLEMS = ['emblem0', 'emblem1', 'emblem2', 'emblem3', 'emblem4', 'emblem5', 'emblem6', 'emblem7'];
export const MAX_CHAINS = 8;                               // songs in a band
export const MAX_LINKS = 16;                               // links in one song
// Every song has a picture of its own, and the colour that goes with it (same place in the two lists).
export const CHAIN_EMBLEMS = ['tune0', 'tune1', 'tune2', 'tune3', 'tune4', 'tune5', 'tune6', 'tune7'];
export const CHAIN_COLORS = ['sky', 'yellow', 'pink', 'mint', 'tangerine', 'lilac', 'paper', 'purple'];
// Colour of bar card n (palette keys); bars 5-8 only exist once the grid lock has been used.
export const BAR_COLORS = ['pink', 'yellow', 'mint', 'sky', 'tangerine', 'lilac', 'paper', 'purple'];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const int = (n, fallback = 0) => (Number.isFinite(+n) ? Math.round(+n) : fallback);

let uidCount = 0;
export function uid(prefix = '') {
  uidCount = (uidCount + 1) % 1296;
  return prefix + Date.now().toString(36) + uidCount.toString(36).padStart(2, '0') +
    Math.floor(Math.random() * 1679616).toString(36).padStart(4, '0');
}

// ---------- effects ----------
export function defaultFx() {
  return { echo: 0, reverb: 0, crunch: 0, underwater: 0, wobble: 0, pitch: 0 };
}
export function cleanFx(fx) {
  const out = defaultFx();
  if (fx && typeof fx === 'object') {
    for (const k of FX_KEYS) out[k] = k === 'pitch' ? clamp(int(fx[k]), -2, 2) : clamp(int(fx[k]), 0, 2);
  }
  return out;
}
// Sets one effect on an fx object (an instrument's or project.masterFx). Levels are 0..2, pitch is -2..+2.
export function setFx(fx, key, value) {
  if (!fx || !FX_KEYS.includes(key)) return false;
  const next = key === 'pitch' ? clamp(int(value), -2, 2) : clamp(int(value), 0, 2);
  if (fx[key] === next) return false;
  fx[key] = next;
  return true;
}
// Steps a level effect round: off -> a little -> a lot -> off. Returns the new level (pitch is left alone).
export function cycleFx(fx, key) {
  if (!fx || !FX_KEYS.includes(key) || key === 'pitch') return fx?.[key] ?? 0;
  fx[key] = (clamp(int(fx[key]), 0, 2) + 1) % 3;
  return fx[key];
}
// True when any effect is switched on.
export function fxActive(fx) {
  return !!fx && FX_KEYS.some((k) => int(fx[k]) !== 0);
}
export function sameFx(a, b) {
  const x = cleanFx(a), y = cleanFx(b);
  return FX_KEYS.every((k) => x[k] === y[k]);
}

// ---------- steps and cells ----------
export const emptyStep = () => ({ cells: [[]] });

export function stepsOf(song) {            // number of steps in the part
  return song.bars * STEPS_PER_BAR;
}
export function barOf(step) {
  return Math.floor(step / STEPS_PER_BAR);
}
export function cellOf(song, step, cell = 0) {   // the live notes array, or null if out of range
  return song.steps[step]?.cells[cell] ?? null;
}
export function isSplit(song, step) {
  return (song.steps[step]?.cells.length ?? 1) > 1;
}
export function hasNote(song, step, cell, instId) {
  return !!cellOf(song, step, cell)?.some((n) => n.inst === instId);
}
// `from`: a note whose per-note settings (preset, fx, gain) the new note takes over (a note being moved).
export function addNote(song, step, cell, instId, pitch = 0, from = null) {
  const notes = cellOf(song, step, cell);
  if (!notes || notes.length >= MAX_NOTES || notes.some((n) => n.inst === instId)) return false;
  const note = { inst: instId, pitch: clamp(int(pitch), PITCH.min, PITCH.max) };
  if (from) copyOverrides(from, note);
  notes.push(note);
  return true;
}
// A separate copy of a note, its per-note settings included.
export function cloneNote(n) {
  const out = { inst: n.inst, pitch: n.pitch };
  copyOverrides(n, out);
  return out;
}
function copyOverrides(from, to) {
  if (typeof from.preset === 'string') to.preset = from.preset;
  if (from.fx && typeof from.fx === 'object') to.fx = cleanFx(from.fx);
  if (Number.isFinite(from.gain)) to.gain = clamp(from.gain, 0, 2);
}
export function removeNote(song, step, cell, instId) {
  const notes = cellOf(song, step, cell);
  if (!notes) return false;
  const i = notes.findIndex((n) => n.inst === instId);
  if (i < 0) return false;
  notes.splice(i, 1);
  return true;
}
// Adds the note if absent (max 4 per cell), removes it if present. Returns whether anything changed.
export function toggleNote(song, step, cell, instId) {
  return hasNote(song, step, cell, instId)
    ? removeNote(song, step, cell, instId)
    : addNote(song, step, cell, instId);
}
export function noteOf(song, step, cell, instId) {      // the live note, or null
  return cellOf(song, step, cell)?.find((n) => n.inst === instId) ?? null;
}
export function setNotePitch(song, step, cell, instId, pitch) {
  const note = cellOf(song, step, cell)?.find((n) => n.inst === instId);
  const next = clamp(int(pitch), PITCH.min, PITCH.max);
  if (!note || note.pitch === next) return false;
  note.pitch = next;
  return true;
}
export function clearCell(song, step, cell = 0) {
  const notes = cellOf(song, step, cell);
  if (!notes || !notes.length) return false;
  notes.length = 0;
  return true;
}
// ---------- per-note settings ----------
// A note may carry its own sound variation (`preset`, synth instruments only), its own effects
// (`fx`, a whole fx object) and its own volume (`gain`, 0..2). When present they replace the instrument's for that one note. A setting
// that comes out the same as the instrument's is dropped, so a note is only "tweaked" when it differs.
export function noteIsTweaked(note) {
  return !!note && (typeof note.preset === 'string' || (!!note.fx && typeof note.fx === 'object') || Number.isFinite(note.gain));
}
export function effectivePreset(note, inst) {
  return (inst?.kind === 'synth' && typeof note?.preset === 'string' ? note.preset : null) ?? inst?.preset ?? null;
}
export function effectiveFx(note, inst) {
  return note?.fx && typeof note.fx === 'object' ? note.fx : inst?.fx ?? defaultFx();
}
// The volume a note plays at: its own instead of the instrument's (they are not multiplied).
export function effectiveGain(note, inst) {
  return Number.isFinite(note?.gain) ? note.gain : Number.isFinite(inst?.gain) ? inst.gain : 1;
}
// What an audition of the note needs besides its pitch: { preset, fx, gain } of its own, or null.
export function noteOverrides(note) {
  if (!noteIsTweaked(note)) return null;
  const out = {};
  if (typeof note.preset === 'string') out.preset = note.preset;
  if (note.fx) out.fx = { ...note.fx };
  if (Number.isFinite(note.gain)) out.gain = note.gain;
  return out;
}
// presetId null (or the instrument's own) goes back to the instrument's variation.
export function setNotePreset(song, step, cell, instId, presetId, inst = null) {
  const note = noteOf(song, step, cell, instId);
  if (!note) return false;
  if (inst && inst.kind !== 'synth') presetId = null;
  if (presetId != null && typeof presetId !== 'string') return false;
  if (presetId == null || (inst && presetId === inst.preset)) {
    if (note.preset === undefined) return false;
    delete note.preset;
    return true;
  }
  if (note.preset === presetId) return false;
  note.preset = presetId;
  return true;
}
// fx null (or the same as the instrument's) goes back to the instrument's effects.
export function setNoteFx(song, step, cell, instId, fx, inst = null) {
  const note = noteOf(song, step, cell, instId);
  if (!note) return false;
  if (!fx || (inst && sameFx(fx, inst.fx))) {
    if (note.fx === undefined) return false;
    delete note.fx;
    return true;
  }
  const next = cleanFx(fx);
  if (note.fx && sameFx(note.fx, next)) return false;
  note.fx = next;
  return true;
}
// Steps one effect of one note round (off -> a little -> a lot), starting from what the note plays now.
export function cycleNoteFx(song, step, cell, instId, key, inst = null) {
  const note = noteOf(song, step, cell, instId);
  if (!note || !FX_KEYS.includes(key) || key === 'pitch') return false;
  const fx = cleanFx(effectiveFx(note, inst));
  cycleFx(fx, key);
  return setNoteFx(song, step, cell, instId, fx, inst);
}
// gain null (or the same as the instrument's) goes back to the instrument's volume.
export function setNoteGain(song, step, cell, instId, gain, inst = null) {
  const note = noteOf(song, step, cell, instId);
  if (!note) return false;
  const next = Number.isFinite(gain) ? clamp(gain, 0, 2) : null;
  if (next === null || (inst && next === effectiveGain(null, inst))) {
    if (note.gain === undefined) return false;
    delete note.gain;
    return true;
  }
  if (note.gain === next) return false;
  note.gain = next;
  return true;
}
export function clearNoteOverrides(song, step, cell, instId) {
  const note = noteOf(song, step, cell, instId);
  if (!noteIsTweaked(note)) return false;
  delete note.preset;
  delete note.fx;
  delete note.gain;
  return true;
}

// Splits a step in two. The second half starts empty, or with opts.copy as a copy of the first half
// (so a snipped plate plays its sounds twice, and joining it again gives back exactly what was there).
export function splitStep(song, step, opts = {}) {
  const s = song.steps[step];
  if (!s || s.cells.length >= MAX_CELLS) return false;
  s.cells.push(opts.copy ? s.cells[0].map(cloneNote) : []);
  return true;
}
// Joins a split step back into one cell; notes from the second half are kept while there is room.
export function joinStep(song, step) {
  const s = song.steps[step];
  if (!s || s.cells.length < 2) return false;
  const [first, ...rest] = s.cells;
  for (const cell of rest) {
    for (const n of cell) {
      if (first.length < MAX_NOTES && !first.some((m) => m.inst === n.inst)) first.push(n);
    }
  }
  s.cells = [first];
  return true;
}
// Splits a whole step, joins a split one. Returns 'split', 'join' or null when nothing changed.
export function toggleSplit(song, step, opts = {}) {
  if (isSplit(song, step)) return joinStep(song, step) ? 'join' : null;
  return splitStep(song, step, opts) ? 'split' : null;
}
export function barHasNotes(song, bar) {
  return song.steps.slice(bar * STEPS_PER_BAR, (bar + 1) * STEPS_PER_BAR).some((s) => s.cells.some((c) => c.length > 0));
}
// 1-8 bars. Notes in the bars that remain are untouched.
export function setBars(song, n) {
  const bars = clamp(int(n, song.bars), MIN_BARS, MAX_BARS);
  if (bars === song.bars && song.steps.length === bars * STEPS_PER_BAR) return false;
  song.bars = bars;
  song.steps.length = Math.min(song.steps.length, bars * STEPS_PER_BAR);
  while (song.steps.length < bars * STEPS_PER_BAR) song.steps.push(emptyStep());
  return true;
}
export function setTempo(song, tempo) {
  const t = clamp(int(tempo, TEMPO.def), TEMPO.min, TEMPO.max);
  if (t === song.tempo) return false;
  song.tempo = t;
  return true;
}
// Instrument ids that sound anywhere in the part, in order of first appearance.
export function usedInstrumentIds(song) {
  const seen = new Set();
  for (const s of song.steps) for (const cell of s.cells) for (const n of cell) seen.add(n.inst);
  return [...seen];
}

// ---------- parts (`songs` in the data) ----------
export function newSong(partial = {}) {
  const bars = clamp(int(partial.bars, DEFAULT_BARS), MIN_BARS, MAX_BARS);
  const song = {
    id: partial.id ?? uid('s'),
    color: partial.color ?? SONG_COLORS[0],
    emblem: partial.emblem ?? EMBLEMS[0],
    tempo: clamp(int(partial.tempo, TEMPO.def), TEMPO.min, TEMPO.max),
    bars,
    steps: [],
  };
  const src = Array.isArray(partial.steps) ? partial.steps : [];
  for (let i = 0; i < bars * STEPS_PER_BAR; i++) song.steps.push(cleanStep(src[i]));
  return song;
}
function cleanStep(step) {
  const cells = Array.isArray(step?.cells) && step.cells.length ? step.cells.slice(0, MAX_CELLS) : [[]];
  return {
    cells: cells.map((cell) => {
      const out = [];
      for (const n of Array.isArray(cell) ? cell : []) {
        if (!n || typeof n.inst !== 'string' || out.length >= MAX_NOTES) continue;
        if (out.some((m) => m.inst === n.inst)) continue;
        const note = { inst: n.inst, pitch: clamp(int(n.pitch), PITCH.min, PITCH.max) };
        if (typeof n.preset === 'string' && n.preset) note.preset = n.preset;
        if (n.fx && typeof n.fx === 'object' && !Array.isArray(n.fx)) note.fx = cleanFx(n.fx);
        if (Number.isFinite(n.gain)) note.gain = clamp(n.gain, 0, 2);
        out.push(note);
      }
      return out;
    }),
  };
}
export function getSong(p, id) {
  return p.songs.find((s) => s.id === id) ?? null;
}
export function currentSong(p) {
  return getSong(p, p.currentSongId) ?? p.songs[0];
}
// Adds a part with the next unused colour and emblem. Does not switch to it.
export function addSong(p, partial = {}) {
  const n = p.songs.length;
  const song = newSong({
    color: SONG_COLORS[n % SONG_COLORS.length],
    emblem: EMBLEMS[n % EMBLEMS.length],
    ...partial,
  });
  p.songs.push(song);
  return song;
}
// Removes a part (never the last one), and takes it out of every song (when that empties the current song, link play goes off).
export function removeSong(p, id) {
  if (p.songs.length < 2) return false;
  const i = p.songs.findIndex((s) => s.id === id);
  if (i < 0) return false;
  p.songs.splice(i, 1);
  for (const chain of chainsOf(p)) chain.links = chain.links.filter((sid) => sid !== id);
  settleChains(p);
  if (p.currentSongId === id) p.currentSongId = p.songs[Math.max(0, i - 1)].id;
  return true;
}

// ---------- songs (`chains` in the data) ----------
// chain = { id, emblem, links: [part id, ...] }. Parts are shared: any part may be in any song, as often
// as you like. While there are songs one of them is always the current one, and link play (`chainOn`) is
// only ever on while the current song has a link to play.
const chainsOf = (p) => (Array.isArray(p?.chains) ? p.chains : []);
export function getChain(p, id) {
  return chainsOf(p).find((c) => c.id === id) ?? null;
}
export function currentChain(p) {
  return getChain(p, p?.currentChainId);
}
// The part ids a song plays, in order (the current song when none is given); parts that are gone are left out.
export function chainLinks(p, chain = currentChain(p)) {
  return (chain?.links ?? []).filter((id) => p.songs.some((s) => s.id === id));
}
export const chainColor = (chain) => CHAIN_COLORS[Math.max(0, CHAIN_EMBLEMS.indexOf(chain?.emblem))];
function settleChains(p) {
  if (!currentChain(p)) p.currentChainId = chainsOf(p)[0]?.id ?? null;
  p.chainOn = p.chainOn === true && chainLinks(p).length > 0;
}
const cleanLinks = (p, ids) => (Array.isArray(ids) ? ids : []).filter((id) => p.songs.some((s) => s.id === id)).slice(0, MAX_LINKS);
// Adds a song. It gets a picture no other song has. Does not switch to it (unless it is the only one).
// Returns the song, or null when there are MAX_CHAINS already (opts.max: another limit).
export function addChain(p, partial = {}, { max = MAX_CHAINS, at = p.chains.length } = {}) {
  if (p.chains.length >= max) return null;
  const free = (e) => CHAIN_EMBLEMS.includes(e) && !p.chains.some((c) => c.emblem === e);
  const chain = {
    id: typeof partial.id === 'string' && partial.id && !getChain(p, partial.id) ? partial.id : uid('c'),
    emblem: free(partial.emblem) ? partial.emblem : CHAIN_EMBLEMS.find(free) ?? CHAIN_EMBLEMS[p.chains.length % CHAIN_EMBLEMS.length],
    links: cleanLinks(p, partial.links),
  };
  p.chains.splice(at, 0, chain);
  settleChains(p);
  return chain;
}
// Removes a song; its parts stay. The song before it becomes the current one if it was that.
export function removeChain(p, id) {
  const i = p.chains.findIndex((c) => c.id === id);
  if (i < 0) return false;
  p.chains.splice(i, 1);
  if (p.currentChainId === id) p.currentChainId = p.chains[Math.max(0, i - 1)]?.id ?? null;
  settleChains(p);
  return true;
}
// A copy of a song, right after it, linking the same parts. Returns it, or null (no such song, or no room).
export function copyChain(p, id) {
  const i = p.chains.findIndex((c) => c.id === id);
  return i < 0 ? null : addChain(p, { links: p.chains[i].links }, { at: i + 1 });
}
// Gives a song this list of links (unknown parts are left out, at most MAX_LINKS). Returns whether it changed.
export function setChainLinks(p, id, ids) {
  const chain = getChain(p, id);
  if (!chain) return false;
  const next = cleanLinks(p, ids);
  if (next.length === chain.links.length && next.every((x, i) => x === chain.links[i])) return false;
  chain.links = next;
  settleChains(p);
  return true;
}
// Makes a song the current one. Link play stays on only if it has links.
export function selectChain(p, id) {
  if (!getChain(p, id) || p.currentChainId === id) return false;
  p.currentChainId = id;
  settleChains(p);
  return true;
}
// Switches link play. Returns whether it is on.
export function setChainOn(p, on) {
  p.chainOn = !!on;
  settleChains(p);
  return p.chainOn;
}

// ---------- instruments ----------
export function newInstrument(partial = {}) {
  return {
    id: partial.id ?? uid('i'),
    character: partial.character ?? 'cat',
    kind: partial.kind === 'sample' ? 'sample' : 'synth',
    preset: partial.preset ?? null,
    sample: partial.sample ?? null,
    faces: Array.isArray(partial.faces) ? partial.faces.slice() : [],
    hue: Number.isFinite(partial.hue) ? ((Math.round(partial.hue) % 360) + 360) % 360 : null,
    fx: cleanFx(partial.fx),
    gain: Number.isFinite(partial.gain) ? clamp(partial.gain, 0, 2) : 1,
    builtin: !!partial.builtin,
  };
}
export function getInstrument(p, id) {
  return p.instruments.find((i) => i.id === id) ?? null;
}
// Volume, 0..2 (1 is normal).
export function setGain(inst, gain) {
  const g = Number.isFinite(+gain) ? clamp(+gain, 0, 2) : 1;
  if (!inst || inst.gain === g) return false;
  inst.gain = g;
  return true;
}
// Which of the GAIN_STEPS the volume of an instrument (or of anything with a `gain`) is nearest to.
export function gainStep(inst) {
  const g = Number.isFinite(inst?.gain) ? inst.gain : 1;
  let best = 0;
  GAIN_STEPS.forEach((v, i) => { if (Math.abs(v - g) < Math.abs(GAIN_STEPS[best] - g)) best = i; });
  return best;
}
// Picks a sound variation for a synth instrument (the caller passes a preset id the audio module knows).
export function setPreset(inst, presetId) {
  if (!inst || inst.kind !== 'synth' || typeof presetId !== 'string' || inst.preset === presetId) return false;
  inst.preset = presetId;
  return true;
}
// True when the instrument no longer sounds or is drawn the way it was made (for the tweak badge).
export function isTweaked(inst) {
  return !!inst && (fxActive(inst.fx) || (Number.isFinite(inst.gain) && inst.gain !== 1));
}
export function addInstrument(p, partial = {}) {
  const inst = newInstrument(partial);
  p.instruments.push(inst);
  return inst;
}
// Removes the instrument and strips its notes from every part. Returns the removed instrument or null.
export function removeInstrument(p, id) {
  const i = p.instruments.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const [gone] = p.instruments.splice(i, 1);
  for (const song of p.songs) {
    for (const s of song.steps) {
      s.cells = s.cells.map((cell) => cell.filter((n) => n.inst !== id));
    }
  }
  return gone;
}
// Instruments used by the part, in library order (stable left-to-right order for the stage).
export function usedInstruments(p, song = currentSong(p)) {
  const used = new Set(usedInstrumentIds(song));
  return p.instruments.filter((i) => used.has(i.id));
}
export const builtinId = (characterId) => `i-${characterId}`;
// A recorded voice: decided by kind, never by the character it wears.
export const isVoice = (inst) => !!inst && inst.builtin === false && inst.kind === 'sample';
// A photo animal: not built in and not a recording (the studio made it from a first photo; it sounds like the built-in cat).
export const isPhotoAnimal = (inst) => !!inst && inst.builtin === false && inst.kind !== 'sample';

// `count` hues, each as far round the colour wheel as possible from the hues the kid's own animals
// (everything not built in) already have. `first`, when given, is the first one.
export function pickHues(p, count = 1, first = null, rnd = Math.random) {
  const used = p.instruments.filter((i) => !i.builtin && i.hue != null).map((i) => i.hue);
  const out = [];
  if (first != null && count > 0) { out.push(first); used.push(first); }
  while (out.length < count) {
    let best = [], bestGap = -1;
    for (let h = 0; h < 360; h += 20) {
      let gap = 180;
      for (const u of used) { const d = Math.abs(u - h) % 360; gap = Math.min(gap, d, 360 - d); }
      if (gap > bestGap) { bestGap = gap; best = [h]; } else if (gap === bestGap) best.push(h);
    }
    const hue = best[Math.floor(rnd() * best.length)];
    out.push(hue);
    used.push(hue);
  }
  return out;
}

// ---------- project ----------
// opts.presetFor(characterId) -> preset id for a built-in (main.js wires this to the audio module).
export function newProject(opts = {}) {
  const instruments = CAST_ORDER.map((ch) => newInstrument({
    id: builtinId(ch), character: ch, kind: 'synth', builtin: true,
    preset: opts.presetFor?.(ch) ?? null,
  }));
  const song = demoSong();
  return {
    v: VERSION,
    songs: [song],
    currentSongId: song.id,
    chains: [],
    currentChainId: null,
    chainOn: false,
    instruments,
    masterFx: defaultFx(),
    masterUnlocked: false,
    locks: { song: false, sound: false, grid: false },
    backdrop: 'forest',
  };
}

// A sparse starter beat: plenty of empty plates left for the kid to fill.
function demoSong() {
  const song = newSong({ color: SONG_COLORS[0], emblem: EMBLEMS[0] });
  const put = (step, ch, pitch = 0) => addNote(song, step, 0, builtinId(ch), pitch);
  [0, 4, 8, 12].forEach((s) => put(s, 'trike'));
  [2, 6, 10, 14].forEach((s) => put(s, 'fox'));
  put(0, 'bear', 0); put(8, 'bear', -2);
  put(3, 'frog', 2); put(5, 'frog', 0); put(11, 'frog', 4);
  put(13, 'hedgehog'); put(14, 'owl', 2);
  return song;
}

// A note's own preset must be a synth instrument's, of that instrument's family (opts.presetFamily(id)
// when given, else the family is the first part of the id, as in 'kick-boom'), and known to the audio
// module (opts.isPreset). Its own fx must be an object, its own gain a number (cleanStep has already put
// them in range); either is dropped when it is the same as the instrument's.
// The family is the instrument's preset's (a photo animal sounds like the cat whatever it wears).
const famOfPreset = (id, opts) => (opts.presetFamily ? opts.presetFamily(id) : String(id).split('-')[0]);
function keepValidOverrides(n, inst, opts) {
  if (n.preset !== undefined) {
    const fam = (typeof inst?.preset === 'string' ? famOfPreset(inst.preset, opts) : null) ?? familyOf(inst?.character);
    const presetFam = typeof n.preset === 'string' ? famOfPreset(n.preset, opts) : null;
    const ok = inst?.kind === 'synth' && typeof n.preset === 'string' && presetFam === fam &&
      (!opts.isPreset || opts.isPreset(n.preset)) && n.preset !== inst.preset;
    if (!ok) delete n.preset;
  }
  if (n.fx !== undefined && (!n.fx || typeof n.fx !== 'object' || (inst && sameFx(n.fx, inst.fx)))) delete n.fx;
  if (n.gain !== undefined && inst && n.gain === inst.gain) delete n.gain;
}

// Makes any stored value safe to use: fills gaps, drops junk, keeps what is valid.
// opts.presetFor(characterId) and opts.isPreset(presetId) come from the audio module (both optional).
export function normalizeProject(raw, opts = {}) {
  if (!raw || typeof raw !== 'object' || raw.v !== VERSION) return newProject(opts);
  const p = newProject(opts);

  // instruments: keep stored ones, make sure every cast member still has its built-in
  const stored = Array.isArray(raw.instruments) ? raw.instruments : [];
  const byId = new Map();
  for (const r of stored) {
    if (!r || typeof r.id !== 'string' || !CAST[r.character] || byId.has(r.id)) continue;
    byId.set(r.id, newInstrument(r));
  }
  const instruments = [];
  for (const fresh of p.instruments) {
    instruments.push(byId.get(fresh.id) ?? fresh);
    byId.delete(fresh.id);
  }
  instruments.push(...byId.values());
  for (const inst of instruments) {
    if (inst.kind === 'sample' && !inst.sample) inst.kind = 'synth';
    const bad = inst.preset == null || (opts.isPreset && !opts.isPreset(inst.preset));
    // a built-in sounds like its character; anything else (a recorded voice, a photo animal) is a cat at heart
    if (bad) inst.preset = opts.presetFor?.(inst.builtin ? inst.character : 'cat') ?? null;
  }
  // Built-ins never wear photos. A project from before photo animals may have photos on the built-in
  // cat: they move to a photo animal of their own that sounds exactly like that cat did, its notes go
  // with it, and the built-in cat is plain again.
  const moved = new Map();
  instruments.forEach((inst, i) => {
    if (!inst.builtin || !inst.faces.length) return;
    const photo = newInstrument({ ...inst, id: uid('i'), builtin: false });
    instruments.splice(i, 1, newInstrument({ id: inst.id, character: inst.character, kind: 'synth', builtin: true, preset: opts.presetFor?.(inst.character) ?? inst.preset }));
    instruments.push(photo);
    moved.set(inst.id, photo.id);
  });
  p.instruments = instruments;
  const known = new Set(instruments.map((i) => i.id));
  const instById = new Map(instruments.map((i) => [i.id, i]));

  // parts
  const songs = [];
  const ids = new Set();
  for (const r of Array.isArray(raw.songs) ? raw.songs : []) {
    if (!r || typeof r !== 'object') continue;
    const song = newSong(r);
    if (ids.has(song.id)) song.id = uid('s');
    ids.add(song.id);
    for (const s of song.steps) {
      for (const cell of s.cells) for (const n of cell) if (moved.has(n.inst)) n.inst = moved.get(n.inst);
      s.cells = s.cells.map((cell) => cell.filter((n) => known.has(n.inst)));
      for (const cell of s.cells) for (const n of cell) keepValidOverrides(n, instById.get(n.inst), opts);
    }
    songs.push(song);
  }
  if (songs.length) p.songs = songs;
  p.currentSongId = p.songs.some((s) => s.id === raw.currentSongId) ? raw.currentSongId : p.songs[0].id;
  // songs. A project from before there could be several has one list of links, `chain`: it becomes one song.
  const rawChains = Array.isArray(raw.chains) ? raw.chains : Array.isArray(raw.chain) ? [{ links: raw.chain }] : [];
  for (const c of rawChains) {
    if (!c || typeof c !== 'object' || !Array.isArray(c.links)) continue;
    if (!Array.isArray(raw.chains) && !cleanLinks(p, c.links).length) continue;      // an old chain of parts that are gone is no song
    addChain(p, c);
  }
  if (getChain(p, raw.currentChainId)) p.currentChainId = raw.currentChainId;
  setChainOn(p, raw.chainOn === true);

  p.masterFx = cleanFx(raw.masterFx);
  p.masterUnlocked = !!raw.masterUnlocked;
  for (const k of LOCK_KEYS) p.locks[k] = !!raw.locks?.[k];
  if (typeof raw.backdrop === 'string' && raw.backdrop) p.backdrop = raw.backdrop;
  return p;
}
