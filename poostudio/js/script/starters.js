// Short films to begin with, and the gag machine behind "Surprise me". A visitor's first ten seconds are the first starter.
import { ANIMALS, ANIMAL_IDS, THEME_IDS } from '../core/catalog.js';

const film = (id, name, ...lines) => ({ id, name, text: lines.join('\n') });
export const STARTERS = [
  film('incident', 'The Incident',                      // a tiptoe, a poop, a lie, and the evidence
    'music: sneaky', 'Bun-Bun sneaks in from the left to the middle quickly', 'Bun-Bun looks at us', 'Bun-Bun poops', 'Cubby enters from the right', 'Bun-Bun says: it was like that when I got here', 'Cubby sniffs', 'Cubby says: it has your eyes', 'Bun-Bun runs off to the left'),
  film('wet-floor', 'Wet Floor',                        // the sign, a flood, a slip
    'music: happy', 'a sign is on the left that says: DRY FLOOR', 'Squirt waddles in from the right to the middle quickly', 'Squirt looks at the sign', 'Squirt poops a flood', 'the sign says: WET FLOOR', 'Squirt leaves quickly', 'Honk runs in from the left to the middle', 'Honk slips on the poop', 'Honk says: who even wrote that sign'),
  film('hot-chili', 'One Hot Chili',                    // a thing, the camera, a thought, the biggest of them all
    'set: kitchen', 'a chili is in the middle', 'Patty enters from the left', 'Patty eats the chili', 'camera pushes in on Patty', 'Patty thinks: oh no', 'Patty trembles', 'camera goes wide', 'Patty poops a mountain', 'Patty says: needs salt'),
  film('any-day-now', 'Any Day Now',                    // waiting, a caption, a very small result
    'set: bathroom', 'music: sad', 'a toilet is in the middle', 'Dumpy walks in from the left', 'Dumpy sits on the toilet', 'Dumpy strains', 'caption: Three hours later', 'Dumpy strains', 'Dumpy poops pellets', 'Dumpy shouts: I AM A NEW ELEPHANT', 'Dumpy dances'),
  film('romantic-gift', 'A Romantic Gift',              // giving, eating, love, regret
    'set: garden', 'music: happy', 'Propeller is on the right', 'a donut is on the far left', 'Squirt enters from the left', 'Squirt gives the donut to Propeller', 'Propeller falls in love', 'Propeller eats the donut', 'Squirt whispers: I found it in the toilet', 'Propeller faints'),
  film('dance-off', 'The Dance Off',                    // meanwhile, dances, a cube
    'title: The Dance Off', 'set: stage', 'music: grand', 'Splat drops in from the top left', 'meanwhile Honk drops in from the top right', 'Splat does the worm for 3 seconds', 'Honk twerks for 3 seconds', 'Honk poops a cube', 'Honk gasps', 'meanwhile Splat gasps', 'Splat says: okay, you win'),
  film('plunger', 'The Plunger Problem',                // throwing, a pratfall, a chase
    'music: chase', 'Cubby is on the left', 'Honk is on the right', 'Cubby poops on the toilet', 'Honk shouts: YOU BLOCKED IT', 'Honk throws the plunger at Cubby', 'Cubby faints', 'camera pushes in on Honk', 'Honk whispers: act normal', 'Honk moonwalks off to the right'),
  film('small-step', 'One Small Step',                 // outer space, a speech, somebody was here first
    'set: space', 'music: grand', 'Cubby drops in from the top slowly', 'Cubby looks around', 'Cubby says: one small step for a wombat', 'Cubby poops a mountain', 'Cubby says: one giant dump for wombatkind', 'Honk rises through the floor to the far right', 'Honk says: I just mopped this moon'),
  film('sewer-song', 'Song of the Sewer',               // rising through the floor, singing, somebody overhead
    'set: sewer', 'music: grand', 'Bun-Bun rises through the floor', 'Bun-Bun sings: oh what a beautiful smell', 'Splat drops in from the top right', 'Splat poops on Bun-Bun', 'camera cuts to Bun-Bun', 'wait 2 beats', 'Bun-Bun says: I walked into that one'),
];

