// Before a run: who, how fast, and with one player whether the computer sits on the right. Everything is as it was last time: straight to Play is one press.
import { ANIMAL_IDS, ANIMALS, PACES, PACE_IDS } from '../core/catalog.js';
import { el, btn, setText, setOn, setHidden, ICON } from './dom.js';
import { setFace, friendName } from './art.js';
import { howTo } from './hud.js';

export const keyOf = (mode, pace, pal) => pace + (mode === 'two' ? '2' : pal ? 'c' : '');
const seg = (name, list) => `<div class="bp-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div>`;
const who = (p) => `<div class="bp-who pf-slab is-p${p}" data-who="${p}"><header class="pf-plate"></header><div class="bp-turn"><button type="button" class="pf-btn icon" data-turn="${p} -1" aria-label="The one before">${ICON.left}</button><i class="bp-pic"></i><button type="button" class="pf-btn icon" data-turn="${p} 1" aria-label="The next one">${ICON.right}</button></div><h2></h2><small></small></div>`;
const TITLE = { one: 'One player', two: 'Two players' };
export function createSetup(app) {
  const node = el(`<section class="bp-screen bp-setup"><h1 class="pf-plate big"></h1><div class="bp-whos">${who(0)}${who(1)}</div>
    <div class="bp-opts pf-slab"><div class="bp-opt"><h3>How fast?</h3>${seg('Pace', PACE_IDS.map((i) => `<button type="button" class="pf-btn" data-pace="${i}">${PACES[i].name}<small>${PACES[i].say}</small></button>`))}</div>
      <div class="bp-opt" data-pals><h3>On the right</h3>${seg('On the right', [['0', 'Nobody', 'all yours'], ['1', 'The computer', 'a helping behind']].map(([v, a, b]) => `<button type="button" class="pf-btn" data-pal="${v}">${a}<small>${b}</small></button>`))}</div><p class="bp-best"></p></div>
    <div class="pf-row bp-foot">${btn('title', 'Back')}${btn('go', 'Play', 'pink lg')}</div></section>`);
  const all = (s) => [...node.querySelectorAll(s)], cards = all('[data-who]'), bestLine = node.querySelector('.bp-best'), pals = node.querySelector('[data-pals]'); let mode = 'one', pace = 'regular', pal = false, pick = ['rabbit', 'penguin'];
  const mark = (s, f) => { for (const b of all(s)) { const on = f(b.dataset); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
  function paint() {
    const two = mode === 'two', best = app.save.best[keyOf(mode, pace, pal)]; setText(node.querySelector('h1'), TITLE[mode]); setOn(node, 'is-two', two); mark('[data-pace]', (d) => d.pace === pace); mark('[data-pal]', (d) => (d.pal === '1') === pal); setHidden(pals, two); setHidden(cards[1], !two); setText(bestLine, best ? `${two || pal ? 'Best together' : 'Your best'} like this: ${best}` : two ? 'The toilets are shared. The points are not.' : 'No score like this yet.');
    for (const p of [0, 1]) { const c = cards[p]; if (p && !two) continue; setText(c.querySelector('header'), two ? `Player ${p + 1}` : 'You are'); setFace(app, c.querySelector('.bp-pic'), pick[p]); setText(c.querySelector('h2'), friendName(pick[p])); const s = c.querySelector('small'), h = two ? `Aim: ${howTo(p, true)[0]}` : ANIMALS[pick[p]].animal; if (s._t !== h) { s._t = h; s.innerHTML = h; } }
  }
  function turn(p, d) { let i = ANIMAL_IDS.indexOf(pick[p]); const n = ANIMAL_IDS.length; do i = (i + d + n) % n; while (mode === 'two' && ANIMAL_IDS[i] === pick[1 - p]); pick[p] = ANIMAL_IDS[i]; paint(); }
  node.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.pace) pace = D.pace; else if (D.pal) pal = D.pal === '1'; else if (D.turn) { const [p, d] = D.turn.split(' '); turn(+p, +d); return; } else return; paint(); });
  const TURN = { KeyA: [0, -1], KeyD: [0, 1], ArrowLeft: [1, -1], ArrowRight: [1, 1] };
  return {
    node, back: 'title', primary: 'go', repaint: paint,
    enter(d) { const L = app.save.last; mode = (d && d.mode) || L.mode; pace = L.pace; pal = L.pal; pick = [L.friend, L.friend2]; if (pick[0] === pick[1]) pick[1] = ANIMAL_IDS.find((a) => a !== pick[0]); paint(); },
    get choice() { return { mode, pace, pal: mode === 'one' && pal, friends: mode === 'two' ? pick.slice() : [pick[0]] }; },
    /** the sideways keys turn each player's own friend */
    key(e) { const k = TURN[e.code]; if (!k) return false; if (!e.repeat) turn(mode === 'two' ? k[0] : 0, k[1]); return true; },
  };
}
