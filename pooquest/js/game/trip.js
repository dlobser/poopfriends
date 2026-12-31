// Round four (CONTRACT.md 14): the bus that flies, the way home, the witch's cauldron and the Seamstress.
import { AREAS, BUS, CREW, CREW_IDS, FIRST, INGREDIENT_IDS, KITCHEN, POT_IDS, RECIPES, SUITS, SWAP, THINGS } from '../core/catalog.js';
import { newOven, shelve } from './kitchen.js';
import { enter, gap, solidOf } from './world.js';
import { spend, swallow } from './you.js';

/** A kitchen with one oven and a small shelf: advance() runs it like the one at home. */
export const newPot = () => ({ ovens: [newOven(POT_IDS[0])], pantry: {}, pantryN: 0, cap: KITCHEN.potCap, stock: {} });
/** the bus needs no gas any more */
export const free = (game) => CREW_IDS.some((id) => game.crew[id] && CREW[id].free);
const thirsty = (game) => !!game.crew.mechanic && !free(game) && game.area === FIRST && game.tank < BUS.tank;

/** Gas of yours came down here: if the bus is near and wants it, it goes in the tank. */
export function pump(g, x, y) {
  const { game } = g; if (!thirsty(game)) return false;
  const bus = game.things.find((t) => t.kind === 'bus'); if (!bus || gap(solidOf(bus), x, y) > BUS.near) return false;
  game.tank++; g.emit('fuel', bus.x, bus.y, { tank: game.tank }); return true;
}
/** for the aim help: the bus, while it wants gas */
export const pumpAt = (g) => (thirsty(g.game) ? g.game.things.find((t) => t.kind === 'bus') : null);

const TUFTS = INGREDIENT_IDS.filter((id) => id.startsWith('tuft.'));
/** how many tufts of any kind you have, on you and in the house */
export const tufts = (game) => TUFTS.reduce((n, id) => n + (game.player.basket[id] || 0) + (game.kitchen.stock[id] || 0), 0);

/** What the game can do because of all this. at(kind): you stand beside one, and nothing else is going on. */
export function trips(g) {
  const { game } = g, p = game.player, at = (kind) => p.prompt === kind && p.out <= 0 && !game.scene;
  const begin = (kind, secs, to) => { p.jumpT = -1; p.z = 0; p.moving = false; game.scene = { kind, t: 0, secs, to }; p.prompt = 'skip'; g.emit('liftoff', p.x, p.y, { kind }); return true; };
  return {
    /** all the gas in your gut that fits, into the tank */
    fuel() {
      if (!at('bus') || !thirsty(game)) return false;
      const n = Math.min(BUS.tank - game.tank, p.gut.gas); if (!n) return g.nope('gas');
      for (let i = 0; i < n; i++) spend(g, 'gas');
      game.tank += n; g.count('pooped', n); g.emit('fuel', p.x, p.y, { tank: game.tank }); return n;
    },
    /** to the Moon, or home from it */
    fly() {
      if (!at('bus')) return false; if (game.area !== FIRST) return begin('fly', BUS.up, FIRST);
      if (!game.crew.mechanic || (!free(game) && game.tank < BUS.tank)) return g.nope('tank');
      return begin('fly', BUS.up, 'moon');
    },
    driveHome() { if (!at('bus') || game.area !== FIRST || !CREW_IDS.every((id) => game.crew[id])) return false; return begin('home', BUS.home, FIRST); },
    skipScene() { if (!game.scene) return false; game.scene.t = game.scene.secs; return true; },

    /** the witch's pot: what it makes; hurry it; take one out and eat it, or put it in the backpack */
    brew(id) { if (!at('cauldron') || !POT_IDS.includes(id)) return false; game.pot.ovens[0].recipe = id; return true; },
    stir() { const o = game.pot.ovens[0]; if (!at('cauldron') || !o.now) return false; o.t += KITCHEN.tap; g.emit('stir', p.x, p.y); return true; },
    ladle(id, how = 'eat') {
      const P = game.pot; if (!at('cauldron') || !(P.pantry[id] > 0)) return false;
      if (how === 'pack') { const i = p.pack.indexOf(null); if (i < 0) return g.nope('room'); p.pack[i] = { kind: 'food', id }; } else if (!swallow(g, id, 1)) return false;
      shelve(P, id, -1); return true;
    },
    /** the Seamstress: any suit for SWAP.need tufts of any kind */
    swap(id) {
      if (!at('seamstress') || !SUITS[id] || p.suits.includes(id)) return false; if (tufts(game) < SWAP.need) return g.nope('swap');
      let n = SWAP.need; for (const bag of [p.basket, game.kitchen.stock]) for (const k of TUFTS) { const q = Math.min(n, bag[k] || 0); if (q) { bag[k] -= q; n -= q; } }
      p.suits.push(id); const i = p.pack.indexOf(null); if (i >= 0) p.pack[i] = { kind: 'suit', id };      // no room on you: it is at home
      g.count('sewn'); g.emit('sew', p.x, p.y, { suit: id, packed: i >= 0 }); return true;
    },
  };
}
/** You are at the cauldron: everything on you that it can cook goes in. -> what */
export function fillPot(g) {
  const { player: p, pot } = g.game, put = {};
  for (const k of new Set(POT_IDS.flatMap((id) => Object.keys(RECIPES[id].needs)))) if (p.basket[k] > 0) { put[k] = p.basket[k]; pot.stock[k] = (pot.stock[k] || 0) + put[k]; delete p.basket[k]; }
  return put;
}
/** The bus is in the air: nothing else happens. */
export function stepScene(g, dt) {
  const { game } = g, S = game.scene, p = game.player; p.vx = p.vy = 0; p.moving = false; p.hurtT += dt; g.want = { poop: false, jump: false };
  S.t += dt; if (S.t < S.secs) return;
  game.scene = null; p.prompt = null;
  if (S.kind === 'home') { game.done = true; enter(g, FIRST, BUS.at, game.area); g.emit('end', p.x, p.y); return; }
  if (S.to !== FIRST && !free(game)) game.tank = 0;
  g.count('flown'); enter(g, S.to, S.to === FIRST ? BUS.at : AREAS[S.to].start, game.area); g.emit('travel', p.x, p.y, { id: S.to });
}
/** Holes you walk into (THINGS[].pit): a heart, and back to its rim; in the dark, back to where the dark begins. */
export function fall(g, hurt) {
  const { game } = g, p = game.player, t = g.pits.find((q) => { const [rx, ry] = THINGS[q.kind].pit; return ((p.x - q.x) / rx) ** 2 + ((p.y - q.y) / ry) ** 2 < 1; }); if (!t) return;
  const dark = AREAS[game.area].dark, [rx, ry] = THINGS[t.kind].pit, x = p.x, y = p.y;
  g.count('fallen'); g.emit('pit', x, y, { dark: !!dark && x > dark });
  if (dark && x > dark) p.x = dark - 70; else { let dx = (x - t.x) / rx, dy = (y - t.y) / ry; const l = Math.hypot(dx, dy); if (l < 0.01) { dx = -1; dy = 0; } else { dx /= l; dy /= l; } p.x = t.x + dx * (rx + 26); p.y = t.y + dy * (ry + 26); }
  hurt(g, 1, x, y, 0);
}
