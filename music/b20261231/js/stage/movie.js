// Music-video mode, the part that is not pictures: the movie button, fullscreen (with a plain
// full-viewport fallback where the Fullscreen API is missing, such as iPhone Safari), starting the
// music, the exit button that fades away, and putting everything back afterwards.

import { fillBtn, kick } from '../ui/dom.js';
import { playMode } from '../ui/transport.js';

const HIDE_MS = 3000;

export function createMovie(app, { stage, onEnter, onExit }) {
  const { els, art, audio, bus, store } = app;
  const doc = document;
  let on = false, wasPlaying = false, wasMode = 'song', mode = 'song', ownFs = false, hideTimer = 0;

  const exit = document.createElement('button');
  exit.className = 'btn mx gone';
  exit.setAttribute('aria-label', 'Leave the music video');
  exit.style.setProperty('--c', 'var(--yel)');
  exit.style.setProperty('--r', '3deg');
  fillBtn(art, exit, 'movieExit');
  stage.append(exit);

  const fsElement = () => doc.fullscreenElement || doc.webkitFullscreenElement || null;

  function goFullscreen() {
    const el = els.app, req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return;                                   // the fixed full-viewport stage is the fallback
    try {
      const r = req.call(el, { navigationUI: 'hide' });
      if (r?.then) r.then(() => { ownFs = true; if (!on) leaveFullscreen(); }, () => {});
      else ownFs = true;
    } catch { /* not allowed here: the fallback still fills the window */ }
  }
  function leaveFullscreen() {
    if (fsElement() && ownFs) {
      const out = doc.exitFullscreen || doc.webkitExitFullscreen;
      try { out?.call(doc)?.catch?.(() => {}); } catch { /* already out */ }
    }
    ownFs = false;
  }
  function onFsChange() {
    if (fsElement()) { if (on) ownFs = true; return; }
    const mine = ownFs;
    ownFs = false;
    if (on && mine) leave();                            // the browser's own way out (Esc, a swipe, the system bar)
  }
  doc.addEventListener('fullscreenchange', onFsChange);
  doc.addEventListener('webkitfullscreenchange', onFsChange);

  function wake() {
    exit.classList.remove('gone');
    stage.classList.remove('nocursor');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (!on) return;
      exit.classList.add('gone');
      stage.classList.add('nocursor');
    }, HIDE_MS);
  }

  // { play: false }: into the film without touching the music (js/export/video.js starts it when the recorder runs)
  let quiet = false;
  function enter({ play = true } = {}) {
    if (on) return;
    on = true;
    quiet = !play;
    wasPlaying = !!audio.isPlaying();
    wasMode = mode;
    Promise.resolve(audio.unlock()).catch(() => {});
    if (!wasPlaying && play) audio.play(playMode(store.get()));
    goFullscreen();
    doc.body.classList.add('movie');
    bus.emit('movie', { on: true });
    onEnter();
    wake();
  }

  function leave() {
    if (!on) return;
    on = false;
    clearTimeout(hideTimer);
    exit.classList.add('gone');
    stage.classList.remove('nocursor');
    // back to how the music was before the film started
    if (!wasPlaying && audio.isPlaying()) audio.stop();
    else if (wasPlaying && !audio.isPlaying()) audio.play(wasMode);
    leaveFullscreen();
    doc.body.classList.remove('movie');
    bus.emit('movie', { on: false });
    onExit();
  }

  bus.on('transport', (e) => { if (e?.playing && e.mode) mode = e.mode; });

  els.btnMovie.addEventListener('click', () => {
    kick(els.btnMovie, 'wig', 450);
    if (on) leave(); else enter();
  });
  exit.addEventListener('click', (e) => { e.stopPropagation(); leave(); });
  // Any tap brings the exit button back (the tap that wakes it never presses it), and restarts the
  // music if it stopped by itself, for instance after the screen was locked.
  stage.addEventListener('pointerdown', (e) => {
    if (!on) return;
    wake();
    if (!quiet && !audio.isPlaying() && !e.target.closest?.('.mx')) { Promise.resolve(audio.unlock()).catch(() => {}); audio.play(playMode(store.get())); }
  });
  stage.addEventListener('pointermove', (e) => { if (on && e.pointerType === 'mouse' && (e.movementX || e.movementY)) wake(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && on) leave(); });

  return { enter, leave, isOn: () => on };
}
