// Every word and number the game puts on the tube, pressed once into one picture: letters fattened with their own colour, standing on their own shadow
// (from poohockey/js/render/words.js). `at['#text']` = { u, v, w, h (0..1), hw, hh (its half size when its letters are 1 unit high) }.
import { ZONES, POINTS } from '../core/catalog.js';
const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff9cc8', MINT = '#a8efb4', RED = '#ff8a6c';
const LIST = [['1', 170, BONE], ['2', 170, BONE], ['3', 170, BONE], ['Gulp!', 140, GOLD], ...ZONES.map((z) => [z.name, 84, BONE]), ['Flood!', 120, GOLD], ['Big squeeze!', 110, PINK], ['Burp!', 130, MINT], ['Milk!', 50, BONE], ['Digested!', 110, RED], ['Out!', 140, GOLD], ['Plop!', 90, GOLD],
  ['Near!', 44, BONE], ['Ow!', 56, RED], ['Stuck!', 50, PINK], ['+' + POINTS.sweet, 40, GOLD], ['+' + POINTS.shove, 48, GOLD], ['Heart!', 46, PINK], ['Flip!', 46, MINT], ['Shoved!', 50, GOLD], ['No flips', 42, BONE], ['+' + POINTS.clean + ' clean!', 50, MINT]];
export function createWords() {
  const W = 1024, c = document.createElement('canvas'), at = {}, put = []; let x = 0, y = 0, row = 0; c.width = W; c.height = 4; let g = c.getContext('2d');
  for (const [s, size, col] of LIST) { g.font = `900 ${size}px ${FONT}`; const w = Math.ceil(g.measureText(s).width + size * 0.36), h = Math.ceil(size * 1.22); if (x + w > W) { x = 0; y += row + 4; row = 0; } put.push([s, size, col, x, y, w, h]); x += w + 4; row = Math.max(row, h); }
  c.height = y + row; g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const [s, size, col, X, Y, w, h] of put) {
    const cx = X + w / 2, cy = Y + h / 2, d = size * 0.055, f = size * 0.07; g.font = `900 ${size}px ${FONT}`;
    g.globalAlpha = 0.8; g.strokeStyle = g.fillStyle = INK; g.lineWidth = f * 2.4; g.strokeText(s, cx + d * 0.5, cy + d); g.fillText(s, cx + d * 0.5, cy + d); g.globalAlpha = 1; g.lineWidth = f; g.strokeStyle = g.fillStyle = col; g.strokeText(s, cx, cy); g.fillText(s, cx, cy);
    at['#' + s] = { u: X / W, v: Y / c.height, w: w / W, h: h / c.height, hw: w / size / 2, hh: h / size / 2 };
  }
  const im = g.getImageData(0, 0, W, c.height), p = im.data; for (let i = 0; i < p.length; i += 4) { const a = p[i + 3] / 255; p[i] *= a; p[i + 1] *= a; p[i + 2] *= a; } return { canvas: im, at };
}
