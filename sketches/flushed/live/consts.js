// Shared numbers for the live test. World units are pixels of a 1280 x 720 picture, y down, origin top-left.
export const W = 1280, H = 720;
export const CELL = 4, GW = W / CELL, GH = H / CELL;   // the clay grid: 320 x 180 cells
export const CUBE = 40;                                 // side of a poo cube
export const HERO = { w: 30, h: 54 };                   // collision box; position is the middle of the feet
export const GUT = 8;                                   // slots in the gut
export const MAT = { NONE: 0, CLAY: 1, POO: 2 };
// sRGB 0..1. skin = the pressed outer face, flesh / flesh2 = what a fresh cut shows (rim, then deeper)
export const MATERIALS = [
  null,
  { name: 'plum clay', skin: [0.36, 0.15, 0.40], flesh: [0.94, 0.86, 0.74], flesh2: [0.88, 0.47, 0.58] },
  { name: 'poo', skin: [0.37, 0.21, 0.12], flesh: [0.47, 0.29, 0.16], flesh2: [0.29, 0.15, 0.08] },
];
// Sprite frames every bake must provide (atlas pixels = world pixels).
export const FRAMES = ['kengo.stand', 'kengo.run0', 'kengo.run1', 'kengo.jump', 'kengo.squat', 'kengo.eat', 'cube.0', 'cube.1', 'cube.2', 'bulb'];
