// Poop Dig: the few words and numbers the picture itself puts into the cake, pressed once into one sheet: letters fattened with their own colour, standing on their own shadow (as in Bowl Patrol).
// `WORDS.at[text]` = { u, v, w, h (0..1), hw, hh (its half size when its letters are 1 unit high), adv (how far to the next glyph) }. Points are put together from single figures. The big words belong to the screens (js/ui).
import { WORDS as W0 } from '../core/catalog.js';
const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fffaf0', GOLD = '#ffd24a';
export const SAY = { empty: W0.empty, blocked: W0.blocked, spare: W0.spare, ouch: 'Ouch!', full: 'Full!', pepper: 'Hot!', mouth: 'Big mouth!', jelly: 'Jelly coat!' };
const LIST = [...'0123456789+'].map((c) => [c, 84, BONE, 1]).concat([...'0123456789+'].map((c) => ['g' + c, 84, GOLD, 1]), [[SAY.empty, 44, BONE], [SAY.blocked, 44, BONE], [SAY.spare, 48, '#a8efb4'], [SAY.ouch, 72, '#ff9cc0'], [SAY.full, 64, '#a8efb4'], [SAY.pepper, 64, '#ff9a6a'], [SAY.mouth, 56, '#ff9cc0'], [SAY.jelly, 56, '#a8e0ff'], ['!', 96, '#ff5a7e'], ['z', 60, '#dff4ff'], ['P1', 60, BONE], ['P2', 60, BONE], ['x', 70, BONE]]);
export function createWords() {
  const W = 1024, c = document.createElement('canvas'), at = {}, put = []; let x = 2, y = 2, row = 0; c.width = W; c.height = 4; let g = c.getContext('2d');
  for (const [s, size, col, one] of LIST) { const t = one ? s[s.length - 1] : s; g.font = `900 ${size}px ${FONT}`; const m = g.measureText(t).width, w = Math.ceil(m + size * 0.5), h = Math.ceil(size * 1.32); if (x + w > W) { x = 2; y += row + 6; row = 0; } put.push([s, size, col, x, y, w, h, m, t]); x += w + 6; row = Math.max(row, h); }
  c.height = y + row + 2; g = c.getContext('2d', { willReadFrequently: true }); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const [s, size, col, X, Y, w, h, m, t] of put) {
    const cx = X + w / 2, cy = Y + h / 2 + size * 0.04, d = size * 0.05, f = size * 0.06; g.font = `900 ${size}px ${FONT}`;
    g.strokeStyle = g.fillStyle = INK; g.lineWidth = f * 4.2; g.strokeText(t, cx, cy + d); g.fillText(t, cx, cy + d); g.lineWidth = f; g.strokeStyle = g.fillStyle = col; g.strokeText(t, cx, cy); g.fillText(t, cx, cy);
    at[s] = { u: X / W, v: Y / c.height, w: w / W, h: h / c.height, hw: w / size / 2, hh: h / size / 2, adv: m / size + 0.07 };
  }
  const im = g.getImageData(0, 0, W, c.height), p = im.data; for (let i = 0; i < p.length; i += 4) { const a = p[i + 3] / 255; p[i] *= a; p[i + 1] *= a; p[i + 2] *= a; } return { im, at };
}
export const WORDS = createWords();
