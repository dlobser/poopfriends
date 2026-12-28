// Every screen and the HUD, as DOM in #ui (CONTRACT.md section 10). This file is the flow: which screen is up, what the
// buttons do, what the keys mean there. main owns the game: ui calls app.start / retry / next / menu / pause.
//
//   title -> levels -> play -> result -> next / again / levels        'how' and 'settings' open from title or pause
//   title -> secret (seven quick taps on the logo, or typing "poop"; afterwards also from settings)
//   title -> setup  -> play -> result -> rematch / setup / title       and go back to where they came from
import { el, num, safely, coarse, onCoarse, ICON } from './dom.js';
import { useApp, stalePics, fillPics } from './art.js';
import { createHud } from './hud.js';
import { createBackdrop, createLoading, createTitle, createPause, createHow, createSettings, createSecret } from './screens.js';
import { createLevels } from './levels.js';
import { createSetup } from './setup.js';
import { createResult } from './result.js';

const MENUS = ['title', 'levels', 'setup'], SIDE = ['how', 'settings', 'secret'];
/* --u, the unit of ui.css, is one sheet unit; except:
   - under SMALL CSS px per sheet unit the phone layout takes over (.is-small): a screen lying down is 1067 x 600 bigger units instead of 1600 x 900;
   - upright (.is-small.is-upright) a screen is 580 (phone) to 760 (tablet) units wide and never less than 860 high; .is-squat under 1100 high, .is-tiny under 940. */
const SMALL = 0.625, ROOM = 1.5;

