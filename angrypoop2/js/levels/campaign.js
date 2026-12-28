// The solo campaign, in order: wreck it, set it off, count what ends up in the bowl. One new part a level, then all of them at once.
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

/* ================================================================== the bathroom: a lob, a tower, a phone, a building, a rope, dominoes */

level({ id: 'bathroom-b1', name: 'Number One', W: 2400, H: 1100, ground: flat(2400, 980),
  queue: ['rabbit', 'rabbit', 'rabbit', 'rabbit'], hint: 'Pull back, let go. The toilet is over there somewhere.' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1480);
  b.building(() => { const y = b.table('card', 960); b.critter('duck', 925, y); b.critter('duck', 995, y); });
  b.critter('duck', 1960, b.table('card', 1960));
});

level({ id: 'bathroom-b2', name: 'Soft Soap', W: 2700, H: 1200, ground: flat(2700, 1080),
  queue: ['wombat', 'rabbit', 'rabbit', 'wombat'], hint: 'It is only soap. Push.' }, (b) => {
  b.sling(420);
  b.building(() => {
    let y = b.put('wood', 'plank', 1150, b.tower('soap', 1206, b.tower('soap', 1094, undefined, 3) + 168, 3));
    y = b.put('glass', 'plank', 1150, b.tower(['soap', 'card'], 1200, b.tower(['soap', 'card'], 1100, y, 2) + 112, 2));
    y = b.put('soap', 'big', 1150, y); b.critter('duck', 1150, y);
  });
  b.toilet('toilet', 1560);
  b.building(() => b.pyramid(['soap', 'card'], 2060, undefined, 3));
});

level({ id: 'bathroom-b3', name: 'Butt Dial', W: 2700, H: 1200, ground: flat(2700, 1080),
  queue: ['rabbit', 'penguin', 'rabbit', 'rabbit', 'penguin'], hint: 'Anything in the bowl counts. Somebody left a phone on the cistern.' }, (b) => {
  b.sling(420);
  b.toilet('toilet', 1480, undefined, { face: 1 }); b.thing('phone', 1419, 890); b.shelf(1513, 740, 160); b.posts(1579, 768, 1080);
  b.critter('duck', 1000, b.tower('soap', 1000, undefined, 2));
  b.shaft(2150, { up: 360, gap: 230 });
});

level({ id: 'bathroom-b4', name: 'Load-Bearing Glass', W: 3000, H: 1300, ground: flat(3000, 1180),
  queue: ['penguin', 'wombat', 'rabbit', 'wombat', 'rabbit'], hint: 'The architect says it all stands on one leg.' }, (b) => {
  b.sling(420);
  const X = 1330;
  b.building(() => {
    let y = b.weak(X);
    y = b.storey(X, y, { tm: 'glass', fill: [[-73, 'soap'], [73, 'soap'], [-73, 'card'], [73, 'card']] });
    y = b.storey(X, y, { up: 'domino', tm: 'glass', fill: [[-73, 'card', 'big'], [73, 'card', 'big']] });
    b.thing('teeth', X + 60, y); b.thing('keys', X - 10, y); b.critter('duck', X - 100, y);
  });
  b.posts(X - 230, 940, 1180);
  const k = b.button(X + 340), d = b.stash(X + 620, { id: 'roll' }); b.wire(k, d, 'open');
  b.shaft(2550, { up: 360, gap: 230 });
  b.proof({ stages: [{ goal: 0, done: ['button', k] }], machine: { stage: 0, sink: 0, thing: 2 } });
});

level({ id: 'bathroom-b5', name: 'Hanging by a Thread', W: 2900, H: 1300, ground: flat(2900, 1180),
  queue: ['penguin', 'rabbit', 'penguin', 'rabbit', 'penguin'], hint: 'Teeth, meet bowl. Cut the string.' }, (b) => {
  b.sling(420);
  b.shaft(1420, { up: 430, gap: 196 }); b.thing('teeth', 1408, 768); b.hang(b.last('thing'), 600);
  b.shaft(2250, { up: 390, gap: 200 }); b.thing('specs', 2234, 720); b.hang(b.last('thing'), 620); b.posts(1700, 480, 1180);
  b.proof({ machine: [{ first: ['snip'], sink: 0, thing: 0 }] });
});

