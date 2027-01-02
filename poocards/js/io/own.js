// Pictures of the maker's own, used as things on a card (the owner, 2027-01-01: "import my own .png files as things"). They live in this browser
// only ('<name>-own', one store 'pics'), and are never sent anywhere: a link cannot carry them (js/view/link.js says so).
//   record: { key, name, w, h, added, blob, listed }      listed false: taken out of "Mine", but a card still uses it
// A picture is always drawn anew before it is kept: too big becomes smaller, and whatever a camera wrote into the file (place, time) is gone.
const NOT = 'That is not a picture this shop can use. A PNG works best; a JPEG or WebP is fine too.', BIG = 'That picture is too big. Try a smaller one.', SPOILT = 'That picture is damaged and cannot be opened.';
export const LONGEST = 2400;
const kindOf = (b) => (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? 'image/png' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 ? 'image/webp' : null);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const small = () => (navigator.deviceMemory || 8) <= 3 || (matchMedia?.('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600);

export function createOwn({ open, why, uid, onput }) {
  let store = null; const db = () => (store ||= open()), bare = ({ blob, ...r }) => { void blob; return r; }, spare = new Map();
  const get = async (key) => spare.get(key) || (await db().get('pics', key).catch(() => null)) || null;
  const nameOf = async (blob) => { try { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())); return 'own.' + [...d.slice(0, 12)].map((v) => v.toString(16).padStart(2, '0')).join(''); } catch { return uid('own.'); } };      // the same picture twice is one picture
  /** keep a finished picture. listed: show it in "Mine" */
  async function keep(blob, { name = 'My picture', listed = false, w, h } = {}) {
    const key = await nameOf(blob), had = await get(key); if (!w) { const p = await createImageBitmap(blob); w = p.width; h = p.height; p.close?.(); }
    const r = { key, name: String(name).slice(0, 80) || 'My picture', w, h, added: Date.now(), blob, listed: listed || !!had?.listed }; if (had && had.listed === r.listed && !listed) return bare(had);
    try { await db().put([['pics', key, r]]); spare.delete(key); } catch (e) { spare.set(key, r); if (listed) { const x = why(e); spare.delete(key); throw new Error('There is no room left in this browser for another picture.', { cause: x }); } }
    onput(key); return bare(r);
  }
  return {
    /** the ones in "Mine", newest first */
    async list() { return [...(await db().all('pics')), ...spare.values()].filter((r) => r.listed).sort((a, b) => b.added - a.added).map(bare); },
    async get(key) { const r = await get(key); return r && bare(r); }, async blob(key) { return (await get(key))?.blob || null; }, keep,
    /** a file the maker chose -> its record. Rejects with words to show. */
    async add(file, { longest = small() ? 1600 : LONGEST } = {}) {
      if (!file || !file.size) throw new Error(NOT); if (file.size > 60e6) throw new Error(BIG);
      const head = new Uint8Array(await file.slice(0, 32).arrayBuffer()), kind = kindOf(head); if (!kind) throw new Error(NOT);
      if (kind === 'image/png') { const v = new DataView(head.buffer); if (head.length < 24) throw new Error(SPOILT); if (v.getUint32(16) * v.getUint32(20) > 110e6 || Math.max(v.getUint32(16), v.getUint32(20)) > 16000) throw new Error(BIG); }
      let p; try { p = await createImageBitmap(new Blob([file], { type: kind })); } catch { throw new Error(SPOILT); }
      const k = Math.min(1, longest / Math.max(p.width, p.height)), W = Math.max(1, Math.round(p.width * k)), H = Math.max(1, Math.round(p.height * k)); let s = p, w = p.width, h = p.height;
      while (w > W * 2 || h > H * 2) { const n = canvas(w = Math.max(W, w >> 1), h = Math.max(H, h >> 1)), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); s = n; }      // in steps, or it comes out ragged
      const c = canvas(W, H), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, H); p.close?.();
      const jpg = kind === 'image/jpeg', blob = await new Promise((ok) => c.toBlob(ok, jpg ? 'image/jpeg' : 'image/png', 0.92)); if (!blob) throw new Error(SPOILT);
      return keep(blob, { name: (file.name || '').replace(/\.\w+$/, ''), listed: true, w: W, h: H });
    },
    /** out of "Mine". A card that has it keeps it; if none does, it is thrown away the next time the shop opens (undo may still want it now) */
    async unlist(key) { const r = await get(key); if (!r) return; r.listed = false; await db().put([['pics', key, r]]).catch(() => {}); },
    async tidy(used) { const old = (await db().all('pics')).filter((r) => !r.listed && !used.has(r.key)); await db().del(old.map((r) => ['pics', r.key])); return old.length; },
  };
}
