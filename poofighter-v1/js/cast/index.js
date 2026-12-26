// The sixteen abilities and the CPU player.
//
// An ability file writes plain {start, update, max, ai}. Here each one gets its own clock (ab.data.t, so it
// does not matter whether the game advances ab.t before or after the call), stops by itself when its
// fighter is stunned, buried or flattened, cannot outlive `max` seconds, and cannot throw into the frame.
// `ai` = {face: 'away'|'toward', good(c) -> 0..1, steer(c, out)} is what the bot reads.
import * as rabbit from './rabbit.js';
import * as wombat from './wombat.js';
import * as cow from './cow.js';
import * as bird from './bird.js';
import * as hippo from './hippo.js';
import * as penguin from './penguin.js';
import * as goose from './goose.js';
import * as elephant from './elephant.js';
import { interrupted, setFlags } from './util.js';
import { makeBot } from './bot.js';

const warned = new Set();
function warn(id, err) {
  if (warned.has(id)) return;
  warned.add(id);
  console.warn(`[cast] ability "${id}"`, err);
}

function wrap(id, def) {
  return {
    ai: def.ai, max: def.max,
    start(ctx, p, ab) {
      if (!ab.data) ab.data = {};
      ab.data.t = 0;
      if (!p.flags) setFlags(p, {});
      try { def.start(ctx, p, ab); } catch (err) { warn(id, err); ab.data.dead = true; }
    },
    update(ctx, p, ab, dt) {
      const d = ab.data || (ab.data = { t: 0 });
      if (!(dt > 0)) dt = 1 / 60;
      d.t = (d.t || 0) + dt;
      if (d.dead || interrupted(p) || d.t > def.max) return true;
      try { return !!def.update(ctx, p, ab, dt); } catch (err) { warn(id, err); return true; }
    },
  };
}

export const abilities = {};
for (const set of [rabbit, wombat, cow, bird, hippo, penguin, goose, elephant]) {
  for (const id in set) abilities[id] = wrap(id, set[id]);
}

export function init(app) {
  return {
    abilities,
    createBot: (a, i, level = 1) => makeBot(a || app, i, level, abilities),
  };
}
