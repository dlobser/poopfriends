// The logo: POOPLE in bone and yellow, its Os two dice, a stack of lumps falling off the end. Lumps of clay by the menu kit's filter (.pp-lt). Still.
import { el } from './dom.js';
import { sprite } from './art.js';
const put = (L, size) => L.map(([ch, x, y, tilt]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
export function createLogo() {
  return el(`<div class="pp-logo" role="img" aria-label="Poople"><svg viewBox="0 0 1040 400" aria-hidden="true" stroke-linejoin="round">
    <g class="pp-lt" fill="#F6EBD6" stroke="#F6EBD6" stroke-width="16">${put([['P', 110, 300, -6], ['P', 560, 306, 4]], 270)}</g>
    <g class="pp-lt" fill="#FFD94F" stroke="#FFD94F" stroke-width="16">${put([['L', 716, 300, -5], ['E', 862, 306, 6]], 270)}</g>
    ${sprite('die0', 268, 214, 118, -8)}${sprite('die5', 418, 222, 118, 9)}
    ${[[840, 96, 0], [885, 92, 1], [862, 58, 3], [905, 54, 0], [892, 18, 4], [968, 84, 2], [1002, 160, 0], [985, 236, 1], [1018, 322, 0]].map(([x, y, k], i) => sprite('lump' + k, x, y, 32, i * 40)).join('')}${sprite('bug', 770, 40, 34, 18)}</svg></div>`);
}
