// Every screen and the HUD, as DOM in #ui (CONTRACT.md section 8). This file is the flow: which screen is up, what the buttons do, what
// the keys mean there. main owns the game: ui calls app.play / newCourse / setAnimal / giveUp / menu / pause.
//   title -> play <-> pause          'card', 'how' and 'settings' open from title or pause and go back to where they came from;
//   play -> card (every ninth hole, main shows it with { nine: true }) -> play
import { el, num, safely, coarse, onCoarse } from './dom.js';
import { useApp, stalePics, fillPics } from './art.js';
import { createHud } from './hud.js';
import { createBackdrop, createLoading, createTitle, createPause, createHow, createSettings } from './screens.js';
import { createCard } from './card.js';
import { createWipe } from './wipe.js';

const SIDE = ['card', 'how', 'settings'];
/* --u, the unit of ui.css. A screen lying down is about 1067 x 600 of them on a phone and 1250 x 703 on anything bigger; standing up it is 580 (a phone) to
   760 (a tablet) wide and never less than 860 high (.is-squat: under 1080). The HUD lying down on a big window has a smaller unit of its own, so that it stays thin. */
const SMALL = 0.625, ROOM = 1.5, WIDE = 1.28, THIN = 1.06;

export function createUI(app) {
  useApp(app);
  const root = document.getElementById('ui') || document.body.appendChild(el('<div id="ui"></div>'));
  let screen = '', from = 'title', playData = null, busy = false;

  const hud = createHud(app, (what) => act(what)), wipe = createWipe(), back = createBackdrop();
  const screens = { loading: createLoading(), title: createTitle(app), pause: createPause(app), card: createCard(app), how: createHow(), settings: createSettings(app) };
  root.textContent = ''; root.append(hud.node, back);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }
  root.append(wipe.node);

  // A clicked button must not keep the focus: Enter or Space would press it again.
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });
  root.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('[data-animal],[data-vol]') && app.audio && app.audio.play) safely(() => app.audio.play('click')); }, true);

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
  function paintFingers() { root.classList.toggle('is-touch', coarse()); for (const n of root.querySelectorAll('.pg-full')) n.hidden = !(canFull && coarse()) || !!window.IN_APP; }
  onCoarse(paintFingers); paintFingers();

  function show(name, data) {
    if (!screens[name] && name !== 'play') { console.warn('ui: no screen', name); name = 'title'; }
    const old = screens[screen]; if (old && old.leave) old.leave();
    if (SIDE.includes(name) && !SIDE.includes(screen)) from = screen === 'pause' ? 'pause' : 'title';
    if (name === 'title' || (name === 'card' && data && data.nine)) { hud.forget(); from = 'title'; }
    if ((name === 'play' || name === 'pause') && data) playData = data;
    if (name === 'play') hud.setPlay(playData, wipe.on);
    screen = name; root.dataset.screen = name;
    for (const k in screens) screens[k].node.hidden = k !== name;
    const overGame = name === 'pause' || (SIDE.includes(name) && from === 'pause');
    back.hidden = name === 'play' || overGame; hud.node.hidden = name !== 'play'; for (const k of SIDE) screens[k].node.classList.toggle('veil', overGame);
    if (screens[name]) safely(() => screens[name].enter && screens[name].enter(data));
  }

  /** Into the game through the water. If it will not start, back to the title. */
  async function plunge(f) {
    if (busy) return; busy = true; const was = screen;
    try { await ui.wipe(true); const w = await f(); if (!w && screen === was) console.warn('ui: the hole did not start'); } catch (e) { console.warn('ui:', e); }
    busy = false; await ui.wipe(false);
  }

  function act(what) {
    switch (what) {
      case 'play': plunge(() => app.play()); break;
      case 'onward': plunge(() => app.play()); break;
      case 'new': if (screens.title.ask()) plunge(() => app.newCourse()); break;
      case 'flush': screens.title.keep(); plunge(() => app.newCourse()); break;
      case 'keep': screens.title.keep(); break;
      case 'title': if (app.menu) app.menu('title'); if (screen !== 'title') show('title'); break;
      case 'card': case 'how': case 'settings': show(what); break;
      case 'back': show(from, from === 'pause' ? playData : undefined); break;
      case 'pause': app.pause(true); break;
      case 'resume': app.pause(false); break;
      case 'give': if (app.giveUp) app.giveUp(); break;
      case 'full': full(); break;
      default: break;
    }
  }

  const ui = {
    get screen() { return screen; },
    show,
    /** main has laid out the page again. */
    resize() {
      const v = app.view, k = num(v.scale, 1), tall = !!v.upright, W = num(v.width, 1600 * k), H = num(v.height, 900 * k), small = tall || k < SMALL;
      const u = tall ? Math.min(W / Math.min(760, Math.max(580, W / 0.9)), H / 860) : small ? k * ROOM : k * WIDE, high = H / u;
      app.uiBig = k < SMALL ? 1.35 : 1; root.style.setProperty('--u', u + 'px'); root.style.setProperty('--h', high.toFixed(1)); hud.node.style.setProperty('--u', (small ? u : k * THIN) + 'px');
      root.classList.toggle('is-upright', tall); root.classList.toggle('is-squat', tall && high < 1080);
      for (const s in screens) if (screens[s].resize) safely(() => screens[s].resize());
    },
    update(world, dt) { if (world && !hud.node.hidden) hud.update(world, screen === 'play' ? dt : 0); },
    overlay(ctx, world) { if (world && screen === 'play') hud.overlay(ctx, world); },
    progress(f, label) { screens.loading.progress(f, label); },
    handle(events) { hud.handle(events); },
    /** true: water swirls in until the sheet is covered; false: it goes down the drain, and the hole says its name. Promises, kept by the clock. */
    wipe(on) { const was = wipe.on, p = wipe.run(!!on); if (on && !was && app.audio && app.audio.play) safely(() => app.audio.play('swirl')); if (!on && was && screen === 'play') hud.introduce(); return p; },
    get wiping() { return wipe.on; },
    still: wipe.still,
    /** main asks here first; true = used. */
    key(e) {
      const c = e.code; if (wipe.on) return /^(Escape|Enter|Space|KeyP|Digit|Arrow)/.test(c);
      if (screen === 'play') return false; const s = screens[screen]; if (!s) return false;
      if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back) act(s.back); return true; }
      if (screen === 'card' && (c === 'ArrowLeft' || c === 'ArrowRight')) { s.turn(c === 'ArrowLeft' ? -1 : 1); return true; }
      if (c === 'Enter' || c === 'Space') {
        if (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement)) return false;     // the button that has the focus is pressed by the browser
        if (!e.repeat && s.primary) act(s.primary); return true;
      }
      return false;
    },
    /** The real pictures have arrived after a screen was drawn: draw them again. */
    refresh() { stalePics(root); fillPics(root); hud.refresh(); },
  };
  ui.resize(); show('loading');
  return ui;
}
