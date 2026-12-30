// Which screen is up, what its buttons do, what the keys and the controllers mean there. (The flow is Round the Bend's, poodrain/js/ui/index.js.)
//   title -> setup -> loading -> play <-> pause, play -> card -> play ..., play -> result -> play | setup | title; 'how' and 'settings' go back where they came from.
import { el, num, safely, coarse, onCoarse } from './dom.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createLoading, createTitle, createSetup, createPause, createCard, createResult, createHow, createSettings } from './screens.js';
const SIDE = ['how', 'settings'], OVER = ['pause', 'card', 'result'], SMALL = 0.625, ROOM = 1.5, WIDE = 1.28;

export function createUI(app) {
  const root = document.getElementById('ui'); let screen = '', from = 'title', since = 0, starting = false; app.touch ||= coarse();
  const input = createInput(), hud = createHud(app, act, input), back = el('<div class="wd-back pf-table" hidden></div>');
  const screens = { loading: createLoading(), title: createTitle(app), setup: createSetup(app), pause: createPause(app), card: createCard(app), result: createResult(app), how: createHow(app), settings: createSettings(app) };
  root.textContent = ''; root.append(hud.node, back); for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });      // a clicked button must not keep the focus
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });
  root.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('[data-vol]')) safely(() => app.audio && app.audio.play && app.audio.play('click')); }, true);
  /* Fingers: a button acts when the finger lifts off it (a second finger never gets a browser click); the click that comes afterwards is swallowed. */
  const downs = new Map(); let ate = -1e9;
  root.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { ate = -1e9; return; } const b = e.target.closest('button:not(.wd-touch)'); if (b) downs.set(e.pointerId, b); }, true);
  root.addEventListener('pointercancel', (e) => downs.delete(e.pointerId), true);
  root.addEventListener('pointerup', (e) => { const b = downs.get(e.pointerId); if (!b) return; downs.delete(e.pointerId); ate = performance.now(); if (!b.disabled && b.isConnected && b.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click(); }, true);
  window.addEventListener('click', (e) => { if (e.isTrusted && performance.now() - ate < 700 && !(e.target.closest && e.target.closest('a,input'))) { e.preventDefault(); e.stopPropagation(); } }, true);
  const doc = document, page = doc.documentElement, goFull = page.requestFullscreen || page.webkitRequestFullscreen, isFull = () => doc.fullscreenElement || doc.webkitFullscreenElement, canFull = !!goFull && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled) !== false;
  const full = () => { try { if (isFull()) (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); else { const p = goFull.call(page); if (p && p.catch) p.catch(() => {}); } } catch { /* no harm done */ } };
  function hands() {
    const pads = window.pfPad ? window.pfPad.connected : 0, was = app.touch, two = !!(app.game && app.game.mode === 'two'); app.touch = (coarse() || app.params.has('touch')) && pads < (two ? 2 : 1);
    root.classList.toggle('is-touch', app.touch); for (const n of root.querySelectorAll('.wd-full')) n.hidden = !(canFull && coarse()) || !!window.IN_APP; const s = screens[screen]; if (s && s.repaint) safely(() => s.repaint());
    if (screen === 'play') hud.tip(); if (was !== app.touch && app.place) app.place();
  }
  onCoarse(hands);

  function show(name, data) {
    if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur(); if (SIDE.includes(name) && !SIDE.includes(screen)) from = OVER.includes(screen) ? screen : 'title'; if (name === 'title' || name === 'setup') from = 'title';
    const was = screen; screen = name; since = performance.now(); root.dataset.screen = name; const two = !!(app.game && app.game.mode === 'two'); input.setOn(name === 'play', two); for (const k in screens) screens[k].node.hidden = k !== name;
    back.hidden = name === 'play'; back.classList.toggle('veil', !!app.round && (OVER.includes(name) || (SIDE.includes(name) && OVER.includes(from)))); hud.node.hidden = name !== 'play'; if (name === 'play') { hands(); if (was !== 'pause') hud.begin(); hud.place(); }
    if (screens[name] && screens[name].enter) safely(() => screens[name].enter(data));
  }
  async function begin(f) { if (starting) return; starting = true; try { await f(); } catch (e) { console.warn('ui:', e); } starting = false; }
  function act(what) {
    switch (what) {
      case 'one': case 'two': show('setup', { mode: what }); break;
      case 'go': begin(() => app.start(screens.setup.choice)); break;
      case 'again': begin(() => app.again()); break;
      case 'next': begin(() => app.next()); break;
      case 'setup': { const mode = (app.game || app.save.last).mode; app.menu('setup'); show('setup', { mode }); break; }
      case 'title': if (screen === 'setup') show('title'); else app.menu('title'); break;
      case 'how': case 'settings': show(what); break;
      case 'back': show(from); break;
      case 'pause': app.pause(true); break;
      case 'resume': app.pause(false); break;
      case 'full': full(); break;
    }
  }
  const early = () => (screen === 'card' || screen === 'result') && performance.now() - since < 700;
  const ui = {
    get screen() { return screen; }, show, input, hud,
    resize() {
      const v = app.view, k = num(v.scale, 1), tall = !!v.upright, W = v.width, H = v.height, small = tall || k < SMALL, u = tall ? Math.min(W / Math.min(760, Math.max(580, W / 0.9)), H / 860) : small ? k * ROOM : k * WIDE;
      root.style.setProperty('--u', u + 'px'); root.style.setProperty('--s', k + 'px'); root.classList.toggle('is-small', !tall && k < SMALL); root.classList.toggle('is-upright', tall);
    },
    place() { hud.place(); }, update(r, stage) { hud.update(r, stage); }, progress(f, label) { screens.loading.progress(f, label); }, handle(ev, r) { hud.handle(ev, r); },
    /** every keydown and keyup comes here first; true = used */
    key(e) {
      const c = e.code; if (e.type === 'keyup') { input.key(e); return false; }
      if (screen === 'play') { if (c === 'Escape' || c === 'KeyP') { if (!e.repeat) act('pause'); return true; } return input.key(e) || c === 'Space'; }
      const s = screens[screen]; if (!s || screen === 'loading' || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back) act(s.back); return screen !== 'title'; }
      if (c === 'Enter' || c === 'Space') { if (document.activeElement && root.contains(document.activeElement)) return false; if (!e.repeat && s.primary && !early()) act(s.primary); return true; } return false;
    },
  };
  /* Controllers (/menu/pad.js): 1 is player 1, 2 is player 2; alone, any of them is yours. */
  if (window.pfPad) {
    const who = (k) => input.pad[Math.min(k, 1)], way = (n) => (down, k) => { who(k)[n] = down ? 1 : 0; }, playing = () => screen === 'play'; let pads = -1;
    window.pfPad.setup({
      playing: () => screen !== 'loading', menu: () => (screen === 'play' ? null : (screens[screen] || {}).node), home: () => { const s = screens[screen]; return s && s.primary ? s.node.querySelector(`[data-act="${s.primary}"]`) : null; }, onPress: () => !early(),
      menuKeys: { start: (down) => { const s = screens[screen]; if (down && !early() && s && s.primary) act(s.primary); } },
      keys: { dleft: way('l'), dright: way('r'), dup: way('u'), ddown: way('d'), a: (down, k) => { who(k).deal = !!down && playing(); }, x: (down, k) => { if (down && playing()) input.accuse(Math.min(k, 1)); }, start: (down) => { if (down && playing()) act('pause'); } },
      stick: (k, p) => { const g = who(k); g.x = playing() ? p.lx : 0; g.y = playing() ? p.ly : 0; },
      onPads: (n) => { if (n < pads && playing()) act('pause'); pads = n; hands(); },
    });
  }
  ui.resize(); hands(); return ui;
}
