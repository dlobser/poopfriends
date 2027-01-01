// The lettering: laying a line of words out, and pressing it out of clay on a small canvas of its own that is then only copied.

export const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const INK = { edge: '#2b1026', bone: ['#fffaf0', '#ecdcc0'], pink: ['#ff62a2', '#e3186b'], yellow: ['#ffd65c', '#f3a81c'], ink: ['#5a3449', '#341a2b'] };
export const fontOf = (px) => `900 ${px}px ${FONT}`;

export function sheet(w, h) {
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return new OffscreenCanvas(w, h);
}
// in the worker the drawing is done by the processor: the graphics chip is busy with the show, and a heap of blurs on it stops the picture
const QUIET = typeof document === 'undefined' ? { willReadFrequently: true } : undefined;
export const pen = (c) => c.getContext('2d', QUIET);
let ruler = null;
const REF = 100;                                  // everything is measured at 100 px and scaled, so the breaks are the same at every size of canvas
const rule = () => { if (!ruler) ruler = pen(sheet(8, 8)); ruler.font = fontOf(REF); return ruler; };
/** width in em */
export const wide = (text) => rule().measureText(text).width / REF;

const RTL = /^[^\p{L}]*[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}]/u;
const TIGHT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Khmer}\p{Script=Lao}\p{Script=Myanmar}]/u;      // written without spaces: may break between words, or signs
const NOSTART = /^[、。，．！？!?,.:;)\]」』）ーゃゅょっャュョッ]/u;
let bySign = null, byWord = null;
const split = (text, word) => {
  try { const s = word ? (byWord ??= new Intl.Segmenter(undefined, { granularity: 'word' })) : (bySign ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' })); return [...s.segment(text)].map((x) => x.segment); } catch { return [...text]; }
};
// the pieces a line may be broken between: [{ c0, c1, w, cut (a new row may start here) }]
function pieces(text, c0) {
  const out = [];
  for (const m of text.matchAll(/\S+\s*|\s+/gu)) {
    let c = c0 + m.index;
    const bits = TIGHT.test(m[0]) ? split(m[0], true) : [m[0]];
    for (const b of bits) { if (out.length && NOSTART.test(b)) { const p = out[out.length - 1]; p.c1 += b.length; p.s += b; } else out.push({ c0: c, c1: c + b.length, s: b }); c += b.length; }
  }
  for (const p of out) p.w = wide(p.s);
  return out;
}
// n rows whose longest is as short as it can be
function rowsOf(list, n) {
  const K = list.length; if (n > K) return null;
  const sum = [0]; for (const p of list) sum.push(sum[sum.length - 1] + p.w);
  let best = [0]; for (let j = 1; j <= K; j++) best[j] = sum[j]; const from = [];
  for (let r = 2; r <= n; r++) { const b = [], f = []; for (let j = r; j <= K; j++) { b[j] = Infinity; for (let i = r - 1; i < j; i++) { const v = Math.max(best[i], sum[j] - sum[i]); if (v <= b[j]) { b[j] = v; f[j] = i; } } } best = b; from[r] = f; }
  const cuts = [K]; for (let r = n, j = K; r >= 2; r--) { j = from[r][j]; cuts.unshift(j); } cuts.unshift(0);
  return cuts.slice(1).map((e, k) => list.slice(cuts[k], e));
}

/**
 * Lay a text out in a width. All in px for a letter size of `size`: -> { size, rows: [{ text, c0, c1, w }], w, h, lead, rtl }
 * One row if shrinking a little is enough, then two, then three; past that everything shrinks.
 */
export function layout(text, maxW, size, { most = 3, shrink = 0.74, lead = 1.12 } = {}) {
  const parts = text.split('\n'), rtl = RTL.test(text); let c = 0, rows = [], em = 0, scale = 1;
  const lists = parts.map((p) => { const l = pieces(p, c); c += p.length + 1; return l; }).filter((l) => l.length);
  const widthOf = (row) => wide(row.map((p) => p.s).join('').trimEnd());
  const tryRows = (n) => { const all = lists.flatMap((l) => rowsOf(l, n) || [l]), w = Math.max(...all.map(widthOf), 0.01); return { all, w, s: Math.min(1, maxW / (w * size)) }; };
  let pick = tryRows(1);
  for (let n = 2; n <= most && lists.length * n <= Math.max(most, lists.length) && pick.s < (n === 2 ? shrink : shrink * 0.82); n++) { const next = tryRows(n); if (next.s > pick.s * 1.12) pick = next; }
  scale = pick.s; if (pick.all.length > 1) scale = Math.min(scale, pick.all.length > 2 ? 0.8 : 0.92);
  size *= scale;
  for (const r of pick.all) { const t = r.map((p) => p.s).join('').trimEnd(), w = wide(t); em = Math.max(em, w); rows.push({ text: t, c0: r[0].c0, c1: r[0].c0 + t.length, w: w * size }); }
  return { size, rows, w: em * size, h: rows.length * lead * size, lead: lead * size, rtl };
}

/** where the colour is when it has reached place c of the text: [row, px from the row's start] */
export function placeOf(lay, text, c) {
  for (let r = 0; r < lay.rows.length; r++) {
    const row = lay.rows[r];
    if (c <= row.c1 || r === lay.rows.length - 1) {
      if (c >= row.c1) return [r, row.w];
      if (c <= row.c0) return [r, 0];
      const n = c - row.c0; return [r, Math.min(row.w, wide(row.text.slice(0, n)) * lay.size)];
    }
    if (r + 1 < lay.rows.length && c < lay.rows[r + 1].c0) return [r, row.w];
  }
  return [0, 0];
}

/* ------------------------------------------------------------------ pressing */
const FAT = 0.05;                                 // em: letters are drawn with a round brush as well as filled, which rounds their corners off whatever face the machine has
const each = (g, lay, pad, x, y, how) => {
  g.font = fontOf(lay.size); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.direction = lay.rtl ? 'rtl' : 'ltr'; g.lineJoin = 'round'; g.miterLimit = 2;
  lay.rows.forEach((r, i) => g[how](r.text, pad + lay.w / 2 + x, pad + lay.lead * i + lay.size * 0.86 + y));
};
const roll = (g, lay, pad, x, y) => { g.strokeStyle = g.fillStyle; g.lineWidth = lay.size * FAT; each(g, lay, pad, x, y, 'strokeText'); each(g, lay, pad, x, y, 'fillText'); };
let spareA = null;
// a light rim on one side and a dark one on the other, twice (a sharp one and a wide one), so a flat letter becomes a roll of clay
function relief(g, w, h, draw, size, sunk) {
  if (!spareA) spareA = sheet(w, h);
  if (spareA.width < w || spareA.height < h) { spareA.width = Math.max(spareA.width, w); spareA.height = Math.max(spareA.height, h); }
  const s = pen(spareA);
  const rim = (colour, dx, dy, al) => {
    s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, w, h); s.fillStyle = colour; draw(s, 0, 0);
    s.globalCompositeOperation = 'destination-out'; draw(s, dx, dy);
    g.globalAlpha = al; g.drawImage(spareA, 0, 0, w, h, 0, 0, w, h);
  };
  const d = sunk ? -1 : 1, light = '#ffffff', dark = '#4a1436';
  g.save(); g.globalCompositeOperation = 'source-atop';
  rim(dark, -d * size * 0.045, -d * size * 0.055, 0.2); rim(dark, -d * size * 0.02, -d * size * 0.026, 0.26);
  rim(light, d * size * 0.038, d * size * 0.045, 0.34); rim(light, d * size * 0.016, d * size * 0.02, 0.5);
  g.restore();
}
const fillOf = (g, lay, pad, [a, b]) => { const f = g.createLinearGradient(0, pad, 0, pad + lay.lead); f.addColorStop(0, a); f.addColorStop(1, b); if (lay.rows.length < 2) return f; const k = g.createLinearGradient(0, pad, 0, pad + lay.h), n = lay.rows.length; for (let i = 0; i < n; i++) { k.addColorStop(i / n, a); k.addColorStop((i + 0.999) / n, b); } return k; };

export const padOf = (size) => Math.ceil(size * 0.34);
/** the letters alone, in one colour (what is laid over the line as it is sung) */
export function letters(lay, colour, sunk = false) {
  const pad = padOf(lay.size), c = sheet(lay.w + pad * 2, lay.h + pad * 2), g = pen(c);
  g.fillStyle = fillOf(g, lay, pad, colour); roll(g, lay, pad, 0, 0);
  relief(g, c.width, c.height, (s, x, y) => roll(s, lay, pad, x, y), lay.size, sunk);
  return c;
}
/** the whole line: a soft shadow, a thick dark edge, the letters */
export function pressed(lay, colour) {
  const top = letters(lay, colour), pad = padOf(lay.size), c = sheet(top.width, top.height), g = pen(c);
  g.strokeStyle = INK.edge; g.fillStyle = INK.edge; g.lineWidth = lay.size * 0.25;
  g.shadowColor = 'rgba(24,6,22,.62)'; g.shadowBlur = lay.size * 0.16; g.shadowOffsetX = lay.size * 0.03; g.shadowOffsetY = lay.size * 0.075;
  each(g, lay, pad, 0, 0, 'strokeText');
  g.shadowColor = 'transparent'; g.lineWidth = lay.size * 0.22; each(g, lay, pad, 0, lay.size * 0.028, 'strokeText');      // a little thicker below: it stands up
  g.drawImage(top, 0, 0); top.width = top.height = 0;
  return c;
}
/** a ball of clay, for the dots that count the singer in: lit or a hollow */
export function bead(r, colour) {
  const pad = r * 0.7, s = r * 2 + pad * 2, c = sheet(s, s), g = pen(c), m = s / 2;
  g.shadowColor = 'rgba(24,6,22,.6)'; g.shadowBlur = r * 0.4; g.shadowOffsetY = r * 0.16; g.fillStyle = INK.edge; g.beginPath(); g.arc(m, m, r * 1.22, 0, 7); g.fill(); g.shadowColor = 'transparent';
  const f = colour ? g.createRadialGradient(m - r * 0.35, m - r * 0.4, r * 0.1, m, m, r * 1.05) : g.createLinearGradient(0, m - r, 0, m + r);
  if (colour) { f.addColorStop(0, '#ffffff'); f.addColorStop(0.28, colour[0]); f.addColorStop(1, colour[1]); } else { f.addColorStop(0, '#50233f'); f.addColorStop(1, '#8b5a78'); }
  g.fillStyle = f; g.beginPath(); g.arc(m, m, r * (colour ? 0.98 : 0.86), 0, 7); g.fill();
  return c;
}
/** words standing on a slab: letters with a light and a dark side and a short shadow, no outline */
export function stamp(g, lay, x, y, colour, { align = 'center', shadow = 0.3 } = {}) {
  const t = letters(lay, colour), pad = padOf(lay.size), X = (align === 'center' ? x - lay.w / 2 : align === 'right' ? x - lay.w : x) - pad;
  g.save(); g.shadowColor = `rgba(30,8,26,${shadow})`; g.shadowBlur = lay.size * 0.08; g.shadowOffsetX = lay.size * 0.025; g.shadowOffsetY = lay.size * 0.05;
  g.drawImage(t, X, y - pad); g.restore(); t.width = t.height = 0;
}
