// Every word and number that stands in the park, pressed once into one picture: letters fattened with their own colour, standing on their own shadow
// (from poohockey/js/render/words.js). `at['#text']` = { x, y, w, h (px), hw, hh (its half size when its letters are 1 unit high) }.
import { SPECIALS, WORDS } from '../core/catalog.js';
const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff7fb6', MINT = '#a8efb4', RED = '#ff7a62';
const COLOR = { head: GOLD, body: MINT, wrong: RED, late: BONE, empty: BONE, full: MINT, close: PINK, see: RED };
export const LIST = [...'0123456789+'].map((c) => [c, 72, GOLD]).concat(Object.entries(WORDS).map(([k, w]) => [w, k === 'head' ? 96 : 76, COLOR[k]]), [...new Set(Object.values(SPECIALS).map((s) => s.word))].map((w) => [w, 76, PINK]), [['splattered', 56, MINT]]);
export function createWords() {
  const W = 1000, c = document.createElement('canvas'), at = {}, put = []; let x = 0, y = 0, row = 0; c.width = W; c.height = 4; let g = c.getContext('2d');
  for (const [s, size, col] of LIST) { g.font = `900 ${size}px ${FONT}`; const w = Math.ceil(g.measureText(s).width + size * 0.36), h = Math.ceil(size * 1.22); if (x + w > W) { x = 0; y += row + 4; row = 0; } put.push([s, size, col, x, y, w, h]); x += w + 4; row = Math.max(row, h); }
  c.height = y + row; g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const [s, size, col, X, Y, w, h] of put) {
    const cx = X + w / 2, cy = Y + h / 2, d = size * 0.055, f = size * 0.07; g.font = `900 ${size}px ${FONT}`;
    g.globalAlpha = 0.8; g.strokeStyle = g.fillStyle = INK; g.lineWidth = f * 2.4; g.strokeText(s, cx + d * 0.5, cy + d); g.fillText(s, cx + d * 0.5, cy + d); g.globalAlpha = 1; g.lineWidth = f; g.strokeStyle = g.fillStyle = col; g.strokeText(s, cx, cy); g.fillText(s, cx, cy);
    at['#' + s] = { page: 4, x: X, y: Y, w, h, cx: 0, cy: 0, hw: w / size / 2, hh: h / size / 2 };
  }
  return { canvas: g.getImageData(0, 0, W, c.height), at };
}
