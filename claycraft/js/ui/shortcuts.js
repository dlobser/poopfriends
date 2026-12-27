// Every keyboard shortcut except those of the tools (Space, Escape, Enter, arrows).
import { isTyping, popupOpen } from './util.js';
import { TOOL_INFO } from './actions.js';

export function bindShortcuts(app, act) {
  const S = app.store, cmd = app.cmd, tools = Object.fromEntries(Object.entries(TOOL_INFO).map(([t, i]) => [i[1].toLowerCase(), t]));
  const penBack = () => !!(app.tools && typeof app.tools.back === 'function' && app.tools.back() && (app.requestRender(), true));   // while a pen path is being drawn, undo and delete take back its last point
  const remove = () => { if (!penBack()) cmd.deleteSelection(); };
  const copy = () => { const k = cmd.copy(); if (k) app.status(k === 'light' ? 'Light copied. Ctrl V pastes it' : 'Copied. Ctrl V pastes into the active layer'); return k; };
  const ctrl = { z: () => { if (!penBack()) S.undo(); }, y: () => S.redo(), s: act.save, o: act.open, e: act.exportDialog, d: act.duplicate, c: copy, v: () => { if (cmd.paste() === null && !cmd.canPaste()) app.status('Nothing copied yet'); }, x: () => { if (!S.ui.nodes.length && copy()) cmd.deleteSelection(); }, a: () => cmd.selectAll(), ']': () => cmd.arrange(1), '[': () => cmd.arrange(-1), 0: act.fit, 1: act.zoom100, g: act.group };
  const ctrlShift = { z: () => S.redo(), g: act.ungroup };
  const plain = { delete: remove, backspace: remove, '[': () => act.size(-1), ']': () => act.size(1), f: act.fit, '+': () => act.zoom(1.25), '=': () => act.zoom(1.25), '-': () => act.zoom(1 / 1.25), '?': act.help };
  const shifted = { n: act.newPaint };
  for (const k in tools) plain[k] = () => act.tool(tools[k]);
  app.doc.VIEW_MODES.forEach((m, i) => { plain[i + 1] = () => S.setUI({ mode: m }); });
  const repeats = new Set(['[', ']', '+', '=', '-', 'z', 'y']);

  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || e.defaultPrevented) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey; let f = null;
    if (isTyping(e)) { if (mod && !e.shiftKey && !e.altKey && 'soe'.includes(k) && k.length === 1) { e.preventDefault(); e.target.blur(); ctrl[k](); } else if (mod && !e.altKey && k === 'g') e.preventDefault(); return; }   // the browser's own save, open and search never make sense here
    if (e.altKey) return;
    if (mod) f = e.shiftKey ? ctrlShift[k] : ctrl[k];
    else if (k === 'tab') { if (!e.shiftKey && (document.activeElement === document.body || document.body.classList.contains('panels-hidden'))) f = act.togglePanels; }   // with a control focused, Tab still walks through the controls
    else if (e.shiftKey && Object.hasOwn(shifted, k)) f = shifted[k];
    else f = Object.hasOwn(plain, k) ? plain[k] : null;
    if (!f) return;
    e.preventDefault(); if (popupOpen() && k === 'tab') return;
    if (!e.repeat || repeats.has(k)) f();
  });
}
