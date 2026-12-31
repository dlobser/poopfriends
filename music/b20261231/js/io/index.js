// Scraggle Band files: save a band (or one part) out to a single file and load it back in.
// In here, as in the data, `song` is one PART and `chain` is one SONG (see js/core/model.js).
// Nothing here talks to the network; a file only ever goes where the kid's own device puts it.
//
//   exportBand(project, loadBlob)            -> Promise<Blob>   the whole project and every sound and photo it uses
//   exportSong(project, songId, loadBlob)    -> Promise<Blob>   one song, with only the instruments and blobs it uses
//   packBand(project, loadBlob, { songId })  -> Promise<{ blob, bytes, skipped }>   the same, and says what it had to leave out
//   importBand(file, { model, presets })     -> Promise<{ kind, project, blobs: [{ key, blob }], warnings, songId? } | { error }>
//   applyBand(project, imported)             replaces the live project with an imported band (keeps this device's locks)
//   mergeSong(project, imported, { model, uid })   adds an imported song to the live project
//   mergeBand(project, imported, { model })        adds every song of an imported file that fits, and the voices they need
//   downloadBlob(blob, filename)   pickFile(accept)   bandFilename(kind)        DOM helpers, at the bottom
//   shareOrDownload(blob, filename)                the phone's share sheet when it takes files, else a download
//
// js/io/actions.js is what the app's buttons call: it does the storing and merging in the safe order.
//
// THE FILE  (extension .scraggle, MIME application/x-scraggle-band)
//   bytes 0-7    "ScrgBand"
//   byte  8      0x1A            (stops a text viewer that opens it by mistake)
//   byte  9      container version, 1
//   bytes 10-11  0
//   bytes 12-15  M = length of the manifest, unsigned 32-bit little-endian
//   bytes 16..   M bytes of UTF-8 JSON, the manifest:
//                  { format: 'scraggle-band', version: 1, kind: 'band' | 'song',
//                    project: { v, songs, currentSongId, chains, currentChainId, chainOn, instruments, masterFx, backdrop },
//                    blobs: [{ key, type: 'wav' | 'jpeg', size }] }
//                  (a file from before a band could have several songs has one list of links, `chain`,
//                  instead of `chains`: it is read as one song. kind 'song' is a file with one part.)
//   then         every blob's bytes, back to back, in the order the manifest lists them
//
// Why a binary container and not JSON with base64: the recorded voices are most of a band (up to about
// 0.5 MB each as 16-bit WAV), base64 would add a third to that, and the whole file would have to become one
// string and then one parsed tree on a phone. Here the manifest is small, every size is known and checked
// before a single blob is read, and a blob is a slice of the file.
//
// Lock state (`locks`, `masterUnlocked`) is how one device is set up, not part of a band: it is not
// written, and applyBand keeps whatever the device has.
//
// Loading is hostile-input territory. importBand never evaluates anything, never throws, checks every
// size before reading, rebuilds the project from known fields only, gives every song, recorded
// instrument and blob a new id, checks each blob by its content (WAV header, JPEG frame header), and
// finishes with model.normalizeProject.

export const BAND_FORMAT = 'scraggle-band';
export const BAND_VERSION = 1;
export const BAND_EXT = '.scraggle';
export const BAND_MIME = 'application/x-scraggle-band';
export const BAND_ACCEPT = `${BAND_EXT},${BAND_MIME}`;

// The counts mirror the app's own limits (js/core/model.js, js/chain/songs.js, js/record/studio.js).
// Recordings are at most 5 s of mono 16-bit (0.5 MB at 48 kHz) and photos 256 x 256 JPEGs (about 20 KB),
// so the byte limits leave room to spare. Pass `limits` to importBand to change any of them.
export const LIMITS = Object.freeze({
  fileBytes: 32 * 1024 * 1024,
  manifestBytes: 1024 * 1024,
  wavBytes: 2 * 1024 * 1024,
  jpegBytes: 512 * 1024,
  wavSeconds: 15,
  jpegSide: 2048,
  blobs: 80,
  songs: 12,           // parts
  chains: 8,           // songs
  chain: 16,           // links in a song
  voices: 12,          // instruments that are not built in
  faces: 4,            // photos per instrument
});

const MAGIC = [0x53, 0x63, 0x72, 0x67, 0x42, 0x61, 0x6E, 0x64];      // "ScrgBand"
const CONTAINER = 1;
const HEADER = 16;
const MIME = { wav: 'audio/wav', jpeg: 'image/jpeg' };
const PREFIX = { wav: 'voice', jpeg: 'face' };                       // js/core/gc.js sweeps these prefixes
const FX_KEYS = ['echo', 'reverb', 'crunch', 'underwater', 'wobble', 'pitch'];

// ---------- small helpers ----------
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const u16 = (b, at) => b[at] | (b[at + 1] << 8);
const u32 = (b, at) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;
const ascii = (b, at, text) => { for (let i = 0; i < text.length; i++) if (b[at + i] !== text.charCodeAt(i)) return false; return true; };

async function bytesOf(blob) {
  if (typeof blob.arrayBuffer === 'function') return new Uint8Array(await blob.arrayBuffer());
  return new Uint8Array(await new Promise((resolve, reject) => {       // Safari before 14
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  }));
}

let keyCount = 0;
function defaultKey(prefix) {                                        // same shape as blobs.newKey
  keyCount = (keyCount + 1) % 1296;
  return `${prefix}-${Date.now().toString(36)}${keyCount.toString(36).padStart(2, '0')}` +
    Math.floor(Math.random() * 46656).toString(36).padStart(3, '0');
}

function pickFx(fx) {
  const out = {};
  if (isObj(fx)) for (const k of FX_KEYS) if (typeof fx[k] === 'number' && Number.isFinite(fx[k])) out[k] = fx[k];
  return out;
}

