// Every screen and the HUD, as DOM in #ui, and the input (CONTRACT.md). From poohockey/js/ui/index.js. This file is the flow: which screen is up, what the buttons do,
// what the keys mean there. main owns the game: ui calls app.start / again / menu / pause / zoom / map, and writes run.hands (input.js).
//   title -> setup -> play <-> pause, play -> result -> play | setup | title;  'how' and 'settings' open from title or pause and go back there.
// Nothing here runs by itself: no timers, no loops, no endless animation (HEAT).
import { el, num, safely, coarse, onCoarse } from './dom.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createLoading, createTitle, createPause, createResult, createHow, createSettings } from './screens.js';
import { createSetup } from './setup.js';
import { createDebug } from './debug.js';

const SIDE = ['how', 'settings'], OVER = ['pause', 'result'];
/* --u, the unit of ui.css. A screen lying down is about 1067 x 600 of them on a phone and 1250 x 703 on anything bigger; standing up it is 580 (a phone) to
   760 (a tablet) wide and never less than 860 high (.is-squat: under 1080). --s is one sheet unit: the HUD goes by the stage's layout. */
const SMALL = 0.625, ROOM = 1.5, WIDE = 1.28;

export function createUI(app) {
  const root = document.getElementById('ui') || document.body.appendChild(el('<div id="ui"></div>'));
  let screen = '', from = 'title', since = 0, starting = false;

  const input = createInput(app), hud = createHud(app, act), back = el('<div class="pg-back pf-table" hidden></div>');
  const screens = { loading: createLoading(), title: createTitle(app), setup: createSetup(app), pause: createPause(app), result: createResult(app), how: createHow(app), settings: createSettings(app) };
  root.textContent = ''; root.append(hud.node, back);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); } const debug = createDebug(app, root);

  // A clicked button must not keep the focus: Enter or Space would press it again.
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });
  root.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('[data-vol],.pg-hud button') && app.audio && app.audio.play) safely(() => app.audio.play('click')); }, true);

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
    root.classList.toggle('is-touch', coarse()); for (const n of root.querySelectorAll('.pg-full')) n.hidden = !(canFull && coarse()) || !!window.IN_APP;
    hud.hands(); const s = screens[screen]; if (s && s.repaint) safely(() => s.repaint());
  }
  onCoarse(paintHands);

  function show(name, data) {
    if (!screens[name] && name !== 'play') { console.warn('ui: no screen', name); name = 'title'; }
    const old = screens[screen]; if (old && old.leave && name !== screen) old.leave(); if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
    if (SIDE.includes(name) && !SIDE.includes(screen)) from = OVER.includes(screen) ? screen : 'title';
    if (name === 'title' || name === 'setup') from = 'title';
    screen = name; since = performance.now(); root.dataset.screen = name; if (name === 'play') hud.setGame(data || app.game);
    input.setOn(name === 'play');
    for (const k in screens) screens[k].node.hidden = k !== name;
    const overGame = OVER.includes(name) || (SIDE.includes(name) && OVER.includes(from));
    back.hidden = name === 'play'; back.classList.toggle('veil', overGame); hud.node.hidden = name !== 'play';
    if (screens[name] && screens[name].enter) safely(() => screens[name].enter(data));
  }
  /** Into a match. (Two presses of the same button must not start two.) */
  async function begin(f) { if (starting) return; starting = true; try { if (!(await f())) console.warn('ui: the match did not start'); } catch (e) { console.warn('ui:', e); } starting = false; }

  function act(what) {
    switch (what) {
      case 'one': show('setup'); break;
      case 'go': { const c = screens.setup.choice; begin(() => app.start(c)); break; }
      case 'again': begin(() => app.again()); break;
      case 'onward': begin(() => app.onward()); break;
      case 'setup': { if (app.menu) app.menu('setup'); else show('setup'); break; }
      case 'title': case 'menu': if (screen === 'setup') show('title'); else if (app.menu) app.menu('title'); else show('title'); break;
      case 'how': case 'settings': show(what); break;
      case 'back': show(from, from === 'pause' ? app.game : from === 'result' ? app.result : undefined); break;
      case 'pause': app.pause(true); break;
      case 'closer': app.zoom(app.zoom() - 1); break;
      case 'wider': app.zoom(app.zoom() + 1); break;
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
      root.classList.toggle('is-upright', tall); root.classList.toggle('is-squat', tall && high < 1080);
    },
    /** before every step of a run: the keys and the sticks */
    tick(dt) { input.tick(); if (debug) debug.tick(dt); },
    labels() { if (debug) debug.paint(); },
    zoomed(i) { hud.zoomed(i); },
    progress(f, label) { screens.loading.progress(f, label); },
    handle(events, run, dt) { hud.handle(events, run, dt); },
    /** main asks here first, for every keydown and keyup; true = used. */
    key(e) {
      const c = e.code; if (e.type === 'keyup') { if (c === 'KeyM') app.map(false); if (debug) debug.key(e); input.key(e); return false; }
      if (screen === 'play') { if (c === 'Escape' || c === 'KeyP') { if (c === 'KeyP' && debug) return debug.key(e); if (!e.repeat) act('pause'); return true; }
        if (c === 'Minus' || c === 'NumpadSubtract' || c === 'Equal' || c === 'NumpadAdd') { if (!e.ctrlKey && !e.metaKey) { act(/Minus|Sub/.test(c) ? 'wider' : 'closer'); return true; } return false; }
        if (c === 'KeyM') { app.map(true); return true; } if (debug && !e.ctrlKey && debug.key(e)) return true; return input.key(e); }
      const s = screens[screen]; if (!s || screen === 'loading' || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back) act(s.back); return screen !== 'title'; }
      const focused = document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement);
      if (c === 'Enter' || c === 'Space') { if (focused) return false; if (!e.repeat && s.primary && !early()) act(s.primary); return true; }      // the button that has the focus is pressed by the browser
      return s.key ? s.key(e) : false;
    },
    input, hud, debug,
  };

  let a = false; const early = () => screen === 'result' && performance.now() - since < 600;      // the hands are still steering when the result comes up
  /* the wheel steps the zoom, a notch at a time */
  let wheel = 0, wheelAt = 0; window.addEventListener('wheel', (e) => { if (screen !== 'play' || e.ctrlKey) return; const t = performance.now(); if (t - wheelAt > 250) wheel = 0; wheelAt = t; wheel += e.deltaY; if (Math.abs(wheel) >= 60) { act(wheel > 0 ? 'wider' : 'closer'); wheel = 0; } }, { passive: true });
  /* Controllers (/menu/pad.js): its mark walks the menus, A presses, B backs out, Start is what Enter does; in the air the left stick (or the d-pad) flies,
     A is the poop, the bumpers zoom and Select shows the whole park while it is held. Any controller will do. */
  if (window.pfPad) {
    let pads = -1; window.pfPad.setup({
      playing: () => screen !== 'loading', menu: () => (screen === 'play' ? null : (screens[screen] || {}).node), home: () => { const s = screens[screen]; return s && s.primary ? s.node.querySelector(`[data-act="${s.primary}"]`) : null; }, onPress: () => !early(),
      menuKeys: { start: (down) => { const s = screens[screen]; if (down && !early() && s && s.primary) act(s.primary); } },
      keys: { lb: (down) => { if (down) act('wider'); }, rb: (down) => { if (down) act('closer'); }, select: (down) => app.map(down), a: (down) => { a = down; }, start: (down) => { if (down) act('pause'); } },
      stick: (k, p) => { const x = (p.dright ? 1 : 0) - (p.dleft ? 1 : 0), y = (p.ddown ? 1 : 0) - (p.dup ? 1 : 0); if (k > 0 && !(Math.hypot(p.lx, p.ly) > 0.2 || x || y || a)) return; input.stick(x || y ? x : num(p.lx), x || y ? y : num(p.ly), a); },
      onPads: (n) => { if (n < pads && screen === 'play') act('pause'); pads = n; a = false; input.padsOff(); paintHands(); },      // its battery died, or somebody tripped over the cable
    });
  }
  ui.resize(); paintHands(); show('loading');
  return ui;
}
