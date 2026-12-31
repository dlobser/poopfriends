// The logo: POOP in clay letters standing on a cake, DIG eaten out of it, and the one who ate it at the end of the G, with what he left behind him. It never moves (HEAT).
import { el } from './dom.js';
import { CAKE, TUNNEL, DIGGER, BEAST, LUMP, SWEET } from './art.js';
import { WORDS } from '../core/catalog.js';
const L = [['P', 224, -4, '#F0307F'], ['O', 366, 3, '#FFD94F'], ['O', 536, -3, '#3FB6CC'], ['P', 676, 4, '#F0307F']];
const DIG = 'M250 250V382H282Q344 382 344 316T282 250H250M430 250V382M640 268Q616 246 582 250Q520 256 520 318Q520 382 584 382Q640 380 640 330H602';
export function createLogo() {
  return el(`<div class="pd-logo" role="img" aria-label="${WORDS.title}"><svg viewBox="0 0 900 430" aria-hidden="true"><defs><clipPath id="pdSlab"><path d="M34 206Q30 186 62 188H838Q872 188 868 208L862 398Q860 426 832 424H66Q38 424 38 396Z"/></clipPath></defs>
    <ellipse cx="452" cy="421" rx="430" ry="14" fill="#f3e4cf"/><ellipse cx="452" cy="416" rx="430" ry="12" fill="#fffaf0"/>
    <g clip-path="url(#pdSlab)">${CAKE(920, 188, 260, [[-10, '#f4cd76'], [96, '#ef8aa4'], [206, '#96583a']])}<path d="M34 200V424H52V200Z" fill="#fff" opacity=".18"/></g>
    ${TUNNEL(DIG, 46)}${LUMP(520, 330, 15)}${LUMP(526, 306, 13)}${LUMP(530, 354, 14)}${LUMP(552, 374, 13)}${LUMP(544, 340, 9)}${LUMP(250, 362, 13)}${LUMP(262, 378, 12)}${BEAST(430, 354, .86, 0, 'mite')}${SWEET(766, 306, 40)}${SWEET(138, 322, 32, '#6cc08c')}
    ${DIGGER(612, 330, 1.02, 0, -1)}
    <path class="pd-slab" d="M24 196Q20 168 60 168H842Q882 168 878 198Q876 226 852 224Q836 222 832 210Q824 246 800 244Q778 242 776 212Q764 226 744 214Q736 236 716 232Q700 228 696 208H396Q388 232 368 230Q350 226 346 208H206Q200 240 178 238Q158 236 154 210Q142 222 124 212Q116 254 90 250Q66 246 66 214Q56 226 42 220Q26 214 24 196Z" fill="#fff4ec"/><path d="M40 178H860" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/>
    ${L.map(([c, x, a, col]) => `<text class="pd-lt" fill="${col}" stroke="${col}" stroke-width="16" stroke-linejoin="round" font-size="196" transform="translate(${x} 178) rotate(${a})">${c}</text>`).join('')}</svg></div>`);
}
