// Card Shop: what a card is. Plain data (JSON all the way down), so that a card can be saved, shared, undone and tested without a
// browser. Nothing in here draws. See CONTRACT.md section 2 for the meaning of every field.
import { SIZE, SIZE_DEFAULT, BACKDROP, FONT_DEFAULT, FONTS, CAST, POSES, MOODS, STICKERS, FACE_NAME, TEXT_BOXES, SOUND, SOUND_DEFAULT, inches } from './catalog.js';

export const VERSION = 1;
let seq = 0;
export const uid = (p = 'i') => p + Date.now().toString(36).slice(-5) + (seq++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
export const clone = (o) => JSON.parse(JSON.stringify(o));
const num = (v, d, lo = -Infinity, hi = Infinity) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : d);
const col = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);

/** the faces a card of this fold has, in reading order, with the word the editor shows for each */
export function faceList(card) {
  const fold = card.size.fold;
  if (fold === 'none') return [{ id: 'front', name: 'Front' }, { id: 'back', name: 'Back' }];
  return [{ id: 'front', name: 'Front' }, { id: 'inL', name: fold === 'top' ? 'Inside, top' : 'Inside, left' }, { id: 'inR', name: fold === 'top' ? 'Inside, bottom' : 'Inside, right' }, { id: 'back', name: 'Back' }];
}
export const FACE_IDS = ['front', 'inL', 'inR', 'back'];
/** width over height of one face */
export const aspect = (card) => card.size.w / card.size.h;
/** one face in inches */
export const faceInches = (card) => ({ w: inches(card.size.w, card.size.unit), h: inches(card.size.h, card.size.unit) });
/** U: pixels per unit when a face is drawn w x h pixels (1000 units = its short side) */
export const unit = (w, h) => Math.min(w, h) / 1000;
/** the face in units: { w, h }, the short one being 1000 */
export const faceUnits = (card) => { const a = aspect(card); return a >= 1 ? { w: 1000 * a, h: 1000 } : { w: 1000, h: 1000 / a }; };

export const newFace = (bg) => ({ bg: bg ? clone(bg) : { id: 'none', colors: [], seed: 1 }, items: [] });
export function sizeOf(id, custom) {
  const s = SIZE[id] || SIZE[SIZE_DEFAULT];
  if (s.id !== 'custom') return { id: s.id, unit: s.unit, w: s.w, h: s.h, fold: s.fold };
  const c = custom || {}, u = c.unit === 'mm' ? 'mm' : 'in', lim = u === 'mm' ? [40, 450] : [1.5, 18];
  return { id: 'custom', unit: u, w: num(c.w, u === 'mm' ? 127 : 5, ...lim), h: num(c.h, u === 'mm' ? 178 : 7, ...lim), fold: ['side', 'top', 'none'].includes(c.fold) ? c.fold : 'side' };
}
export function newCard(sizeId = SIZE_DEFAULT, custom) {
  const now = Date.now();
  return { v: VERSION, id: uid('c'), name: 'My card', made: now, changed: now, sound: SOUND_DEFAULT, size: sizeOf(sizeId, custom), faces: { front: newFace(), inL: newFace(), inR: newFace(), back: newFace() } };
}

/* ---------- things on a face. x, y: where it is, 0..1 across and down the face. k: its scale. rot: degrees, clockwise. al: 0..1. ---------- */
export const makeFigure = (o = {}) => ({ t: 'fig', id: uid(), who: 'rabbit', pose: 'idle', pt: null, mood: 'happy', turn: 0.6, flip: false, mess: 0, shadow: true, x: 0.5, y: 0.82, k: 3, rot: 0, al: 1, ...o });
export const makeSticker = (o = {}) => ({ t: 'stk', id: uid(), s: 'pile.1', tint: null, face: null, flip: false, x: 0.5, y: 0.5, k: 3, rot: 0, al: 1, ...o });
// a picture of the maker's own (js/io own pictures): key names it in this browser's store; w, h: its shape. Its long side is PIC_SIZE * k units.
export const PIC_SIZE = 300;
export const makePic = (o = {}) => ({ t: 'pic', id: uid(), key: '', name: 'My picture', w: 1, h: 1, flip: false, x: 0.5, y: 0.5, k: 1.4, rot: 0, al: 1, ...o });
export const makeText = (o = {}) => ({ t: 'txt', id: uid(), text: 'Hello', font: FONT_DEFAULT, weight: 700, size: 110, color: '#432536', outline: null, shadow: false, align: 'center', lh: 1.1, ls: 0, wrap: 0, caps: false, arc: 0, box: 'none', boxColor: '#FFFFFF', tail: null, x: 0.5, y: 0.2, rot: 0, al: 1, ...o });
export const makePaint = (o = {}) => ({ t: 'pnt', id: uid(), key: null, auto: null, al: 1, ...o });

