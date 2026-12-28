// The SKID MARKS logo: one SVG, bone and pink letters, lumps of clay lit from the upper left like the menu kit's, and a long skid straight through under them, with the one who made it still sliding.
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
  return el(`<div class="sk-logo" role="img" aria-label="Skid Marks">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <linearGradient id="skBone" gradientUnits="userSpaceOnUse" x1="0" y1="-170" x2="0" y2="0"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#e2d3b8"/></linearGradient>
        <linearGradient id="skHot" gradientUnits="userSpaceOnUse" x1="0" y1="-170" x2="0" y2="0"><stop offset="0" stop-color="#ff6fae"/><stop offset="1" stop-color="#e01f74"/></linearGradient>
        <filter id="skClay" x="-8%" y="-12%" width="118%" height="130%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="1" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="11" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".7" result="g"/>
          <feGaussianBlur in="g" stdDeviation="7" result="b"/>
          <feDiffuseLighting in="b" surfaceScale="13" diffuseConstant="1.25" lighting-color="#fff"><feDistantLight azimuth="228" elevation="53"/></feDiffuseLighting><feColorMatrix type="matrix" values=".56 0 0 0 .44  0 .64 0 0 .34  0 0 .58 0 .41  0 0 0 1 0" result="d"/>
          <feComposite in="g" in2="d" operator="arithmetic" k1="1" result="lit"/><feSpecularLighting in="b" surfaceScale="8" specularConstant=".22" specularExponent="12" lighting-color="#fff6e0" result="s"><feDistantLight azimuth="228" elevation="50"/></feSpecularLighting>
          <feComposite in="lit" in2="s" operator="arithmetic" k2="1" k3="1" result="l2"/><feComposite in="l2" in2="g" operator="in" result="top"/>
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 .19  0 0 0 0 .055  0 0 0 0 .157  0 0 0 1 0" result="k"/><feGaussianBlur in="k" stdDeviation="2" result="k1"/><feOffset in="k1" dx="3" dy="5" result="s1"/><feGaussianBlur in="k" stdDeviation="9" result="k2"/><feOffset in="k2" dx="9" dy="16" result="s2"/><feComponentTransfer in="s2" result="s3"><feFuncA type="linear" slope=".5"/></feComponentTransfer>
          <feMerge><feMergeNode in="s3"/><feMergeNode in="s1"/><feMergeNode in="top"/></feMerge>
        </filter>
        <filter id="skWet" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="8" specularConstant="1" specularExponent="24" lighting-color="#fff3dc" result="s"><feDistantLight azimuth="235" elevation="46"/></feSpecularLighting>
          <feComposite in="s" in2="SourceGraphic" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k2="1" k3=".8"/>
        </filter>
      </defs>
      <g class="sk-lt" stroke-width="13"><g filter="url(#skClay)" fill="url(#skBone)" stroke="url(#skBone)">${letters(TOP)}</g><g filter="url(#skClay)" fill="url(#skHot)" stroke="url(#skHot)">${letters(LOW)}</g></g>
      <g filter="url(#skWet)" fill="#7a4524"><path d="${SKID}"/>${BITS}</g><path d="${STREAKS}" stroke="#54290f" stroke-width="7" stroke-linecap="round" fill="none" opacity=".55"/>
    </svg><svg class="sk-logo-poo" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <g transform="translate(990 318) rotate(-24) scale(1.12)"><g><g filter="url(#skWet)"><path d="${POO}" fill="#7a4524"/></g>
        <g fill="#17100f"><circle cx="-14" cy="-10" r="9"/><circle cx="16" cy="-10" r="9"/></g><g fill="#fffaf0"><circle cx="-11" cy="-13" r="3"/><circle cx="19" cy="-13" r="3"/></g><ellipse cx="1" cy="12" rx="11" ry="9" fill="#17100f"/></g></g>
    </svg></div>`);
}
