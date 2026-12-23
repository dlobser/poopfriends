// Sticker tray: the instrument library. One .stk[data-inst] button per instrument in the project.
// Tapping and dragging are handled in drag.js (a tap auditions, a drag drops onto a plate).
//
// Sound lock (styles in css/tools.css; hidden while the lock is shut):
//   every sticker carries a tweak badge (.twk): tap it, or long-press the sticker (drag.js), to open
//   that instrument's card. The badge lights up once the instrument has been changed.
//   One extra button, .stk-all (a huddle of heads), opens the card for everyone: the master effects.
//   Both just say so on the bus: 'tweak' { inst } or 'tweak' { master: true }; js/tools shows the card.
// Exports: init(app), stickerEl(instId), revealSticker(instId)

import { headBox, instSig } from './sticker.js';
import { kick } from './dom.js';
import { tweakSVG } from '../tools/glyphs.js';

let app = null, tray = null, sig = '';

export function init(a) {
  app = a;
  tray = a.els.tray;
  a.bus.on('change', render);
  tray.addEventListener('click', (e) => {
    if (e.target.closest('.stk-all')) { a.bus.emit('tweak', { master: true }); return; }
    const badge = e.target.closest('.twk');
    if (badge) a.bus.emit('tweak', { inst: badge.closest('.stk').dataset.inst });
  });
  // mouse wheel scrolls the tray sideways on desktop
  tray.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || tray.scrollWidth <= tray.clientWidth) return;
    tray.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });
  render();
}

function render() {
  const p = app.store.get();
  const next = p.instruments.map(instSig).join('|');
  if (next !== sig) {
    sig = next;
    const badge = () => {
      const t = document.createElement('span');
      t.className = 'twk';
      t.innerHTML = tweakSVG();
      return t;
    };
    // the "everyone" button is last in the markup (so the stickers keep their usual tilt) and shown first
    const all = document.createElement('button');
    all.className = 'stk-all';
    all.setAttribute('aria-label', 'Effects for everyone');
    const huddle = document.createElement('span');
    huddle.className = 'huddle';
    huddle.append(...p.instruments.slice(0, 3).map((inst) => headBox(app, inst)));
    all.append(huddle, badge());
    all.style.zIndex = p.instruments.length + 2;
    tray.replaceChildren(...p.instruments.map((inst, i) => {
      const b = document.createElement('button');
      b.className = 'stk';
      b.dataset.inst = inst.id;
      b.style.zIndex = p.instruments.length + 1 - i;       // a badge pokes out over the next sticker along
      const holds = app.model.CAST[inst.character]?.holds;
      b.setAttribute('aria-label', holds ? `${inst.character} with ${holds}` : inst.character);
      b.append(headBox(app, inst), badge());
      return b;
    }), all);
  }
  // light the badges of whatever has been tweaked
  const byId = new Map(p.instruments.map((i) => [i.id, i]));
  for (const b of tray.children) {
    b.classList.toggle('tweaked', b.dataset.inst ? app.model.isTweaked(byId.get(b.dataset.inst)) : app.model.fxActive(p.masterFx));
  }
}

export function stickerEl(instId) {
  return [...tray.children].find((b) => b.dataset.inst === instId) ?? null;
}

// Scroll a sticker into view and make it pop (for example after recording a new voice).
export function revealSticker(instId) {
  const b = stickerEl(instId);
  if (!b) return;
  tray.scrollTo({ left: b.offsetLeft - tray.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' });
  kick(b, 'popping', 500);
}
