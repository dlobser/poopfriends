// The band-file buttons in the chest (js/chain/shelf.js), the only place they are: send the whole band out
// to a file, bring one in. A tick when it worked, a wobble under a cross when it did not (a file that is
// not a band changes nothing), the "no room" picture when the device is full, and the "full" picture when
// not every part or song of the file fitted. Bringing one in only ever adds; one undo takes it back.

// Next to them the same chest sends the music out as a sound file or a film: sendMusic() fetches js/export
// the first time, not before.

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

// Can this browser record the stage and the sound while they play? If not there is no film button at all.
export function canFilm(env = globalThis) {
  const Recorder = env.MediaRecorder, Ctx = env.AudioContext ?? env.webkitAudioContext;
  if (typeof Recorder?.isTypeSupported !== 'function' || typeof env.HTMLCanvasElement?.prototype.captureStream !== 'function') return false;
  if (typeof Ctx?.prototype.createMediaStreamDestination !== 'function') return false;
  return ['video/mp4', 'video/webm'].some((t) => { try { return Recorder.isTypeSupported(t); } catch { return false; } });
}

// what: 'sound' | 'film'. Opens the sheet that asks how; onFilm: a film starts, make room.
export async function sendMusic(app, btn, what, onFilm) {
  if (btn.classList.contains('busy')) return null;
  btn.classList.add('busy');
  try {
    const { openSheet } = await import('../export/sheet.js');
    return btn.isConnected ? openSheet(app, what, { from: btn, onFilm }) : null;
  } catch (err) {
    console.warn('Could not open the export sheet:', err);
    answer(btn, false);
    return null;
  } finally { btn.classList.remove('busy'); }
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
  if (out.left || out.voicesLeft) fullHint(app, btn, 'parts');
  else if (out.chainsLeft) fullHint(app, btn, 'songs');
  return out;
}
