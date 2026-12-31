// Card Shop templates: the short words a template is written in. Everything is laid out for the tall Half Letter face, 1000 x 1545 units
// (x, y are fractions of the face, sizes are units); js/templates/fit.js re-lays it for other shapes. See NOTES.md.
import { FONTS } from '../core/catalog.js';
import { makeFigure, makeSticker, makeText, makePaint } from '../core/model.js';
import { settle, arrange, boxOf } from './measure.js';

import { figBox } from './figbox.js';
import { soundFor } from './sounds.js';

export const TALL = 1545;
export const INK = '#432536', CREAM = '#F6EBD6', WHITE = '#FFFFFF', PINK = '#F0307F', ROSE = '#E07A93', BLUSH = '#F3B3BC', RED = '#D93A32', ORANGE = '#E27B3A', GOLD = '#F8BC34', LIME = '#A9C64C', MINT = '#6CC08C', GREEN = '#5D9C52',
  TEAL = '#1E9196', BLUE = '#3D9DC8', SKY = '#7CC4E8', PLUM = '#73397A', LILAC = '#BC97CC', NIGHT = '#2B1E4A', DARK = '#6B3B26', BROWN = '#96603C', TAN = '#C98F5C', SAND = '#DCC6A2', GREY = '#75808C';

/** a backdrop: G('burst', GOLD, CREAM). A number among the colours is its seed. */
export const G = (id, ...c) => ({ bg: { id, colors: c.filter((v) => typeof v === 'string'), seed: c.find((v) => typeof v === 'number') ?? 7 } });
/** a friend, feet at (x, y); k: 2.5 small .. 5 big */
export const F = (who, pose, x, k, o = {}) => makeFigure({ who, pose, x, y: 0.9, k, ...o });
/** a sticker */
export const S = (s, x, y, k, o = {}) => makeSticker({ s, x, y, k, ...(typeof o === 'string' ? { tint: o } : o) });
const heavy = (font) => FONTS[font].w[FONTS[font].w.length - 1];
/** lettering, its middle at (0.5, y) unless told */
export const W = (text, y, size, font, color = INK, o = {}) => makeText({ text, y, size, font, weight: heavy(font), color, wrap: 820, ...o });
/** what friend number `who` on this face says (0 = the first one listed); the tail finds the mouth */
export const B = (text, who, x, y, size, o = {}) => ({ ...makeText({ text, x, y, size, font: 'Fredoka', weight: 600, box: 'say', wrap: 620, ...o }), of: who });
/** poo paint that paints itself */
export const A = (kind, seed, color, text = '') => makePaint({ auto: { kind, seed, color, text } });
/** an outline for lettering on a busy ground */
export const line = (c, w = 0.1) => ({ outline: { c, w } });

// where a friend's mouth is, as a share of its height (the goose carries its head high, the rabbit's ears are half of it)
const MOUTH = { rabbit: 0.5, wombat: 0.64, penguin: 0.68, goose: 0.86, cow: 0.72, hippo: 0.6, bird: 0.56, elephant: 0.6, kengo: 0.5 };
const LOW = { squat: 0.72, strain: 0.75, sit: 0.68, bow: 0.55, dance5: 0.4, down: 0.2, slip: 0.2, sleep: 0.25, push: 0.75 };
export function mouth(f) { const [, top] = figBox(f.who, f.pose), h = -top * f.k; return { x: f.x + (f.flip ? -1 : 1) * 0.012 * f.k, y: f.y - Math.max(20, h * MOUTH[f.who]) / TALL }; }

// grounds with things drawn on them: words there get an edge in the ground's own colour, so that nothing runs through the letters
const BUSY = new Set(['dots', 'hearts', 'stars', 'confetti', 'sky', 'snow', 'poops', 'paper', 'hill', 'checks']);
function side([ground, ...items], most = 1.25, still = false) {
  const figs = items.filter((i) => i.t === 'fig');
  for (const f of figs) {      // nobody loses an arm at the edge
    let b = boxOf(f, 1000, TALL); if (b.x1 - b.x0 > 970) { f.k = +(f.k * 970 / (b.x1 - b.x0)).toFixed(2); b = boxOf(f, 1000, TALL); }
    f.x = +(f.x + (Math.max(0, 15 - b.x0) - Math.max(0, b.x1 - 985)) / 1000).toFixed(4);
  }
  for (const it of items) if ('of' in it) {
    const f = figs[it.of]; delete it.of; if (!f) continue;
    const m = mouth(f), dx = (it.x - m.x) * 1000, dy = (it.y - m.y) * TALL, d = Math.hypot(dx, dy) || 1, r = 30 * f.k;      // stop short of the face, on the bubble's side
    it.tail = { x: +(m.x + dx / d * r / 1000).toFixed(4), y: +(m.y + dy / d * r / TALL).toFixed(4) };
  }
  for (const it of items) if (it.t === 'txt') { settle(it); if (it.box === 'none' && !it.outline && BUSY.has(ground.bg.id) && ground.bg.colors[0]) it.outline = { c: ground.bg.colors[0], w: 0.16 }; }
  if (!still) arrange(items, ground.bg.id, most, 1000, TALL);
  return { bg: ground.bg, items };
}
/** the back cover: a tiny pile, the address, and sometimes one more joke */
export const back = (color = CREAM, joke = '', ink = INK) => [G('color', color), ...(joke ? [W(joke, 0.45, 64, 'Patrick Hand', ink, { wrap: 600 })] : []), S('pile.0', 0.5, 0.9, 1.3), W('made at poopfriends.com', 0.93, 34, 'Fredoka', ink, { weight: 400, wrap: 0 })];

/** one template. c = { f: front, l: inside left (bare unless given), r: inside right, b: [back colour, back joke, ink] }, each made anew by a function */
export const T = (id, name, occasion, tags, c) => ({
  id, name, occasion, tags,
  build() {
    const d = c(), seed = [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7);
    const faces = { front: side(d.f), inL: side(d.l || [G('color', d.r[0].bg.colors[0] || CREAM)]), inR: side(d.r, 1.4), back: side(back(...(d.b || [])), 1, true) };
    for (const k in faces) if (faces[k].bg.seed === 7) faces[k].bg.seed = seed;
    return { v: 1, name, from: id, sound: soundFor(id, occasion), faces };
  },
});