// ---------- per-note overrides ----------
// A note is { inst, pitch, preset?, fx?, gain? } (PLAN.md section 5). `preset`, `fx` and `gain`, when there, replace
// the instrument's own for that one note. A file's are kept only when valid: a preset id of the
// family of the instrument the note ends up on (and one the audio module knows, when it says), and a
// complete effects object with every key in range; a volume is any number, clamped by the model. Anything else is dropped; the note itself stays.
// (model.normalizeProject then checks them against the instrument itself: synth only, not its own.)
// The merges below copy a note whole ({ ...note, inst }), so its overrides come along.
export function notePreset(id, character, model, presets) {
  if (typeof id !== 'string' || !SAFE_ID.test(id)) return null;
  const family = model?.familyOf?.(character);
  if (!family || id.slice(0, id.indexOf('-')) !== family) return null;
  if (presets?.isPreset && !presets.isPreset(id)) return null;
  return id;
}
export function noteFx(fx) {
  if (!isObj(fx)) return null;
  const out = {};
  for (const k of FX_KEYS) {
    const v = fx[k];
    const [lo, hi] = k === 'pitch' ? [-2, 2] : [0, 2];
    if (!Number.isInteger(v) || v < lo || v > hi) return null;
    out[k] = v;
  }
  return out;
}
// The valid overrides of `note` for an instrument of `character`, as an object to spread into a note.
export function noteOverrides(note, character, model, presets) {
  const out = {};
  if (!isObj(note)) return out;
  const preset = note.preset == null ? null : notePreset(note.preset, character, model, presets);
  if (preset) out.preset = preset;
  const fx = note.fx == null ? null : noteFx(note.fx);
  if (fx) out.fx = fx;
  if (typeof note.gain === 'number' && Number.isFinite(note.gain)) out.gain = note.gain;
  return out;
}
// ---------- what is really inside a blob ----------
// Returns { type: 'wav', seconds, rate, channels } for a PCM or float WAV the app could have made
// (or a browser could decode) within the limits, else null.
export function inspectWav(bytes, limits = LIMITS) {
  if (!bytes || bytes.length < 44 || !ascii(bytes, 0, 'RIFF') || !ascii(bytes, 8, 'WAVE')) return null;
  let at = 12, fmt = null, data = null;
  for (let n = 0; n < 64 && at + 8 <= bytes.length; n++) {
    const size = u32(bytes, at + 4), body = at + 8;
    if (ascii(bytes, at, 'fmt ')) {
      if (size < 16 || body + 16 > bytes.length) return null;
      fmt = { format: u16(bytes, body), channels: u16(bytes, body + 2), rate: u32(bytes, body + 4), bits: u16(bytes, body + 14) };
    } else if (ascii(bytes, at, 'data')) {
      data = { at: body, size };
      break;
    }
    at = body + size + (size & 1);
  }
  if (!fmt || !data) return null;
  if (![1, 3, 0xFFFE].includes(fmt.format)) return null;              // PCM, float, extensible
  if (fmt.channels < 1 || fmt.channels > 2) return null;
  if (fmt.rate < 8000 || fmt.rate > 192000) return null;
  if (![8, 16, 24, 32].includes(fmt.bits)) return null;
  if (data.size < 1 || data.at + data.size > bytes.length) return null;
  const seconds = data.size / (fmt.channels * fmt.bits / 8) / fmt.rate;
  if (seconds > limits.wavSeconds) return null;
  return { type: 'wav', seconds, rate: fmt.rate, channels: fmt.channels };
}

// Returns { type: 'jpeg', width, height } for a JPEG whose frame header is where it should be and
// whose picture is no bigger than the limit (so a tiny file cannot unpack into a huge bitmap), else null.
export function inspectJpeg(bytes, limits = LIMITS) {
  if (!bytes || bytes.length < 16 || bytes[0] !== 0xFF || bytes[1] !== 0xD8 || bytes[2] !== 0xFF) return null;
  let at = 2;
  for (let n = 0; n < 512 && at + 4 <= bytes.length; n++) {
    if (bytes[at] !== 0xFF) return null;
    const marker = bytes[at + 1];
    if (marker === 0xFF) { at += 1; continue; }                                     // padding
    if (marker === 0x01 || (marker >= 0xD0 && marker <= 0xD8)) { at += 2; continue; }   // markers with no body
    if (marker === 0xD9 || marker === 0xDA) return null;                            // picture data before any frame header
    const len = (bytes[at + 2] << 8) | bytes[at + 3];
    if (len < 2 || at + 2 + len > bytes.length) return null;
    const isFrame = marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC;
    if (isFrame) {
      if (len < 8) return null;
      const height = (bytes[at + 5] << 8) | bytes[at + 6], width = (bytes[at + 7] << 8) | bytes[at + 8];
      if (!width || !height || width > limits.jpegSide || height > limits.jpegSide) return null;
      return { type: 'jpeg', width, height };
    }
    at += 2 + len;
  }
  return null;
}

const inspect = (type, bytes, limits) => (type === 'wav' ? inspectWav(bytes, limits) : inspectJpeg(bytes, limits));

// ---------- writing ----------
function bandError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

// A plain copy of the parts of a (trusted, already normalised) project that belong in a file.
// `songIds` / `instIds` narrow it down for a single-song file.
function plainProject(project, songIds = null, instIds = null) {
  const p = JSON.parse(JSON.stringify(project ?? {}));
  const songs = list(p.songs, 1024).filter((s) => isObj(s) && (!songIds || songIds.has(s.id)));
  const instruments = list(p.instruments, 1024).filter((i) => isObj(i) && (!instIds || instIds.has(i.id)));
  return {
    v: p.v,
    songs: songs.map((s) => ({ id: s.id, color: s.color, emblem: s.emblem, tempo: s.tempo, bars: s.bars, steps: s.steps })),
    currentSongId: songIds ? (songs[0]?.id ?? null) : p.currentSongId,
    chains: songIds ? [] : list(p.chains, 64).filter(isObj).map((c) => ({ id: c.id, emblem: c.emblem, links: list(c.links, 1024) })),
    currentChainId: songIds ? null : (p.currentChainId ?? null),
    chainOn: songIds ? false : p.chainOn === true,
    instruments: instruments.map((i) => ({
      id: i.id, character: i.character, kind: i.kind, preset: i.preset ?? null,
      sample: typeof i.sample === 'string' && i.sample ? i.sample : null,
      faces: list(i.faces, 64).filter((k) => typeof k === 'string' && k),
      hue: i.hue ?? null, fx: pickFx(i.fx), gain: num(i.gain, 1), builtin: !!i.builtin,
    })),
    ...(songIds ? {} : { masterFx: pickFx(p.masterFx) }),
    backdrop: p.backdrop,
  };
}