level({ id: 'bathroom-b6', name: 'With This Ring', W: 3000, H: 1300, ground: flat(3000, 1180),
  queue: ['rabbit', 'wombat', 'rabbit', 'penguin', 'rabbit'], hint: 'Tip the first one over. The rest is tradition.' }, (b) => {
  b.sling(420);
  const y = 960; b.shelf(916, 800, 160); b.shelf(916, 910, 160); b.shelf(1240, y, 480); b.shelf(1500, y, 480);
  const x = b.dominoes(['tile', 'soap', 'wood'], 1060, y, 11); b.posts(x + 211, 920, 1180);
  b.shelf(x + 110, y - 75, 160); b.thing('ring', x + 41, y - 75);
  b.toilet('toilet', x + 310); b.posts(x + 410, 750, 1180); b.shelf(1236, 800, 480); b.shelf(1550, 800, 160); b.shelf(1640, 768, 160); b.shelf(1820, 740, 480);
  b.shaft(2550, { up: 360, gap: 215 });
  b.proof({ machine: { first: ['dominoes'], sink: 0, thing: 0 } });
});

/* ================================================================== the kitchen: marbles, buttons, buckets, springs, belts, funnels */

level({ id: 'kitchen-b1', name: 'Losing Your Marbles', W: 2900, H: 1300, ground: flat(2900, 1180),
  queue: ['penguin', 'rabbit', 'wombat', 'rabbit', 'penguin', 'rabbit'], hint: 'In at the top, out at the bottom. First somebody has to open the gate.' }, (b) => {
  b.sling(420);
  const g = b.sluice(1000, 800, 1400, { deg: 11 });
  b.thing('marble', 1040, 745); b.hang(b.last('thing'), 500);
  const k = b.panel(1860, 560, { foot: 1180, over: 110 }); b.wire(k, g, 'open');
  b.shaft(2300, { up: 380, gap: 220 });
  b.proof({ stages: [{ goal: 0, done: ['gate', g] }, { goal: 0, done: ['rope', 0] }], machine: [{ after: [0], stage: 1, sink: 0, thing: 0 }, { after: [1], stage: 0, sink: 0, thing: 0 }] });
});

level({ id: 'kitchen-b2', name: 'Press for Service', W: 3000, H: 1300, ground: flat(3000, 1180),
  queue: ['goose', 'penguin', 'rabbit', 'penguin', 'rabbit', 'rabbit'], hint: 'Two buttons. No instructions. What could go wrong.' }, (b) => {
  b.sling(420);
  const y = b.crate(1050, undefined, 1), k = b.button(1050, y); b.shelf(1050, y - 118, 160);
  const d = b.stash(1500); b.wire(k, d, 'open');
  const q = b.panel(1860, 640, { foot: 1180, over: 64 }), e = b.stash(2250, { id: 'phone' }); b.wire(q, e, 'open');
  b.proof({ stages: [{ goal: 0, done: ['door', d] }, { goal: 1, done: ['door', e] }], machine: { stage: 1, sink: 1, thing: 0 } });
});

level({ id: 'kitchen-b3', name: 'Kick the Bucket', W: 3000, H: 1240, ground: flat(3000, 1120),
  queue: ['rabbit', 'cow', 'rabbit', 'wombat', 'penguin', 'rabbit'], hint: 'Fill the bucket. What goes down makes something else go up.' }, (b) => {
  b.sling(420);
  const k = b.bucket(1130, 640), g = b.gate(1480, 660);
  b.pulley(['gadget', k], ['gadget', g], 330);
  b.hook(1130, 300); b.hook(1480, 300);
  b.shelf(1330, 740, 160); b.rail(1400, 742, 1780, { deg: 9 });
  b.thing('marble', 1446.5, 749.3); b.thing('marble', 1406, 740.8); b.thing('ring', 1366, 740);
  b.toilet('toilet', 1885); b.shelf(1754, 560, 480); b.posts(1985, 588, 1120); b.posts(1783, 842, 1120);
  b.shelf(1036, 480, 160);
  const q = b.panel(2110, 580, { foot: 1120, over: 125 }), d = b.stash(2560); b.wire(q, d, 'open');
  b.proof({ stages: [{ goal: 0, done: ['gate', g] }, { goal: 1, done: ['door', d] }], machine: { first: ['pulley'], sink: 0, thing: 0 } });
});

