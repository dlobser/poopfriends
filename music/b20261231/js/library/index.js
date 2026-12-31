// What the kid has saved on this device ("mine" in the chest, js/chain/shelf.js): parts and whole songs.
// (A part is one loop, `song` in the data; a song is linked parts, `chain` in the data: js/core/model.js.)
// No DOM and no audio; storage is passed in, so node can test it (js/library/library.test.js).
//
//   const lib = createLibrary({ model, presets, storage })     storage: localStorage (the default) or a stand-in
//   lib.list()                   what is kept, newest first: [{ id, at, kind: 'part' | 'song', project }]
//   lib.get(id)
//   lib.keepPart(project, partId), lib.keepSong(project, chainId)
//                                -> { ok, id } | { error: 'same', id } | { error: 'full' | 'no-room' | 'no-song' }
//   lib.remove(id)               -> { ok } | { error: 'no-room' | 'missing' }
//   lib.blobKeys()               Set of every blob key a kept entry uses, or null when what is stored could not be read
//   lib.readable()               false when the stored library was there but could not be read
//   addKept(project, entry, deps)       adds a kept part or song to a project (inside store.update), see below
//   previewKept(project, entry, deps)   a throw-away copy of the project with it added and open
//   readLibraryKeys(storage)            what js/core/gc.js asks at start-up (null = could not read: sweep nothing)
//
// WHAT IS KEPT. A little project of its own: the part, or the song's parts and the song (`chains`, one
// entry), notes with their own presets, effects and volumes included, and a copy of every instrument they use,
// built-ins too, with their presets, effects, volume, colour and the keys of their recorded voice and face
// photos. It lives under its own localStorage key, apart from the band, so deleting things, starting a new
// band or reloading never touches it. An entry saved before songs could be kept has no `kind`: it is a part.
//
// BLOBS. A kept entry points at the same voice-* and face-* blobs the band does; nothing is copied
// (blobs are never changed once stored, only deleted). js/core/gc.js, the only code that deletes
// blobs, counts these keys as used, so they stay for as long as a kept entry needs them. Removing
// one only takes it off the list; the start-up sweep tidies up what nothing uses any more.
// Keeping therefore stores no blob, and the one thing that can fail is writing the list: then the list
// is put back as it was and the caller shows the "no room" picture.
//
// ADDING ONE BACK follows the rules of taking a demo (js/demos): one undo step (the caller's
// store.update), and nothing that was already in the band sounds different afterwards. It goes through
// io's mergeBand (as a one-song file would): recorded voices come back as new instruments, or as the
// same one when an identical voice is still there; a built-in's sound is taken from the kept entry only
// where the band's is untouched and no part that was there uses it. Where a built-in cannot be given
// the kept sound, the notes carry it themselves (per-note preset, effects and volume), so it still
// sounds the way it was kept.

import { mergeBand, LIMITS } from '../io/index.js';

export const LIBRARY_KEY = 'scraggle-band:library:v1';
export const MAX_KEPT = 48;
const FORMAT = 1;
const FX_KEYS = ['echo', 'reverb', 'crunch', 'underwater', 'wobble', 'pitch'];

const clone = (v) => JSON.parse(JSON.stringify(v));
const list = (v) => (Array.isArray(v) ? v : []);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const sameFx = (a, b) => FX_KEYS.every((k) => (a?.[k] ?? 0) === (b?.[k] ?? 0));

function safeStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

// Every blob key one entry uses.
export function entryKeys(entry) {
  const keys = new Set();
  for (const inst of entry?.project?.instruments ?? []) {
    if (typeof inst?.sample === 'string' && inst.sample) keys.add(inst.sample);
    for (const k of Array.isArray(inst?.faces) ? inst.faces : []) if (typeof k === 'string' && k) keys.add(k);
  }
  return keys;
}

// The kept part (for a song: its first part), and the part ids a kept song links, in order ([] for a part).
export const entryPart = (entry) => entry?.project?.songs?.[0] ?? null;
export const entryLinks = (entry) => (entry?.kind === 'song' ? entry.project?.chains?.[0]?.links ?? [] : []);
export const entryParts = (entry) => entry?.project?.songs ?? [];

function entryOf(project, songs, chain, { model, uid }) {
  if (!songs.length) return null;
  const used = new Set(songs.flatMap((s) => model.usedInstrumentIds(s)));
  return {
    id: (uid ?? model.uid)('k'),
    at: Date.now(),
    kind: chain ? 'song' : 'part',
    project: {
      v: model.VERSION, songs: songs.map(clone), currentSongId: songs[0].id,
      chains: chain ? [clone(chain)] : [], currentChainId: chain?.id ?? null, chainOn: !!chain,
      instruments: project.instruments.filter((i) => used.has(i.id)).map(clone),
    },
  };
}
// An entry from one part of `project`. Pure; returns null for an unknown part.
export function makeEntry(project, partId, { model, uid } = {}) {
  const part = model?.getSong(project, partId);
  return part ? entryOf(project, [part], null, { model, uid }) : null;
}
// An entry from one song of `project`: its links and each part it uses, once, in the order they first
// play. Null for an unknown song or one with nothing linked.
export function makeSongEntry(project, chainId, { model, uid } = {}) {
  const chain = model?.getChain(project, chainId);
  const links = chain ? model.chainLinks(project, chain) : [];
  return entryOf(project, [...new Set(links)].map((id) => model.getSong(project, id)), chain && { ...chain, links }, { model, uid });
}

