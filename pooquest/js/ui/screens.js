// The whole screens: loading, title, pause, how to play, settings.
import { HERO, KEYS, CREW_IDS } from '../core/catalog.js';
import { el, num, clamp01, btn, cap, keyName, coarse, padOn, padTwo, padName, onCoarse, ICON } from './dom.js';
import { pic, fillPics, setPic } from './pics.js';

const NAME = 'Poop Quest', FULL = btn('full', ICON.full, 'icon sky pq-full', 'aria-label="Full screen" hidden');

export function createLoading() {
  const node = el(`<section class="pq-screen pq-loading pf-table"><h1 class="pf-title yel">${NAME}</h1><div class="pq-load"><i></i></div><p>Rolling out the clay</p></section>`), bar = node.querySelector('i'), line = node.querySelector('p');
  return { node, progress(f, label) { bar.style.transform = `translateX(${(clamp01(f) - 1) * 100}%)`; if (label) line.textContent = label; } };
}

export function createTitle(app) {
  const node = el(`<section class="pq-screen pq-title pf-table"><h1 class="pf-title yel">${NAME}</h1><div class="pq-title-pic">${pic('')}</div>
    <p class="pq-seen" hidden>You got everybody home.</p><div class="pq-title-go">${btn('carry', 'Carry on', 'pink lg')}${btn('new', 'New game', 'pink lg')}<div class="pf-row">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>${FULL}</section>`);
  if (window.pfClay && window.pfClay.home) node.prepend(window.pfClay.home());          // the way back to the main page: the kit's own, here and nowhere else
  const carry = node.querySelector('[data-act=carry]'), fresh = node.querySelector('[data-act=new]'), face = node.querySelector('.pq-pic');
  return {
    node, get primary() { return carry.hidden ? 'new' : 'carry'; },
    enter() { const s = !!(app.hasSave && app.hasSave()); carry.hidden = !s; fresh.classList.toggle('pink', !s); fresh.classList.toggle('lg', !s); node.querySelector('.pq-seen').hidden = !(s && app.save && app.save.game && app.save.game.done); setPic(face, 'face.' + HERO.figure); },
  };
}

import { progress } from './cards.js';
export function createPause(app) {
  const node = el(`<section class="pq-screen pq-pause pf-table veil"><div class="pq-card pf-slab"><h1 class="pf-plate big">Hold it!</h1><p class="pq-next"></p>${btn('resume', 'Resume', 'pink lg')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}<p>The ovens go on baking, even with the game closed.</p></div>${FULL}</section>`), next = node.querySelector('.pq-next');
  return { node, primary: 'resume', back: 'resume', enter() { const f = progress(app.game); next.innerHTML = `<b>${f.n} of ${f.of} friends found.</b> ${f.hint}`; } };
}

const by = (finger, pad, keys) => (coarse() ? finger : padOn() ? pad : keys);
const b = (n) => cap(padName(n)), k = (a) => cap(keyName(KEYS[a][0])), walk = () => ['up', 'left', 'down', 'right'].map(k).join('');
/** [picture, heading, words] */
const HOW = () => [
  ['oven', 'Bake', `The ovens at home never stop, even with the game closed. ${padOn() ? `In the kitchen, the d-pad chooses and ${b('a')} presses.${padTwo() ? '' : ` ${b('select')} lets you walk.`}` : 'Tap one to hurry it.'}`],
  ['belly', 'Eat', 'Food fills your gut. You walk on it and you shoot with it. Beans make gas: animals keep out. Cheese makes bricks: they break rocks.'],
  ['p.plop', 'Poop', `${by('Drag anywhere to walk.', padTwo() ? 'The stick walks.' : 'The stick or the d-pad walks.', `${walk()} to walk.`)} It comes out of the back, so turn round first. ${by('Then the big button.', `${b('a')} lets go, ${b('lb')} ${b('rb')} change kind.`, `${k('poop')} lets go, ${k('next')} picks another kind.`)}`],
  ['u.garden', 'Grow', 'Poop on the soil by the farmhouse and food grows. Different poop, different plant.'],
  ['apple', 'Shake a tree', 'Run into a tree and apples fall out. Walk over them to eat them.'],
  ['f.eggroll', 'Bring things home', 'Eggs and milk make better food. Corn buys better ovens. Get knocked out and your basket is lost.'],
  ['tuft.cow', 'Dress up', `Hair and feathers make a suit. Dressed as a cow, cows leave you alone. ${by('Tap it in your pack', padTwo() ? `On the d-pad, left and right choose in your backpack and ${cap('\u25B2')}` : `${b('select')} opens your backpack, and again goes to the next thing. ${b('a')}`, `${cap(1)} to ${cap(KEYS.pack.length)}`)} ${padOn() && !coarse() ? 'uses it: a suit goes on, a snack is eaten.' : 'to put it on. Snacks work the same way.'}`],
  ['bus', 'Find your friends', `Your road trip came to rest on a farm. All ${CREW_IDS.length} of your friends are out there, dressed as animals. The bus always knows what to do next, and with enough gas it flies.${by('', ` ${b('b')} jumps, ${b('x')} uses the bus and outhouses, ${b('start')} pauses.`, ` ${k('jump')} to jump.`)}`],
];
export function createHow() {
  const node = el(`<section class="pq-screen pq-how"><h1 class="pf-plate big">How to play</h1><div class="pq-pads"></div>${btn('back', 'Got it', 'pink')}</section>`), pads = node.querySelector('.pq-pads');
  const self = { node, primary: 'back', back: 'back', enter() { pads.innerHTML = HOW().map(([p, h, t]) => `<article class="pf-slab">${pic(p)}<div><h3>${h}</h3><p>${t}</p></div></article>`).join(''); fillPics(pads); } };
  onCoarse(() => { if (!node.hidden) self.enter(); }); return self;
}

export function createSettings(app) {
  const row = (id, name) => `<div class="pf-field"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon sm" data-vol="${id} -1" aria-label="${name} down">${ICON.minus}</button><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${id}" aria-label="${name}"><button type="button" class="pf-btn icon sm" data-vol="${id} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="pq-screen pq-settings"><div class="pq-card pf-slab"><h1 class="pf-plate big">Settings</h1>${row('music', 'Music')}${row('fx', 'Effects')}
    <div class="pf-field"><b class="pf-label">Picture</b><div class="pf-seg">${['Quick', 'Nice', 'Glorious'].map((n, i) => `<button type="button" class="pf-btn" data-q="${i}">${n}</button>`).join('')}</div></div>${btn('save', 'Copy or load your save')}${btn('back', 'Done', 'pink')}</div></section>`);
  const vol = (id) => num(((app.save || {}).vol || {})[id], 0.7);
  function paint() {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.parentNode.querySelector('output').textContent = v || 'off'; }
    for (const b of node.querySelectorAll('[data-q]')) b.classList.toggle('on', +b.dataset.q === num((app.save || {}).quality, 1));
  }
  const set = (id, v) => { if (app.setVolume) app.setVolume(id, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const id = e.target.dataset.range; if (id) set(id, e.target.value / 10); }); node.addEventListener('change', (e) => e.target.blur());
  node.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vol]'), q = e.target.closest('[data-q]'); if (v) { const [id, d] = v.dataset.vol.split(' '); set(id, Math.round(vol(id) * 10 + +d) / 10); } if (q && app.setQuality) { app.setQuality(+q.dataset.q); paint(); }
  });
  return { node, primary: 'back', back: 'back', enter: paint };
}
