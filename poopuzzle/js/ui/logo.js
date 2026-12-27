// The BACKED UP logo: one SVG, bone and pink letters on a plum edge; the U is a U-bend that has had enough. (How it is built, and the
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
  const text = letters(TOP) + letters(LOW);
  const dark = (dy, c, w) => `<g transform="translate(0 ${dy})" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"><g class="bu-lt">${text}</g><path d="${PIPE}" fill="none" stroke-width="${70 + w}"/>${RIMS}<path d="${POO}"/></g>`;
  return el(`<div class="bu-logo" role="img" aria-label="Backed Up">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <linearGradient id="buBone" gradientUnits="userSpaceOnUse" x1="0" y1="-180" x2="0" y2="0"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#e2d3b8"/></linearGradient>
        <linearGradient id="buHot" gradientUnits="userSpaceOnUse" x1="0" y1="-200" x2="0" y2="0"><stop offset="0" stop-color="#ff6fae"/><stop offset="1" stop-color="#e01f74"/></linearGradient>
        <filter id="buWet" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="9" specularConstant="1" specularExponent="26" lighting-color="#fff3dc" result="s"><feDistantLight azimuth="235" elevation="46"/></feSpecularLighting>
          <feComposite in="s" in2="SourceGraphic" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k2="1" k3=".8"/>
        </filter>
      </defs>
      <g opacity=".3">${dark(24, '#1b1218', 22)}</g>${dark(11, '#5c2666', 20)}
      <g class="bu-lt" fill="url(#buBone)">${letters(TOP)}</g><g class="bu-lt" fill="url(#buHot)">${letters(LOW)}</g>
      <path d="${PIPE}" fill="none" stroke="#137375" stroke-width="70"/><path d="${PIPE}" fill="none" stroke="#2fb2b0" stroke-width="52" transform="translate(-4 -4)"/><path d="M314 330V416Q316 466 368 484" fill="none" stroke="#a5ebe4" stroke-width="9" stroke-linecap="round" opacity=".85"/>
      <g fill="#fabc34">${RIMS}</g><path d="M298 298h40" stroke="#ffe9a8" stroke-width="7" stroke-linecap="round"/>
      <g class="bu-logo-poo"><g filter="url(#buWet)"><path d="${POO}" fill="#7a4524"/></g>
        <g fill="#17100f"><circle cx="490" cy="278" r="13"/><circle cx="528" cy="278" r="13"/></g><g fill="#fffaf0"><circle cx="485.500" cy="273" r="4.500"/><circle cx="523.500" cy="273" r="4.500"/></g><path d="M494 302q15 14 30 0" stroke="#17100f" stroke-width="7" stroke-linecap="round" fill="none"/></g>
    </svg></div>`);
}
