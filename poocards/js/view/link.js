// The address of a card. Everything on it rides in the address itself (io.link.pack) but poo painted by hand, which is a picture: a small
// copy of it goes along, as large as the budget allows, and is soft when the card is seen big. What did not fit is said.
import { faceList, ownPics, FACE_IDS } from '../core/model.js';

/** characters all the small pictures of one card may take in the address (4 characters carry 3 bytes) */
export const PAINT_BUDGET = 6000;
const TRIES = [[360, 0.5], [280, 0.45], [220, 0.4], [170, 0.35], [130, 0.3]];

function small(pic, side, q) {
  const k = side / Math.max(pic.width, pic.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(pic.width * k)); c.height = Math.max(1, Math.round(pic.height * k));
  // halved in steps, or a big picture shrunk at once comes out ragged
  let s = pic, w = pic.width, h = pic.height; while (w > c.width * 2) { const n = document.createElement('canvas'); n.width = w = Math.max(c.width, w >> 1); n.height = h = Math.max(c.height, h >> 1); n.getContext('2d').drawImage(s, 0, 0, w, h); s = n; }
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height); return c.toDataURL('image/webp', q);
}
/** -> { url, length, dropped: [text], softened: [text] } */
export async function makeLink(card, io, { budget = PAINT_BUDGET, origin = location.origin } = {}) {
  const pictures = {}, dropped = [], softened = [], shown = new Map(faceList(card).map((f) => [f.id, f.name])), seen = FACE_IDS.filter((f) => shown.has(f));
  // the faces of a folded card that this fold does not have are not looked at, and need not travel
  const trim = { ...card, faces: Object.fromEntries(FACE_IDS.map((f) => [f, shown.has(f) ? card.faces[f] : { bg: { id: 'none', colors: [], seed: 1 }, items: [] }])) };
  // pictures of the maker's own never travel: an address has no room for them, and nothing is ever sent anywhere
  const own = ownPics(card); if (own) { for (const f of seen) trim.faces[f] = { ...trim.faces[f], items: trim.faces[f].items.filter((i) => i.t !== 'pic') }; dropped.push(own > 1 ? `Your ${own} own pictures were left out: they cannot go in a link.` : 'Your own picture was left out: it cannot go in a link.'); }
  const paint = seen.flatMap((f) => trim.faces[f].items.filter((i) => i.t === 'pnt' && i.key && !i.auto).map((i) => ({ key: i.key, name: shown.get(f) })));
  let left = budget; for (const [n, p] of paint.entries()) {
    let pic = null; try { pic = await io.images.get(p.key); } catch { /* it is gone */ } const share = left / (paint.length - n); let url = null;
    if (pic) for (const [side, q] of TRIES) { const u = small(pic, side, q); if (u.startsWith('data:image/webp') && u.length <= share) { url = u; break; } }      // a browser that writes no WebP answers with a PNG, which is far too heavy
    if (url) { pictures[p.key] = url; left -= url.length; softened.push(`The poo you painted on "${p.name}" travels as a small picture, so it looks softer there.`); } else dropped.push(`The poo you painted by hand on "${p.name}" is too big for a link and was left out.`);
  }
  const url = origin + '/poocards/#c=' + await io.link.pack(trim, { pictures }); return { url, length: url.length, dropped, softened };
}
