// A game controller in the Studio. /menu/pad.js does the work (see /menu/PAD.md); this says what each button is for here.
//   the page     the left stick is the mouse, A its button
//   a panel      a mark over its choices instead. "Make a line" is the way to write without typing: every press of A is one more word,
//                and the mark goes back to the first choice after each. LT and RT go to the line before and after, X takes the last bit away
// Nothing here does anything until a controller is used.
import { clamp, safely } from './dom.js';

const SKIP = '.ps-pen, [data-act=rename], [data-act=buildtype], [data-in], .ps-link';      // what only a keyboard can finish
const ORDER = ['build', 'cast', 'set', 'music', 'shape', 'films', 'share', 'help'];

/** The keys as they stand in the how-to panel. */
export const padHelp = () => (!window.pfPad || !window.pfPad.connected ? '' : '<h3>Controller</h3><p class="ps-keys">' + [
  ['Y', 'make a line by choosing, no typing'], ['A', 'press, or choose'], ['B', 'back'], ['Start', 'play or pause'], ['X', 'play from this line. In "Make a line": take the last bit away'],
  ['LT', 'RT', 'wind the film. In "Make a line": the line before, the line after'], ['RB', 'open the panels, then LB and RB go from one to the next'], ['LB', 'slow pointer'], ['Select', 'full screen'], ['Right stick', 'scroll. In "Make a line": the next kind of choices'],
].map((k) => `<span>${k.slice(0, -1).map((b) => `<kbd class="pf-key">${b}</kbd> `).join('')}${k[k.length - 1]}</span>`).join('') + '</p>');

