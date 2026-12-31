// Card Shop, PRINT: the pages of a plan as pictures, the test sheet, the page the browser prints, and small file helpers.
import { pageList } from './layout.js';

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export const nextTurn = () => new Promise((r) => setTimeout(r, 0));

/** one side of a sheet, drawn at ppi into a canvas. faces: { front: canvas, ... }. Everything lies on whole pixels, so two faces never show a hair of white between them */
export function drawSide(side, faces, ppi) {
  const c = canvasOf(side.w * ppi, side.h * ppi), g = c.getContext('2d'), at = (v) => Math.round(v * ppi); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
  for (const p of side.places) {
    const img = faces[p.face]; if (!img) continue; const x = at(p.x), y = at(p.y), w = at(p.x + p.w) - x, h = at(p.y + p.h) - y;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); if (p.rot) { g.translate(x + w, y + h); g.rotate(Math.PI); g.drawImage(img, 0, 0, w, h); } else g.drawImage(img, x, y, w, h); g.restore();
  }
  // past the cut: the last row of the picture carried on a little way, so a cut that is a hair off shows colour and not white
  const x0 = at(Math.min(...side.places.map((p) => p.x))), x1 = at(Math.max(...side.places.map((p) => p.x + p.w))), y0 = at(Math.min(...side.places.map((p) => p.y))), y1 = at(Math.max(...side.places.map((p) => p.y + p.h))), bx = at(side.bleed.x), by = at(side.bleed.y);
  g.imageSmoothingEnabled = false;      // stretched smoothly, the strip would fade out at its rim
  if (bx) { g.drawImage(c, x0, y0, 1, y1 - y0, x0 - bx, y0, bx, y1 - y0); g.drawImage(c, x1 - 1, y0, 1, y1 - y0, x1, y0, bx, y1 - y0); }
  if (by) { g.drawImage(c, x0 - bx, y0, x1 - x0 + 2 * bx, 1, x0 - bx, y0 - by, x1 - x0 + 2 * bx, by); g.drawImage(c, x0 - bx, y1 - 1, x1 - x0 + 2 * bx, 1, x0 - bx, y1, x1 - x0 + 2 * bx, by); }
  for (const m of side.marks) { g.beginPath(); g.lineWidth = Math.max(ppi < 120 ? 2 : 1, ppi / 100); g.strokeStyle = m.kind === 'cut' ? '#000' : '#555'; g.setLineDash(m.kind === 'fold' ? [ppi * 0.03, ppi * 0.025] : []); g.moveTo(m.x1 * ppi, m.y1 * ppi); g.lineTo(m.x2 * ppi, m.y2 * ppi); g.stroke(); }
  return c;
}
/** how finely a side can be drawn: what was asked for, unless the page would pass 16 megapixels (an iPhone refuses more) */
export const finest = (side, dpi) => Math.min(dpi, Math.floor(Math.sqrt(16e6 / (side.w * side.h))));

export const blobOf = (canvas, type, q) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('This device could not make the picture (it may be short of memory).'))), type, q));
/** a PNG that knows how big it is on paper: most programs read this and print it at its true size */
export async function pngOf(canvas, dpi) {
  const b = new Uint8Array(await (await blobOf(canvas, 'image/png')).arrayBuffer()), part = new Uint8Array(21), v = new DataView(part.buffer), ppm = Math.round(dpi / 0.0254);
  v.setUint32(0, 9); part.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); part[16] = 1; let crc = ~0; for (const x of part.subarray(4, 17)) { crc ^= x; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1; } v.setUint32(17, ~crc >>> 0);
  return new Blob([b.subarray(0, 33), part, b.subarray(33)], { type: 'image/png' });      // right after the first part (IHDR), where it has to stand
}

/* ---------- the test sheet ---------- */
/** two sides, the shape of the pages this card will be printed on: [{ name, w, h, landscape, canvas }] */
export function testSheet({ w, h, landscape, mm }, ppi) {
  const font = (px, b = 900) => `${b} ${px * ppi}px "Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif`;
  const side = (n) => {
    const c = canvasOf(w * ppi, h * ppi), g = c.getContext('2d'), I = (v) => v * ppi, ink = n === 1 ? '#0B6E78' : '#C2185B', cx = w / 2; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const text = (t, x, y, px, col = ink, b) => { g.fillStyle = col; g.font = font(px, b); g.fillText(t, I(x), I(y)); };
    for (const [m, s] of [[0.125, 'A'], [0.25, 'B']]) { g.strokeStyle = ink; g.lineWidth = I(0.012); g.setLineDash(s === 'A' ? [I(0.05), I(0.05)] : []); g.strokeRect(I(m), I(m), I(w - 2 * m), I(h - 2 * m)); } g.setLineDash([]);
    const L = n === 1 ? 'ABCD' : 'EFGH'; for (let i = 0; i < 4; i++) text(L[i], i % 2 ? w - 0.75 : 0.75, i < 2 ? 1.05 : h - 0.55, 0.7);
    const ax = cx, ay = 0.5, s = Math.min(1, h / 8.5); g.fillStyle = ink; g.beginPath(); for (const [x, y] of [[0, 0], [0.95, 1], [0.4, 1], [0.4, 1.9], [-0.4, 1.9], [-0.4, 1], [-0.95, 1]]) g.lineTo(I(ax + x * s), I(ay + y * s)); g.closePath(); g.fill();
    let y = ay + 2.35 * s; text('THIS WAY UP', cx, y, 0.34 * s); y += 0.62 * s; text('SIDE ' + n, cx, y, 0.6 * s);
    const lines = n === 1 ? ['Look at this side, with the arrow pointing up.', 'Turn the sheet over SIDEWAYS, like the page of a book.', 'Does the arrow on side 2 point up or down?', 'Tell Card Shop, and it lays out your card to match.'] : ['Did you turn the sheet over sideways, like a page?', 'Arrow pointing up: choose "Up" in Card Shop.', 'Arrow pointing down: choose "Down" in Card Shop.', 'Printed on top of side 1? Next time put the paper in the other way up.'];
    const px = Math.min(0.23 * s, (w - 1) / 34); y += 0.45 * s; for (const t of lines) { text(t, cx, y, px, '#222', 700); y += px * 1.55; }
    if (n === 1) { // a ruler: is it really printed at 100%?
      const long = mm ? 10 / 2.54 : 4, parts = mm ? 10 : 8, x0 = cx - long / 2, ry = Math.min(h - 0.95, y + 0.3); g.strokeStyle = '#222'; g.lineWidth = I(0.015); g.beginPath(); g.moveTo(I(x0), I(ry)); g.lineTo(I(x0 + long), I(ry)); for (let i = 0; i <= parts; i++) { const x = x0 + (long * i) / parts; g.moveTo(I(x), I(ry)); g.lineTo(I(x), I(ry - (i % (mm ? 5 : 2) ? 0.1 : 0.2))); } g.stroke();
      text(`This line is ${mm ? '10 cm' : '4 inches'} long. If yours is shorter, the printer is set to "Fit": choose 100%.`, cx, ry + 0.25, Math.min(0.15, px), '#222', 700);
    }
    text('Outer dashed box missing? That is normal. Inner box missing on a side? Your printer needs a wider margin.', cx, h - 0.33, Math.min(0.12, (w - 2.4) / 56), '#222', 700);
    return { name: 'Side ' + n, title: 'Side ' + n, w, h, landscape, canvas: c };
  };
  return [side(1), side(2)];
}

