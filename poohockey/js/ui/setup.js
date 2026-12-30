// Before a match: who, against what, on which table, to how many. Everything is as it was last time: straight to Play is one press.
import { ANIMAL_IDS, ANIMALS, TABLES, TABLE_IDS, GOALS, CPUS } from '../core/catalog.js';
import { el, btn, num, clamp, setText, setOn, setHidden, ICON } from './dom.js';
import { setPic, friendName } from './art.js';
import { howTo } from './hud.js';

const seg = (name, list) => `<div class="ch-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div>`;
const who = (p) => `<div class="ch-who pf-slab is-p${p}" data-who="${p}"><header class="pf-plate"></header><div class="ch-turn"><button type="button" class="pf-btn icon" data-turn="${p} -1" aria-label="The one before">${ICON.left}</button><i class="ch-pic"></i><button type="button" class="pf-btn icon" data-turn="${p} 1" aria-label="The next one">${ICON.right}</button></div><h2></h2><small></small></div>`;

export function createSetup(app) {
  const node = el(`<section class="ch-screen ch-setup"><h1 class="pf-plate big"></h1><div class="ch-whos">${who(0)}${who(1)}</div>
    <div class="ch-opts pf-slab"><div class="ch-opt ch-cpu"><h3>The computer is...</h3>${seg('The computer', [1, 2, 3].map((i) => `<button type="button" class="pf-btn" data-cpu="${i}">${CPUS[i].name}<small>${CPUS[i].say}</small></button>`))}</div>
      <div class="ch-opt"><h3>The table</h3>${seg('The table', TABLE_IDS.map((t) => `<button type="button" class="pf-btn" data-table="${t}">${TABLES[t].name}<small>${TABLES[t].say}</small></button>`))}</div>
      <div class="ch-opt"><h3>First to...</h3>${seg('Goals to win', GOALS.map((n) => `<button type="button" class="pf-btn" data-goals="${n}">${n}</button>`))}</div></div>
    <div class="pf-row ch-foot">${btn('title', 'Back')}${btn('go', 'Play', 'pink lg')}</div></section>`);
  const all = (s) => [...node.querySelectorAll(s)], cards = all('[data-who]'); let two = false, table = 'messy', goals = 7, cpu = 1, pick = ['rabbit', 'penguin'];
  const mark = (s, f) => { for (const b of all(s)) { const on = f(b.dataset); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
  function paint() {
    setText(node.querySelector('h1'), two ? 'Two players' : 'One player'); setOn(node, 'is-two', two); mark('[data-cpu]', (d) => +d.cpu === cpu); mark('[data-table]', (d) => d.table === table); mark('[data-goals]', (d) => +d.goals === goals); setHidden(node.querySelector('.ch-cpu'), two); setHidden(cards[1], !two);
    for (const p of [0, 1]) { const c = cards[p]; setText(c.querySelector('header'), two ? `Player ${p + 1}` : 'You are'); setPic(c.querySelector('.ch-pic'), pick[p], p); setText(c.querySelector('h2'), friendName(pick[p])); const s = c.querySelector('small'), h = two ? howTo(p, true) : ANIMALS[pick[p]].animal; if (s._t !== h) { s._t = h; s.innerHTML = h; } }
  }
  function turn(p, d) { let i = ANIMAL_IDS.indexOf(pick[p]); const n = ANIMAL_IDS.length; do i = (i + d + n) % n; while (two && ANIMAL_IDS[i] === pick[1 - p]); pick[p] = ANIMAL_IDS[i]; paint(); }
  node.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.cpu) cpu = +D.cpu; else if (D.table) table = D.table; else if (D.goals) goals = +D.goals; else if (D.turn) { const [p, d] = D.turn.split(' '); turn(+p, +d); return; } else return; paint(); });
  const TURN = { KeyA: [0, -1], KeyD: [0, 1], ArrowLeft: [1, -1], ArrowRight: [1, 1] };
  return {
    node, back: 'title', primary: 'go', repaint: paint,
    enter(d) { const L = app.save.last; two = d && d.mode ? d.mode === 'two' : L.mode === 'two'; table = TABLES[L.table] ? L.table : 'messy'; goals = GOALS.includes(L.goals) ? L.goals : 7; cpu = clamp(num(L.cpu, 1) | 0, 1, 3); pick = [L.friend, L.friend2]; if (pick[0] === pick[1]) pick[1] = ANIMAL_IDS.find((a) => a !== pick[0]); paint(); },
    get choice() { return { mode: two ? 'two' : 'one', friends: two ? pick.slice() : [pick[0]], cpu, table, goals }; },
    /** the sideways keys turn each player's own friend */
    key(e) { const k = TURN[e.code]; if (!k) return false; if (!e.repeat) turn(two ? k[0] : 0, k[1]); return true; },
  };
}
