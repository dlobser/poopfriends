// The rules' own small numbers: timings and distances the catalog does not name. Balance lives in ../core/catalog.js.
export const T = Object.freeze({
  knockFade: 10,          // a throw dies away as exp(-knockFade * s)
  fatHop: 0.6,            // a bounce lasts this much of a jump (its height: PLAYER.jump.bounce)
  duck: 20,               // this high in a jump, straight shots and bites pass under you
  shore: 10,              // walkers stop this far from the water
  lobHigh: 130,           // how high a lob flies
  shotZ: 28,              // how high a straight shot flies
  friend: 70,             // touch a lost friend from this far
  foundSecs: 3,           // then they stand there this long before they go home
  prompt: 60,             // "beside the bus"
  shake: 40,              // a poop of yours landing within a tree's r + this shakes it
  alert: 0.6,             // an animal looks at you this long before it starts
  act: 0.45,              // and holds its pose this long after letting go
  rest: 2.5,              // a goose that gave up leaves you alone for this long
  fleeTo: 1.7,            // a chicken stops running at `see` times this
  amble: 0.4,             // grazing speed, against `speed`
  roam: 150,              // how far from its own spot an animal grazes
  dropRest: 0.5,          // a drop hops this long before it can fly to you
  dropSpeed: 640,
  crash: 0.35,            // a charging animal that gets this much less far than it wanted has run into something
  gasEdge: 30,            // animals keep this much outside a cloud
  flockCall: 520,         // a rabbit that has seen you tells its flock this far
  flockPast: 260,         // and they run to this far beyond you
  hang: 0.8,              // a jump lasts and rises gravity ** -hang times as long and high: about twice, on the Moon
  far: 0.4,               // what is lobbed or shot goes gravity ** -far times as far, and as long
  flingSecs: 1.5, flingHigh: 280,      // off a bronto's tail
  inRing: 330,            // this near to where it would throw you, it does not
});
