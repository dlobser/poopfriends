// Where everything is, for either shape of the sheet. Every rectangle is { x, y, w, h } with x, y its TOP LEFT, in sheet units.
import { VIEW, BOARD } from '../core/catalog.js';

const rect = (x, y, w, h) => ({ x, y, w, h });
const FRAME = [300, 340], OPEN = [250, 290], TRAY = [110, 250], TANK = [300, 90];

/** One well with what belongs to it. x, y: the top left of the cells that show. */
function well(L, p, x, y, cell) {
  const k = cell / BOARD.cell, w = BOARD.cols * cell, h = BOARD.rows * cell, mouth = y - cell * 0.78, tk = k * (cell > 50 ? 0.8 : 0.95), th = TANK[1] * tk;
  L.wells[p] = { x, y, cell, w, h, k, mouth };                                    // mouth: where the nozzle's lips are
  L.tanks[p] = rect(x + w / 2 - TANK[0] * tk / 2, mouth - 34 * k - th, TANK[0] * tk, th); L.tanks[p].k = tk;
}
function box(L, p, x, y, k) {
  L.portraits[p] = Object.assign(rect(x, y, FRAME[0] * k, FRAME[1] * k), { k, cx: x + FRAME[0] * k / 2, top: y, floor: y + (FRAME[1] + OPEN[1]) / 2 * k, in: rect(x + 25 * k, y + 25 * k, OPEN[0] * k, OPEN[1] * k) });
}
const tray = (L, p, x, y, k) => { L.next[p] = Object.assign(rect(x, y, TRAY[0] * k, TRAY[1] * k), { k }); };

export function createLayout() {
  const W = VIEW.w, H = VIEW.h, upright = H > W, L = { upright, W, H, wells: [], portraits: [], next: [], tanks: [], pips: [], names: [], score: [], card: null };
  if (!upright) {
    const cell = Math.min(60, (H - 60) / 14), wide = cell * BOARD.cols, y = H - 32 - cell * BOARD.rows, side = 64;
    well(L, 0, side, y, cell); well(L, 1, W - side - wide, y, cell);
    const m0 = side + wide + 52, m1 = W - m0, half = (m1 - m0) / 2, k = Math.min(1, (half - 22) / FRAME[0]), bw = FRAME[0] * k, by = 240;
    box(L, 0, m0 + (half - bw) / 2, by, k); box(L, 1, W / 2 + (half - bw) / 2, by, k);
    const ny = by + FRAME[1] * k + 30, nk = Math.min(1.1, (H - 24 - ny) / TRAY[1]), nw = TRAY[0] * nk;
    tray(L, 0, m0 + 12, ny, nk); tray(L, 1, m1 - 12 - nw, ny, nk);
    const in0 = m0 + 12 + nw + 26, in1 = W - in0;
    L.names.push({ x: in0, y: ny + 34, align: 'left' }, { x: in1, y: ny + 34, align: 'right' });
    L.pips.push({ x: in0 + 24, y: ny + 92, dx: 52, k: 1 }, { x: in1 - 24, y: ny + 92, dx: -52, k: 1 });
    L.score.push({ x: in0, y: ny + 160, align: 'left' }, { x: in1, y: ny + 160, align: 'right' });
    L.card = { x: W / 2, y: 130 };
  } else if (H >= 1480) {                                                          // a phone: the other well and the boxes on top, the player's well under them
    const top = H * 0.32, cell = Math.min(90, (H - 150 - top) / 14.1), wide = cell * BOARD.cols, x = 22 + 38 * cell / 64;
    well(L, 0, x, H - 150 - cell * BOARD.rows, cell);
    const c = Math.min(44, (top - 34) / 14.4), sw = c * BOARD.cols, sx = W - 20 - 38 * c / 64 - sw; well(L, 1, sx, top - 18 - c * BOARD.rows, c);
    const left = 16, right = sx - 38 * c / 64 - 14, tk = 0.52, tw = TRAY[0] * tk, half = (right - tw - 8 - left) / 2, k = Math.min(1, (half - 8) / FRAME[0], (L.tanks[0].y - 76) / (FRAME[1] + 190)), by = L.tanks[0].y - 56 - FRAME[1] * k;
    box(L, 0, left, by, k); box(L, 1, left + half, by, k); tray(L, 1, right - tw, by + 10, tk);
    const nx = x + wide + 38 * cell / 64 + 18, nk = Math.min(1.5, (W - 16 - nx) / TRAY[0]); tray(L, 0, nx, L.wells[0].y + 10, nk);
    for (let p = 0; p < 2; p++) { const b = L.portraits[p]; L.names.push({ x: b.x + 6, y: b.y + b.h + 30, align: 'left' }); L.pips.push({ x: b.x + b.w - 22, y: b.y + b.h + 28, dx: -40, k: 0.8 }); }
    L.score.push({ x: nx, y: L.next[0].y + L.next[0].h + 60, align: 'left' }, { x: right, y: 34, align: 'right' });
    L.card = { x: L.wells[0].x + wide / 2, y: L.wells[0].y + cell * 3.2 };
  } else {                                                                          // nearly square: the player's well down the left, everything else beside it
    const cell = Math.min(66, (H - 158) / 14.45), wide = cell * BOARD.cols, wall = 38 * cell / 64, x = 18 + wall; well(L, 0, x, H - 150 - cell * BOARD.rows, cell);
    const l = x + wide + wall + 14, half = (W - 10 - l) / 2, k = Math.min(0.9, (half - 8) / FRAME[0]), by = 142;
    box(L, 0, l, by, k); box(L, 1, l + half, by, k);
    const y0 = by + FRAME[1] * k + 60, c = Math.min(36, (H - 30 - y0) / 14.4), sw = c * BOARD.cols, sx = W - 18 - 38 * c / 64 - sw; well(L, 1, sx, H - 30 - c * BOARD.rows, c);
    const room = sx - 38 * c / 64 - 12 - l, nk = Math.min(1, (room - 6) / TRAY[0], (H - 170 - y0) / 1.7 / TRAY[1]); tray(L, 0, l, y0 + 20, nk); tray(L, 1, l, y0 + 34 + TRAY[1] * nk, nk * 0.6);
    for (let p = 0; p < 2; p++) { const b = L.portraits[p]; L.names.push({ x: b.x + 6, y: b.y + b.h + 26, align: 'left' }); L.pips.push({ x: b.x + b.w - 20, y: b.y + b.h + 26, dx: -34, k: 0.7 }); }
    L.score.push({ x: l, y: 40, align: 'left' }, { x: W - 20, y: 40, align: 'right' });
    L.card = { x: x + wide / 2, y: L.wells[0].y + cell * 3.2 };
  }
  return L;
}
