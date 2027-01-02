// Every word and number the game puts on the floor, pressed once into one picture: letters fattened with their own colour, standing on their own shadow
// (as in Poop Hockey). `at['#text']` = { u, v, w, h (0..1), hw, hh (its half size when its letters are 1 unit high) }.
const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff7fb6', MINT = '#a8efb4', SKY = '#9fe0ff', RED = '#ff7a62', INK2 = '#5a2030';
const PTS = [...new Set([...Array.from({ length: 60 }, (_, i) => 20 + i * 5), 1, 5, 100, 120, 145, 160, 175])].sort((a, b) => a - b);
const LIST = [['Go!', 130, GOLD], ...Array.from({ length: 30 }, (_, i) => ['Flush ' + (i + 1), 120, BONE]), ...PTS.map((n) => ['+' + n, 54, n < 10 ? BONE : GOLD]), ['Double!', 62, MINT], ['Triple!', 70, MINT], ['Four!', 78, MINT], ['Five!', 84, MINT], ['Six!', 90, MINT], ...Array.from({ length: 51 }, (_, i) => ['' + i, 58, BONE]), ['No bombs left', 52, RED], ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => ['Juggle x' + n, 58, SKY]), ['Splat!', 72, RED], ['Ow!', 72, RED], ['Clogged!', 74, RED], ['Out of order!', 84, RED], ['Out of order', 40, INK2], ['Fixed!', 84, MINT], ['Unclogged!', 74, MINT], ['Wasted!', 60, RED], ['Pop!', 66, GOLD], ['Boing!', 54, BONE], ['Brrring', 50, SKY], ['Clean flush! +100', 80, MINT], ['The pipes give up!', 100, RED], ['Bomb ready', 46, GOLD], ['Cannon ready', 46, GOLD], ['Floater ready', 46, GOLD],
  ...['Space', 'E', 'R', 'Q', 'J', 'K', 'L', ';', 'A', 'B', 'X', 'Y', 'Left', 'Right', 'Middle', 'Wheel'].map((k) => [k, 38, BONE])];
export function createWords() {
  const W = 2048, c = document.createElement('canvas'), at = {}, put = []; let x = 0, y = 0, row = 0; c.width = W; c.height = 4; let g = c.getContext('2d');
  for (const [s, size, col] of LIST) { g.font = `900 ${size}px ${FONT}`; const w = Math.ceil(g.measureText(s).width + size * 0.36), h = Math.ceil(size * 1.22); if (x + w > W) { x = 0; y += row + 4; row = 0; } put.push([s, size, col, x, y, w, h]); x += w + 4; row = Math.max(row, h); }
  c.height = y + row; g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const [s, size, col, X, Y, w, h] of put) {
    const cx = X + w / 2, cy = Y + h / 2, d = size * 0.055, f = size * 0.07; g.font = `900 ${size}px ${FONT}`;
    g.globalAlpha = 0.8; g.strokeStyle = g.fillStyle = INK; g.lineWidth = f * 2.6; if (col !== INK2) { g.strokeText(s, cx + d * 0.6, cy + d * 1.1); g.fillText(s, cx + d * 0.7, cy + d * 1.3); } g.globalAlpha = 1; g.lineWidth = f; g.strokeStyle = g.fillStyle = col; g.strokeText(s, cx, cy); g.fillText(s, cx, cy);
    at['#' + s] = { u: X / W, v: Y / c.height, w: w / W, h: h / c.height, hw: w / size / 2, hh: h / size / 2 };
  }
  const im = g.getImageData(0, 0, W, c.height), p = im.data; for (let i = 0; i < p.length; i += 4) { const a = p[i + 3] / 255; p[i] *= a; p[i + 1] *= a; p[i + 2] *= a; } return { canvas: im, at };
}
