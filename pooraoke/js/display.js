// Pooraoke: the stage window (stage.html). Nothing but the picture and the words, for a second screen. It follows the control
// window over the link (CONTRACT.md 3.2) and runs on its own clock between messages. Owned by the main session.
//   ?fake    no control window needed: a made-up song, playing (tests)       ?manual  no loop: app.step(n)
//   ?q=0|1|2 ?debug ?render=debug ?f=wide|square|upright
import * as catalog from './core/catalog.js';
import { createLink } from './link/index.js';
import { createTheatre, fakeSong } from './theatre.js';

const { LINK, SETTINGS } = catalog, TAG = '[pooraoke stage]', STEP = 1 / 60;
const params = new URLSearchParams(location.search), MANUAL = params.has('manual'), DEBUG = params.has('debug'), FAKE = params.has('fake');
const nextFrame = params.has('timer') ? (f) => setTimeout(() => f(performance.now()), 16) : (f) => requestAnimationFrame(f);
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now();
function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal'; d.textContent = msg; document.body.appendChild(d); }

async function boot() {
  const sheet = $('sheet'), veil = $('veil'), veilLine = $('veilline'), veilBar = $('veilbar'), fsBtn = $('fs'), hint = $('hint');
  const app = { catalog, params, screen: 'loading', connected: false };
  window.app = app;
  const progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; };
  const q = params.has('q') ? clamp(Number(params.get('q')) | 0, 0, 2) : SETTINGS.quality;
  const theatre = await createTheatre({ sheet, glCanvas: $('gl'), wordCanvas: $('words'), overlay: $('overlay'), params, progress, quality: q });
  app.theatre = theatre; app.show = theatre.show; app.renderer = theatre.renderer;

  /* ---- the line to the control window ---- */
  let lastWord = -1e9, songKey = '', hadPulse = false, born = now(), lost = false;
  const keyOf = (s) => (s ? `${s.id}|${s.seed}|${s.dj ? 1 : 0}|${s.by || ''}` : '');
  const heard = () => { lastWord = now(); if (lost) { lost = false; theatre.setInfo({ lost: false }); } if (!app.connected) { app.connected = true; if (hint) hint.classList.add('seen'); } };
  const link = createLink('stage', (type, m) => {
    if (FAKE) return;
    if (type === 'who') { link.send('hello', {}); return; }
    if (type === 'gone') { lastWord = -1e9; return; }      // the control window is closing: say so at once, and start asking
    heard();
    if (type === 'state') {
      if (m.settings) theatre.setSettings(m.settings);
      const k = keyOf(m.song);
      if (k !== songKey) { songKey = k; hadPulse = !!m.pulse; theatre.setSong(m.song || null, m.words || null, m.pulse || null); }
      else if (m.pulse && !hadPulse) { hadPulse = true; theatre.setPulse(m.pulse); }
      if (m.clock) theatre.setClock(m.clock);
      if (m.info) theatre.setInfo(m.info);
    } else if (type === 'settings') { if (m.settings) theatre.setSettings(m.settings); }
    else if (type === 'clock') theatre.setClock(m);
    else if (type === 'pulse') { if (m.pulse && songKey.startsWith(m.song + '|')) { hadPulse = true; theatre.setPulse(m.pulse); } }
    else if (type === 'cue') theatre.cue(m.name);
    else if (type === 'mouth') theatre.setMouth(m.v);
    else if (type === 'info') { if (m.info) theatre.setInfo(m.info); }
  });
  app.link = link;
  if (!FAKE) {
    link.send('hello', {});
    setInterval(() => {
      const quiet = now() - lastWord;
      if (quiet > LINK.lost) {
        if (!lost && now() - born > LINK.lost) { lost = true; app.connected = false; theatre.setInfo({ lost: true }); const N = theatre.now; if (N.playing) theatre.setClock({ t: N.t, playing: false, at: Date.now(), ended: false }); }      // the sound has gone with the control window: hold the picture where it was
        link.send('hello', {});
      } else if (!app.connected) link.send('hello', {});
    }, 1000);
  }
  window.addEventListener('pagehide', () => link.send('bye', {}));

  /* ---- full screen, and a screen that stays awake ---- */
  const full = () => !!document.fullscreenElement;
  const toggleFull = () => { try { if (full()) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } catch { /* not allowed just now */ } };
  let hideT = 0;
  const stir = () => { document.body.classList.add('stirred'); clearTimeout(hideT); hideT = setTimeout(() => document.body.classList.remove('stirred'), 2600); };
  window.addEventListener('pointermove', stir); window.addEventListener('pointerdown', stir);
  if (fsBtn) fsBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFull(); });
  window.addEventListener('dblclick', toggleFull);
  window.addEventListener('keydown', (e) => { if (e.key === 'f' || e.key === 'F' || e.key === 'Enter') toggleFull(); });
  document.addEventListener('fullscreenchange', () => { document.body.classList.toggle('full', full()); theatre.fit(); });
  window.addEventListener('resize', () => theatre.fit());
  let lock = null;
  const awake = async () => { try { if (navigator.wakeLock && document.visibilityState === 'visible' && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { /* not allowed: the screen may sleep */ } };
  document.addEventListener('visibilitychange', awake); awake();
  $('gl').addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---- one frame ---- */
  let last = 0, fpsT = 0, fpsN = 0, fps = 0, statT = 0, stat = null, fakeT = 0, fakeOn = true;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  if (FAKE) { const f = fakeSong(); theatre.setSong(f.info, f.words, f.pulse); fakeT = Number(params.get('t')) || 0; theatre.clockFrom(() => ({ t: fakeT, playing: fakeOn, ended: false })); app.connected = true; if (hint) hint.classList.add('seen'); }
  const plain = (e) => { const o = {}; for (const k in e) { const v = e[k]; if (v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') o[k] = v; } return o; };
  function tick(dt) {
    if (FAKE && fakeOn) fakeT += dt;
    const evs = theatre.frame(dt);
    if (evs.length && app.connected && !FAKE) link.send('events', { list: evs.map(plain) });
    fpsN++; fpsT += dt; if (fpsT >= 0.5) { fps = Math.round(fpsN / fpsT); fpsN = fpsT = 0; }
    if ((statT += dt) >= 1) { statT = 0; if (app.connected && !FAKE) link.send('status', { fps, w: $('gl').width, h: $('gl').height, full: full(), format: theatre.format }); }
    if (stat) { const T = theatre.now, s = theatre.stats; stat.textContent = `${fps} fps  show ${s.stepMs.toFixed(2)}  draw ${s.drawMs.toFixed(1)}  words ${s.wordMs.toFixed(1)} ms   ${$('gl').width}x${$('gl').height}  t ${T.t.toFixed(1)} beat ${T.beat.toFixed(1)} ${T.phase}  slew ${(theatre.slew * 1000).toFixed(0)} ms  ${app.connected ? 'linked' : 'alone'}`; }
  }
  function frame(t) { nextFrame(frame); const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t; tick(dt); }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) tick(STEP); return +theatre.now.t.toFixed(3); };
  app.bench = (n = 120) => { let a = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); tick(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const d = now() - t0; a += d; worst = Math.max(worst, d); } return { frames: n, ms: +(a / n).toFixed(2), worstMs: +worst.toFixed(1), show: +theatre.stats.stepMs.toFixed(3), draw: +theatre.stats.drawMs.toFixed(2), words: +theatre.stats.wordMs.toFixed(2) }; };

  theatre.fit();
  progress(1, 'Ready');
  veil.classList.add('gone'); setTimeout(() => { veil.hidden = true; }, 600);
  app.screen = 'ready';
  if (MANUAL) tick(0); else nextFrame(frame);
}

boot().catch((err) => { console.error(TAG, err); fatal('The stage could not start. ' + (err && err.message ? err.message : '')); });
