// The first screen: the templates by occasion, as pictures of their fronts, a blank card first, and the owner's own cards where there are any.
import { OCCASIONS, SIZE_DEFAULT } from '../core/catalog.js';
import { aspect } from '../core/model.js';
import { el, icon, createPump, canvas, keep } from './dom.js';

export function createShop({ host, templates, picture, io, pick, blank, drop, openMine, openFile, ask, say }) {
  const fronts = new Map(); let pump = null, scroll = 0, mineBox = null;
  const size = () => { const s = keep.get('size', SIZE_DEFAULT); return s && s !== 'custom' ? s : SIZE_DEFAULT; };
  function tile(t) {
    const pic = el('span.sh-pic'), b = el('button.sh-card', { title: t.name, onclick: () => pick(t.id) }, pic, el('span.sh-name', {}, t.name)); b.dataset.t = t.id;
    if (fronts.has(t.id)) pic.append(fronts.get(t.id)); else pump.add(b, async () => {
      const card = templates.fromTemplate(t.id, SIZE_DEFAULT), W = Math.round(190 * Math.min(1.6, window.devicePixelRatio || 1)), c = await picture.render(card, 'front', W, Math.round(W / aspect(card)));
      fronts.set(t.id, c); pic.append(c); b.classList.add('done');
    });
    return b;
  }
  async function mine() {
    const box = mineBox; let list = []; try { list = (await io.cards.list()) || []; } catch (e) { console.log('Card Shop: my cards could not be read', e); }
    if (box !== mineBox) return; box.textContent = ''; box.hidden = !list.length; if (!list.length) return;
    list.sort((a, b) => b.changed - a.changed); const row = el('div.sh-grid.mine');
    for (const c of list) {
      const pic = el('span.sh-pic.free'), t = c.thumb; if (t instanceof Blob) { const im = el('img', { alt: '', draggable: false }); im.src = URL.createObjectURL(t); im.onload = () => URL.revokeObjectURL(im.src); pic.append(im); } else if (typeof t === 'string') pic.append(el('img', { alt: '', src: t, draggable: false })); else if (t?.width) { const k = canvas(t.width, t.height); k.getContext('2d').drawImage(t, 0, 0); pic.append(k); }
      const cell = el('div.sh-mine', {}, el('button.sh-card', { title: c.name, onclick: () => openMine(c.id) }, pic, el('span.sh-name', {}, c.name || 'My card')),
        el('button.sh-bin', { title: 'Throw this card away', 'aria-label': 'Throw this card away', onclick: async () => { if (await ask('Throw "' + (c.name || 'My card') + '" away for good?', 'Throw it away')) { try { await drop(c.id); } catch { say('It would not go. Try again.'); } mine(); } } }, icon('bin')));
      row.append(cell);
    }
    box.append(el('h2.pf-plate.mint', {}, 'My cards'), row);
  }
  function show() {
    pump?.end(); host.textContent = ''; const body = el('div.sh-body'); pump = createPump(body, 2);
    const chips = el('nav.sh-chips', { 'aria-label': 'What is it for?' }), main = el('main.sh-main'); mineBox = el('section.sh-sec', { hidden: true });
    const file = el('input', { type: 'file', accept: '.poocard,application/json', hidden: true, onchange: () => { if (file.files[0]) openFile(file.files[0]); file.value = ''; } });
    main.append(el('div.sh-head', {}, el('h1.pf-title.pink', {}, 'Card Shop'), el('p', {}, 'Say it with poop.')),
      el('div.pf-row.wrap.sh-first', {}, el('button.pf-btn.lg.pink', { onclick: () => blank(size()) }, icon('plus'), 'Blank card'), el('button.pf-btn.paper', { onclick: () => file.click() }, icon('open'), 'Open a file'), file), mineBox);
    const known = new Set(OCCASIONS.map((o) => o.id));
    for (const o of OCCASIONS) {
      const list = templates.TEMPLATES.filter((t) => t.occasion === o.id || (o.id === 'any' && !known.has(t.occasion))); if (!list.length) continue;
      const sec = el('section.sh-sec', {}, el('h2.pf-plate.yel', {}, o.name), el('div.sh-grid', {}, list.map(tile))); sec.dataset.o = o.id; main.append(sec);
      chips.append(el('button.pf-btn.sm', { onclick: () => { body.scrollTop = sec.offsetTop - 8; pump.soon(); } }, o.name));
    }
    host.append(el('header.sh-top', {}, window.pfClay ? window.pfClay.home() : el('a.pf-btn', { href: '/' }, 'Poop Friends'), chips), body); body.append(main); host.hidden = false; body.scrollTop = scroll; body.addEventListener('scroll', () => { scroll = body.scrollTop; }, { passive: true });
    mine(); pump.soon();
  }
  return { show, hide() { host.hidden = true; pump?.end(); pump = null; host.textContent = ''; }, get left() { return pump ? pump.left : 0; } };
}
