import { MOVES, POO, POO_ORDER, FOODS } from '../core/catalog.js';
import { el, ART, cap, capText } from './dom.js';

const KEYROWS = [[['a', 'ability 1'], ['up', 'jump'], ['poop', 'POOP'], ['b', 'ability 2']], [['left', 'left'], ['down', 'down'], ['right', 'right']]];
const layout = (i) => `<div class="pf-keys pf-p${i}"><h3>Player ${i + 1}</h3>
  ${KEYROWS.map((r) => `<div>${r.map(([b, what]) => `<span class="${b === 'poop' ? 'is-poop' : ''}">${cap(i, b)}<small>${what}</small></span>`).join('')}</div>`).join('')}</div>`;

// A round fellow with a visible bum (the two cheeks are at the origin's left), and what comes out of it.
const body = (x, y, rot, legs) => `<g transform="translate(${x} ${y}) rotate(${rot})">${legs}
  <ellipse rx="25" ry="20" fill="#f3d3a8" stroke="#4a2a13" stroke-width="4"/>
  <circle cx="-20" cy="-6" r="10" fill="#ffb9a8" stroke="#4a2a13" stroke-width="3"/><circle cx="-20" cy="8" r="10" fill="#ffb9a8" stroke="#4a2a13" stroke-width="3"/>
  <circle cx="22" cy="-14" r="15" fill="#f3d3a8" stroke="#4a2a13" stroke-width="4"/>
  <circle cx="25" cy="-17" r="3" fill="#4a2a13"/><path d="M24 -8q5 -3 8 0" stroke="#4a2a13" stroke-width="3" fill="none"/></g>`;
const leg = (d) => `<path d="${d}" stroke="#4a2a13" stroke-width="7" stroke-linecap="round" fill="none"/>`;
const bits = (list) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#7a4a22" stroke="#4a2a13" stroke-width="2.500"/>`).join('');
const arrow = (d) => `<path d="${d}" stroke="#e0a51e" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const GROUND = '<path d="M4 112H196" stroke="#4a2a13" stroke-width="5" stroke-linecap="round"/>';
const PICS = {
  lob: GROUND + body(142, 74, 28, leg('M-4 16L-22 32M10 14L4 40')) + bits([[104, 42, 7], [82, 26, 7], [58, 24, 7], [36, 38, 7]]) + arrow('M24 58L16 84M8 74L16 86L27 78'),
  squat: GROUND + body(104, 72, -16, leg('M6 16L26 22L16 38M-6 16L4 38')) + bits([[72, 104, 9], [56, 104, 9], [64, 92, 9]]),
  bomb: body(104, 40, -30, leg('M4 16L20 34M-8 18L-2 38')) + bits([[80, 74, 7], [79, 92, 7], [81, 110, 7]]) + arrow('M160 74V22M148 36L160 20L172 36'),
  slam: `<g transform="translate(96 98)"><circle r="19" fill="#9cc7ff" stroke="#4a2a13" stroke-width="4"/><path d="M-11 -2l7 6m0-6l-7 6M4 -2l7 6m0-6l-7 6" stroke="#4a2a13" stroke-width="3"/></g>`
    + body(96, 40, -90, leg('M10 12L30 24M10 -12L30 -26')) + arrow('M164 22V76M152 62L164 78L176 62'),
};
const HOW_KEYS = { lob: (i) => `hold ${cap(i, 'poop')}`, squat: (i) => `${cap(i, 'down')} + ${cap(i, 'poop')}`, bomb: (i) => cap(i, 'poop'), slam: (i) => `${cap(i, 'down')} + ${cap(i, 'poop')}` };
const WHERE = { lob: 'On the ground', squat: 'On the ground', bomb: 'In the air', slam: 'In the air' };

export function createHow(app, act, sound) {
  const node = el(`<section class="pf-screen pf-wall pf-how">
    <h1></h1>
    <div class="pf-page">
      <ol class="pf-rules"><li><b>Eat</b> food to load up. No food, no poo.</li><li><b>Hit</b> them with fresh poo. Heads count double.</li><li><b>First</b> to the target wins. Nobody stays clean.</li></ol>
      <div class="pf-keyrow">${layout(0)}${layout(1)}</div>
      <div class="pf-moves">${Object.values(MOVES).map((m) => `<article><svg viewBox="0 0 200 124" aria-hidden="true">${PICS[m.id]}</svg>
        <h3>${m.name}</h3><h4>${WHERE[m.id]}:<br>${HOW_KEYS[m.id](0)} <i>or</i> ${HOW_KEYS[m.id](1)}</h4><p>${m.text}</p></article>`).join('')}</div>
    </div>
    <div class="pf-page">
      <div class="pf-poos">${POO_ORDER.map((id) => `<article data-poo="${id}"><canvas class="pf-poo-pic" width="160" height="160"></canvas>
        <div><h3>${POO[id].name}</h3><p>${POO[id].blurb}</p><div class="pf-from">${FOODS.filter((f) => f.poo === id).map((f) => `<span><canvas width="80" height="80" data-food="${f.id}"></canvas>${f.name}</span>`).join('')}</div></div></article>`).join('')}
        <article data-poo=""><canvas class="pf-poo-pic" width="160" height="160" data-food="tp"></canvas><div><h3>Toilet Paper</h3><p>Not a snack. Wipes the slime off you so you can run again.</p></div></article></div>
      <p class="pf-tip"><b>Old poo is furniture.</b> Stand on it, hide behind it, slip on it. Buried alive? Mash every key you have.</p>
    </div>
    <nav class="pf-foot"><button tabindex="-1" data-go="back">${capText('Esc')} Back</button><button tabindex="-1" data-go="flip"></button></nav></section>`);
  const pages = [...node.querySelectorAll('.pf-page')], head = node.querySelector('h1');
  const flipBtn = node.querySelector('[data-go=flip]');
  let page = 0;
  function show(k) {
    page = k;
    pages.forEach((p, n) => { p.hidden = n !== k; });
    head.textContent = k ? 'You are what you eat' : 'How to poo';
    flipBtn.innerHTML = k ? `${cap(0, 'left')}${cap(1, 'left')} Keys and moves` : `${cap(0, 'right')}${cap(1, 'right')} What comes out`;
  }
  const flip = () => { sound('tick'); show(1 - page); };
  node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b) (b.dataset.go === 'flip' ? flip : () => act('back'))();
  });
  return {
    node,
    enter() {
      show(0);
      for (const a of node.querySelectorAll('[data-poo]')) {
        const first = FOODS.find((f) => f.poo && f.poo === a.dataset.poo);
        if (first) ART.poo(a.querySelector('.pf-poo-pic'), a.dataset.poo, first.color);
      }
      for (const c of node.querySelectorAll('[data-food]')) ART.food(c, c.dataset.food);
    },
    input(e) {
      if (e.back) act('back');
      else if (e.left || e.right) flip();
      else if (e.ok) { if (page) act('back'); else flip(); }
    },
  };
}
