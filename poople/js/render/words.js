// Every word and number the game puts on the floor, pressed once into one picture: letters fattened with their own colour, standing on their own shadow
// (as in Poople). `at['#text']` = { u, v, w, h (0..1), hw, hh (its half size when its letters are 1 unit high) }.
const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",system-ui,sans-serif', INK = '#2a1026', BONE = '#fbf5e8', GOLD = '#ffc93c', PINK = '#ff7fb6', MINT = '#a8efb4', SKY = '#9fe0ff', RED = '#ff7a62', INK2 = '#5a2030';
const LIST = [['You poopled!', 150, RED], ['Everybody, one more turn!', 84, GOLD], ['Last round!', 130, GOLD], ['Roll-off!', 130, SKY], ['It is a tie!', 100, SKY], ['Log!', 110, GOLD], ['Clog!', 140, GOLD], ['Flood!', 160, GOLD], ['Squeezed!', 130, MINT], ['Swatted!', 130, MINT], ['Full buffet!', 120, MINT], ['Clean tray!', 96, SKY], ['All five again', 60, BONE], ['Kept!', 96, MINT], ['Scooped!', 70, BONE], ['Munch', 60, BONE], ['Nothing!', 80, RED], ['wins!', 120, GOLD],
  ...Array.from({ length: 120 }, (_, i) => ['+' + (i + 1), 54, i < 5 ? BONE : GOLD]), ...Array.from({ length: 10 }, (_, i) => ['-' + (i + 1), 54, RED])]; void PINK; void INK2;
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
