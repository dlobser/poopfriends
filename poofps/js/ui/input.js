// Every way of steering, made into the one `input` the game takes each step (CONTRACT.md, section 9). Keys by where they are (event.code), the mouse by pointer lock, the controller through
// /menu/pad.js (index.js passes each controller's state to pad()), thumbs through touch.js. Nothing acts while a menu is up, and whatever was held when a menu closed must be let go before it counts.
import { DT, PLAYER } from '../core/catalog.js';
import { clamp, num } from './dom.js';
const MOUSE = 0.0023, STICK = 3.7, DEAD = 0.18;
const K = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA'], right: ['KeyD'], turnL: ['ArrowLeft'], turnR: ['ArrowRight'], fire: ['KeyF', 'ControlLeft', 'ControlRight'], use: ['KeyE', 'Space'], walk: ['ShiftLeft', 'ShiftRight'] };
const MINE = new Set([...Object.values(K).flat(), 'Tab', 'KeyM', 'KeyN', 'KeyQ', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', ...Array.from({ length: 9 }, (_, i) => 'Digit' + (i + 1))]);
const BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'select', 'dup', 'ddown', 'dleft', 'dright'], FIRE = ['rt', 'rb', 'x'], USE = ['a', 'lb'];
/** the turning stick: slow near the middle, all of it only at the edge */
export const curve = (v) => { const a = Math.abs(v); if (a <= 0.14) return 0; const k = Math.min(1, (a - 0.14) / 0.82); return Math.sign(v) * (0.28 * k + 0.72 * k * k * k); };

export function createInput(app, { touch, map, pause }) {
  const down = new Set(), stale = new Set(), pads = new Map(), view = document.getElementById('view');
  let on = false, mouse = false, mouseStale = false, dx = 0, weapon = 0, wheelAt = 0, tapFire = false, tapUse = false, asked = false, refused = 0, lostAt = -1e9, mine = false;
  const held = (list) => list.some((c) => down.has(c) && !stale.has(c)), want = () => on && app.settings.mouse !== false, isLocked = () => document.pointerLockElement === view || document.pointerLockElement === document.body;
  const canLock = !!view.requestPointerLock;

  /* ───────── the mouse ───────── */
  function lock() {
    if (!canLock || app.settings.mouse === false || isLocked() || asked) return; asked = true;
    const no = () => { if (asked) { asked = false; refused++; } }; try { const p = view.requestPointerLock(); if (p && p.then) p.then(() => { asked = false; refused = 0; }, no); else setTimeout(() => { asked = false; }, 500); } catch { no(); }
  }
  document.addEventListener('pointerlockerror', () => { if (asked) { asked = false; refused++; } });
  function free() { if (isLocked()) { mine = true; document.exitPointerLock(); } }
  document.addEventListener('pointerlockchange', () => { if (isLocked()) { asked = false; refused = 0; mine = false; dx = 0; return; } mouse = false; if (on && !mine) { lostAt = performance.now(); pause(); } mine = false; });
  addEventListener('mousemove', (e) => { if (on && isLocked() && Math.abs(num(e.movementX)) < 600) dx += num(e.movementX); });
  addEventListener('mousedown', (e) => {
    if (!on || e.button !== 0 || e.pfPad || (e.target.closest && e.target.closest('button,a'))) return; e.preventDefault();
    if (touch.recent()) return;                                                      // a tap also makes a mouse press, later
    if (want() && canLock && !isLocked() && refused < 2) { lock(); return; }        // the first click takes hold of the mouse and throws nothing
    mouse = true; mouseStale = false; tapFire = true;
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) { mouse = false; mouseStale = false; } });
  addEventListener('contextmenu', (e) => { if (on) e.preventDefault(); });
  addEventListener('wheel', (e) => { if (!on || e.pfPad) return; if (e.cancelable) e.preventDefault(); const t = performance.now(); if (Math.abs(e.deltaY) < 2 || t - wheelAt < 110) return; wheelAt = t; weapon = e.deltaY > 0 ? 'next' : 'prev'; }, { passive: false });
  addEventListener('blur', () => { down.clear(); stale.clear(); mouse = false; });

  /* ───────── keys: index.js passes every keydown and keyup on. true = it was for the game ───────── */
  function key(e) {
    const c = e.code; if (e.type === 'keyup') { down.delete(c); stale.delete(c); return false; }
    const fresh = !down.has(c) && !e.repeat; if (fresh) { down.add(c); if (!on) stale.add(c); } if (!on || !MINE.has(c)) return false;
    if (fresh) {
      if (K.fire.includes(c)) tapFire = true; else if (K.use.includes(c)) tapUse = true; else if (/^Digit[1-7]$/.test(c)) weapon = +c[5]; else if (c === 'KeyQ') weapon = 'prev';
      else if (c === 'Tab' || c === 'KeyM') map.toggle(); else if (c === 'KeyN' && map.on) map.turn = !map.turn;
    }
    if (map.on && (c === 'Equal' || c === 'NumpadAdd')) map.zoom(1); if (map.on && (c === 'Minus' || c === 'NumpadSubtract')) map.zoom(-1);
    return true;
  }

  /* ───────── a controller, once a picture ───────── */
  function pad(k, p) {
    let s = pads.get(k); if (!s) pads.set(k, s = { was: {}, stale: new Set(), fresh: true, lx: 0, ly: 0, rx: 0, fire: false, use: false });
    if (s.fresh) { s.fresh = false; for (const n of BUTTONS) if (p[n]) s.stale.add(n); }
    const now = {}; for (const n of BUTTONS) { if (!p[n]) s.stale.delete(n); now[n] = !!p[n] && !s.stale.has(n); } const hit = (n) => now[n] && !s.was[n];
    s.lx = num(p.lx); s.ly = num(p.ly); s.rx = num(p.rx); s.fire = FIRE.some((n) => now[n]); s.use = USE.some((n) => now[n]);
    if (on) {
      if (FIRE.some(hit)) tapFire = true; if (USE.some(hit)) tapUse = true; if (hit('y') || hit('dright')) weapon = 'next'; if (hit('dleft')) weapon = 'prev';
      if (hit('select') || hit('dup')) map.toggle(); if (hit('ddown') && map.on) map.cycle();
    }
    s.was = now;
  }

  const zero = () => ({ move: 0, strafe: 0, turn: 0, fire: false, use: false, run: false, weapon: 0 });
  /** one game step's worth */
  function read() {
    if (!on) return zero(); const S = app.settings, look = clamp(num(S.look, 1), 0.2, 4), o = zero(), b = (x) => (held(x) ? 1 : 0);
    o.move = b(K.up) - b(K.down); o.strafe = b(K.right) - b(K.left); o.turn = (b(K.turnL) - b(K.turnR)) * PLAYER.turn * look * DT;
    o.run = S.run === false ? !held(K.walk) : held(K.walk);                          // in the game's words `run` held means walk: with Always run off it is the other way round
    if (!o.move && !o.strafe) o.run = false;
    o.fire = tapFire || held(K.fire) || (mouse && !mouseStale); o.use = tapUse || held(K.use);
    if (S.mouse !== false && dx) o.turn -= dx * MOUSE * look; dx = 0;
    for (const s of pads.values()) {
      const m = Math.hypot(s.lx, s.ly); if (m > DEAD) { const k = Math.min(1, (m - DEAD) / (0.95 - DEAD)) / m; o.move -= s.ly * k; o.strafe += s.lx * k; }
      o.turn -= curve(s.rx) * STICK * look * DT; o.fire ||= s.fire; o.use ||= s.use;
    }
    const T = touch.take(); o.move += T.move; o.strafe += T.strafe; o.turn -= T.turn * look; o.fire ||= T.fire; o.use ||= T.use; if (T.weapon) weapon = T.weapon;
    o.move = clamp(o.move, -1, 1); o.strafe = clamp(o.strafe, -1, 1); if (Math.abs(o.turn) < 1e-9) o.turn = 0; o.weapon = weapon; weapon = 0; tapFire = tapUse = false; return o;
  }
  /** play begins or a menu comes up */
  function setOn(v) {
    on = !!v; dx = 0; weapon = 0; tapFire = tapUse = false; for (const c of down) stale.add(c); mouseStale = mouse; for (const s of pads.values()) { s.fresh = true; s.was = {}; s.stale.clear(); s.lx = s.ly = s.rx = 0; s.fire = s.use = false; }
    if (!on) free();
  }
  return { read, key, pad, setOn, lock, free, padsGone() { pads.clear(); }, get locked() { return isLocked(); }, get needsClick() { return want() && canLock && !isLocked() && refused < 2; }, get justLost() { return performance.now() - lostAt < 350; } };
}