// Builds the file: the whole band, or with opts.songId one song (null = the current one) and only
// what it uses. Returns { blob, bytes, skipped } where `skipped` lists the blob keys that were
// referenced but could not go in (missing from the store, not a WAV/JPEG, or over the limit); the
// instruments that pointed at them are written without them, so the file is always self-consistent.
// Throws an Error with .code 'no-song' for an unknown song, or 'too-big' if the file would be over
// the limit. The project is not changed.
export async function packBand(project, loadBlob, opts = {}) {
  const limits = { ...LIMITS, ...(isObj(opts.limits) ? opts.limits : {}) };
  const kind = opts.songId !== undefined ? 'song' : 'band';
  let data;
  if (kind === 'song') {
    const id = opts.songId ?? project?.currentSongId;
    const song = list(project?.songs, 1024).find((s) => s?.id === id);
    if (!song) throw bandError('no-song', 'No such song.');
    const used = new Set();
    for (const step of list(song.steps, 64)) for (const cell of list(step?.cells, 4)) for (const note of list(cell, 16)) used.add(note?.inst);
    data = plainProject(project, new Set([song.id]), used);
  } else {
    data = plainProject(project);
  }
  const want = new Map();                                             // store key -> 'wav' | 'jpeg'
  for (const inst of data.instruments) {
    if (inst.kind === 'sample' && inst.sample && !want.has(inst.sample)) want.set(inst.sample, 'wav');
    for (const key of inst.faces) if (!want.has(key)) want.set(key, 'jpeg');
  }
  const table = [], parts = [], skipped = [], fileKey = new Map();
  for (const [key, type] of want) {
    let bytes = null;
    try {
      const blob = await loadBlob?.(key);
      if (blob) bytes = await bytesOf(blob);
    } catch { bytes = null; }
    const cap = type === 'wav' ? limits.wavBytes : limits.jpegBytes;
    if (!bytes || bytes.length > cap || table.length >= limits.blobs || !inspect(type, bytes, limits)) { skipped.push(key); continue; }
    fileKey.set(key, `b${table.length}`);                             // keys in the file are its own: b0, b1, ...
    table.push({ key: `b${table.length}`, type, size: bytes.length });
    parts.push(bytes);
  }
  for (const inst of data.instruments) {
    const sample = inst.kind === 'sample' && want.get(inst.sample) === 'wav' ? fileKey.get(inst.sample) : null;
    inst.sample = sample ?? null;
    if (inst.kind === 'sample' && !inst.sample) inst.kind = 'synth';
    inst.faces = inst.faces.filter((k) => want.get(k) === 'jpeg' && fileKey.has(k)).map((k) => fileKey.get(k));
  }
  const manifest = new TextEncoder().encode(JSON.stringify({
    format: BAND_FORMAT, version: BAND_VERSION, kind, project: data, blobs: table,
  }));
  const bytes = HEADER + manifest.length + parts.reduce((sum, part) => sum + part.length, 0);
  if (manifest.length > limits.manifestBytes || bytes > limits.fileBytes) throw bandError('too-big', 'This band is too big to save to a file.');
  const header = new Uint8Array(HEADER);
  header.set(MAGIC, 0);
  header[8] = 0x1A;
  header[9] = CONTAINER;
  new DataView(header.buffer).setUint32(12, manifest.length, true);
  return { blob: new Blob([header, manifest, ...parts], { type: BAND_MIME }), bytes, skipped };
}

// The whole band. loadBlob(key) -> Promise<Blob | null> (app.blobs.get).
export async function exportBand(project, loadBlob) {
  return (await packBand(project, loadBlob)).blob;
}

// One song (the current one when songId is null) plus only the instruments and blobs it uses.
// Throws an Error with .code 'no-song' when the project has no such song.
export async function exportSong(project, songId, loadBlob) {
  return (await packBand(project, loadBlob, { songId: songId ?? null })).blob;
}

// ---------- reading ----------
const fail = (error, detail = '') => ({ error, detail });
const FILE_KEY = /^[A-Za-z0-9_-]{1,64}$/;
const SAFE_ID = /^[a-z][a-z0-9-]{0,47}$/;
const PLAIN = /^[A-Za-z0-9_ .:-]{0,64}$/;

// Reads a band or song file. `file` is a File or Blob (an ArrayBuffer or typed array works too).
//   opts.model      js/core/model.js (required)
//   opts.presets    the { presetFor, isPreset } object main.js builds (recommended: unknown presets are repaired)
//   opts.newKey     (prefix) => blob key; pass app.blobs.newKey. Defaults to keys of the same shape.
//   opts.backdrops  array of backdrop ids the app has; others fall back to the default
//   opts.limits     overrides for LIMITS
// Resolves to
//   { kind: 'band' | 'song', project, blobs: [{ key, blob }], warnings: [{ code, detail }], songId? }
//   or { error, detail } with error one of
//   'not-a-file' 'not-a-band' 'too-big' 'truncated' 'corrupt' 'version'.
// `project` is complete and normalised (for a song file: a whole project holding just that song,
// with songId naming it). `blobs` are exactly the blobs the project refers to, under brand-new keys.
// Store the blobs first, then use applyBand or mergeSong. Never throws.
export async function importBand(file, opts = {}) {
  try {
    return await readBand(file, opts);
  } catch (err) {
    return fail('corrupt', String(err?.message ?? err));
  }
}

