// A game controller in Poopainter. /menu/pad.js does the work (see /menu/PAD.md); this says what each button is for here.
//   painting        the left stick is the mouse, A its button; the other buttons are the things a painter reaches for most
//   a dialog is up  a mark over its buttons, except where colours are mixed: that takes the pointer
// Nothing here does anything until a controller is used.
import { h } from './dom.js';

const BUTTONS = [
  ['Left stick', 'moves the brush'], ['A', 'paints while you hold it, and presses buttons'], ['LT  RT', 'smaller, bigger'],
  ['LB  RB', 'undo, redo'], ['Left  Right', 'the next colour'], ['Up  Down', 'the next tool'],
  ['Y', 'the brush panel'], ['B', 'closes what is open'], ['Start', 'the menu'], ['Select', 'flush it all'],
  ['Right stick', 'scrolls. Press it to freeze time'], ['Press left stick', 'slow and careful'],
];

export function createPad(ui) {
  const P = window.pfPad;
  ui.pad = { get on() { return !!P && P.connected > 0; }, get pointing() { return !!P && P.pointer.on; }, help };
  if (!P) return;
  const { app, brush, over, top } = ui, { store, actions, catalog } = app, stage = app.els.stage;
  const TOOL_LIST = catalog.TOOL_GROUPS.flatMap((g) => g.tools);
  let at = null, clock = 0, stale = false, told = false, shown = null, since = 0, twice = false;

  for (const [id, b] of [['undo', 'LB'], ['redo', 'RB'], ['pause', 'Right stick'], ['menu', 'Start']]) top.T[id].dataset.pad = b;
  top.tank.querySelector('.pp-lever').dataset.pad = 'Select';

  function help() {
    over.open({ id: 'pad', title: 'Controller', cls: 'pp-padhelp', body: [
      h('dl', { class: 'pp-padlist' }, BUTTONS.map(([b, what]) => h('div', null, h('dt', null, h('kbd', { class: 'pf-key' }, b)), h('dd', null, what)))),
      h('div', { class: 'pp-row' }, h('button', { type: 'button', class: 'pf-btn pink', onclick: () => { ui.sfx('click'); over.closeTop(); } }, 'Got it'))] });
  }

  const away = () => store.state.museum || store.state.hideUi;
  const back = () => { // what Escape does, without a key: something may have the focus
    if (over.closeTop()) return;
    if (ui.panel.open && !ui.is('desk')) return void ui.panel.setOpen(false);
    if (away()) { store.set('museum', false); store.set('hideUi', false); }
  };
  const press = (fn) => (down) => { if (down) { drop(); fn(); } };
  /** a press on a text box leaves the keyboard's focus there; made-up presses elsewhere do not take it away */
  function drop() { const a = document.activeElement; if (a && a !== document.body && ui.root.contains(a)) a.blur(); }
  const say = (find) => setTimeout(() => { const t = find(); if (t && t.getClientRects().length) ui.tips.show(t, 1300); }, 0); // (the panel redraws a moment later)

  function tool(by) {
    if (away()) return;
    const i = TOOL_LIST.indexOf(store.state.tool);
    brush.pickTool(TOOL_LIST[(i + by + TOOL_LIST.length) % TOOL_LIST.length]); ui.sfx('click');
    say(() => ui.rail.el.querySelector('[aria-pressed=true]'));
  }
  function colour(by) {
    if (away()) return;
    const L = catalog.DIETS, now = brush.diet(), i = now ? L.indexOf(now) : by > 0 ? -1 : 0;
    brush.pickDiet(L[(i + by + L.length) % L.length].id); ui.sfx('click');
    say(() => ui.root.querySelector(ui.panel.open ? '.pp-diets [aria-checked=true]' : '.pp-chip'));
  }

  /** The page's hover labels and the brush ring follow a mouse: tell them where the pointer went. */
  function hover() {
    const q = P.pointer, t = q.on ? document.elementFromPoint(q.x, q.y) : null;
    if (t === at || q.down) return;
    if (at && stage.contains(at) && !(t && stage.contains(t))) stage.dispatchEvent(new PointerEvent('pointerleave', { pointerId: 7107, pointerType: 'mouse' }));
    at = t;
    document.documentElement.classList.toggle('pad-paint', !!t && stage.contains(t));
    if (t && ui.root.contains(t)) t.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerId: 7107, pointerType: 'mouse', clientX: q.x, clientY: q.y })); else ui.tips.hide();
  }

  function menu() {
    const l = over.top; let root = null;
    if (ui.start.open) root = ui.root.querySelector('.pp-start');
    else if (l && l.blocks && l.id !== 'colour' && !(l.id === 'rooms' && l.el.querySelector('.pp-surfmix:not([hidden])'))) root = l.el;
    if (!root) { shown = null; return null; }
    stale = true; if (at) { at = null; ui.tips.hide(); }
    // a dialog that is still fading out covers the one under it, so the mark finds nothing to sit on at first: a list of another
    // length makes the helper look again (not for long: a mouse puts the mark away, and it must stay away)
    if (root !== shown) { shown = root; since = performance.now(); twice = false; } else if (!P.marked && performance.now() - since < 700) twice = !twice;
    return twice ? [root, root] : [root];
  }

  P.setup({
    menu, back: () => (ui.start.open ? ui.start.begin() : back()),
    skip: '.pp-gallery input',                       // a name cannot be typed: the one already there is used
    home: '.pf-item, .pf-btn.pink',
    menuKeys: { start: (down) => { if (down) { if (ui.start.open) ui.start.begin(); else back(); } }, rup: roll(-1), rdown: roll(1) },
    pointer: { right: false, get speed() { const q = P.pointer; return document.documentElement.classList.contains('pad-paint') ? (q.down ? 0.9 : 1.1) : q.down ? 0.45 : at && at.closest && at.closest('button,[role=slider],.pp-picker') ? 0.5 : 1; } },
    keys: {
      b: press(back), y: press(() => ui.panel.setOpen(!ui.panel.open)),
      lb: press(() => actions.run('undo')), rb: press(() => actions.run('redo')),
      left: press(() => colour(-1)), right: press(() => colour(1)), up: press(() => tool(-1)), down: press(() => tool(1)),
      start: press(() => { if (away()) back(); else ui.openMenu(top.T.menu); }), select: press(() => actions.run('flush')), rs: press(() => actions.run('pause')),
    },
    stick(who, p) {
      if (who) return;
      const now = performance.now(), dt = Math.min(0.05, (now - clock) / 1000); clock = now;
      if (stale) { if (p.lt || p.rt) return; stale = false; }     // still held from before the dialog closed
      if (p.lt !== p.rt && !away()) {
        const was = store.state.brush.size, v = Math.max(0, Math.min(1, was + (p.rt ? 1 : -1) * dt * 0.7));
        if (v !== was) { brush.set('size', v); if (Math.floor(v * 10) !== Math.floor(was * 10)) ui.sfx('tick', { pitch: 0.7 + v, gain: 0.5 }); }
      }
      hover();
      if (!told && P.pointer.on) { told = true; over.toast('A paints. LB is undo. Start has the menu, and every button in it.'); }
    },
  });
  /** the right stick in a dialog: what does not fit */
  function roll(d) { return (down) => { const l = over.top, b = l && [...l.el.querySelectorAll('.pp-body,.pp-scroll')].find((n) => n.scrollHeight > n.clientHeight + 2); if (down && b) b.scrollBy({ top: d * b.clientHeight * 0.6 }); }; }
  // a made-up press on another control takes the focus off a text box, as a real one does
  addEventListener('pointerdown', (e) => { const a = document.activeElement; if (e.pfPad && a && a.tagName === 'INPUT' && a !== e.target) a.blur(); }, true);
}
