// The whole save as one string that can be copied and pasted (CONTRACT.md section 15). Pure: no DOM, no clock. Tests: dev/save-test.mjs.
//   PQ1.<z or p><length>.<checksum>.<body>        for example  PQ1.z1f4.k3j9x0.7VrbctpI...
//   PQ1       the tag, and the version of this way of writing. A change here makes it PQ2; PQ1 must stay readable for good: people keep these strings.
//   z or p    the body is JSON packed with deflate, or plain JSON (a browser that cannot pack)
//   length    of the body, in letters, base 36: so a string that was cut off is told from a damaged one, and words pasted behind it do no harm
//   checksum  CRC-32 of the body's letters, base 36
//   body      base64url. The JSON: { at: when it was made (ms), save: what is in localStorage (main.js) }
// It guards against accidents, not against cheats.
const TAG = 'PQ', VERSION = 1, MOST = 4e6;      // MOST: letters of JSON. Nothing real comes near
export class SaveStringError extends Error { constructor(why) { super(why); this.why = why; } }
const no = (why) => { throw new SaveStringError(why); };

const crc = (s) => { let c = -1; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i); for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ((c ^ -1) >>> 0).toString(36); };
const toText = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode(...bytes.subarray(i, i + 4096)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const packer = () => { try { return new CompressionStream('deflate-raw'); } catch { return null; } };

/** -> Promise of the string */
export async function writeSaveString(save, at) {
  const bytes = new TextEncoder().encode(JSON.stringify({ at, save })), p = packer(), body = toText(p ? await through(bytes, p) : bytes);
  return `${TAG}${VERSION}.${p ? 'z' : 'p'}${body.length.toString(36)}.${crc(body)}.${body}`;
}

/** Only what a save is made of: ids, numbers and the like. A string may come from anybody, and some of its words end up on the screen. */
function plain(v) {
  if (typeof v === 'string') return /^[\w ./:,+-]*$/.test(v);
  if (v && typeof v === 'object') return Object.entries(v).every(([k, w]) => k !== '__proto__' && plain(k) && plain(w));
  return true;
}

/** What was pasted (with spaces, line breaks, quotes or words around it) -> Promise of { at, save }. Throws a SaveStringError whose why is
 *  'empty', 'none' (no save in there), 'newer' (made by a later version), 'cut' (the end is missing), 'damaged' or 'old' (this browser cannot unpack). */
export async function readSaveString(text) {
  const s = String(text == null ? '' : text).replace(/\u2014/g, '--').replace(/[\u2010-\u2013\u2212]/g, '-').replace(/[^\w.-]/g, '');      // (some apps make long dashes of two short ones)
  if (!s) no('empty');
  const tag = /PQ(\d+)\./.exec(s); if (!tag) no('none');
  if (+tag[1] > VERSION) no('newer');
  const m = /PQ1\.([zp])([0-9a-z]+)\.([0-9a-z]+)\.([\w-]*)/.exec(s); if (!m) no(/PQ1\.[^.]*(\.[^.]*)?$/.test(s) ? 'cut' : 'damaged');
  const n = parseInt(m[2], 36), body = m[4].slice(0, n);
  if (body.length < n) no('cut');
  if (crc(body) !== m[3]) no('damaged');
  let out; try {
    let bytes = toBytes(body);
    if (m[1] === 'z') { let u; try { u = new DecompressionStream('deflate-raw'); } catch { no('old'); } bytes = await through(bytes, u); }
    if (bytes.length > MOST) no('damaged');
    out = JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) { if (e instanceof SaveStringError) throw e; no('damaged'); }
  const g = out && out.save && out.save.game;
  if (!g || typeof g !== 'object' || !g.you || !g.kitchen || !plain(out)) no('damaged');
  return { at: Number.isFinite(out.at) ? out.at : 0, save: out.save };
}