async function readBand(file, opts) {
  const { model, presets } = opts;
  const limits = { ...LIMITS, ...(isObj(opts.limits) ? opts.limits : {}) };
  const newKey = typeof opts.newKey === 'function' ? opts.newKey : defaultKey;
  const warnings = [];
  // `detail` is for developers; text from the file only gets into it when it is a plain key
  // and each warning is given once
  const warn = (code, detail = '') => {
    const text = PLAIN.test(detail) ? String(detail) : '';
    if (warnings.length < 100 && !warnings.some((w) => w.code === code && w.detail === text)) warnings.push({ code, detail: text });
  };
  if (!model) return fail('corrupt', 'importBand needs opts.model');

  let blob = file;
  if (file instanceof ArrayBuffer || ArrayBuffer.isView(file)) blob = new Blob([file]);
  if (!blob || typeof blob.size !== 'number' || typeof blob.slice !== 'function') return fail('not-a-file');
  if (blob.size > limits.fileBytes) return fail('too-big', `${blob.size} bytes`);
  if (blob.size < HEADER + 2) return fail('not-a-band');

  const head = await bytesOf(blob.slice(0, HEADER));
  if (!MAGIC.every((c, i) => head[i] === c)) return fail('not-a-band');
  if (head[9] !== CONTAINER) return fail('version', `container ${head[9]}`);
  const manifestBytes = u32(head, 12);
  if (manifestBytes > limits.manifestBytes) return fail('too-big', 'manifest');
  if (manifestBytes < 2 || HEADER + manifestBytes > blob.size) return fail('truncated');

  let manifest;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await bytesOf(blob.slice(HEADER, HEADER + manifestBytes)));
    manifest = JSON.parse(text);
  } catch {
    return fail('corrupt', 'manifest');
  }
  if (!isObj(manifest) || manifest.format !== BAND_FORMAT) return fail('not-a-band');
  if (!Number.isInteger(manifest.version) || manifest.version < 1) return fail('corrupt', 'version');
  if (manifest.version > BAND_VERSION) return fail('version', `file version ${manifest.version}`);
  const kind = manifest.kind === 'band' || manifest.kind === 'song' ? manifest.kind : null;
  if (!kind || !isObj(manifest.project) || !Array.isArray(manifest.blobs)) return fail('corrupt', 'shape');
  if (manifest.project.v !== model.VERSION) return fail('version', 'project version');
  if (manifest.blobs.length > limits.blobs) return fail('too-big', 'blob count');

  // where each blob sits; every byte of the file must be accounted for
  const table = new Map();
  let at = HEADER + manifestBytes;
  for (const entry of manifest.blobs) {
    const ok = isObj(entry) && typeof entry.key === 'string' && FILE_KEY.test(entry.key) && !table.has(entry.key) &&
      Number.isInteger(entry.size) && entry.size >= 0 && (entry.type === 'wav' || entry.type === 'jpeg');
    if (!ok) return fail('corrupt', 'blob table');
    table.set(entry.key, { type: entry.type, start: at, size: entry.size });
    at += entry.size;
    if (at > blob.size) return fail('truncated');
  }
  if (at !== blob.size) return fail('corrupt', 'length');

  const { clean, refs } = sanitize(manifest.project, { model, presets, limits, table, warn, backdrops: opts.backdrops });
  if (kind === 'song' && !clean.songs.length) return fail('corrupt', 'no song');
  if (!clean.songs.length) warn('no-songs');

  // read and check only the blobs something uses; each gets a new key
  const good = new Map();
  for (const key of refs) {
    const entry = table.get(key);
    if (entry.size < 1 || entry.size > (entry.type === 'wav' ? limits.wavBytes : limits.jpegBytes)) { warn('blob-too-big', key); continue; }
    const bytes = await bytesOf(blob.slice(entry.start, entry.start + entry.size));
    if (bytes.length !== entry.size || !inspect(entry.type, bytes, limits)) { warn('bad-blob', key); continue; }
    good.set(key, { key: String(newKey(PREFIX[entry.type])), blob: new Blob([bytes], { type: MIME[entry.type] }) });
  }
  for (const key of table.keys()) if (!refs.has(key)) warn('unused-blob', key);
  for (const inst of clean.instruments) {
    inst.sample = inst.sample ? (good.get(inst.sample)?.key ?? null) : null;
    if (inst.kind === 'sample' && !inst.sample) inst.kind = 'synth';
    inst.faces = inst.faces.map((k) => good.get(k)?.key).filter(Boolean);
  }

  const project = model.normalizeProject(clean, presets ?? {});
  const out = { kind, project, blobs: [...good.values()], warnings };
  if (kind === 'song') {
    project.chains = [];
    project.currentChainId = null;
    project.chainOn = false;
    out.songId = project.songs[0].id;
  }
  return out;
}

// Rebuilds a project from a parsed manifest using known fields only. Songs and recorded instruments
// get new ids (ids from a file never reach the app), references are followed through the id maps and
// anything that points nowhere is dropped. Returns { clean, refs } where refs are the file's blob keys in use.
function sanitize(raw, { model, presets, limits, table, warn, backdrops }) {
  const refs = new Set();
  const builtinIds = new Set(model.CAST_ORDER.map((ch) => model.builtinId(ch)));

  const instMap = new Map();
  const instruments = [];
  let extras = 0;
  for (const r of list(raw.instruments, 512)) {
    if (!isObj(r) || typeof r.id !== 'string' || typeof r.character !== 'string' || !own(model.CAST, r.character)) { warn('bad-instrument'); continue; }
    if (instMap.has(r.id)) continue;
    const builtin = r.id === model.builtinId(r.character);
    if (!builtin && builtinIds.has(r.id)) { warn('bad-instrument', r.id); continue; }     // a built-in's id on another character
    if (!builtin && extras >= limits.voices) { warn('too-many-voices'); continue; }
    if (!builtin) extras++;
    // photos on a built-in (a band from before photo animals) become a photo animal of their own when
    // the project is normalised, so they count as one of the kid's animals here
    let wearsPhotos = builtin && Array.isArray(r.faces) && r.faces.length > 0;
    if (wearsPhotos && extras >= limits.voices) { warn('too-many-voices'); wearsPhotos = false; }
    if (wearsPhotos) extras++;
    const id = builtin ? r.id : model.uid('i');
    instMap.set(r.id, id);
    const inst = {
      id, character: r.character,
      kind: r.kind === 'sample' ? 'sample' : 'synth',
      preset: typeof r.preset === 'string' && SAFE_ID.test(r.preset) ? r.preset : null,
      sample: null, faces: [],
      hue: num(r.hue, null), fx: pickFx(r.fx), gain: num(r.gain, 1), builtin,
    };
    if (inst.kind === 'sample') {
      if (typeof r.sample === 'string' && table.get(r.sample)?.type === 'wav') { inst.sample = r.sample; refs.add(r.sample); }
      else { warn('missing-blob', r.sample); inst.kind = 'synth'; }
    }
    for (const key of list(builtin && !wearsPhotos ? [] : r.faces, 64)) {
      if (inst.faces.length >= limits.faces) { warn('too-many-faces'); break; }
      if (typeof key === 'string' && table.get(key)?.type === 'jpeg') {
        if (!inst.faces.includes(key)) { inst.faces.push(key); refs.add(key); }
      } else warn('missing-blob', key);
    }
    instruments.push(inst);
  }
  // every built-in exists in every project, so a note for one is good even if the file did not list it
  for (const id of builtinIds) if (!instMap.has(id)) instMap.set(id, id);
  const charOf = new Map(model.CAST_ORDER.map((ch) => [model.builtinId(ch), ch]));
  for (const inst of instruments) charOf.set(inst.id, inst.character);

  const songMap = new Map();
  const songs = [];
  for (const r of list(raw.songs, 512)) {
    if (!isObj(r)) continue;
    if (songs.length >= limits.songs) { warn('too-many-songs'); break; }
    const id = model.uid('s');
    if (typeof r.id === 'string' && !songMap.has(r.id)) songMap.set(r.id, id);
    const n = songs.length;
    songs.push({
      id,
      color: model.SONG_COLORS.includes(r.color) ? r.color : model.SONG_COLORS[n % model.SONG_COLORS.length],
      emblem: model.EMBLEMS.includes(r.emblem) ? r.emblem : model.EMBLEMS[n % model.EMBLEMS.length],
      tempo: num(r.tempo, model.TEMPO.def),
      bars: Math.min(model.MAX_BARS, Math.max(1, Math.round(num(r.bars, model.DEFAULT_BARS ?? 4)))),       // 1-8 (the model clamps to what it allows)
      steps: list(r.steps, model.MAX_BARS * model.STEPS_PER_BAR).map((step) => ({
        cells: list(step?.cells, model.MAX_CELLS).map((cell) => {
          const notes = [];
          for (const note of list(cell, 16)) {
            const inst = isObj(note) && typeof note.inst === 'string' ? instMap.get(note.inst) : null;
            if (inst) notes.push({ inst, pitch: num(note.pitch, 0), ...noteOverrides(note, charOf.get(inst), model, presets) });
          }
          return notes;
        }),
      })),
    });
  }

  // the songs; an older file has a single list of links
  const chains = [];
  let currentChainId = null;
  const rawChains = Array.isArray(raw.chains) ? raw.chains : Array.isArray(raw.chain) ? [{ links: raw.chain, old: true }] : [];
  for (const r of list(rawChains, 64)) {
    if (!isObj(r) || !Array.isArray(r.links)) continue;
    const links = [];
    for (const id of list(r.links, 512)) {
      const mapped = typeof id === 'string' ? songMap.get(id) : null;
      if (mapped && links.length < limits.chain) links.push(mapped);
    }
    if (r.old && !links.length) continue;
    if (chains.length >= limits.chains) { warn('too-many-chains'); break; }
    const id = model.uid('c');
    if (typeof r.id === 'string' && r.id === raw.currentChainId && !currentChainId) currentChainId = id;
    chains.push({ id, emblem: model.CHAIN_EMBLEMS.includes(r.emblem) ? r.emblem : null, links });
  }
  const clean = {
    v: model.VERSION,
    songs,
    currentSongId: (typeof raw.currentSongId === 'string' && songMap.get(raw.currentSongId)) || null,
    chains,
    currentChainId,
    chainOn: raw.chainOn === true,
    instruments,
    masterFx: pickFx(raw.masterFx),
  };
  const okBackdrop = typeof raw.backdrop === 'string' && SAFE_ID.test(raw.backdrop) &&
    (!Array.isArray(backdrops) || backdrops.includes(raw.backdrop));
  if (okBackdrop) clean.backdrop = raw.backdrop;
  return { clean, refs };
}

