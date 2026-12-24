// The band-file buttons on the shelf's "mine" page (js/chain/shelf.js): save the whole band to a file,
// load a file. Same behaviour as the ones in the connector view (js/chain/connector.js), which stay
// there too: a tick when it worked, a wobble under a cross when it did not, the "no room" picture when
// the device is full, and the "full" picture when there was no room for every song.

import { fillBtn, kick, noRoom } from '../ui/dom.js';
import { fullHint } from './songs.js';

export function fileButton(app, btn, icon) {
  fillBtn(app.art, btn, icon);
  btn.insertAdjacentHTML('beforeend', `<span class="cmark yes">${app.art.iconSVG('check')}</span><span class="cmark nope">${app.art.iconSVG('cross')}</span>`);
}

const answer = (btn, ok) => kick(btn, ok ? 'did' : 'bad', 1500);

export async function saveBand(app, btn) {
  if (!app.io || app.io.busy()) return null;
  btn.classList.add('busy');
  const out = await app.io.save('band', null);
  btn.classList.remove('busy');
  btn.dataset.via = out.via ?? out.error ?? '';           // for testers
  if (out.ok) answer(btn, true);
  else if (out.error) answer(btn, false);
  return out;
}

export async function loadBand(app, btn) {
  if (!app.io || app.io.busy()) return null;
  const out = await app.io.pickAndLoad();
  if (out.cancelled) return out;
  if (!out.ok) {
    answer(btn, false);
    if (out.error === 'full') fullHint(app, btn);
    if (out.error === 'no-room') noRoom(app.art);
    return out;
  }
  answer(btn, true);
  if (out.left || out.voicesLeft) fullHint(app, btn);
  return out;
}