level({ id: 'kitchen-b4', name: 'Spring Cleaning', W: 3200, H: 1300, ground: flat(3200, 1180),
  queue: ['rabbit', 'wombat', 'penguin', 'rabbit', 'penguin', 'rabbit'], hint: 'Somebody left their glasses over the spring. Open the door first.' }, (b) => {
  b.sling(420);
  const y = b.crate(1120, undefined, 1);
  b.spring(1120, y, { dir: -1.05, power: 1500 });
  b.thing('specs', 1120, y - 230); b.hang(b.last('thing'), y - 380);
  const k = b.panel(1640, 740, { foot: 1180, over: 120 }), d = b.stash(2502, { up: 260 }); b.wire(k, d, 'open');
  b.shaft(1900, { up: 380, gap: 220 });
  b.proof({ stages: [{ goal: 0, done: ['door', d] }], machine: { after: [0], first: ['snip'], sink: 0, thing: null } });
});

level({ id: 'kitchen-b5', name: 'Unexpected Item', W: 3000, H: 1300, ground: flat(3000, 1180),
  queue: ['penguin', 'goose', 'penguin', 'rabbit', 'penguin', 'rabbit', 'penguin'], hint: 'Unexpected item in the bowling area. There is a button for that. There are two.' }, (b) => {
  b.sling(420);
  const l = b.belt(1420, 970, { on: false, speed: -160 }), r = b.belt(1790, 970, { on: false });
  b.thing('wallet', 1400, 800); b.hang(b.last('thing'), 690); b.thing('phone', 1870, 840); b.hang(b.last('thing'), 650);
  b.toilet('toilet', 1165, undefined, { face: 1 }); b.toilet('toilet', 2045);
  b.shelf(1135, 866, 160); b.posts(1066, 894, 1180); b.shelf(2075, 866, 160); b.posts(2144, 894, 1180); b.shelf(1890, 600, 480); b.posts(1944, 1000, 1180); b.posts(1266, 1000, 1180);
  const k = b.panel(1582, 540, { foot: 640, over: 100 });
  const q = b.panel(2300, 580, { foot: 1180, over: 125 });
  b.wire(k, l, 'on'); b.wire(q, r, 'on'); b.wire(k, b.gate(1230, 876), 'open'); b.wire(q, b.gate(1980, 876), 'open');
  b.proof({ stages: [{ goal: 0, done: ['on', l] }, { goal: 1, done: ['on', r] }, { goal: 0, done: ['rope', 0] }, { goal: 1, done: ['rope', 1] }], machine: [{ after: [0], stage: 2, sink: 0, thing: null }, { after: [1], stage: 3, sink: 1, thing: null }] });
});

level({ id: 'kitchen-b6', name: 'Down the Hatch', W: 3000, H: 1300, ground: flat(3000, 1180),
  queue: ['penguin', 'wombat', 'rabbit', 'wombat', 'rabbit', 'wombat'], hint: 'The hatch is under all that. So is the sink. So is the point.' }, (b) => {
  b.sling(420);
  const y = 800, X = 1560;
  b.shelf(X - 190, y, 160); b.shelf(X + 190, y, 160); b.posts(X - 256, y + 28, 1180); b.posts(X + 256, y + 28, 1180);
  b.funnel(X, y + 60); b.toilet('toilet', X + 16);
  b.building(() => {
    for (const d of [-150, 150]) b.put('wood', 'short', X + d, b.put('wood', 'square', X + d, y));
    let q = b.put('wood', 'beam', X, y - 80); b.proof({ stages: [{ goal: 0, done: ['block', b.index()] }] });
    q = b.storey(X, q, { at: [-100, 0, 100], up: 'domino', m: ['wood', 'soap', 'wood'], top: 'slab', tm: 'glass', fill: [[-50, 'soap'], [50, 'soap'], [-50, 'card']] });
    b.thing('ring', X - 60, q); b.thing('marble', X, q); b.thing('teeth', X + 60, q);
  });
  b.shaft(2350, { up: 380, gap: 220 });
});

