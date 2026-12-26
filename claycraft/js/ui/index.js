// The interface of clayCraft. init(app) fills the bars and panels, binds the shortcuts and keeps everything in step with the store.
import { bindStore } from './controls.js';
import { bindColour, refreshColour } from './colour.js';
import { createActions } from './actions.js';
import { buildTopbar, buildToolbar, buildOptbar, buildStatusbar } from './bars.js';
import { buildLeft } from './left.js';
import { buildInspector } from './inspector.js';
import { bindShortcuts } from './shortcuts.js';
import { clamp, readJSON, writeJSON } from './util.js';

export function init(app) {
  const S = app.store; bindStore(S); bindColour(app);
  const act = createActions(app);
  const top = buildTopbar(app, act), tools = buildToolbar(app, act), opts = buildOptbar(app, act), left = buildLeft(app, act), right = buildInspector(app, act), status = buildStatusbar(app, act);
  bindShortcuts(app, act); bindSplitters(); bindFocus(app);

  // the material being edited follows the primary item, until another one is picked in the list
  let seen = null;
  const followMaterial = () => { const p = S.primary(), k = p ? p.item.id + p.item.material : null; if (k !== seen) { seen = k; if (p) act.material = p.item.material; } };
  const all = () => { followMaterial(); top.refresh(); tools.refresh(); opts.refresh(); left.refresh(); right.refresh(); status.refresh(); refreshColour(); };
  let painted = false;                                             // the layer list shows the colour of paint: follow it, but not at every blob
  S.subscribe((kind, info) => {
    if (kind === 'view') return top.zoom();
    if (kind === 'paint') { painted = true; return; }               // the counts are read by the timer below
    if (kind === 'doc' && info.paintOnly) { act.paintDirty = true; top.history(); return; }
    if (info.load || (kind === 'ui' && info.keys.includes('saved'))) act.paintDirty = false;
    all();
  });
  setInterval(() => { status.tick(); right.tick(); if (painted) { painted = false; left.refresh(); } }, 100);

  const q = new URLSearchParams(location.search);
  if (!q.has('manual') && !q.has('demo')) addEventListener('beforeunload', e => { if (act.dirty) { e.preventDefault(); e.returnValue = ''; } });
  all();
  app.status('Ready');
  return { refresh: all, actions: act };
}

/** The bars between the panels: drag to resize, double-click for the default width. */
function bindSplitters() {
  const box = document.getElementById('layout'), KEY = 'claycraft.panels', MIN = { left: 190, right: 240 }, DEF = { left: 240, right: 300 }, w = { ...DEF, ...readJSON(KEY, {}) };
  const room = side => Math.max(MIN[side], Math.min(520, innerWidth - 50 - 240 - w[side === 'left' ? 'right' : 'left']));
  const apply = () => { for (const s of ['left', 'right']) { box.style.setProperty(`--${s}-w`, clamp(w[s], MIN[s], room(s)) + 'px'); } };
  for (const bar of box.querySelectorAll('.vsplit[data-split]')) {
    const side = bar.dataset.split, sign = side === 'left' ? 1 : -1; bar.title = 'Drag to resize the panel. Double-click for the default width';
    bar.addEventListener('pointerdown', e => {
      if (e.button) return; e.preventDefault(); const x = e.clientX, from = clamp(w[side], MIN[side], room(side));
      const move = m => { w[side] = clamp(from + sign * (m.clientX - x), MIN[side], room(side)); apply(); };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); bar.classList.remove('dragging'); document.body.classList.remove('col-resizing'); writeJSON(KEY, w); };
      bar.classList.add('dragging'); document.body.classList.add('col-resizing'); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    bar.addEventListener('dblclick', () => { w[side] = DEF[side]; apply(); writeJSON(KEY, w); });
  }
  addEventListener('resize', apply); apply();
}

/** After a mouse click a button must not keep the keyboard, or Space and the arrows would go to it instead of the canvas. */
function bindFocus(app) {
  addEventListener('click', e => {
    const a = document.activeElement; if (!(e.detail > 0) || !a || !a.contains(e.target) || a.closest('dialog, .popup') || !a.matches('button, input[type=checkbox]')) return;
    setTimeout(() => { if (document.activeElement === a) a.blur(); }, 0);   // sliders do this themselves, at the end of a drag
  });
  app.els.viewport.addEventListener('pointerdown', () => { const a = document.activeElement; if (a && a !== document.body) a.blur(); }, true);   // finish typing before the tool starts
}
