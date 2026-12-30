// The logo: LOOK OUT in yellow, BELOW in bone with a hit on it, Splat (the friend in the bird suit) over it all. Lumps of clay by the menu kit's filter (.pg-lt). Still.
import { el } from './dom.js';
import { at, pigeon, poopDrop, splat } from './art.js';
const put = (L, size) => L.map(([ch, x, y, tilt]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
export function createLogo() {
  return el(`<div class="pg-logo" role="img" aria-label="Look Out Below"><svg viewBox="0 0 1040 500" aria-hidden="true" stroke-linejoin="round">
    <g class="pg-lt" fill="#FFD94F" stroke="#FFD94F" stroke-width="12">${put([['L', 74, 216, -6], ['O', 190, 208, 4], ['O', 318, 214, -4], ['K', 444, 208, 5], ['O', 604, 214, -4], ['U', 738, 208, 4], ['T', 860, 214, -5]], 176)}</g>
    <g class="pg-lt" fill="#F6EBD6" stroke="#F6EBD6" stroke-width="13">${put([['B', 196, 446, -4], ['E', 352, 438, 4], ['L', 494, 446, -4], ['O', 650, 438, 4], ['W', 850, 446, -3]], 212)}</g>
    <g transform="translate(946 92) scale(1.25)" stroke="#0b3a40" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${pigeon}</g><g>${at(920, 236, 1.3, poopDrop, 14)}${at(660, 330, 0.95, splat, 20)}</g><g fill="#84543a"><circle cx="560" cy="318" r="9"/><circle cx="742" cy="300" r="8"/></g></svg></div>`);
}
