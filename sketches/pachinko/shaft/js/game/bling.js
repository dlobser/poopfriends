// What the game does for the eye and the ear when something goes well: which lamps run, what the run looks like, what the music answers.
// world.hear calls hear() for EVERY event of the simulator, before anything else is done with it; world.step calls step() every step. Nothing here changes the game.
//
// To add an event: one line in WHEN. All of it may be left out.
//   lamps:  'id' (the strings that carry the event's id; if there are none, the nearest) | 'near' | 'all' (every string of the table)
//   o:      how they run (js/game/lights.js)
//   music:  'turn' (a turnaround: a thing that is finished) | 'big' (the long one)        js/audio/jazz.js
//   sound:  one of js/audio/toysounds.js, or a function of the event that names one
//   mutes:  the older sounds the toy's own file makes at the same place, which this one takes the place of
// An event nobody has listed lights its strings if it has an `id`, and counts as finished if it says `big: true`.
import { RUN } from '../shaft/sim.js';

const PAIR = { how: 'fill', times: 2 }, DONE = { lamps: 'all', o: { how: 'fill', times: 2 }, music: 'turn' };
export const WHEN = {
  chute: { lamps: 'all', o: { how: 'chase', times: 2 }, music: 'turn' }, gate: DONE, target: { lamps: 'near', o: { how: 'flash', times: 2 } }, spat: { lamps: 'id', o: { how: 'run' } },
  /* breakables */
  peg: { sound: (e) => (e.what === 'kick' ? 'pegkick' : e.what === 'slow' ? 'pegsoft' : e.what === 'split' && e.split ? null : 'pegdown'), mutes: 'bounce spring plop' }, 'pegs-down': DONE,
  gunk: { sound: 'gunkoff', mutes: 'splat' }, unblocked: { ...DONE, sound: 'unblock', mutes: 'crumble' }, tile: { sound: 'brickoff', mutes: 'crumble' }, 'shell-off': DONE,
  /* movers. mv-full and mv-nook run their own strings from js/shaft/toys/movers.js as well */
  'mv-ring': { sound: 'cupcatch', mutes: 'pipe', lamps: 'id', o: { how: 'out' } }, 'mv-ring-out': { sound: 'cupdrop', mutes: 'plop' }, 'mv-full': { ...DONE, sound: 'wheeldone' }, 'mv-nook': { sound: 'pocketin', mutes: 'pipe sweep', lamps: 'id', o: { how: 'flash', times: 3 } }, 'mv-nook-out': { sound: 'cupdrop' }, 'mv-knock': { sound: (e) => (e.speed > 60 ? 'hood' : null), mutes: 'bounce' },
  /* soft */
  hairrip: { sound: 'hairtear', mutes: 'fan bounce' }, hairopen: { ...DONE, sound: 'unblock', mutes: 'crumble' }, trampin: { sound: 'trampin', mutes: 'bounce' }, trampout: { sound: 'tramp', mutes: 'spring' }, ropehit: { sound: 'ropehit', mutes: 'bounce' }, ropebell: { sound: 'ropebell' }, jelly: { sound: 'jelly', mutes: 'bounce' },
  /* bugs */
  bugtake: { sound: (e) => (e.who === 'spider' ? 'spidergrab' : 'beetlegrab'), mutes: 'plop' }, bugtoss: { sound: (e) => (e.who === 'spider' ? 'spiderthrow' : 'beetletoss'), mutes: 'spring' }, bughit: { sound: (e) => (e.who === 'fly' ? 'flyhit' : 'pillhit'), mutes: 'bounce spring' }, bugswarm: DONE,
  /* the poo in two: whatever the simulator calls it */
  split: { sound: 'split', lamps: 'all', o: { how: 'sparkle' } }, 'split-gone': { sound: 'splitgone' },
};
/** The levels that were there before round 8 stay as they are: only a table with lamps, toys or runs on it is given any of this. */
const ours = (w) => w.blinging ?? (w.blinging = !!(w.L.runs || w.L.lab || (w.L.lamps || []).length || (w.L.toys || []).length));

