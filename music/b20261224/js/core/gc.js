// The one place that deletes stored sounds and photos (voice-* and face-* blobs in js/core/blobs.js).
//
// Rule: while the page is open nothing that has ever been part of the project is deleted. Throwing
// away a recorded cat, or one photo from one cat, only changes the project, so
//   - undo can always bring it back with its sound and its face, and
//   - a photo that several cats share (a new voice starts with the newest cat's photos) stays for
//     the others.
// The leftovers are swept once, when the app starts: by then there is no undo history, so a blob
// that no instrument points at can never be wanted again.
//
// Songs kept in the library (js/library) point at the same blobs as the band. They count as used for
// as long as they are kept, whatever happens to the band. If the library is there but cannot be read,
// nothing is swept at all (better a few leftovers than a kept song without its voice).
//
//   blobRefs(store, library?) -> Set of every blob key the project, any state undo can reach, or a kept song uses
//   sweepBlobs(app)           -> Promise<number of blobs deleted>   (app.library when there is one, else
//                                the library is read from storage directly)

import { readLibraryKeys } from '../library/index.js';

export const BLOB_PREFIXES = ['voice-', 'face-'];

function collect(project, into) {
  for (const inst of project?.instruments ?? []) {
    if (!inst) continue;
    if (typeof inst.sample === 'string' && inst.sample) into.add(inst.sample);
    for (const key of Array.isArray(inst.faces) ? inst.faces : []) if (typeof key === 'string') into.add(key);
  }
  return into;
}

export function blobRefs(store, library = null) {
  const used = collect(store.get(), new Set());
  for (const past of store.history?.() ?? []) collect(past, used);
  for (const key of library?.blobKeys?.() ?? []) used.add(key);
  return used;
}

export async function sweepBlobs({ store, blobs, library = null }) {
  // No saved project was found (first visit, or storage is switched off for now): there is nothing
  // to compare against, so leave whatever is stored alone.
  if (!store.restored) return 0;
  let n = 0;
  try {
    const keys = await blobs.keys();
    let kept = null;                         // read after the keys, as the project is
    try { kept = library ? library.blobKeys() : readLibraryKeys(); } catch { kept = null; }
    if (!kept) return 0;
    const used = blobRefs(store);
    for (const key of kept) used.add(key);
    for (const key of keys) {
      if (typeof key !== 'string' || used.has(key) || !BLOB_PREFIXES.some((p) => key.startsWith(p))) continue;
      await blobs.del(key);
      n++;
    }
  } catch { /* tidy up next time */ }
  return n;
}
