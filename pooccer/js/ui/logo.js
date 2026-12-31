// The logo: POOCCER in clay letters. The second O is a ball of poo that rolls in from the left, over the piles that lie there, gets bigger, and knocks against the first C;
// the letters jump, and then everything stands still (HEAT). A press on it does it again.
import { el } from './dom.js';
import { LUMP, PILEP } from './art.js';
const L = [['P', 88, -5, '#F0307F'], ['O', 232, 4, '#F0307F'], ['C', 540, 4, '#FFD94F'], ['C', 684, -4, '#FFD94F'], ['E', 820, 3, '#3FB6CC'], ['R', 958, -3, '#3FB6CC']];
export function createLogo() {
  const node = el(`<div class="pc-logo" role="img" aria-label="Pooccer"><svg viewBox="0 0 1040 300" aria-hidden="true" stroke-linejoin="round">${L.map(([c, x, a, col], i) => `<g class="pc-hop" style="--d:${[.62, .86, 1.24, 1.3, 1.36, 1.42][i]}s"><text class="pc-lt" fill="${col}" stroke="${col}" stroke-width="16" font-size="212" transform="translate(${x} 222) rotate(${a})">${c}</text></g>`).join('')}
    <g class="pc-crumbs">${[[70, .3], [180, .5], [296, .78]].map(([x, d]) => `<g class="pc-crumb" style="--d:${d}s">${PILEP(x, 252, 1.3)}</g>`).join('')}</g><g class="pc-roll"><g class="pc-grow"><g class="pc-turn">${LUMP(0, 0, 76)}</g></g></g></svg></div>`);
  const again = () => { node.classList.remove('is-live'); void node.offsetWidth; node.classList.add('is-live'); }; node.addEventListener('click', again); node.play = again; return node;
}
