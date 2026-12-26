// The solo campaign, in order: one new idea at a time, then all of them at once.
// Built with Builder (build.js). Checked by check.js; proved and scored by ../../dev/levels-solve.mjs (ROLLS comes from there).
import { Builder } from './build.js';
import { ROLLS } from './rolls.js';

const PI = Math.PI;
const flat = (W, y) => [[0, y], [W, y]];
const LIST = [];
function level(def, make) {
  const b = new Builder({ id: def.id, name: def.name, theme: def.id.split('-')[0], ...def, rolls: ROLLS[def.id] });
  make(b);
  LIST.push(b.done());
}

/* ================================================================== the bathroom: lob, topple, choose, knock, bounce */

level({ id: 'bathroom-1', name: 'Number One', W: 2400, H: 1100, ground: flat(2400, 980),
  queue: ['rabbit', 'rabbit', 'rabbit'], hint: 'Pull back, let go. Land it in the toilet!' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1450);
  const y = b.table('card', 960);
  b.critter('duck', 925, y); b.critter('duck', 995, y);
  b.critter('duck', 1960, b.table('card', 1960));
});

level({ id: 'bathroom-2', name: 'Soap Opera', W: 2600, H: 1100, ground: flat(2600, 980),
  queue: ['wombat', 'rabbit', 'rabbit', 'rabbit'], hint: 'Topple the soap with the cube, then go for the bowl.' }, (b) => {
  b.sling(420);
  b.tower('soap', 1130, undefined, 5);
  const y = b.tower('soap', 1234, undefined, 5);
  b.critter('duck', 1182, b.put('glass', 'plank', 1182, y));
  b.toilet('toilet', 1480);
  const t = b.floors('soap', 1960, undefined, 2);
  b.critter('duck', 1930, t); b.critter('duck', 1995, t);
});

level({ id: 'bathroom-3', name: 'Number Two', W: 2900, H: 1250, ground: [[0, 1120], [1580, 1120], [1700, 940], [2900, 940]],
  queue: ['rabbit', 'penguin', 'rabbit', 'penguin'], hint: 'Two toilets. The second one is upstairs.' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1280);
  b.toilet('toilet', 2150);
  b.critter('duck', 1880, b.tower('glass', 1880, undefined, 2));
  const y = b.shelf(1330, 700, 320);
  b.critter('duck', 1240, y); b.critter('duck', 1330, y); b.critter('duck', 1420, y);
  b.pyramid('card', 2540, undefined, 3);
});

level({ id: 'bathroom-4', name: 'Put a Lid on It', W: 2700, H: 1200, ground: flat(2700, 1080),
  queue: ['wombat', 'cow', 'rabbit', 'rabbit', 'rabbit'], hint: 'Knock the lid open first. Heavy poo helps.' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1500, undefined, { lid: true });
  let y = b.table('wood', 1040, undefined);
  y = b.tower('soap', 1040, y, 2);
  b.critter('duck', 1040, y);
  b.critter('roach', 1900, undefined, { x2: 2250 });
  b.bubble('nut', 1080, 520);
});

level({ id: 'bathroom-5', name: 'Rubber Room', W: 2800, H: 1200, ground: flat(2800, 1080),
  queue: ['rabbit', 'goose', 'rabbit', 'goose'], hint: 'Bounce it back off the pink pad.' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1900, undefined, { face: 1 });
  b.shelf(1700, 690, 480); b.shelf(1880, 690, 160);
  b.wall(2240, undefined, 620);
  b.pad(2211, 800, PI / 2);
  b.critter('duck', 1600, 690); b.critter('duck', 1700, 690);
  b.critter('duck', 1300, b.tower('card', 1300, undefined, 2));
});

/* ================================================================== the kitchen: banks, supercharges, fans, pipes, beans */

level({ id: 'kitchen-1', name: 'Fridge Magnet', W: 2800, H: 1300, ground: flat(2800, 1180),
  queue: ['goose', 'rabbit', 'penguin', 'goose'], hint: 'Over the counter, off the fridge, into the potty.' }, (b) => {
  b.sling(420);
  b.wall(1620, undefined, 420);
  b.wall(1880, undefined, 660);
  b.toilet('potty', 1750);
  const y = b.table('wood', 1250);
  b.critter('duck', 1290, y); b.tower('glass', 1210, y, 2);
  b.toilet('toilet', 2350);
  b.critter('duck', 2620, b.pyramid(['tile', 'soap'], 2620, undefined, 2));
  b.bubble('gum', 1150, 520);
});

