// Pictures for the menus and the HUD: the real ones from app.art.icons and app.figures.portrait, or simple drawings of my own when
// those are not there (yet).
import { ANIMALS, WEAPONS, FOODS } from '../core/catalog.js';
import { rgb } from './dom.js';

const svg = (body, box = '0 0 100 100') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const EYES = (x1, x2, y, r = 6) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="#17100f"/><circle cx="${x2}" cy="${y}" r="${r}" fill="#17100f"/><circle cx="${x1 - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#fff"/><circle cx="${x2 - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#fff"/>`;
const SMILE = (x, y, w = 7) => `<path d="M${x - w} ${y}q${w} ${w} ${w * 2} 0" stroke="#17100f" stroke-width="3.500" stroke-linecap="round" fill="none"/>`;
const pooColor = (id) => ((ANIMALS[id] || ANIMALS.rabbit).poo || {}).color || [104, 62, 34];

/** A small heap of that friend's own. */
export function pooSVG(id) {
  const c = pooColor(id), body = 'M50 9c9 0 9 9 5 13 13 0 21 7 19 17 13 3 17 13 13 23 5 14-5 27-20 28H33C18 89 8 76 13 62c-4-10 0-20 13-23-2-9 4-14 13-16 8-2 12-6 11-14z';
  return svg(`<path d="${body}" fill="${rgb(c, 0.55)}" transform="translate(0 4)"/><path d="${body}" fill="${rgb(c, 1.12)}"/><path d="M27 38q6-9 17-10" stroke="${rgb(c, 1.9)}" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/>${EYES(39, 61, 56, 7)}${SMILE(50, 70, 9)}`);
}

export const pooAt = (id, x, y, s) => pooSVG(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);

/* what the cleaners look like when I draw them myself: things with a small cross face */
const CROSS = (x1, x2, y, r = 5) => `${EYES(x1, x2, y, r)}<path d="M${x1 - r * 1.5} ${y - r * 2}l${r * 2.4} ${r}M${x2 + r * 1.5} ${y - r * 2}l${-r * 2.4} ${r}" stroke="#17100f" stroke-width="3.500" stroke-linecap="round"/><path d="M${(x1 + x2) / 2 - 7} ${y + 15}q7-7 14 0" stroke="#17100f" stroke-width="3.500" stroke-linecap="round" fill="none"/>`;
const FOE = {
  soap: `<rect x="10" y="30" width="80" height="56" rx="24" fill="#3aa8a6"/><rect x="10" y="26" width="80" height="54" rx="24" fill="#7fdcd4"/><path d="M26 36q20-6 40-2" stroke="#d8fbf4" stroke-width="6" stroke-linecap="round" fill="none"/>${CROSS(38, 62, 52)}`,
  roll: `<path d="M22 26V80q28 16 56 0V26z" fill="#fbf5e8"/><path d="M78 40v50q10 4 14-2V44z" fill="#e4d8c0"/><ellipse cx="50" cy="26" rx="28" ry="12" fill="#efe5d0"/><ellipse cx="50" cy="26" rx="10" ry="4.500" fill="#b98a58"/>${CROSS(39, 61, 56)}`,
  sponge: `<ellipse cx="50" cy="58" rx="43" ry="31" fill="#f8844a"/><path d="M22 36q10-16 34-13 14 2 20 10-26-8-54 3z" fill="#703276"/><g fill="#b9531f"><ellipse cx="20" cy="52" rx="5" ry="4"/><ellipse cx="80" cy="50" rx="6" ry="4"/><ellipse cx="72" cy="76" rx="5" ry="3"/><ellipse cx="28" cy="76" rx="4" ry="3"/><ellipse cx="50" cy="44" rx="4" ry="3"/></g>${CROSS(40, 60, 64)}`,
};
export const FOES = Object.keys(FOE);
export const foeSVG = (id) => svg(Object.hasOwn(FOE, id) ? FOE[id] : FOE.soap);
export const foeAt = (id, x, y, s) => foeSVG(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);

/* the pictures of catalog.ICONS, plainly, for when the clay ones are not there: a few drawn, the rest a lump with letters */
const DRAWN = {
  clock: '<circle cx="50" cy="52" r="40" fill="#1f9c9e"/><circle cx="50" cy="50" r="31" fill="#fbf5e8"/><path d="M50 30v21l14 9" stroke="#2a1026" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  flag: '<path d="M26 92V12" stroke="#fbf5e8" stroke-width="9" stroke-linecap="round"/><path d="M30 14q22-10 34 2t26 2v36q-16 8-28-2T30 52z" fill="#f0227a"/>',
  corn: '<path d="M50 8c22 10 26 40 14 74H36C24 48 28 18 50 8z" fill="#fabc34"/><g fill="#d9900f"><circle cx="42" cy="34" r="4"/><circle cx="58" cy="34" r="4"/><circle cx="50" cy="46" r="4"/><circle cx="40" cy="58" r="4"/><circle cx="60" cy="58" r="4"/><circle cx="50" cy="70" r="4"/></g><path d="M50 94Q14 84 24 46q18 12 26 48zM50 94q36-10 26-48-18 12-26 48z" fill="#5f9a3a"/>',
  heart: '<path d="M50 90C6 58 8 18 32 16q12 0 18 14 6-14 18-14c24 2 26 42-18 74z" fill="#f0227a"/><path d="M24 40q0-12 10-13" stroke="#ff9fc8" stroke-width="6" stroke-linecap="round" fill="none"/>',
  reroll: '<path d="M78 40A32 32 0 1 0 80 62" stroke="#5c2666" stroke-width="12" stroke-linecap="round" fill="none"/><path d="M88 18v28H60z" fill="#5c2666"/>',
  skip: '<path d="M18 22l30 28-30 28zM50 22l30 28-30 28z" fill="#5c2666"/>',
  lunchbox: '<path d="M36 34V22q0-6 6-6h16q6 0 6 6v12" stroke="#8f0f49" stroke-width="7" fill="none"/><rect x="10" y="32" width="80" height="54" rx="14" fill="#f0227a"/><path d="M10 54h80" stroke="#8f0f49" stroke-width="5"/><rect x="42" y="48" width="16" height="14" rx="4" fill="#fabc34"/>',
  big: '<path d="M50 4l10 18 20-10-4 22 22 4-14 16 14 16-22 4 4 22-20-10-10 18-10-18-20 10 4-22-22-4 14-16L2 38l22-4-4-22 20 10z" fill="#f0227a"/><path d="M50 24c6 0 6 6 3 9 9 0 14 5 13 12 9 2 11 9 9 15 3 9-3 17-13 17H38c-10 0-16-8-13-17-2-6 0-13 9-15-1-7 4-12 13-12 5-1 6-5 3-9z" fill="#7a4524"/>',
};
const letters = (id) => { const T = (id[0] === 'w' ? WEAPONS : FOODS)[id.slice(2)], n = (T ? T.name : id).replace(/^The /, '').split(' '); return (n.length > 1 ? n[0][0] + n[1][0] : n[0].slice(0, 2)); };
export function iconSVG(id) {
  if (id === 'poo') return pooSVG('rabbit'); if (DRAWN[id]) return svg(DRAWN[id]); const w = id[0] === 'w';
  return svg(`<path d="M50 6c30 0 44 18 44 44S78 94 50 94 6 78 6 50 20 6 50 6z" fill="${w ? '#7a4524' : '#1f9c9e'}"/><path d="M22 34q10-16 26-16" stroke="rgba(255,255,255,.5)" stroke-width="6" stroke-linecap="round" fill="none"/><text x="50" y="65" text-anchor="middle" font-family="Trebuchet MS,system-ui,sans-serif" font-weight="900" font-size="42" fill="#fbf5e8">${letters(id)}</text>`);
}

/* people in animal suits: a hood with ears [behind the hood, in front of it], a face looking out of it */
const SUIT = {
  rabbit: ['#f02d94', '<path d="M30 34Q18-4 34 4q10 8 10 30zM70 34Q82-4 66 4 56 12 56 34z" fill="#f02d94"/><path d="M35 28q-5-16 0-17 5 5 4 17zM65 28q5-16 0-17-5 5-4 17z" fill="#f7dfe6"/>', ''],
  wombat: ['#9a6a48', '<circle cx="24" cy="26" r="13" fill="#9a6a48"/><circle cx="76" cy="26" r="13" fill="#9a6a48"/><circle cx="24" cy="26" r="6" fill="#d9a88a"/><circle cx="76" cy="26" r="6" fill="#d9a88a"/>', ''],
  penguin: ['#2b2036', '<path d="M50 4q8 6 2 16h-6q-4-8 4-16z" fill="#2b2036"/>', '<path d="M39 25h22L50 40z" fill="#fabc34"/>'],
  goose: ['#f4eee0', '', '<path d="M32 26q18-18 36 0L50 41z" fill="#f08a24"/>'],
  cow: ['#f4eee0', '<path d="M22 26Q8 20 14 8q8 10 18 10zM78 26q14-6 8-18-8 10-18 10z" fill="#d8b98a"/><path d="M18 46q-16-2-12-13 16-3 20 6zM82 46q16-2 12-13-16-3-20 6z" fill="#4a3226"/>', '<path d="M62 20q22 6 21 28-15 0-20-12z" fill="#4a3226"/>'],
  hippo: ['#84398a', '<circle cx="28" cy="20" r="9" fill="#84398a"/><circle cx="72" cy="20" r="9" fill="#84398a"/><circle cx="28" cy="20" r="4" fill="#e9a3b8"/><circle cx="72" cy="20" r="4" fill="#e9a3b8"/>', ''],
  bird: ['#1f8f96', '<path d="M44 20q-4-16 6-18 2 6 0 8 8-4 10 0-6 2-6 10z" fill="#1f8f96"/>', '<path d="M40 26h20L50 40z" fill="#fabc34"/>'],
  elephant: ['#2fa7a4', '<path d="M22 40Q-6 20 6 52q4 20 20 18zM78 40q28-20 16 12-4 20-20 18z" fill="#2fa7a4"/><path d="M18 46Q4 36 10 54q3 10 12 10zM82 46q14-10 8 8-3 10-12 10z" fill="#7fd8d0"/>', ''],
};
export function faceSVG(id) {
  const [c, back, front] = SUIT[id] || SUIT.rabbit;
  return svg(`<path d="M18 100q0-20 32-20t32 20z" fill="${c}"/>${back}<ellipse cx="50" cy="54" rx="35" ry="36" fill="${c}"/>
    <ellipse cx="50" cy="62" rx="24" ry="21" fill="#f1c3a0"/>${EYES(41, 59, 59, 6)}<path d="M42 71q8 8 16 0" stroke="#17100f" stroke-width="3.500" stroke-linecap="round" fill="none"/>${front}`);
}

/** my own drawing of a face, for use inside another SVG */
export const faceAt = (id, x, y, s) => faceSVG(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);

/* ------------------------------------------------------------------ the real pictures first */
let app = null;
export function useApp(a) { app = a; }
const faces = new Map();     // animal -> canvas: a portrait is marched every time it is asked for, so ask once
let facesFrom = null;

/** The real picture (a canvas) or null. */
export function picCanvas(name) {
  const [kind, id] = name.split('.');
  if (kind === 'face') {
    const f = app && (app.figures || (app.renderer && app.renderer.figures));
    if (!f || typeof f.portrait !== 'function') return null;
    if (facesFrom !== f) { facesFrom = f; faces.clear(); }
    if (!faces.has(id)) { let c = null; try { c = f.portrait(id, 256); } catch (e) { console.warn('ui: portrait', id, e); } faces.set(id, c && c.width ? c : null); }
    return faces.get(id);
  }
  if (kind === 'poo' && id) return null;          // somebody's own: mine has the right colour
  const i = app && app.art && app.art.icons, c = i && i[name]; return c && c.width ? c : null;
}

/** Puts picture `name` in host: an icon's name ('w.squirt', 'f.beans', 'corn'), 'poo.cow' or 'face.cow'. Cheap to call again with the same name. */
export function setPic(host, name) {
  if (host._pic === name) return;
  host._pic = name; if (name) host.dataset.pic = name;          // (so that refresh() finds it again)
  host.textContent = '';
  if (!name) return;
  const src = picCanvas(name);
  if (src) {
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    host.append(c);
    return;
  }
  const [kind, id] = name.split('.');
  host.innerHTML = kind === 'face' ? faceSVG(id) : kind === 'poo' && id ? pooSVG(id) : iconSVG(name);
}
/** For building HTML: a place for a picture, filled in by fillPics. */
export const picTag = (name, cls = '') => `<i class="sk-pic ${cls}" data-pic="${name}"></i>`;
export function fillPics(root) { for (const n of root.querySelectorAll('[data-pic]')) setPic(n, n.dataset.pic); }
/** Forget what was drawn, so the next fillPics draws it again (the real art has arrived). */
export function stalePics(root) { for (const n of root.querySelectorAll('.sk-pic')) n._pic = undefined; }
export const animalName = (id) => (ANIMALS[id] ? ANIMALS[id].name : 'Someone');
