// Before a game: who sits down (two to eight, people and computers in any mix) and how far it goes. Everything is as it was last time: straight to Play is one press.
//   a seat is two buttons: the face (the next friend who is not sitting yet) and who plays it (a person, one of the computer's three, or nobody any more)
import { ANIMAL_IDS, LENGTHS, LENGTH_IDS, TEMPERS, TEMPER_IDS, COLORS, MOST, targetFor } from '../core/catalog.js';
import { el, btn, setText, setHidden, ICON } from './dom.js';
import { setFace, friendName } from './art.js';
import { COACH, coachSwitch } from './screens.js';

const WHO = ['me', ...TEMPER_IDS], label = (w) => (w === 'me' ? ['A person', 'you, or whoever holds it'] : [TEMPERS[w].name, 'computer, ' + TEMPERS[w].say]);
export function createSetup(app) {
  const node = el(`<section class="pp-screen pp-setup"><h1 class="pf-plate big">Who is playing?</h1><div class="pp-seats">${Array.from({ length: MOST }, (_, i) => `<div class="pp-seat pf-slab" style="--c:rgb(${COLORS[i]})" data-seat="${i}"><button type="button" class="pp-facebtn" data-face="${i}"><i class="pp-pic"></i><b></b></button><button type="button" class="pf-btn sm" data-who="${i}"><b></b><small></small></button><button type="button" class="pf-btn icon sm" data-out="${i}" aria-label="Stand up">&times;</button></div>`).join('')}<button type="button" class="pf-btn mint pp-add" data-add>${ICON.plus}<small>one more</small></button></div>
    <div class="pp-opts pf-slab"><b>First to</b><div class="pp-seg pf-seg" role="group" aria-label="How long">${LENGTH_IDS.map((k) => `<button type="button" class="pf-btn" data-length="${k}"><b></b><small>${LENGTHS[k].name}</small></button>`).join('')}</div>${COACH}</div>
    <div class="pf-row pp-foot">${btn('title', 'Back')}${btn('go', 'Play', 'pink lg')}</div></section>`);
  const all = (s) => [...node.querySelectorAll(s)], cards = all('[data-seat]'), add = node.querySelector('[data-add]'); const sw = coachSwitch(app, node); let seats = [], length = 'regular';
  const freeFriend = (from = -1, d = 1) => { for (let k = 1; k <= ANIMAL_IDS.length; k++) { const f = ANIMAL_IDS[(from + d * k + ANIMAL_IDS.length * 2) % ANIMAL_IDS.length]; if (!seats.some((s) => s.f === f)) return f; } return null; };
  function paint() {
    cards.forEach((c, i) => { const s = seats[i]; setHidden(c, !s); if (!s) return; setFace(app, c.querySelector('.pp-pic'), s.f, 200); setText(c.querySelector('.pp-facebtn b'), friendName(s.f)); const [a, b] = label(s.who), w = c.querySelector('[data-who]'); setText(w.firstElementChild, a); setText(w.lastElementChild, b); w.classList.toggle('yel', s.who === 'me'); w.classList.toggle('sky', s.who !== 'me'); setHidden(c.querySelector('[data-out]'), seats.length < 3); });
    setHidden(add, seats.length >= MOST); node.dataset.n = seats.length; node.classList.toggle('is-few', seats.length < 5); for (const b of all('[data-length]')) { const on = b.dataset.length === length; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); setText(b.firstElementChild, targetFor(b.dataset.length, seats.length) + ' lumps'); }
  }
  node.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
    if (D.length) length = D.length; else if (D.face) { const s = seats[+D.face], f = freeFriend(ANIMAL_IDS.indexOf(s.f)); if (f) s.f = f; } else if (D.who) { const s = seats[+D.who]; s.who = WHO[(WHO.indexOf(s.who) + 1) % WHO.length]; } else if (D.out) { if (seats.length > 2) seats.splice(+D.out, 1); } else if ('add' in D) { const f = freeFriend(); if (f && seats.length < MOST) seats.push({ f, who: seats.every((s) => s.who === 'me') ? 'me' : TEMPER_IDS[(seats.length + 1) % 3] }); } else return; paint();
  });
  return { node, back: 'title', primary: 'go', repaint: paint, enter() { seats = app.save.seats.map((s) => ({ ...s })); length = app.save.length; paint(); sw(); }, get choice() { return { seats: seats.map((s) => ({ ...s })), length }; } };
}