/* ================================================================== the garden: a building or a machine to deal with, then the way it opened */

level({ id: 'garden-b1', name: 'Shed Load', W: 3200, H: 1400, ground: flat(3200, 1280),
  queue: ['rabbit', 'wombat', 'penguin', 'wombat', 'rabbit', 'cow'], hint: 'Full of things nobody could throw away. The button is behind it.' }, (b) => {
  b.sling(420);
  const X = 1340; b.posts(X - 230, 1040, 1280);
  b.building(() => {
    let y = b.weak(X, undefined, { leg: 'wood' });
    y = b.storey(X, y, { fill: [[-102, 'soap'], [-44, 'soap'], [44, 'card'], [102, 'soap'], [-102, 'card'], [-44, 'card'], [44, 'soap'], [102, 'card']], tm: 'wood' });
    y = b.storey(X, y, { up: 'domino', fill: [[-102, 'card'], [-44, 'soap'], [44, 'soap'], [102, 'card']], tm: 'glass' });
    y = b.storey(X, y, { up: 'peg', m: 'wood', at: [-146, -50, 50, 146], tm: 'wood' });
    b.thing('teeth', X + 60, y); b.thing('wallet', X, y);
    for (const d of [-126, -70]) b.put('soap', 'square', X + d, y); b.put('card', 'short', X - 98, y - 56);
  });
  const k = b.button(X + 350), d = b.stash(X + 640); b.wire(k, d, 'open');
  const q = b.panel(2300, 620, { foot: 1280, over: 120 }), e = b.stash(2700, { id: 'keys' }); b.wire(q, e, 'open');
  b.proof({ stages: [{ goal: 0, done: ['door', d] }, { goal: 1, done: ['door', e] }], machine: { stage: 1, sink: 1, thing: 2 } });
});

level({ id: 'garden-b2', name: 'Tipping Service', W: 3200, H: 1300, ground: flat(3200, 1180),
  queue: ['penguin', 'rabbit', 'penguin', 'bird', 'rabbit', 'penguin'], hint: 'Two strings. Whichever you cut, somebody gets the tip.' }, (b) => {
  b.sling(420);
  const X = 1560, y = b.put('wood', 'beam', X, 580), k = b.last('block');
  for (const d of [-140, 140]) b.rope(k, X + d, 556, null, X + d, b.hook(X + d, 450)[1], true);
  b.thing('teeth', X - 90, y); b.thing('wallet', X - 30, y); b.thing('keys', X + 35, y); b.thing('teeth', X + 95, y);
  b.shaft(X - 235, { up: 480, gap: 174 }); b.shaft(X + 235, { up: 480, gap: 174 });
  const q = b.panel(2070, 640, { foot: 1180, over: 120 }), e = b.stash(2430, { id: 'ring' }); b.wire(q, e, 'open');
  b.proof({ stages: [{ goal: 2, done: ['door', e] }], machine: { stage: 0, sink: 2, thing: 4 } });
});

level({ id: 'garden-b3', name: 'Bowling Green', W: 3300, H: 1400, ground: flat(3300, 1280),
  queue: ['penguin', 'wombat', 'rabbit', 'penguin', 'elephant', 'rabbit'], hint: 'Ten-pin, minus the pins. The gate button is in the greenhouse.' }, (b) => {
  b.sling(420);
  b.thing('bowling', 1070, 700); b.hang(b.last('thing'), 440);
  const g = b.sluice(1000, 820, 1420, { deg: 13 });
  const X = 2130, k = b.button(X + 240); b.wire(k, g, 'open');
  b.building(() => {
    let q = b.storey(X, undefined, { at: [-146, -62, 62, 146], m: 'glass', tm: 'glass' });
    q = b.storey(X, q, { at: [-146, 0, 146], up: 'domino', m: 'wood', tm: 'glass', fill: [[-73, 'soap'], [73, 'soap'], [-73, 'card'], [73, 'card']] });
    q = b.storey(X, q, { at: [-68, 68], up: 'domino', m: 'wood', top: 'plank', tm: 'wood', fill: [[0, 'card'], [0, 'card']] });
    b.thing('wallet', X, q);
  });
  b.shaft(2640, { up: 240, gap: 330 });
  b.proof({ stages: [{ goal: 0, done: ['rope', 0] }, { goal: 0, done: ['gate', g] }], machine: [{ after: [1], stage: 0, sink: 0, thing: 0 }, { after: [0], stage: 1, sink: 0, thing: 0 }] });
});