/** What the screen shows of the run (js/ui/overlay.js draws it): n, left (1 .. 0, the time that is left), pop (1 just now .. 0), gone (1 .. 0: it has ended, was: how long it was) */
export const spree = (w) => w.spree || (w.spree = { n: 0, left: 0, pop: 0, gone: 0, was: 0, full: false, of: null });
/** a word over the middle of the table, above the poo and never down among the flippers */
const word = (w, y, text, kind, life) => w.fxs.text(420, Math.min(y - 130, w.cam.y - w.vh * 0.1), text, kind, life);

export function hear(w, e, poo) {
  if (!ours(w)) return; const L = w.lights, n = poo ? poo.table : -1;
  if (e.type === 'good') {
    const u = Math.min(1, (e.n - 1) / (RUN.max - 1)), sp = spree(w), full = e.n >= RUN.max, first = full && !sp.full; sp.full = full; sp.pop = 1;
    if (e.n < 3) L.near(e.x, e.y, { how: 'run', reach: 0.55 + 0.45 * u, k: 0.7 + 0.3 * u }); else if (!full) L.near(e.x, e.y, { how: 'bounce', k: 1, speed: 1 + u }); else L.near(e.x, e.y, { how: 'fill', speed: 1.8 });
    if (first) { L.all(n, { how: 'chase', times: 3 }); word(w, e.y, 'Full flush!', 'big', 1.6); } else if (e.n === 3) { L.all(n, { how: 'sparkle', times: 2, k: 0.9 }); word(w, e.y, 'On a roll!', 'trick', 1.2); }
    w.emit('lick', e.x, e.y, { n: e.n, fill: first ? 2 : e.n === 3 && RUN.max > 3 ? 1 : 0 }); return;
  }
  const d = WHEN[e.type]; if (!d) { if (e.id !== undefined && e.type !== 'flip' && e.type !== 'drop' && e.type !== 'shot' && e.type !== 'smack') L.run(e.id, { how: 'run', table: n }); if (e.big) { L.all(n, PAIR); w.emit('turnaround', e.x, e.y); } return; }
  if (d.lamps === 'all') { L.all(n, d.o); if (e.id !== undefined) L.run(e.id, { how: 'flash', times: 4 }); } else if (d.lamps === 'id') { if (!L.run(e.id, d.o)) L.near(e.x, e.y, d.o); } else if (d.lamps === 'near') L.near(e.x, e.y, d.o); else if (e.id !== undefined) L.run(e.id, { how: 'sparkle', k: 0.8 });
  const sound = typeof d.sound === 'function' ? d.sound(e) : d.sound; if (sound) w.emit(sound, e.x, e.y, { mutes: d.mutes, n: e.n, speed: e.speed, mid: e.mid, paid: e.paid });
  if (d.music) w.emit('turnaround', e.x, e.y, { n: e.type === 'chute' ? e.n : 1 });
}
export function step(w, dt) {
  if (!ours(w)) return;
  w.rollT = (w.rollT || 0) - dt; if (w.rollT <= 0) for (const t of w.sim.toys || []) if (t.mode === 'roll' && t.has) { w.emit('beetleroll', t.has.b.x, t.has.b.y); w.rollT = 0.5; break; }      // a beetle rolling a poo: half a second of its sound at a time, for as long as he rolls
  const sp = spree(w), q = w.sim.poo, on = q && q.alive && q.run && w.sim.t - q.runT <= RUN.gap, n = on ? q.run : 0, L = w.lights;
  if (sp.n && !n) { sp.was = sp.n; sp.gone = 1; sp.full = false; if (sp.n > 1 && sp.of === q) w.emit('runend', q.b.x, q.b.y, { n: sp.n }); }
  sp.of = q; sp.n = n; sp.left = n ? 1 - (w.sim.t - q.runT) / RUN.gap : 0; sp.pop = Math.max(0, sp.pop - dt * 4); sp.gone = Math.max(0, sp.gone - dt * 2.5);
  L.table = q && q.alive ? q.table : -1; const goal = n > 1 ? (n - 1) / (RUN.max - 1) * (0.55 + 0.45 * sp.left) : 0; L.mood += (goal - L.mood) * Math.min(1, dt * (goal > L.mood ? 8 : 2.5)); if (L.mood < 0.01) L.mood = 0;
}
