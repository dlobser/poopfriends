// The logo: ROUND THE in bone, BEND in pink going round the corner of a fat pipe, and a poop coming out of the end of it. Lumps of clay by the
// menu kit's own filter (css/ui.css .rb-logo). A still picture: nothing in it moves (HEAT, CONTRACT.md 0.1).
import { el } from './dom.js';

const PIPE = 'M6 392H700Q905 392 905 240T700 88H640';
const put = (L, size) => L.map(([ch, x, y, tilt]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
const TOP = [['R', 84, 128, -5], ['O', 168, 122, 2], ['U', 252, 126, -3], ['N', 338, 122, 3], ['D', 424, 126, -2], ['T', 84 + 446, 122, 3]];
const LOW = [['B', 132, 338, -5], ['E', 306, 330, 3], ['N', 488, 336, -3], ['D', 680, 326, 10]];
export function createLogo() {
  return el(`<div class="rb-logo" role="img" aria-label="Round the Bend"><svg viewBox="-20 0 1040 480" aria-hidden="true" stroke-linejoin="round" stroke-linecap="butt">
    <path d="${PIPE}" fill="none" stroke="#3b1a33" stroke-opacity=".4" stroke-width="132" transform="translate(7 13)"/>
    <path d="${PIPE}" fill="none" stroke="#164e55" stroke-width="130"/><path d="${PIPE}" fill="none" stroke="#22707A" stroke-width="112"/><path d="${PIPE}" fill="none" stroke="#5fb0b0" stroke-width="14" stroke-opacity=".7" transform="translate(-6 -30)"/>
    <rect x="-20" y="314" width="46" height="156" rx="16" fill="#F8BC34"/><path d="M-10 330v124" stroke="#ffe29a" stroke-width="8" stroke-linecap="round"/><rect x="636" y="10" width="46" height="156" rx="16" fill="#F8BC34"/><path d="M646 26v124" stroke="#ffe29a" stroke-width="8" stroke-linecap="round"/>
    <g class="rb-lt"><g fill="#F6EBD6" stroke="#F6EBD6" stroke-width="9">${put(TOP.slice(0, 5), 112)}</g><g fill="#F0307F" stroke="#F0307F" stroke-width="16">${put(LOW, 238)}</g></g>
    <g class="rb-lt" fill="#F6EBD6" stroke="#F6EBD6" stroke-width="5">${put([['T', 512, 122, 4], ['H', 553, 124, -3], ['E', 594, 122, 3]], 58)}</g>
    <g transform="translate(905 236) rotate(9) scale(1.28)"><path d="M0-62C-8-46-30-52-32-32-50-28-54-12-46-2-62 6-60 30-38 32H38C60 30 62 6 46-2 54-12 50-28 32-32 30-46 14-44 0-62z" fill="#7a4524"/><path d="M-30-26q6-9 17-10" stroke="#c08a5a" stroke-width="6" stroke-linecap="round" fill="none"/>
      <g fill="#17100f"><circle cx="-14" cy="-8" r="9"/><circle cx="14" cy="-8" r="9"/><path d="M-13 10q13 17 26 0z"/></g><g fill="#fffaf0"><circle cx="-17" cy="-11" r="3"/><circle cx="11" cy="-11" r="3"/></g></g>
  </svg></div>`);
}
