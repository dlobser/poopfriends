// Where the five small pictures of the tables lie, each with its pins above it, on the sheet (sheet units). The UI draws them; before a throw a finger on one looks at that table.
import { VIEW } from '../core/catalog.js';
import { XL, XR, TALL, pinsOf } from './layout.js';
/** the box of table n */
export function mapBox(n) { const up = VIEW.w < VIEW.h, z = Math.min(VIEW.w / 900, VIEW.h / 1540), w = up ? 66 : 84, h = up ? 150 : 151, x0 = up ? VIEW.w - w - 7 : VIEW.w / 2 + 380 * z + 40, y0 = up ? 150 : 94; return { x0, y0: y0 + n * (h + 9), w, h, k: h / TALL, kx: w / (XR - XL) }; }
export const toMap = (b, n, x, y) => [b.x0 + (x - XL) * b.kx, b.y0 + (y - pinsOf(n)) * b.k];
/** which picture is at (sx, sy): 0 .. 4, or -2 */
export function onMap(sx, sy) { for (let n = 0; n < 5; n++) { const b = mapBox(n); if (sx > b.x0 - 8 && sx < b.x0 + b.w + 8 && sy > b.y0 - 4 && sy < b.y0 + b.h + 5) return n; } return -2; }
