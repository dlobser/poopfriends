// Which screen is up, what the buttons do, what the keys mean there. title -> play -> result; how and settings open from title or pause.
import { el, num, safely, coarse, onCoarse, ICON } from './dom.js';
import { useApp } from './art.js';
import { createHud } from './hud.js';
import { createBackdrop, createLoading, createTitle, createPause, createHow, createSettings } from './screens.js';
import { createResult } from './result.js';
const SIDE = ['how', 'settings'], SMALL = 0.625, ROOM = 1.5;

export function createUI(app) {
  useApp(app); const root = document.getElementById('ui'); let screen = '', from = 'title', wasVol = null, busy = false;
  const hud = createHud(app, (w) => act(w)), screens = { loading: createLoading(), title: createTitle(app), pause: createPause(app), result: createResult(app), how: createHow(), settings: createSettings(app) }, back = createBackdrop();
  root.append(hud.node, back); for (const k in screens) { screens[k].node.hidden = true; root.append(screens[k].node); }
  root.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });       // a clicked button must not keep the focus: Space would press it again
  for (const k in screens) screens[k].node.addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act); });
  const page = document.documentElement, goFull = page.requestFullscreen || page.webkitRequestFullscreen, isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  const full = () => { try { if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const p = goFull.call(page); if (p && p.catch) p.catch(() => {}); } } catch { /* no harm done */ } };
  const fingers = () => { root.classList.toggle('is-touch', coarse()); for (const n of root.querySelectorAll('.ap-full')) n.hidden = !(goFull && coarse()); }; onCoarse(fingers); fingers();
  const muted = () => { const v = app.save.vol; return num(v.music) === 0 && num(v.fx) === 0; };
  const paintSound = () => { const m = muted(); for (const n of root.querySelectorAll('[data-sound]')) n.textContent = m ? 'Sound is off' : 'Sound is on'; for (const n of root.querySelectorAll('.ap-ico')) n.innerHTML = m ? ICON.mute : ICON.sound; };
  function show(name, data) {
    if (!screens[name] && name !== 'play') name = 'title'; const old = screens[screen]; if (old && old.leave) old.leave(); if (SIDE.includes(name) && !SIDE.includes(screen)) from = screen || 'title';
    if (name === 'play' && screen !== 'pause') hud.reset(); busy = name === 'loading'; screen = name; root.dataset.screen = name; for (const k in screens) screens[k].node.hidden = k !== name;
    if (screens[name] && screens[name].enter) safely(() => screens[name].enter(data)); const over = name === 'pause' || name === 'result' || (SIDE.includes(name) && from === 'pause'); back.hidden = name === 'play' || over; hud.node.hidden = name !== 'play'; root.classList.toggle('is-over-game', over); for (const k of SIDE) for (const c of ['pf-table', 'veil']) screens[k].node.classList.toggle(c, over); if (name === 'title') paintSound();
  }
  function start(f) { if (busy) return; show('loading', { f: 0.5 }); Promise.resolve(safely(f, null)).then((w) => { if (screen === 'loading') show(w ? 'play' : 'title'); }, () => show('title')); }
  function act(what) {
    if (what === 'retry') start(() => app.start()); else if (/^play\d/.test(what)) start(() => app.start({ level: +what.slice(4) })); else if (what === 'title') app.menu('title'); else if (SIDE.includes(what)) show(what); else if (what === 'back') show(from === 'play' ? 'title' : from);
    else if (what === 'pause') app.pause(true); else if (what === 'resume') app.pause(false); else if (what === 'full') full();
    else if (what === 'sound') { const v = app.save.vol; if (muted()) { const w = wasVol || { music: 0.6, fx: 0.8 }; app.setVolume('music', w.music || 0.6); app.setVolume('fx', w.fx || 0.8); } else { wasVol = { ...v }; app.setVolume('music', 0); app.setVolume('fx', 0); } paintSound(); }
  }
  const ui = {
    get screen() { return screen; }, show, get node() { return (screens[screen] || {}).node; }, get home() { const s = screens[screen]; return s && s.primary ? s.node.querySelector(`[data-act="${s.primary}"]`) : null; },
    resize() { const v = app.view, k = v.scale, tall = !!v.upright, small = tall || k < SMALL, u = tall ? Math.min(v.width / Math.min(760, Math.max(580, v.width / 0.9)), v.height / 860) : small ? k * ROOM : k, high = v.height / u; root.style.setProperty('--u', u + 'px'); root.style.setProperty('--h', high.toFixed(1)); root.classList.toggle('is-small', small); root.classList.toggle('is-upright', tall); root.classList.toggle('is-squat', tall && high < 1100); root.classList.toggle('is-tiny', tall && high < 940); },
    update(w, dt) { if (screen === 'play') hud.update(w, dt); }, overlay(c, w) { if (screen === 'play') hud.overlay(c, w); }, handle() {}, progress(f, l) { screens.loading.progress(f, l); },
    key(e) {
      const c = e.code, s = screens[screen]; if (!s) return false; if (c === 'Escape' || c === 'KeyP' && screen === 'pause') { if (!e.repeat && s.back) act(s.back); return true; }
      if (c === 'Enter' || c === 'Space') { if (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement)) return false; if (!e.repeat && s.primary) act(s.primary); return true; } return c === 'KeyR';
    },
  };
  ui.resize(); show('loading'); return ui;
}
