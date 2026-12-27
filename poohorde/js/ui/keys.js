// Which key does what: the catalog's two sets with the player's own changes (app.save.keys = { p: [{ up: 'KeyE', ... }, { ... }] }, null when nothing
// was changed). With one player both sets are theirs. Every key belongs to one thing only, so changing one may swap two.
import { KEYS } from '../core/catalog.js';
import { cap } from './dom.js';

export const ACTS = ['up', 'down', 'left', 'right', 'big', 'alt'];
export const ACT_NAME = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', big: 'The Big One', alt: 'Reroll' };
export const SETS = 2;
const FIXED = /^(Escape|KeyP|Tab|F\d+|Digit\d|Meta.*|Control.*|Alt.*|OS.*|ContextMenu|PrintScreen)$/;
export const isFixed = (code) => !code || FIXED.test(code);
const PLAIN = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Space: 'Space', Enter: 'Enter', NumpadEnter: 'Num Enter', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', Backspace: 'Bksp', CapsLock: 'Caps', IntlBackslash: '<' };

export function createKeys(app) {
  let map = null, tables = null; const names = new Map(), told = [];
  const mine = (i) => { const k = app.save && app.save.keys, t = k && Array.isArray(k.p) ? k.p[i] : null; return t && typeof t === 'object' ? t : {}; };
  const fresh = (i) => { const b = KEYS[i] || {}, m = mine(i), o = {}; for (const a of ACTS) o[a] = typeof m[a] === 'string' ? m[a] : b[a]; return o; };
  const build = () => { map = new Map(); tables = [fresh(0), fresh(1)]; for (let i = SETS - 1; i >= 0; i--) { const t = tables[i]; for (const a of ACTS) if (t[a]) map.set(t[a], { set: i, act: a }); } };
  const table = (i) => tables[i];
  const changed = () => { build(); for (const f of told) f(); };
  const label = (code) => { if (!code) return '?'; if (/^Arrow|^Space$|^Enter$/.test(code)) return PLAIN[code]; const n = names.get(code); if (n && n.trim()) return n.toUpperCase(); return PLAIN[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '); };
  try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { for (const [c, v] of m) names.set(c, v); for (const f of told) f(); }).catch(() => {}); } catch { /* the plain names will do */ }
  build();
  const of = (i, act) => label(table(i)[act]);
  return {
    table, label, of, onChange: (f) => told.push(f),
    /** key caps: one thing, or the four that walk */
    cap: (i, act) => cap(of(i, act)), walk: (i) => ['up', 'left', 'down', 'right'].map((a) => cap(of(i, a))).join(''),
    /** { set, act } or null */
    find: (code) => map.get(code) || null,
    /** Gives the key to (set, act); whoever had it gets the old one. Returns who that was, or null. */
    bind(i, act, code) {
      const had = map.get(code) || null, old = table(i)[act]; if (had && had.set === i && had.act === act) return null;
      const p = [{ ...table(0) }, { ...table(1) }]; p[i][act] = code; if (had) p[had.set][had.act] = old;
      app.save.keys = { p }; if (app.saveNow) app.saveNow(); changed(); return had;
    },
    reset() { app.save.keys = null; if (app.saveNow) app.saveNow(); changed(); },
  };
}
