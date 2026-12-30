// The logo: STALL painted on a cubicle's planks, WARS in fat pink lumps, and a poo on its way through the door. Lumps of clay by the menu kit's own
// filter (css/ui.css .sw-lt). A still picture: nothing in it moves (HEAT, js/main.js).
import { el } from './dom.js';

const put = (L, size) => L.map(([ch, x, y, tilt]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
const PLANKS = [['#5fc3bd', 30, 24, 190, 3, -2], ['#4fb3ae', 226, 14, 176, 9, 1], ['#5fc3bd', 408, 22, 184, 2, -1], ['#4fb3ae', 598, 12, 178, 8, 2]];
export function createLogo() {
  return el(`<div class="sw-logo" role="img" aria-label="Stall Wars"><svg viewBox="-20 0 1040 480" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
    <g>${PLANKS.map(([c, x, y, w, d, r]) => `<g transform="rotate(${r} ${x + w / 2} 110)"><rect x="${x + 5}" y="${y + 12}" width="${w}" height="${182 + d}" rx="13" fill="#3b1a33" fill-opacity=".42"/><rect x="${x}" y="${y}" width="${w}" height="${182 + d}" rx="13" fill="${c}"/><path d="M${x + 14} ${y + 12}h${w - 30}" stroke="#b4ebe4" stroke-width="7"/><circle cx="${x + 17}" cy="${y + 165}" r="7" fill="#F8BC34"/><circle cx="${x + w - 17}" cy="${y + 165}" r="7" fill="#F8BC34"/></g>`).join('')}</g>
    <g class="sw-lt"><g fill="#F6EBD6" stroke="#F6EBD6" stroke-width="11">${put([['S', 126, 164, -5], ['T', 262, 158, 3], ['A', 400, 162, -2], ['L', 540, 158, 3], ['L', 672, 162, -3]], 158)}</g><g fill="#F0307F" stroke="#F0307F" stroke-width="17">${put([['W', 146, 442, -5], ['A', 382, 432, 3], ['R', 596, 440, -3], ['S', 794, 430, 6]], 262)}</g></g>
    <path d="M770 214Q846 40 930 86" fill="none" stroke="#F6EBD6" stroke-width="12" stroke-dasharray="1 28"/>
    <g transform="translate(936 170) rotate(24) scale(1.2)"><path d="M0-62C-8-46-30-52-32-32-50-28-54-12-46-2-62 6-60 30-38 32H38C60 30 62 6 46-2 54-12 50-28 32-32 30-46 14-44 0-62z" fill="#7a4524"/><path d="M-30-26q6-9 17-10" stroke="#c08a5a" stroke-width="6" fill="none"/>
      <path d="M-26-20l18 7M26-20l-18 7" stroke="#17100f" stroke-width="7"/><g fill="#17100f"><circle cx="-14" cy="-4" r="9"/><circle cx="14" cy="-4" r="9"/><path d="M-13 14q13 15 26 0z"/></g><g fill="#fffaf0"><circle cx="-17" cy="-7" r="3"/><circle cx="11" cy="-7" r="3"/></g></g>
  </svg></div>`);
}
