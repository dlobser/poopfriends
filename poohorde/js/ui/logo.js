// The SKID MARKS logo: one SVG, bone and pink clay letters on a plum edge, and a long skid straight through under them, with the one who made it still sliding.
// (How it is built, and the filter that makes the skid look wet, began in poofighter/js/ui/logo.js.)
import { el } from './dom.js';

const W = 1060, H = 560;
// every glyph placed by hand (its middle, its baseline), so another font still lines up
const TOP = [['S', 214, 218, -6, 236], ['K', 372, 208, 3, 236], ['I', 494, 216, -3, 236], ['D', 624, 208, 4, 236]], LOW = [['M', 176, 430, -3, 236], ['A', 372, 422, 3, 236], ['R', 544, 432, -4, 236], ['K', 712, 422, 4, 236], ['S', 872, 430, -4, 236]];
const letters = (L) => L.map(([ch, x, y, tilt, size]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
const POO = 'M0-62C-8-46-30-52-32-32-50-28-54-12-46-2-62 6-60 30-38 32H38C60 30 62 6 46-2 54-12 50-28 32-32 30-46 14-44 0-62z';
const SKID = 'M40 486q150-34 330-26 260 12 420-14 90-14 150-60l34 26q-56 60-170 80-190 30-420 14-190-12-300 18-60 8-70-10-4-20 26-28z', STREAKS = 'M70 506q200-26 420-10t330-12M150 488q180-14 330-4M600 480q160-4 280-46';
const BITS = '<ellipse cx="86" cy="540" rx="17" ry="9"/><ellipse cx="300" cy="536" rx="11" ry="6"/><ellipse cx="640" cy="536" rx="20" ry="9"/><ellipse cx="820" cy="528" rx="10" ry="6"/>';

export function createLogo() {
  const text = letters(TOP) + letters(LOW), dark = (dy, c, w) => `<g transform="translate(0 ${dy})" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"><g class="sk-lt">${text}</g></g>`;
  return el(`<div class="sk-logo" role="img" aria-label="Skid Marks">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <linearGradient id="skBone" gradientUnits="userSpaceOnUse" x1="0" y1="-170" x2="0" y2="0"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#e2d3b8"/></linearGradient>
        <linearGradient id="skHot" gradientUnits="userSpaceOnUse" x1="0" y1="-170" x2="0" y2="0"><stop offset="0" stop-color="#ff6fae"/><stop offset="1" stop-color="#e01f74"/></linearGradient>
        <filter id="skWet" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="8" specularConstant="1" specularExponent="24" lighting-color="#fff3dc" result="s"><feDistantLight azimuth="235" elevation="46"/></feSpecularLighting>
          <feComposite in="s" in2="SourceGraphic" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k2="1" k3=".8"/>
        </filter>
      </defs>
      <g opacity=".3">${dark(24, '#1b1218', 24)}</g>${dark(12, '#5c2666', 22)}
      <g class="sk-lt" fill="url(#skBone)">${letters(TOP)}</g><g class="sk-lt" fill="url(#skHot)">${letters(LOW)}</g>
      <g filter="url(#skWet)" fill="#7a4524"><path d="${SKID}"/>${BITS}</g><path d="${STREAKS}" stroke="#54290f" stroke-width="7" stroke-linecap="round" fill="none" opacity=".55"/>
      <g transform="translate(964 330) rotate(-24) scale(1.12)"><g class="sk-logo-poo"><path d="${POO}" fill="none" stroke="#5c2666" stroke-width="14" stroke-linejoin="round"/><g filter="url(#skWet)"><path d="${POO}" fill="#7a4524"/></g>
        <g fill="#17100f"><circle cx="-14" cy="-10" r="9"/><circle cx="16" cy="-10" r="9"/></g><g fill="#fffaf0"><circle cx="-11" cy="-13" r="3"/><circle cx="19" cy="-13" r="3"/></g><ellipse cx="1" cy="12" rx="11" ry="9" fill="#17100f"/></g></g>
    </svg></div>`);
}
