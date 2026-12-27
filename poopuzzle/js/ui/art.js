// Pictures for the menus and the HUD: the real ones from app.art.icons and app.figures.portrait, or simple drawings of my own when
// those are not there (yet).
import { ANIMALS, FOOD } from '../core/catalog.js';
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

/* the five bites, each with its own outline */
const F = (id, k = 1) => rgb((FOOD[id] || { color: [190, 170, 150] }).color, k);
const FOODS = {
  chili: () => `<path d="M30 22C62 8 92 34 88 62 85 82 62 92 40 84c18-4 26-14 22-26C56 44 36 50 26 40c-5-6-2-15 4-18z" fill="${F('chili')}"/><path d="M42 26q24-4 34 18" stroke="${F('chili', 1.5)}" stroke-width="6" stroke-linecap="round" fill="none" opacity=".7"/><path d="M29 30Q14 26 16 10" stroke="#5f9a3a" stroke-width="9" stroke-linecap="round" fill="none"/>${EYES(60, 78, 52, 5.500)}${SMILE(70, 64, 5)}`,
  corn: () => `<path d="M24 20q26-14 52 0 10 6 11 26 1 26-13 36-24 10-48 0Q12 72 13 46q1-20 11-26z" fill="${F('corn')}"/><path d="M28 28q10-7 24-7" stroke="#fff3b8" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M30 80q20 9 40 0l-6-9q-14 5-28 0z" fill="#fff0c4"/>${EYES(38, 62, 48)}${SMILE(50, 60)}`,
  pea: () => `<circle cx="50" cy="50" r="38" fill="${F('pea')}"/><path d="M44 13q6 9 14 1" stroke="${F('pea', 0.65)}" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M24 40q5-13 17-17" stroke="${F('pea', 1.6)}" stroke-width="7" stroke-linecap="round" fill="none"/>${EYES(38, 62, 50)}${SMILE(50, 63)}`,
  berry: () => `<circle cx="50" cy="55" r="36" fill="${F('berry')}"/><path d="M50 8l8 13 15-3-5 15H32l-5-15 15 3z" fill="${F('berry', 0.62)}"/><path d="M24 50q4-11 13-15" stroke="${F('berry', 1.55)}" stroke-width="7" stroke-linecap="round" fill="none"/>${EYES(38, 62, 57)}${SMILE(50, 70)}`,
  donut: () => `<circle cx="50" cy="50" r="40" fill="#d99a58"/><path d="M50 13c22 0 36 16 36 36 0 10-6 12-11 20-7 11-15 7-25 10-12 3-18-4-27-10-8-6-9-12-9-22 0-20 16-34 36-34z" fill="${F('donut')}"/><circle cx="50" cy="60" r="11" fill="#5a2b3c"/><g stroke-width="5" stroke-linecap="round"><path d="M27 30l6-5" stroke="#fabc34"/><path d="M68 25l5 5" stroke="#5fd6d0"/><path d="M48 21h7" stroke="#fff"/><path d="M76 58l2 6" stroke="#fff"/></g>${EYES(36, 64, 41)}`,
  crust: () => '<path d="M16 20q34-10 68 0 8 32 0 62-34 8-68 0-8-32 0-62z" fill="#7d5433"/><path d="M20 24q30-8 60 0" stroke="#a87a50" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M30 34l14 16-8 14 12 14M62 28l-6 18 14 12-4 18" stroke="#46290f" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none"/>',
  cube: () => '<path d="M14 30L34 12h54L72 30z" fill="#93643c"/><path d="M72 30l16-18v54L72 88z" fill="#4a2c15"/><path d="M14 30h58v58H14z" fill="#6b4323"/><path d="M22 38h40" stroke="#8d6038" stroke-width="6" stroke-linecap="round"/>',
};
export const foodSVG = (id) => svg(Object.hasOwn(FOODS, id) ? FOODS[id]() : '<circle cx="50" cy="50" r="36" fill="#b9ae9d"/>');
/** the same drawing for use inside another SVG */
export const foodAt = (id, x, y, s) => foodSVG(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);

