// The menus' own drawings. Plain SVG, all still; the friends' faces are portraits of the living figures (app.portrait).
import { ANIMALS } from '../core/catalog.js';
export const friendName = (id) => (ANIMALS[id] ? ANIMALS[id].name : 'Someone');
/** puts a friend's portrait in host; cheap to call again with the same one */
export function setFace(app, host, id, px = 260) { if (host._pic === id) return; const c = app.portrait && app.portrait(id, px); host._pic = c ? id : ''; host.textContent = ''; if (c) host.append(c); }

const G = (x, y, k, s, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${s}</g>`, PLUM = '#3a2030', BROWN = '#7a4420';
const SHEEN = '<radialGradient id="pdL" cx=".34" cy=".26" r=".85"><stop offset="0" stop-color="#fffbe8" stop-opacity=".62"/><stop offset=".4" stop-color="#fffbe8" stop-opacity=".08"/><stop offset=".72" stop-color="#2a0c20" stop-opacity=".06"/><stop offset="1" stop-color="#2a0c20" stop-opacity=".42"/></radialGradient>';
/** the light on all of it: in the page once (ui/index.js), never hidden, or the pictures lose it */
export const LIGHT = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${SHEEN}</defs></svg>`;
/** a clay ball or egg: its colour, then the light on it */
const egg = (x, y, rx, ry, c, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="${rx}" ry="${ry}" fill="${c}"/><ellipse rx="${rx}" ry="${ry}" fill="url(#pdL)"/></g>`;
/** cake seen from the side: bands with wavy borders, from y0 down. bands: [[top, colour], ..] */
export const CAKE = (w, y0, h, bands) => bands.map(([y, c], i) => { const Y = y0 + y; let d = `M0 ${Y}`; for (let x = 0; x < w; x += 40) d += `q10 ${i % 2 ? 7 : -7} 20 0t20 0`; return `<path d="${d}V${y0 + h}H0Z" fill="${c}"/>${i ? `<path d="${d}" fill="none" stroke="#fff6e0" stroke-opacity=".5" stroke-width="4"/>` : ''}`; }).join('');
const HOLES = (w, y0, h, n) => Array.from({ length: n }, (_, i) => `<ellipse cx="${(i * 97 + 31) % w}" cy="${y0 + 12 + (i * 61) % (h - 20)}" rx="${3 + i % 3}" ry="${2.4 + i % 2}" fill="#5a2a12" opacity=".17"/>`).join('');
/** a tunnel along a path */
export const TUNNEL = (d, w = 58) => `<path d="${d}" fill="none" stroke="#fff3d6" stroke-opacity=".6" stroke-width="${w + 7}" stroke-linecap="round" stroke-linejoin="round" transform="translate(2 3)"/><path d="${d}" fill="none" stroke="#24101e" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${PLUM}" stroke-width="${w - 9}" stroke-linecap="round" stroke-linejoin="round" transform="translate(2 4)"/>`;
/** one of us, crawling to the right, mouth open. About 60 long at k = 1 */
export const DIGGER = (x, y, k = 1, a = 0, flip = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k * flip} ${k})">${egg(-6, 17, 6, 8, '#c8216a', 12)}${egg(-22, 15, 7, 8, '#c8216a', -10)}${egg(-18, 3, 19, 16, '#ee2f7e')}${egg(-33, -1, 7, 7, '#f9d9c4')}${egg(2, -26, 6, 18, '#ee2f7e', -34)}${egg(4, -26, 3, 12, '#f9cfb6', -34)}${egg(14, -28, 6, 18, '#ee2f7e', -12)}${egg(15, -28, 3, 12, '#f9cfb6', -12)}${egg(13, 0, 19, 18, '#ee2f7e')}${egg(18, 2, 14, 13, '#f9cfb6')}<path d="M19 3Q31-3 34 6Q28 15 18 11Z" fill="#3a1020"/><path d="M21 10q5-4 9 0q-4 4-9 0" fill="#ff7a98"/><circle cx="17" cy="-4" r="3.6" fill="#23121c"/><circle cx="26" cy="-5" r="3.4" fill="#23121c"/><circle cx="16" cy="-5.4" r="1.2" fill="#fff"/><circle cx="25" cy="-6.4" r="1.2" fill="#fff"/>${egg(6, 18, 6, 7, '#c8216a', -20)}</g>`;
/** a lump of poop */
export const LUMP = (x, y, r = 9, c = BROWN) => egg(x, y, r, r * .9, c, x * 7 % 40);
const KIND = { mite: '#a4d23c', fizzer: '#4a9fe8', borer: '#a066dc', scooter: '#ff9a3c', guzzler: '#f47aaa', snail: '#e8be70', lurker: '#c8285c', doubler: '#2ebeb4', bit: '#2ebeb4', plasterer: '#f4f0e4' };
/* what one tells them apart by, drawn over the same little body */
const MORE = {
  scooter: '<g fill="#4a3446" stroke="#ffe296" stroke-width="3"><circle cx="-12" cy="16" r="7"/><circle cx="12" cy="16" r="7"/></g><path d="M-22-2v-20l10 5l-10 5" fill="#ffe25a" stroke="#4a3446" stroke-width="2.500"/>',
  guzzler: '<path d="M0 4Q14-2 26 4Q18 20 4 15Z" fill="#5a0e2c"/><path d="M5 4l3 6l4-7l4 7l4-7" fill="#fffae8"/>', snail: '<circle cx="12" cy="2" r="15" fill="#e8be70" stroke="#a06834" stroke-width="3"/><path d="M12 2q5-5 8 1q0 8-9 8q-9-2-8-11q3-9 13-8" fill="none" stroke="#a06834" stroke-width="3.500" stroke-linecap="round"/>',
  lurker: '<path d="M2 4L27-1L25 12L3 14Z" fill="#420620"/><path d="M5 4l3 6l4-7l3 6l4-7l3 5l3-7M5 14l3-5l4 5l4-5l4 4" fill="#fffae8"/>', doubler: '<path d="M0-13V14" stroke="#ffe25a" stroke-width="4"/>', bit: '', plasterer: '<path d="M-2-12L24-12L20-22L2-22Z" fill="#6080be"/><path d="M-22-10h6v20h-6z" fill="#ced4e0" stroke="#96603a" stroke-width="2"/>',
};
/** what lives in the cake, looking right; coat: how many lumps are on it (0..4; 4: a hard nugget) */
export const BEAST = (x, y, k = 1, coat = 0, kind = 'mite', flip = 1) => { const c = KIND[kind]; return `<g transform="translate(${x} ${y}) scale(${k * flip} ${k})">${coat > 3 ? `${egg(0, 2, 23, 20, BROWN)}${egg(-9, -7, 10, 8, '#9a5c30')}${egg(10, 4, 9, 8, '#66361a')}<path d="M6-4l6 6m0-6l-6 6M-6-2l6 6m0-6l-6 6" stroke="#2a1008" stroke-width="3" stroke-linecap="round"/>` : `<g stroke="#4c7414" stroke-width="4" stroke-linecap="round"><path d="M-12 12l-3 10M0 14v10M12 12l3 10"/></g>${egg(-9, 1, 15, 13, c)}${egg(9, -1, 14, 13, c)}<path d="M19 6l9 1M19 9l8 5" stroke="#fff0c8" stroke-width="4" stroke-linecap="round"/><circle cx="8" cy="-5" r="6" fill="#fff"/><circle cx="18" cy="-5" r="5.500" fill="#fff"/><circle cx="10" cy="-4" r="2.800" fill="#23121c"/><circle cx="20" cy="-4" r="2.800" fill="#23121c"/><path d="M2-13l9 3M25-13l-7 3" stroke="#23121c" stroke-width="3" stroke-linecap="round"/>${MORE[kind] || ''}${[[-14, -5, 9], [-2, 8, 9], [-6, -11, 8]].slice(0, coat).map(([a, b, r]) => LUMP(a, b, r)).join('')}`}</g>`; };
/** a big hard sweet */
export const SWEET = (x, y, r = 30, c = '#42b0e2') => `${egg(x, y, r, r, c)}<path d="M${x - r * .7} ${y + r * .2}Q${x} ${y - r * .9} ${x + r * .75} ${y - r * .1}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="${r * .2}" stroke-linecap="round"/><ellipse cx="${x - r * .36}" cy="${y - r * .42}" rx="${r * .2}" ry="${r * .13}" fill="#fff" opacity=".85" transform="rotate(-35 ${x - r * .36} ${y - r * .42})"/>`;
const ARROW = (x, y, a, k = 1) => G(x, y, k, '<path d="M-20-6H3V-17L24 0L3 17V6H-20Z" fill="#ffd94f" stroke="#fff8dc" stroke-width="3" stroke-linejoin="round"/>', a), CRUMB = (list, c = '#fbe3a0') => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
const DUSK = [[-20, '#f2ca74'], [92, '#ea7a96'], [160, '#9a5a34']], PIC = (body, bands = DUSK) => `<svg viewBox="0 0 220 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${CAKE(240, 0, 220, bands)}${HOLES(220, 0, 200, 16)}${body}</svg>`;
/** the four pictures of How to play */
export const PICS = [
  PIC(`${TUNNEL('M-30 66H60Q92 66 92 100V104', 62)}${ARROW(94, 172, 90, .95)}${DIGGER(92, 102, 1.05, 76)}${CRUMB([[70, 140, 5], [116, 142, 6], [128, 124, 4], [60, 122, 3.500]])}`),
  PIC(`${TUNNEL('M-30 104H250', 66)}${BEAST(36, 104, 1.05, 1)}${LUMP(80, 98, 9)}${LUMP(103, 109, 8)}${LUMP(122, 100, 7)}${DIGGER(170, 100, 1.08)}${ARROW(170, 40, 0, .9)}`),
  PIC(`${TUNNEL('M-30 104H250', 66)}${[0, 1, 2, 3].map((i) => `${BEAST([28, 82, 136, 191][i], 103, i > 2 ? .98 : .82, i + 1)}`).join('')}${[0, 1, 2, 3].map((i) => `<g transform="translate(${[28, 82, 136, 191][i]} 166)"><circle r="16" fill="${i > 2 ? '#ffd94f' : '#fff6e0'}"/><text y="7.500" text-anchor="middle" font-size="22" font-weight="900" fill="#432536">${i + 1}</text></g>`).join('')}`),
  PIC(`${TUNNEL('M106 60V138M106 142H250', 66)}${SWEET(106, 66, 31)}<path d="M84 22V6M106 18V-4M128 22V6" stroke="#fff8dc" stroke-width="6" stroke-linecap="round" opacity=".85"/>${`<g transform="translate(106 151) scale(1.15 .62)">${BEAST(0, 0, 1, 1)}</g>`}${DIGGER(188, 141, 1)}`),
];

/* small ones, for the score and the end */
const I = (s, box = '-26 -26 52 52') => `<svg viewBox="${box}" aria-hidden="true">${s}</svg>`;
export const HEART = I('<path d="M0 20C-30-2-19-22-7-19Q-1-17 0-10Q1-17 7-19C19-22 30-2 0 20Z" fill="#ff4f93"/><path d="M0 20C-30-2-19-22-7-19Q-1-17 0-10Q1-17 7-19C19-22 30-2 0 20Z" fill="url(#pdL)"/>', '-24 -24 48 48');
export const beast = (kind, coat) => I(BEAST(0, 0, kind === 'bit' ? .66 : .92, coat, kind));
/** what he carries, for the Use button; 'lift': there is a nugget within reach */
export const itemPic = (what) => (what === 'bell' ? I('<path d="M-18 12Q-12 6-12-6Q-10-20 0-20Q10-20 12-6Q12 6 18 12Z" fill="#ffc846"/><path d="M-18 12Q-12 6-12-6Q-10-20 0-20Q10-20 12-6Q12 6 18 12Z" fill="url(#pdL)"/><circle cy="17" r="5" fill="#96602a"/>') : what === 'trap' ? I('<path d="M-22-9L-10-3V4L-22 10ZM22-9L10-3V4L22 10Z" fill="#fff6e0"/><rect x="-13" y="-12" width="26" height="25" rx="6" fill="#ba6016"/><rect x="-13" y="-12" width="26" height="25" rx="6" fill="url(#pdL)"/>') : nugget());
/** a nugget with a bite out of it */
export const nugget = () => I(`<path d="M-22 3C-24-14-8-21 4-18Q0-11 7-9Q6-2 14-2Q14 5 21 5C18 17 8 21-3 21C-14 21-21 14-22 3Z" fill="${BROWN}"/><path d="M4-18Q0-11 7-9Q6-2 14-2Q14 5 21 5" fill="none" stroke="#f2c27a" stroke-width="5" stroke-linecap="round"/><path d="M-22 3C-24-14-8-21 4-18Q0-11 7-9Q6-2 14-2Q14 5 21 5C18 17 8 21-3 21C-14 21-21 14-22 3Z" fill="url(#pdL)"/>${CRUMB([[14, -14, 2.5], [21, -7, 2], [19, -17, 1.6]], '#c98a4c')}`);
export const sweetPic = () => I(`${SWEET(0, -5, 18)}<ellipse cy="19" rx="22" ry="5" fill="#86b82a"/>`);
/** a slice of the cake he is in */
export const slice = (f) => { const c = (q, k = 1) => `rgb(${q.map((v) => Math.round(v * k))})`; return I(`<path d="M-24-9L20-16V16L-24 20Z" fill="${c(f.bands[0])}"/><path d="M-24-1L20-8V0L-24 6Z" fill="${c(f.bands[1])}"/><path d="M-24 6L20 0V9L-24 13Z" fill="${c(f.bands[2])}"/><path d="M-24 13L20 9V16L-24 20Z" fill="${c(f.bands[3])}"/><path d="M-24-10Q-6-24 20-17V-10Q16-4 12-10Q7-3 2-8Q-3-1-8-6Q-13 1-17-4Q-22 0-24-4Z" fill="${c(f.icing)}"/>${egg(-2, -20, 6, 6, c(f.sweet))}`); };
export const ROSETTE = I(`<path d="M-9 8L-15 26L-6 22L0 26L-1 8ZM9 8L15 26L6 22L0 26L1 8Z" fill="#c8216a"/>${Array.from({ length: 10 }, (_, i) => `<circle cx="${(15 * Math.cos(i * .628)).toFixed(1)}" cy="${(15 * Math.sin(i * .628) - 4).toFixed(1)}" r="6.500" fill="#ee2f7e"/>`).join('')}${egg(0, -4, 15, 15, '#ffd24a')}<path d="M0-14l3 6.500l7 .8l-5.200 4.700l1.500 7l-6.300-3.600l-6.300 3.600l1.500-7l-5.200-4.700l7-.8Z" fill="#fffaf0"/>`);
