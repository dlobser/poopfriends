// Keys and gamepads -> one small state per player. Everything else reads `input.players[i]`.
// Edges (pressed/released) are per LOGIC STEP: main calls input.poll() once before each game update,
// and a tap that starts and ends between two polls still counts as pressed once.
import { KEYS, keyOwner } from './catalog.js';

export const BUTTONS = ['left', 'right', 'up', 'down', 'poop', 'a', 'b'];

function blank() {
  const o = { device: 'keys', axisX: 0 };
  for (const b of BUTTONS) o[b] = false;
  o.pressed = {}; o.released = {};
  for (const b of BUTTONS) { o.pressed[b] = false; o.released[b] = false; }
  return o;
}

export function createInput(target = typeof window !== 'undefined' ? window : null) {
  const down = new Set();   // codes held right now
  const hit = new Set();    // codes that went down since the last poll
  const players = [blank(), blank()];
  const cpu = [null, null];
  const menu = { up: false, down: false, left: false, right: false, ok: false, back: false, pause: false };
  // keys the browser must not act on; the players' own are looked up live, because the Keys screen changes them
  const mine = new Set(['Enter', 'Escape', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
  const padPrev = [{}, {}];
  const stickUp = [false, false];                     // per player, for one poll: the stick went up (menus only: js/ui/index.js)
  let anyHit = false;
  /** scripted input for tests: input.inject[i] = {left:true, ...} is OR-ed in until set to null */
  const inject = [null, null];

  if (target) {
    target.addEventListener('keydown', (e) => {
      // Ctrl or Alt means a browser shortcut, unless a player has that very key as a button
      if (e.metaKey || (e.ctrlKey && !keyOwner('ControlLeft') && !keyOwner('ControlRight')) || (e.altKey && !keyOwner('AltLeft') && !keyOwner('AltRight'))) return;
      if (mine.has(e.code) || keyOwner(e.code)) e.preventDefault();
      if (e.repeat) return;
      down.add(e.code); hit.add(e.code); anyHit = true;
    });
    target.addEventListener('keyup', (e) => { down.delete(e.code); });
    target.addEventListener('blur', () => { down.clear(); });
  }

  function pads() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
    const out = [];
    for (const p of navigator.getGamepads()) if (p && p.connected) out.push(p);
    return out;
  }

  /** Which pad belongs to which player: pads go to the human players, last human first. */
  function padFor(i, list) {
    if (!list.length) return null;
    const humans = [0, 1].filter((k) => !cpu[k]).reverse();
    const at = humans.indexOf(i);
    return at >= 0 && at < list.length ? list[at] : null;
  }

  function poll() {
    const list = pads();
    let padAny = false;
    for (const k in menu) menu[k] = false;
    stickUp[0] = stickUp[1] = false;
    for (let i = 0; i < 2; i++) {
      const p = players[i], keys = KEYS[i], now = {};
      if (cpu[i]) {
        // a bot fills the same structure a keyboard would
        const want = cpu[i](i) || {};
        for (const b of BUTTONS) now[b] = !!want[b];
        p.device = 'cpu';
      } else {
        for (const b of BUTTONS) now[b] = down.has(keys[b]) || hit.has(keys[b]);
        p.device = 'keys';
        const pad = padFor(i, list);
        if (pad) {
          const B = (n) => !!(pad.buttons[n] && pad.buttons[n].pressed);
          const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
          const g = { left: ax < -0.4 || B(14), right: ax > 0.4 || B(15), up: B(0) || B(12), down: ay > 0.55 || B(13),
            poop: B(2) || B(7), a: B(1) || B(4), b: B(3) || B(5) };
          let used = false;
          for (const b of BUTTONS) if (g[b]) { now[b] = true; used = true; }
          if (used) p.device = 'pad';
          const prev = padPrev[i];
          if (B(9) && !prev.start) { menu.pause = true; padAny = true; }
          if (B(0) && !prev.ok) { menu.ok = true; padAny = true; }
          if (B(1) && !prev.back) menu.back = true;
          // the stick pushed up: nothing in a fight (A jumps), but it is "up" in a menu
          const sUp = ay < -0.55; stickUp[i] = sUp && !prev.sUp; if (stickUp[i]) padAny = true;
          prev.start = B(9); prev.ok = B(0); prev.back = B(1); prev.sUp = sUp;
        }
        if (inject[i]) for (const b of BUTTONS) if (inject[i][b]) now[b] = true;
      }
      for (const b of BUTTONS) {
        p.pressed[b] = now[b] && !p[b];
        p.released[b] = !now[b] && p[b];
        p[b] = now[b];
      }
      p.axisX = (p.right ? 1 : 0) - (p.left ? 1 : 0);
      if (!cpu[i]) {
        if (p.pressed.up) menu.up = true;
        if (p.pressed.down) menu.down = true;
        if (p.pressed.left) menu.left = true;
        if (p.pressed.right) menu.right = true;
      }
    }
    // the arrows and Space work the menus only while no human has them as a button: then they do that button's job
    const free = (code) => { if (!hit.has(code)) return false; const o = keyOwner(code); return !o || !!cpu[o.i]; };
    if (free('ArrowUp')) menu.up = true;
    if (free('ArrowDown')) menu.down = true;
    if (free('ArrowLeft')) menu.left = true;
    if (free('ArrowRight')) menu.right = true;
    if (hit.has('Enter') || free('Space')) menu.ok = true;
    if (hit.has('Escape')) { menu.back = true; menu.pause = true; }
    input.any = anyHit || padAny;
    anyHit = false;
    hit.clear();
  }

  const input = {
    players, menu, stickUp, any: false, inject,
    poll,
    /** fn(playerIndex) -> {left, right, up, down, poop, a, b} booleans, or null for a human */
    setCpu(i, fn) { cpu[i] = fn || null; },
    isCpu: (i) => !!cpu[i],
    /** true while that key (KeyboardEvent.code) is held: for debug keys only */
    held: (code) => down.has(code),
  };
  return input;
}
