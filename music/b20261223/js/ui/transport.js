// Transport row: fills the five big buttons with their icons and runs play/stop.
// Mic, camera, movie and padlock behaviour belongs to their feature modules.

import { fillBtn } from './dom.js';

export function init(app) {
  const { els, art, audio } = app;
  fillBtn(art, els.btnMic, 'mic');
  fillBtn(art, els.btnCamera, 'camera');
  fillBtn(art, els.btnMovie, 'movie', 'movieExit');
  fillBtn(art, els.btnLock, 'lock', 'unlock');

  // play sits on a spiky burst that spins while the music runs
  let d = '';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, r = i % 2 ? 47 : 38;
    d += `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`;
  }
  els.btnPlay.innerHTML = `<span class="burst"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${d}Z" fill="#FF4FA3" stroke="#1A1023" stroke-width="3.4" stroke-linejoin="round"/></svg></span>`;
  fillBtn(art, els.btnPlay, 'play', 'stop');

  // With chain playback on (js/chain) and a chain to play, play walks the chain; otherwise it loops the current song.
  const toggle = () => {
    audio.unlock();
    if (audio.isPlaying()) { audio.stop(); return; }
    const p = app.store.get();
    audio.play(p.chainOn && p.chain?.length ? 'chain' : 'song');
  };
  els.btnPlay.addEventListener('click', toggle);
  addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat || e.target.closest?.('button,input,textarea,select')) return;
    e.preventDefault();
    toggle();
  });
}
