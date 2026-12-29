// Every screen and the HUD, as DOM in #ui, and the input (CONTRACT.md section 6). This file is the flow: which screen is up, what the
// buttons do, what the keys mean there. main owns the game: ui calls app.start / again / menu / pause / press / skip.
//   title -> setup -> play <-> pause, play -> result -> play | setup | title;  'how' and 'settings' open from title or pause and go back
//   to where they came from; 'keys' opens from settings, 'timing' from settings or from the result.
import { el, num, safely, coarse, onCoarse } from './dom.js';
import { useApp, stalePics, fillPics } from './art.js';
import { createKeys } from './keys.js';
import { createInput } from './input.js';
import { createPads } from './pads.js';
import { createHud } from './hud.js';
import { createBackdrop, createLoading, createTitle, createPause, createResult, createHow, createSettings, createKeysScreen } from './screens.js';
import { createSetup } from './setup.js';
import { createTiming } from './timing.js';
import { createWipe } from './wipe.js';

const SIDE = ['how', 'settings', 'keys', 'timing'], OVER = ['pause', 'result'];
/* --u, the unit of ui.css. A screen lying down is about 1067 x 600 of them on a phone and 1250 x 703 on anything bigger; standing up it is 580 (a phone) to
   760 (a tablet) wide and never less than 860 high (.is-squat: under 1080). --s is one sheet unit: the HUD goes by the stage's layout. */
const SMALL = 0.625, ROOM = 1.5, WIDE = 1.28;

