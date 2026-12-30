// The logo: WHO / DEALT IT? in lumps of clay (the menu kit's own filter, css/ui.css .wd-lt). A still picture.
import { el } from './dom.js';
const put = (L, size) => L.map(([ch, x, y, tilt]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
export const createLogo = () => el(`<div class="wd-logo" role="img" aria-label="Who Dealt It?"><svg viewBox="0 0 1000 400" aria-hidden="true" stroke-linejoin="round">
  <g class="wd-lt" fill="#F6EBD6" stroke="#F6EBD6" stroke-width="11">${put([['W', 330, 148, -5], ['H', 500, 142, 3], ['O', 660, 150, -3]], 158)}</g>
  <g class="wd-lt" fill="#F0307F" stroke="#F0307F" stroke-width="15">${put([['D', 90, 352, -5], ['E', 223, 344, 3], ['A', 358, 350, -2], ['L', 482, 344, 4], ['T', 590, 350, -3], ['I', 712, 346, 3], ['T', 806, 350, -3]], 196)}</g>
  <g class="wd-lt" fill="#C4E23E" stroke="#C4E23E" stroke-width="15">${put([['?', 928, 350, 9]], 218)}</g></svg></div>`);
