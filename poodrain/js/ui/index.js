// Every screen and the HUD, as DOM in #ui, and the input (CONTRACT.md section 6). This file is the flow: which screen is up, what the buttons do,
// what the keys mean there. main owns the game: ui calls app.start / again / next / menu / pause / flip / skip.
//   title -> setup -> play <-> pause, play -> result -> play | setup | title;  'how' and 'settings' open from title or pause and go back there.
// Nothing here runs by itself: no timers, no loops, no endless animation (HEAT, CONTRACT.md 0.1).
import { el, num, safely, coarse, onCoarse } from './dom.js';
import { useApp, redrawPics } from './art.js';
import { createInput } from './input.js';
import { PAUSE_KEYS } from '../core/catalog.js';
import { createHud } from './hud.js';
import { createLoading, createTitle, createPause, createResult, createHow, createSettings } from './screens.js';
import { createSetup } from './setup.js';

const SIDE = ['how', 'settings'], OVER = ['pause', 'result'];
/* --u, the unit of ui.css. A screen lying down is about 1067 x 600 of them on a phone and 1250 x 703 on anything bigger; standing up it is 580 (a phone) to
   760 (a tablet) wide and never less than 860 high (.is-squat: under 1080). --s is one sheet unit: the HUD goes by the stage's layout. */
const SMALL = 0.625, ROOM = 1.5, WIDE = 1.28;

