// Toys: the parts the newer levels (3 and up) are made of. A toy is a kind, and a kind is a handful of functions; the simulator (js/shaft/sim.js) and the
// game (js/game/world.js) call them and know nothing else about them. CONTRACT.md section 7 says all of it; in short:
//
//   KINDS.<kind> = {
//     make(sim, d)              once a game. d: the level's plain data for this toy ({ kind, table, ... }, already where its table is). -> the toy: any object.
//                               It must have box: [x0, y0, x1, y1], everywhere the toy can ever be. Bodies it adds carry user: { toy, kind: 'toy', part?, quiet? }.
//                               Luck comes from sim.rnd() and from nowhere else (the same seed must give the same game).
//     reset(sim, toy)           before every poo
//     step(sim, toy, dt)        every step, before the physics moves anything
//     touch(sim, toy, ball, h)  a ball touches one of the toy's bodies. h: { body, part, x, y, nx, ny (from the toy towards the ball), speed, began }. Called after the physics step: bodies may be removed here.
//     after(sim, toy, ball)     every step after the physics, for every ball in the air on the toy's table: catching, grabbing, anything that goes by nearness
//     blocked(sim, toy, x, y, r, t)   for the aiming dots: would a ball of radius r at (x, y), t seconds from now, touch the toy? -> true | false
//     draw(X, toy, t, world)    X: the Fx of js/game/fx.js (X.band, X.pip, X.part, X.burst; X.u = true puts what follows under the poo). t: seconds
//   }
//   HEAR.<event type>(world, e, poo)   what the game does when a toy says sim.emit('<event type>', x, y, { ... }): words, bits, lights, and world.emit(...) for the sound
//
// One file a family. A kind's name is its own: no two files may use the same.
import * as movers from './movers.js';
import * as breakables from './breakables.js';
import * as soft from './soft.js';
import * as bugs from './bugs.js';

export const TOYS = {}, HEAR = {};
for (const [name, m] of Object.entries({ movers, breakables, soft, bugs })) {
  for (const [k, v] of Object.entries(m.KINDS || {})) { if (TOYS[k]) throw new Error(`toys: the kind "${k}" is in two files (${name})`); TOYS[k] = v; }
  for (const [k, v] of Object.entries(m.HEAR || {})) { if (HEAR[k]) throw new Error(`toys: the event "${k}" is heard in two files (${name})`); HEAR[k] = v; }
}