/** u: the pieces from index.js: { app, ed, panels, root, toast, toggle, playHere, full, big, busy, flush } */
export function createPad(u) {
  const P = window.pfPad; if (!P) return;
  const { app, ed, panels, root } = u, node = panels.node, body = node.querySelector('.ps-body'), toastB = root.querySelector('.ps-toast button'), veil = document.getElementById('veil');
  let shown = '', since = 0, twice = false, fresh = false, want = null, castOn = false, told = false, wind = null;
  const docked = () => root.classList.contains('is-dock'), sheetFull = () => document.fullscreenElement && document.fullscreenElement.id === 'sheet';
  const can = (el) => !!el && !el.hidden && el.getClientRects().length > 0;

  /** The open panel, when it is one to walk through. The cast that always stands beside a wide window is part of the page: the pointer does that one. */
  function menu() {
    const n = panels.name; if (n !== 'cast') castOn = false;
    if (!n || n === 'cast' && docked() && !castOn) { shown = ''; return null; }
    letGo();
    // (another list means another start for the mark: see again())
    if (n !== shown || fresh) { shown = n; fresh = false; since = performance.now(); twice = !twice; } else if (!P.marked && performance.now() - since < 700) twice = !twice;
    return twice ? [node, node] : [node];
  }
  /** What was pressed redraws the panel: the mark starts again at its first choice. */
  const again = () => { fresh = true; };
  const home = () => { const w = want; want = null; return w && w.isConnected ? w : first(); };
  const first = () => node.querySelector({ build: '[data-act=buildnext], .ps-bigone', set: '.ps-set.on', music: '.ps-tune.on', shape: '.ps-shape.on', share: '[data-act=recsave], [data-act=reccancel], [data-act=record]' }[panels.name] || '.ps-who, [data-act=filmnew], [data-act=try]');

  function open(n) { if (u.busy()) return; if (panels.name !== n) panels.open(n); castOn = n === 'cast'; again(); }
  function turn(by) { const n = panels.name === 'cast' && docked() && !castOn ? -1 : ORDER.indexOf(panels.name); open(ORDER[n < 0 ? 0 : (n + by + ORDER.length) % ORDER.length]); }
  function back() {
    if (sheetFull()) document.exitFullscreen(); else if (root.classList.contains('is-big')) u.big(false);
    else if (panels.name) { castOn = false; panels.close(); }
  }
  const undo = () => { if (panels.name === 'build') { panels.lessLine(); again(); } else u.playHere(); };
  /** LT and RT in a panel. */
  function side(by) { if (panels.name === 'build') { panels.toLine(by); again(); } else if (!u.busy()) { u.flush(); safely(() => app.seek(clamp((app.time || 0) + by * 2, 0, app.duration || 0))); } }
  /** The right stick: the next group of choices in "Make a line", about a page in the others. The mark goes along. */
  function leap(by) {
    const all = [...body.querySelectorAll('button:not(:disabled), input[type=range]')].filter((b) => can(b) && !b.matches(SKIP)), m = P.marked; if (!all.length) { body.scrollBy({ top: by * body.clientHeight * 0.6 }); return; }
    const heads = panels.name === 'build' ? all.filter((b) => { let q = b.previousElementSibling; return q ? q.tagName === 'H3' : b.matches('.ps-bigone, [data-act=buildnext]'); }) : [], list = heads.length > 1 ? heads : all;
    const y = (b) => b.getBoundingClientRect().top, at = m && node.contains(m) ? y(m) : y(all[0]), far = list === heads ? 4 : body.clientHeight * 0.7, on = list.filter((b) => (y(b) - at) * by >= far);
    want = by > 0 ? on[0] || all[all.length - 1] : on[on.length - 1] || all[0]; again();
  }
  const make = () => { if (can(node) && can(toastB)) toastB.click(); else open('build'); };
  const down = (f) => (on) => { if (on) f(); };

  /* the film wound by LT and RT: slowly at first, faster while they are held */
  function letGo() { if (!wind) return; const w = wind; wind = null; if (w.was && app.time < app.duration - 0.05) safely(() => app.play()); }
  function stick(player, p) {
    if (player) return; if (P.pointer.on) tell();
    const by = (p.rt ? 1 : 0) - (p.lt ? 1 : 0), now = performance.now(); if (!by || u.busy()) { letGo(); return; }
    if (!wind) { u.flush(); wind = { was: app.playing, t: now, v: 1 }; safely(() => app.pause()); }
    const dt = Math.min(0.1, (now - wind.t) / 1000); wind.t = now; wind.v = Math.min(Math.max(4, app.duration / 3), wind.v + dt * 5);
    safely(() => app.seek(clamp(app.time + by * wind.v * dt, 0, app.duration)));
  }
  function tell() { if (told) return; told = true; u.toast('Y makes a line. Start plays. RB opens the panels.'); }

  P.setup({
    playing: () => !veil || veil.hidden || veil.classList.contains('gone'),
    menu, home, back, skip: SKIP,
    pointer: { right: false }, stick,
    keys: { b: down(back), start: down(u.toggle), y: down(() => open('build')), x: down(u.playHere), rb: down(() => turn(1)), select: down(u.full) },
    menuKeys: { start: down(u.toggle), y: down(make), x: down(undo), lb: down(() => turn(-1)), rb: down(() => turn(1)), lt: down(() => side(-1)), rt: down(() => side(1)), select: down(u.full),
      rup: down(() => leap(-1)), rdown: down(() => leap(1)) },
    onPress(b) {
      // (a panel that redraws itself throws the button away, and the page behind would then take the press for one of its own and close the panel)
      if (node.contains(b)) node.addEventListener('click', (e) => e.stopPropagation(), { once: true });
      const a = b.dataset.act; if (/^(pick|buildnext|film|starter|surprise|record|recsave|try)$/.test(a)) again();
      // without a keyboard a new film, and a friend's name in the script, go on in "Make a line"
      if (a === 'filmnew' || a === 'who') queueMicrotask(() => open('build'));
    },
    onPads: (n) => { root.classList.toggle('is-pad', n > 0); if (panels.name === 'help') panels.refresh(true); },
  });

  /* the made-up mouse: what the browser does by itself only for a real one */
  root.addEventListener('click', (e) => {
    if (!e.pfPad) return;
    if (e.target === ed.ta) { const n = [...root.querySelectorAll('.ps-mirror > div')].findIndex((d) => e.clientY < d.getBoundingClientRect().bottom); ed.goTo(n < 0 ? ed.lines.length - 1 : n); return; }      // the caret goes to the line that was pressed
    const f = document.activeElement; if (f && f.matches('.ps-root button')) f.blur();
  });
  let held = null;
  const slide = (e) => {      // a slider's knob
    const r = held.getBoundingClientRect(), k = clamp((e.clientX - r.left - 12) / (r.width - 24), 0, 1), was = held.value; held.value = +held.min + k * (held.max - held.min);
    if (held.value !== was) held.dispatchEvent(new Event('input', { bubbles: true }));
  };
  window.addEventListener('pointerdown', (e) => { if (e.pfPad && e.button === 0 && e.target.matches && e.target.matches('.ps-root input[type=range]')) { held = e.target; held.setPointerCapture(e.pointerId); slide(e); } }, true);
  window.addEventListener('pointermove', (e) => { if (held && e.pfPad) slide(e); }, true);
  window.addEventListener('pointerup', (e) => { if (held && e.pfPad) { const h = held; held = null; h.dispatchEvent(new Event('change', { bubbles: true })); h.blur(); } }, true);
}
