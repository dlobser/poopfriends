// Pictures for the menus and the HUD: the real ones from app.art.icons and app.figures.portrait, or simple drawings of my own when
// those are not there (yet).
import { ANIMALS } from '../core/catalog.js';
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

/* what lies on the track, for the help and for when the real pictures are not there */
const FOODS = {
  beans: () => `<path d="M20 34h60l-6 48q-24 10-48 0z" fill="#2ba3a2"/><ellipse cx="50" cy="34" rx="31" ry="12" fill="#c9584c"/><g fill="#e8926b"><ellipse cx="38" cy="31" rx="8" ry="5"/><ellipse cx="55" cy="35" rx="8" ry="5"/><ellipse cx="64" cy="29" rx="7" ry="4"/></g><path d="M28 48l4 30" stroke="#9fe6df" stroke-width="5" stroke-linecap="round"/>${EYES(40, 60, 58)}${SMILE(50, 69)}`,
  chili: () => `<path d="M30 22C62 8 92 34 88 62 85 82 62 92 40 84c18-4 26-14 22-26C56 44 36 50 26 40c-5-6-2-15 4-18z" fill="#e0453a"/><path d="M42 26q24-4 34 18" stroke="#ff9a86" stroke-width="6" stroke-linecap="round" fill="none" opacity=".7"/><path d="M29 30Q14 26 16 10" stroke="#5f9a3a" stroke-width="9" stroke-linecap="round" fill="none"/>${EYES(60, 78, 52, 5.500)}${SMILE(70, 64, 5)}`,
  donut: () => `<circle cx="50" cy="50" r="40" fill="#d99a58"/><path d="M50 13c22 0 36 16 36 36 0 10-6 12-11 20-7 11-15 7-25 10-12 3-18-4-27-10-8-6-9-12-9-22 0-20 16-34 36-34z" fill="#ff7fb2"/><circle cx="50" cy="60" r="11" fill="#5a2b3c"/><g stroke-width="5" stroke-linecap="round"><path d="M27 30l6-5" stroke="#fabc34"/><path d="M68 25l5 5" stroke="#5fd6d0"/><path d="M48 21h7" stroke="#fff"/></g>${EYES(36, 64, 41)}`,
};
export const foodSVG = (id) => svg(Object.hasOwn(FOODS, id) ? FOODS[id]() : FOODS.beans());
/** the same drawing for use inside another SVG */
export const foodAt = (id, x, y, s) => foodSVG(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);
export const pooAt = (id, x, y, s) => pooSVG(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);

/** The roll. */
export const ROLL = svg('<ellipse cx="50" cy="50" rx="40" ry="40" fill="#f4eee0"/><circle cx="50" cy="50" r="30" fill="none" stroke="#d9ccb4" stroke-width="4"/><circle cx="50" cy="50" r="15" fill="#b98a58"/><circle cx="50" cy="50" r="9" fill="#4a2c15"/>');

/* people in animal suits: a hood with ears [behind the hood, in front of it], a face looking out of it */
const SUIT = {
  rabbit: ['#ead9cb', '<path d="M30 34Q18-4 34 4q10 8 10 30zM70 34Q82-4 66 4 56 12 56 34z" fill="#ead9cb"/><path d="M35 28q-5-16 0-17 5 5 4 17zM65 28q5-16 0-17-5 5-4 17z" fill="#f59abb"/>', ''],
  wombat: ['#9a6a48', '<circle cx="24" cy="26" r="13" fill="#9a6a48"/><circle cx="76" cy="26" r="13" fill="#9a6a48"/><circle cx="24" cy="26" r="6" fill="#d9a88a"/><circle cx="76" cy="26" r="6" fill="#d9a88a"/>', ''],
  penguin: ['#2f4858', '<path d="M50 4q8 6 2 16h-6q-4-8 4-16z" fill="#2f4858"/>', '<path d="M39 25h22L50 40z" fill="#fabc34"/>'],
  goose: ['#f4eee0', '', '<path d="M32 26q18-18 36 0L50 41z" fill="#f08a24"/>'],
  cow: ['#f4eee0', '<path d="M22 26Q8 20 14 8q8 10 18 10zM78 26q14-6 8-18-8 10-18 10z" fill="#d8b98a"/><path d="M18 46q-16-2-12-13 16-3 20 6zM82 46q16-2 12-13-16-3-20 6z" fill="#4a3226"/>', '<path d="M62 20q22 6 21 28-15 0-20-12z" fill="#4a3226"/>'],
  hippo: ['#9a7f9c', '<circle cx="28" cy="20" r="9" fill="#9a7f9c"/><circle cx="72" cy="20" r="9" fill="#9a7f9c"/><circle cx="28" cy="20" r="4" fill="#e9a3b8"/><circle cx="72" cy="20" r="4" fill="#e9a3b8"/>', ''],
  bird: ['#8794a4', '<path d="M44 20q-4-16 6-18 2 6 0 8 8-4 10 0-6 2-6 10z" fill="#8794a4"/>', '<path d="M40 26h20L50 40z" fill="#fabc34"/>'],
  elephant: ['#8fa3ad', '<path d="M22 40Q-6 20 6 52q4 20 20 18zM78 40q28-20 16 12-4 20-20 18z" fill="#8fa3ad"/><path d="M18 46Q4 36 10 54q3 10 12 10zM82 46q14-10 8 8-3 10-12 10z" fill="#e3b3ba"/>', ''],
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
    if (!faces.has(id)) { let c = null; try { c = f.portrait(id, 320); } catch (e) { console.warn('ui: portrait', id, e); } faces.set(id, c && c.width ? c : null); }
    return faces.get(id);
  }
  if (kind === 'poo') return null;          // (the art's poo is white, to be tinted; mine has its colour already)
  const i = app && app.art && app.art.icons;
  const c = i && (i[name] || i[id] || i[kind] || i['snack.' + id]); return c && c.width ? c : null;
}

/** Puts picture `name` in host: 'food.chili', 'star', 'poo.cow', 'face.cow'. Cheap to call again with the same name. */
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
  host.innerHTML = kind === 'food' ? foodSVG(id) : kind === 'poo' ? pooSVG(id) : kind === 'face' ? faceSVG(id) : ROLL;
}
/** For building HTML: a place for a picture, filled in by fillPics. */
export const picTag = (name, cls = '') => `<i class="ru-pic ${cls}" data-pic="${name}"></i>`;
export function fillPics(root) { for (const n of root.querySelectorAll('[data-pic]')) setPic(n, n.dataset.pic); }
/** Forget what was drawn, so the next fillPics draws it again (the real art has arrived). */
export function stalePics(root) { for (const n of root.querySelectorAll('.ru-pic')) n._pic = undefined; }
export const animalName = (id) => (ANIMALS[id] ? ANIMALS[id].name : 'Someone');
