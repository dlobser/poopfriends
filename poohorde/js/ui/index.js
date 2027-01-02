// Every screen and the HUD, as DOM in #ui, and the input (CONTRACT.md section 7). This file is the flow: which screen is up, what the buttons do, what
// the keys mean there. main owns the game: ui calls app.start / resume / again / menu / pause / move / big / pick / reroll / skip.
//   title -> setup -> play <-> break, play <-> pause, play -> result -> play | setup | title;  'how' and 'settings' open from title or pause and go back to
//   where they came from; 'keys' opens from settings. The pause over a break is this module's own: main only pauses a wave, and a break waits anyway.
import { el, num, safely, coarse, onCoarse, padOn, setPad } from './dom.js';
import { useApp, stalePics, fillPics } from './art.js';
import { createKeys } from './keys.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createBackdrop, createLoading, createTitle, createPause, createResult, createHow, createSettings, createKeysScreen } from './screens.js';
import { createSetup } from './setup.js';
import { createBreak } from './break.js';
import { createWipe } from './wipe.js';

const SIDE = ['how', 'settings', 'keys'];
/* --u, the unit of ui.css. A screen lying down is about 1067 x 600 of them on a phone and 1250 x 703 on anything bigger; standing up it is 580 (a phone) to
   760 (a tablet) wide and never less than 860 high (.is-squat: under 1180). */
const SMALL = 0.625, ROOM = 1.5, WIDE = 1.28;

