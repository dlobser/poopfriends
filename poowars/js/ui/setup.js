// Before a match: who, how long, how good the computer is, where. Everything is as it was last time: straight to Fight is one press.
import { ANIMAL_IDS, ANIMALS, CPUS, LANDS, LAND_IDS } from '../core/catalog.js';
import { el, btn, clamp, setText, setOn, setHidden, ICON } from './dom.js';
import { setPic, animalName } from './art.js';

const seg = (name, list) => `<div class="sw-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div>`;
const step = (what, body) => `<button type="button" class="pf-btn icon" data-turn="${what} -1" aria-label="The one before">${ICON.left}</button>${body}<button type="button" class="pf-btn icon" data-turn="${what} 1" aria-label="The next one">${ICON.right}</button>`;
const who = (p) => `<div class="sw-who pf-slab is-p${p}"><header class="pf-plate"></header><div class="sw-turn">${step(p, '<i class="sw-pic"></i>')}</div><h2></h2><small></small></div>`;
const KINDS = [['quick', 'Quick duel', 'One round. No cards.'], ['full', 'Full match', 'Best of three or five, with upgrade cards.']];

export function createSetup(app) {
  const node = el(`<section class="sw-screen sw-setup"><h1 class="pf-plate big"></h1>
    <div class="sw-whos">${who(0)}${who(1)}</div>
    <div class="sw-kinds">${KINDS.map(([k, a, b]) => `<button type="button" class="pf-item" data-kind="${k}"><b>${a}</b><span>${b}</span></button>`).join('')}</div>
    <div class="sw-opts pf-slab"><div class="sw-opt sw-cpu"><h3>The computer is...</h3>${seg('The computer', CPUS.slice(1).map((c, i) => `<button type="button" class="pf-btn" data-cpu="${i + 1}">${c.name}<small>${c.say}</small></button>`))}</div>
      <div class="sw-opt sw-wins"><h3>Rounds</h3>${seg('Rounds', [[2, 'Best of 3'], [3, 'Best of 5']].map(([v, a]) => `<button type="button" class="pf-btn" data-wins="${v}">${a}</button>`))}</div>
      <div class="sw-opt"><h3>Where</h3><div class="sw-land">${step('land', '<p><b></b><small></small></p>')}</div></div></div>
    <div class="pf-row sw-foot">${btn('title', 'Back')}${btn('go', 'Fight', 'pink lg')}</div></section>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)], cards = all('.sw-who'), places = ['', ...LAND_IDS];
  let two = true, quick = false, wins = 2, cpu = 1, land = '', pick = ['rabbit', 'penguin'];
  function paint() {
    setText(q('h1'), two ? 'Two players' : 'One player'); setOn(node, 'is-two', two); const on = (sel, f) => { for (const b of all(sel)) { const y = f(b.dataset); b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); } };
    on('[data-kind]', (d) => (d.kind === 'quick') === quick); on('[data-cpu]', (d) => +d.cpu === cpu); on('[data-wins]', (d) => +d.wins === wins); setHidden(q('.sw-cpu'), two); setHidden(q('.sw-wins'), quick);
    cards.forEach((c, p) => { setText(c.querySelector('header'), two ? `Player ${p + 1}` : p ? 'Computer' : 'You'); setPic(c.querySelector('.sw-pic'), 'face.' + pick[p]); setText(c.querySelector('h2'), animalName(pick[p])); setText(c.querySelector('small'), ANIMALS[pick[p]].text.replace(/Tap( anywhere)?:/, 'In the air:')); });
    setText(q('.sw-land b'), land ? LANDS[land].name : 'Surprise'); setText(q('.sw-land small'), land ? LANDS[land].say : 'somewhere new each time');
  }
  node.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
    if (D.kind) quick = D.kind === 'quick'; else if (D.cpu) cpu = +D.cpu; else if (D.wins) wins = +D.wins;
    else if (D.turn) { const [k, s] = D.turn.split(' '), d = +s; if (k === 'land') land = places[(places.indexOf(land) + d + places.length) % places.length]; else pick[k] = ANIMAL_IDS[(ANIMAL_IDS.indexOf(pick[k]) + d + ANIMAL_IDS.length) % ANIMAL_IDS.length]; } else return; paint();
  });
  return {
    node, back: 'title', primary: 'go',
    enter(d) {
      const L = app.save.last || {}; two = d && d.two !== undefined ? d.two : L.two !== false; quick = !!L.quick; wins = L.wins === 3 ? 3 : 2; cpu = clamp(L.cpu | 0 || 1, 1, 3); land = LANDS[L.land] ? L.land : '';
      const F = Array.isArray(L.f) ? L.f : []; pick = ['rabbit', 'penguin'].map((x, i) => (ANIMALS[F[i]] ? F[i] : x)); paint();
    },
    /** what to start, remembered for the next time */
    options() {
      app.save.last = { two, quick, wins, cpu, land, f: pick.slice() }; app.saveNow();
      return { wins: quick ? 1 : wins, cards: !quick, land: land || undefined, players: pick.map((animal, i) => ({ animal, name: two ? `Player ${i + 1}` : i ? 'Computer' : 'You', cpu: two || !i ? 0 : cpu })) };
    },
  };
}
