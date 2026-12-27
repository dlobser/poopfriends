// The THE RUNS logo: one SVG, bone and pink letters on a plum edge, leaning into it; the S leaves a skid mark, and a small poo is running
// after the word. (How it is built, and the filter that makes the poo look wet, began in poofighter/js/ui/logo.js.)
import { el } from './dom.js';

const W = 1060, H = 520;
// every glyph placed by hand (its middle, its baseline), so another font still lines up
const TOP = [['T', 190, 176, -5, 150], ['H', 300, 170, 3, 150], ['E', 408, 176, -3, 150]], LOW = [['R', 176, 418, -4, 300], ['U', 392, 408, 3, 300], ['N', 622, 418, -3, 300], ['S', 822, 408, 5, 300]];
const letters = (L) => L.map(([ch, x, y, tilt, size]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
const POO = 'M0-62C-8-46-30-52-32-32-50-28-54-12-46-2-62 6-60 30-38 32H38C60 30 62 6 46-2 54-12 50-28 32-32 30-46 14-44 0-62z';
const SKID = 'M96 474q190-34 380-20t520-16q24 8 4 20-230 26-500 20T110 494q-28-8-14-20z', LINES = 'M520 84h150M560 122h96M500 158h70';

export function createLogo() {
  const text = letters(TOP) + letters(LOW), dark = (dy, c, w) => `<g transform="translate(0 ${dy})" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"><g class="ru-lt">${text}</g></g>`;
  const leg = (x, d) => `<path d="M${x} 28${d}" stroke="#5a3018" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  return el(`<div class="ru-logo" role="img" aria-label="The Runs">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <linearGradient id="ruBone" gradientUnits="userSpaceOnUse" x1="0" y1="-120" x2="0" y2="0"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#e2d3b8"/></linearGradient>
        <linearGradient id="ruHot" gradientUnits="userSpaceOnUse" x1="0" y1="-210" x2="0" y2="0"><stop offset="0" stop-color="#ff6fae"/><stop offset="1" stop-color="#e01f74"/></linearGradient>
        <filter id="ruWet" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="8" specularConstant="1" specularExponent="24" lighting-color="#fff3dc" result="s"><feDistantLight azimuth="235" elevation="46"/></feSpecularLighting>
          <feComposite in="s" in2="SourceGraphic" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k2="1" k3=".8"/>
        </filter>
      </defs>
      <g filter="url(#ruWet)"><path d="${SKID}" fill="#7a4524"/></g>
      <g transform="skewX(-9) translate(40 0)"><g opacity=".3">${dark(22, '#1b1218', 22)}</g>${dark(11, '#5c2666', 20)}
      <g class="ru-lt" fill="url(#ruBone)">${letters(TOP)}</g><g class="ru-lt" fill="url(#ruHot)">${letters(LOW)}</g></g>
      <path d="${LINES}" stroke="#fbf5e8" stroke-width="13" stroke-linecap="round" opacity=".85"/>
      <g transform="translate(790 122) rotate(12)"><g class="ru-logo-poo">${leg(-16, 'q-12 20-36 14')}${leg(16, 'q24 8 20 34h14')}<path d="${POO}" fill="none" stroke="#5c2666" stroke-width="14" stroke-linejoin="round"/><g filter="url(#ruWet)"><path d="${POO}" fill="#7a4524"/></g>
        <g fill="#17100f"><circle cx="-6" cy="-10" r="9"/><circle cx="24" cy="-10" r="9"/></g><g fill="#fffaf0"><circle cx="-3" cy="-13" r="3"/><circle cx="27" cy="-13" r="3"/></g><ellipse cx="10" cy="13" rx="8" ry="6" fill="#17100f"/><path d="M-52-46q-9 13 0 17 9-4 0-17zM-72-22q-8 11 0 15 8-4 0-15z" fill="#8fe3ff"/></g></g>
    </svg></div>`);
}
