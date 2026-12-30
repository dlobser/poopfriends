// The logo: CAKE in the cake's own yellow with a real one for a dot, HOCKEY in bone, a plunger swinging at it. Lumps of clay by the menu kit's filter (.ch-lt). Still.
import { el } from './dom.js';
import { cake, plunger } from './art.js';
const put = (L, size) => L.map(([ch, x, y, tilt]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
export function createLogo() {
  return el(`<div class="ch-logo" role="img" aria-label="Cake Hockey"><svg viewBox="0 0 1040 470" aria-hidden="true" stroke-linejoin="round">
    <path d="M250 96Q520 20 742 118" fill="none" stroke="#dff3ff" stroke-opacity=".34" stroke-width="58" stroke-linecap="round"/><path d="M430 62Q600 48 742 118" fill="none" stroke="#dff3ff" stroke-opacity=".42" stroke-width="44" stroke-linecap="round"/>
    <g class="ch-lt" fill="#FFD94F" stroke="#FFD94F" stroke-width="13">${put([['C', 120, 214, -7], ['A', 270, 206, 3], ['K', 424, 212, -3], ['E', 562, 206, 4]], 208)}</g>
    <g class="ch-lt" fill="#F6EBD6" stroke="#F6EBD6" stroke-width="13">${put([['H', 128, 428, 4], ['O', 292, 420, -4], ['C', 452, 426, 3], ['K', 606, 420, -5], ['E', 752, 426, 3], ['Y', 894, 420, -4]], 204)}</g>
    <g transform="translate(748 128) scale(1.75)">${cake()}</g><g transform="translate(926 132) scale(1.5)">${plunger('goose', 0)}</g>
    <g stroke="#dff3ff" stroke-width="11" stroke-linecap="round"><path d="M836 40l-12-28M812 226l-20 22M842 62l-32 4"/></g></svg></div>`);
}
