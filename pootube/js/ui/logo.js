// The logo: DOWN THE HATCH, the O of it the tube with somebody going down. Lumps of clay by the menu kit's filter (.dh-lt). Still.
import { el } from './dom.js';
import { tube, mouthful } from './art.js';
const put = (L, size) => L.map(([ch, x, y, tilt]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
export function createLogo() {
  return el(`<div class="dh-logo" role="img" aria-label="Down the Hatch"><svg viewBox="0 0 1040 500" aria-hidden="true" stroke-linejoin="round">
    <g transform="translate(330 134) scale(1.22)">${tube(0, 7)}</g>
    <g class="dh-lt" fill="#FFD94F" stroke="#FFD94F" stroke-width="13">${put([['D', 118, 210, -6], ['W', 562, 206, 3], ['N', 760, 212, -4]], 212)}</g>
    <g class="dh-lt" fill="#8FE3C4" stroke="#8FE3C4" stroke-width="9">${put([['T', 862, 150, 8], ['H', 928, 152, -3], ['E', 990, 158, 7]], 92)}</g>
    <g class="dh-lt" fill="#F6EBD6" stroke="#F6EBD6" stroke-width="13">${put([['H', 128, 452, 4], ['A', 312, 444, -4], ['T', 480, 450, 4], ['C', 646, 444, -5], ['H', 830, 452, 3]], 212)}</g>
    <g transform="translate(300 176) rotate(18) scale(.92)">${mouthful('cow', 0)}</g><g transform="translate(958 392) rotate(-8) scale(1.02)">${mouthful('rabbit', 1, true)}</g></svg></div>`);
}
