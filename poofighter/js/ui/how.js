import { MOVES, POO, POO_ORDER, FOODS } from '../core/catalog.js';
import { el, ART, cap, capText } from './dom.js';
import { moveStills } from '../look/stills.js';

const KEYROWS = [[['a', 'ability 1'], ['up', 'jump'], ['poop', 'POOP'], ['b', 'ability 2']], [['left', 'left'], ['down', 'down'], ['right', 'right']]];
const layout = (i) => `<div class="pf-slab pf-keys pf-p${i}"><h3 class="pf-plate pf-who">Player ${i + 1}</h3>
  ${KEYROWS.map((r) => `<div>${r.map(([b, what]) => `<span class="${b === 'poop' ? 'is-poop' : ''}">${cap(i, b)}<small>${what}</small></span>`).join('')}</div>`).join('')}</div>`;

// The pictures are clay (js/look/stills.js); only the arrows are drawn here.
const arrow = (d) => `<path d="${d}" stroke="#5c2666" stroke-width="7" transform="translate(0 2.5)"/><path d="${d}" stroke="#fabc34" stroke-width="7"/>`;
const ARROWS = { lob: arrow('M20 50L14 82M5 71L14 85L26 75'), squat: '', bomb: arrow('M164 80V28M152 42L164 26L176 42'), slam: arrow('M164 22V76M152 62L164 78L176 62') };
const HOW_KEYS = { lob: (i) => `hold ${cap(i, 'poop')}`, squat: (i) => `${cap(i, 'down')} + ${cap(i, 'poop')}`, bomb: (i) => cap(i, 'poop'), slam: (i) => `${cap(i, 'down')} + ${cap(i, 'poop')}` };
const WHERE = { lob: 'On the ground', squat: 'On the ground', bomb: 'In the air', slam: 'In the air' };

export function createHow(app, act, sound) {
  const node = el(`<section class="pf-screen pf-table veil pf-how">
    <h1 class="pf-plate big"></h1>
    <div class="pf-page">
      <ol class="pf-rules"><li class="pf-slab"><b>Eat</b> food to load up. No food, no poo.</li><li class="pf-slab"><b>Hit</b> them with fresh poo. Heads count double.</li><li class="pf-slab"><b>First</b> to the target wins. Nobody stays clean.</li></ol>
      <div class="pf-keyrow">${layout(0)}${layout(1)}</div>
      <div class="pf-moves">${Object.values(MOVES).map((m) => `<article class="pf-slab"><div class="pf-move-pic"><canvas data-move="${m.id}" width="360" height="223"></canvas><svg viewBox="0 0 200 124" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ARROWS[m.id]}</svg></div>
        <h3>${m.name}</h3><h4>${WHERE[m.id]}:<br>${HOW_KEYS[m.id](0)} <i>or</i> ${HOW_KEYS[m.id](1)}</h4><p>${m.text}</p></article>`).join('')}</div>
    </div>
    <div class="pf-page">
      <div class="pf-poos">${POO_ORDER.map((id) => `<article class="pf-slab" data-poo="${id}"><canvas class="pf-poo-pic" width="160" height="160"></canvas>
        <div><h3>${POO[id].name}</h3><p>${POO[id].blurb}</p><div class="pf-from">${FOODS.filter((f) => f.poo === id).map((f) => `<span><canvas width="80" height="80" data-food="${f.id}"></canvas>${f.name}</span>`).join('')}</div></div></article>`).join('')}
        <article class="pf-slab" data-poo=""><canvas class="pf-poo-pic" width="160" height="160" data-food="tp"></canvas><div><h3>Toilet Paper</h3><p>Not a snack. Wipes the slime off you so you can run again.</p></div></article></div>
      <p class="pf-tip"><b>Old poo is furniture.</b> Stand on it, hide behind it, slip on it. Buried alive? Mash every key you have.</p>
    </div>
    <nav class="pf-foot"><button tabindex="-1" class="pf-btn" data-go="back">${capText('Esc')} Back</button><button tabindex="-1" class="pf-btn yel" data-go="flip"></button></nav></section>`);
  const pages = [...node.querySelectorAll('.pf-page')], head = node.querySelector('h1');
  const flipBtn = node.querySelector('[data-go=flip]');
  let page = 0, stills = false;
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
      if (!stills) { stills = true; moveStills(Object.fromEntries([...node.querySelectorAll('[data-move]')].map((c) => [c.dataset.move, c]))); }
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
