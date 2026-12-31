// "Export and backup" at the bottom of the chest (js/chain/shelf.js): the music out as a sound file or a film
// (js/export, fetched the first time, not before), the whole band out to a file, a band file in. It is for
// grown-ups, so with the sheets of js/export it is the one place with words (PLAN.md §1); every string of it is
// in TEXT. The line under the buttons says what a band file is, and after a tap how it went. Bringing a band
// in only ever adds, a file that is not a band changes nothing, and one undo takes it back. When something of
// it did not fit, the "full" and "no room" pictures show too: they stay when the chest closes.

import { kick, noRoom } from '../ui/dom.js';
import { fullHint, MAX_SONGS } from './songs.js';

export const TEXT = {
  head: 'Export and backup',
  sound: 'Export audio',
  film: 'Export video',
  save: 'Save band file',
  load: 'Load band file',
  about: 'A band file holds everything on this device, to back up or move. Loading adds to what is here and replaces nothing.',
  noFilm: 'This browser cannot record video.',
  saved: (name) => `Saved as ${name}`,
  shared: 'Band file shared.',
  tooBig: 'This band is too big for one file. Nothing was saved.',
  notSaved: 'The band file could not be saved.',
  notBand: 'That is not a band file. Nothing was changed.',
  broken: 'That band file is damaged. Nothing was changed.',
  newer: 'That band file is from another version of the app. Nothing was changed.',
  full: `No room: this device already has ${MAX_SONGS} parts, the most it can hold. Nothing was added.`,
  noRoom: 'The storage of this device is full. Nothing was added.',
  notLoaded: 'The band file could not be loaded. Nothing was changed.',
  notOpened: 'Export could not be opened. Check the connection and try again.',
};
const LOAD_ERRORS = { 'not-a-band': 'notBand', 'not-a-file': 'notBand', truncated: 'broken', corrupt: 'broken', version: 'newer', full: 'full', 'no-room': 'noRoom' };

export function panelHTML(art) {
  const film = canFilm();
  const btn = (cls, icon, text, more = '') => `<button class="abtn ${cls}" aria-label="${text}"${more}><span class="aico">${art.iconSVG(icon)}</span><span>${text}</span></button>`;
  return `<div class="mfile adult${film ? '' : ' nofilm'}" role="group" aria-labelledby="mfile-head"><p class="mhead" id="mfile-head">${TEXT.head}</p><div class="mgrid">` +
    btn('msnd lfsound', 'soundOut', TEXT.sound) + btn('msnd lffilm', 'filmOut', TEXT.film, film ? '' : ' disabled aria-describedby="mfile-why"') +
    btn('cfbtn lfsave', 'bandOut', TEXT.save) + btn('cfbtn lfload', 'bandIn', TEXT.load) + '</div>' +
    (film ? '' : `<p class="mwhy" id="mfile-why">${TEXT.noFilm}</p>`) + `<p class="mnote" role="status">${TEXT.about}</p></div>`;
}

// The line under the buttons: what became of the tap, or (no text) what a band file is.
export function note(btn, text = TEXT.about) {
  const el = btn.closest('.mfile')?.querySelector('.mnote');
  if (el && el.textContent !== text) el.textContent = text;
}
const answer = (btn, ok, text) => { kick(btn, ok ? 'did' : 'bad', 1500); note(btn, text); };

export async function saveBand(app, btn) {
  if (!app.io || app.io.busy()) return null;
  btn.classList.add('busy');
  const out = await app.io.save('band', null);
  btn.classList.remove('busy');
  btn.dataset.via = out.via ?? out.error ?? '';           // for testers
  if (out.ok) answer(btn, true, out.via === 'share' ? TEXT.shared : TEXT.saved(out.name));
  else if (out.error) answer(btn, false, out.error === 'too-big' ? TEXT.tooBig : TEXT.notSaved);
  else note(btn);
  return out;
}

// Can this browser record the stage and the sound while they play?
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
  note(btn);
  try {
    const { openSheet } = await import('../export/sheet.js');
    return btn.isConnected ? openSheet(app, what, { from: btn, onFilm }) : null;
  } catch (err) {
    console.warn('Could not open the export sheet:', err);
    answer(btn, false, TEXT.notOpened);
    return null;
  } finally { btn.classList.remove('busy'); }
}

export async function loadBand(app, btn) {
  if (!app.io || app.io.busy()) return null;
  const out = await app.io.pickAndLoad();
  if (out.cancelled) { note(btn); return out; }
  if (!out.ok) {
    answer(btn, false, TEXT[LOAD_ERRORS[out.error] ?? 'notLoaded']);
    if (out.error === 'full') fullHint(app, btn);
    if (out.error === 'no-room') noRoom(app.art);
    return out;
  }
  answer(btn, true);
  if (out.left || out.voicesLeft) fullHint(app, btn, 'parts');
  else if (out.chainsLeft) fullHint(app, btn, 'songs');
  return out;
}
