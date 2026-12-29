// Controllers. /menu/pad.js reads them (see /menu/PAD.md) and this file tells it what they do here: in the menus they move its mark over the
// buttons; in a match, and where two friends are picked at once, each button is a thing to do for the player whose controller it is.
// It also knows who has a controller in hand, so that the screens can name its buttons where they would name keys. With none plugged in
// (or without /menu/pad.js) nothing here ever happens.
import { cap } from './dom.js';

let n = 0, inHand = false; const told = [], tell = () => { for (const f of told) f(); };
const hold = (v) => { if (v !== inHand) { inHand = v; if (n) tell(); } };
export const padCount = () => n;
/** Does player p play with a controller? Alone: when that is what was touched last. Two: controller 1 is player 1's, controller 2 is player 2's. */
export const hasPad = (p, two) => (two ? n > p : n > 0 && inHand);
export const onPads = (f) => { told.push(f); };

/** What the buttons do in a match. Up is for the d-pad only: a stick pushed sideways slips upwards. */
const DOES = { left: 'left', right: 'right', down: 'down', a: 'cw', rb: 'cw', b: 'ccw', lb: 'ccw', x: 'drop', y: 'drop', lt: 'drop', rt: 'drop' };
export const PAD_CAP = { move: cap('Stick'), cw: cap('A'), drop: cap('X') };
export const PAD_ROW = `<span>${cap('Stick')}${cap('D-pad')} move</span><span>${cap('B')}${cap('A')} turn</span><span>${cap('\u2193')} faster</span><span>${cap('X')}${cap('RT')} drop</span>`;
export const PAD_ALL = 'Controller: stick or D-pad moves, down is faster. A or RB turns right, B or LB turns left. X, Y, LT or RT drops. Start pauses.';

/** at: { screen(), menu() -> the menu that is up or null, ready(), back(), start(), play(k, button, act, down), pick(k, what), gone(it was in hand) } */
export function startPads(at) {
  const P = window.pfPad; if (!P) return;
  const count = () => { const c = P.connected; if (c === n) return; const lost = c < n; if (!lost) inHand = true; n = c; tell(); if (lost) at.gone(inHand); };      // a flat battery stops the match
  const up = [], keys = [0, 1, 2, 3].map((k) => {
    const m = {}, on = (b, f) => { m[b] = (down) => { if (down) hold(true); f(down); }; };
    for (const b in DOES) on(b, (down) => { if (at.screen() === 'play') at.play(k, b, DOES[b], down); else if (down) at.pick(k, { left: 'left', right: 'right', down: 'down', a: 'ready', b: 'back' }[b]); });
    on('up', (down) => { up[k] = down; if (at.screen() === 'play') { if (!down) at.play(k, 'up', 'cw', false); } else if (down) at.pick(k, 'up'); });
    on('start', (down) => { if (!down) return; if (at.screen() === 'play') at.start(); else at.pick(k, 'ready'); });
    return m;
  });
  P.setup({
    playing: () => { count(); return at.ready(); },
    menu: at.menu, home: '.pf-slider, .pf-btn.pink', back: () => { hold(true); at.back(); }, onPress: () => hold(true),
    menuKeys: { start: (down) => { if (down) { hold(true); at.start(); } } },
    keys, stick: (k, p) => { if (up[k]) { up[k] = false; if (at.screen() === 'play' && !(p.ly < -0.55)) at.play(k, 'up', 'cw', true); } },
  });
  for (const t of ['keydown', 'pointerdown']) addEventListener(t, (e) => { if (!e.pfPad) hold(false); }, true);
  for (const t of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(t, count);
}
