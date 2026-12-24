// The kid's own song library: songs kept on this device ("mine" on the shelf, js/chain/shelf.js).
// No DOM and no audio; storage is passed in, so node can test it (js/library/library.test.js).
//
//   const lib = createLibrary({ model, presets, storage })     storage: localStorage (the default) or a stand-in
//   lib.list()                   kept songs, newest first: [{ id, at, project }]
//   lib.get(id)
//   lib.keep(project, songId)    -> { ok, id } | { error: 'same', id } | { error: 'full' | 'no-room' | 'no-song' }
//   lib.remove(id)               -> { ok } | { error: 'no-room' | 'missing' }
//   lib.blobKeys()               Set of every blob key a kept song uses, or null when what is stored could not be read
//   lib.readable()               false when the stored library was there but could not be read
//   addKept(project, entry, deps)       adds a kept song to a project (inside store.update), see below
//   previewKept(project, entry, deps)   a throw-away copy of the project with the kept song added and open
//   readLibraryKeys(storage)            what js/core/gc.js asks at start-up (null = could not read: sweep nothing)
//
// WHAT A KEPT SONG IS. A little project of its own: the song (notes with their own presets and
// effects included) and a copy of every instrument it uses, built-ins too, with their presets, effects,
// volume, colour and the keys of their recorded voice and face photos. It lives under its own
// localStorage key, apart from the band, so deleting the song, starting a new band or reloading never
// touches it.
//
// BLOBS. A kept song points at the same voice-* and face-* blobs the band does; nothing is copied
// (blobs are never changed once stored, only deleted). js/core/gc.js, the only code that deletes
// blobs, counts these keys as used, so they stay for as long as a kept song needs them. Removing a
// kept song only takes it off the list; the start-up sweep tidies up what nothing uses any more.
// Keeping therefore stores no blob, and the one thing that can fail is writing the list: then the list
// is put back as it was and the caller shows the "no room" picture.
//
// ADDING ONE BACK follows the rules of taking a demo (js/demos): one undo step (the caller's
// store.update), and nothing that was already in the band sounds different afterwards. It goes through
// io's mergeBand (as a one-song file would): recorded voices come back as new instruments, or as the
// same one when an identical voice is still there; a built-in's sound is taken from the kept song only
// where the band's is untouched and no song that was there uses it. Where a built-in cannot be given
// the kept sound, the notes carry it themselves (per-note preset and effects), so the song still
// sounds the way it was kept.

import { mergeBand } from '../io/index.js';

export const LIBRARY_KEY = 'scraggle-band:library:v1';
export const MAX_KEPT = 48;
const FORMAT = 1;
const FX_KEYS = ['echo', 'reverb', 'crunch', 'underwater', 'wobble', 'pitch'];

const clone = (v) => JSON.parse(JSON.stringify(v));
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const sameFx = (a, b) => FX_KEYS.every((k) => (a?.[k] ?? 0) === (b?.[k] ?? 0));

function safeStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

// Every blob key one kept song uses.
export function entryKeys(entry) {
  const keys = new Set();
  for (const inst of entry?.project?.instruments ?? []) {
    if (typeof inst?.sample === 'string' && inst.sample) keys.add(inst.sample);
    for (const k of Array.isArray(inst?.faces) ? inst.faces : []) if (typeof k === 'string' && k) keys.add(k);
  }
  return keys;
}

// The kept song itself.
export const entrySong = (entry) => entry?.project?.songs?.[0] ?? null;

// A kept song from the song `songId` of `project`. Pure; returns null for an unknown song.
export function makeEntry(project, songId, { model, uid } = {}) {
  const song = model?.getSong(project, songId);
  if (!song) return null;
  const used = new Set(model.usedInstrumentIds(song));
  const s = clone(song);
  return {
    id: (uid ?? model.uid)('k'),
    at: Date.now(),
    project: {
      v: model.VERSION, songs: [s], currentSongId: s.id, chain: [], chainOn: false,
      instruments: project.instruments.filter((i) => used.has(i.id)).map(clone),
    },
  };
}

// What a kept song sounds like, ids and looks aside: two kept songs with the same fingerprint are the same song.
export function fingerprint(entry) {
  const song = entrySong(entry);
  if (!song) return '';
  const insts = new Map((entry.project.instruments ?? []).map((i) => [i.id, i]));
  const who = (id) => {
    const i = insts.get(id);
    return i ? [i.character, i.kind, i.builtin ? i.id : '', i.preset, FX_KEYS.map((k) => i.fx?.[k] ?? 0).join(''), i.gain, i.hue, i.sample, (i.faces ?? []).join('+')].join('|') : id;
  };
  return JSON.stringify([song.tempo, song.bars, song.steps.map((st) => st.cells.map((c) => c.map((n) => [who(n.inst), n.pitch, n.preset ?? '', n.fx ? FX_KEYS.map((k) => n.fx[k]).join('') : ''])))]);
}

// Reads one stored entry through the model, so nothing odd gets in. null when it is not a song.
export function cleanEntry(raw, { model, presets } = {}) {
  if (!isObj(raw) || typeof raw.id !== 'string' || !isObj(raw.project) || !Array.isArray(raw.project.songs) || !isObj(raw.project.songs[0])) return null;
  const p = model.normalizeProject({ ...raw.project, v: model.VERSION, songs: [raw.project.songs[0]], chain: [], chainOn: false }, presets ?? {});
  const song = p.songs[0];
  if (!song) return null;
  const used = new Set(model.usedInstrumentIds(song));
  return {
    id: raw.id.slice(0, 64),
    at: Number.isFinite(raw.at) ? raw.at : 0,
    project: { v: model.VERSION, songs: [song], currentSongId: song.id, chain: [], chainOn: false, instruments: p.instruments.filter((i) => used.has(i.id)) },
  };
}

