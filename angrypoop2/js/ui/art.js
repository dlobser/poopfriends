// Pictures for the menus and the HUD: the real ones from app.art.icons and app.figures.portrait, or simple
// drawings of my own when those are not there (yet).
import { ANIMALS, FOOD, THINGS } from '../core/catalog.js';
import { rgb } from './dom.js';

const svg = (body, box = '0 0 100 100') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const EYES = (x1, x2, y, r = 6) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="#17100f"/><circle cx="${x2}" cy="${y}" r="${r}" fill="#17100f"/><circle cx="${x1 - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#fff"/><circle cx="${x2 - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#fff"/>`;

/** The furious face: brows, eyes, a mouth full of teeth, no nose. */
const FURY = `<path d="M29 40l17 8M71 40l-17 8" stroke="#17100f" stroke-width="6" stroke-linecap="round"/>${EYES(39, 61, 54, 7)}
  <path d="M36 72q14-11 28 0l-2 7q-12-5-24 0z" fill="#17100f"/><path d="M43 69.500l1.500 5 3-6zM52 68l2 5.500 3-4.500z" fill="#fff"/>`;

export function pooSVG(id) {
  const a = ANIMALS[id] || ANIMALS.rabbit, c = a.poo.color;
  const body = a.poo.shape === 'box' ? 'M22 14h56q9 0 9 9v56q0 9-9 9H22q-9 0-9-9V23q0-9 9-9z'
    : 'M50 9c9 0 9 9 5 13 13 0 21 7 19 17 13 3 17 13 13 23 5 14-5 27-20 28H33C18 89 8 76 13 62c-4-10 0-20 13-23-2-9 4-14 13-16 8-2 12-6 11-14z';
  return svg(`<path d="${body}" fill="${rgb(c, 0.55)}" transform="translate(0 4)"/><path d="${body}" fill="${rgb(c, 1.12)}"/>
    <path d="M27 38q6-9 17-10" stroke="${rgb(c, 1.9)}" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/>${FURY}`);
}

const FOODS = {
  chili: '<path d="M24 26c22-6 44 14 52 58-28-4-58-24-52-58z" fill="#e0301e"/><path d="M34 36c10 0 22 12 28 28" stroke="#ff8a6a" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M28 30q-2-14 8-18" stroke="#5f9a3a" stroke-width="8" stroke-linecap="round" fill="none"/>',
  coffee: '<ellipse cx="50" cy="50" rx="29" ry="39" fill="#7a4524" transform="rotate(28 50 50)"/><path d="M66 18q-26 18-16 34T34 84" stroke="#3b1d0c" stroke-width="7" stroke-linecap="round" fill="none"/>',
  sprinkles: '<path d="M20 48h60l-8 38H28z" fill="#efe6d6"/><path d="M16 48c0-44 68-44 68 0z" fill="#ee4290"/><g stroke-width="6" stroke-linecap="round"><path d="M32 36l7-5" stroke="#fabc34"/><path d="M50 26l6 5" stroke="#5fd6d0"/><path d="M64 38l6-4" stroke="#fff"/><path d="M46 42l7-2" stroke="#fff"/></g>',
  nut: '<path d="M50 10l35 20v40L50 90 15 70V30z" fill="#6d7780"/><path d="M50 10l35 20-35 20-35-20z" fill="#9aa6ae"/><circle cx="50" cy="50" r="17" fill="#2b3036"/>',
  gum: '<circle cx="50" cy="50" r="38" fill="#ff6fae"/><path d="M28 40q8-16 24-17" stroke="#ffd0e4" stroke-width="8" stroke-linecap="round" fill="none"/>',
  marshmallow: '<rect x="18" y="22" width="64" height="60" rx="18" fill="#d9ccb4"/><ellipse cx="50" cy="32" rx="32" ry="17" fill="#fffaf0"/>',
  magnet: '<path d="M22 84V44a28 28 0 0 1 56 0v40" stroke="#d8252f" stroke-width="20" fill="none"/><path d="M12 72h20v14H12zM68 72h20v14H68z" fill="#efe6d6"/>',
  lemon: '<path d="M12 56q4-34 40-36 14-1 24-10 6 6 4 14 14 40-26 54-14 4-24 2-8 6-14 4 2-8-4-28z" fill="#ffd32e"/><path d="M30 48q6-14 22-16" stroke="#fff3a8" stroke-width="7" stroke-linecap="round" fill="none"/>',
  prune: '<path d="M50 18c26-6 40 14 36 36S64 90 46 84 12 68 16 44s16-24 34-26z" fill="#5c2666"/><path d="M34 34q10 16 4 38M54 28q10 22 2 46M70 36q4 14-2 28" stroke="#8a4f96" stroke-width="5" stroke-linecap="round" fill="none"/>',
  nugget: '<path d="M22 40l20-22 28 6 16 28-14 30-34 4-24-20z" fill="#f2a922"/><path d="M22 40l20-22 28 6-18 20z" fill="#ffe07a"/><path d="M52 44l34 8-14 30z" fill="#c67d12"/>',
};
export const foodSVG = (id) => svg(FOODS[id] || '<circle cx="50" cy="50" r="36" fill="#b9ae9d"/>');

/** A toilet roll: the game's star. */
export const ROLL = svg('<path d="M20 30v46c0 9 13 15 30 15s30-6 30-15V30z" fill="#e4d8c2"/><path d="M80 48q10 4 10 20v22q-8-6-14 0V60z" fill="#f6efe0"/><ellipse cx="50" cy="30" rx="30" ry="16" fill="#fffaf0"/><ellipse cx="50" cy="30" rx="12" ry="6.500" fill="#8a5a34"/><path d="M26 50q24 14 48 0" stroke="#cbbc9f" stroke-width="3" stroke-dasharray="5 5" fill="none"/>');
// copied from poofighter/js/ui/dom.js
export const TOILET = svg(`<path d="M9 6h13a4 4 0 0 1 4 4v24H9a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z" fill="#f4eee0"/><path d="M22 6a4 4 0 0 1 4 4v24h-5V6z" fill="#d5c4a8"/>
  <path d="M10 13h7" stroke="#fabc34" stroke-width="4.500" stroke-linecap="round"/>
  <path d="M20 34h38c0 11-7 17-15 18l2 8H23l2-9c-4-3-6-9-5-17z" fill="#f4eee0"/><path d="M58 34c0 11-7 17-15 18l2 8h-8l-1-9c9-3 14-9 15-17z" fill="#d5c4a8"/>
  <rect x="16" y="27" width="46" height="9" rx="4.500" fill="#ee4290"/>`, '0 0 64 64');

/** A small building for the "wrecked" meter: one floor on another. */
export const TOWER = svg('<g fill="currentColor"><rect x="14" y="4" width="72" height="13" rx="4"/><rect x="21" y="19" width="15" height="21" rx="3"/><rect x="64" y="19" width="15" height="21" rx="3"/><rect x="10" y="42" width="80" height="13" rx="4"/><rect x="18" y="57" width="16" height="37" rx="3"/><rect x="42" y="57" width="16" height="37" rx="3"/><rect x="66" y="57" width="16" height="37" rx="3"/></g>');
export const RUBBLE = svg('<g fill="currentColor"><rect x="4" y="80" width="46" height="13" rx="4"/><rect x="52" y="78" width="42" height="14" rx="4" transform="rotate(-9 73 85)"/><rect x="24" y="63" width="15" height="21" rx="3" transform="rotate(62 31 73)"/><rect x="50" y="58" width="16" height="24" rx="3" transform="rotate(-38 58 70)"/></g>');
/** For a thing whose picture is not there. */
const THING = svg('<rect x="20" y="16" width="60" height="68" rx="14" fill="#a9b7bd"/><path d="M50 32v24M50 68v1" stroke="#2a1026" stroke-width="10" stroke-linecap="round"/>');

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

/** A thing (phone, keys...) cut out of the game's own atlas and lit a little: that page holds colour and relief, not finished pictures. */
const lit = new Map(); let litFrom = null;
function thingCanvas(id) {
  const A = app && app.art, f = A && A.frames && A.frames[`thing.${id}`], C = A && A.atlas && A.atlas.albedo, N = A && A.atlas && A.atlas.relief;
  if (!f || !C || !C.data) return null;
  if (litFrom !== A) { litFrom = A; lit.clear(); }
  if (lit.has(id)) return lit.get(id);
  const w = Math.round(f.w), h = Math.round(f.h), c = document.createElement('canvas'), n = Math.max(w, h), g = (c.width = c.height = n, c.getContext('2d')), im = g.createImageData(w, h), D = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((Math.round(f.y) + y) * C.width + Math.round(f.x) + x) * 4, o = (y * w + x) * 4, nx = N ? N.data[i] / 127.5 - 1 : 0, ny = N ? N.data[i + 1] / 127.5 - 1 : 0;
    const l = 1.12 - nx * 0.4 - ny * 0.5, s = Math.max(0, -nx * 0.5 - ny * 0.75 - 0.35) * 150; for (let k = 0; k < 3; k++) D[o + k] = C.data[i + k] * l + s; D[o + 3] = C.data[i + 3];
  }
  g.putImageData(im, (n - w) >> 1, (n - h) >> 1); lit.set(id, c); return c;
}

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
  if (kind === 'thing') { try { return thingCanvas(id); } catch (e) { console.warn('ui: thing', id, e); return null; } }
  const i = app && app.art && app.art.icons;
  return (i && (i[name] || (id && i[id]))) || null;
}

/** Puts picture `name` in host: 'food.chili', 'poo.cow', 'face.cow', 'star', 'toilet'. Cheap to call again with the same name. */
export function setPic(host, name) {
  if (host._pic === name) return;
  host._pic = name;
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
  host.innerHTML = kind === 'food' ? foodSVG(id) : kind === 'poo' ? pooSVG(id) : kind === 'face' ? faceSVG(id) : kind === 'star' ? ROLL : kind === 'thing' ? THING : TOILET;
}
/** For building HTML: a place for a picture, filled in by fillPics. */
export const picTag = (name, cls = '') => `<i class="ap-pic ${cls}" data-pic="${name}"></i>`;
export function fillPics(root) { for (const n of root.querySelectorAll('[data-pic]')) setPic(n, n.dataset.pic); }
/** Forget what was drawn, so the next fillPics draws it again (the real art has arrived). */
export function stalePics(root) { for (const n of root.querySelectorAll('.ap-pic')) n._pic = undefined; }
export const foodName = (id) => (FOOD[id] ? FOOD[id].name : String(id));
export const thingName = (id) => (THINGS[id] ? THINGS[id].name : 'Something');
export const animalName = (id) => (ANIMALS[id] ? ANIMALS[id].name : 'Someone');
