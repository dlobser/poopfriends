// The THE RUNS logo: bone and pink letters, lumps of clay by the menu kit's own filter (css/ui.css .ru-logo-word), leaning into it; the S leaves a
// skid mark, and a small poo is running after the word, in a second SVG on top, so that the letters need not be modelled again while it hops. (How it is built, and the filter that makes the poo look wet, began in poofighter/js/ui/logo.js.)
import { el } from './dom.js';

const W = 1060, H = 520;
// every glyph placed by hand (its middle, its baseline), so another font still lines up
const TOP = [['T', 190, 176, -5, 150], ['H', 300, 170, 3, 150], ['E', 408, 176, -3, 150]], LOW = [['R', 176, 418, -4, 300], ['U', 392, 408, 3, 300], ['N', 622, 418, -3, 300], ['S', 822, 408, 5, 300]];
const letters = (L) => L.map(([ch, x, y, tilt, size]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
const POO = 'M0-62C-8-46-30-52-32-32-50-28-54-12-46-2-62 6-60 30-38 32H38C60 30 62 6 46-2 54-12 50-28 32-32 30-46 14-44 0-62z';
const SKID = 'M96 474q190-34 380-20t520-16q24 8 4 20-230 26-500 20T110 494q-28-8-14-20z', LINES = 'M520 84h150M560 122h96M500 158h70';

export function createLogo() {
  const leg = (x, d) => `<path d="M${x} 28${d}" stroke="#5a3018" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  return el(`<div class="ru-logo" role="img" aria-label="The Runs">
    <svg class="ru-logo-word" viewBox="0 0 ${W} ${H}" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
      <path d="${SKID}" fill="#7a4a22"/>
      <g class="ru-lt" transform="skewX(-9) translate(40 0)"><g fill="#F6EBD6" stroke="#F6EBD6" stroke-width="14">${letters(TOP)}</g><g fill="#F0307F" stroke="#F0307F" stroke-width="18">${letters(LOW)}</g></g>
      <path d="${LINES}" stroke="#F6EBD6" stroke-width="15"/>
    </svg>
    <svg class="ru-logo-poo-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <filter id="ruWet" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="8" specularConstant="1" specularExponent="24" lighting-color="#fff3dc" result="s"><feDistantLight azimuth="235" elevation="46"/></feSpecularLighting>
          <feComposite in="s" in2="SourceGraphic" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k2="1" k3=".8"/>
        </filter>
      </defs>
      <g transform="translate(790 122) rotate(12)"><g class="ru-logo-poo">${leg(-16, 'q-12 20-36 14')}${leg(16, 'q24 8 20 34h14')}<path d="${POO}" fill="#300e28" opacity=".4" transform="translate(4 7)"/><g filter="url(#ruWet)"><path d="${POO}" fill="#7a4524"/></g>
        <g fill="#17100f"><circle cx="-6" cy="-10" r="9"/><circle cx="24" cy="-10" r="9"/></g><g fill="#fffaf0"><circle cx="-3" cy="-13" r="3"/><circle cx="27" cy="-13" r="3"/></g><ellipse cx="10" cy="13" rx="8" ry="6" fill="#17100f"/><path d="M-52-46q-9 13 0 17 9-4 0-17zM-72-22q-8 11 0 15 8-4 0-15z" fill="#8fe3ff"/></g></g>
    </svg></div>`);
}