function read(storage, key) {
  let text = null;
  try { text = storage?.getItem(key) ?? null; } catch { return { ok: false, entries: [] }; }
  if (text == null) return { ok: true, entries: [] };
  try {
    const raw = JSON.parse(text);
    if (!isObj(raw) || !Array.isArray(raw.entries)) return { ok: false, entries: [] };
    return { ok: true, entries: raw.entries };
  } catch { return { ok: false, entries: [] }; }
}

// For js/core/gc.js at start-up: every blob key a kept song uses, or null when the library is there
// but cannot be read (then nothing may be swept).
export function readLibraryKeys(storage = safeStorage(), key = LIBRARY_KEY) {
  const got = read(storage, key);
  if (!got.ok) return null;
  const keys = new Set();
  for (const e of got.entries) for (const k of entryKeys(e)) keys.add(k);
  return keys;
}

export function createLibrary({ model, presets, storage = safeStorage(), key = LIBRARY_KEY, max = MAX_KEPT } = {}) {
  const got = read(storage, key);
  let readable = got.ok;
  let entries = got.entries.map((e) => cleanEntry(e, { model, presets })).filter(Boolean);
  const listeners = new Set();

  function write(next) {
    try {
      storage?.setItem(key, JSON.stringify({ v: FORMAT, entries: next }));
    } catch { return false; }
    entries = next;
    readable = true;
    for (const fn of listeners) { try { fn(); } catch { /* a listener's own problem */ } }
    return true;
  }

  function keep(project, songId) {
    const made = makeEntry(project, songId, { model });
    const entry = made && cleanEntry(made, { model, presets });       // stored as it will be read back
    if (!entry) return { error: 'no-song' };
    const sig = fingerprint(entry);
    const twin = entries.find((e) => fingerprint(e) === sig);
    if (twin) return { error: 'same', id: twin.id };
    if (entries.length >= max) return { error: 'full' };
    return write([entry, ...entries]) ? { ok: true, id: entry.id } : { error: 'no-room' };
  }

  function remove(id) {
    if (!entries.some((e) => e.id === id)) return { error: 'missing' };
    return write(entries.filter((e) => e.id !== id)) ? { ok: true } : { error: 'no-room' };
  }

  function blobKeys() {
    if (!readable) return null;
    const keys = new Set();
    for (const e of entries) for (const k of entryKeys(e)) keys.add(k);
    return keys;
  }

  return {
    list: () => entries.slice(),
    get: (id) => entries.find((e) => e.id === id) ?? null,
    keep, remove, blobKeys,
    readable: () => readable,
    max,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

// ---------- putting a kept song back into a band ----------
// Adds a kept song to `project` (mutates it: call inside store.update). deps:
//   model (required), presets, maxSongs, maxVoices, open (switch to it)
//   present   Set of the entry's blob keys that are really in the blob store (default: all of them);
//             a voice or photo that is not there is left off rather than pointed at
// Returns { songId, added, reused } or { error } ('full', 'no-song', ...). Nothing changes on an error.
export function addKept(project, entry, deps = {}) {
  const { model } = deps;
  const song = entrySong(entry);
  if (!model || !song) return { error: 'no-song' };
  const src = clone(entry.project);
  const present = deps.present instanceof Set ? deps.present : entryKeys(entry);
  const res = mergeBand(project, { kind: 'song', project: src, blobs: [], songId: song.id, warnings: [] }, {
    model, presets: deps.presets, open: deps.open !== false,
    maxSongs: deps.maxSongs, maxVoices: deps.maxVoices,
    shareKeys: present,
    sameBlob: new Map([...present].map((k) => [k, k])),
    takenKeys: deps.takenKeys,
  });
  if (res.error) return res;
  const songId = res.songIds[0];
  bakeSounds(model.getSong(project, songId), src.songs[0], src.instruments, project, model);
  return { songId, added: res.added, reused: res.reused };
}

// Where a note landed on a built-in whose sound differs from the one the song was kept with, the note
// takes the kept sound as its own (unless it already has one).
function bakeSounds(dst, srcSong, srcInsts, project, model) {
  if (!dst || !srcSong) return;
  const kept = new Map(srcInsts.map((i) => [i.id, i]));
  dst.steps.forEach((step, i) => step.cells.forEach((cell, c) => {
    const from = srcSong.steps[i]?.cells?.[c] ?? [];
    for (const n of cell) {
      const home = model.getInstrument(project, n.inst);
      if (!home?.builtin) continue;
      const k = from.map((m) => kept.get(m.inst)).find((x) => x && x.builtin && x.id === home.id);
      if (!k) continue;
      if (n.preset == null && home.kind === 'synth' && typeof k.preset === 'string' && k.preset !== home.preset) n.preset = k.preset;
      if (n.fx == null && !sameFx(k.fx, home.fx)) n.fx = Object.fromEntries(FX_KEYS.map((key) => [key, k.fx?.[key] ?? 0]));
    }
  }));
}

// A throw-away copy of `project` with the kept song added and open, to listen to without changing
// anything (app.audition). Works on a full band. Returns { project, songId } or null.
export function previewKept(project, entry, deps = {}) {
  if (!project || !deps.model) return null;
  const copy = clone(project);
  const res = addKept(copy, entry, { ...deps, open: true, maxSongs: Infinity, maxVoices: Infinity });
  return res.error ? null : { project: copy, songId: res.songId };
}