level({ id: 'garden-b4', name: 'Water Slide, No Water', W: 3400, H: 1400, ground: flat(3400, 1280),
  queue: ['rabbit', 'goose', 'penguin', 'rabbit', 'wombat', 'rabbit'], hint: 'You must be this angry to ride. The slide opens at the far end.' }, (b) => {
  b.sling(420);
  b.funnel(1150, 640); b.pipe(1150, 700, -PI / 2, 1420, 640, 0.2); b.posts(1150, 790, 1280);
  const g = b.sluice(1470, 730, 1880, { deg: 13 });
  const k = b.panel(2230, 560, { foot: 1280, over: 120 }); b.wire(k, g, 'open');
  const d = b.stash(2560, { id: 'phone' }), q = b.button(800, b.crate(800)); b.shelf(800, 1046, 160); b.wire(q, d, 'open');
  b.shaft(2910, { up: 200, gap: 390 });
  b.proof({ stages: [{ goal: 0, done: ['gate', g] }, { goal: 1, done: ['door', d] }], machine: [{ stage: 1, sink: 1, thing: 0 }, { after: [0], first: ['pipe'], sink: 0, thing: null }] });
});

level({ id: 'garden-b5', name: 'On a Roll', W: 3600, H: 1400, ground: flat(3600, 1280),
  queue: ['rabbit', 'wombat', 'penguin', 'rabbit', 'goose', 'rabbit'], hint: 'The fan is off. The dominoes know what to do.' }, (b) => {
  b.sling(420);
  const y = 1040; b.shelf(1240, y, 480); b.shelf(920, 892, 160); b.shelf(920, 990, 160); b.shelf(1240, 892, 480); b.shelf(1500, 892, 160);
  const x = b.dominoes(['tile', 'wood'], 1070, y, 6), k = b.button(x + 80, y);
  b.fixed('shelf480', 1800, 814); b.fixed('shelf160', 2110, 814); const f = b.fanOn(1600, 0, 800); b.at(['gadget', f]).on = false; b.wire(k, f, 'on');
  b.thing('roll', 1720, 800); b.thing('roll', 1790, 800); b.thing('ring', 1850, 800);
  b.toilet('toilet', 2300); b.posts(2201, 850, 1280); b.posts(2399, 620, 1280); b.shelf(2250, 600, 320); b.shelf(1960, 600, 320);
  const d = b.stash(2760); b.wire(k, d, 'open');
  b.shaft(3110, { up: 240, gap: 320 });
  b.proof({ stages: [{ goal: 1, done: ['door', d] }], machine: { stage: 0, sink: 0, thing: null } });
});

