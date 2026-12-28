import { CAST, TAGLINES, spareKeys } from '../core/catalog.js';
import { el, ART, cap, capText, capSpare } from './dom.js';
import { createLogo } from './logo.js';

const any = (list) => list[Math.floor(Math.random() * list.length)];

export function createTitle(app, act) {
  const touch = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
  const node = el(`<section class="pf-screen pf-shade pf-front">
    <canvas class="pf-front-who" width="440" height="440"></canvas>
    <canvas class="pf-front-who pf-right" width="440" height="440"></canvas>
    <div class="pf-logo-slot"></div>
    <div class="pf-tagwrap"><p class="pf-plate yel pf-tagline"></p></div>
    <div class="pf-start"><button tabindex="-1" class="pf-btn lg pink">${touch ? 'Tap to start' : 'Press any key'}</button></div>
    <p class="pf-front-hint">${touch
    ? 'This one needs a keyboard or two gamepads. You can still have a look around.'
    : `Two players, one keyboard: ${cap(0, 'up')}${cap(0, 'left')}${cap(0, 'down')}${cap(0, 'right')} against ${cap(1, 'up')}${cap(1, 'left')}${cap(1, 'down')}${cap(1, 'right')}`}</p>
    <nav class="pf-links">
      <button tabindex="-1" class="pf-btn" data-go="how">${capText('H')} How to play</button>
      <button tabindex="-1" class="pf-btn" data-go="keys">${capSpare('keys')} Keys</button>
      <button tabindex="-1" class="pf-btn sm" data-go="mute">${capText('0')} <span data-sound></span></button>
    </nav></section>`);
  // the way back to the main page. It keeps its own clicks and its own Enter to itself; it must not take the focus either,
  // or the next key press would be its and not the game's
  if (window.pfClay) {
    const home = window.pfClay.home();
    home.addEventListener('mousedown', (e) => e.preventDefault());
    node.prepend(home);
  }
  node.querySelector('.pf-logo-slot').append(createLogo());
  const who = node.querySelectorAll('.pf-front-who');
  const line = node.querySelector('.pf-tagline');
  node.querySelector('.pf-links').addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('[data-go]');
    if (b) act(b.dataset.go);
  });
  node.addEventListener('click', () => act('select'));

  let pair = [CAST[0], CAST[1]];
  // backs to the middle: the logo is what they are aiming at
  const paint = () => pair.forEach((c, i) => ART.portrait(who[i], c.id, { pose: 'strain', facing: i ? 1 : -1, bg: false }));

  return {
    node,
    paint,
    enter() {
      line.textContent = any(TAGLINES);
      const a = any(CAST);
      pair = [a, any(CAST.filter((c) => c !== a))];
      paint();
    },
    input(e) {
      if (e.keys.has('KeyH')) act('how');
      else if (e.keys.has(spareKeys('keys')[0])) act('keys');
      else if (e.any && !e.keys.has('Digit0') && !e.keys.has('Escape')) act('select');
    },
  };
}