// ---------- putting an import to use ----------
// Replaces the live project with an imported band, in place (call it inside store.update, after the
// imported blobs have been stored). This device's locks stay as they are. Returns the project.
export function applyBand(project, imported) {
  if (!project || !imported?.project || imported.error) return project;
  const keep = { locks: project.locks, masterUnlocked: project.masterUnlocked };
  const next = JSON.parse(JSON.stringify(imported.project));
  for (const k of Object.keys(project)) delete project[k];
  Object.assign(project, next, keep);
  return project;
}

function blobKeysOf(project) {                                       // as js/core/gc.js collects them
  const keys = new Set();
  for (const inst of project?.instruments ?? []) {
    if (typeof inst?.sample === 'string' && inst.sample) keys.add(inst.sample);
    for (const key of Array.isArray(inst?.faces) ? inst.faces : []) if (typeof key === 'string') keys.add(key);
  }
  return keys;
}

// Adds one imported song to an existing project (call it inside store.update).
//   - the song gets a new id, and a colour and emblem no other song is wearing if its own are taken;
//   - notes for built-in characters go to this project's own built-ins, whose sounds are NOT changed
//     (unless deps.adoptSounds is true, and then only for a built-in that still has its factory sound);
//   - every other instrument the song uses (recorded voices) is added as a new instrument with a new
//     id, so nothing that is here is overwritten. When there is no room for more voices
//     (deps.maxVoices) its notes go to the built-in of the same character instead, with a warning;
//   - blob keys that this project already uses are swapped for new ones.
// Nothing changes when it fails. Returns
//   { songId, added: [instrumentId], blobs: [{ key, blob }], warnings: [{ code, detail }] }   or { error }
// with error 'nothing-to-merge', 'no-song' or 'full'. `blobs` is what this song needs stored, under
// the keys the new instruments point at: put them (again) after merging, then audio.invalidateSample(key).
//   deps.model (required)  deps.uid  deps.newKey  deps.songId  deps.maxSongs  deps.maxVoices
//   deps.presets  deps.adoptSounds  deps.takenKeys (extra blob keys to steer clear of)
export function mergeSong(project, imported, deps = {}) {
  const { model } = deps;
  const src = imported?.project;
  if (!model || !project || !Array.isArray(project.songs) || !isObj(src) || imported.error) return { error: 'nothing-to-merge' };
  const makeId = typeof deps.uid === 'function' ? deps.uid : model.uid;
  const newKey = typeof deps.newKey === 'function' ? deps.newKey : defaultKey;
  const song = model.getSong(src, deps.songId ?? imported.songId ?? src.currentSongId) ?? src.songs?.[0];
  if (!song) return { error: 'no-song' };
  if (project.songs.length >= (deps.maxSongs ?? LIMITS.songs)) return { error: 'full' };

  const warnings = [];
  const freshId = (prefix, taken) => {
    let id = makeId(prefix);
    for (let i = 0; i < 50 && taken.has(id); i++) id = makeId(prefix);
    taken.add(id);
    return id;
  };
  const instIds = new Set(project.instruments.map((i) => i.id));
  const takenKeys = blobKeysOf(project);
  for (const key of deps.takenKeys ?? []) takenKeys.add(key);
  const supplied = new Map(list(imported.blobs, 1024).map((b) => [b?.key, b?.blob]));
  const keyMap = new Map(), blobs = [];
  const moveKey = (key, prefix) => {
    if (typeof key !== 'string' || !supplied.get(key)) return null;   // nothing to store: do not point at it
    if (!keyMap.has(key)) {
      let next = key;
      for (let i = 0; i < 50 && takenKeys.has(next); i++) next = String(newKey(prefix));
      takenKeys.add(next);
      keyMap.set(key, next);
      blobs.push({ key: next, blob: supplied.get(key) });
    }
    return keyMap.get(key);
  };

  // plan
  const instMap = new Map(), toAdd = [], adopt = [];
  const standIn = (inst) => (model.getInstrument(project, model.builtinId('cat')) ? model.builtinId('cat') : null);
  let voices = project.instruments.filter((i) => !i.builtin).length;
  for (const id of model.usedInstrumentIds(song)) {
    const inst = model.getInstrument(src, id);
    if (!inst) continue;
    const homeId = model.builtinId(inst.character);
    const home = model.getInstrument(project, homeId);
    if (inst.builtin && inst.id === homeId && home) {
      instMap.set(id, homeId);
      if (deps.adoptSounds) adopt.push([home, inst]);
      continue;
    }
    if (voices >= (deps.maxVoices ?? LIMITS.voices)) {
      warnings.push({ code: 'too-many-voices', detail: inst.character });
      const stand = standIn(inst);                 // the built-in cat sings it (whatever animal it wore)
      if (stand) instMap.set(id, stand);
      continue;
    }
    voices++;
    const copy = JSON.parse(JSON.stringify(inst));
    copy.id = freshId('i', instIds);
    copy.builtin = false;
    copy.sample = copy.kind === 'sample' ? moveKey(copy.sample, PREFIX.wav) : null;
    if (copy.kind === 'sample' && !copy.sample) copy.kind = 'synth';
    copy.faces = list(copy.faces, LIMITS.faces).map((k) => moveKey(k, PREFIX.jpeg)).filter(Boolean);
    instMap.set(id, copy.id);
    toAdd.push(copy);
  }

  // do
  const added = toAdd.map((copy) => model.addInstrument(project, copy).id);
  if (adopt.length) {
    const factory = model.newProject(deps.presets ?? {});
    for (const [home, inst] of adopt) {
      const base = model.getInstrument(factory, home.id)?.preset ?? null;
      const untouched = home.kind === 'synth' && !model.isTweaked(home) && (base == null || home.preset === base);
      if (!untouched || inst.kind !== 'synth') continue;
      if (typeof inst.preset === 'string' && (!deps.presets?.isPreset || deps.presets.isPreset(inst.preset))) model.setPreset(home, inst.preset);
      for (const k of FX_KEYS) model.setFx(home.fx, k, inst.fx?.[k] ?? 0);
      model.setGain(home, inst.gain);
    }
  }
  const taken = (c, e) => project.songs.some((s) => s.color === c && s.emblem === e);
  let look = { color: song.color, emblem: song.emblem };
  if (taken(look.color, look.emblem)) {
    const emblem = model.EMBLEMS.find((e) => !taken(song.color, e));
    if (emblem) look = { color: song.color, emblem };
    else {
      for (const color of model.SONG_COLORS) {
        const free = model.EMBLEMS.find((e) => !taken(color, e));
        if (free) { look = { color, emblem: free }; break; }
      }
    }
  }
  const merged = model.addSong(project, {
    id: freshId('s', new Set(project.songs.map((s) => s.id))),
    ...look,
    tempo: song.tempo,
    bars: song.bars,
    steps: song.steps.map((step) => ({
      cells: step.cells.map((cell) => cell.filter((n) => instMap.has(n.inst)).map((n) => ({ ...n, inst: instMap.get(n.inst) }))),
    })),
  });
  return { songId: merged.id, added, blobs, warnings };
}

