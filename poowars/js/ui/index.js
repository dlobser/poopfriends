// Every screen and the HUD, as DOM in #ui (CONTRACT.md section 8). This file is the flow: which screen is up, what the buttons do, what the keys mean
// there. main owns the game: ui calls app.start / retry / menu / pause. The pattern is poodrain/js/ui/index.js.
//   title -> setup -> play <-> pause, play -> result -> play | setup | title;  'how' and 'settings' open from title or pause and go back there.
// Nothing here runs by itself: no timers, no loops, no endless animation (HEAT, js/main.js).
import { el, num, safely, coarse, onCoarse } from './dom.js';
import { useApp, stalePics, fillPics } from './art.js';
import { createHud } from './hud.js';
import { createLoading, createTitle, createPause, createResult, createHow, createSettings } from './screens.js';
import { createSetup, createPlaces } from './setup.js';

const SIDE = ['how', 'settings'], OVER = ['pause', 'result'];
/* --u, the unit of ui.css. A screen lying down is about 1067 x 600 of them on a phone and 1250 x 703 on anything bigger; standing up it is 580 (a phone) to
   760 (a tablet) wide and never less than 860 high (.is-squat: under 1080). --s is one sheet unit: the HUD goes by those. */
const SMALL = 0.625, ROOM = 1.5, WIDE = 1.28;

export function createUI(app) {
  useApp(app);
  const root = document.getElementById('ui') || document.body.appendChild(el('<div id="ui"></div>'));
  let screen = '', from = 'title', since = 0, starting = false, pad = false, drawn = null;
  /** What is somebody playing with? 'mouse' (and keys), 'touch' or 'pad'. */
  app.how = () => (pad ? 'pad' : coarse() ? 'touch' : 'mouse');

  const hud = createHud(app, act), back = el('<div class="sw-back pf-table" hidden></div>');
  const screens = { loading: createLoading(), title: createTitle(app), setup: createSetup(app), pause: createPause(app), result: createResult(app), how: createHow(app), settings: createSettings(app) };
  screens.places = createPlaces(app, screens.setup);
  root.textContent = ''; root.append(hud.node, back);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }

  // A clicked button must not keep the focus: Enter or Space would press it again.
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); else if (k === 'places' && e.target.closest('[data-land]')) act('unplaces'); });
  root.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('[data-vol]') && app.audio && app.audio.play) safely(() => app.audio.play('click')); }, true);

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
  function paintHands() { root.classList.toggle('is-touch', coarse()); for (const n of root.querySelectorAll('.sw-full')) n.hidden = !(canFull && coarse()) || !!window.IN_APP; const s = screens[screen]; if (s && s.repaint) safely(() => s.repaint()); }
  onCoarse(() => { pad = false; paintHands(); });

  function show(name, data) {
    if (!screens[name] && name !== 'play') { console.warn('ui: no screen', name); name = 'title'; }
    if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
    if (SIDE.includes(name) && !SIDE.includes(screen)) from = OVER.includes(screen) ? screen : 'title'; if (name === 'title' || name === 'setup') from = 'title';
    if (name !== 'loading' && app.figures && app.figures !== drawn) { drawn = app.figures; stalePics(root); }      // the real pictures arrived after these were drawn
    screen = name; since = performance.now(); root.dataset.screen = name; if (name === 'play') hud.setPlay(data || app.play); else hud.letGo();
    for (const k in screens) screens[k].node.hidden = k !== name;
    const overGame = OVER.includes(name) || (SIDE.includes(name) && OVER.includes(from));
    back.hidden = name === 'play'; back.classList.toggle('veil', overGame); hud.node.hidden = name !== 'play'; hud.moved();
    if (screens[name] && screens[name].enter) safely(() => screens[name].enter(data)); if (screens[name]) fillPics(screens[name].node);
  }
  /** Into a match. (Two presses of the same button must not start two.) */
  async function begin(f) { if (starting) return; starting = true; try { if (!(await f())) console.warn('ui: the match did not start'); } catch (e) { console.warn('ui:', e); } starting = false; }

  function act(what) {
    switch (what) {
      case 'one': case 'two': show('setup', { two: what === 'two' }); break;
      case 'go': { const o = screens.setup.options(); begin(() => app.start(o)); break; }
      case 'again': begin(() => app.retry()); break;
      case 'rematch': begin(() => app.retry(true)); break;
      case 'places': show('places'); break;
      case 'unplaces': show('setup', { keep: true }); break;
      case 'setup': app.menu('setup'); break;
      case 'title': if (app.world) app.menu('title'); else show('title'); break;
      case 'how': case 'settings': show(what); break;
      case 'back': show(from, from === 'result' ? app.result : undefined); break;
      case 'pause': app.pause(true); break;
      case 'resume': app.pause(false); break;
      case 'full': full(); break;
      default: break;
    }
  }

  const ui = {
    get screen() { return screen; },
    show, hud,
    /** Controllers: js/pad.js says when one is in use. */
    usePad(on) { if (on !== pad) { pad = on; paintHands(); } },
    /** The result comes up while somebody may still be hammering a button. */
    early: () => screen === 'result' && performance.now() - since < 700,
    primary() { const s = screens[screen]; if (s && s.primary && !ui.early()) act(s.primary); },
    get home() { const s = screens[screen]; if (s && s.home) return s.home(); return s && s.primary ? s.node.querySelector(`[data-act="${s.primary}"]`) : null; },
    get menu() { return screen === 'play' ? hud.picking : (screens[screen] || {}).node; },
    back() { const s = screens[screen]; if (screen === 'play') act('pause'); else if (s && s.back) act(s.back); },
    /** main has laid out the page again. */
    resize() {
      const v = app.view, k = num(v.scale, 1), tall = !!v.upright, small = tall || k < SMALL, u = tall ? Math.min(v.width / Math.min(760, Math.max(580, v.width / 0.9)), v.height / 860) : small ? k * ROOM : k * WIDE, high = v.height / u;
      app.uiBig = k < SMALL ? 1.3 : 1; root.style.setProperty('--u', u + 'px'); root.style.setProperty('--s', k + 'px'); root.classList.toggle('is-small', !tall && k < SMALL);
      root.classList.toggle('is-upright', tall); root.classList.toggle('is-squat', tall && high < 1080); hud.moved();
    },
    update(world, dt) { if (world && screen === 'play') hud.update(world, dt); },
    overlay(ctx, world) { if (world && screen === 'play') hud.overlay(ctx, world); },
    progress(f, label) { screens.loading.progress(f, label); },
    handle(events, world) { hud.handle(events, world); },
    /** main asks here first, for every keydown; true = used. */
    key(e) {
      const c = e.code; if (!e.pfPad) pad = false;
      if (screen === 'play') { if (hud.picking && /^Digit[1-3]$/.test(c)) { if (!e.repeat) hud.choose(+c[5] - 1); return true; } return false; }
      const s = screens[screen]; if (!s || screen === 'loading' || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back) act(s.back); return screen !== 'title'; }
      if (s.key && s.key(e)) return true;
      if (c === 'Enter' || c === 'Space') { if (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement)) return false; if (!e.repeat) ui.primary(); return true; }      // the button that has the focus is pressed by the browser
      return c === 'KeyR';        // main's restart must not fire from a screen on top of the game
    },
  };
  ui.resize(); paintHands(); show('loading');
  return ui;
}
