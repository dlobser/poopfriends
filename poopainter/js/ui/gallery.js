// My masterpieces: whatever io keeps, hung in frames.
import { h } from './dom.js';
import { icon } from './icons.js';

const TITLES = ['Untitled (Number Two)', 'Still Life with Corn', 'The Big Relief', 'Composition in Brown', 'Portrait of a Mistake', 'Study for a Plumber', 'Nobody Leave the Room', 'What the Dog Did', 'Sunset over Sewer', 'It Was Like That When I Got Here'];

export function openGallery(ui) {
  const { app, over } = ui, g = app.io && app.io.gallery;
  const works = !!(g && typeof g.list === 'function');
  const grid = h('div', { class: 'pp-frames pp-scroll' });
  const name = h('input', { type: 'text', maxlength: '60', 'aria-label': 'Name of this painting', autocomplete: 'off', spellcheck: 'false' });
  name.value = TITLES[Math.floor(Math.random() * TITLES.length)];
  const hang = h('button', { type: 'button', class: 'pf-btn pink', onclick: save }, 'Hang it up');
  const layer = over.open({
    id: 'gallery', title: 'My masterpieces', cls: 'pp-gallery',
    body: [h('form', { class: 'pp-hangrow', onsubmit: (e) => { e.preventDefault(); save(); } }, name, hang), grid],
  });
  if (!layer) return;
  hang.type = 'button';

  async function save() {
    if (hang.disabled) return;
    hang.disabled = true; hang.textContent = 'Hammering';
    try {
      const id = works ? await g.save(name.value.trim() || TITLES[0]) : null;
      if (id == null) throw new Error('not saved');
      ui.sfx('shutter'); // io says the words
      name.value = TITLES[Math.floor(Math.random() * TITLES.length)];
      await fill();
    } catch (err) {
      if (works) console.error('[ui] gallery save', err);
      over.toast('The nail fell out. It was not saved.', { kind: 'bad' });
    }
    hang.disabled = false; hang.textContent = 'Hang it up';
  }

  async function fill() {
    let list = [];
    try { list = (works && await g.list()) || []; } catch (err) { console.error('[ui] gallery list', err); }
    if (!list.length) {
      grid.replaceChildren(h('div', { class: 'pp-empty' }, h('div', { class: 'pp-emptyframe', html: icon('stamp') }), h('p', null, 'Nothing on the walls yet. The museum is worried.')));
      return;
    }
    grid.replaceChildren(...list.map((it) => {
      const when = new Date(it.time);
      const img = h('img', { src: it.thumbUrl, alt: '', draggable: 'false' });
      return h('figure', { class: 'pp-frame' },
        h('button', { type: 'button', class: 'pf-btn tan pp-hung', 'aria-label': `Open ${it.name || 'painting'}`, onclick: () => load(it) }, img),
        h('figcaption', null, h('b', null, it.name || 'No name'), h('span', null, isNaN(when) ? '' : when.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }))),
        h('button', { type: 'button', class: 'pf-btn icon pp-bin', 'aria-label': `Throw away ${it.name || 'painting'}`, 'data-tip': 'Throw it away', html: icon('trash'), onclick: () => bin(it) }));
    }));
  }

  async function load(it) {
    ui.sfx('click');
    if (app.dirty && !(await over.confirm('This swaps out what is on the easel now. Hang that up first if you want to keep it.', { yes: 'Swap it', no: 'Wait', art: icon('gallery') }))) return;
    try {
      if (await g.load(it.id) === false) throw new Error('refused');
      layer.close();
    } catch (err) { console.error('[ui] gallery load', err); over.toast('That one has gone off. It would not open.', { kind: 'bad' }); }
  }
  async function bin(it) {
    ui.sfx('click');
    if (!(await over.confirm(`Throw away "${it.name || 'this one'}" for good?`, { yes: 'Throw it away', no: 'Keep it', art: icon('trash') }))) return;
    try { await g.remove(it.id); ui.sfx('whoosh'); } catch (err) { console.error('[ui] gallery remove', err); }
    fill();
  }
  fill();
}