// Adds an imported file's songs to an existing project (call it inside store.update). This is what
// "load" means in the app: it only ever adds. Nothing that is in the project is replaced, re-keyed,
// renamed or deleted.
//   - songs are added in the file's order, each with a new id and a colour and emblem nobody is
//     wearing, until the project is full (deps.maxSongs); the ones left over are counted in `left`;
//   - a recorded voice the added songs use comes along as a new instrument with a new id. From a band
//     file every recorded voice comes along, used or not, while there is room (deps.maxVoices);
//     without room its notes go to the built-in of the same character, with a warning;
//   - a recorded voice the project already has (same character, colour, effects, volume, the same
//     sound and the same photos: deps.sameBlob maps an imported blob key to the key, or a Set of the
//     keys, of identical blobs in this project) is used as it is, not copied, so loading one file
//     twice does not fill the tray with twins;
//   - notes for built-in characters go to this project's built-ins. A built-in's sound and photos
//     are taken from the file only where this project's is still as it came AND none of the songs
//     that were here use it: a song that was here never sounds different after a load;
//   - the file's songs (`chains`) are added too, each with a new id and a picture nobody has, while there
//     is room (deps.maxChains; the ones left over are counted in `chainsLeft`). Links to parts that did
//     not fit are left out, and a song with none left is not added. The current song stays the current one
//     (when there was none, the file's becomes it) and link play is not switched on, except with deps.fresh
//     (as it was in the file) or deps.playChain (the first added song becomes the current one, link play on);
//   - deps.fresh says nothing here is the kid's yet (demos isUntouchedStart): then the file's
//     built-in sounds, master effects, backdrop and link play all arrive, and the untouched starter part
//     gives up its place, so a new device ends up with exactly the band that was saved.
// Nothing changes when it fails. Returns
//   { songIds: [id], songMap: { [importedId]: id }, added: [instrumentId], reused: [instrumentId],
//     chainIds: [id], chainsLeft, blobs: [{ key, blob }], left, removed: [songId], warnings: [{ code, detail }] }   or { error }
// with error 'nothing-to-merge', 'no-song' or 'full'. `blobs` is exactly what the project now refers
// to that it did not before, under the keys it uses: they must be in the blob store BEFORE this runs
// on the live project (js/io/actions.js does a dry run on a copy to find out which they are).
//   deps.model (required)  deps.uid  deps.newKey  deps.maxSongs  deps.maxVoices  deps.maxChains
//   deps.presets  deps.sameBlob (Map)  deps.takenKeys  deps.fresh  deps.open (true = show the file's current song)
//   deps.shareKeys (Set): blob keys that are already in the blob store and may be pointed at as they are
//                  (a kept song in the library, js/library); they are never renamed and never in `blobs`
export function mergeBand(project, imported, deps = {}) {
  const { model } = deps;
  const src = imported?.project;
  if (!model || !project || !Array.isArray(project.songs) || !isObj(src) || imported.error) return { error: 'nothing-to-merge' };
  const srcSongs = list(src.songs, 1024).filter((s) => isObj(s) && Array.isArray(s.steps));
  if (!srcSongs.length) return { error: 'no-song' };
  const makeId = typeof deps.uid === 'function' ? deps.uid : model.uid;
  const newKey = typeof deps.newKey === 'function' ? deps.newKey : defaultKey;
  const maxSongs = deps.maxSongs ?? LIMITS.songs;
  const fresh = deps.fresh === true;
  const band = imported.kind !== 'song';

  // how many fit; an untouched starter part gives way to a band, and to one part only if there is no room
  let room = maxSongs - project.songs.length;
  const giveWay = fresh && project.songs.length === 1 && (band || srcSongs.length > room) && room + 1 > 0;
  if (giveWay) room += 1;
  if (room <= 0) return { error: 'full' };
  const taking = srcSongs.slice(0, room);
  const left = srcSongs.length - taking.length;

  const warnings = [];
  const freshId = (prefix, taken) => {
    let id = makeId(prefix);
    for (let i = 0; i < 50 && taken.has(id); i++) id = makeId(prefix);
    taken.add(id);
    return id;
  };
  const instIds = new Set(project.instruments.map((i) => i.id));
  const takenKeys = blobKeysOf(project);
  for (const key of deps.takenKeys ?? []) takenKeys.add(key);
  const supplied = new Map(list(imported.blobs, 1024).map((b) => [b?.key, b?.blob]));
  const same = deps.sameBlob instanceof Map ? deps.sameBlob : new Map();
  const shared = deps.shareKeys instanceof Set ? deps.shareKeys : new Set();
  const keyMap = new Map(), blobs = [];
  const moveKey = (key, prefix) => {
    if (typeof key === 'string' && shared.has(key)) return key;     // already in the blob store, never changes: point at it as it is
    if (typeof key !== 'string' || !supplied.get(key)) return null;   // nothing to store: do not point at it
    if (!keyMap.has(key)) {
      let next = key;
      for (let i = 0; i < 50 && takenKeys.has(next); i++) next = String(newKey(prefix));
      takenKeys.add(next);
      keyMap.set(key, next);
      blobs.push({ key: next, blob: supplied.get(key) });
    }
    return keyMap.get(key);
  };

  // ---- plan the instruments ----
  const usedHere = new Set();                                         // instruments the songs that are staying use
  if (!giveWay) for (const song of project.songs) for (const id of model.usedInstrumentIds(song)) usedHere.add(id);
  const wanted = [];                                                  // imported instrument ids, used ones first
  for (const song of taking) for (const id of model.usedInstrumentIds(song)) if (!wanted.includes(id)) wanted.push(id);
  if (band) for (const inst of list(src.instruments, 1024)) if (isObj(inst) && !wanted.includes(inst.id)) wanted.push(inst.id);
  const usedThere = new Set(taking.flatMap((song) => model.usedInstrumentIds(song)));

  const fxSame = (a, b) => FX_KEYS.every((k) => (a?.[k] ?? 0) === (b?.[k] ?? 0));
  const isSame = (theirs, mine) => { const hit = same.get(theirs); return !!mine && (hit instanceof Set ? hit.has(mine) : hit === mine); };
  const twinOf = (inst) => project.instruments.find((mine) => !mine.builtin && mine.character === inst.character &&
    mine.kind === inst.kind && (mine.hue ?? null) === (inst.hue ?? null) && num(mine.gain, 1) === num(inst.gain, 1) && fxSame(mine.fx, inst.fx) &&
    (inst.kind === 'sample' ? isSame(inst.sample, mine.sample) : mine.preset === inst.preset) &&
    mine.faces.length === inst.faces.length && inst.faces.every((k, i) => isSame(k, mine.faces[i]))) ?? null;

  const instMap = new Map(), toAdd = [], adopt = [], reused = [];
  const standIn = (inst) => (model.getInstrument(project, model.builtinId('cat')) ? model.builtinId('cat') : null);
  let voices = project.instruments.filter((i) => !i.builtin).length;
  for (const id of wanted) {
    const inst = model.getInstrument(src, id);
    if (!inst) continue;
    const homeId = model.builtinId(inst.character);
    const home = model.getInstrument(project, homeId);
    if (inst.builtin && inst.id === homeId && home) {
      instMap.set(id, homeId);
      if (fresh || !usedHere.has(homeId)) adopt.push([home, inst]);
      continue;
    }
    const twin = twinOf(inst);
    if (twin) { instMap.set(id, twin.id); reused.push(twin.id); continue; }
    if (voices >= (deps.maxVoices ?? LIMITS.voices)) {
      warnings.push({ code: 'too-many-voices', detail: inst.character });
      const stand = standIn(inst);                 // the built-in cat sings it (whatever animal it wore)
      if (stand && usedThere.has(id)) instMap.set(id, stand);
      continue;
    }
    voices++;
    const copy = JSON.parse(JSON.stringify(inst));
    copy.id = freshId('i', instIds);
    copy.builtin = false;
    copy.sample = copy.kind === 'sample' ? moveKey(copy.sample, PREFIX.wav) : null;
    if (copy.kind === 'sample' && !copy.sample) copy.kind = 'synth';
    copy.faces = list(copy.faces, LIMITS.faces).map((k) => moveKey(k, PREFIX.jpeg)).filter(Boolean);
    instMap.set(id, copy.id);
    toAdd.push(copy);
  }

  // ---- do ----
  const added = toAdd.map((copy) => model.addInstrument(project, copy).id);
  if (adopt.length) {
    const factory = model.newProject(deps.presets ?? {});
    for (const [home, inst] of adopt) {
      const base = model.getInstrument(factory, home.id)?.preset ?? null;
      const untouched = home.kind === 'synth' && !model.isTweaked(home) && (base == null || home.preset === base);
      if (untouched && inst.kind === 'synth') {
        if (typeof inst.preset === 'string' && (!deps.presets?.isPreset || deps.presets.isPreset(inst.preset))) model.setPreset(home, inst.preset);
        for (const k of FX_KEYS) model.setFx(home.fx, k, inst.fx?.[k] ?? 0);
        model.setGain(home, inst.gain);
      }
    }
  }

  const removed = [];
  if (giveWay) removed.push(...project.songs.splice(0).map((s) => s.id));
  const taken = (c, e) => project.songs.some((s) => s.color === c && s.emblem === e);
  const songIdsTaken = new Set([...project.songs.map((s) => s.id), ...removed]);
  const songMap = {}, songIds = [];
  for (const song of taking) {
    let look = { color: song.color, emblem: song.emblem };
    if (taken(look.color, look.emblem)) {
      const emblem = model.EMBLEMS.find((e) => !taken(song.color, e));
      if (emblem) look = { color: song.color, emblem };
      else {
        for (const color of model.SONG_COLORS) {
          const free = model.EMBLEMS.find((e) => !taken(color, e));
          if (free) { look = { color, emblem: free }; break; }
        }
      }
    }
    const merged = model.addSong(project, {
      id: freshId('s', songIdsTaken),
      ...look,
      tempo: song.tempo,
      bars: song.bars,
      steps: song.steps.map((step) => ({
        cells: step.cells.map((cell) => cell.filter((n) => instMap.has(n.inst)).map((n) => ({ ...n, inst: instMap.get(n.inst) }))),
      })),
    });
    songMap[song.id] = merged.id;
    songIds.push(merged.id);
  }
  if (left) warnings.push({ code: 'too-many-songs', detail: String(left) });

  if (giveWay) { project.chains = []; project.currentChainId = null; project.chainOn = false; }
  const hadChains = project.chains.length > 0;
  const chainIds = [];
  let chainsLeft = 0;
  for (const c of list(src.chains, 64)) {
    const links = list(c?.links, 1024).map((id) => songMap[id]).filter(Boolean);
    if (!links.length) continue;
    const made = model.addChain(project, { emblem: c.emblem, links }, { max: deps.maxChains ?? LIMITS.chains });
    if (!made) { chainsLeft++; continue; }
    chainIds.push(made.id);
    if (!hadChains && c.id === src.currentChainId) model.selectChain(project, made.id);
  }
  if (chainsLeft) warnings.push({ code: 'too-many-chains', detail: String(chainsLeft) });
  if (deps.playChain && chainIds.length) {
    model.selectChain(project, chainIds[0]);
    model.setChainOn(project, true);
  } else if (fresh && !hadChains) model.setChainOn(project, src.chainOn === true);
  if (fresh && band) {
    for (const k of FX_KEYS) model.setFx(project.masterFx, k, src.masterFx?.[k] ?? 0);
    if (typeof src.backdrop === 'string' && src.backdrop) project.backdrop = src.backdrop;
  }
  if (deps.open || giveWay || !model.getSong(project, project.currentSongId)) {
    project.currentSongId = songMap[imported.songId ?? src.currentSongId] ?? songIds[0];
  }
  return { songIds, songMap, chainIds, chainsLeft, added, reused, blobs, left, removed, warnings };
}

