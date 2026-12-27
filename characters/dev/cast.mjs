// Who is on the sheet: their poses, and what is said about them. The words and swatches of index.html and the files all come from here.
import { POSES, MONKEY, front, poop } from './figures.mjs';

const side = { look: (r) => { r.lx = 0.2; } };
/** poses: [name, how]. For the eight: figures.mjs animal(); for Flushed's two: a pose of sprites.js (POSES, MONKEY), changed a little.
 *  drop: parts left out. Straight on, a raised tail stands behind the head and reads as a horn; the other three poses show it. */
export const CAST = [
  { id: 'rabbit', name: 'Bun-Bun', animal: 'Rabbit', who: 'The Pellet Gun. Small, fast and far too pleased about it; never runs out.', poo: 'pellets',
    poses: [['front', { look: front, mouth: 'smile' }], ['cheer', { pose: 'cheer', t: 0.16 }], ['manic', { mood: 'manic', look: side.look }], ['poop', { look: poop, bum: [0.26, 1.12], eyes: 'squeeze', mouth: 'grit' }]] },
  { id: 'wombat', name: 'Cubby', animal: 'Wombat', who: 'The Bricklayer. A square animal who makes square poos and stacks them.', poo: 'cube',
    poses: [['front', { look: front, mouth: 'smile' }], ['smug', { mood: 'smug' }], ['angry', { mood: 'angry', mouth: 'grit' }], ['poop', { look: poop, bum: [0.26, 1.12], eyes: 'squeeze', mouth: 'grit' }]] },
  { id: 'cow', name: 'Patty', animal: 'Cow', who: 'The Pie Maker. Placid, until she lowers her head.', poo: 'pie',
    poses: [['front', { look: front, drop: /^tail/, mouth: 'smile' }], ['eat', { pose: 'eat', t: 0.6 }], ['scared', { mood: 'scared' }], ['poop', { look: poop, bum: [0.26, 1.12], eyes: 'squeeze', mouth: 'grit' }]] },
  { id: 'bird', name: 'Splat', animal: 'Pigeon', who: 'The Bomber. Looks up, looks down, picks a target.', poo: 'splat',
    poses: [['front', { look: front, mouth: 'smile' }], ['manic', { mood: 'manic' }], ['cheer', { pose: 'cheer', t: 0.16 }], ['poop', { look: poop, drop: /collar/, bum: [0.26, 1.12], eyes: 'squeeze', mouth: 'grit' }]] },
  { id: 'hippo', name: 'Propeller', animal: 'Hippo', who: 'The Spreader. The tail spins. Stand back. Further.', poo: 'mush',
    poses: [['front', { look: front, drop: /^tail/, mouth: 'smile' }], ['happy', { mood: 'happy' }], ['sulk', { pose: 'lose', t: 0.6, extras: false }], ['poop', { look: poop, bum: [0.26, 1.12], eyes: 'squeeze', mouth: 'grit' }]] },
  { id: 'penguin', name: 'Squirt', animal: 'Penguin', who: 'The Pressure Washer. Neat, cheerful, and pink inside from all the krill.', poo: 'jet',
    poses: [['front', { look: front, mouth: 'smile' }], ['wince', { pose: 'wince', t: 0.9 }], ['happy', { mood: 'happy' }], ['poop', { look: poop, bum: [0.26, 1.12], eyes: 'squeeze', mouth: 'grit' }]] },
  { id: 'goose', name: 'Honk', animal: 'Goose', who: 'The Menace. Goes every twelve minutes and wants you to know.', poo: 'log',
    poses: [['front', { look: front, mouth: 'smile' }], ['honk', { mood: 'angry', mouth: 'honk' }], ['smug', { mood: 'smug' }], ['poop', { look: poop, bum: [0.26, 1.12], eyes: 'squeeze', mouth: 'grit' }]] },
  { id: 'elephant', name: 'Dumpy', animal: 'Elephant', who: 'The Heavyweight. The biggest of the eight, with the biggest feelings.', poo: 'boulder',
    poses: [['front', { look: front, drop: /^tail/, head: 1, mouth: 'smile' }], ['cheer', { pose: 'cheer', t: 0.16, head: 1 }], ['sad', { pose: 'idle', mood: 'sad', head: 0.8 }], ['poop', { look: poop, bum: [0.26, 1.12], eyes: 'squeeze', mouth: 'grit' }]] },
  { id: 'kengo', name: 'Kengo', animal: 'Antlered one', who: 'The hero of Flushed. Eats his way up the drain and leaves by the other end.', poo: 'brown', flushed: 'hero',
    poses: [['front', { ...POSES.stand, body: [0, 0, 0], head: [0, 139, 8], turn: [2, 0, 0], feet: [[-20, 0, 3], [20, 0, 3]], hands: [[-54, 50, 16], [54, 50, 16]] }], ['jump', POSES.jump], ['eat', { ...POSES.eat, body: [18, 24, 0] }], ['poop', POSES.poop]] },
  { id: 'monkey', name: 'The Monkey', animal: 'Monkey', who: 'The boss of Flushed. Fez, plaster, hot pink behind, and an arm for throwing.', poo: 'dung', flushed: 'monkey',
    poses: [['front', { ...MONKEY.sit0, body: [2, 0, 0], hip: [0, 0, 0], head: [0, 278, 44], turn: [2, 0, 0], arms: [[[-190, 168, 40], [-126, 116, 104], -88, 'drape', 1], [[190, 168, 40], [126, 116, 104], -92, 'drape', -1]], legs: [[[-150, 118, 70], [-96, 16, 118], [0, -18, 0]], [[150, 118, 70], [96, 16, 118], [0, 18, 0]]] }],
      ['roar', MONKEY.roar], ['sly', MONKEY.reach], ['poop', { ...MONKEY.moon, eyes: 'strain', mouth: 'clench', sweat: 0 }]] },
];

/** Flushed's small creatures, all in one file, one layer each. */
export const SMALL = ['duck', 'soap', 'sponge', 'bubble'].map((id) => ({ id, name: id, flushed: 'small' }));