function fixItem(it) {
  if (!it || typeof it !== 'object') return null;
  const base = { id: typeof it.id === 'string' && it.id ? it.id : uid(), x: num(it.x, 0.5, -1, 2), y: num(it.y, 0.5, -1, 2), rot: num(it.rot, 0, -3600, 3600), al: num(it.al, 1, 0, 1) };
  if (it.t === 'fig') return { ...makeFigure(), ...it, ...base, who: CAST[it.who] ? it.who : 'rabbit', pose: POSES.includes(it.pose) ? it.pose : 'idle', pt: it.pt == null ? null : num(it.pt, null, 0, 30), mood: MOODS.includes(it.mood) ? it.mood : 'happy',
    turn: num(it.turn, 0.6, -1, 1), flip: !!it.flip, mess: num(it.mess, 0, 0, 1), shadow: it.shadow !== false, k: num(it.k, 3, 0.2, 30) };
  if (it.t === 'stk') return STICKERS[it.s] ? { ...makeSticker(), ...it, ...base, tint: col(it.tint, null), face: STICKERS[it.s].face != null && FACE_NAME[it.face] ? it.face : null, flip: !!it.flip, k: num(it.k, 3, 0.1, 40) } : null;
  if (it.t === 'pic') return typeof it.key === 'string' && it.key ? { ...makePic(), ...base, key: it.key.slice(0, 80), name: String(it.name ?? 'My picture').slice(0, 80), w: num(it.w, 1, 1, 20000), h: num(it.h, 1, 1, 20000), flip: !!it.flip, k: num(it.k, 1.4, 0.05, 40) } : null;
  if (it.t === 'txt') return { ...makeText(), ...it, ...base, text: String(it.text ?? '').slice(0, 2000), font: FONTS[it.font] ? it.font : FONT_DEFAULT, weight: num(it.weight, 700, 100, 900), size: num(it.size, 110, 8, 1200), color: col(it.color, '#432536'),
    outline: it.outline && typeof it.outline === 'object' ? { c: col(it.outline.c, '#FFFFFF'), w: num(it.outline.w, 0.1, 0, 0.4) } : null, shadow: !!it.shadow, align: ['left', 'center', 'right'].includes(it.align) ? it.align : 'center',
    lh: num(it.lh, 1.1, 0.6, 2.5), ls: num(it.ls, 0, -0.1, 0.6), wrap: num(it.wrap, 0, 0, 4000), caps: !!it.caps, arc: num(it.arc, 0, -300, 300), box: TEXT_BOXES.includes(it.box) ? it.box : 'none', boxColor: col(it.boxColor, '#FFFFFF'),
    tail: it.tail && typeof it.tail === 'object' ? { x: num(it.tail.x, 0.5, -1, 2), y: num(it.tail.y, 0.5, -1, 2) } : null };
  if (it.t === 'pnt') return { ...makePaint(), id: base.id, al: base.al, key: typeof it.key === 'string' ? it.key : null, auto: it.auto && typeof it.auto === 'object' ? clone(it.auto) : null };
  return null;
}
function fixFace(f) {
  const bg = f && f.bg && BACKDROP[f.bg.id] ? { id: f.bg.id, colors: (Array.isArray(f.bg.colors) ? f.bg.colors : []).map((c) => col(c, null)).filter(Boolean).slice(0, 6), seed: num(f.bg.seed, 1, 0, 1e9) } : { id: 'none', colors: [], seed: 1 };
  const seen = new Set(), items = [];
  for (const raw of (f && Array.isArray(f.items) ? f.items : []).slice(0, 80)) { const it = fixItem(raw); if (!it) continue; while (seen.has(it.id)) it.id = uid(); seen.add(it.id); items.push(it); }
  return { bg, items };
}
/** make anything card-shaped into a sound card (unknown friends, poses, fonts and stickers fall back or drop out); never throws */
export function normalize(raw) {
  const c = raw && typeof raw === 'object' ? raw : {}, s = c.size || {}, now = Date.now();
  const card = { v: VERSION, id: typeof c.id === 'string' && c.id ? c.id : uid('c'), name: String(c.name ?? 'My card').slice(0, 80), made: num(c.made, now), changed: num(c.changed, now), sound: SOUND[c.sound] ? c.sound : SOUND_DEFAULT, size: sizeOf(SIZE[s.id] ? s.id : 'custom', s), faces: {} };
  if (c.from) card.from = String(c.from).slice(0, 60);      // the template it began as
  for (const id of FACE_IDS) card.faces[id] = fixFace(c.faces && c.faces[id]);
  return card;
}

/* ---------- small helpers every module may use ---------- */
export const face = (card, id) => card.faces[id] || card.faces.front;
export const findItem = (card, faceId, itemId) => face(card, faceId).items.find((i) => i.id === itemId) || null;
export const paintOf = (card, faceId) => face(card, faceId).items.find((i) => i.t === 'pnt') || null;
/** how many pictures of the maker's own are on the sides this card has: those cannot travel in a link */
export const ownPics = (card) => faceList(card).reduce((n, f) => n + card.faces[f.id].items.filter((i) => i.t === 'pic').length, 0);
/** the colours a backdrop is drawn with: the card's own where it gives them, the catalog's otherwise */
export const bgColors = (bg) => { const d = (BACKDROP[bg.id] || BACKDROP.none).colors; return d.map((c, i) => bg.colors[i] || c); };
/** change a card's size; everything on it is placed in fractions of the face, so nothing has to move */
export function resize(card, sizeId, custom) { card.size = sizeOf(sizeId, custom); return card; }