export function createUI(app) {
  useApp(app);
  const root = document.getElementById('ui') || document.body.appendChild(el('<div id="ui"></div>'));
  let screen = '', from = 'title', gameData = null, resultData = null, busy = false, opened = false, resting = false, since = 0;          // resting: the pause (or what opened from it) is over a break

  const keys = createKeys(app), input = createInput(app, keys, { pad: (p, what) => padPress(p, what), pause: () => act('pause') }), hud = createHud(app, (what) => act(what), keys, input), wipe = createWipe(), back = createBackdrop();
  const screens = { loading: createLoading(), title: createTitle(app), setup: createSetup(app, keys, (what) => act(what), input), break: createBreak(app, keys, input), pause: createPause(app, keys, input), result: createResult(app), how: createHow(app, keys), settings: createSettings(app), keys: createKeysScreen(app, keys) };
  root.classList.add('pf-label');          // any class of the kit will do: its shadows are then known everywhere in #ui, the HUD too
  root.textContent = ''; root.append(back, hud.node);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }
  root.append(wipe.node);

  // A clicked button must not keep the focus: Enter or Space would press it again.
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });
  root.addEventListener('click', (e) => { if (e.target.closest('[data-act],[data-bind],[data-q]') && app.audio && app.audio.play) safely(() => app.audio.play('click')); }, true);

  /* Fingers. A button acts when the finger lifts off it, by itself and not through the browser's click: a second finger never gets a click, and somebody
     may be resting one on the screen. The click that a single finger does get afterwards is swallowed. (The Big One buttons act on the way down: input.js.) */
  const downs = new Map(); let ate = -1e9;
  root.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { ate = -1e9; return; } const b = e.target.closest('button'); if (b && !b.dataset.big) downs.set(e.pointerId, b); }, true);
  root.addEventListener('pointercancel', (e) => downs.delete(e.pointerId), true);
  root.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') ate = performance.now(); const b = downs.get(e.pointerId); if (!b) return; downs.delete(e.pointerId);
    if (!b.disabled && b.isConnected && b.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click();
  }, true);
  window.addEventListener('click', (e) => { if (e.isTrusted && performance.now() - ate < 700 && !(e.target.closest && e.target.closest('a,input'))) { e.preventDefault(); e.stopPropagation(); } }, true);
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-big]'); if (b && e.isTrusted && app.big) safely(() => app.big(+b.dataset.big)); });          // with a mouse, on a machine that has both

  /* Full screen, where a browser offers it to a finger (not on an iPhone: there, Add to Home Screen does it). */
  const doc = document, page = doc.documentElement, goFull = page.requestFullscreen || page.webkitRequestFullscreen, isFull = () => doc.fullscreenElement || doc.webkitFullscreenElement;
  const canFull = !!goFull && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled) !== false;
  const full = () => { try { if (isFull()) (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); else { const p = goFull.call(page); if (p && p.catch) p.catch(() => {}); } } catch { /* no harm done */ } };
  function paintFingers() { root.classList.toggle('is-touch', coarse()); root.classList.toggle('is-pad', padOn()); for (const n of root.querySelectorAll('.sk-full')) n.hidden = !(canFull && coarse()) || !!window.IN_APP; }
  onCoarse(paintFingers); paintFingers();

  const inBreak = () => !!(app.run && app.run.state && app.run.state.phase === 'break');
  function show(name, data) {
    if (!screens[name] && name !== 'play') { console.warn('ui: no screen', name); name = 'title'; }
    const old = screens[screen]; if (old && old.leave) old.leave();
    if (SIDE.includes(name) && !SIDE.includes(screen)) from = screen === 'pause' ? 'pause' : 'title';
    if (name === 'title' || name === 'setup') { hud.forget(); screens.break.forget(); gameData = null; from = 'title'; }
    if ((name === 'play' || name === 'pause' || name === 'break') && data) gameData = data; if (name === 'result' && data) resultData = data;
    if (name === 'pause') resting = inBreak(); else if (!SIDE.includes(name)) resting = false;
    screen = name; since = performance.now(); root.dataset.screen = name;
    if (name === 'play') { hud.setGame(gameData); if (busy && !opened) { opened = true; ui.wipe(false); } }
    for (const k in screens) screens[k].node.hidden = k !== name;
    const overGame = name === 'pause' || name === 'break' || name === 'result' || (SIDE.includes(name) && from === 'pause');
    back.hidden = name === 'play' || overGame; hud.node.hidden = name !== 'play'; for (const k of SIDE) for (const c of ['pf-table', 'veil']) screens[k].node.classList.toggle(c, overGame);          // over a game they bring their own see-through sheet; from the title they lie on the backdrop
    input.setOn(name === 'play', name === 'setup' ? (data && data.mode ? data.mode === 'two' : screens.setup.two) : !!(gameData && gameData.two) || !!(app.run && app.run.players && app.run.players.length > 1));
    if (screens[name]) safely(() => screens[name].enter && screens[name].enter(data));
  }

  /** Into a run through the water: it is started while the sheet is covered, and the drain opens as soon as it is there. */
  async function plunge(f) {
    if (busy) return; busy = true; opened = false;
    try { await ui.wipe(true); if (!(await f())) { console.warn('ui: the run did not start'); if (screen !== 'play') show('title'); } } catch (e) { console.warn('ui:', e); }
    busy = false; if (!opened) await ui.wipe(false);
  }

  function act(what) {
    switch (what) {
      case 'one': case 'two': show('setup', { mode: what }); break;
      case 'carry': plunge(() => app.resume()); break;
      case 'go': { const c = screens.setup.choice; plunge(() => app.start(c)); break; }
      case 'again': plunge(() => app.again()); break;
      case 'retry': plunge(() => app.retry()); break;
      case 'setup': { const two = !!(app.game || gameData || resultData || {}).two; if (app.menu) app.menu('setup'); show('setup', { mode: two ? 'two' : 'one' }); break; }
      case 'title': if (screen === 'setup') show('title'); else { if (app.menu) app.menu('title'); if (screen !== 'title') show('title'); } break;
      case 'how': case 'settings': case 'keys': show(what); break;
      case 'back': if (screen === 'keys') show('settings'); else show(from, from === 'pause' ? gameData : undefined); break;
      case 'pause': if (screen === 'break') show('pause', gameData); else if (screen === 'play') { input.release(); if (app.pause) app.pause(true); } break;
      case 'resume': if (resting && inBreak()) show('break', gameData); else if (app.pause) app.pause(false); break;
      case 'full': full(); break;
      default: break;
    }
  }
  /** A controller where friends are chosen and in the break: there it does what the keys do, two players at once. */
  function padPress(p, what) {
    if (wipe.on) return; const s = screens[screen]; if (!s || (window.pfPad && !s.press)) return; if (s.press && (s.pad || s.press)(p, what)) return;
    if (what === 'back' || (what === 'start' && (screen === 'pause' || screen === 'break'))) { if (s.back) act(s.back); } else if ((what === 'big' || what === 'start') && s.primary) act(s.primary); else if (what === 'down' && screen === 'title') act('two');
  }

  /* Every other screen with a controller: the site's helper (/menu/pad.js, see /menu/PAD.md) moves a mark over the buttons. A run that has just ended
     has somebody still hammering the Big One: the result listens a moment later. */
  const esc = () => ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' }), heard = () => screen !== 'result' || performance.now() - since > 900;
  if (window.pfPad) window.pfPad.setup({
    playing: () => !wipe.on && screen !== 'play' && screen !== 'loading',
    menu: () => { const s = screens[screen]; return s && !s.press ? s.node : null; },
    home: () => (screen === 'settings' ? screens.settings.node.querySelector('[data-range]') : null), skip: '[data-vol]',          // (left and right move the slider itself)
    onPress: () => { setPad(true); return heard(); }, back: () => { if (heard()) esc(); },
    menuKeys: { start: (down) => { const s = screens[screen]; if (!down || !s || !heard()) return; if (s.back && screen !== 'result') esc(); else if (s.primary) act(s.primary); } },
  });

  const ui = {
    get screen() { return screen; },
    show,
    /** main has laid out the page again. */
    resize() {
      const v = app.view || {}, k = num(v.scale, 1), tall = !!v.upright, W = num(v.width, 1600 * k), H = num(v.height, 900 * k), small = tall || k < SMALL;
      const u = tall ? Math.min(W / Math.min(760, Math.max(580, W / 0.9)), H / 860) : small ? k * ROOM : k * WIDE, high = H / u;
      root.style.setProperty('--u', u + 'px'); root.classList.toggle('is-small', k < SMALL); root.classList.toggle('is-upright', tall); root.classList.toggle('is-squat', tall && high < 1180);
    },
    update(run, stage, dt) { input.tick(); if (!run) return; if (screen === 'play') hud.update(run, stage, dt); else if (screen === 'break') screens.break.paint(); },
    overlay(ctx, run, stage) { if (run && screen === 'play') hud.overlay(ctx, run, stage); },
    progress(f, label) { screens.loading.progress(f, label); },
    /** nothing to do: the HUD and the break read the run itself */
    handle() {},
    /** true: water swirls in until the sheet is covered; false: it goes down the drain. Promises, kept by the clock. */
    wipe(on) { const was = wipe.on, p = wipe.run(!!on); if (on && !was && app.audio && app.audio.play) safely(() => app.audio.play('swirl')); return p; },
    get wiping() { return wipe.on; },
    still: wipe.still,
    /** main asks here first, for every keydown and keyup; true = used. */
    key(e) {
      const c = e.code; if (e.type === 'keyup') return input.key(e); if (e.isTrusted) setPad(false);
      const used = input.key(e); if (used) return true;          // (it remembers what is down on every screen, and acts on it only in a wave)
      if (wipe.on && screen !== 'play') return !/^F\d+$/.test(c) && !e.ctrlKey && !e.metaKey;
      const s = screens[screen];
      if (s && s.take && s.take(c, e)) return true;
      if (screen === 'play') { if (c === 'Escape' || c === 'KeyP') { if (!e.repeat) act('pause'); return true; } return false; }
      if (!s || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (c === 'Escape' || (c === 'KeyP' && (screen === 'pause' || screen === 'break'))) { if (!e.repeat && s.back) act(s.back); return true; }
      const focused = document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement);
      if (focused && (c === 'Enter' || c === 'Space') && screen !== 'break') return false;          // the button that has the focus is pressed by the browser
      if (s.key && s.key(e)) return true;
      if (c === 'Enter' || c === 'Space') { if (!e.repeat && s.primary) act(s.primary); return true; }
      return false;
    },
    /** The real pictures have arrived after a screen was drawn: draw them again. */
    refresh() { stalePics(root); fillPics(root); },
    keys, input, breaks: screens.break,
  };
  ui.resize(); show('loading');
  return ui;
}