/* ---------- printing ---------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** the page the browser prints: one picture to a sheet side, exactly the paper's size. A hair less tall than the paper, or some browsers add an empty page after each */
export const printHTML = (sides, urlOf, title) => { const { w, h } = sides[0]; return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:${w.toFixed(4)}in ${h.toFixed(4)}in;margin:0}html,body{margin:0;padding:0;background:#fff}
section{width:${w.toFixed(4)}in;height:${(h - 0.01).toFixed(4)}in;overflow:hidden;break-after:page;page-break-after:always;break-inside:avoid}section:last-child{break-after:auto;page-break-after:auto}img{display:block;width:${w.toFixed(4)}in;height:${h.toFixed(4)}in;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${sides.map((s) => `<section><img src="${urlOf(s)}" alt=""></section>`).join('')}</body></html>`; };
/** an iframe off the screen, the pictures loaded, then its own print() (the book generator's way) */
export async function printPages(sides, blobs, title) {
  const urls = new Map([...blobs].map(([s, b]) => [s, URL.createObjectURL(b)])), f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1300px;height:1000px;border:0';
  let done = false; const clear = () => { if (done) return; done = true; f.remove(); for (const u of urls.values()) URL.revokeObjectURL(u); };
  try {
    const up = new Promise((r) => { f.onload = r; }); f.srcdoc = printHTML(sides, (s) => urls.get(s), title); document.body.append(f); await up;
    await Promise.all([...f.contentDocument.images].map((i) => (i.decode ? i.decode() : new Promise((r) => { if (i.complete) r(); else i.onload = i.onerror = r; }))));
    f.contentWindow.addEventListener('afterprint', () => setTimeout(clear, 1000)); f.contentWindow.focus(); f.contentWindow.print(); setTimeout(clear, 120000);      // a phone returns at once and reads the page later
  } catch (e) { clear(); throw e; }
}

/* ---------- PDF ---------- */
let pdfLib = null;
const loadPDF = () => (pdfLib ||= new Promise((ok, no) => { if (window.jspdf) return ok(window.jspdf); const s = document.createElement('script'); s.src = new URL('../../vendor/jspdf.umd.min.js', import.meta.url).href; s.onload = () => (window.jspdf ? ok(window.jspdf) : no(new Error('The PDF maker did not start.'))); s.onerror = () => { pdfLib = null; s.remove(); no(new Error('The PDF maker did not load. Are you offline?')); }; document.head.append(s); }));
/** pages exactly the paper's size. duplex: 'long' | 'short' | null, handed to the reader's print window as its first choice, with "actual size" */
export async function pdfOf(sides, blobs, { title, duplex }) {
  const { jsPDF } = await loadPDF(), bytes = new Map(); for (const [s, b] of blobs) bytes.set(s, new Uint8Array(await b.arrayBuffer()));
  const of = (s) => [[s.w * 72, s.h * 72], s.w > s.h ? 'l' : 'p'], [size, way] = of(sides[0]), doc = new jsPDF({ unit: 'pt', format: size, orientation: way, compress: false }), names = [...bytes.keys()];
  doc.setProperties({ title, creator: 'poopfriends.com Card Shop' }); doc.viewerPreferences({ PrintScaling: 'None', ...(duplex ? { Duplex: duplex === 'long' ? 'DuplexFlipLongEdge' : 'DuplexFlipShortEdge' } : { Duplex: 'Simplex' }) });
  sides.forEach((s, i) => { if (i) doc.addPage(...of(s)); doc.addImage(bytes.get(s), 'JPEG', 0, 0, s.w * 72, s.h * 72, 'side' + names.indexOf(s)); });      // the same name: a copy adds a page, not another picture
  return doc.output('blob');
}
export { pageList };