/* ------------------------------------------------------------------ surprise */
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const COMES = ['enters from the left', 'sneaks in from the left', 'runs in from the left', 'drops in from the top left', 'hops in from the left', 'waddles in from the left', 'rises through the floor'];
const COMES2 = ['enters from the right', 'runs in from the right', 'drops in from the top right', 'waddles in from the right', 'sneaks in from the right'];
const POOP = ['poops', 'does a squirt', 'poops pellets', 'poops a cube', 'poops a flood', 'poops a mountain'];
const LIES = ['it was the dog', 'it was like that when I got here', 'I have never seen that before', 'that is chocolate', 'it is modern art', 'you cannot prove anything', 'it followed me home', 'I was told this was a toilet'];
const DISGUST = ['not again', 'why is it warm', 'I just cleaned in here', 'it is looking at me', 'I live here, you know', 'I need a new nose', 'that is bigger than my head', 'who raised you?'];
const PROUD = ['ta-da!', 'I made this', 'ten out of ten', 'I shall call it Kevin', 'better out than in', 'I feel two sizes smaller', 'and that is how it is done'];
const OHNO = ['oh no', 'was that just a fart?', 'I should not have had the beans', 'do not think about waterfalls', 'hold it... hold it...', 'act natural'];
const REACT = ['gasps', 'faints', 'winces', 'cries', 'laughs', 'shakes their head', 'gets angry', 'hides', 'trembles', 'cheers', 'bows'];
const DANCES = ['dances', 'twerks', 'wiggles', 'moonwalks', 'does the worm'];
const LATER = ['Later that day', 'Three hours later', 'Nobody ever spoke of it again', 'The next morning', 'Meanwhile, in the bathroom', 'Scientists are still baffled'];
const FOOD = ['the chili', 'the beans', 'the cake', 'the donut'];

