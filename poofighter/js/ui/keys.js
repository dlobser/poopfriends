// The Keys screen: every player's keys, and changing them. The table itself (KEYS, saving, swapping) is in
// js/core/catalog.js. While it waits for a key it takes the whole keyboard, so nothing else hears that press.
import { KEYS, KEY_LABEL, bindKey, isFixedKey, keyOwner, resetKeys } from '../core/catalog.js';
import { el, cap } from './dom.js';

const ROWS = [['left', 'Left'], ['right', 'Right'], ['up', 'Jump'], ['down', 'Down'], ['poop', 'Poop'], ['a', 'First ability'], ['b', 'Second ability']];
const NAME = Object.fromEntries(ROWS);
const HELLO = 'Choose one, then press its new key.';

export function createKeys(app, act, sound, changed) {
  const node = el(`<section class="pf-screen pf-table veil pf-keyset">
    <h1 class="pf-plate big">Keys</h1>
    <div class="pf-binds">${[0, 1].map((i) => `<div class="pf-slab pf-bind pf-p${i}"><h3 class="pf-plate pf-who">Player ${i + 1}</h3>
      ${ROWS.map(([b, what]) => `<button tabindex="-1" class="pf-item" data-bind="${i} ${b}"><span>${what}</span>${cap(i, b)}</button>`).join('')}</div>`).join('')}</div>
    <p class="pf-keynote" aria-live="polite"></p>
    <p class="pf-keypad">Gamepads stay as they are: stick to move, A jump, X poop, B and Y abilities. In menus: stick or d-pad, A to choose, B to go back.</p>
    <nav class="pf-foot"><button tabindex="-1" class="pf-btn" data-go="reset">Back to the usual keys</button><button tabindex="-1" class="pf-btn mint" data-go="back">Done</button></nav></section>`);
  const binds = [...node.querySelectorAll('[data-bind]')], foot = [...node.querySelectorAll('[data-go]')], note = node.querySelector('.pf-keynote');
  const LAST = ROWS.length;          // the row under the keys: reset and done
  let col = 0, row = 0, wait = null; // wait: { i, b } while a key is being asked for

  const at = () => (row === LAST ? foot[col] : binds[col * LAST + row]);
  function paint(text) {
    if (text != null) note.textContent = text;
    changed();
    for (const n of [...binds, ...foot]) n.classList.toggle('is-on', n === at());
    for (const n of binds) {
      const on = !!wait && n.dataset.bind === `${wait.i} ${wait.b}`;
      n.classList.toggle('is-listening', on);
      if (on) n.lastElementChild.textContent = 'press a key';
    }
  }
  function pick(n) {
    if (n.dataset.go === 'back') { wait = null; act('back'); return; }
    if (n.dataset.go === 'reset') { wait = null; resetKeys(); sound('pop'); paint('Back to the usual keys.'); return; }
    const [i, b] = n.dataset.bind.split(' ');
    wait = { i: Number(i), b };
    sound('tick');
    paint(`Press the new key for player ${wait.i + 1}'s ${NAME[b]}. Esc leaves it as it was.`);
  }
  function take(code) {
    const { i, b } = wait;
    if (code === 'Escape') { wait = null; paint(HELLO); return; }
    if (isFixedKey(code)) { paint(`${KEY_LABEL(code) || 'That key'} is kept for the game itself. Press another, or Esc.`); return; }
    wait = null;
    const o = keyOwner(code);
    if (o && o.i === i && o.b === b) { paint(HELLO); return; }
    const had = bindKey(i, b, code);
    sound('plop');
    paint(`Player ${i + 1}'s ${NAME[b]} is now ${KEY_LABEL(code)}.${had ? ` Player ${had.i + 1}'s ${NAME[had.b]} is now ${KEY_LABEL(KEYS[had.i][had.b])}.` : ''}`);
  }
  // before input.js and the menus: the key pressed here must not also move the cursor or start a match
  window.addEventListener('keydown', (e) => {
    if (!wait || node.hidden) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) take(e.code);
  }, true);

  const move = (c, r) => { col = c; row = r; sound('tick'); paint(); };
  [...binds, ...foot].forEach((n) => {
    n.addEventListener('pointerenter', () => { if (wait) return; const k = binds.indexOf(n); if (k < 0) { col = foot.indexOf(n); row = LAST; } else { col = Math.floor(k / LAST); row = k % LAST; } paint(); });
    n.addEventListener('click', () => { const k = binds.indexOf(n); if (k < 0) { col = foot.indexOf(n); row = LAST; } else { col = Math.floor(k / LAST); row = k % LAST; } pick(n); });
  });
  return {
    node,
    enter() { wait = null; col = row = 0; paint(HELLO); },
    input(e) {
      if (wait) { if (e.back) { wait = null; paint(HELLO); } return; }   // only a pad gets here
      if (e.back) act('back');
      else if (e.ok) pick(at());
      else if (e.left || e.right) move(1 - col, row);
      else if (e.up) move(col, (row + LAST) % (LAST + 1));
      else if (e.down) move(col, (row + 1) % (LAST + 1));
    },
  };
}
