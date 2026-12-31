// What the save and load buttons do (the buttons themselves are in js/chain/files.js, on the shelf).
//
//   const io = createBandIO(app, { isFresh, backdrops, maxSongs, env })
//   io.save('band')            -> Promise<{ ok, via, name, bytes, skipped } | { error }>     every part, song, voice and photo
//   io.save('song', songId)    -> the same, for one part (the current one when songId is null; no button does this)
//   io.load(file)              -> Promise<{ ok, kind, songs, chains, added, reused, left, chainsLeft, voicesLeft, removed, warnings }
//                                          | { error } | { cancelled: true }>
//                                 error 'no-room': the device's storage is full. Nothing was added: what
//                                 had been stored is deleted again and the project is as it was.
//   io.pickAndLoad()           opens the file chooser, then load()
//   io.busy()
//
// LOADING ONLY ADDS (mergeBand in ./index.js): the file's parts and songs, and the recorded voices they use,
// join what is already there. Nothing is replaced, so nothing the kid made can be lost to a load,
// and one undo takes the whole load back.
//
// THE ORDER THAT KEEPS RECORDINGS SAFE. js/core/gc.js deletes every voice-* and face-* blob that no
// instrument points at, once, when the app starts. So:
//   1. the start-up sweep is waited for before anything is stored (a blob stored while the sweep is
//      between "list the keys" and "read the project" would look like rubbish to it);
//   2. every blob the merged project will point at is stored, and that has finished, before
//      store.update() makes the project point at it (a picture asked for before its blob exists is
//      remembered as missing, js/ui/sticker.js);
//   3. the project is merged into, never swapped: the instruments that were there keep their ids and
//      their blob keys, so nothing they use becomes unreferenced;
//   4. the project is written to storage straight after (store.flush), so a page that closes now
//      does not come back as "blobs stored, project never heard of them" (that is harmless anyway:
//      the sweep clears them).
//   5. if a blob cannot be stored (blobs.put rejects: no room), or the project cannot be written,
//      the load is taken back whole: the blobs it had stored are deleted and nothing is merged.
// Undoing a load leaves its blobs in the store with nothing pointing at them. That is the same state
// as a deleted cat: nothing reads them, and the next start-up sweep removes them.
// js/core/gc.test.js runs all of this against the real store, model and sweep.

import { packBand, importBand, mergeBand, bandFilename, shareOrDownload, pickFile, LIMITS, BAND_ACCEPT } from './index.js';
import { blobRefs } from '../core/gc.js';

const clone = (v) => JSON.parse(JSON.stringify(v));

async function bytesOf(blob) {
  return new Uint8Array(await blob.arrayBuffer());
}
function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// Which imported blobs the project already has, byte for byte: Map(imported key -> Set(project keys)).
// Only blobs of exactly the same size are read.
async function findSame(imported, project, blobs) {
  const out = new Map();
  const keys = new Set();
  for (const inst of project.instruments ?? []) {
    if (typeof inst.sample === 'string' && inst.sample) keys.add(inst.sample);
    for (const key of inst.faces ?? []) if (typeof key === 'string') keys.add(key);
  }
  if (!keys.size || !imported.blobs?.length) return out;
  const mine = [];
  for (const key of keys) {
    let blob = null;
    try { blob = await blobs.get(key); } catch { blob = null; }
    if (blob) mine.push({ key, blob, bytes: null });
  }
  for (const b of imported.blobs) {
    let bytes = null;
    for (const m of mine) {
      if (m.blob.size !== b.blob.size) continue;
      try {
        bytes ??= await bytesOf(b.blob);
        m.bytes ??= await bytesOf(m.blob);
      } catch { continue; }
      if (!sameBytes(bytes, m.bytes)) continue;
      if (!out.has(b.key)) out.set(b.key, new Set());
      out.get(b.key).add(m.key);
    }
  }
  return out;
}

