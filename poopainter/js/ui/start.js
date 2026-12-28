// The start card: a closed toilet lid. Lift it and paint.
import { h, prefs, reducedMotion, home } from './dom.js';
import { wordmark } from './lettering.js';
import { flyArt } from './art.js';

export function createStart(ui) {
  const force = new URLSearchParams(location.search).has('start');
  const state = { open: false, begin() {} };
  if (prefs.get('seen', false) && !force) return state;
  const lines = ui.app.catalog.TAGLINES;
  const go = h('button', { type: 'button', class: 'pf-btn pink lg pp-go', onclick: () => state.begin() }, 'Lift the lid');
  const lid = h('div', { class: 'pf-slab pp-lid' }, h('span', { class: 'shine' }), wordmark('big'), h('p', null, lines[Math.floor(Math.random() * lines.length)]), go,
    h('span', { class: 'fly f1', html: flyArt }), h('span', { class: 'fly f2', html: flyArt }));
  const el = h('div', { class: 'pf-table pp-start', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Poopainter' }, home(), h('div', { class: 'pf-slab pp-seatback' }, h('i'), h('i'), lid));
  ui.root.append(el);
  state.open = true;
  go.focus({ preventScroll: true });
  state.begin = () => {
    if (!state.open) return;
    state.open = false;
    prefs.set('seen', true);
    if (ui.app.audio.unlock) ui.app.audio.unlock();
    ui.sfx('toot');
    go.blur();
    el.classList.add('lift');
    setTimeout(() => el.remove(), reducedMotion() ? 200 : 900);
  };
  return state;
}
