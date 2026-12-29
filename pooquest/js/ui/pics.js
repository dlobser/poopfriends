// Pictures in the DOM: the real ones from app.art.icons ('f.bun', 'corn', ...) and app.figures.portrait ('face.cow'), or, while those are
// missing, a plain lump with two letters on it.
import { HERO } from '../core/catalog.js';
import { esc } from './dom.js';

let app = null, facesFrom = null; const faces = new Map();
export function useApp(a) { app = a; }

function real(name) {
  if (name.startsWith('face.')) {
    const f = app && (app.figures || (app.renderer && app.renderer.figures)), id = name.slice(5); if (!f || typeof f.portrait !== 'function') return null;
    if (facesFrom !== f) { facesFrom = f; faces.clear(); }          // a portrait is worked out every time it is asked for: ask once
    if (!faces.has(id)) { let c = null; try { c = f.portrait(id, id === HERO.figure ? 512 : 256); } catch (e) { console.warn('ui: portrait', id, e); } faces.set(id, c && c.width ? c : null); }
    return faces.get(id);
  }
  const c = app && app.art && app.art.icons && app.art.icons[name]; return c && c.width ? c : null;
}
/** Puts picture `name` in host. Cheap to call again with the same name. */
export function setPic(host, name) {
  if (host._pic === name) return; host._pic = name; host.dataset.pic = name || ''; host.textContent = ''; if (!name) return;
  const src = real(name);
  if (src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); host.append(c); return; }
  const word = name.split('.').pop(); host.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="21" rx="18" ry="17" fill="#8a5a34"/><text x="20" y="27" text-anchor="middle" font-size="17" font-weight="900" fill="#fbf5e8">${esc(word.slice(0, 2))}</text></svg>`;
}
/** For building HTML: a place for a picture, filled in by fillPics. */
export const pic = (name, cls = '') => `<i class="pq-pic ${cls}" data-pic="${name}"></i>`;
export function fillPics(root) { for (const n of root.querySelectorAll('[data-pic]')) setPic(n, n.dataset.pic); return root; }
export function stalePics(root) { for (const n of root.querySelectorAll('.pq-pic')) n._pic = undefined; }
