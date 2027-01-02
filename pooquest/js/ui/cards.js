// Cards over the game (or the title): the bus and who is still missing, what happened while you were away, and "are you sure?".
import { CREW, CREW_IDS, AREAS, AREA_IDS, RECIPES, HERO, GUT, THINGS, BUS, FIRST, INGREDIENTS, POOPS, POT_IDS, SUITS, SUIT_IDS, SWAP, nextGoal } from '../core/catalog.js';
import { tufts, free as noGas } from '../game/trip.js';
import { el, num, many, btn, howLong, esc, setOff, setText, setOn, clamp01 } from './dom.js';
import { pic, fillPics } from './pics.js';

/** How many of the friends are found, and what to do next (GOALS in catalog.js). */
export function progress(game) {
  const crew = (game && game.crew) || {}, n = CREW_IDS.filter((id) => crew[id]).length, next = CREW_IDS.find((id) => !crew[id]);
  return { n, of: CREW_IDS.length, next, hint: game && game.player ? nextGoal(game).text : '' };
}
const STOPS = AREA_IDS.filter((id) => AREAS[id].things.some(([k]) => THINGS[k].prompt === 'outhouse'));

export function createCards() {
  const node = el('<div class="pq-cards pq-solid pf-table veil" hidden><div class="pq-card pf-slab"></div></div>'), box = node.firstElementChild; let kind = '', done = null;
  const open = (k, html, f) => { kind = k; done = f || null; box.className = `pq-card pf-slab is-${k}`; box.innerHTML = html; fillPics(box); node.hidden = false; };
  /** a button of a card that the game takes: `call` goes to app.act. go: the card closes first */
  const does = (call, label, cls = '', go = false) => `<button type="button" tabindex="-1" class="pf-btn ${cls}" ${go ? `data-act="go ${call}"` : `data-game="${call}"`}>${label}</button>`;
  const doors = () => [...box.querySelectorAll('button:not([disabled])')];
  return {
    node, get kind() { return kind; }, get end() { return kind === 'end'; },
    /** the keyboard in a card: the arrows move a mark over the buttons (the browser's own focus), and what it is on is pressed. -> true: something was */
    step(dx, dy) {
      const L = doors(), cur = L.includes(document.activeElement) ? document.activeElement : null; if (!L.length) return; if (!cur) { (L.find((b) => b.classList.contains('pink')) || L[0]).focus({ focusVisible: true }); return; }
      const c = cur.getBoundingClientRect(); let best = null, far = 1e9;          // (what shares a row or a column with it first, then the nearest: as /menu/pad.js does)
      for (const b of L) { const r = b.getBoundingClientRect(), X = (r.left + r.right - c.left - c.right) / 2, Y = (r.top + r.bottom - c.top - c.bottom) / 2, along = X * dx + Y * dy, off = Math.abs(dx ? Y : X), over = dx ? Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top) : Math.min(r.right, c.right) - Math.max(r.left, c.left); if (b === cur || along < 4 || (dx && over <= 0)) continue; const s = over > 0 ? along + off * 0.3 : along + off * 2.5 + 400; if (s < far) { far = s; best = b; } } if (best) best.focus({ focusVisible: true });
    },
    press() { const b = document.activeElement; if (!b || !box.contains(b) || b.tagName !== 'BUTTON') return false; b.click(); return true; },
    /** yes: the pink button (Enter); otherwise it was closed some other way */
    close(yes = false) { if (!kind) return; const f = done; kind = ''; done = null; node.hidden = true; if (f) f(yes); },
    bus(game) {
      const crew = (game && game.crew) || {}, { n, hint } = progress(game), all = n === CREW_IDS.length, away = game.area !== FIRST, full = game.tank >= BUS.tank, dry = noGas(game), gas = num(game.player.gut.gas), up = !away && !!crew.mechanic && (dry || full);
      const tank = away ? 'The way home needs no gas.' : !crew.mechanic ? 'It could fly, if the Mechanic were here.' : dry ? 'The Driver drives on fumes. No gas needed.' : full ? 'The tank is full. It holds one trip.' : `${game.tank} of ${BUS.tank}. It runs on gas. Bean chili makes gas${gas ? '.' : ', and you have none in you.'}`;
      open('bus', `<h1 class="pf-plate big">The bus</h1><p>${all ? 'Everybody is here!' : `Nobody drives home until everybody is back. ${n} of ${CREW_IDS.length} found.`}</p><p class="pq-next"><b>Next:</b> ${esc(hint)}</p>
        <div class="pq-tank">${away || dry || !crew.mechanic ? '' : `<i>${Array.from({ length: BUS.tank }, (_, i) => `<b class="${i < game.tank ? 'on' : ''}"></b>`).join('')}</i>`}<span>${tank}</span></div>
        <div class="pf-row">${all && !away ? does('driveHome', 'Drive home', 'pink', true) : ''}${away ? does('fly', 'Fly home', 'pink', true) : up ? does('fly', 'Fly to the Moon', all ? '' : 'pink', true) : crew.mechanic && gas ? does('fuel', 'Fill the tank', 'pink') : ''}${btn('card', 'Back to it', all || away || up || (crew.mechanic && gas) ? '' : 'pink')}</div><div class="pq-seats">${CREW_IDS.map((id) => { const C = CREW[id], ok = !!crew[id], area = AREAS[C.area];
        return `<div class="pq-seat pf-slab ${ok ? 'mint' : 'sunk'}">${ok ? pic('face.' + (C.figure || HERO.figure)) : '<i class="pq-pic pq-who">?</i>'}<span><b>${C.name}</b><small>${ok ? 'Found. ' : area ? `Lost ${C.area === 'moon' ? 'on' : 'in'} ${esc(area.name.replace('The', 'the'))}. ` : 'Missing. '}${C.text}</small></span></div>`; }).join('')}</div>`);
    },
    /** You sit in an outhouse: where to? fresh: the first time in this one */
    travel(game, fresh) {
      const on = game.outhouses || {}, n = STOPS.filter((id) => on[id]).length, poor = num(game.player.gutN) < GUT.travel;
      open('travel', `<h1 class="pf-plate big">The outhouse</h1><p>${fresh ? 'You sit down. Now you can come back here from any other outhouse.' : 'Down one, up another.'} ${n < 2 ? 'Find another one first.' : poor ? `It takes ${GUT.travel} loads, and you have ${num(game.player.gutN)}.` : `It takes ${GUT.travel} loads.`}</p><div class="pq-stops">${STOPS.map((id) => (id === game.area ? `<button type="button" tabindex="-1" class="pf-btn" disabled>${esc(AREAS[id].name)}<small>You are here</small></button>` : on[id] ? `<button type="button" tabindex="-1" class="pf-btn mint" data-act="travel ${id}" ${poor ? 'disabled' : ''}>${esc(AREAS[id].name)}</button>` : `<button type="button" tabindex="-1" class="pf-btn" disabled>?<small>Not used yet</small></button>`)).join('')}</div>${btn('card', 'Stay here', 'pink')}`);
      for (const b of box.querySelectorAll('.pq-stops button')) setOff(b, b.disabled);
    },
    /** The witch's pot. put: what has just gone in from your basket. It is built once and then only its words change (paint) */
    cauldron(game, put = {}) {
      const into = Object.entries(put).map(([k, n]) => `${n} ${INGREDIENTS[k].name.toLowerCase()}`), keys = [...new Set(POT_IDS.flatMap((id) => Object.keys(RECIPES[id].needs)))];
      open('cauldron', `<h1 class="pf-plate big">The pot</h1><p>${into.length ? `In it goes: ${into.join(' and ')}.` : 'What you carry for the pot goes in by itself.'} It cooks on while you are away.</p><div class="pq-stock">${keys.map((k) => `<span class="pq-chip" data-in="${k}">${pic(k)}<b></b><small>${INGREDIENTS[k].name}</small></span>`).join('')}</div>
        <div class="pf-row">${POT_IDS.map((id) => `<button type="button" tabindex="-1" class="pf-btn pq-brew" data-game="brew ${id}" data-pot="${id}">${pic('f.' + id)}<span>${RECIPES[id].name}<small>${Object.entries(RECIPES[id].needs).map(([k, n]) => `${n} ${INGREDIENTS[k].name.toLowerCase()}`).join(', ')}</small></span></button>`).join('')}</div>
        <div class="pq-cook"><p></p><span class="pq-bar"><i></i></span></div>${does('stir', 'Stir it', 'yel pq-stir')}
        ${POT_IDS.map((id) => `<div class="pq-food" data-out="${id}">${pic('f.' + id)}<span><b></b><small>${many(RECIPES[id].loads, POOPS[RECIPES[id].poop].name.toLowerCase().replace(/s$/, ''))} each</small></span>${does(`ladle ${id} eat`, 'Eat', 'sm mint')}${does(`ladle ${id} pack`, 'Pack', 'sm')}</div>`).join('')}${btn('card', 'Leave it to cook', 'pink')}`); this.paint(game);
    },
    paint(game) {
      if (kind !== 'cauldron') return; const P = game.pot, o = P.ovens[0], p = game.player, R = RECIPES[o.recipe] || {}, room = num(p.gutCap) - num(p.gutN), free = p.pack.some((s) => !s), busy = !!o.now;
      for (const n of box.querySelectorAll('[data-in]')) setText(n.querySelector('b'), num(P.stock[n.dataset.in]));
      for (const n of box.querySelectorAll('[data-pot]')) setOn(n, 'yel', n.dataset.pot === o.recipe);
      const gone = Object.entries(R.needs || {}).filter(([k, n]) => num(P.stock[k]) < n).map(([k]) => INGREDIENTS[k].name.toLowerCase());
      setText(box.querySelector('.pq-cook p'), busy ? `${(RECIPES[o.now] || R).name}: ${Math.max(1, Math.ceil(num(o.need) - num(o.t)))} s` : P.pantryN >= P.cap ? 'The shelf is full. Eat something.' : gone.length ? `${R.name} needs ${gone.join(' and ')}.` : 'It begins.');
      const f = busy ? clamp01(o.t / Math.max(0.01, num(o.need, 1))) : 0, s = `translateX(${((f - 1) * 100).toFixed(1)}%)`, bar = box.querySelector('.pq-cook i'); if (bar._f !== s) { bar._f = s; bar.style.transform = s; } setOff(box.querySelector('.pq-stir'), !busy);
      for (const n of box.querySelectorAll('[data-out]')) { const id = n.dataset.out, c = num(P.pantry[id]), [, words, eat, stow] = n.children; setText(words.firstElementChild, `${c} ${RECIPES[id].name}`); setOff(eat, !c || room < RECIPES[id].loads); setOff(stow, !c || !free); }
    },
    /** The Seamstress: a suit for any tufts */
    seamstress(game) {
      const n = tufts(game), lack = SUIT_IDS.filter((id) => !game.player.suits.includes(id));
      open('seamstress', `<h1 class="pf-plate big">The Seamstress</h1><p>${lack.length ? `"Any ${SWAP.need} tufts, any suit." You have ${n}, counting those at home.` : '"You own every suit there is. Show off."'}</p>${lack.map((id) => `<div class="pq-row">${pic('face.' + SUITS[id].figure)}<span><b>${SUITS[id].name}</b><small>${SUITS[id].text}</small></span>${does(`swap ${id}`, 'Swap', n >= SWAP.need ? 'sm mint' : 'sm off')}</div>`).join('')}${btn('card', 'Bye', 'pink')}`);
    },
    end(game) {
      const S = game.stats, line = (n, one, more) => `<li><b>${num(n)}</b> ${num(n) === 1 ? one : more}</li>`;
      open('end', `<h1 class="pf-plate big">Everybody goes home</h1><div class="pq-gang">${[HERO.figure, ...CREW_IDS.map((id) => CREW[id].figure || HERO.figure)].map((f) => pic('face.' + f)).join('')}</div><p>The little bus is on its way, a bit late and smelling of beans. It took you ${howLong(game.time)}.</p>
        <ul class="pq-sums">${line(CREW_IDS.filter((id) => game.crew[id]).length, 'friend found', 'friends found')}${line(S.baked, 'thing baked', 'things baked')}${line(S.pooped, 'poop let go', 'poops let go')}${line(S.dazed, 'animal dazed', 'animals dazed')}${line(S.out, 'time knocked out', 'times knocked out')}</ul><p>Poop Quest. Thanks for playing.</p><div class="pf-row">${btn('card', 'Keep playing', 'pink')}${btn('new', 'Start again')}</div>`);
    },
    away(a, f) {
      const baked = Object.entries(a.baked || {}).filter(([, n]) => num(n) > 0);
      open('away', `<h1 class="pf-plate big">While you were away</h1><p>You were gone for ${howLong(a.secs)}.</p><div class="pq-stock">${baked.map(([id, n]) => `<span class="pq-chip">${pic('f.' + id)}<b>${n}</b><small>${(RECIPES[id] || { name: id }).name}</small></span>`).join('') || '<p>Nothing was baked.</p>'}</div>${a.full ? '<p class="pq-loud">Pantry full</p>' : ''}${num(a.ripe) > 0 ? `<p>${many(a.ripe, 'garden bed is', 'garden beds are')} ripe.</p>` : ''}${btn('card', 'Good', 'pink')}`, f);
    },
    /** the same with a page of its own instead of one line */
    askPage(html, yes, f) { open('load', `${html}<div class="pf-row">${btn('uncard', 'No')}${btn('card', yes, 'pink')}</div>`, (ok) => { if (ok) f(); }); },
    ask(text, yes, f) { open('ask', `<p>${esc(text)}</p><div class="pf-row">${btn('uncard', 'No')}${btn('card', yes, 'pink')}</div>`, (ok) => { if (ok) f(); }); },
  };
}