export function createUI(app) {
  useApp(app);
  const root = document.getElementById('ui') || document.body.appendChild(el('<div id="ui"></div>'));
  let screen = '', from = 'title', timingFrom = 'settings', gameData = null, resultData = null, busy = false, opened = false, since = 0;

  const keys = createKeys(app), input = createInput(app, keys),
    pads = createPads(app, { mode: () => (wipe.on ? '' : screen === 'play' ? 'race' : screen === 'timing' && screens.timing.tapping ? 'tap' : ''), press: input.pad, tap: (stamp) => screens.timing.tap(stamp), lost: () => act('pause'), idle: () => hush() }),
    hud = createHud(app, (what) => act(what), keys, input, pads), wipe = createWipe(), back = createBackdrop();
  const screens = { loading: createLoading(), title: createTitle(app, pads), setup: createSetup(app, keys, (what) => act(what), pads), pause: createPause(app, keys, pads), result: createResult(app, input), how: createHow(app, keys, pads), settings: createSettings(app), keys: createKeysScreen(app, keys, pads), timing: createTiming(app, pads) };
  root.textContent = ''; root.append(hud.node, back);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }
  root.append(wipe.node);

  // A clicked button must not keep the focus: Enter or Space would press it again.
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });
  root.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('[data-animal],[data-vol],[data-song],[data-act=taps]') && app.audio && app.audio.play) safely(() => app.audio.play('click')); }, true);

  /* Fingers. A button acts when the finger lifts off it, by itself and not through the browser's click: a second finger never
     gets a click, and somebody may be resting one on the screen. The click that a single finger does get afterwards is swallowed. */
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
  function paintFingers() { root.classList.toggle('is-touch', coarse()); for (const n of root.querySelectorAll('.ru-full')) n.hidden = !(canFull && coarse()) || !!window.IN_APP; }
  onCoarse(paintFingers); paintFingers();

  function show(name, data) {
    if (!screens[name] && name !== 'play') { console.warn('ui: no screen', name); name = 'title'; }
    const old = screens[screen]; if (old && old.leave) old.leave();
    if (SIDE.includes(name) && !SIDE.includes(screen)) from = OVER.includes(screen) ? screen : 'title'; if (name === 'timing') timingFrom = screen === 'settings' ? 'settings' : 'from';
    if (name === 'title' || name === 'setup') { hud.forget(); gameData = null; from = 'title'; }
    if ((name === 'play' || name === 'pause') && data) gameData = data; if (name === 'result' && data) resultData = data; if (screen === 'timing' && from !== 'pause' && app.audio && app.audio.music) safely(() => app.audio.music('title'));          // the check had silenced it
    screen = name; since = performance.now(); root.dataset.screen = name;
    if (name === 'play') { hud.setGame(gameData); if (busy && !opened) { opened = true; ui.wipe(false); } }
    input.setOn(name === 'play', !!(gameData && gameData.mode === 'two'));
    for (const k in screens) screens[k].node.hidden = k !== name; mum.hidden = true;
    const overGame = name === 'pause' || name === 'result' || (SIDE.includes(name) && OVER.includes(from));
    back.hidden = name === 'play' || overGame; hud.node.hidden = name !== 'play'; root.classList.toggle('is-over-game', overGame);
    for (const k in screens) if (k !== 'loading') { screens[k].node.classList.toggle('pf-table', overGame); screens[k].node.classList.toggle('veil', overGame); }      // over the game: a see-through sheet of the kit's clay
    if (screens[name]) safely(() => screens[name].enter && screens[name].enter(data));
  }

  /** Into a race through the water: the song is made ready while it is covered, and the drain opens as soon as the race is there, before the count-in. */
  async function plunge(song, f) {
    if (busy) return; busy = true; opened = false;
    try { await ui.wipe(true); if (app.audio && app.audio.prepare) await Promise.race([Promise.resolve(safely(() => app.audio.prepare(song))).catch(() => {}), new Promise((ok) => setTimeout(ok, 8000))]); if (!(await f())) console.warn('ui: the race did not start'); } catch (e) { console.warn('ui:', e); }
    busy = false; if (!opened) await ui.wipe(false);
  }

  function act(what) {
    switch (what) {
      case 'one': case 'two': case 'solo': show('setup', { mode: what }); break;
      case 'go': { const c = screens.setup.choice; plunge(c.song, () => app.start(c)); break; }
      case 'again': plunge((app.game || {}).song, () => app.again()); break;
      case 'setup': { const mode = (app.game || gameData || {}).mode || (app.result || {}).mode || 'one'; if (app.menu) app.menu('setup'); show('setup', { mode }); break; }
      case 'title': case 'menu': if (screen === 'setup') show('title'); else { if (app.menu) app.menu('title'); if (screen !== 'title') show('title'); } break;
      case 'how': case 'settings': case 'keys': case 'timing': show(what); break;
      case 'back': if (screen === 'keys' || (screen === 'timing' && timingFrom === 'settings')) show('settings'); else show(from, from === 'pause' ? gameData : from === 'result' ? resultData : undefined); break;
      case 'pause': input.release(); app.pause(true); break;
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
      root.style.setProperty('--u', u + 'px'); root.style.setProperty('--s', k + 'px'); root.classList.toggle('is-small', k < SMALL);
      root.classList.toggle('is-upright', tall); root.classList.toggle('is-squat', tall && high < 1080); hud.replace();
    },
    update(race, stage, dt) { input.tick(); if (race && screen === 'play') hud.update(race, stage, dt); },
    overlay(ctx, race, stage) { if (race && screen === 'play') hud.overlay(ctx, race, stage); },
    progress(f, label) { screens.loading.progress(f, label); },
    /** nothing to do: the HUD reads the race itself */
    handle() {},
    /** true: water swirls in until the sheet is covered; false: it goes down the drain. Promises, kept by the clock. */
    wipe(on) { const was = wipe.on, p = wipe.run(!!on); if (on && !was && app.audio && app.audio.play) safely(() => app.audio.play('swirl')); return p; },
    get wiping() { return wipe.on; },
    still: wipe.still,
    /** main asks here first, for every keydown and keyup; true = used. */
    key(e) {
      const c = e.code; if (e.type === 'keyup') return input.key(e);
      if (wipe.on) return !/^F\d+$/.test(c) && !e.ctrlKey && !e.metaKey;
      const s = screens[screen];
      if (s && s.take && s.take(c, e)) return true;
      if (screen === 'play') { if (c === 'Escape' || c === 'KeyP') { if (!e.repeat) act('pause'); return true; } return input.key(e); }
      if (!s || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back) act(s.back); return true; }
      const focused = document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement);
      if (c === 'Enter' || c === 'Space') { if (focused) return false; if (!e.repeat && s.primary) act(s.primary); return true; }      // the button that has the focus is pressed by the browser
      return s.key ? s.key(e) : false;
    },
    /** The real pictures have arrived after a screen was drawn: draw them again. */
    refresh() { stalePics(root); fillPics(root); },
    keys, input, pads,
  };

  /* A controller. In a menu the site's helper moves its mark over the buttons (A presses, B is Escape, Start is what Enter does). In a race it only pauses: the
     beat is read by pads.js. Choosing for two is neither: every controller moves its own friend (setup.js). */
  pads.onChange(() => { const s = screens[screen]; if (s && s.repaint) safely(() => s.repaint()); });
  /* A browser may keep the sound locked until there has been a click or a key, and a controller's button may not count as one. Then say so: this is a game about a beat. */
  const mum = el('<p class="ru-mum pf-toast" hidden>No sound yet: your browser wants one click or key press first.</p>'); root.append(mum); let locked = 0;
  function hush() {
    const c = app.audio && app.audio.desk && app.audio.desk.ctx, off = !!c && c.state === 'suspended' && pads.using && !wipe.on && ['title', 'setup', 'pause'].includes(screen);
    if (!off) locked = 0; else locked ||= performance.now(); mum.hidden = !off || performance.now() - locked < 900;
  }
  const early = () => screen === 'result' && performance.now() - since < 600;      // the hands are still playing when the result comes up
  const padKey = (name) => (down, k) => {
    if (!down) return; if (screen === 'setup') screens.setup.pad(name, k);
    else if (screen === 'play') { if (name === 'start' || name === 'select') act('pause'); } else if (screen === 'timing' && name === 'b') act('back');
  };
  if (window.pfPad) window.pfPad.setup({
    playing: () => screen !== 'loading' && !wipe.on,
    menu: () => (screen === 'play' || (screen === 'setup' && screens.setup.two) || (screen === 'timing' && screens.timing.tapping) ? null : (screens[screen] || {}).node),
    home: () => (screen === 'title' || screen === 'keys' ? screens[screen].node.querySelector(`[data-act="${screens[screen].primary}"]`) : null),
    skip: '.ru-tapper', onPress: () => !early(),
    menuKeys: { start: (down) => { const s = screens[screen]; if (down && !early() && s && s.primary) act(s.primary); } },
    keys: Object.fromEntries(['a', 'b', 'lb', 'rb', 'lt', 'rt', 'up', 'down', 'left', 'right', 'start', 'select'].map((n) => [n, padKey(n)])),
  });
  ui.resize(); show('loading');
  return ui;
}
