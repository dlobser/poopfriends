// Transport row: fills the play, movie and padlock buttons with their icons and runs play/stop. What the
// movie and padlock buttons do belongs to js/stage and js/tools; the my-animals button to js/record/studio.js.

import { fillBtn } from './dom.js';

// The links (part ids, in order) of the current song. Reads project.chains with currentChainId, or the
// single `chain` array of older projects. js/audio/links.js is the sound engine's own copy of this rule.
export function currentLinks(p) {
  const list = Array.isArray(p?.chains) ? p.chains.find((c) => c && c.id === p.currentChainId)?.links : p?.chain;
  return Array.isArray(list) ? list : [];
}
// What play should do: 'chain' walks the current song (link play is on and there are links), 'song' loops the showing part.
export const playMode = (p) => (p.chainOn && currentLinks(p).length ? 'chain' : 'song');

export function init(app) {
  const { els, art, audio } = app;
  fillBtn(art, els.btnMovie, 'movie', 'movieExit');
  fillBtn(art, els.btnLock, 'lock', 'unlock');
  const home = document.getElementById('home');
  if (home) fillBtn(art, home, 'home');

  // play sits on a spiky burst that spins while the music runs
  let d = '';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, r = i % 2 ? 47 : 38;
    d += `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`;
  }
  els.btnPlay.innerHTML = `<span class="burst"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${d}Z" fill="#FF4FA3" stroke="#1A1023" stroke-width="3.4" stroke-linejoin="round"/></svg></span>`;
  fillBtn(art, els.btnPlay, 'play', 'stop');

  const toggle = () => {
    audio.unlock();
    if (audio.isPlaying()) { audio.stop(); return; }
    audio.play(playMode(app.store.get()));
  };
  els.btnPlay.addEventListener('click', toggle);

  // Play can take a moment to make its first sound (the sound engine waits up to 0.4 s for the first
  // bar's clips, and a phone's audio can be slow to wake). If nothing has been heard after a short
  // while the button pulses until the first step sounds, so the tap is seen to have worked.
  let waiting = null, pulsing = false;
  const settle = () => {
    clearTimeout(waiting);
    waiting = null;
    if (pulsing) { pulsing = false; els.btnPlay.classList.remove('pulse'); }
  };
  app.bus.on('transport', (e) => {
    settle();
    if (e?.playing) waiting = setTimeout(() => { waiting = null; pulsing = true; els.btnPlay.classList.add('pulse'); }, 250);
  });
  app.bus.on('step', () => { if (waiting || pulsing) settle(); });
  addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat || e.target.closest?.('button,input,textarea,select')) return;
    e.preventDefault();
    toggle();
  });
}