// What an entry sounds like, ids and looks aside: two entries with the same fingerprint are the same.
export function fingerprint(entry) {
  const songs = entryParts(entry);
  if (!songs.length) return '';
  const insts = new Map((entry.project.instruments ?? []).map((i) => [i.id, i]));
  const who = (id) => {
    const i = insts.get(id);
    return i ? [i.character, i.kind, i.builtin ? i.id : '', i.preset, FX_KEYS.map((k) => i.fx?.[k] ?? 0).join(''), i.gain, i.hue, i.sample, (i.faces ?? []).join('+')].join('|') : id;
  };
  const one = (song) => [song.tempo, song.bars, song.steps.map((st) => st.cells.map((c) => c.map((n) => [who(n.inst), n.pitch, n.preset ?? '', n.fx ? FX_KEYS.map((k) => n.fx[k]).join('') : '', ...(n.gain == null ? [] : [n.gain])])))];
  return JSON.stringify(entry.kind === 'song' ? [songs.map(one), entryLinks(entry).map((id) => songs.findIndex((s) => s.id === id))] : one(songs[0]));
}

// Reads one stored entry through the model, so nothing odd gets in. null when it is not a part or a song.
export function cleanEntry(raw, { model, presets } = {}) {
  if (!isObj(raw) || typeof raw.id !== 'string' || !isObj(raw.project) || !Array.isArray(raw.project.songs) || !isObj(raw.project.songs[0])) return null;
  const wantSong = raw.kind === 'song';
  const songs = wantSong ? raw.project.songs.slice(0, model.MAX_LINKS) : [raw.project.songs[0]];
  const p = model.normalizeProject({ ...raw.project, v: model.VERSION, songs, chain: undefined, chains: wantSong ? list(raw.project.chains).slice(0, 1) : [] }, presets ?? {});
  const chain = wantSong ? model.currentChain(p) : null;
  const made = chain ? makeSongEntry(p, chain.id, { model }) : makeEntry(p, p.songs[0]?.id, { model });
  return made && { ...made, id: raw.id.slice(0, 64), at: Number.isFinite(raw.at) ? raw.at : 0 };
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

// For js/core/gc.js at start-up: every blob key a kept entry uses, or null when the library is there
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

  function keep(made) {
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
    keepPart: (project, partId) => keep(makeEntry(project, partId, { model })),
    keepSong: (project, chainId) => keep(makeSongEntry(project, chainId, { model })),
    remove, blobKeys,
    readable: () => readable,
    max,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

// ---------- putting one back into a band ----------
// Adds a kept part, or a kept song (its parts and the song that links them), to `project` (mutates it:
// call inside store.update). deps:
//   model (required), presets, maxSongs (parts), maxChains (songs), maxVoices
//   open      not false: show the part; for a song, make it the current song with link play on
//   present   Set of the entry's blob keys that are really in the blob store (default: all of them);
//             a voice or photo that is not there is left off rather than pointed at
// All or nothing. Returns { songId, songIds, chainId, added, reused } or { error, what } ('no-song', or
// 'full' with what = 'parts' or 'songs').
export function addKept(project, entry, deps = {}) {
  const { model } = deps;
  const parts = entryParts(entry);
  if (!model || !parts.length) return { error: 'no-song' };
  const isSong = entryLinks(entry).length > 0;
  if (project.songs.length + parts.length > (deps.maxSongs ?? LIMITS.songs)) return { error: 'full', what: 'parts' };
  if (isSong && project.chains.length >= (deps.maxChains ?? LIMITS.chains)) return { error: 'full', what: 'songs' };
  const src = clone(entry.project);
  const present = deps.present instanceof Set ? deps.present : entryKeys(entry);
  const open = deps.open !== false;
  const res = mergeBand(project, { kind: 'song', project: src, blobs: [], songId: isSong ? src.chains[0].links[0] : parts[0].id, warnings: [] }, {
    model, presets: deps.presets, open, playChain: open && isSong,
    maxSongs: deps.maxSongs, maxVoices: deps.maxVoices, maxChains: deps.maxChains,
    shareKeys: present,
    sameBlob: new Map([...present].map((k) => [k, k])),
    takenKeys: deps.takenKeys,
  });
  if (res.error) return res;
  for (const part of src.songs) bakeSounds(model.getSong(project, res.songMap[part.id]), part, src.instruments, project, model);
  const chainId = res.chainIds[0] ?? null;
  return { songId: chainId ? model.getChain(project, chainId).links[0] : res.songIds[0], songIds: res.songIds, chainId, added: res.added, reused: res.reused };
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
      if (n.gain == null && Number.isFinite(k.gain) && k.gain !== home.gain) n.gain = k.gain;
    }
  }));
}

// A throw-away copy of `project` with the kept part or song added and open, to listen to without changing
// anything (app.audition). Works on a full band. Returns { project, songId, songIds, mode } or null, where
// songIds are in the entry's order and mode is what to hand to audition.start.
export function previewKept(project, entry, deps = {}) {
  if (!project || !deps.model) return null;
  const copy = clone(project);
  const res = addKept(copy, entry, { ...deps, open: true, maxSongs: Infinity, maxChains: Infinity, maxVoices: Infinity });
  return res.error ? null : { project: copy, songId: res.songId, songIds: res.songIds, mode: res.chainId ? 'chain' : 'song' };
}
