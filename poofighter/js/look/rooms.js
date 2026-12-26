// The worlds, as clay sets: a back wall, a view through a hole in it, furniture against it, lamps in front, and
// the ledges and the floor the fight happens on. One file a world in rooms/, what they share in rooms/kit.js.
// Poo is dark brown and the fighters are bright, so the middle of every wall stays calm: the strong colours keep
// to the edges, above the top ledge and behind the hole, and the browns stay small.
// Everything that matters for play (tops of the floor and ledges, their ends) is exactly where the level says.
//
// A set is a function of the floor's y -> { objs, lights, sky, far, wall, ledge(p), ground(p), letters?, bracket? }.
// letters: [text, x, y, size, colour, degrees], written on afterwards by art/backdrop.js.
import { getOven } from './clay.js';
import { C, bracket } from './rooms/kit.js';
import bathroom from './rooms/bathroom.js';
import kitchen from './rooms/kitchen.js';
import park from './rooms/park.js';
import sewer from './rooms/sewer.js';
import restroom from './rooms/restroom.js';
import powder from './rooms/powder.js';
import festival from './rooms/festival.js';
import plane from './rooms/plane.js';
import diner from './rooms/diner.js';
import pizzeria from './rooms/pizzeria.js';
import fancy from './rooms/fancy.js';
import litter from './rooms/litter.js';

const SETS = { bathroom, kitchen, park, sewer, restroom, powder, festival, plane, diner, pizzeria, fancy, litter };
export const ROOMS = Object.keys(SETS);

/** Bakes the room of `level` at `px` pixels per unit -> the oven's canvas (copy it), or null. */
export function bakeRoom(level, px, F) {
  const oven = getOven(); if (!oven.warm) return null;
  const set = SETS[Object.hasOwn(SETS, level.theme) ? level.theme : 'bathroom'](F), plats = level.platforms || [], objs = [...set.objs];
  for (const l of set.lights) objs.push(...l.objs);
  for (const p of plats) {
    if (p.kind === 'floor') objs.push(set.ground(p)); else if (p.kind === 'ledge') { objs.push(set.ledge(p)); if (set.bracket !== false) for (const q of [0.16, 0.84]) objs.push({ build: set.bracket || bracket, at: [p.x + p.w * q, p.y + p.h, 88], lump: 0.5 }); }
    else objs.push({ build: (k) => k.box([0, 0, 0], [p.w / 2, p.h / 2, 60], 8, C.plum, {}), at: [p.x + p.w / 2, p.y + p.h / 2, 40] });
  }
  const cv = oven.bake({ w: 1600, h: 900, px, ss: oven.slow ? 1 : 2, objs, wall: set.wall, far: set.far, lamps: set.lights.map((l) => l.lamp), key: [0.94, 0.86, 0.76], sky: set.sky, ground: [0.42, 0.33, 0.32], ao: 16 });
  return cv && { cv, letters: set.letters };
}
