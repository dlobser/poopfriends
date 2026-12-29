// Where the map of the shaft lies on the sheet (sheet units), and how it squeezes the shaft. The UI draws it, the world lets a finger drag it.
import { VIEW } from '../core/catalog.js';
import { XL, XR, H } from './layout.js';
const TOP = 300, BOT = H - 290;                 // the part of the shaft worth a map
export function mapBox() { const up = VIEW.w < VIEW.h, w = up ? 62 : 150, y0 = up ? 250 : 110, y1 = VIEW.h - (up ? 60 : 40), x0 = up ? VIEW.w - w - 8 : VIEW.w / 2 + (XR + 12 - 450) * 0.75 + 46; return { x0, y0, x1: x0 + w, y1, w, h: y1 - y0, sx: (w - 10) / (XR - XL), sy: (y1 - y0) / (BOT - TOP), top: TOP }; }
export const toMap = (b, x, y) => [b.x0 + 5 + (x - XL) * b.sx, b.y0 + (y - b.top) * b.sy];
export const fromMap = (b, sy) => b.top + (sy - b.y0) / b.sy;
export const inMap = (b, sx, sy) => sx > b.x0 - 8 && sx < b.x1 + 8 && sy > b.y0 - 10 && sy < b.y1 + 10;