level({ id: 'garden-b6', name: 'Boundary Dispute', W: 3900, H: 1400, ground: flat(3900, 1280),
  queue: ['wombat', 'penguin', 'elephant', 'rabbit', 'wombat', 'rabbit', 'penguin'], hint: 'Two neighbours, one row of dominoes, no lawyers.' }, (b) => {
  b.sling(420);
  const A = 1300, B = 2240; b.posts(A - 230, 1040, 1280);
  b.building(() => {
    let y = b.weak(A, undefined, { leg: 'wood' });
    y = b.storey(A, y, { fill: [[-102, 'soap'], [-44, 'card'], [44, 'soap'], [102, 'card'], [-102, 'card'], [-44, 'soap'], [44, 'card'], [102, 'soap']], tm: 'wood' });
    y = b.storey(A, y, { up: 'domino', fill: [[-73, 'card', 'big'], [73, 'card', 'big']], tm: 'wood' });
    y = b.storey(A, y, { up: 'peg', m: 'soap', at: [-140, -46, 46, 140], tm: 'glass' });
    b.thing('phone', A + 110, y); b.thing('keys', A + 40, y); b.put('soap', 'big', A - 80, y);
  });
  const x = b.dominoes(['tile', 'wood'], A + 340, undefined, 5), k = b.button(x + 100);
  b.building(() => {
    let y = b.storey(B, undefined, { at: [-146, 146], fill: [[-90, 'card'], [90, 'card'], [-90, 'soap'], [90, 'soap']] }); b.beans(B); b.wire(k, b.last('gadget')[1], 'fire');
    y = b.storey(B, y, { at: [-146, -50, 50, 146], up: 'domino', fill: [[-98, 'soap'], [0, 'soap'], [98, 'soap']], tm: 'glass' });
    y = b.storey(B, y, { at: [-100, 100], up: 'domino', top: 'slab', fill: [[-40, 'card'], [40, 'card'], [-40, 'soap'], [40, 'soap']], tm: 'wood' });
    y = b.storey(B, y, { at: [-68, 68], up: 'peg', top: 'plank', tm: 'glass' });
    b.thing('teeth', B - 40, y); b.thing('roll', B + 30, y);
  });
  const q = b.panel(B + 470, 780, { foot: 1280, over: 120 }), d = b.stash(B + 760, { id: 'wallet' }); b.wire(q, d, 'open');
  b.shaft(3380, { up: 260, gap: 320 });
  b.proof({ stages: [{ goal: 0, done: ['flat', 1] }, { goal: 0, done: ['door', d] }], machine: { stage: 1, sink: 0, thing: 4 } });
});

/* ================================================================== the sewer: three goals, each with its own lock */

level({ id: 'sewer-b1', name: 'Grease Trap', W: 3700, H: 1400, ground: flat(3700, 1280),
  queue: ['rabbit', 'penguin', 'wombat', 'rabbit', 'elephant', 'penguin', 'rabbit'], hint: 'Belt up, spring forward, fall in. Doors first.' }, (b) => {
  b.sling(420);
  const y = 940; b.belt(1110, y, { speed: 200 }); b.shelf(1375, y + 40, 160); b.posts(1450, y + 68, 1280); b.spring(1340, y + 40, { dir: -1.0, power: 1580 });
  const X = 1900;
  b.building(() => {
    let q = b.weak(X, undefined, { side: 1, leg: 'wood' });
    q = b.storey(X, q, { fill: [[-102, 'soap'], [-44, 'card'], [44, 'soap'], [102, 'soap'], [-102, 'soap'], [-44, 'soap'], [44, 'card'], [102, 'card']], tm: 'wood' });
    q = b.storey(X, q, { up: 'domino', fill: [[-73, 'soap'], [73, 'soap'], [-73, 'card'], [73, 'card']], tm: 'glass' });
    b.thing('phone', X - 90, q); b.thing('roll', X, q); b.thing('keys', X + 90, q);
  });
  const k = b.button(X + 350), d = b.stash(X + 640, { id: 'wallet' }); b.wire(k, d, 'open');
  const e = b.stash(3057, { up: 230 }), q = b.button(820, b.crate(820)); b.shelf(820, 1026, 160); b.wire(q, e, 'open');
  b.shaft(3400, { up: 250, gap: 320 });
  b.proof({ stages: [{ goal: 0, done: ['door', d] }, { goal: 1, done: ['door', e] }], machine: [{ stage: 0, sink: 0, thing: 3 }, { after: [1], first: ['spring'], sink: 1, thing: null }] });
});

