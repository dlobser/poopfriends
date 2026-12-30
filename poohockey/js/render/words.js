// Every word and number the game puts on the table, pressed once into one picture: letters fattened with their own colour, standing on their own shadow
// (as in poodrain/js/ui/overlay.js). `at['#text']` = { u, v, w, h (0..1), hw, hh (its half size when its letters are 1 unit high) }. Winners' names are added by add().
import { ANIMALS } from '../core/catalog.js';
const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff7fb6', MINT = '#a8efb4', SKY = '#9fe0ff', RED = '#ff7a62';
const LIST = [...Array.from({ length: 12 }, (_, i) => [String(i), 150, BONE]), ['Go!', 130, GOLD], ['Goal!', 120, GOLD], ['Own goal!', 100, RED], ['Slippery!', 64, SKY], ['Two poops!', 64, MINT], ['Big poop!', 64, PINK], ['Tiny poop!', 64, GOLD], ['Splat!', 110, GOLD], ['Match point', 60, GOLD], ['Drip!', 60, SKY], ...Object.values(ANIMALS).map((a) => [a.name + ' wins!', 84, GOLD]), ['You win!', 96, GOLD], ['The computer wins', 72, BONE]];
export function createWords() {
  const W = 1024, c = document.createElement('canvas'), at = {}, put = []; let x = 0, y = 0, row = 0; c.width = W; c.height = 4; let g = c.getContext('2d');
  for (const [s, size, col] of LIST) { g.font = `900 ${size}px ${FONT}`; const w = Math.ceil(g.measureText(s).width + size * 0.36), h = Math.ceil(size * 1.22); if (x + w > W) { x = 0; y += row + 4; row = 0; } put.push([s, size, col, x, y, w, h]); x += w + 4; row = Math.max(row, h); }
  c.height = y + row; g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const [s, size, col, X, Y, w, h] of put) {
    const cx = X + w / 2, cy = Y + h / 2, d = size * 0.055, f = size * 0.07; g.font = `900 ${size}px ${FONT}`;
    g.globalAlpha = 0.75; g.strokeStyle = g.fillStyle = INK; g.lineWidth = f * 2; g.strokeText(s, cx + d * 0.7, cy + d * 1.3); g.fillText(s, cx + d * 0.7, cy + d * 1.3); g.globalAlpha = 1; g.lineWidth = f; g.strokeStyle = g.fillStyle = col; g.strokeText(s, cx, cy); g.fillText(s, cx, cy);
    at['#' + s] = { u: X / W, v: Y / c.height, w: w / W, h: h / c.height, hw: w / size / 2, hh: h / size / 2 };
  }
  // the texture is uploaded as straight pixels and drawn premultiplied
  const im = g.getImageData(0, 0, W, c.height), p = im.data; for (let i = 0; i < p.length; i += 4) { const a = p[i + 3] / 255; p[i] *= a; p[i + 1] *= a; p[i + 2] *= a; } return { canvas: im, at };
}
