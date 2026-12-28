// The point of the game as a picture: somebody in a box, somebody on top of it, and what comes of that. For the title and the result.
import { ANIMALS } from '../core/catalog.js';
import { el, rgb } from './dom.js';
import { fillPics, picTag } from './art.js';

const DRIPS = 'M2 0H98V26Q98 44 93 44T87 26Q85 14 79 14T72 30Q71 46 66 46T60 28Q57 12 51 14T42 40V62Q41 74 36 74T30 60V34Q27 14 21 16T15 34Q13 52 8 52T3 34z';
/** fill: how full the box is, 0..1 */
export function duel(winner, loser, fill = 0.5) {
  const c = ((ANIMALS[winner] || {}).poo || {}).color || [100, 66, 34], top = 100 - fill * 88, full = fill > 0.9, w = `M0 ${top}q12-6 25 0t25 0 25 0 25 0V101H0z`;
  const node = el(`<div class="bu-duel"><div class="bu-duel-box pf-slab yel"><div class="bu-duel-in">${picTag('face.' + loser)}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g transform="scale(1 .62)"><path d="${DRIPS}" fill="${rgb(c, 0.62)}" transform="translate(0 3)"/><path d="${DRIPS}" fill="${rgb(c, 1.05)}"/></g><path d="M12 5v10M35 12v28M66 5v18" stroke="${rgb(c, 1.75)}" stroke-width="2.500" stroke-linecap="round" opacity=".7"/>
      <path d="${w}" fill="${rgb(c, 1.05)}"/><path d="M4 ${top + 5}q10-4 20-1M54 ${top + 5}q10-4 20-1" stroke="${rgb(c, 1.75)}" stroke-width="2.500" stroke-linecap="round" fill="none" opacity=".7"/></svg>
    ${full ? '<b class="bu-peek"><i></i><i></i></b>' : ''}</div></div><div class="bu-duel-top">${picTag('face.' + winner)}</div></div>`);
  fillPics(node); return node;
}
