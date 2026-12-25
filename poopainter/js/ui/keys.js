// Every keyboard shortcut. Keys do nothing while someone is typing or a dialog is asking something.
export function createKeys(ui) {
  const { app, brush, over } = ui, { store, actions } = app;
  const byKey = {};
  for (const t of Object.values(app.catalog.TOOLS)) byKey[t.key.toLowerCase()] = t.id;

  addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    const a = document.activeElement, k = e.key.toLowerCase();
    if (a && (a.isContentEditable || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) { if (k === 'escape') a.blur(); return; }
    const mod = e.ctrlKey || e.metaKey;
    const stop = () => e.preventDefault();

    if (ui.start.open) { if (k === 'enter' || k === ' ' || k === 'escape') { stop(); ui.start.begin(); } return; }
    if (k === 'escape') {
      if (over.closeTop()) return;
      if (ui.panel.open && !ui.is('desk')) return ui.panel.setOpen(false);
      if (store.state.museum || store.state.hideUi) { store.set('museum', false); store.set('hideUi', false); return; }
      if (a && a !== document.body) a.blur();
      return;
    }
    if (mod && !e.altKey) {
      const id = k === 'z' ? (e.shiftKey ? 'redo' : 'undo') : k === 'y' ? 'redo' : k === 's' ? 'save-png' : k === 'o' ? 'open' : null;
      if (id) { stop(); if (!over.blocking && !(e.repeat && id[0] !== 'u' && id[0] !== 'r')) actions.run(id); }
      return;
    }
    if (over.blocking || e.altKey || mod) return;

    const inChrome = a && a !== document.body && ui.root.contains(a);
    // Tab is the museum. Once the keyboard is on a control (Shift+Tab goes there) it is ordinary Tab again.
    if (k === 'tab') { if (!inChrome && !e.shiftKey) { stop(); actions.run('museum'); } return; }
    if (inChrome && (k === ' ' || k === 'enter')) return;
    if (k === ' ') { stop(); if (!e.repeat) actions.run('pause'); return; }
    if (k === 'delete' || k === 'backspace') { stop(); if (!e.repeat) actions.run('flush'); return; }
    if (k === '[' || k === ']') { stop(); brush.set('size', Math.max(0, Math.min(1, store.state.brush.size + (k === ']' ? 0.05 : -0.05)))); ui.sfx('tick', { pitch: 0.7 + store.state.brush.size, gain: 0.5 }); return; }
    if (e.repeat) return;
    if (k === 'h') return void actions.run('hide-ui');
    if (k === 'm') return void actions.run('mute');
    if (store.state.museum) return;
    if (k >= '1' && k <= '7' && k.length === 1) { brush.pickConsistency(+k); ui.sfx('squish', { wet: +k / 7, gain: 0.5 }); return; }
    if (byKey[k]) { brush.pickTool(byKey[k]); ui.sfx('click'); }
  });
}