level({ id: 'sewer-b2', name: 'Semi-Detached', W: 3900, H: 1500, ground: flat(3900, 1380),
  queue: ['wombat', 'penguin', 'elephant', 'rabbit', 'wombat', 'rabbit', 'penguin'], hint: 'Quiet street. Well kept. Going fast.' }, (b) => {
  b.sling(420);
  const A = 1300, B = 2140; b.posts(A - 230, 1140, 1380);
  for (const [X, u, v] of [[A, 'remote', 'roll'], [B, 'teeth', 'keys']]) b.building(() => {
    let y = b.weak(X, undefined, { leg: 'wood' });
    y = b.storey(X, y, { fill: [[-102, 'soap'], [-44, 'card'], [44, 'soap'], [102, 'card'], [-102, 'card'], [102, 'soap']], tm: 'wood' });
    y = b.storey(X, y, { up: 'domino', fill: [[-73, 'soap'], [73, 'soap']], tm: 'wood' });
    y = b.storey(X, y, { up: 'domino', at: [-100, 100], top: 'slab', fill: [[-40, 'card'], [40, 'card']], tm: 'glass' });
    b.thing(u, X - 50, y); b.thing(v, X + 70, y);
  });
  const k = b.button(A + 340), l = b.button(B + 340), d = b.stash(B + 620), e = b.stash(B + 980, { id: 'ring' }); b.wire(k, d, 'open'); b.wire(l, e, 'open');
  b.shaft(3500, { up: 250, gap: 330 });
  b.proof({ stages: [{ goal: 0, done: ['door', d] }, { goal: 1, done: ['door', e] }], machine: { stage: 1, sink: 1, thing: 4 } });
});

level({ id: 'sewer-b3', name: 'The Works', W: 4000, H: 1400, ground: flat(4000, 1280),
  queue: ['penguin', 'rabbit', 'cow', 'rabbit', 'wombat', 'penguin', 'rabbit'], hint: 'Snip, thud, roll, clack, click, drop, clunk, plop.' }, (b) => {
  b.sling(420);
  b.thing('bowling', 1080, 580); b.hang(b.last('thing'), 400);
  const y = b.rail(1000, 700, 1400, { deg: 18 }) + 4, g0 = b.gate(1408, y - 95);
  b.shelf(1641, y, 480); b.dominoes(['card', 'wood'], 1500, y, 5); const k = b.button(1840, y); b.shelf(1664, y - 190, 480);
  const X = 2300, d = b.trapdoor(X - 90, 590); b.thing('wallet', X, 590); b.thing('phone', X, 550); b.wire(k, d, 'open');
  const c = b.bucket(X, 800), g = b.gate(X + 350, 820); b.pulley(['gadget', c], ['gadget', g], 490);
  b.hook(X, 460); b.hook(X + 350, 460);
  b.shelf(X + 200, 900, 160); b.rail(X + 270, 902, X + 650, { deg: 9 });
  b.thing('marble', X + 316.5, 909.3); b.thing('marble', X + 276, 900.8); b.thing('ring', X + 236, 900);
  b.toilet('toilet', X + 755); b.posts(X + 855, 748, 1280); b.shelf(X + 624, 720, 480);
  const p = b.button(860, b.crate(860)); b.shelf(860, 1010, 160); b.wire(p, g0, 'open');
  const e = b.stash(2020, { id: 'keys' }); b.wire(k, e, 'open');
  b.shaft(3500, { up: 250, gap: 330 });
  b.proof({ stages: [{ goal: 0, done: ['rope', 0] }, { goal: 0, done: ['gate', g0] }, { goal: 1, done: ['door', e] }], machine: [{ after: [1], stage: 0, sink: 0, thing: null }, { after: [0], stage: 1, sink: 0, thing: null }, { after: [0], stage: 1, sink: 1, thing: null }] });
});

