// After the sixth poo: the score, where each one went, and what has been found out so far.
import { el, btn, num, fmt, setText } from './dom.js';
import { picTag, fillPics } from './art.js';
import { levelNo } from '../shaft/levels.js';
const SAY = [[0, 'Down the drain', 'The tables won. The golden holes are the better way.'], [12000, 'Getting the hang of it', 'Catch it, let it roll, then flip.'], [26000, 'Proper plumbing', 'You know your way around a pipe.'], [45000, 'Flushed with pride', 'The throne has never been busier.']];
export function createResult(app) {
  const node = el('<section class="ap-screen pf-table veil ap-result"></section>'); let timer = 0;
  return {
    node, primary: 'retry', back: 'title', leave() { clearInterval(timer); },
    enter(d0) {
      const d = d0 || app.result || { drops: [], found: {}, fresh: [] }, L = levelNo(d.level), SECRETS = L.secrets, CHUTES = L.chutes, PROPS = L.props, say = SAY.filter((s) => d.score >= s[0]).at(-1), got = Object.keys(SECRETS).filter((k) => d.found[k]).length;
      node.innerHTML = `<div class="ap-box pf-slab"><h1 class="pf-plate big yel">${say[1]}</h1><p class="ap-line">${L.no}. ${L.name}. ${say[2]}</p><div class="ap-tally"><b class="pf-num">0</b>${d.isBest ? '<em class="pf-plate mint">New best!</em>' : `<small>Best ${fmt(d.best)}</small>`}</div>
        <div class="pf-scroll"><div class="ps-drops">${d.drops.map((q) => `<span class="${q.points >= 5000 ? 'is-top' : q.points ? '' : 'is-none'}">${picTag('poo.' + q.animal)}<b>${fmt(q.total)}</b><small>${q.name}</small></span>`).join('')}</div>
        <div class="pf-slab sunk ps-found"><h3>Found out: ${got} of ${Object.keys(SECRETS).length}</h3>${Object.entries(SECRETS).map(([k, t]) => `<p class="${d.found[k] ? 'is-got' : ''}">${d.found[k] ? t : '? ? ?'}${d.fresh.includes(k) ? ' <em>new</em>' : ''}</p>`).join('')}<p class="is-got">Chutes found: ${CHUTES.filter((s) => d.found['chute.' + s.id]).length} of ${CHUTES.length}</p><p class="is-got">Chutes this game: ${d.chutes || 0}</p>${d.runs ? `<p class="is-got">Longest run: ${d.run > 1 ? 'times ' + d.run : 'none yet'}</p><p class="is-got">Split in two: ${d.splits} ${d.splits === 1 ? 'time' : 'times'}</p>` : ''}<p class="is-got">${PROPS.length ? `Broken this game: ${d.broken || 0} of ${PROPS.length}. ` : ''}Swallowed: ${d.cups || 0} times</p></div></div>
        <div class="ap-duo">${btn('retry', 'Again', 'pink')}${btn('title', 'Quit to title')}</div></div>`;
      fillPics(node); const n = node.querySelector('.ap-tally b'), t0 = performance.now(); clearInterval(timer); timer = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 900); setText(n, fmt(num(d.score) * (1 - (1 - k) ** 3))); if (k >= 1) clearInterval(timer); }, 33);
    },
  };
}
