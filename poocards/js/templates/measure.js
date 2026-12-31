// Card Shop templates: about how much room words take, without a browser. The widths are the wide end (19 lines in 20 are narrower) of the templates'
// own lines measured in Edge with the real fonts, the heaviest weight of each.
import { STICKERS } from '../core/catalog.js';
import { figBox } from './figbox.js';

export const EM = { 'Fredoka': [0.52, 0.615], 'Baloo 2': [0.52, 0.58], 'Grandstander': [0.57, 0.56], 'Sniglet': [0.65, 0.705], 'Chewy': [0.45, 0.49], 'Luckiest Guy': [0.56, 0.556], 'Lilita One': [0.5, 0.58], 'Titan One': [0.62, 0.65],
  'Bubblegum Sans': [0.44, 0.54], 'Henny Penny': [0.52, 0.67], 'Mouse Memoirs': [0.33, 0.34], 'Patrick Hand': [0.41, 0.47], 'Schoolbell': [0.47, 0.5], 'Gaegu': [0.48, 0.54], 'Kalam': [0.52, 0.58], 'Caveat': [0.395, 0.5], 'Short Stack': [0.64, 0.66],
  'Amatic SC': [0.335, 0.335], 'Andika': [0.56, 0.66], 'Atkinson Hyperlegible': [0.54, 0.63], 'Lexend': [0.6, 0.69], 'Nunito': [0.55, 0.66], 'Quicksand': [0.57, 0.63], 'Comic Neue': [0.49, 0.59], 'Mali': [0.57, 0.67], 'Literata': [0.58, 0.695],
  'Lora': [0.57, 0.68], 'EB Garamond': [0.5, 0.655], 'Merriweather': [0.56, 0.675], 'Playfair Display': [0.55, 0.67] };      // [small letters, capitals]