// ---------- DOM helpers (the only part that needs a browser) ----------
// scraggle-band-20261223-1530.scraggle
export function bandFilename(kind = 'band', date = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}`;
  return `scraggle-${kind === 'song' ? 'song' : 'band'}-${stamp}${BAND_EXT}`;
}

// Hands the file to the browser's own save or download flow. Call it from a tap. Returns false when
// there is no document to do it with.
export function downloadBlob(blob, filename = bandFilename()) {
  const doc = globalThis.document;
  if (!doc?.body || !blob) return false;
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);                 // iOS needs the URL to outlive the tap
  return true;
}

// Saving on a phone: the share sheet ("Save to Files", send to a grown-up) when the browser will take
// this file there, otherwise a plain download. Only touch devices are offered the sheet: on a desktop
// a download is what people expect. Call it from a tap. Resolves to 'share', 'download', 'cancel'
// (the kid closed the sheet) or 'none'.
// Guesses, untested on real phones: iOS Safari accepts any file in canShare; Android Chrome only
// shares file types it knows, says no to .scraggle in canShare, and so takes the download path.
export async function shareOrDownload(blob, filename = bandFilename(), env = globalThis) {
  const nav = env.navigator;
  let touch = false;
  try { touch = !!env.matchMedia?.('(pointer: coarse)').matches; } catch { touch = false; }
  if (touch && blob && typeof env.File === 'function' && typeof nav?.canShare === 'function' && typeof nav.share === 'function') {
    let file = null, can = false;
    try { file = new env.File([blob], filename, { type: blob.type || BAND_MIME }); can = nav.canShare({ files: [file] }) === true; } catch { can = false; }
    if (can) {
      try { await nav.share({ files: [file] }); return 'share'; }
      catch (err) { if (err?.name === 'AbortError') return 'cancel'; }      // anything else (the tap got too old, no permission): download
    }
  }
  return (env.downloadBlob ?? downloadBlob)(blob, filename) ? 'download' : 'none';
}

// What to put in <input accept>. Phone file choosers only list types the phone itself knows, and a
// .scraggle file is plain "data" to them: iOS greys out files for an extension it has no type for, and
// Android filters by MIME type, which for an unknown extension depends on how the file arrived. So
// on phones and tablets the chooser is left unfiltered (importBand turns down anything that is not
// a band); elsewhere the filter narrows it to band files.
export function acceptFor(accept = BAND_ACCEPT, nav = globalThis.navigator) {
  const ua = String(nav?.userAgent ?? '');
  const apple = /iP(hone|ad|od)/.test(ua) || (nav?.platform === 'MacIntel' && nav?.maxTouchPoints > 1);
  return apple || /Android/i.test(ua) ? '' : accept;
}

// Opens the system file chooser. Call it from a tap. Resolves to the File the kid picked, or null if
// they backed out. Browsers that do not tell the page about a cancelled chooser (before Chrome 113,
// Safari 16.4, Firefox 91) leave the promise waiting, so never block the screen on it; asking again
// settles the earlier request with null.
let pendingPick = null;
export function pickFile(accept = BAND_ACCEPT) {
  pendingPick?.(null);
  return new Promise((resolve) => {
    const doc = globalThis.document;
    if (!doc?.body) { resolve(null); return; }
    const input = doc.createElement('input');
    input.type = 'file';
    const filter = acceptFor(accept);
    if (filter) input.accept = filter;
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    input.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    let done = false;
    const finish = (file) => {
      if (done) return;
      done = true;
      if (pendingPick === finish) pendingPick = null;
      input.remove();
      resolve(file ?? null);
    };
    pendingPick = finish;
    input.addEventListener('change', () => finish(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => finish(null));
    doc.body.append(input);                                          // iOS only opens the chooser for an input in the page
    input.click();
  });
}
