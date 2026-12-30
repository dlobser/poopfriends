// The backpack in the middle of a chase, with a controller. One slot is always marked, and the words beside the pack say what works on the pad in hand:
//   a stick and a d-pad:   left / right (or down) choose, up uses the marked one; the stick goes on walking all the while
//   any pad:               Select opens the pack, Select again (or a bumper) goes on to the next, A uses it, B shuts it. It shuts by itself
//   a pad with triggers:   the left trigger held, and A B X Y are the four slots
import { packName } from './hud.js';
const STAY = 4;          // seconds the pack stays open with nothing pressed

/** send(i): use slot i. say(text) */
export function createPackPad(send, say) {
  let at = 0, open = false, left = 0;
  const full = (p) => (p.pack || []).some(Boolean);
  /** the mark is never on an empty slot while there is one with something in it */
  const rest = (p) => { const n = (p.pack || []).length || 1; at %= n; for (let i = 0; i < n && !p.pack[at]; i++) at = (at + 1) % n; };
  function go(p, d) { const n = p.pack.length; for (let i = 1; i <= n; i++) { const j = (at + d * i + n * n) % n; if (p.pack[j]) { at = j; break; } } }
  return {
    get at() { return at; }, get open() { return open; },
    shut() { open = false; },
    /** -> true if this button was the pack's */
    key(b, p) {
      const mine = b === 'select' || /^d(up|down|left|right)$/.test(b) || (open && (b === 'a' || b === 'b' || b === 'lb' || b === 'rb')); if (!mine) return false;
      if (b === 'b') { open = false; return true; } if (!full(p)) { open = false; say('Nothing in your backpack. Pack something in the kitchen.'); return true; }
      rest(p); left = STAY;
      if (b === 'dup' || b === 'a') { open = false; send(at); } else if (b === 'dleft' || b === 'lb') go(p, -1); else if (b === 'select' && !open) open = true; else go(p, 1);
      return true;
    },
    step(p, dt) { rest(p); if (open && ((left -= dt) <= 0 || !full(p) || p.out > 0)) open = false; },
    /** Eat Bun, Put on Cow suit */
    verb(p) { const s = (p.pack || [])[at]; return !s ? '' : `${s.kind === 'suit' ? (p.suit === s.id ? 'Take off' : 'Put on') : 'Eat'} ${packName(s)}`; },
  };
}
