// Pop-ups: everything else, who did it, where, and starting over.
import { h, css, home } from './dom.js';
import { icon } from './icons.js';
import { animalArt, roomArt } from './art.js';
import { slider } from './controls.js';
import { createPicker } from './picker.js';

export function createMenus(ui) {
  const { app, brush, over } = ui, { store, actions, catalog } = app;

  /** A slider the controller's mark can work (left and right): the site's own, instead of the rubber ball. */
  function plainSlider(o) {
    const words = h('span', { class: 'pp-say' }), r = h('input', { type: 'range', class: 'pf-slider', min: '0', max: '100', 'aria-label': o.label, oninput: () => o.set(r.value / 100) });
    const refresh = () => { r.value = Math.round(o.get() * 100); words.textContent = `${o.say(o.get())} ${r.value}`; };
    refresh();
    return { el: h('div', { class: 'pp-slider' }, h('div', { class: 'pp-slabel' }, h('b', null, o.label), words), r), refresh };
  }

  /* ── everything else ── */
  const item = (id, label, fn, o = {}) => h('button', { type: 'button', class: 'pf-item pp-item', 'aria-pressed': o.on, onclick: () => { ui.sfx('click'); over.closePops(); fn(); }, html: icon(o.icon || id) }, h('span', null, label));
  function openMenu(anchor) {
    const s = store.state, act = (id) => () => actions.run(id);
    const pad = ui.pad && ui.pad.on; // a controller is plugged in
    const V = { label: 'Volume', get: () => (store.state.audio.muted ? 0 : store.state.audio.volume), set: (v) => store.patch('audio', { volume: v, muted: v === 0 }), say: (v) => (v === 0 ? 'Silent but deadly' : v < 0.4 ? 'Library' : v < 0.8 ? 'Normal' : 'Whole house') };
    const vol = pad ? plainSlider(V) : slider(ui, V);
    const mute = h('button', { type: 'button', class: 'pf-btn pp-tile', 'aria-label': 'Sound on or off', 'data-tip': 'Sound on / off', 'data-key': 'M', onclick: () => { actions.run('mute'); ui.sfx('click'); } });
    const sound = () => { mute.innerHTML = icon(store.state.audio.muted ? 'muted' : 'sound'); mute.setAttribute('aria-pressed', store.state.audio.muted); vol.refresh(); };
    sound();
    const off = store.on('audio', sound);
    over.open({
      id: 'menu', title: 'Plumbing', anchor, cls: 'pp-menu', onClose: off,
      body: [
        home(), // shown only where the top bar has no room for it (ui.css)
        h('div', { class: 'pp-items' },
          item('new', 'New painting', openNew),
          item('open', 'Open', act('open')),
          item('save', 'Save, still alive', act('save-png')),
          item('save-flat', 'Save, dead flat', act('save-flat')),
          item('gallery', 'My masterpieces', act('gallery')),
          item('record', s.recording ? 'Stop recording' : 'Record a video', act('record'), { on: s.recording }),
          item('shake', 'Shake it', act('shake')),
          item('pause', s.paused ? 'Let time go' : 'Freeze time', act('pause'), { on: s.paused, icon: s.paused ? 'play' : 'pause' }),
          item('museum', 'Museum mode', act('museum')),
          ui.canFullscreen && item('fullscreen', ui.isFullscreen() ? 'Leave full screen' : 'Full screen', act('fullscreen')),
          item('hide-ui', 'Hide the buttons', act('hide-ui')),
          pad && item('pad', 'Controller', ui.pad.help)),
        h('div', { class: 'pp-sound' }, mute, vol.el),
      ],
    });
  }

  /* ── who did it? ── */
  function openAnimals(anchor) {
    const now = brush.animal();
    over.open({
      id: 'animals', title: 'Who did it?', anchor, cls: 'pp-animals',
      body: h('div', { class: 'pp-lineup' }, catalog.ANIMALS.map((a) => h('button', {
        type: 'button', class: 'pf-item pp-suspect', 'aria-pressed': !!now && now.id === a.id, html: animalArt(a.id),
        onclick: () => { ui.sfx('squish', { gain: 0.6 }); brush.pickAnimal(a.id); over.closePops(); if (!ui.is('desk')) ui.panel.setOpen(false); over.fact(a.fact, { name: a.name, art: animalArt(a.id) }); },
      }, h('span', null, a.name)))),
    });
  }

  /* ── where? ── */
  function openRooms(anchor) {
    const rooms = catalog.ENV_ORDER.map((id) => {
      const e = catalog.ENVS[id];
      return h('button', { type: 'button', role: 'radio', class: 'pf-item pp-room', 'data-id': id, html: roomArt(id), onclick: () => { ui.sfx('click'); actions.run('env', id); } }, h('b', null, e.name), h('span', null, e.blurb));
    });
    const surf = catalog.SURFACE_ORDER.map((id) => h('button', { type: 'button', role: 'radio', class: 'pf-item pp-surf s-' + id, 'data-id': id, 'aria-label': catalog.SURFACES[id].name, onclick: () => { ui.sfx('click'); mix.hidden = true; actions.run('surface', id); } }, h('i'), h('span', null, catalog.SURFACES[id].name)));
    const picker = createPicker(ui, { get: () => store.state.surfaceColor, set: (c) => { actions.run('surface', { color: c }); } });
    const mix = h('div', { class: 'pp-surfmix', hidden: true }, picker.el);
    const any = h('button', { type: 'button', role: 'radio', class: 'pf-item pp-surf s-color', 'data-id': 'color', onclick: () => { ui.sfx('click'); mix.hidden = false; actions.run('surface', { color: store.state.surfaceColor }); mix.scrollIntoView({ block: 'nearest' }); layer && layer.place(); } }, h('i'), h('span', null, 'Any colour'));
    const photo = h('button', { type: 'button', role: 'radio', class: 'pf-item pp-surf s-image', 'data-id': 'image', html: icon('photo'), onclick: () => { ui.sfx('click'); over.closePops(); actions.run('open'); } }, h('span', null, 'Your photo'));
    const all = [...surf, any, photo];
    const refresh = () => {
      for (const r of rooms) r.setAttribute('aria-checked', r.dataset.id === store.state.env.id);
      for (const s of all) s.setAttribute('aria-checked', s.dataset.id === store.state.surface);
      any.style.setProperty('--c', css(store.state.surfaceColor));
      picker.refresh();
    };
    const offs = [store.on('env', refresh), store.on('surface', refresh), store.on('surfaceColor', refresh)];
    refresh();
    mix.hidden = store.state.surface !== 'color';
    const layer = over.open({
      id: 'rooms', title: 'Where?', anchor, cls: 'pp-where', onClose: () => offs.forEach((f) => f()),
      body: [h('div', { class: 'pp-rooms', role: 'radiogroup', 'aria-label': 'Room' }, rooms), h('h3', null, 'And on what?'),
        h('div', { class: 'pp-surfs', role: 'radiogroup', 'aria-label': 'Surface' }, all), mix],
    });
  }

  /* ── starting over ── */
  function openNew() {
    const S = [['screen', 'Whole screen'], ['square', 'Square'], ['wide', 'Wide'], ['tall', 'Tall']];
    const layer = over.open({
      id: 'new', title: 'New sheet', cls: 'pp-new',
      body: [h('p', null, 'How much paper do you need?'), h('div', { class: 'pp-shapes' }, S.map(([id, name]) => h('button', {
        type: 'button', class: 'pf-item pp-shape', onclick: async () => {
          ui.sfx('click');
          if (app.dirty && !(await over.confirm('This one goes down the pipes, and undo cannot reach it there. Start a new one?', { yes: 'Start fresh', no: 'Keep it', art: icon('new') }))) return;
          layer.close();
          actions.run('new', { shape: id });
        },
      }, h('i', { class: 'sh-' + id, style: id === 'screen' ? { '--ar': Math.max(0.5, Math.min(1.9, innerWidth / innerHeight)).toFixed(3) } : null }), h('span', null, name))))],
    });
  }

  return { openMenu, openAnimals, openRooms, openNew };
}
