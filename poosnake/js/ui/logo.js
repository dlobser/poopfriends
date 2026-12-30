// The logo: DON'T STEP in bone, IN IT in yellow, a trail that goes round under it and a shoe about to land. Lumps of clay by the menu kit's filter (.sn-lt). Still.
import { el } from './dom.js';
import { trail, shoe } from './art.js';
const put = (L, size) => L.map(([ch, x, y, tilt]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
export function createLogo() {
  return el(`<div class="sn-logo" role="img" aria-label="Don't Step In It"><svg viewBox="0 0 1040 470" aria-hidden="true" stroke-linejoin="round">
    ${trail('M40 440C180 470 300 380 470 424S820 470 930 400 1010 250 900 236', 54)}
    <g class="sn-lt" fill="#F6EBD6" stroke="#F6EBD6" stroke-width="12">${put([['D', 80, 176, -6], ['O', 196, 168, 4], ['N', 314, 174, -3], ['’', 390, 160, 5], ['T', 456, 170, 3], ['S', 594, 176, -5], ['T', 694, 168, 4], ['E', 794, 174, -3], ['P', 896, 168, 5]], 158)}</g>
    <g class="sn-lt" fill="#FFD94F" stroke="#FFD94F" stroke-width="15">${put([['I', 236, 372, -4], ['N', 350, 366, 4], ['I', 540, 372, -3], ['T', 646, 364, 5], ['!', 744, 370, 8]], 212)}</g>
    <g transform="translate(806 206) rotate(-16) scale(3.1)">${shoe().replace(/<\/?svg[^>]*>/g, '')}</g></svg></div>`);
}
