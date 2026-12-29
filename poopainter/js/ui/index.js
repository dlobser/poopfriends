// The chrome. Builds everything inside #ui, owns the actions that are only about the chrome, and hands
// back toast / fact / confirm / isOpen for the other modules.
import { h, prefs } from './dom.js';
import { createBrushState } from './brushstate.js';
import { createOverlays } from './overlay.js';
import { createTips } from './controls.js';
import { createBrushPanel } from './brushpanel.js';
import { createToolRail } from './toolrail.js';
import { createTopbar } from './topbar.js';
import { createMenus } from './menus.js';
import { openGallery } from './gallery.js';
import { createKeys } from './keys.js';
import { createStart } from './start.js';
import { createPad } from './pad.js';

export function init(app) {
  const { store, bus, actions } = app, root = app.els.ui, docEl = document.documentElement;
  let mode = 'desk';

  const ui = {
    app, root, prefs,
    is: (m) => mode === m,
    sfx(name, o) { if (app.audio && app.audio.oneShot) app.audio.oneShot(name, o || {}); },
    canFullscreen: !window.IN_APP && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
    isFullscreen: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  };
  root.classList.add('pp');

  // remembered from last time, before anything is drawn or heard
  const snd = prefs.get('audio', null);
  if (snd && typeof snd.volume === 'number') store.patch('audio', { volume: Math.max(0, Math.min(1, snd.volume)), muted: !!snd.muted });
  store.on('audio', (a) => prefs.set('audio', a));

  /** phone upright (port), phone lying down or any very low window (land), everything else (desk) */
  function measure() {
    const W = innerWidth, H = innerHeight;
    const next = W < 640 && H >= W ? 'port' : H < 520 ? 'land' : 'desk';
    const changed = next !== mode;
    mode = root.dataset.mode = next;
    // the way back to the main page: in the top bar where it fits, else first in the menu
    root.dataset.home = next === 'port' || W < 690 ? 'menu' : 'bar';
    // until someone rolls the panel up or down themselves, it is open wherever there is room for it
    const want = next === 'desk' && prefs.get('panel', W >= 1180 && H >= 640);
    if (ui.panel && (changed || (next === 'desk' && want !== ui.panel.open))) ui.panel.setOpen(want, true);
    if (ui.panel) ui.panel.more();
    if (ui.over) ui.over.place();
    if (ui.rail) ui.rail.refresh();
  }
  measure();

  ui.brush = createBrushState(app);
  ui.over = createOverlays(ui);
  ui.tips = createTips(ui);
  Object.assign(ui, createMenus(ui));
  ui.panel = createBrushPanel(ui);
  ui.rail = createToolRail(ui);
  ui.top = createTopbar(ui);
  ui.panel.setOpen(false, true);
  measure();
  addEventListener('resize', measure);

  /* ── actions ── */
  actions.register('gallery', () => openGallery(ui));
  actions.register('mute', () => store.set('audio.muted', !store.state.audio.muted));
  actions.register('pause', () => store.set('paused', !store.state.paused));
  actions.register('hide-ui', () => store.set('hideUi', !store.state.hideUi));
  actions.register('museum', () => store.set('museum', !store.state.museum));
  actions.register('fullscreen', () => {
    if (!ui.canFullscreen) return;
    const p = ui.isFullscreen() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (docEl.requestFullscreen || docEl.webkitRequestFullscreen).call(docEl);
    if (p && p.catch) p.catch(() => ui.over.toast('The browser said no to full screen.', { kind: 'bad' }));
  });

  const away = () => {
    const gone = store.state.museum || store.state.hideUi;
    root.classList.toggle('away', gone);
    if (gone) { ui.over.closeAll(); ui.tips.hide(); if (mode !== 'desk') ui.panel.setOpen(false, true); if (root.contains(document.activeElement)) document.activeElement.blur(); }
  };
  store.on('museum', (on) => { away(); if (on) ui.over.toast('Museum mode. Please do touch the art.'); });
  store.on('hideUi', away);

  bus.on('toast', (t, o) => ui.over.toast(t, o));
  bus.on('fact', (t) => ui.over.fact(t));
  bus.on('loaded', () => { ui.over.closeAll(); ui.panel.refresh(); });

  // get out of the way of a stroke
  let busy = false;
  bus.on('frame', () => {
    const now = app.tools.busy === true;
    if (now !== busy) { busy = now; root.classList.toggle('busy', now); if (now) ui.tips.hide(); }
  });

  /* ── the page must not scroll, zoom, or paint through the buttons ── */
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'mousedown', 'dblclick']) root.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  root.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  root.addEventListener('contextmenu', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false, capture: true });
  for (const t of ['gesturestart', 'gesturechange']) addEventListener(t, (e) => e.preventDefault(), { passive: false });
  addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  // a click with a pointer leaves no focus behind, so Space and Tab keep meaning what the painter expects
  root.addEventListener('click', (e) => { const b = e.target.closest('button,[role=slider]'); if (b && (e.detail > 0 || e.pfPad)) b.blur(); });
  root.addEventListener('pointerup', (e) => { if (e.target.closest('[role=slider]')) document.activeElement?.blur?.(); });

  if (new URLSearchParams(location.search).has('debug')) {
    const st = h('div', { class: 'pp-stats', 'aria-hidden': 'true' });
    root.append(st);
    store.on('stats', (s) => { st.textContent = `${s.fps} fps  ${s.live} live  ${s.simMs} ms`; });
  }

  ui.start = createStart(ui);
  createKeys(ui);
  createPad(ui);

  /** The phone app's Back button: closes what is open, or brings the buttons back. false: not used, leave the page. */
  window.appBack = () => {
    if (ui.over.closeTop()) return true;
    if (ui.panel.open && mode !== 'desk') { ui.panel.setOpen(false); return true; }
    if (store.state.museum || store.state.hideUi) { store.set('museum', false); store.set('hideUi', false); return true; }
    return false;
  };

  return {
    toast: ui.over.toast,
    fact: (t) => ui.over.fact(t),
    confirm: ui.over.confirm,
    get isOpen() { return ui.start.open || ui.over.blocking || (ui.panel.open && mode !== 'desk'); },
  };
}
