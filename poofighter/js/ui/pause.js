import { el, menuOf } from './dom.js';

export function createPause(app, act, sound) {
  const node = el(`<section class="pf-screen pf-table veil pf-pause"><div class="pf-slab pf-card">
    <h1 class="pf-plate big">Potty break</h1><p>Nobody move. Especially not you.</p>
    <nav class="pf-menu">
      <button tabindex="-1" class="pf-btn lg pink" data-act="resume">Resume</button>
      <button tabindex="-1" class="pf-btn" data-act="keys">Keys</button>
      <button tabindex="-1" class="pf-btn" data-act="mute"><span data-sound></span></button>
      <button tabindex="-1" class="pf-btn" data-act="how">How to play</button>
      <button tabindex="-1" class="pf-btn" data-act="quit">Quit to title</button></nav></div></section>`);
  const menu = menuOf(node, act);
  return {
    node,
    enter(from) { if (from !== 'how' && from !== 'keys') menu.reset(); },
    input(e) {
      if (e.pause) { act('resume'); return; }
      if (e.ok) { menu.pick(); return; }
      if (e.up) { menu.move(-1); sound('tick'); }
      if (e.down) { menu.move(1); sound('tick'); }
    },
  };
}
