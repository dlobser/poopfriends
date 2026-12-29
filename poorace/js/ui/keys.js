// Which key does what: the catalog's tables with the player's own changes (app.save.keys = { p: [{ up: 'KeyE', ... }, { ... }], solo: { ... } },
// null when nothing was changed). Every key belongs to one thing only, so changing one may swap two.
import { KEYS, KEYS_SOLO } from '../core/catalog.js';

export const ACTS = ['up', 'down', 'jump', 'boost', 'drop'];
export const ACT_NAME = { up: 'Lane up', down: 'Lane down', jump: 'Jump', boost: 'Blast off', drop: 'Throw' };
export const PAD = 3;           // in caps() (screens.js): not a set of keys but a controller
export const SETS = 3;          // 0 player one, 1 player two, 2 the arrows (one player only)
const FIXED = /^(Escape|KeyP|Enter|NumpadEnter|Tab|F\d+|Meta.*|Control.*|Alt.*|ContextMenu|PrintScreen)$/;
export const isFixed = (code) => !code || FIXED.test(code);
const base = (i) => (i < 2 ? KEYS[i] : KEYS_SOLO) || {};
const PLAIN = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Space: 'Space', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', Backspace: 'Bksp', CapsLock: 'Caps', IntlBackslash: '<' };

export function createKeys(app) {
  let map = null; const names = new Map(), told = [];
  const mine = (i) => { const k = app.save && app.save.keys, t = !k ? null : i < 2 ? k.p && k.p[i] : k.solo; return t && typeof t === 'object' ? t : {}; };
  const table = (i) => { const b = base(i), m = mine(i), o = {}; for (const a of ACTS) o[a] = typeof m[a] === 'string' ? m[a] : b[a]; return o; };
  const build = () => { map = new Map(); for (let i = SETS - 1; i >= 0; i--) { const t = table(i); for (const a of ACTS) if (t[a]) map.set(t[a], { set: i, act: a }); } };
  const changed = () => { build(); for (const f of told) f(); };
  const label = (code) => { if (!code) return '?'; if (/^Arrow|^Space$/.test(code)) return PLAIN[code]; const n = names.get(code); if (n && n.trim()) return n.toUpperCase(); return PLAIN[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '); };
  try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { for (const [c, v] of m) names.set(c, v); for (const f of told) f(); }).catch(() => {}); } catch { /* the plain names will do */ }
  build();
  return {
    table, label, of: (i, act) => label(table(i)[act]), onChange: (f) => told.push(f),
    /** { set, act } or null */
    find: (code) => map.get(code) || null,
    /** Gives the key to (set, act); whoever had it gets the old one. Returns who that was, or null. */
    bind(i, act, code) {
      const had = map.get(code) || null, old = table(i)[act]; if (had && had.set === i && had.act === act) return null;
      const k = { p: [table(0), table(1)], solo: table(2) }, of = (s) => (s < 2 ? k.p[s] : k.solo); of(i)[act] = code; if (had) of(had.set)[had.act] = old;
      app.save.keys = k; if (app.saveNow) app.saveNow(); changed(); return had;
    },
    reset() { app.save.keys = null; if (app.saveNow) app.saveNow(); changed(); },
  };
}
