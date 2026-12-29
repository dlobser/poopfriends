// Pictures for the menus and the HUD: the real ones from app.art.icons, or simple drawings of my own when those are not there (yet).
import { ANIMALS } from '../core/catalog.js';
import { rgb } from './dom.js';

const svg = (body, box = '0 0 100 100') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const EYES = (x1, x2, y, r = 6) => `<g fill="#17100f"><circle cx="${x1}" cy="${y}" r="${r}"/><circle cx="${x2}" cy="${y}" r="${r}"/></g><g fill="#fff"><circle cx="${x1 - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}"/><circle cx="${x2 - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}"/></g>`;
const pooColor = (id) => ((ANIMALS[id] || ANIMALS.rabbit).poo || {}).color || [104, 62, 34];

/** One poop seen from the front, in its friend's colour, in one of three moods. */
export function pooSVG(id, mood = 'swim') {
  const c = pooColor(id), body = 'M50 9c9 0 9 9 5 13 13 0 21 7 19 17 13 3 17 13 13 23 5 14-5 27-20 28H33C18 89 8 76 13 62c-4-10 0-20 13-23-2-9 4-14 13-16 8-2 12-6 11-14z';
  const face = mood === 'out' ? '<path d="M32 49l14 14M46 49 32 63M54 49l14 14M68 49 54 63" stroke="#17100f" stroke-width="5" stroke-linecap="round"/><path d="M40 78q10-9 20 0" stroke="#17100f" stroke-width="4.500" stroke-linecap="round" fill="none"/>'
    : EYES(38, 62, 56, 8) + (mood === 'win' ? '<path d="M37 69q13 20 26 0z" fill="#17100f"/>' : '<path d="M41 71q9 9 18 0" stroke="#17100f" stroke-width="4" stroke-linecap="round" fill="none"/>');
  return svg(`<path d="${body}" fill="${rgb(c, 0.55)}" transform="translate(0 4)"/><path d="${body}" fill="${rgb(c, 1.12)}"/><path d="M27 38q6-9 17-10" stroke="${rgb(c, 1.9)}" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/>${face}`);
}

const DRAW = {
  life: '<ellipse cx="50" cy="26" rx="34" ry="15" fill="#fbf5e8"/><path d="M16 26v48q0 15 34 15t34-15V26q0 15-34 15T16 26z" fill="#e8dcc4"/><path d="M84 40v50l-16-5V38z" fill="#fbf5e8"/><ellipse cx="50" cy="26" rx="12" ry="5.500" fill="#8a5a34"/>',
  shield: '<circle cx="50" cy="50" r="38" fill="#a9dcf0" opacity=".75"/><circle cx="50" cy="50" r="38" fill="none" stroke="#fff" stroke-width="6"/><path d="M27 42q6-14 19-17" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none"/>',
  boost: '<path d="M30 22C62 8 92 34 88 62 85 82 62 92 40 84c18-4 26-14 22-26C56 44 36 50 26 40c-5-6-2-15 4-18z" fill="#e0453a"/><path d="M42 26q24-4 34 18" stroke="#ff9a86" stroke-width="6" stroke-linecap="round" fill="none" opacity=".8"/><path d="M29 30Q14 26 16 10" stroke="#5f9a3a" stroke-width="10" stroke-linecap="round" fill="none"/>',
  small: '<path d="M18 52c0-22 14-34 34-34s32 14 30 34-16 32-34 32-30-12-30-32z" fill="#6a3f86"/><path d="M32 36q12 10 4 34M50 26q8 20 0 50M66 34q-6 18 4 36" stroke="#4a2862" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M30 34q8-9 18-8" stroke="#a97fc4" stroke-width="6" stroke-linecap="round" fill="none"/>',
  flush: '<path d="M50 6v34" stroke="#cfd8d6" stroke-width="8" stroke-dasharray="6 7" stroke-linecap="round"/><path d="M50 40c18 0 22 20 20 34s-10 18-20 18-18-4-20-18 2-34 20-34z" fill="#3D9DC8"/><path d="M40 54q2-7 9-7" stroke="#bfe6f5" stroke-width="6" stroke-linecap="round" fill="none"/>',
  clog: '<circle cx="50" cy="52" r="32" fill="#4a3226"/><path d="M14 40q22-22 40-6t34-14M12 62q26 14 40-6t36 4M28 88q4-24 26-22t30 20" stroke="#7d5a44" stroke-width="5" stroke-linecap="round" fill="none"/>' + EYES(40, 62, 50, 6),
};
/** which of the art's own icons shows each thing (js/art: app.art.icons), first one there wins */
const REAL = { life: ['life', 'roll', 'pick.roll'], shield: ['bubble', 'pick.bubble', 'shield'], boost: ['chili', 'pick.chili', 'boost'], small: ['prune', 'pick.prune', 'small'], flush: ['flush', 'pick.flush'], clog: ['clog', 'pick.clog'] };
export const iconSVG = (name) => svg(DRAW[name] || DRAW.life);

let app = null;
export function useApp(a) { app = a; }
/** The real picture (a canvas or an image) or null. */
function real(name) { const i = app && app.art && app.art.icons; if (!i) return null; for (const n of REAL[name] || []) { const c = i[n]; if (c && c.width) return c; } return null; }

/** Puts picture `name` in host: 'icon.shield', 'poo.cow', 'poo.cow.win'. Cheap to call again with the same name. */
export function setPic(host, name) {
  if (host._pic === name) return; host._pic = name; host.dataset.pic = name || ''; host.textContent = ''; if (!name) return;
  const [kind, id, mood] = name.split('.'), src = kind === 'icon' ? real(id) : null;
  if (src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; try { c.getContext('2d').drawImage(src, 0, 0); host.append(c); return; } catch { /* then the drawing */ } }
  host.innerHTML = kind === 'poo' ? pooSVG(id, mood) : iconSVG(id);
}
/** For building HTML: a place for a picture, filled in by fillPics. */
export const picTag = (name, cls = '') => `<i class="rb-pic ${cls}" data-pic="${name}"></i>`;
export function fillPics(root) { for (const n of root.querySelectorAll('.rb-pic[data-pic]')) setPic(n, n.dataset.pic); }
/** The real art has arrived after these were drawn: draw them again. */
export function redrawPics(root) { for (const n of root.querySelectorAll('.rb-pic[data-pic]')) { n._pic = undefined; setPic(n, n.dataset.pic); } }
export const friendName = (id) => (ANIMALS[id] ? ANIMALS[id].name : 'Someone');
