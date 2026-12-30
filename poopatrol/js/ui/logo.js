// The logo: BOWL in bone, PATROL in yellow, the O of BOWL a toilet with a brick on its way into it. Lumps of clay by the menu kit's filter (.bp-lt). Still.
import { el } from './dom.js';
import { sprite } from './art.js';
const put = (L, size) => L.map(([ch, x, y, tilt]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
export function createLogo() {
  return el(`<div class="bp-logo" role="img" aria-label="Bowl Patrol"><svg viewBox="0 0 1040 470" aria-hidden="true" stroke-linejoin="round">
    <g class="bp-lt" fill="#F6EBD6" stroke="#F6EBD6" stroke-width="14">${put([['B', 250, 220, -5], ['W', 610, 218, 3], ['L', 788, 222, -4]], 210)}</g>
    ${sprite('toilet', 425, 122, 122)}${sprite('brick', 470, 22, 62, -20)}${[[600, 40], [650, 28], [702, 26], [754, 36]].map(([x, y], i) => sprite('pellets', x, y, 21 - i)).join('')}
    <g class="bp-lt" fill="#FFD94F" stroke="#FFD94F" stroke-width="14">${put([['P', 170, 440, -4], ['A', 312, 434, 4], ['T', 450, 440, -3], ['R', 588, 434, 5], ['O', 734, 440, -3], ['L', 872, 434, 4]], 196)}</g>
    ${sprite('duck', 936, 186, 82, 14)}</svg></div>`);
}
