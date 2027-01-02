// Before a match: one or two a side, who sits where (a person or a computer), which friend drives, how good the computers are, how long it takes. As it was last time.
// A controller that presses something is handed to the next person; if there are more controllers than people, another seat becomes a person (joined()).
import { ANIMAL_IDS, LEVELS, LEVEL_IDS, RULE, SEATS, TEAMS } from '../core/catalog.js';
import { el, btn, coarse, setText, setOn, setHidden, ICON } from './dom.js';
import { setFace, friendName } from './art.js';
import { howTo } from './hud.js';
import { mapOf, placeName } from './where.js';
const seg = (name, list) => `<div class="pc-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div>`, opt = (name, body, extra = '') => `<div class="pc-opt" ${extra}><h3>${name}</h3>${body}</div>`;
const seat = (i) => `<div class="pc-who pf-slab is-p${i & 1}" data-seat="${i}"><div class="pc-drive"><button type="button" class="pf-btn icon" data-turn="${i} -1" aria-label="The driver before">${ICON.left}</button><i class="pc-pic"></i><button type="button" class="pf-btn icon" data-turn="${i} 1" aria-label="Another driver">${ICON.right}</button></div><div class="pc-whois"><h2></h2><button type="button" class="pf-btn pc-sit" data-sit="${i}" aria-label="Person or computer"></button><small></small></div></div>`;
export function createSetup(app) {
  const node = el(`<section class="pc-screen pc-setup"><h1 class="pf-plate big">Who plays?</h1><div class="pc-sides">${[0, 1].map((t) => `<div class="pc-team is-p${t}"><header class="pf-plate">${t ? '' : ''}${TEAMS[t].name}</header>${seat(t)}${seat(t + 2)}</div>`).join('')}</div>
    <p class="pc-best"></p><div class="pc-opts pf-slab">${opt('A side', seg('A side', [1, 2].map((n) => `<button type="button" class="pf-btn" data-size="${n}">${n} against ${n}</button>`)))}${opt('Computers', seg('Computers', LEVEL_IDS.map((l) => `<button type="button" class="pf-btn" data-level="${l}">${LEVELS[l].name}</button>`)), 'data-levels')}${opt('Minutes', seg('Minutes', RULE.mins.map((n) => `<button type="button" class="pf-btn" data-mins="${n}">${n}</button>`)), 'data-len')}</div>
    <div class="pf-row pc-foot">${btn('title', 'Back')}<button type="button" class="pf-btn" data-swap="1">Swap sides</button><button type="button" class="pf-btn sky pc-at" data-act="where" aria-label="Where to play"><i></i><span><small>Where?</small><b></b></span></button>${btn('go', 'Play', 'pink lg')}</div></section>`);
  const all = (s) => [...node.querySelectorAll(s)], cards = all('[data-seat]').sort((a, b) => a.dataset.seat - b.dataset.seat), line = node.querySelector('.pc-best'), play = node.querySelector('[data-act=go]'); let place = 'random', size = 1, level = 'fair', seats = [], friends = [];
  const mark = (s, f) => { for (const b of all(s)) { const on = f(b.dataset); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }, people = () => SEATS.slice(0, size * 2).filter((i) => seats[i] === 'person');
  function paint() {
    { const w = node.querySelector('.pc-at'); if (w.dataset.at !== place) { w.dataset.at = place; w.querySelector('i').innerHTML = mapOf(place); setText(w.querySelector('b'), placeName(place)); } }
    const P = people(), none = P.length === size * 2, pads = window.pfPad ? window.pfPad.connected : 0; mark('[data-size]', (d) => +d.size === size); mark('[data-level]', (d) => d.level === level); mark('[data-mins]', (d) => +d.mins === app.save.mins); node.querySelector('[data-levels]').classList.toggle('is-off', none); for (const b of all('[data-level]')) b.disabled = none; setOn(node, 'is-two', size === 2); let short = false;
    for (const i of SEATS) { const c = cards[i], n = P.indexOf(i), h = n >= 0 ? howTo(app, n, P.length) : null, sit = c.querySelector('.pc-sit'); setHidden(c, i >= size * 2); if (h && !h[2].length) short = true; setFace(app, c.querySelector('.pc-pic'), friends[i], 200); setText(c.querySelector('h2'), friendName(friends[i])); setText(c.querySelector('small'), h ? h[0] : LEVELS[level].say); setText(sit, n >= 0 ? (P.length > 1 ? `Player ${n + 1}` : 'You') : 'Computer'); setOn(sit, 'yel', n >= 0); setOn(c, 'is-lost', !!h && !h[2].length); }
    const free = pads - app.input.order.filter((i) => i < pads).length; setText(line, short ? 'Somebody has nothing to drive with: press a button on another controller, or give the seat to a computer.' : free > 0 && P.length > 1 ? `${free > 1 ? free + ' more controllers are' : 'Another controller is'} plugged in: press a button on it to take the next seat.` : P.length > 1 ? 'Controllers go to the players in the order they press a button. The keys go to whoever is left.' : !P.length ? 'Nobody? Then the computers play each other.' : coarse() ? 'Your thumbs drive. With controllers, more can play.' : pads > 1 ? 'Another controller: press a button on it to join.' : 'More players: press a button on another controller, or tap Computer to change it.'); play.disabled = short;
  }
  function turn(i, d = 1) { let q = ANIMAL_IDS.indexOf(friends[i]); const n = ANIMAL_IDS.length; do q = (q + d + n) % n; while (friends.includes(ANIMAL_IDS[q])); friends[i] = ANIMAL_IDS[q]; paint(); }
  node.addEventListener('click', (e) => {
    const b = e.target.closest('button'), D = b && b.dataset; if (!D) return; if (D.size) size = +D.size; else if (D.level) level = D.level; else if (D.mins) { app.save.mins = +D.mins; app.saveNow(); } else if (D.turn) { const [i, d] = D.turn.split(' '); turn(+i, +d); return; } else if (D.sit) seats[D.sit] = seats[D.sit] === 'person' ? 'cpu' : 'person'; else if (D.swap) { seats = [1, 0, 3, 2].map((i) => seats[i]); friends = [1, 0, 3, 2].map((i) => friends[i]); } else return; paint();
  });
  /** the next person needs a seat: the other side first, so that two people play against each other */
  function another() { const P = people(), n = [0, 0]; for (const i of P) n[i & 1]++; const free = SEATS.slice(0, size * 2).filter((i) => seats[i] !== 'person').sort((a, b) => n[a & 1] - n[b & 1] || a - b); if (!free.length) { if (size === 2) return false; size = 2; seats[2] = seats[3] = 'cpu'; return another(); } seats[free[0]] = 'person'; return true; }
  return {
    node, back: 'title', primary: 'go', repaint: paint,
    get place() { return place; }, set place(v) { place = v; },
    enter(how) { if (how === 'keep') { this.joined(); return; } const L = app.save.last; place = L.arena || 'random'; size = L.size; level = L.level; seats = L.seats.slice(); friends = L.friends.slice(); if (!people().length) seats[0] = 'person'; this.joined(); },
    /** a controller has pressed something */
    joined() { while (app.input.order.length > people().length && another()); paint(); },
    get choice() { return play.disabled ? null : { arena: place, size, level, seats: seats.slice(), friends: friends.slice() }; },
  };
}