export function createUI(app) {
  useApp(app);
  const root = document.getElementById('ui') || document.body.appendChild(el('<div id="ui"></div>'));
  let screen = '', from = 'title', playData = null, wasVol = null, busy = false, inside = false;

  const hud = createHud(app, (what) => act(what));
  const screens = {
    loading: createLoading(), title: createTitle(app), levels: createLevels(app, (...a) => act(...a)), setup: createSetup(app),
    pause: createPause(), result: createResult(app), how: createHow(), settings: createSettings(app), secret: createSecret(app),
  };
  const back = createBackdrop();
  root.append(hud.node, back);
  for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }

  // A clicked button must not keep the focus: Space (the trick) or Enter would press it again.
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });

  /* Fingers. A button acts when the finger lifts off it, by itself and not through the browser's click: a second finger never
     gets a click, and somebody may be resting one on the screen. The click that a single finger does get afterwards is swallowed. */
  const downs = new Map(); let ate = -1e9;
  root.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { ate = -1e9; return; } const b = e.target.closest('button'); if (b) downs.set(e.pointerId, b); }, true);
  root.addEventListener('pointercancel', (e) => downs.delete(e.pointerId), true);
  root.addEventListener('pointerup', (e) => {
    const b = downs.get(e.pointerId); if (!b) return; downs.delete(e.pointerId);
    ate = performance.now();
    if (!b.disabled && b.isConnected && b.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click();
  }, true);
  window.addEventListener('click', (e) => { if (e.isTrusted && performance.now() - ate < 700 && !(e.target.closest && e.target.closest('a,input'))) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* Full screen, where a browser offers it to a finger (not on an iPhone: there, Add to Home Screen does it). */
  const doc = document, page = doc.documentElement, goFull = page.requestFullscreen || page.webkitRequestFullscreen, isFull = () => doc.fullscreenElement || doc.webkitFullscreenElement;
  const canFull = !!goFull && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled) !== false;
  const full = () => { try { if (isFull()) (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); else { const p = goFull.call(page); if (p && p.catch) p.catch(() => {}); } } catch { /* no harm done */ } };
  function paintFingers() { root.classList.toggle('is-touch', coarse()); for (const n of root.querySelectorAll('.ap-full')) n.hidden = !(canFull && coarse()); }
  onCoarse(paintFingers); paintFingers();

  /* The way into the secret menu. */
  let taps = 0, tapT = 0, typed = '';
  const logo = root.querySelector('.ap-logo-slot');
  logo.addEventListener('pointerup', (e) => {
    const t = performance.now(); taps = t - tapT < 700 ? taps + 1 : 1; tapT = t;
    if (logo.animate && taps > 1) logo.animate([{ transform: 'none' }, { transform: `scale(${1 - 0.012 * taps}) rotate(${taps % 2 ? 1.5 : -1.5}deg)` }, { transform: 'none' }], 160);
    if (taps >= 7) { taps = 0; if (e.pointerType !== 'mouse') ate = t; act('secret'); }       // the click that follows must not press what is there now
  });

  const muted = () => { const v = (app.save && app.save.vol) || {}; return num(v.music, 0.6) === 0 && num(v.fx, 0.8) === 0; };
  function paintSound() {
    const m = muted();
    for (const n of root.querySelectorAll('[data-sound]')) n.textContent = m ? 'Sound is off' : 'Sound is on';
    for (const n of root.querySelectorAll('.ap-ico')) n.innerHTML = m ? ICON.mute : ICON.sound;
  }

  function show(name, data) {
    if (!screens[name] && name !== 'play') { console.warn('ui: no screen', name); name = 'title'; }
    const old = screens[screen];
    if (old && old.leave) old.leave();
    if (SIDE.includes(name) && !SIDE.includes(screen)) from = screen || 'title';
    if (name === 'secret') inside = screen === 'settings';
    if (name === 'play') { if (data) playData = data; hud.setPlay(playData); }
    if (name === 'pause' && data) playData = data;
    if (name !== 'play') hud.letGo();
    busy = name === 'loading';
    screen = name;
    root.dataset.screen = name;
    for (const k in screens) screens[k].node.hidden = k !== name;
    if (screens[name]) safely(() => screens[name].enter && screens[name].enter(name === 'result' && data ? Object.assign(data, { tally: data.tally || hud.tally }) : data));
    const overGame = name === 'pause' || name === 'result' || (SIDE.includes(name) && from === 'pause');
    back.hidden = name === 'play' || overGame;
    hud.node.hidden = !(name === 'play' || overGame && name !== 'result');
    root.classList.toggle('is-over-game', overGame);
    if (name === 'title') paintSound();
  }

  /** Starting takes a moment (the backdrop): say so, and come back if it does not work. */
  function start(f) {
    if (busy) return;
    const where = screen, data = playData;
    show('loading', { f: 0.35 }); screens.loading.progress(0.6, 'Finding the toilets');
    Promise.resolve(safely(f, null)).then((w) => { if (screen === 'loading') show(w ? 'play' : MENUS.includes(where) ? where : 'title', data); }, (e) => { console.warn('ui:', e); if (screen === 'loading') show('title'); });
  }

  function act(what, arg) {
    switch (what) {
      case 'levels': case 'title': case 'setup':
        if (app.world && app.menu) app.menu(what); if (screen !== what || !app.menu) show(what, what === 'setup' ? playData : undefined); break;
      case 'turns': case 'wars': show('setup', { mode: what }); break;
      case 'how': case 'settings': case 'secret': show(what); break;
      case 'back': if (screen === 'secret' && inside) show('settings'); else show(from === 'play' ? 'title' : from, playData); break;
      case 'level': start(() => app.start({ mode: 'solo', index: arg })); break;
      case 'go': { const o = screens.setup.options(); start(() => app.start(o)); break; }
      case 'retry': if (busy) break; app.retry(); break;
      case 'next': start(() => app.next()); break;
      case 'pause': app.pause(true); break;
      case 'resume': app.pause(false); break;
      case 'out': act(playData && playData.mode !== 'solo' ? 'setup' : 'levels'); break;
      case 'full': full(); break;
      case 'sound': {
        const v = app.save.vol;
        if (muted()) { const w = wasVol || { music: 0.6, fx: 0.8 }; app.setVolume('music', w.music); app.setVolume('fx', w.fx); }
        else { wasVol = { music: v.music, fx: v.fx }; app.setVolume('music', 0); app.setVolume('fx', 0); }
        paintSound(); break;
      }
      default: break;
    }
  }

  const ui = {
    get screen() { return screen; },
    show,
    /** main has laid out the page again. */
    resize() {
      const v = app.view, k = v.scale, tall = !!v.upright, small = tall || k < SMALL;
      const u = tall ? Math.min(v.width / Math.min(760, Math.max(580, v.width / 0.9)), v.height / 860) : small ? k * ROOM : k, high = v.height / u;
      app.uiBig = k < SMALL ? 1.3 : 1; root.style.setProperty('--u', u + 'px'); root.style.setProperty('--h', high.toFixed(1));
      root.classList.toggle('is-small', small); root.classList.toggle('is-upright', tall); root.classList.toggle('is-squat', tall && high < 1100); root.classList.toggle('is-tiny', tall && high < 940);
      hud.moved();
    },
    update(world, dt) { if (world && !hud.node.hidden) hud.update(world, screen === 'play' ? dt : 0); },
    overlay(ctx, world) { if (world && screen === 'play') hud.overlay(ctx, world); },
    progress(f, label) { screens.loading.progress(f, label); },
    handle(events) { hud.handle(events); },
    /** main asks here first; true = used. */
    key(e) {
      const c = e.code;
      if (screen === 'play') {
        if (hud.cards && /^Digit[1-3]$/.test(c)) { if (!e.repeat) hud.choose(+c[5] - 1); return true; }
        return hud.meetKey(e);
      }
      const s = screens[screen];
      if (!s) return false;
      if ((screen === 'title' || screen === 'levels') && /^[a-z]$/i.test(e.key || '') && !e.ctrlKey && !e.metaKey && !e.repeat) { typed = (typed + e.key.toLowerCase()).slice(-4); if (typed === 'poop') { typed = ''; act('secret'); return true; } }
      if (c === 'Escape' || (c === 'KeyP' && screen === 'pause')) { if (!e.repeat && s.back) act(s.back); return true; }
      if (c === 'Enter' || c === 'Space') {
        if (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement)) return false;     // the button that has the focus is pressed by the browser
        if (e.repeat) return true;
        if (typeof s.primary === 'function') s.primary(); else if (s.primary) act(s.primary);
        return true;
      }
      if (screen === 'result' && c === 'KeyR' && !e.repeat) { act('retry'); return true; }
      return c === 'KeyR';        // main's retry must not fire from a screen on top of the game
    },
    /** The real pictures have arrived after a screen was drawn: draw them again. */
    refresh() { stalePics(root); fillPics(root); hud.refresh(); if (screens[screen] && screens[screen].enter) show(screen); },
  };
  ui.resize(); show('loading');
  return ui;
}
