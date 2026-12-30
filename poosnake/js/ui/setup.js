// Before a run: who, how fast, how many shoes. Everything is as it was last time: straight to Play is one press.
import { ANIMAL_IDS, ANIMALS, PACES, PACE_IDS } from '../core/catalog.js';
import { el, btn, setText, setOn, setHidden, ICON } from './dom.js';
import { setFace, friendName } from './art.js';
import { howTo } from './hud.js';

const seg = (name, list) => `<div class="sn-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div>`;
const who = (p) => `<div class="sn-who pf-slab is-p${p}" data-who="${p}"><header class="pf-plate"></header><div class="sn-turn"><button type="button" class="pf-btn icon" data-turn="${p} -1" aria-label="The one before">${ICON.left}</button><i class="sn-pic"></i><button type="button" class="pf-btn icon" data-turn="${p} 1" aria-label="The next one">${ICON.right}</button></div><h2></h2><small></small></div>`;
const TITLE = { one: 'One player', two: 'Two players', cpu: 'Against the computer' };
export function createSetup(app) {
  const node = el(`<section class="sn-screen sn-setup"><h1 class="pf-plate big"></h1><div class="sn-whos">${who(0)}${who(1)}</div>
    <div class="sn-opts pf-slab"><div class="sn-opt"><h3>How fast?</h3>${seg('Pace', PACE_IDS.map((i) => `<button type="button" class="pf-btn" data-pace="${i}">${PACES[i].name}<small>${PACES[i].say}</small></button>`))}</div>
      <div class="sn-opt"><h3>Clean shoes</h3>${seg('Shoes', [['0', 'Three', 'two slips are free'], ['1', 'One shoe', 'the first slip is the last']].map(([v, a, b]) => `<button type="button" class="pf-btn" data-shoe="${v}">${a}<small>${b}</small></button>`))}</div><p class="sn-best"></p></div>
    <div class="pf-row sn-foot">${btn('title', 'Back')}${btn('go', 'Play', 'pink lg')}</div></section>`);
  const all = (s) => [...node.querySelectorAll(s)], cards = all('[data-who]'), bestLine = node.querySelector('.sn-best'); let mode = 'one', pace = 'easy', one = false, pick = ['rabbit', 'penguin'];
  const mark = (s, f) => { for (const b of all(s)) { const on = f(b.dataset); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
  function paint() {
    const two = mode === 'two', best = app.save.best[pace + (one ? '1' : '')]; setText(node.querySelector('h1'), TITLE[mode]); setOn(node, 'is-two', two); mark('[data-pace]', (d) => d.pace === pace); mark('[data-shoe]', (d) => (d.shoe === '1') === one); setHidden(cards[1], !two); setText(bestLine, mode === 'one' ? (best ? `Your best like this: ${best}` : 'No score like this yet.') : 'First to three rounds.');
    for (const p of [0, 1]) { const c = cards[p]; if (p && !two) continue; setText(c.querySelector('header'), two ? `Player ${p + 1}` : 'You are'); setFace(app, c.querySelector('.sn-pic'), pick[p]); setText(c.querySelector('h2'), friendName(pick[p])); const s = c.querySelector('small'), h = two ? howTo(p, true).join(' and ') : ANIMALS[pick[p]].animal; if (s._t !== h) { s._t = h; s.innerHTML = h; } }
  }
  function turn(p, d) { let i = ANIMAL_IDS.indexOf(pick[p]); const n = ANIMAL_IDS.length; do i = (i + d + n) % n; while (mode === 'two' && ANIMAL_IDS[i] === pick[1 - p]); pick[p] = ANIMAL_IDS[i]; paint(); }
  node.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.pace) pace = D.pace; else if (D.shoe) one = D.shoe === '1'; else if (D.turn) { const [p, d] = D.turn.split(' '); turn(+p, +d); return; } else return; paint(); });
  const TURN = { KeyA: [0, -1], KeyD: [0, 1], ArrowLeft: [1, -1], ArrowRight: [1, 1] };
  return {
    node, back: 'title', primary: 'go', repaint: paint,
    enter(d) { const L = app.save.last; mode = (d && d.mode) || L.mode; pace = L.pace; one = L.oneShoe; pick = [L.friend, L.friend2]; if (pick[0] === pick[1]) pick[1] = ANIMAL_IDS.find((a) => a !== pick[0]); paint(); },
    get choice() { return { mode, pace, oneShoe: one, friends: mode === 'two' ? pick.slice() : [pick[0]] }; },
    /** the sideways keys turn each player's own friend */
    key(e) { const k = TURN[e.code]; if (!k) return false; if (!e.repeat) turn(mode === 'two' ? k[0] : 0, k[1]); return true; },
  };
}
