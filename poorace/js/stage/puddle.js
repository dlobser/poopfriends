// The accident: a flat lump of wet that spreads. One small density grid (PUZZLE.md section 4, `fluids`).
const COLS = 60, ROWS = 18;
export class Puddle {
  constructor() { this.fluid = { x: 0, y: 0, w: 1, h: 1, cols: COLS, rows: ROWS, data: new Uint8Array(COLS * ROWS), version: 1, color: [104, 62, 34], skin: 0, layer: 1, strip: 0 }; this.size = 0; }
  grow(u, time = 0) {
    if (u <= 0 && this.size === 0) return; if (u >= 1 && this.size >= 1) return; const s = this.size = u >= 1 ? 1 : 1 - (1 - u) * (1 - u), d = this.fluid.data, rx = COLS * 0.47 * s, ry = ROWS * 0.45 * (0.35 + 0.65 * s);
    for (let j = 0, o = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++, o++) { const x = (i + 0.5 - COLS / 2) / rx, y = (j + 0.5 - ROWS / 2) / ry, a = Math.atan2(y, x), e = 1 - Math.pow(Math.abs(x) ** 2.7 + Math.abs(y) ** 2.7, 1 / 2.7) - 0.13 * (1 + Math.sin(a * 6 + 1) * 0.6 + Math.sin(a * 4 - 2 - time * 2 * (1 - s)) * 0.4), v = 128 + e * 420 * Math.max(0.3, s); d[o] = s <= 0.01 || v < 0 ? 0 : v > 255 ? 255 : v; }
    this.fluid.version++;
  }
}
