// Card Shop, PRINT: from a card to paper. CONTRACT.md 3.4; what was settled here is in NOTES.md.
import { inches } from '../core/catalog.js';
import { plan, methods, pageList } from './layout.js';
import { drawSide, finest, blobOf, pngOf, testSheet, printPages, pdfOf, nextTurn } from './sheet.js';
import { openPanel } from './panel.js';
export { plan, methods };

const NAMES = { front: 'front', inL: 'inside-left', inR: 'inside-right', back: 'back' };
export const fileName = (card) => (card.name || 'card').normalize('NFKD').replace(/[^\w -]+/g, '').trim().replace(/[ _]+/g, '-').toLowerCase().slice(0, 50) || 'card';
/** a phone: fewer dots (memory), and the PDF first */
export const isPhone = () => matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 700;

export function createPrint({ render, phone } = {}) {
  const small = () => (phone === undefined ? isPhone() : phone), dpi = () => (small() ? 200 : 300);

  /** every different side of the plan as a JPEG or PNG; onstep(done, all) as it goes */
  async function sidesOf(card, p, make, onstep = () => {}) {
    const out = new Map(), all = p.sheets.reduce((n, s) => n + s.places.length, 0); let done = 0;
    for (const s of p.sheets) {
      const d = finest(s, dpi()), faces = {}; for (const a of s.places) { onstep(done, all); faces[a.face] = await render(card, a.face, Math.round(a.w * d), Math.round(a.h * d)); done++; await nextTurn(); }
      const page = drawSide(s, faces, d); for (const c of Object.values(faces)) if (c.tagName === 'CANVAS' && !c.isConnected) c.width = c.height = 0;      // give the memory back at once: Safari keeps it otherwise
      out.set(s, await make(page, d)); page.width = page.height = 0;
    }
    onstep(all, all); return out;
  }
  const jpeg = (c) => blobOf(c, 'image/jpeg', 0.92);
  const planned = (card, opts) => { const p = plan(card, opts); if (p.refused) throw new Error(p.refused); return p; };

  const self = {
    /** opts as plan(), and part: 'first' | 'second' for one side at a time by hand */
    async pdf(card, opts = {}, onstep) { const p = planned(card, opts), blobs = await sidesOf(card, p, jpeg, onstep); return pdfOf(pageList(p, opts.part), blobs, { title: card.name, duplex: p.method === 'duplex' ? p.flip : null }); },
    async print(card, opts = {}, onstep) { const p = planned(card, opts), pages = pageList(p, opts.part), blobs = await sidesOf(card, { ...p, sheets: p.sheets.filter((s) => pages.includes(s)) }, jpeg, onstep); await printPages(pages, blobs, card.name); },
    async pngs(card, opts = {}, onstep = () => {}) {
      const p = planned(card, opts), d = dpi(), u = card.size.unit, w = inches(card.size.w, u), h = inches(card.size.h, u), ids = card.size.fold === 'none' ? ['front', 'back'] : ['front', 'inL', 'inR', 'back'], base = fileName(card), out = [], all = ids.length + p.sheets.length;
      for (const id of ids) { onstep(out.length, all); const k = finest({ w, h }, d), c = await render(card, id, Math.round(w * k), Math.round(h * k)); out.push({ name: `${base}-${NAMES[id]}.png`, title: id === 'inL' || id === 'inR' ? (card.size.fold === 'top' ? (id === 'inL' ? 'Inside, top' : 'Inside, bottom') : id === 'inL' ? 'Inside, left' : 'Inside, right') : id === 'front' ? 'Front' : 'Back', blob: await pngOf(c, k) }); await nextTurn(); }
      const sheets = await sidesOf(card, p, pngOf, (a, b) => onstep(ids.length + (a / b) * p.sheets.length, all)); for (const [s, blob] of sheets) out.push({ name: `${base}-page-${s.title.toLowerCase().replace(/\W+/g, '-')}.png`, title: 'Whole page: ' + s.title, blob });
      return out;
    },
    /** the test sheet for the page this card will be printed on. how: 'print' | 'pdf'; opts.part as above */
    async test(card, opts = {}, how = 'print') {
      const p = planned(card, opts), s = p.sheets[0], sides = testSheet({ w: s.w, h: s.h, landscape: s.landscape, mm: p.paper.id[0] === 'a' || card.size.unit === 'mm' }, finest(s, 150)), blobs = new Map(); for (const t of sides) { blobs.set(t, await jpeg(t.canvas)); t.canvas.width = 0; }
      const pages = opts.part === 'first' ? [sides[0]] : opts.part === 'second' ? [sides[1]] : sides, title = 'Card Shop test sheet';
      return how === 'pdf' ? pdfOf(pages, blobs, { title, duplex: p.method === 'duplex' ? p.flip : null }) : printPages(pages, blobs, title);
    },
    /** the print panel, over the whole window. Resolves when it is closed. */
    open(card, host = document.body) { return openPanel({ card, host, print: self, render, phone: small() }); },
    fileName,
  };
  return self;
}
