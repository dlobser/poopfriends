// The POO GOLF logo: one SVG, bone and pink letters on a plum edge. The last O of POO is a contented poo on a tee, and to the right of it
// all stands the cup: a toilet with a flag in it. (How it is built, and the filter that makes the poo look wet, began in poofighter/js/ui/logo.js.)
import { el } from './dom.js';

const W = 1030, H = 560;
// every glyph placed by hand (its middle, its baseline), so another font still lines up
const TOP = [['P', 130, 238, -6], ['O', 308, 226, 4]].map((g) => [...g, 262]);
const LOW = [['G', 118, 500, -4], ['O', 306, 508, 3], ['L', 466, 498, -4], ['F', 606, 504, 5]].map((g) => [...g, 262]);
const letters = (L) => L.map(([ch, x, y, tilt, size]) => `<text font-size="${size}" transform="translate(${x} ${y}) rotate(${tilt})">${ch}</text>`).join('');
const SWIRL = 'M8-128c26 10 22 34 6 44 40-2 62 20 54 48 34 8 46 36 32 62 16 34-6 68-50 72H-52c-44-4-64-38-48-72-14-26-2-54 32-62-6-26 12-42 38-48 26-6 40-20 38-44z';
const TEE = 'M-54 0H54Q40 30 17 40L6 112Q0 122-6 112L-17 40Q-40 30-54 0Z';
const BOWL = 'M-34 0H142Q140 66 82 82L92 132H4L12 80Q-30 58-34 0Z', TANK = 'M-92-120H-34Q-20-120-20-106V8H-92Q-108 8-108-8V-104Q-108-120-92-120Z';
const PENNANT = 'M0-6Q34-22 64-6T132-10L124 30Q132 50 124 74Q92 88 64 74T0 78Z';
const cup = `<path d="${TANK}"/><path d="${BOWL}"/><rect x="-44" y="-26" width="196" height="34" rx="17"/>`;
const mast = '<path d="M54-16V-330" stroke-width="15" stroke-linecap="round" fill="none"/>';

export function createLogo() {
  const text = letters(TOP) + letters(LOW);
  const dark = (dy, c, w) => `<g transform="translate(0 ${dy})" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"><g transform="translate(506 176) scale(.86)"><path d="${SWIRL}"/></g><g transform="translate(506 262)"><path d="${TEE}"/></g><g transform="translate(836 390)">${cup}<path d="M54-16V-330" stroke-width="${15 + w}" fill="none"/><g transform="translate(58-312)"><path d="${PENNANT}"/></g></g></g>`;
  return el(`<div class="pg-logo" role="img" aria-label="Poo Golf">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <linearGradient id="pgBone" gradientUnits="userSpaceOnUse" x1="0" y1="-190" x2="0" y2="0"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#e2d3b8"/></linearGradient>
        <linearGradient id="pgHot" gradientUnits="userSpaceOnUse" x1="0" y1="-190" x2="0" y2="0"><stop offset="0" stop-color="#ff6fae"/><stop offset="1" stop-color="#e01f74"/></linearGradient>
        <filter id="pgWet" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="9" specularConstant="1" specularExponent="26" lighting-color="#fff3dc" result="s"><feDistantLight azimuth="235" elevation="46"/></feSpecularLighting>
          <feComposite in="s" in2="SourceGraphic" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k2="1" k3=".8"/>
        </filter>
      </defs>
      <g opacity=".3">${dark(26, '#1b1218', 24)}<g class="pg-lt" fill="#1b1218" stroke="#1b1218" stroke-width="24" transform="translate(0 26)">${text}</g></g>
      ${dark(12, '#5c2666', 22)}<g class="pg-lt" fill="#5c2666" stroke="#5c2666" stroke-width="22" transform="translate(0 12)">${text}</g>
      <g class="pg-lt" fill="url(#pgHot)">${letters(TOP)}</g><g class="pg-lt" fill="url(#pgBone)">${letters(LOW)}</g>
      <g transform="translate(506 262)"><path d="${TEE}" fill="#fabc34"/><path d="M-54 0H54Q50 10 44 17H-44Q-50 10-54 0Z" fill="#ffe08a"/></g>
      <g transform="translate(836 390)">
        <path d="${TANK}" fill="#f4eee0"/><path d="M-34-120Q-20-120-20-106V8H-40V-120Z" fill="#d5c4a8"/><path d="M-88-92H-62" stroke="#1f9c9e" stroke-width="14" stroke-linecap="round"/>
        <path d="M54 0V-330" stroke="#7a4524" stroke-width="15" stroke-linecap="round"/><circle cx="54" cy="-332" r="13" fill="#fabc34"/>
        <g transform="translate(58-312)"><path d="${PENNANT}" fill="#fbf5e8"/><path d="M44-14Q48 34 44 78M88-10Q92 40 88 78" stroke="#cbbc9f" stroke-width="5" stroke-dasharray="8 9" fill="none"/></g>
        <path d="${BOWL}" fill="#f4eee0"/><path d="M142 0Q140 66 82 82L92 132H56L62 74Q104 54 108 0Z" fill="#d5c4a8"/>
        <rect x="-44" y="-26" width="196" height="34" rx="17" fill="#f0227a"/><path d="M-26-16H96" stroke="#ff8cbc" stroke-width="7" stroke-linecap="round"/>
      </g>
      <g class="pg-logo-poo"><g transform="translate(506 176) scale(.86)">
        <g filter="url(#pgWet)"><path d="${SWIRL}" fill="#7a4524"/></g>
        <path d="M-66-42q30-16 68-12M-94 22q14-12 26-14" stroke="#4a2614" stroke-width="7" stroke-linecap="round" fill="none" opacity=".55"/>
        <g fill="#17100f"><circle cx="-34" cy="22" r="19"/><circle cx="34" cy="22" r="19"/></g><g fill="#fffaf0"><circle cx="-41" cy="15" r="6.500"/><circle cx="27" cy="15" r="6.500"/></g>
        <path d="M-26 58q26 26 52 0" stroke="#17100f" stroke-width="11" stroke-linecap="round" fill="none"/><g fill="#f0227a" opacity=".45"><ellipse cx="-66" cy="48" rx="14" ry="9"/><ellipse cx="66" cy="48" rx="14" ry="9"/></g>
      </g></g>
    </svg></div>`);
}
