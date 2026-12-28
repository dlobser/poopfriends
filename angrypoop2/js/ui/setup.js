// Two players: who is who, which game, where, and whether player 2 is a person.
import { ANIMALS, ANIMAL_IDS, THEMES, THEME_IDS } from '../core/catalog.js';
import { el, btn, rgb, esc, setText, words, onCoarse, ICON } from './dom.js';
import { setPic, picTag, fillPics } from './art.js';

const CPU = [['A friend', 'the usual kind'], ['Clumsy', 'misses barns'], ['Decent', 'owns a ruler'], ['Horrible', 'never misses']];

export function createSetup(app, act) {
  const pick = { mode: 'turns', animals: ['rabbit', 'penguin'], cpu: 0, level: 0, theme: '' };       // kept while the page is open
  const side = (i) => `<article class="ap-side ap-p${i}" data-side="${i}"><header><b></b></header>
    <div class="ap-side-pic"><i class="ap-pic ap-face"></i><i class="ap-pic ap-poo"></i></div>
    <h2></h2><h3></h3><p></p>
    <div class="ap-grid">${ANIMAL_IDS.map((a) => `<button type="button" data-animal="${a}" aria-label="${ANIMALS[a].name}">${picTag('face.' + a)}</button>`).join('')}</div></article>`;
  const node = el(`<section class="ap-screen ap-setup">${side(0)}
    <div class="ap-middle"><header>${btn('title', ICON.left, 'round', 'aria-label="Back"')}<h1>Who is flinging?</h1></header>
      <div class="ap-seg ap-modes"><button type="button" data-mode="turns">Take Turns<small>same level, best score wins</small></button><button type="button" data-mode="wars">Poo Wars<small>fling it at each other</small></button></div>
      <div class="ap-opt" data-for="turns"><label>Which level?</label><div class="ap-picker"><button type="button" class="ap-round" data-step="-1" aria-label="Level before">${ICON.left}</button><div><b></b><small></small></div><button type="button" class="ap-round" data-step="1" aria-label="Next level">${ICON.right}</button></div></div>
      <div class="ap-opt" data-for="wars"><label>Where?</label><div class="ap-wheres">${['', ...THEME_IDS].map((t) => { const T = THEMES[t]; return `<button type="button" data-theme="${t}" style="${T ? `--s0:${rgb(T.sky[0])};--s1:${rgb(T.sky[1])};--dirt:${rgb(T.dirt)};--crust:${rgb(T.crust)}` : ''}"><i></i>${T ? esc(T.name.replace(/^The /, '')) : 'anywhere'}</button>`; }).join('')}</div></div>
      <div class="ap-opt" data-for="wars"><label>Player 2 is</label><div class="ap-seg ap-cpu">${CPU.map(([a, b], i) => `<button type="button" data-cpu="${i}">${a}<small>${b}</small></button>`).join('')}</div></div>
      <p class="ap-line ap-setup-note"></p>
      ${btn('go', 'Fling!', 'pink is-huge')}
    </div>${side(1)}</section>`);
  const sides = [...node.querySelectorAll('.ap-side')], P = node.querySelector('.ap-picker');
  function paint() {
    const wars = pick.mode === 'wars', L = app.levels || [];
    pick.level = Math.max(0, Math.min(L.length - 1, pick.level));
    sides.forEach((s, i) => {
      const id = pick.animals[i], a = ANIMALS[id], cpu = i === 1 && wars && pick.cpu > 0;
      setText(s.querySelector('header b'), cpu ? 'The computer' : `Player ${i + 1}`);
      setPic(s.querySelector('.ap-face'), 'face.' + id); setPic(s.querySelector('.ap-poo'), 'poo.' + id);
      setText(s.querySelector('h2'), a.name); setText(s.querySelector('h3'), `${a.animal}. ${a.title}`);
      setText(s.querySelector('p'), words(a.text));
      for (const b of s.querySelectorAll('[data-animal]')) b.classList.toggle('is-on', b.dataset.animal === id);
    });
    for (const b of node.querySelectorAll('[data-mode]')) b.classList.toggle('is-on', b.dataset.mode === pick.mode);
    for (const b of node.querySelectorAll('[data-theme]')) b.classList.toggle('is-on', b.dataset.theme === pick.theme);
    for (const b of node.querySelectorAll('[data-cpu]')) b.classList.toggle('is-on', +b.dataset.cpu === pick.cpu);
    for (const o of node.querySelectorAll('[data-for]')) o.hidden = o.dataset.for !== pick.mode;
    const l = L[pick.level];
    setText(P.querySelector('b'), l ? `${pick.level + 1}. ${l.name || 'Level'}` : 'No levels yet');
    setText(P.querySelector('small'), l ? (THEMES[l.theme] || {}).name || '' : '');
    setText(node.querySelector('.ap-setup-note'), wars ? 'Shoot in turns. Hits earn upgrades. First to win two rounds.' : 'The level brings its own shooters, the same for both. You are the team captains.');
  }
  node.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.animal) pick.animals[+b.closest('[data-side]').dataset.side] = d.animal;
    else if (d.mode) pick.mode = d.mode;
    else if (d.theme != null) pick.theme = d.theme;
    else if (d.cpu) pick.cpu = +d.cpu;
    else if (d.step) { const n = (app.levels || []).length || 1; pick.level = (pick.level + +d.step + n) % n; }
    else return;
    paint();
  });
  onCoarse(() => { if (!node.hidden) paint(); });
  return {
    node, primary: 'go', back: 'title',
    enter(data) { if (data && (data.mode === 'turns' || data.mode === 'wars')) pick.mode = data.mode; if (data && data.index >= 0) pick.level = data.index; fillPics(node); paint(); },
    /** what app.start wants */
    options() {
      const wars = pick.mode === 'wars', cpu = wars ? pick.cpu : 0;
      const players = [{ animal: pick.animals[0], name: cpu ? 'You' : 'Player 1', cpu: 0 }, { animal: pick.animals[1], name: cpu ? 'Computer' : 'Player 2', cpu }];
      return wars ? { mode: 'wars', players, ...(pick.theme ? { theme: pick.theme } : {}) } : { mode: 'turns', index: pick.level, players };
    },
  };
}
