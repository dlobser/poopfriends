// Before a run: whose mouthful, and how fast. Everything is as it was last time: straight to Swallow is one press.
import { ANIMAL_IDS, ANIMALS, PACES, PACE_IDS } from '../core/catalog.js';
import { el, btn, setText, setOn, setHidden, ICON } from './dom.js';
import { setPic, friendName } from './art.js';
import { howTo } from './hud.js';

const who = (p) => `<div class="dh-who pf-slab is-p${p}" data-who="${p}"><header class="pf-plate"></header><div class="dh-turn"><button type="button" class="pf-btn icon" data-turn="${p} -1" aria-label="The one before">${ICON.left}</button><i class="dh-pic"></i><button type="button" class="pf-btn icon" data-turn="${p} 1" aria-label="The next one">${ICON.right}</button></div><h2></h2><small></small></div>`;
export function createSetup(app) {
  const node = el(`<section class="dh-screen dh-setup"><h1 class="pf-plate big"></h1><div class="dh-whos">${who(0)}${who(1)}</div>
    <div class="dh-opts pf-slab"><div class="dh-opt"><h3>How fast it goes down</h3><div class="dh-seg pf-seg" role="group" aria-label="Pace">${PACE_IDS.map((t) => `<button type="button" class="pf-btn" data-pace="${t}">${PACES[t].name}<small>${PACES[t].say}</small></button>`).join('')}</div></div><p class="dh-best"></p></div>
    <div class="pf-row dh-foot">${btn('title', 'Back')}${btn('go', 'Swallow', 'pink lg')}</div></section>`);
  const all = (s) => [...node.querySelectorAll(s)], cards = all('[data-who]'), best = node.querySelector('.dh-best'); let two = false, pace = 'gentle', pick = ['rabbit', 'cow'];
  function paint() {
    setText(node.querySelector('h1'), two ? 'Two players' : 'One player'); setOn(node, 'is-two', two); for (const b of all('[data-pace]')) { const on = b.dataset.pace === pace; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } setHidden(cards[1], !two); const top = app.save.best[pace]; setText(best, top ? `The best so far: ${top}` : 'Nobody has a score at this pace yet.');
    for (const p of [0, 1]) { const c = cards[p], A = ANIMALS[pick[p]]; setText(c.querySelector('header'), two ? `Player ${p + 1}` : 'Whose mouthful?'); setPic(c.querySelector('.dh-pic'), pick[p], p); setText(c.querySelector('h2'), friendName(pick[p])); const s = c.querySelector('small'), h = two ? `<span>${A.dish}</span>${howTo(p, true)}` : `<span>${A.animal}, chewing ${A.dish}</span>`; if (s._t !== h) { s._t = h; s.innerHTML = h; } }
  }
  function turn(p, d) { let i = ANIMAL_IDS.indexOf(pick[p]); const n = ANIMAL_IDS.length; do i = (i + d + n) % n; while (two && ANIMAL_IDS[i] === pick[1 - p]); pick[p] = ANIMAL_IDS[i]; paint(); }
  node.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.pace) pace = D.pace; else if (D.turn) { const [p, d] = D.turn.split(' '); turn(+p, +d); return; } else return; paint(); });
  const TURN = { KeyA: [0, -1], KeyD: [0, 1], ArrowLeft: [1, -1], ArrowRight: [1, 1] };
  return {
    node, back: 'title', primary: 'go', repaint: paint,
    enter(d) { const L = app.save.last; two = d && d.mode ? d.mode === 'two' : L.mode === 'two'; pace = PACES[L.pace] ? L.pace : 'gentle'; pick = [L.friend, L.friend2]; if (pick[0] === pick[1]) pick[1] = ANIMAL_IDS.find((a) => a !== pick[0]); paint(); },
    get choice() { return { mode: two ? 'two' : 'one', friends: two ? pick.slice() : [pick[0]], pace }; },
    /** the sideways keys turn each player's own friend */
    key(e) { const k = TURN[e.code]; if (!k) return false; if (!e.repeat) turn(two ? k[0] : 0, k[1]); return true; },
  };
}
