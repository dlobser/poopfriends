// PooToones sound engine: the owner's recordings (pootoones/sounds/, made by dev/sounds-import.mjs).
//
// A preset may mix recordings with its synthesized takes (`rec` in presets.js, takesOf() in voices.js). The files are
// plain 48 kHz mono WAV, fetched when a sound that uses them is first needed and kept as they are (16 bit, about 1 MB
// for all of them); voices.js reads them sample by sample, so no browser decoder is involved and a clip, a live note
// and an exported file are the same. Until a file is here, or if it never comes, the synthesized take plays instead.
//
// recState.version changes whenever what can be played changes: the clip bank and the mixer look at it.

import { RECORDINGS } from '../../sounds/index.js';

export { RECORDINGS };
export const RECORDING_RATE = 48000;
export const recState = { version: 0, on: true };

const FETCH_MS = 15000, RETRY_MS = 20000;
const files = new Map();            // name -> { data: Int16Array | null, state: 'loading' | 'ready' | 'failed', at, promise }
const urlOf = (name) => new URL(`../../sounds/${name}.wav?v=${RECORDINGS[name].v}`, import.meta.url).href;

/** The samples of a recording (Int16Array), or null while it is not here. */
export function recording(name) {
  const e = files.get(name);
  return e && e.data;
}

/** Is it on its way? (false: here already, never asked for, or it failed) */
export const recordingLoading = (name) => { const e = files.get(name); return !!e && e.state === 'loading'; };

// The samples inside a WAV file (16 bit mono: that is all dev/sounds-import.mjs writes).
export function samplesOf(ab) {
  const v = new DataView(ab), tag = (at) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
  if (ab.byteLength < 44 || tag(0) !== 'RIFF') throw new Error('not a WAV file');
  for (let at = 12; at + 8 <= ab.byteLength;) {
    const n = v.getUint32(at + 4, true);
    if (tag(at) === 'data') {
      const out = new Int16Array(Math.min(n, ab.byteLength - at - 8) >> 1);
      for (let i = 0; i < out.length; i++) out[i] = v.getInt16(at + 8 + 2 * i, true);
      return out;
    }
    at += 8 + n + (n & 1);
  }
  throw new Error('no sound in it');
}

async function get(name) {
  const stop = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => stop && stop.abort(), FETCH_MS);
  try {
    const res = await fetch(urlOf(name), stop ? { signal: stop.signal } : undefined);
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    return samplesOf(await res.arrayBuffer());
  } finally { clearTimeout(timer); }
}

/** Fetch what is not here yet. Resolves (never rejects) when each has arrived or failed; one that failed is tried again later. */
export function loadRecordings(names) {
  const jobs = [];
  for (const name of names) {
    if (!RECORDINGS[name]) continue;
    let e = files.get(name);
    if (!e || (e.state === 'failed' && Date.now() - e.at > RETRY_MS)) {
      e = { data: null, state: 'loading', at: Date.now(), promise: null };
      const mine = e;
      e.promise = get(name).then((data) => { mine.data = data; mine.state = 'ready'; recState.version++; }, () => { mine.state = 'failed'; mine.at = Date.now(); });
      files.set(name, e);
    }
    if (e.state === 'loading') jobs.push(e.promise);
  }
  return Promise.all(jobs);
}

/** Recordings on or off, for comparing (the test page): off, every preset is only its synthesized self. */
export function setRecordings(on) {
  if (recState.on === !!on) return;
  recState.on = !!on;
  recState.version++;
}
