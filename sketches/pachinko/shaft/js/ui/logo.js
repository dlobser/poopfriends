// The POOCHINKO logo. The way it is built (one SVG: bone letters on a plum edge, something poured over them that a
// specular filter makes look wet) is copied from poofighter/js/ui/logo.js; the lettering and the poo are new.
import { el } from './dom.js';

const W = 1000, H = 560;
// every glyph placed by hand (its middle, its baseline), so another font still lines up. The poo is the second O.
const TOP = [['t', 220, 452, -6], ['h', 288, 446, 3], ['e', 354, 450, -3], ['l', 430, 446, 4], ['o', 478, 450, -4], ['n', 544, 446, 3], ['g', 612, 450, -4], ['d', 696, 446, 4], ['r', 752, 450, -3], ['o', 806, 446, 4], ['p', 872, 450, -4]].map((g) => [...g, 112]);
const LOW = [['P', 72, 300, -6], ['O', 188, 292, 4], ['C', 408, 296, 4], ['H', 520, 304, -4], ['I', 602, 294, 5], ['N', 690, 302, -4], ['K', 804, 294, 5], ['O', 922, 302, -5]].map((g) => [...g, 176]);
const letters = (L) => L.map(([ch, x, y, tilt, size]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
const SWIRL = 'M8-128c26 10 22 34 6 44 40-2 62 20 54 48 34 8 46 36 32 62 16 34-6 68-50 72H-52c-44-4-64-38-48-72-14-26-2-54 32-62-6-26 12-42 38-48 26-6 40-20 38-44z';
const DRIPS = [[62, 34], [104, 60], [190, 40], [402, 58], [486, 30], [556, 66], [604, 34], [662, 58], [780, 36], [842, 64], [930, 40]];

export function createLogo() {
  let edge = `M-20 120H${W + 20}`;
  for (let x = W + 20; x >= -20; x -= 5) { let y = 196 + Math.sin(x * 0.021) * 9 + Math.sin(x * 0.053 + 1) * 6; for (const [dx, len] of DRIPS) y += len * Math.exp(-(((x - dx) / 15) ** 4)); edge += `L${x} ${y.toFixed(1)}`; }
  const top = letters(TOP), low = letters(LOW);
  return el(`<div class="ap-logo" role="img" aria-label="Poochinko, the long drop">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <linearGradient id="apBone" gradientUnits="userSpaceOnUse" x1="0" y1="-200" x2="0" y2="0"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#e2d3b8"/></linearGradient>
        <linearGradient id="apHot" gradientUnits="userSpaceOnUse" x1="0" y1="-160" x2="0" y2="0"><stop offset="0" stop-color="#ff6fae"/><stop offset="1" stop-color="#e01f74"/></linearGradient>
        <clipPath id="apPour"><path d="${edge}Z"/></clipPath>
        <filter id="apWet" x="-8%" y="-14%" width="116%" height="128%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/>
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo"/>
          <feGaussianBlur in="goo" stdDeviation="8" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="9" specularConstant="1.050" specularExponent="30" lighting-color="#fff3dc" result="s"><feDistantLight azimuth="235" elevation="44"/></feSpecularLighting>
          <feComposite in="s" in2="goo" operator="in" result="s2"/><feComposite in="goo" in2="s2" operator="arithmetic" k2="1" k3=".9"/>
        </filter>
      </defs>
      <g class="ap-lt ap-lt-shadow" transform="translate(0 26)">${top}${low}</g>
      <g class="ap-lt ap-lt-edge" transform="translate(0 13)">${top}${low}</g>
      <g class="ap-lt ap-lt-hot">${top}</g>
      <g class="ap-lt ap-lt-bone">${low}</g>
      <g class="ap-lt ap-lt-pour" filter="url(#apWet)"><g clip-path="url(#apPour)">${low}</g></g>
      <g class="ap-logo-poo"><g transform="translate(300 250) scale(.50)">
        <path d="${SWIRL}" fill="#5c2666" stroke="#5c2666" stroke-width="26" stroke-linejoin="round" transform="translate(0 12)"/>
        <g filter="url(#apWet)"><path d="${SWIRL}" fill="#7a4524"/></g>
        <path d="M-66-42q30-16 68-12M-94 22q14-12 26-14" stroke="#4a2614" stroke-width="7" stroke-linecap="round" fill="none" opacity=".55"/>
        <path class="ap-logo-brow" d="M-70-16l52 25M70-16L18 9" stroke="#17100f" stroke-width="17" stroke-linecap="round"/>
        <g fill="#17100f"><circle cx="-34" cy="28" r="20"/><circle cx="34" cy="28" r="20"/><path d="M-44 78q44-32 88 0l-5 17q-39-16-78 0z"/></g>
        <g fill="#fffaf0"><circle cx="-41" cy="21" r="6.500"/><circle cx="27" cy="21" r="6.500"/><path d="M-26 68l4 14 11-19zM2 62l6 15 9-13zM-24 90l8-11 6 8z"/></g>
      </g></g>
    </svg></div>`);
}
