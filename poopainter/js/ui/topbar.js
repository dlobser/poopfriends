// The cistern (the way back to the main page, wordmark and flush lever), the strip of buttons on the right, and the little status pills.
import { h, clamp, home } from './dom.js';
import { icon } from './icons.js';
import { leverArt } from './art.js';
import { wordmark } from './lettering.js';
import { tile } from './controls.js';

export function createTopbar(ui) {
  const { app } = ui, { store, bus, actions } = app;
  const mod = /Mac|iP(hone|ad|od)/.test(navigator.platform || '') ? '⌘' : 'Ctrl ';

  /* ── lever ── */
  const lever = h('button', { type: 'button', class: 'pp-lever', 'aria-label': 'Flush it all away', 'data-tip': 'Flush', 'data-blurb': 'Pull it. Everything goes.', 'data-key': 'Del', html: leverArt });
  const tank = h('div', { class: 'pf-slab pp-tank' }, home(), wordmark(), lever);
  const DOWN = 46;
  let pull = null, back = 0;
  const angle = (a) => lever.style.setProperty('--a', a.toFixed(1) + 'deg');
  function swing() { // down, hold a beat, spring back
    clearTimeout(back);
    lever.classList.remove('dragging'); lever.classList.add('down'); angle(DOWN);
    back = setTimeout(() => { lever.classList.remove('down'); angle(0); }, 620);
  }
  lever.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    try { lever.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    pull = { y: e.clientY, far: 0, done: false };
    lever.classList.add('dragging');
    ui.sfx('tick');
  });
  lever.addEventListener('pointermove', (e) => {
    if (!pull || pull.done) return;
    pull.far = Math.max(pull.far, e.clientY - pull.y);
    const a = clamp((e.clientY - pull.y) * 1.1, 0, DOWN + 4);
    angle(a);
    if (a >= DOWN) { pull.done = true; actions.run('flush'); }
  });
  const letGo = () => { lever.classList.remove('dragging'); if (pull && !pull.done) angle(0); };
  lever.addEventListener('pointerup', letGo);
  lever.addEventListener('pointercancel', () => { letGo(); pull = null; });
  lever.addEventListener('click', () => { // a tap counts as a pull; a half-hearted pull does not
    const p = pull; pull = null;
    if (p && (p.done || p.far > 10)) return;
    actions.run('flush');
  });
  bus.on('flush:start', () => { swing(); ui.over.closePops(); });
  bus.on('flush:end', () => ui.over.toast('Gone. Undo fishes it back out.'));

  /* ── strip ── */
  const run = (id) => () => { ui.sfx('click'); ui.over.closePops(); actions.run(id); };
  const T = {
    undo: tile('undo', 'Undo', run('undo'), { key: mod + 'Z', blurb: 'It never happened.' }),
    redo: tile('redo', 'Redo', run('redo'), { key: mod + 'Shift Z', blurb: 'It happened after all.' }),
    room: tile('room', 'Room and surface', () => { ui.sfx('click'); ui.openRooms(T.room); }, { blurb: 'Where you are doing this, and on what.' }),
    shake: tile('shake', 'Shake', run('shake'), { blurb: 'Rattle everything loose.', cls: 'wide-only' }),
    pause: tile('pause', 'Freeze time', run('pause'), { key: 'Space', blurb: 'Paint while nothing moves. Then let go.', cls: 'wide-only' }),
    record: tile('record', 'Record a video', run('record'), { blurb: 'For evidence.', cls: 'wide-only' }),
    save: tile('save', 'Save picture', run('save-png'), { key: mod + 'S', blurb: 'The picture stays alive. Open it here again and it moves.' }),
    gallery: tile('gallery', 'My masterpieces', run('gallery'), { cls: 'wide-only' }),
    menu: tile('menu', 'Everything else', () => { ui.sfx('click'); ui.openMenu(T.menu); }),
  };
  T.room.setAttribute('aria-haspopup', 'dialog'); T.menu.setAttribute('aria-haspopup', 'dialog');
  const strip = h('div', { class: 'pf-slab pp-strip', role: 'toolbar', 'aria-label': 'Painting' }, Object.values(T));

  /* ── pills: things that are going on right now ── */
  const clock = h('span', null, '0:00');
  const recPill = h('button', { type: 'button', class: 'pf-btn paper pp-pill rec', 'aria-label': 'Stop recording', onclick: run('record'), hidden: true }, h('i'), clock, h('b', null, 'Stop'));
  const icePill = h('button', { type: 'button', class: 'pf-btn sky pp-pill ice', onclick: run('pause'), hidden: true }, h('span', null, 'Time is frozen'), h('b', null, 'Thaw'));
  const pills = h('div', { class: 'pp-pills' }, recPill, icePill);
  let t0 = 0, timer = 0;
  const recording = (on) => {
    recPill.hidden = !on; T.record.setAttribute('aria-pressed', !!on);
    clearInterval(timer);
    if (on) {
      t0 = Date.now(); clock.textContent = '0:00';
      timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 250);
    }
  };
  const paused = (on) => {
    icePill.hidden = !on; T.pause.setAttribute('aria-pressed', !!on);
    T.pause.innerHTML = icon(on ? 'play' : 'pause');
    T.pause.dataset.tip = on ? 'Let time go' : 'Freeze time'; T.pause.setAttribute('aria-label', T.pause.dataset.tip);
  };
  store.on('recording', recording); store.on('paused', paused);
  const undoState = (u, r) => { T.undo.setAttribute('aria-disabled', !u); T.redo.setAttribute('aria-disabled', !r); };
  bus.on('undo:change', undoState);
  undoState(app.undo && app.undo.canUndo, app.undo && app.undo.canRedo);
  recording(store.state.recording); paused(store.state.paused);

  /* ── the way out of museum mode and hidden buttons ── */
  const out = tile('show-ui', 'Bring back the buttons', () => { ui.sfx('click'); store.set('museum', false); store.set('hideUi', false); }, { cls: 'pp-out', key: 'Esc' });
  ui.root.append(tank, strip, pills, out);
  return { tank, strip, T, swing };
}