level({ id: 'kitchen-2', name: 'Hot Stuff', W: 2800, H: 1200, ground: flat(2800, 1080),
  queue: ['rabbit', 'wombat', 'rabbit', 'cow', 'rabbit'], hint: 'Pop the bubble, then tap the pepper in the tray to feed the next shooter.' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1700);
  b.critter('duck', 1700, b.fort('wood', 1700));
  b.bubble('chili', 1050, 640);
  b.bubble('chili', 1250, 420);
  b.critter('rat', 2100, undefined, { x2: 2400 });
});

level({ id: 'kitchen-3', name: 'Fan Mail', W: 3000, H: 1300, ground: [[0, 900], [1490, 900], [1500, 640], [3000, 640]],
  holes: [[[1290, 850], [1500, 850], [1500, 960], [2290, 960], [2290, 1180], [1290, 1180]]],
  queue: ['goose', 'rabbit', 'goose', 'rabbit'], hint: 'Drop it down the hole. The fan delivers.' }, (b) => {
  b.sling(420);
  b.fan(1340, 1140, 0);
  b.fixed('ramp', 1920, 1130);
  b.toilet('toilet', 2140, 1180);
  b.toilet('toilet', 2300, 640);
  b.critter('duck', 1000, b.tower('card', 1000, undefined, 2));
  b.critter('duck', 1800, b.table('glass', 1800, 640));
});

level({ id: 'kitchen-4', name: 'Pipe Dream', W: 3000, H: 1400, ground: [[0, 1000], [2050, 1000], [2060, 760], [3000, 760]],
  holes: [[[2250, 880], [2800, 880], [2800, 1260], [2250, 1260]]],
  queue: ['penguin', 'rabbit', 'goose', 'penguin', 'rabbit'], hint: 'In at one end, out at the other.' }, (b) => {
  b.sling(420);
  b.pipe(1700, 520, PI, 2500, 925, PI / 2);
  b.shelf(1700, 566, 160);
  b.toilet('toilet', 2484, 1260);
  b.toilet('toilet', 1450);
  b.critter('rat', 2300, 760, { x2: 2700 });
  b.bubble('sprinkles', 1100, 380);
  b.critter('duck', 1000, b.floors('card', 1000, undefined, 2));
});

level({ id: 'kitchen-5', name: 'Bean There, Done That', W: 3000, H: 1250, ground: flat(3000, 1130),
  queue: ['penguin', 'rabbit', 'wombat', 'hippo', 'rabbit'], hint: 'Cans of beans go off with a bang. Hit one.' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1760);
  b.beans(1540);
  b.beans(1760, b.fort('wood', 1760));
  b.beans(1960);
  b.toilet('potty', 2300);
  b.fort('card', 2300, undefined, 3);
  b.beans(2110);
  b.critter('rat', 2560, undefined, { x2: 2850 });
  b.flyer('fly', 1300, 600);
});

/* ================================================================== the garden: things that move, fly, swing, open and pop */

level({ id: 'garden-1', name: 'Loo With a View', W: 3000, H: 1400, ground: [[0, 1200], [700, 1200], [1000, 1240], [1900, 1240], [2150, 1120], [3000, 1120]],
  queue: ['goose', 'penguin', 'rabbit', 'goose', 'rabbit'], hint: 'The lift never stops. Lead it a little.' }, (b) => {
  b.sling(420);
  b.lift('toilet', 1400, 1100, 1400, 640);
  b.lift('toilet', 2050, 820, 2500, 820);
  b.critter('rat', 1650, undefined, { x2: 1850 });
  const y = b.floors(['wood', 'card'], 2720, undefined, 2, { legs: 'wood' });
  b.critter('duck', 2690, y); b.critter('duck', 2750, y);
  b.tower(['card', 'soap'], 1150, undefined, 3);
  b.bubble('magnet', 1000, 620);
});

