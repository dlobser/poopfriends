// The BACKED UP logo: bone and pink letters, lumps of clay by the menu kit's own filter (css/ui.css .bu-logo-word); the U is a U-bend that
// has had enough, with a poo in a second SVG on top, because it breathes and the letters need not be modelled again for that. (How it is built, and the
// filter that makes the poo look wet, began in poofighter/js/ui/logo.js.)
import { el } from './dom.js';

const W = 1060, H = 560;
// every glyph placed by hand (its middle, its baseline), so another font still lines up
const TOP = [['B', 112, 236, -5, 232], ['A', 270, 228, 3, 232], ['C', 430, 236, -3, 232], ['K', 592, 230, 4, 232], ['E', 744, 238, -4, 232], ['D', 908, 230, 4, 232]];
const LOW = [['P', 690, 508, 5, 292]];
const letters = (L) => L.map(([ch, x, y, tilt, size]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
const PIPE = 'M330 318V418Q330 482 418 482T506 418V318', RIMS = '<rect x="284" y="286" width="92" height="38" rx="15"/><rect x="460" y="286" width="92" height="38" rx="15"/>';
const POO = 'M452 302C440 262 470 262 474 240 478 220 500 214 508 194 530 212 528 232 540 246 566 262 560 288 562 306 572 330 566 372 552 372 540 372 546 340 532 338 518 338 524 404 508 404 492 404 500 330 482 334 470 336 474 362 462 362 450 362 450 326 452 302z';

export function createLogo() {
  return el(`<div class="bu-logo" role="img" aria-label="Backed Up">
    <svg class="bu-logo-word" viewBox="0 0 ${W} ${H}" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
      <g class="bu-lt" fill="#ead9ba" stroke="#ead9ba" stroke-width="16">${letters(TOP)}</g><g class="bu-lt" fill="#F0307F" stroke="#F0307F" stroke-width="18">${letters(LOW)}</g>
      <path d="${PIPE}" fill="none" stroke="#45b3ae" stroke-width="80"/><path d="M314 330V416Q316 466 368 484" fill="none" stroke="#a5ebe4" stroke-width="10"/>
      <g fill="#F8BC34" stroke="#F8BC34" stroke-width="6">${RIMS}</g>
    </svg>
    <svg class="bu-logo-poo" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs><filter id="buWet" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="9" specularConstant="1" specularExponent="26" lighting-color="#fff3dc" result="s"><feDistantLight azimuth="235" elevation="46"/></feSpecularLighting>
          <feComposite in="s" in2="SourceGraphic" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k2="1" k3=".8"/>
        </filter></defs>
      <path d="${POO}" fill="#300e28" opacity=".4" transform="translate(5 8)"/><g filter="url(#buWet)"><path d="${POO}" fill="#7a4524"/></g>
      <g fill="#17100f"><circle cx="490" cy="278" r="13"/><circle cx="528" cy="278" r="13"/></g><g fill="#fffaf0"><circle cx="485.500" cy="273" r="4.500"/><circle cx="523.500" cy="273" r="4.500"/></g><path d="M494 302q15 14 30 0" stroke="#17100f" stroke-width="7" stroke-linecap="round" fill="none"/>
    </svg></div>`);
}