const GAGS = [
  (r) => [`${r.a} ${r.of(COMES)}`, `${r.a} ${r.of(['looks at us', 'looks left', 'whispers: nobody look', 'looks at us slowly'])}`, `${r.a} ${r.of(POOP)}`, `${r.b} ${r.of(COMES2)}`, `${r.a} says: ${r.of(LIES)}`],
  (r) => [`${r.a} eats ${r.of(FOOD)}`, r.of(['wait 2 beats', `${r.a} thinks: ${r.of(OHNO)}`, `${r.a} trembles`]), `${r.a} ${r.of(['poops a mountain', 'poops a flood', 'does a big fart'])}`, `${r.a} says: ${r.of(['needs salt', 'my compliments to the chef', ...PROUD])}`],
  (r) => [`${r.a} ${r.of(COMES)}`, `${r.b} ${r.of(COMES2)}`, `${r.a} ${r.of(['poops on', 'does a squirt on', 'poops pellets on', 'poops a cube on'])} ${r.b}`, `${r.b} says: ${r.of(DISGUST)}`, `${r.a} ${r.of(['laughs', 'runs off to the left', 'bows', 'shrugs'])}`],
  (r) => [`a toilet ${r.of(['is', 'appears', 'drops in'])} on the right`, `${r.a} runs in from the left to the middle`, `the toilet disappears`, `${r.a} thinks: ${r.of(OHNO)}`, `${r.a} ${r.of(POOP)}`],
  (r) => [`${r.a} ${r.of(DANCES)} for 2 seconds`, `${r.a} ${r.of(['farts', 'poops a cube', 'poops pellets', 'does a squirt'])}`, `${r.a} gasps`, `${r.a} ${r.of(['moonwalks off to the right', 'runs off to the left', 'sneaks off to the right', 'vanishes'])}`],
  (r) => [`the sign says: ${r.of(['NO POOPING', 'WET FLOOR', 'DO NOT LAUGH', 'QUIET PLEASE'])}`, `${r.a} ${r.of(COMES)}`, `${r.a} looks at the sign`, `${r.a} ${r.of(POOP)}`, `the sign says: ${r.of(['OH COME ON', 'I GIVE UP', 'WE TALKED ABOUT THIS'])}`],
  (r) => [`${r.a} ${r.of(COMES)}`, `${r.a} ${r.of(POOP)}`, `caption: ${r.of(LATER)}`, `${r.b} ${r.of(['runs in from the right', 'dances in from the right', 'hops in from the right'])} to the middle`, `${r.b} slips on the poop`],
  (r) => [`${r.a} is on the left`, `${r.b} is on the right`, `${r.a} ${r.of(['farts', 'does a big fart'])}`, `${r.b} ${r.of(['faints', 'cries', 'winces', 'sniffs'])}`, `${r.a} says: ${r.of(PROUD)}`],
  (r) => [`${r.a} sits on the toilet`, `${r.a} strains slowly`, `camera pushes in on ${r.a}`, `${r.a} ${r.of(['poops pellets', 'poops a cube', 'farts'])}`, `${r.a} ${r.of(['cries', `says: ${r.of(['worth it', 'that is it?', ...PROUD])}`, 'dances'])}`],
  (r) => [`${r.a} ${r.of(COMES)}`, `${r.b} ${r.of(COMES2)}`, `${r.a} ${r.of(['hugs', 'tickles', 'shoves', 'bonks'])} ${r.b}`, `${r.b} ${r.of(POOP)}`, `${r.a} ${r.of(REACT)}`],
  (r) => [`${r.a} ${r.of(COMES)}`, `${r.b} ${r.of(COMES2)}`, `${r.a} throws the ${r.of(['plunger', 'rubber duck', 'bucket', 'toilet roll', 'donut'])} at ${r.b}`, `${r.b} ${r.of(['faints', 'gets angry', 'poops', 'cries'])}`, `${r.a} whispers: ${r.of(['nobody saw that', 'act normal', 'worth it'])}`],
  (r) => [`title: ${r.of(['The Smell', 'A Poop Too Far', 'Number Two', 'The Long Wait', 'One Last Poop'])}`, `${r.a} ${r.of(COMES)}`, `${r.a} ${r.of(['sniffs', 'looks at us', 'ponders'])}`, `${r.a} ${r.of(POOP)}`, `caption: ${r.of(LATER)}`],
  (r) => [`${r.a} falls asleep`, `${r.b} sneaks in from the right`, `${r.b} poops ${r.of(['next to', 'on'])} ${r.a}`, `${r.b} sneaks off to the right quickly`, `${r.a} wakes up`, `${r.a} says: ${r.of(['did I do that?', 'I had a lovely dream', ...DISGUST])}`],
];
let last = -1;
export function surprise(seed) {
  const s = seed == null || !isFinite(seed) ? (Math.random() * 4294967296) >>> 0 : Math.floor(Math.abs(seed)) >>> 0, next = rng(s * 2654435761 + 11); next();
  const of = (l) => l[Math.floor(next() * l.length)]; const a = of(ANIMAL_IDS), b = of(ANIMAL_IDS.filter((x) => x !== a));
  let g = seed == null ? Math.floor(next() * GAGS.length) : (s + Math.floor(s / GAGS.length) * 5) % GAGS.length; if (seed == null) { if (g === last) g = (g + 1) % GAGS.length; last = g; }      // one after another is never the same joke
  const lines = GAGS[g]({ a: ANIMALS[a].name, b: ANIMALS[b].name, of }), head = [];
  if (next() < 0.5) head.push('set: ' + of(THEME_IDS)); if (next() < 0.75) head.push('music: ' + of(['happy', 'sneaky', 'sad', 'chase', 'grand']));
  return [...head, ...lines].join('\n');
}
export const GAG_COUNT = GAGS.length;
