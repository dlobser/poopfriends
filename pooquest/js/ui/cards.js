// Cards over the game (or the title): the bus and who is still missing, what happened while you were away, and "are you sure?".
import { CREW, CREW_IDS, AREAS, AREA_IDS, RECIPES, HERO, GUT, THINGS } from '../core/catalog.js';
import { el, num, many, btn, howLong, esc, setOff } from './dom.js';
import { pic, fillPics } from './pics.js';

/** How many of the friends are found, and a word about the next one. */
export function progress(game) {
  const crew = (game && game.crew) || {}, n = CREW_IDS.filter((id) => crew[id]).length, next = CREW_IDS.find((id) => !crew[id]);
  return { n, of: CREW_IDS.length, next, hint: next ? CREW[next].hint || CREW[next].text : '' };
}
const STOPS = AREA_IDS.filter((id) => AREAS[id].things.some(([k]) => THINGS[k].prompt === 'outhouse'));

export function createCards() {
  const node = el('<div class="pq-cards pq-solid pf-table veil" hidden><div class="pq-card pf-slab"></div></div>'), box = node.firstElementChild; let kind = '', done = null;
  const open = (k, html, f) => { kind = k; done = f || null; box.className = `pq-card pf-slab is-${k}`; box.innerHTML = html; fillPics(box); node.hidden = false; };
  return {
    node, get kind() { return kind; },
    /** yes: the pink button (Enter); otherwise it was closed some other way */
    close(yes = false) { if (!kind) return; const f = done; kind = ''; done = null; node.hidden = true; if (f) f(yes); },
    bus(game) {
      const crew = (game && game.crew) || {}, { n, next, hint } = progress(game);
      open('bus', `<h1 class="pf-plate big">The bus</h1><p>${n === CREW_IDS.length ? 'Everybody is here!' : `Some road trip. The bus goes nowhere until everybody is back. ${n} of ${CREW_IDS.length} found.`}</p>${next ? `<p class="pq-next"><b>Next: ${CREW[next].name}.</b> ${esc(hint)}</p>` : ''}<div class="pq-seats">${CREW_IDS.map((id) => { const C = CREW[id], ok = !!crew[id], area = AREAS[C.area];
        return `<div class="pq-seat pf-slab ${ok ? 'mint' : 'sunk'}">${ok ? pic('face.' + (C.figure || HERO.figure)) : '<i class="pq-pic pq-who">?</i>'}<span><b>${C.name}</b><small>${ok ? 'Found. ' : area ? `Lost in ${esc(area.name)}. ` : 'Missing. '}${C.text}</small></span></div>`; }).join('')}</div>${btn('card', 'Back to it', 'pink')}`);
    },
    /** You sit in an outhouse: where to? fresh: the first time in this one */
    travel(game, fresh) {
      const on = game.outhouses || {}, n = STOPS.filter((id) => on[id]).length, poor = num(game.player.gutN) < GUT.travel;
      open('travel', `<h1 class="pf-plate big">The outhouse</h1><p>${fresh ? 'You sit down. Now you can come back here from any other outhouse.' : 'Down one, up another.'} ${n < 2 ? 'Find another one first.' : poor ? `It takes ${GUT.travel} loads, and you have ${num(game.player.gutN)}.` : `It takes ${GUT.travel} loads.`}</p><div class="pq-stops">${STOPS.map((id) => (id === game.area ? `<button type="button" tabindex="-1" class="pf-btn" disabled>${esc(AREAS[id].name)}<small>You are here</small></button>` : on[id] ? `<button type="button" tabindex="-1" class="pf-btn mint" data-act="travel ${id}" ${poor ? 'disabled' : ''}>${esc(AREAS[id].name)}</button>` : `<button type="button" tabindex="-1" class="pf-btn" disabled>?<small>Not used yet</small></button>`)).join('')}</div>${btn('card', 'Stay here', 'pink')}`);
      for (const b of box.querySelectorAll('.pq-stops button')) setOff(b, b.disabled);
    },
    away(a, f) {
      const baked = Object.entries(a.baked || {}).filter(([, n]) => num(n) > 0);
      open('away', `<h1 class="pf-plate big">While you were away</h1><p>You were gone for ${howLong(a.secs)}.</p><div class="pq-stock">${baked.map(([id, n]) => `<span class="pq-chip">${pic('f.' + id)}<b>${n}</b><small>${(RECIPES[id] || { name: id }).name}</small></span>`).join('') || '<p>Nothing was baked.</p>'}</div>${a.full ? '<p class="pq-loud">Pantry full</p>' : ''}${num(a.ripe) > 0 ? `<p>${many(a.ripe, 'garden bed is', 'garden beds are')} ripe.</p>` : ''}${btn('card', 'Good', 'pink')}`, f);
    },
    ask(text, yes, f) { open('ask', `<p>${esc(text)}</p><div class="pf-row">${btn('uncard', 'No')}${btn('card', yes, 'pink')}</div>`, (ok) => { if (ok) f(); }); },
  };
}
