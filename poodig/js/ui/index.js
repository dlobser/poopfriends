// Every screen and the HUD, as DOM in #ui, and the input (CONTRACT.md). This file is the flow: which screen is up, what the buttons do,
// what the keys mean there. main owns the game: ui calls app.start / again / menu / pause, and write(world) puts every hand into it.
//   title -> play (one or two) <-> pause, play -> result -> play | title;  'how' and 'settings' open from title or pause and go back there; 'friends' from the title.
//   Before the very first game How to play comes up by itself, once (save.seen.how). Not with ?fresh, where every game is the first: there only with &first.
// Nothing here runs by itself: no timers, no loops, no endless animation (HEAT).
import { el, num, safely, coarse, onCoarse } from './dom.js';
import { FEEL } from '../core/catalog.js';
import { createInput } from '../core/input.js';
import { LIGHT } from './art.js';
import { createTouch } from './touch.js';
import { createHud } from './hud.js';
import { createLoading, createTitle, createFriends, createPause, createResult, createHow, createSettings } from './screens.js';

const SIDE = ['how', 'settings'], OVER = ['pause', 'result'];
/* --u, the unit of ui.css. A screen lying down is about 1067 x 600 of them on a phone and 1250 x 703 on anything bigger; standing up it is 580 (a phone) to
   760 (a tablet) wide and never less than 860 high (.is-squat: under 1080). --s is one sheet unit: the HUD goes by the stage's layout. */
const SMALL = 0.625, ROOM = 1.5, WIDE = 1.28;