export function createUI(app) {
  useApp(app);
  const root = document.getElementById('ui') || document.body.appendChild(el('<div id="ui"></div>'));
  let screen = '', from = 'title', since = 0, drawn = null, starting = false;

  const input = createInput(app), hud = createHud(app, act, input), back = el('<div class="rb-back pf-table" hidden></div>');
  const screens = { loading: createLoading(), title: createTitle(app), setup: createSetup(app), pause: createPause(app), result: createResult(app), how: createHow(app), settings: createSettings(app) };
  root.textContent = ''; root.append(hud.node, back);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }

  // A clicked button must not keep the focus: Enter or Space would press it again.
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); if (e.target.id !== 'rbseed' && document.activeElement && document.activeElement.id === 'rbseed') document.activeElement.blur(); });
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });
  root.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('[data-turn],[data-vol]') && app.audio && app.audio.play) safely(() => app.audio.play('click')); }, true);

  /* Fingers. A button acts when the finger lifts off it, by itself and not through the browser's click: a second finger never gets a click, and
     somebody may be resting one on the screen. The click that a single finger does get afterwards is swallowed. */
  const downs = new Map(); let ate = -1e9;
  root.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { ate = -1e9; return; } const b = e.target.closest('button'); if (b) downs.set(e.pointerId, b); }, true);
  root.addEventListener('pointercancel', (e) => downs.delete(e.pointerId), true);
  root.addEventListener('pointerup', (e) => {
    const b = downs.get(e.pointerId); if (!b) return; downs.delete(e.pointerId); ate = performance.now();
    if (!b.disabled && b.isConnected && b.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click();
  }, true);
  window.addEventListener('click', (e) => { if (e.isTrusted && performance.now() - ate < 700 && !(e.target.closest && e.target.closest('a,input'))) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* Full screen, where a browser offers it to a finger (not on an iPhone: there, Add to Home Screen does it). */
  const doc = document, page = doc.documentElement, goFull = page.requestFullscreen || page.webkitRequestFullscreen, isFull = () => doc.fullscreenElement || doc.webkitFullscreenElement;
  const canFull = !!goFull && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled) !== false;
  const full = () => { try { if (isFull()) (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); else { const p = goFull.call(page); if (p && p.catch) p.catch(() => {}); } } catch { /* no harm done */ } };
  function paintHands() {
    root.classList.toggle('is-touch', coarse()); for (const n of root.querySelectorAll('.rb-full')) n.hidden = !(canFull && coarse()) || !!window.IN_APP;
    hud.hands(); const s = screens[screen]; if (s && s.repaint) safely(() => s.repaint());
  }
  onCoarse(paintHands);

  function show(name, data) {
    if (!screens[name] && name !== 'play') { console.warn('ui: no screen', name); name = 'title'; }
    const old = screens[screen]; if (old && old.leave && name !== screen) old.leave(); if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
    if (SIDE.includes(name) && !SIDE.includes(screen)) from = OVER.includes(screen) ? screen : 'title';
    if (name === 'title' || name === 'setup') { hud.forget(); from = 'title'; }
    if (name !== 'loading' && app.art && app.art !== drawn) { const first = !drawn; drawn = app.art; if (!first || app.art.icons) redrawPics(root); }      // the real pictures arrived after these were drawn
    screen = name; since = performance.now(); root.dataset.screen = name; if (name === 'play') hud.setGame(data || app.game);
    input.setOn(name === 'play', !!(app.game && app.game.mode === 'two'));
    for (const k in screens) screens[k].node.hidden = k !== name;
    const overGame = OVER.includes(name) || (SIDE.includes(name) && OVER.includes(from));
    back.hidden = name === 'play'; back.classList.toggle('veil', overGame); hud.node.hidden = name !== 'play';
    if (screens[name] && screens[name].enter) safely(() => screens[name].enter(data));
  }
  /** Into a race. (Two presses of the same button must not start two.) */
  async function begin(f) { if (starting) return; starting = true; try { if (!(await f())) console.warn('ui: the race did not start'); } catch (e) { console.warn('ui:', e); } starting = false; }

  function act(what) {
    switch (what) {
      case 'one': case 'two': show('setup', { mode: what }); break;
      case 'go': { const c = screens.setup.choice; begin(() => app.start(c)); break; }
      case 'again': begin(() => app.again()); break;
      case 'next': begin(() => app.next()); break;
      case 'setup': { const mode = (app.game || app.result || {}).mode || 'one'; if (app.menu) app.menu('setup'); show('setup', { mode }); break; }
      case 'title': case 'menu': if (screen === 'setup') show('title'); else if (app.menu) app.menu('title'); else show('title'); break;
      case 'how': case 'settings': show(what); break;
      case 'back': show(from, from === 'pause' ? app.game : from === 'result' ? app.result : undefined); break;
      case 'pause': app.pause(true); break;
      case 'resume': app.pause(false); break;
      case 'full': full(); break;
      default: break;
    }
  }

  const ui = {
    get screen() { return screen; },
    show,
    /** main has laid out the page again. */
    resize() {
      const v = app.view || {}, k = num(v.scale, 1), tall = !!v.upright, W = num(v.width, 1600 * k), H = num(v.height, 900 * k), small = tall || k < SMALL;
      const u = tall ? Math.min(W / Math.min(760, Math.max(580, W / 0.9)), H / 860) : small ? k * ROOM : k * WIDE, high = H / u;
      root.style.setProperty('--u', u + 'px'); root.style.setProperty('--s', k + 'px'); root.classList.toggle('is-small', !tall && k < SMALL);
      root.classList.toggle('is-upright', tall); root.classList.toggle('is-squat', tall && high < 1080); hud.replace();
    },
    update(race, stage, dt) { input.tick(); if (race && screen === 'play') hud.update(race, stage, dt); },
    overlay(ctx, race, stage, view) { if (race) hud.overlay(ctx, race, stage, view, screen === 'play'); },
    progress(f, label) { screens.loading.progress(f, label); },
    handle() {},      // nothing the race says is needed here since presses in the count stopped being kept for GO
    /** main asks here first, for every keydown and keyup; true = used. */
    key(e) {
      if (e.type === 'keyup') return false; const c = e.code;
      if (screen === 'play') { if (PAUSE_KEYS.includes(c) && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat) act('pause'); return true; } return input.key(e); }
      const s = screens[screen]; if (!s || screen === 'loading' || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back) act(s.back); return screen !== 'title'; }
      const focused = document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement);
      if (c === 'Enter' || c === 'Space') { if (focused) return false; if (!e.repeat && s.primary && !early()) act(s.primary); return true; }      // the button that has the focus is pressed by the browser
      return s.key ? s.key(e) : false;
    },
    input, hud,
  };

  const early = () => screen === 'result' && performance.now() - since < 1200;      // the hands are still at it when the result comes up, and now Enter and Space are theirs too
  /* Controllers (/menu/pad.js): its mark walks the menus, A presses, B backs out, Start is what Enter does; in a race every button but Start and Select
     is the one button (the d-pad too; not the sticks: a stick has a left and a right, and no press). Controller 1 is player 1, controller 2 player 2; with one player every controller is theirs. */
  if (window.pfPad) {
    const any = (down, k) => { if (down) input.press(Math.min(k, 1)); }; let pads = -1;
    window.pfPad.setup({
      playing: () => screen !== 'loading',
      menu: () => (screen === 'play' ? null : (screens[screen] || {}).node),
      home: () => { const s = screens[screen]; return s && s.primary ? s.node.querySelector(`[data-act="${s.primary}"]`) : null; },
      onPress: () => !early(),
      menuKeys: { start: (down) => { const s = screens[screen]; if (down && !early() && s && s.primary) act(s.primary); } },
      keys: { a: any, b: any, x: any, y: any, lb: any, rb: any, lt: any, rt: any, dleft: any, dright: any, dup: any, ddown: any, start: (down) => { if (down) act('pause'); } },
      onPads: (n) => { if (n < pads && screen === 'play') act('pause'); pads = n; paintHands(); },      // its battery died, or somebody tripped over the cable
    });
  }
  ui.resize(); paintHands(); show('loading');
  return ui;
}