level({ id: 'sewer-b4', name: 'Fatberg', W: 3800, H: 1600, ground: flat(3800, 1480),
  queue: ['wombat', 'elephant', 'penguin', 'wombat', 'rabbit', 'elephant', 'rabbit'], hint: 'It took the town ten years. Mind the beans.' }, (b) => {
  b.sling(420);
  const X = 1580, at = [-307, -154, 0, 154, 307], tops = [-161, 161];
  b.building(() => {
    b.beans(X - 80); b.beans(X + 80);
    let y = b.storey(X, undefined, { at, tops, m: ['wood', 'glass', 'wood', 'glass', 'wood'], fill: [[-230, 'soap'], [230, 'soap'], [-230, 'card'], [230, 'card']] });
    y = b.storey(X, y, { at, tops, up: 'domino', m: ['wood', 'card', 'wood', 'card', 'wood'], tm: 'wood', fill: [[-230, 'soap'], [-77, 'card'], [77, 'soap'], [230, 'card']] });
    y = b.storey(X, y, { at, tops, up: 'domino', m: ['wood', 'soap', 'wood', 'soap', 'wood'], tm: 'glass', fill: [[-230, 'card'], [-77, 'soap'], [77, 'card'], [230, 'soap']] });
    y = b.storey(X, y, { at: [-146, 0, 146], up: 'domino', tm: 'wood', fill: [[-73, 'soap'], [73, 'soap']] });
    b.thing('wallet', X - 110, y); b.thing('teeth', X - 40, y); b.thing('roll', X + 30, y); b.thing('phone', X + 100, y);
  });
  const k = b.panel(X + 480, 1300, { foot: 1480, over: 120 }), d = b.stash(X + 800, { id: 'ring' }); b.wire(k, d, 'open');
  const q = b.panel(2560, 680, { foot: 1480, over: 130 }), e = b.stash(2860, { id: 'keys' }); b.wire(q, e, 'open');
  b.shaft(3220, { up: 230, gap: 370 });
  b.proof({ stages: [{ goal: 0, done: ['flat', 0] }, { goal: 0, done: ['door', d] }, { goal: 1, done: ['door', e] }], machine: [{ after: [0], stage: 1, sink: 0, thing: 4 }, { stage: 2, sink: 1, thing: 5 }] });
});

level({ id: 'sewer-b5', name: 'Royal Flush', W: 4000, H: 1500, ground: flat(4000, 1380),
  queue: ['penguin', 'wombat', 'rabbit', 'elephant', 'goose', 'rabbit', 'penguin'], hint: 'One is not amused. One is about to be.' }, (b) => {
  b.sling(420);
  b.funnel(1120, 620); b.pipe(1120, 680, -PI / 2, 2300, 560, 0);
  const X = 1560; b.posts(X - 230, 1140, 1380);
  b.building(() => {
    let y = b.weak(X, undefined, { leg: 'wood' });
    y = b.storey(X, y, { fill: [[-102, 'soap'], [-44, 'card'], [44, 'soap'], [102, 'card'], [-102, 'card'], [-44, 'soap'], [44, 'card'], [102, 'soap']], tm: 'wood' });
    y = b.storey(X, y, { up: 'domino', at: [-146, -50, 50, 146], fill: [[-98, 'soap'], [0, 'card'], [98, 'soap']], tm: 'wood' });
    y = b.storey(X, y, { up: 'domino', fill: [[-73, 'card'], [73, 'card'], [-73, 'soap'], [73, 'soap']], tm: 'glass' });
    b.thing('teeth', X - 80, y); b.thing('wallet', X, y); b.thing('specs', X + 90, y);
  });
  const p = b.button(X + 350), f = b.belt(2582, 760, { speed: 200, on: false }); b.wire(p, f, 'on');
  const e = b.stash(X + 620); b.wire(p, e, 'open');
  b.toilet('toilet', 2832, undefined, { face: 1 }); b.posts(2929, 560, 1380); b.shelf(2866, 532, 160);
  const k = b.buttonAt(2906, 780, -PI / 2), d = b.trapdoor(3300, 640); b.thing('ring', 3384, 640); b.thing('ring', 3420, 640); b.wire(k, d, 'open');
  b.toilet('throne', 3400, b.crate(3400, undefined, 2)); b.posts(3286, 640, 1140); b.posts(3514, 580, 1140);
  b.proof({ stages: [{ goal: 0, done: ['door', e] }, { goal: 1, done: ['on', f] }, { goal: 2, done: ['door', d] }], machine: [{ after: [1], first: ['pipe'], sink: 1, thing: null }, { stage: 2, sink: 2, thing: null }] });
});

export const LEVELS = LIST;
