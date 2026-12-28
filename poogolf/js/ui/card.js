// The scorecard: nine holes to a block, like the real thing, newest block last. Rings round what went well, boxes round what did not.
import { el, btn, num, vs, many, setText, ICON } from './dom.js';
import { GOLF, THEMES, placeOf, scoreName } from '../core/catalog.js';

const NINE = GOLF.nine;
const placeName = (id) => (THEMES[id] || {}).name || 'Somewhere damp';
const mark = (c) => { const d = c.strokes - c.par; return c.gaveUp ? 'is-gave' : c.strokes === 1 ? 'is-ace' : d <= -2 ? 'is-two' : d === -1 ? 'is-one' : d === 1 ? 'is-over' : d >= 2 ? 'is-far' : ''; };

function block(first, byN, at) {
  let par = 0, got = 0, n = 0, total = 0;
  const cells = Array.from({ length: NINE }, (_, i) => first + i).map((h) => { const c = byN.get(h); if (c) { par += c.par; got += c.strokes; n++; } return [h, c]; });
  total = got - par;
  const row = (cls, name, f, end) => `<div class="${cls}" role="row"><b>${name}</b>${cells.map(f).join('')}<em>${end}</em></div>`;
  return `<section class="pg-nine"><header><b>${placeName(placeOf(first))}</b><span>${n ? `${n < NINE ? many(n, 'hole') : 'Nine holes'}, ${total ? vs(total) : 'level par'}` : 'Just teeing off'}</span></header><div role="table">
    ${row('is-n', 'Hole', ([h]) => `<i class="${h === at ? 'is-now' : ''}">${h}</i>`, 'All')}
    ${row('is-par', 'Par', ([, c]) => `<i>${c ? c.par : ''}</i>`, n ? par : '')}
    ${row('is-got', 'You', ([, c]) => `<i class="${c ? mark(c) : ''}" ${c ? `title="${scoreName(c.strokes, c.par)}"` : ''}>${c ? `<u>${c.strokes}</u>` : ''}</i>`, n ? got : '')}</div></section>`;
}

export function createCard(app) {
  const node = el(`<section class="pf-table pg-screen pg-card"><div class="pf-slab pg-paper"><header><button type="button" class="pf-btn icon pg-round yel" data-turn="-1" aria-label="Earlier holes">${ICON.left}</button><div><h1 class="pf-plate yel">The card</h1><p></p></div><button type="button" class="pf-btn icon pg-round yel" data-turn="1" aria-label="Later holes">${ICON.right}</button></header>
    <div class="pg-nines"></div><div class="pf-slab sunk pg-stats"></div></div><div class="pg-foot">${btn('title', 'Quit to title')}${btn('back', 'Done', 'pink')}</div></section>`);
  const q = (s) => node.querySelector(s), nines = q('.pg-nines'), stats = q('.pg-stats'), go = q('[data-act=back],[data-act=onward]'), turns = [...node.querySelectorAll('[data-turn]')];
  let page = 0, data = {};
  const fit = () => { const v = app.view || {}; if (!v.upright) return 2; const h = num(parseFloat(getComputedStyle(node).getPropertyValue('--h')), 1100); return h > 1230 ? 4 : h > 1040 ? 3 : 2; };
  function paint() {
    const s = app.save || {}, card = s.card || [], byN = new Map(card.map((c) => [c.n, c])), T = s.total || {}, hole = Math.max(1, num(s.hole, 1));
    // blocks from the first hole still on the card to the hole being played; on a nine's end the next nine has not begun
    const last = Math.max(card.length ? card[card.length - 1].n : 1, data.nine ? 1 : hole), first = card.length ? card[0].n : hole, a = Math.floor((first - 1) / NINE), b = Math.floor((last - 1) / NINE), per = fit(), pages = Math.max(1, b - a + 2 - per);
    page = Math.min(Math.max(0, page), pages - 1);        // 0 = the newest
    const end = b - page, from = Math.max(a, end - per + 1); let html = '';
    for (let k = from; k <= end; k++) html += block(k * NINE + 1, byN, hole);
    nines.innerHTML = html; nines.dataset.n = end - from + 1;
    turns[0].style.visibility = page < pages - 1 ? '' : 'hidden'; turns[1].style.visibility = page > 0 ? '' : 'hidden';
    const d = num(T.strokes) - num(T.par), holes = num(T.holes);
    setText(q('header p'), holes ? `${d ? vs(d) : 'Level par'} after ${many(holes, 'hole')}` : 'Nothing on it yet. Lovely and clean.');
    setText(q('h1'), data.nine ? (holes <= NINE ? 'The first nine, done' : 'Nine more, done') : 'The card');
    const row = (name, v) => `<div class="pf-stat"><b class="pf-num">${v}</b><span class="pf-label">${name}</span></div>`;
    stats.innerHTML = row('Strokes', num(T.strokes)) + row('Holes in one', num(s.aces)) + row('Par or better, now', num(s.run)) + row('Best run', num(s.bestRun)) + row('Best nine', s.bestNine == null ? 'none yet' : vs(num(s.bestNine)));
    setText(go, data.nine ? `Next: ${placeName(data.next).replace(/^The /, 'the ')}` : 'Done'); go.dataset.act = data.nine ? 'onward' : 'back';
    q('[data-act=title]').hidden = !data.nine;
  }
  node.addEventListener('click', (e) => { const t = e.target.closest('[data-turn]'); if (t) { page -= +t.dataset.turn; paint(); } });
  return { node, get primary() { return go.dataset.act; }, get back() { return data.nine ? '' : 'back'; }, enter(d) { data = d || {}; page = 0; paint(); }, resize: () => { if (!node.hidden) paint(); }, turn(k) { page -= k; paint(); } };
}