level({ id: 'garden-2', name: 'Bat Country', W: 3000, H: 1500, ground: [[0, 1300], [1300, 1300], [1420, 1240], [3000, 1240]],
  queue: ['bird', 'goose', 'elephant', 'bird', 'rabbit'], hint: 'No roof on the portaloo: throw it high.' }, (b) => {
  b.sling(420);
  b.toilet('portaloo', 1650);
  b.toilet('portaloo', 2300);
  b.flyer('bat', 900, 700, 1350, 620, null);
  b.flyer('bat', 1850, 560, 2300, 480, null);
  b.flyer('plane', 700, 260, 2600, 360);
  b.bubble('marshmallow', 1150, 760);
  b.bubble('magnet', 1980, 700);
  const y = b.table('wood', 1980); b.critter('duck', 1980, b.put('card', 'big', 1980, y));
});

level({ id: 'garden-3', name: 'Swing Low', W: 3000, H: 1400, ground: [[0, 1220], [1500, 1220], [1600, 1280], [2100, 1280], [2200, 1180], [3000, 1180]],
  lumps: [[[1250, 240], [2500, 240], [2500, 300], [1250, 300]]],
  queue: ['bird', 'cow', 'goose', 'rabbit', 'bird'], hint: 'They swing by themselves. Aim for where they will be.' }, (b) => {
  b.sling(420);
  b.hanging('toilet', 1500, 300, 260, { swing: -90 });
  b.hanging('squat', 2050, 300, 480, { swing: 130 });
  b.toilet('toilet', 2600);
  b.critter('roach', 1200, undefined, { x2: 1400 });
  b.critter('rat', 1750, undefined, { x2: 1980 });
  b.critter('duck', 2380, b.table('card', 2380, undefined, { legs: 'glass' }));
  b.flyer('fly', 1780, 800);
  b.bubble('gum', 1050, 640);
});

level({ id: 'garden-4', name: 'Gate Crasher', W: 3200, H: 1400, ground: [[0, 1100], [1690, 1100], [1700, 820], [3200, 820]],
  holes: [[[1600, 920], [2450, 920], [2450, 1160], [1960, 1160], [1960, 1100], [1600, 1100]]],
  queue: ['penguin', 'rabbit', 'penguin', 'goose', 'rabbit'], hint: 'Knock the lever and the gate opens.' }, (b) => {
  b.sling(420);
  const g = b.gate(1760, 1010);
  b.lever(1300, b.crate(1300, undefined, 2), g);
  b.toilet('toilet', 2250, 1160);
  b.toilet('toilet', 2100, 820);
  b.toilet('throne', 2900, 820, { goal: false });
  b.wall(2760, 820, 280);
  b.critter('rat', 2350, 820, { x2: 2560 });
  b.bubble('coffee', 1000, 480);
});

level({ id: 'garden-5', name: 'Party Pooper', W: 3000, H: 1350, ground: flat(3000, 1220),
  queue: ['rabbit', 'penguin', 'bird', 'rabbit', 'elephant'], hint: 'Pop a balloon and see what falls.' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1700);
  b.fort('glass', 1700);
  // each weight hangs over the far tower: it takes the roof with it and comes down behind the tank, which keeps it off the bowl
  b.put('iron', 'big', 1832, 740); b.balloon(1832, 520, 'block', b.index());
  b.toilet('toilet', 2300);
  b.fort('tile', 2300, undefined, 4, 'glass');
  b.put('iron', 'big', 2432, 740); b.balloon(2432, 560, 'block', b.index());
  b.snack('chili', 1150, 560); b.balloon(1150, 440, 'food', 0);
  b.flyer('bat', 1850, 420, 2200, 420);
});

/* ================================================================== the sewer: all of it at once, in the dark */

level({ id: 'sewer-1', name: 'Pinball Whizzer', W: 3000, H: 1400, ground: flat(3000, 1250),
  queue: ['goose', 'rabbit', 'goose', 'penguin', 'goose'], hint: 'Pad, pad, plop.' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1900, undefined, { face: 1 });
  b.shelf(1700, 800, 480); b.shelf(1930, 800, 160);
  b.wall(2300, undefined, 700);
  b.pad(2271, 900, PI / 2);
  b.padOn(1420, 0);
  b.wall(1540, undefined, 200);
  b.spinner(1150, 700);
  b.toilet('toilet', 2620);
  b.critter('rat', 1650, undefined, { x2: 1760 });
  b.critter('duck', 850, b.tower('iron', 850, undefined, 2));
  b.bubble('gum', 1000, 420);
});