export function createUI(app) {
  const root = document.getElementById('ui') || document.body.appendChild(el('<div id="ui"></div>'));
  let screen = '', from = 'title', since = 0, starting = false, going = 1;

  const input = app.input = createInput(app), touch = createTouch(app, input), hud = createHud(app, act), back = el('<div class="pc-back pf-table" hidden></div>');
  const screens = { loading: createLoading(), title: createTitle(app), friends: createFriends(app, () => act('title')), pause: createPause(app), result: createResult(app), how: createHow(app), settings: createSettings(app) };
  root.textContent = ''; root.append(el(LIGHT), touch.node, hud.node, back);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }

  // A clicked button must not keep the focus: Enter or Space would press it again.
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });
  root.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('[data-vol]') && app.audio && app.audio.play) safely(() => app.audio.play(e.target.closest('[data-act=one],[data-act=two],[data-act=go],[data-act=again]') ? 'start' : 'click')); }, true);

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
    root.classList.toggle('is-touch', coarse()); for (const n of root.querySelectorAll('.pc-full')) n.hidden = !(canFull && coarse()) || !!window.IN_APP;
    touch.paint(); hud.hands(); const s = screens[screen]; if (s && s.repaint) safely(() => s.repaint());
  }
  onCoarse(paintHands); FEEL.shake = num(app.save.shake, 1);

  function show(name, data) {
    if (!screens[name] && name !== 'play') { console.warn('ui: no screen', name); name = 'title'; }
    const old = screens[screen]; if (old && old.leave && name !== screen) old.leave(); if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
    if (SIDE.includes(name) && !SIDE.includes(screen)) from = OVER.includes(screen) ? screen : 'title';
    if (name === 'title') from = 'title'; if (name === 'title' && old !== screens.friends && old !== screens.how && old !== screens.settings) input.order.length = 0;
    screen = name; since = performance.now(); root.dataset.screen = name; if (name === 'play') hud.setGame(data || app.game);
    input.setOn(name === 'play', app.game ? app.game.people : []); touch.setOn(name === 'play');
    for (const k in screens) screens[k].node.hidden = k !== name;
    const overGame = OVER.includes(name) || (SIDE.includes(name) && OVER.includes(from));
    back.hidden = name === 'play'; back.classList.toggle('veil', overGame); hud.node.hidden = name !== 'play';
    if (screens[name] && screens[name].enter) safely(() => screens[name].enter(data));
  }
  /** Into a game. (Two presses of the same button must not start two.) */
  async function begin(f) { if (starting) return; starting = true; try { if (!(await f())) console.warn('ui: the game did not start'); } catch (e) { console.warn('ui:', e); } starting = false; }

  const asked = () => !app.save.seen.how && (!app.params.has('fresh') || app.params.has('first'));
  function act(what) {
    if (screen === 'result' && performance.now() - since < 200) return;      // a thumb that was still pooping
    switch (what) {
      case 'one': case 'two': going = what === 'two' ? 2 : 1; if (asked()) show('how', { first: true }); else begin(() => app.start({ players: going })); break;
      case 'go': begin(() => app.start({ players: going })); break;
      case 'friend0': case 'friend1': show('friends', { k: +what[6] }); break;
      case 'again': begin(() => (screen === 'result' ? app.start({ ...app.game, seed: 0, cake: 1 }) : app.again())); break;
      case 'carry': begin(() => app.start({ ...app.game, seed: 0, cake: app.result ? app.result.n : 1 })); break;      // three new lives and no points, in the cake he got to
      case 'title': case 'menu': if (screen === 'friends') show('title'); else if (app.menu) app.menu('title'); else show('title'); break;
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
      root.classList.toggle('is-upright', tall); root.classList.toggle('is-squat', tall && high < 1080); hud.place(); touch.place();
    },
    /** right before the game steps: every hand into world.hands */
    write(w) { input.write(w); },
    progress(f, label) { screens.loading.progress(f, label); },
    handle(events, w) { hud.handle(events, w); touch.show(w); },
    /** main asks here first, for every keydown and keyup; true = used. */
    key(e) {
      const c = e.code; if (e.type === 'keyup') { input.key(e); return false; }
      if (screen === 'play') { if (c === 'Escape' || c === 'KeyP') { if (!e.repeat) act('pause'); return true; } return (!e.repeat && app.tryKey && app.tryKey(c)) || input.key(e); }
      const s = screens[screen]; if (!s || screen === 'loading' || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back) act(s.back); return screen !== 'title'; }
      const focused = document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement);
      if (c === 'Enter' || c === 'Space') { if (focused) return false; if (!e.repeat && s.primary && !early()) act(s.primary); return true; }      // the button that has the focus is pressed by the browser
      return s.key ? s.key(e) : false;
    },
    input, hud,
  };

  const early = () => screen === 'result' && performance.now() - since < 600;      // the hands are still steering when the result comes up
  /* Controllers (/menu/pad.js): its mark walks the menus, A presses, B backs out, Start is what Enter does. On the title every controller that
     presses something joins: they are handed to player 1, 2 in that order (js/core/input.js). In a game every controller goes to input.pad(). */
  if (window.pfPad) {
    let pads = -1; const here = () => { let fresh = false; if (screen === 'title') for (const i of input.pressing()) if (input.join(i)) fresh = true; return fresh; }, any = (down) => { if (down) here(); };
    window.pfPad.setup({
      playing: () => screen !== 'loading',
      menu: () => (screen === 'play' ? null : (screens[screen] || {}).node),
      home: () => { const s = screens[screen]; if (s && s.home) return s.home(); return s && s.primary ? s.node.querySelector(`[data-act="${s.primary}"]`) : null; },
      onPress: () => { here(); return !early(); },
      menuKeys: { start: (down) => { if (!down) return; here(); const s = screens[screen]; if (!early() && s && s.primary) act(s.primary); }, x: any, y: any, lb: any, rb: any, up: any, down: any, left: any, right: any },
      keys: { start: (down) => { if (down) act('pause'); } },
      stick: (k, p) => input.pad(k, p),
      onPads: (n) => { if (n < pads) { input.padsGone(); if (screen === 'play') act('pause'); } pads = n; paintHands(); },      // its battery died, or somebody tripped over the cable
    });
  }
  ui.resize(); paintHands(); show('loading');
  return ui;
}
