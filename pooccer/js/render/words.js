// The few words and numbers the picture itself puts on the floor, pressed once into one sheet: letters fattened with their own colour, standing on their own shadow (as in Bowl Patrol).
// `at['#text']` = { u, v, w, h (0..1), hw, hh (its half size when its letters are 1 unit high) }. The big words (count, Goal!, Time!) belong to the screens (js/ui).
const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fffaf0', GOLD = '#ffd24a', MINT = '#a8efb4', SKY = '#a6e6ff';
const LIST = [...[1, 2, 3, 4, 5, 6].map((n) => [String(n), 96, n < 4 ? BONE : GOLD]), ...[1, 2, 3, 4, 5, 6].map((n) => ['+' + n, 150, n < 4 ? BONE : GOLD]), ['Saved!', 70, SKY], ['Burp!', 80, '#cdec8a'], ['Beans!', 48, MINT], ...[1, 2, 3, 4].map((n) => ['P' + n, 56, BONE])];
export function createWords() {
  const W = 1024, c = document.createElement('canvas'), at = {}, put = []; let x = 2, y = 2, row = 0; c.width = W; c.height = 4; let g = c.getContext('2d');
  for (const [s, size, col] of LIST) { g.font = `900 ${size}px ${FONT}`; const w = Math.ceil(g.measureText(s).width + size * 0.5), h = Math.ceil(size * 1.32); if (x + w > W) { x = 2; y += row + 6; row = 0; } put.push([s, size, col, x, y, w, h]); x += w + 6; row = Math.max(row, h); }
  c.height = y + row + 2; g = c.getContext('2d', { willReadFrequently: true }); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const [s, size, col, X, Y, w, h] of put) {
    const cx = X + w / 2, cy = Y + h / 2 + size * 0.04, d = size * 0.05, f = size * 0.06; g.font = `900 ${size}px ${FONT}`;
    g.strokeStyle = g.fillStyle = INK; g.lineWidth = f * 4.2; g.strokeText(s, cx, cy + d); g.fillText(s, cx, cy + d); g.lineWidth = f; g.strokeStyle = g.fillStyle = col; g.strokeText(s, cx, cy); g.fillText(s, cx, cy);
    at['#' + s] = { u: X / W, v: Y / c.height, w: w / W, h: h / c.height, hw: w / size / 2, hh: h / size / 2 };
  }
  const im = g.getImageData(0, 0, W, c.height), p = im.data; for (let i = 0; i < p.length; i += 4) { const a = p[i + 3] / 255; p[i] *= a; p[i + 1] *= a; p[i + 2] *= a; } return { im, at };
}
export const WORDS = createWords();
