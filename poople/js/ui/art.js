// The menus' own drawings. Plain SVG, all still; the friends are portraits of the living figures (app.portrait).
import { ANIMALS } from '../core/catalog.js';
export const friendName = (id) => (ANIMALS[id] ? ANIMALS[id].name : 'Someone');
export const G = (x, y, k, s, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${s}</g>`;
/** a cut-out of one of the game's own sprites (art.sprites) */
export function cutout(app, kind) { const A = app.art, f = A && A.frames[kind], c = document.createElement('canvas'); if (!f) return c; c.width = f.w; c.height = f.h; const g = c.getContext('2d'), im = A.sprites; if (im instanceof ImageData) g.putImageData(im, -f.x, -f.y, f.x, f.y, f.w, f.h); else g.drawImage(im, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h); return c; }
/** its place in a drawing: middle, half its size, turned. The picture comes when the art is there: dress(), when the screen is shown */
export const sprite = (kind, x, y, r, a = 0) => `<image data-sprite="${kind}" x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" transform="translate(${x} ${y}) rotate(${a})"/>`;
const urls = new Map();
export function dress(app, node) { if (!app.art) return; for (const n of node.querySelectorAll('[data-sprite]:not([href])')) { const k = n.dataset.sprite; if (!urls.has(k)) urls.set(k, cutout(app, k).toDataURL()); n.setAttribute('href', urls.get(k)); } }
/** puts a friend's portrait in host; cheap to call again with the same one */
export function setFace(app, host, id, px = 260) { if (host._pic === id) return; const c = app.portrait && app.portrait(id, px); if (!c) return; host._pic = id; host.textContent = ''; host.append(c); }