/** what a friend's attack looks like coming down: what falls, and where */
export function attackSVG(id) {
  const a = (ANIMALS[id] || ANIMALS.rabbit).attack, c = pooColor(id), n = 6, W = 180, w = W / n, floor = 92, aim = 3;
  const many = a.spread === 'even' ? [1, 1, 1, 1, 1, 1] : a.spread === 'scatter' ? [0, 1, 0, 0, 1, 1] : [0, 0, 1, 2, 1, 0]; let s = '';
  for (let i = 0; i < n; i++) {
    const x = i * w, mid = x + w / 2, k = many[i]; if (!k) continue;
    if (a.kind === 'wet') s += `<path d="M${mid} ${a.spread === 'aim' ? 12 : 16 + (i % 2) * 8}q-9 18 0 24 9-6 0-24z" fill="${rgb(c, 1.1)}"/><path d="M${mid} ${40 + (i % 2) * 8}q-7 14 0 19 7-5 0-19z" fill="${rgb(c, 1.1)}"/>`;
    else if (a.kind === 'cubes') s += `<rect x="${x + 2}" y="${k > 1 ? 18 : 40}" width="${w - 4}" height="${w - 4}" rx="3" fill="${rgb(c, 1.25)}" stroke="${rgb(c, 0.6)}" stroke-width="3"/>`;
    else s += `<circle cx="${mid}" cy="${22 + (i % 3) * 12}" r="${w * 0.33}" fill="${rgb(c, 1.15)}" stroke="${rgb(c, 0.6)}" stroke-width="3"/>${k > 1 ? `<circle cx="${mid}" cy="54" r="${w * 0.33}" fill="${rgb(c, 1.15)}" stroke="${rgb(c, 0.6)}" stroke-width="3"/>` : ''}`;
  }
  if (a.kind === 'wet') { const h = a.spread === 'even' ? [14, 14, 14, 14, 14, 14, 14] : a.spread === 'scatter' ? [4, 14, 12, 5, 14, 17, 14] : [2, 6, 16, 26, 24, 10, 2]; s += `<path d="M0 ${floor}${h.map((v, i) => `L${i * w} ${floor - v}`).join('')}V${floor}z" fill="${rgb(c, 1.1)}" stroke="${rgb(c, 1.1)}" stroke-width="7" stroke-linejoin="round"/>`; }
  else many.forEach((k, i) => { for (let j = 0; j < k; j++) { const y = floor - (j + 1) * w + 2; s += a.kind === 'cubes' ? `<rect x="${i * w + 2}" y="${y}" width="${w - 4}" height="${w - 4}" rx="3" fill="${rgb(c, 1.25)}" stroke="${rgb(c, 0.6)}" stroke-width="3"/>` : `<rect x="${i * w + 2}" y="${y}" width="${w - 4}" height="${w - 4}" rx="9" fill="${rgb(c, 1.15)}" stroke="${rgb(c, 0.6)}" stroke-width="3"/>`; } });
  return svg(`<path d="M-8-2V96q0 6 6 6H${W + 2}q6 0 6-6V-2" fill="none" stroke="#f4eee0" stroke-width="7" stroke-linecap="round" opacity=".8"/>${s}`, '-14 -8 208 116');
}

/** The roll: a round won. */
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
  const i = app && app.art && app.art.icons;
  const c = i && (i[name] || (kind === 'food' && i[id])); return c && c.width ? c : null;
}

/** Puts picture `name` in host: 'food.chili', 'crust', 'cube', 'star', 'poo.cow', 'attack.cow', 'face.cow'. Cheap to call again with the same name. */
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
  host.innerHTML = kind === 'food' ? foodSVG(id) : kind === 'poo' ? pooSVG(id) : kind === 'face' ? faceSVG(id) : kind === 'attack' ? attackSVG(id) : kind === 'crust' || kind === 'cube' ? foodSVG(kind) : ROLL;
}
/** For building HTML: a place for a picture, filled in by fillPics. */
export const picTag = (name, cls = '') => `<i class="bu-pic ${cls}" data-pic="${name}"></i>`;
export function fillPics(root) { for (const n of root.querySelectorAll('[data-pic]')) setPic(n, n.dataset.pic); }
/** Forget what was drawn, so the next fillPics draws it again (the real art has arrived). */
export function stalePics(root) { for (const n of root.querySelectorAll('.bu-pic')) n._pic = undefined; }
export const animalName = (id) => (ANIMALS[id] ? ANIMALS[id].name : 'Someone');
