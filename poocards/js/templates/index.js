// Card Shop: the ready-made cards. TEMPLATES in the order of OCCASIONS; fromTemplate(id, sizeId) makes a fresh card of one; SAYINGS are spare words.
import { OCCASIONS, SIZE_DEFAULT } from '../core/catalog.js';
import { newCard, normalize } from '../core/model.js';
import cheer from './a-cheer.js';
import heart from './b-heart.js';
import life from './c-life.js';
import season from './d-season.js';
import { refit } from './fit.js';
export { SAYINGS } from './sayings.js';

const all = [...cheer, ...heart, ...life, ...season];
export const TEMPLATES = OCCASIONS.flatMap((o) => all.filter((t) => t.occasion === o.id));
const byId = new Map(all.map((t) => [t.id, t]));
/** a fresh card made from a template, laid out for the size asked for. custom: { unit, w, h, fold } when sizeId is 'custom'. An unknown id gives a blank card. */
export function fromTemplate(id, sizeId = SIZE_DEFAULT, custom) {
  const blank = newCard(sizeId, custom), t = byId.get(id);
  return t ? refit(normalize({ ...t.build(), id: blank.id, made: blank.made, changed: blank.changed, size: blank.size })) : blank;
}
