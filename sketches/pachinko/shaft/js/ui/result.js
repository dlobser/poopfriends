// After the sixth poo: the score, where each one went, and what has been found out so far.
import { el, btn, num, fmt, setText } from './dom.js';
import { picTag, fillPics } from './art.js';
import { PROPS } from '../shaft/layout.js';
import { SECRETS, SLIDES } from '../game/world.js';
const SAY = [[0, 'Down the drain', 'The shaft won. The gold gates show the better way.'], [10000, 'Getting the hang of it', 'The pink bits are yours. Use them all.'], [22000, 'Proper plumbing', 'You know your way around a pipe.'], [38000, 'Flushed with pride', 'The throne has never been busier.']];
export function createResult(app) {
  const node = el('<section class="ap-screen pf-table veil ap-result"></section>'); let timer = 0;
  return {
    node, primary: 'retry', back: 'title', leave() { clearInterval(timer); },
    enter(d0) {
      const d = d0 || app.result || { drops: [], found: {}, fresh: [] }, say = SAY.filter((s) => d.score >= s[0]).at(-1), got = Object.keys(SECRETS).filter((k) => d.found[k]).length;
      node.innerHTML = `<div class="ap-box pf-slab"><h1 class="pf-plate big yel">${say[1]}</h1><p class="ap-line">${say[2]}</p><div class="ap-tally"><b class="pf-num">0</b>${d.isBest ? '<em class="pf-plate mint">New best!</em>' : `<small>Best ${fmt(d.best)}</small>`}</div>
        <div class="pf-scroll"><div class="ps-drops">${d.drops.map((q) => `<span class="${q.points >= 5000 ? 'is-top' : q.points ? '' : 'is-none'}">${picTag('poo.' + q.animal)}<b>${fmt(q.total)}</b><small>${q.name}${q.mult > 1 ? ' x' + q.mult : ''}</small></span>`).join('')}</div>
        <div class="pf-slab sunk ps-found"><h3>Found out: ${got} of ${Object.keys(SECRETS).length}</h3>${Object.entries(SECRETS).map(([k, t]) => `<p class="${d.found[k] ? 'is-got' : ''}">${d.found[k] ? t : '? ? ?'}${d.fresh.includes(k) ? ' <em>new</em>' : ''}</p>`).join('')}<p class="is-got">Slides found: ${SLIDES.filter((s) => d.found['slide.' + s.id]).length} of ${SLIDES.length}</p><p class="is-got">Broken this game: ${d.broken || 0} of ${PROPS.length}. Swallowed: ${d.cups || 0} times</p></div></div>
        <div class="ap-duo">${btn('retry', 'Again', 'pink')}${btn('title', 'Quit to title')}</div></div>`;
      fillPics(node); const n = node.querySelector('.ap-tally b'), t0 = performance.now(); clearInterval(timer); timer = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 900); setText(n, fmt(num(d.score) * (1 - (1 - k) ** 3))); if (k >= 1) clearInterval(timer); }, 33);
    },
  };
}