export function createBandIO(app, opts = {}) {
  const { store, blobs, audio, model } = app;
  const env = { pickFile, deliver: shareOrDownload, ...(opts.env ?? {}) };
  const presets = opts.presets ?? app.presets;
  let working = false;

  async function save(kind = 'band', songId = null) {
    if (working) return { error: 'busy' };
    working = true;
    try {
      const packed = await packBand(store.get(), (key) => blobs.get(key), kind === 'song' ? { songId } : {});
      const name = bandFilename(kind), via = await env.deliver(packed.blob, name);
      if (via === 'none') return { error: 'no-download' };
      return { ok: via !== 'cancel', via, name, bytes: packed.bytes, skipped: packed.skipped, blob: packed.blob };
    } catch (err) {
      return { error: err?.code ?? 'failed', detail: String(err?.message ?? err) };
    } finally {
      working = false;
    }
  }

  async function load(file) {
    if (!file) return { cancelled: true };
    if (working) return { error: 'busy' };
    working = true;
    const stored = new Set();
    // a load that does not go through leaves nothing behind
    const giveUp = async (result) => {
      for (const key of stored) { try { await blobs.del(key); } catch { /* the start-up sweep takes it */ } }
      stored.clear();
      return result;
    };
    try {
      const imported = await importBand(file, { model, presets, newKey: blobs.newKey, backdrops: opts.backdrops });
      if (imported.error) return imported;
      try { await app.swept; } catch { /* the sweep failed: nothing was deleted */ }

      const sameBlob = await findSame(imported, store.get(), blobs);
      const deps = (p) => ({
        model, presets, sameBlob, newKey: blobs.newKey, open: true,
        maxSongs: opts.maxSongs ?? LIMITS.songs, maxVoices: opts.maxVoices ?? LIMITS.voices,
        takenKeys: blobRefs(store, app.library),            // keys an undo could bring back, or a kept song uses, are taken too
        fresh: !!opts.isFresh?.(p),
      });
      let out = null, last = null;
      // The project can change while blobs are being stored (the chain moves on, a take lands), so:
      // work out on a copy what the merge needs, store it, then merge for real only if that is still
      // everything it needs. Otherwise go round again.
      for (let attempt = 0; attempt < 3 && !out; attempt++) {
        const plan = mergeBand(clone(store.get()), imported, deps(store.get()));
        if (plan.error) return giveUp(plan);
        for (const b of plan.blobs) {
          if (stored.has(b.key)) continue;
          try { await blobs.put(b.key, b.blob); }
          catch (err) { return giveUp({ error: err?.code === 'full' ? 'no-room' : 'failed', detail: String(err?.message ?? err) }); }
          stored.add(b.key);
        }
        store.update((p) => {
          const draft = clone(p);
          const res = mergeBand(draft, imported, deps(p));
          last = res;
          if (res.error || !res.blobs.every((b) => stored.has(b.key))) return;
          for (const k of Object.keys(p)) delete p[k];
          Object.assign(p, draft);
          out = res;
        }, 'band-load');
        if (last?.error) return giveUp(last);
      }
      if (!out) return giveUp({ error: 'busy' });
      if (!store.flush()) {                                 // the project itself did not fit: take the load back
        store.undo();
        return giveUp({ error: 'no-room' });
      }
      for (const key of [...stored]) if (!out.blobs.some((b) => b.key === key)) { stored.delete(key); blobs.del(key); }     // from a plan that changed
      for (const b of out.blobs) if (b.key.startsWith('voice')) { try { audio?.invalidateSample?.(b.key); } catch { /* not loaded yet */ } }
      const warnings = [...imported.warnings, ...out.warnings];
      return {
        ok: true, kind: imported.kind, songs: out.songIds, chains: out.chainIds, added: out.added, reused: out.reused, removed: out.removed,
        left: out.left + (imported.warnings.some((w) => w.code === 'too-many-songs') ? 1 : 0),
        chainsLeft: out.chainsLeft + (imported.warnings.some((w) => w.code === 'too-many-chains') ? 1 : 0),
        voicesLeft: warnings.filter((w) => w.code === 'too-many-voices').length,
        warnings,
      };
    } catch (err) {
      return giveUp({ error: 'failed', detail: String(err?.message ?? err) });
    } finally {
      working = false;
    }
  }

  async function pickAndLoad() {
    let file = null;
    try { file = await env.pickFile(BAND_ACCEPT); } catch { file = null; }
    return load(file);
  }

  return { save, load, pickAndLoad, busy: () => working };
}