const caps = (s) => { const l = s.replace(/[^A-Za-z]/g, ''); return l.length ? l.replace(/[^A-Z]/g, '').length / l.length : 0; };
export const textWidth = (s, it) => { const [a, b] = EM[it.font] || [0.55, 0.62], c = it.caps ? 1 : caps(s); return s.length * it.size * (a + (b - a) * (c > 0.6 ? 1 : 0) + it.ls); };
/** the lines a piece of lettering falls into, and its size in units: a rough measure, no browser needed */
export function measure(it, W = 1e9) {
  const out = [], max = it.wrap || 1e9;
  for (const para of it.text.split('\n')) {
    let row = '';
    for (const w of para.split(' ')) { const t = row ? row + ' ' + w : w; if (row && textWidth(t, it) > max) { out.push(row); row = w; } else row = t; }
    out.push(row);
  }
  const w = Math.max(...out.map((l) => textWidth(l, it))), h = out.length * it.size * it.lh, pad = it.box === 'none' ? 0 : it.size * (it.box === 'burst' || it.box === 'shout' ? 1.1 : 0.6);
  const bend = it.arc ? Math.abs(w / 2 * Math.tan(it.arc * Math.PI / 720)) : 0;
  return { lines: out, w: w + pad * 2, h: h + pad * 2 + bend };
}
/** break the lines evenly: the narrowest wrap that keeps the number of lines, so no word is left alone on the last one */
export function balance(it) {
  if (!it.wrap || it.text.includes('\n')) return it;
  const n = measure(it).lines.length; if (n < 2) return it;
  let w = it.wrap; while (w > 200 && measure({ ...it, wrap: w - 20 }).lines.length === n && measure({ ...it, wrap: w - 20 }).w <= it.wrap) w -= 20;
  it.wrap = Math.min(it.wrap, Math.round(w + 10)); return it;
}
/** a template's words made to fit: lines broken by hand stay as they were broken, and a line that only just runs over is made to fit on one */
export function settle(it) {
  const room = Math.min(it.wrap || 850, 850), wide = Math.max(...it.text.split('\n').map((l) => textWidth(l, it))), by = room / wide;
  if (by < 1 && (it.text.includes('\n') || !it.wrap || by > 0.78)) it.size = Math.floor(it.size * by);
  if (it.text.includes('\n')) it.wrap = 0;      // the lines were broken by hand: never break them again
  return balance(it);
}
/** the room something takes on a face W x H units: { x0, y0, x1, y1 } in units (friends as measured, the rest roughly) */
export function boxOf(it, W, H) {
  const x = it.x * W, y = it.y * H;
  if (it.t === 'fig') { const [l, t, r, b] = figBox(it.who, it.pose), k = it.k; return { x0: x + (it.flip ? -r : l) * k, y0: y + t * k, x1: x + (it.flip ? -l : r) * k, y1: y + b * k }; }
  if (it.t === 'stk') { const s = STICKERS[it.s], h = s.size * it.k, w = h * ({ 'prop.toilet': 0.8, 'pile.huge': 1.05, 'cut.bunting': 4, 'cut.ribbon': 1.3, 'cut.banner': 2.6, 'cut.cloud': 1.8, 'cut.streamer': 3 }[it.s] || 1); return s.anchor === 'foot' ? { x0: x - w / 2, y0: y - h, x1: x + w / 2, y1: y } : { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 }; }
  if (it.t === 'txt') { const m = measure(it); return { x0: x - m.w / 2, y0: y - m.h / 2, x1: x + m.w / 2, y1: y + m.h / 2 }; }
  return { x0: 0, y0: 0, x1: W, y1: H };
}
/** the words above (or below) the picture take the room there is: all grown or shrunk by one measure, then set out evenly */
function flow(words, y0, y1, most, W, H) {
  const u = Math.min(1, H / 1545); if (!words.length || y1 - y0 < 90 * u) return;
  words.sort((a, b) => a.y - b.y);
  const wide = W * (W > 1150 ? 0.84 : 0.86), base = words.map((w) => ({ size: w.size, wrap: w.wrap, n: measure(w).lines.length })), gap = 46 * u; let at = null;
  for (let f = most; f > 0.5; f -= 0.02) {
    const tries = words.map((w, i) => balance({ ...w, size: +(base[i].size * f).toFixed(1), wrap: base[i].wrap ? Math.min(Math.round(wide * 0.97), Math.round(base[i].wrap * Math.max(1, f * 1.05))) : 0 })), M = tries.map((t) => measure(t));
    if (M.every((m, i) => m.w <= wide && m.lines.length <= base[i].n) && M.reduce((n, m) => n + m.h, 0) + gap * (words.length - 1) <= y1 - y0) { at = { tries, M }; break; }
  }
  if (!at) return;
  const slack = y1 - y0 - at.M.reduce((n, m) => n + m.h, 0), g = words.length > 1 ? Math.min(90 * u, slack / (words.length - 1)) : 0; let y = y0 + (slack - g * (words.length - 1)) * 0.45;
  words.forEach((w, i) => { w.size = at.tries[i].size; w.wrap = at.tries[i].wrap; w.y = +((y + at.M[i].h / 2) / H).toFixed(4); y += at.M[i].h + g; });
}
/** set the free words of a face out round its picture. Faces with paint, or with words on plates and in bubbles, are left as they were laid out. */
export function arrange(items, ground, most, W, H) {
  const all = items.filter((i) => i.t === 'txt'), free = all.filter((i) => !i.rot), u = Math.min(1, H / 1545);
  if (!free.length || all.some((i) => i.box !== 'none') || items.some((i) => i.t === 'pnt')) return;
  const box = (i) => boxOf(i, W, H), art = items.filter((i) => i.t === 'fig' || (i.t === 'stk' && i.s !== 'cut.bunting')).map(box), flag = items.find((i) => i.s === 'cut.bunting'), edge = ground === 'border' ? 60 * u : 0;
  const top = (flag ? box(flag).y1 + 30 * u : 95 * u) + edge, mid = art.length ? art.reduce((n, b) => n + b.y0 + b.y1, 0) / art.length / 2 / H : 1, over = free.filter((w) => w.y < mid), under = free.filter((w) => w.y >= mid);
  const x0 = Math.min(0.12 * W, ...over.map((w) => box(w).x0)), x1 = Math.max(0.88 * W, ...over.map((w) => box(w).x1));
  flow(over, top, art.length ? Math.min(H, ...art.filter((b) => b.x1 > x0 && b.x0 < x1).map((b) => b.y0)) - 34 * u : 1360 * u, most, W, H);
  if (art.length) flow(under, Math.max(...art.map((b) => b.y1)) + 34 * u, H - 80 * u - edge, most, W, H);
}
