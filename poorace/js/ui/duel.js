// The point of the game as a picture: one toilet, somebody on it, and somebody outside. For the title, the help and the result.
import { ANIMALS } from '../core/catalog.js';
import { el, rgb } from './dom.js';
import { fillPics, picTag } from './art.js';

/** loser null: a fun run, nobody outside. how: 'race' (still running for it) | 'over' (too late, and it shows) */
export function duel(winner, loser, how = 'over') {
  if (!loser) { const one = el(`<div class="ru-duel is-over is-alone"><i class="ru-stall pf-slab"><i class="ru-stall-in">${picTag('face.' + winner)}</i><i class="ru-door pf-slab"><b>OCCUPIED</b><u></u></i></i></div>`); fillPics(one); return one; }
  const c = ((ANIMALS[loser] || {}).poo || {}).color || [100, 66, 34], wet = how === 'over';
  const node = el(`<div class="ru-duel ${wet ? 'is-over' : ''}"><i class="ru-stall pf-slab"><i class="ru-stall-in">${picTag('face.' + winner)}</i><i class="ru-door pf-slab"><b>${wet ? 'OCCUPIED' : 'FREE'}</b><u></u></i></i>
    <svg class="ru-mess" viewBox="0 0 200 60" aria-hidden="true">${wet ? `<path d="M12 36q0-14 26-14 14-13 42-7 26-9 48 3 38-3 48 11 12 5 6 12-22 11-86 9T12 36z" fill="${rgb(c, 1.1)}"/><path d="M40 28q16-8 34-5M112 26q18-3 30 3" stroke="${rgb(c, 1.8)}" stroke-width="4" stroke-linecap="round" fill="none"/>` : '<ellipse cx="100" cy="42" rx="70" ry="9" fill="rgba(42,16,38,.3)"/>'}</svg>
    <i class="ru-loser">${picTag('face.' + loser)}<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M8 30q-9 13 0 17 9-4 0-17zM92 22q-9 13 0 17 9-4 0-17zM97 52q-6 9 0 12 6-3 0-12z" fill="#8fe3ff"/></svg></i></div>`);
  fillPics(node); return node;
}
