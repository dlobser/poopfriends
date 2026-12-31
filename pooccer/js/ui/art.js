// The menus' own drawings. Plain SVG, all still; the friends are portraits of the living figures (app.portrait).
import { ANIMALS } from '../core/catalog.js';
export const friendName = (id) => (ANIMALS[id] ? ANIMALS[id].name : 'Someone');
export const G = (x, y, k, s, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${s}</g>`;
/** puts a friend's portrait in host; cheap to call again with the same one */
export function setFace(app, host, id, px = 260) { if (host._pic === id) return; const c = app.portrait && app.portrait(id, px); if (!c) return; host._pic = id; host.textContent = ''; host.append(c); }

export const PINK = '#f0227a', TEAL = '#1ea0be';
/** a square of bathroom floor with something on it */
export const PIC = (body) => `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-300" y="-300" width="800" height="800" fill="#a9d2c8"/><path d="M-300 0H500M-300 50H500M-300 100H500M-300 150H500M-300 200H500M0-300V500M50-300V500M100-300V500M150-300V500M200-300V500" stroke="#93c0b5" stroke-width="3"/>${body}</svg>`;
/** from straight above, nose to the right at a = 0 */
export const KART = (x, y, a, c, k = 1) => G(x, y, k, `<ellipse cx="4" cy="8" rx="44" ry="28" fill="#2a1026" opacity=".28"/><g fill="#2a1026"><rect x="-37" y="-26" width="21" height="13" rx="5"/><rect x="-37" y="13" width="21" height="13" rx="5"/><rect x="13" y="-25" width="19" height="12" rx="5"/><rect x="13" y="13" width="19" height="12" rx="5"/></g><rect x="-41" y="-17" width="78" height="34" rx="14" fill="${c}"/><path d="M-34-11Q0-17 26-11" stroke="#fffae8" stroke-width="4" fill="none" stroke-linecap="round" opacity=".55"/><rect x="28" y="-20" width="12" height="40" rx="6" fill="#ffd94f"/><circle cx="-7" r="14" fill="#f6ebd6"/><circle cx="-3" r="9" fill="${c}"/>`, a);
export const LUMP = (x, y, r) => `<ellipse cx="${x + 3}" cy="${y + r * .18}" rx="${r * 1.06}" ry="${r}" fill="#2a1026" opacity=".28"/><circle cx="${x}" cy="${y}" r="${r}" fill="#6b3d1c"/>${[[-.42, -.4, .3, '#8a562c'], [.4, -.42, .2, '#7d4a24'], [.5, .3, .27, '#53300f'], [-.3, .5, .24, '#4a2710'], [-.68, .1, .16, '#7d4a24']].map(([a, b, k, c]) => `<circle cx="${x + a * r}" cy="${y + b * r}" r="${k * r}" fill="${c}"/>`).join('')}`;
export const BALLP = (x, y, r, n) => `${LUMP(x, y, r)}<text x="${x}" y="${y + r * .38}" text-anchor="middle" font-size="${r * 1.15}" font-weight="900" fill="#fffaf0" stroke="#3a1c08" stroke-width="${r * .16}" paint-order="stroke">${n}</text>`;
export const PILEP = (x, y, k = 1) => G(x, y, k, `<ellipse cx="2" cy="4" rx="18" ry="16" fill="#2a1026" opacity=".28"/><circle r="16" fill="#6b3d1c"/><circle cx="-1" cy="-2" r="11" fill="#81502a"/><circle cx="-2" cy="-4" r="6" fill="#9f6a3b"/>`);
export const BEANS = (x, y, k = 1) => G(x, y, k, `<ellipse cx="3" cy="5" rx="22" ry="20" fill="#2a1026" opacity=".28"/><circle r="20" fill="#6cc08c"/><circle r="14" fill="#e27b3a"/>${[[-5, -4], [5, -2], [0, 6]].map(([a, b], i) => `<ellipse cx="${a}" cy="${b}" rx="5" ry="3.4" transform="rotate(${i * 50} ${a} ${b})" fill="#b8501c"/>`).join('')}`);
export const BOWLP = (x, y, k, c, flip = 1) => `<g transform="translate(${x} ${y}) scale(${k * flip} ${k})"><path d="M0-58H16C62-58 84-30 84 0S62 58 16 58H0Z" fill="#f6f1e6" stroke="#dcd3c2" stroke-width="3"/><path d="M0-42H14C46-42 64-22 64 0S46 42 14 42H0Z" fill="#58bfd4"/><ellipse cx="34" cy="0" rx="13" ry="15" fill="#2b87a0"/><rect x="82" y="-44" width="20" height="88" rx="8" fill="${c}"/></g>`;
/** quick lines behind something that moves away to the right */
export const LINES = (x, y, a, c = '#fffae8') => G(x, y, 1, `<path d="M0-16H-26M-6 0H-44M0 16H-26" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`, a);