level({ id: 'sewer-2', name: 'Urine Trouble', W: 3000, H: 1400, ground: flat(3000, 1250),
  queue: ['penguin', 'goose', 'rabbit', 'goose', 'rabbit'], hint: 'One faces you. The other needs a bank shot.' }, (b) => {
  b.sling(420);
  b.wall(1500, undefined, 700);
  b.urinal(1431, 900, -1);
  b.urinal(1569, 900, 1);
  b.wall(1850, undefined, 780);
  b.pad(1821, 620, PI / 2); b.pad(1821, 755, PI / 2);
  b.toilet('toilet', 2420);
  b.critter('rat', 2600, undefined, { x2: 2850 });
  b.critter('duck', 1130, b.floors(['tile', 'wood'], 1130, undefined, 2, { legs: 'card' }));
  b.bubble('gum', 1050, 500);
});

level({ id: 'sewer-3', name: "Plumber's Nightmare", W: 3200, H: 1500, ground: [[0, 1100], [1690, 1100], [1700, 760], [3200, 760]],
  holes: [[[1900, 900], [3000, 900], [3000, 1360], [1900, 1360]]],
  queue: ['goose', 'penguin', 'rabbit', 'goose', 'penguin'], hint: 'Pipe, fan, ramp, plop.' }, (b) => {
  b.sling(420);
  b.pipe(1560, 420, PI, 2010, 950, PI / 2);
  b.shelf(1560, 466, 160);
  b.fan(1945, 1318, 0);
  b.fixed('ramp', 2500, 1310);
  b.toilet('toilet', 2740, 1360);
  b.toilet('toilet', 2300, 760);
  b.fort('tile', 2300, 760, 4, 'glass');
  b.critter('rat', 2500, 760, { x2: 2800 });
  b.flyer('bat', 900, 500, 1250, 500);
  b.bubble('sprinkles', 1050, 300);
});

level({ id: 'sewer-4', name: 'Flush Hour', W: 3400, H: 1500, ground: [[0, 1300], [2300, 1300], [2400, 1200], [3400, 1200]],
  lumps: [[[1500, 200], [2100, 200], [2100, 260], [1500, 260]]],
  queue: ['rabbit', 'penguin', 'bird', 'goose', 'hippo', 'rabbit'], hint: 'Everything moves. Take your time.' }, (b) => {
  b.sling(420);
  b.lift('toilet', 1300, 1180, 1300, 760);
  b.hanging('potty', 1800, 260, 480, { swing: 110 });
  b.lift('toilet', 2300, 900, 2700, 900);
  b.critter('rat', 1600, undefined, { x2: 1900 });
  b.flyer('bat', 1450, 600, 1700, 560);
  b.beans(3000, b.table('wood', 3000)); b.critter('duck', 3160, b.tower('tile', 3160, undefined, 3));
  b.gadget({ t: 'seesaw', x: 1020, y: 1230 });
  b.bubble('magnet', 1000, 560); b.bubble('nugget', 2050, 480);
});

level({ id: 'sewer-5', name: 'The Throne Room', W: 3400, H: 1700, ground: [[0, 1100], [1690, 1100], [1700, 700], [3400, 700]],
  holes: [[[1950, 650], [2250, 650], [2250, 1330], [2800, 1330], [2800, 1560], [1950, 1560]]],
  queue: ['goose', 'penguin', 'rabbit', 'goose', 'penguin', 'rabbit'], hint: 'Down the drain, bend by bend, to the golden throne.' }, (b) => {
  b.sling(420);
  b.wall(2264, 700, 400);
  b.fixed('shelf160', 2030, 900, 0.45);
  b.fixed('shelf160', 2175, 1080, -0.45);
  b.fixed('shelf160', 2030, 1260, 0.45);
  b.toilet('throne', 2340, 1560);
  b.toilet('toilet', 1420);
  b.toilet('toilet', 2900, 700);
  b.critter('rat', 2480, 1560, { x2: 2700 });
  const y = b.table('tile', 2560, 700, { legs: 'wood' }); b.beans(2560, y); b.critter('duck', 2505, y);
  b.flyer('bat', 1000, 600, 1400, 520);
  b.bubble('nugget', 1100, 380);
});

export const LEVELS = LIST;
