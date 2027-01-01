// The movers' table (js/shaft/toys/movers.js). In the page: ?lab=movers&start&table=1&manual&mute and, for more of them, &set=wheels | rails | rounds | pockets. In node: SETS.<name>.
import { lab } from './base.js';
/** two wheels, the lower one timed so that what the upper one lets go falls into it */
const twins = ({ toy }, x = 660, y = 450, n = 3, m = 3) => { toy('wheel', { id: 'upper', name: 'The Big Wheel', x, y, n, sec: 9 }); toy('wheel', { id: 'lower', name: 'The Under Wheel', x, y: y + 335, n: m, after: 'upper' }); };
export const SETS = {
  mix: lab('movers', (kit) => { const { toy, lamps } = kit; twins(kit); toy('pocket', { id: 'nook', x: 178, y: 590 }); toy('rail', { id: 'lift', path: [[350, 540], [350, 760]], sec: 6, carry: 'bumper', r: 28 }); toy('rail', { id: 'ducks', path: [[110, 330], [420, 330]], sec: 8, carry: 'plate', n: 2, gap: 150 });
    lamps('upper', [[560, 310], [660, 275], [760, 310]], 7); lamps('lower', [[530, 700], [500, 785], [530, 870]], 7); lamps('nook', [[250, 520], [256, 590], [250, 660]], 5); }),
  wheels: lab('movers-wheels', (kit) => twins(kit)),
  one: lab('movers-one', ({ toy }) => toy('wheel', { id: 'upper', x: 600, y: 500, n: 4 })),
  pockets: lab('movers-pockets', ({ toy }) => { toy('pocket', { id: 'left', x: 178, y: 560 }); toy('pocket', { id: 'right', x: 662, y: 560 }); }),
  bare: lab('movers-bare', ({ toy }) => { toy('pocket', { id: 'left', x: 178, y: 560, roof: false, pad: false }); toy('pocket', { id: 'right', x: 662, y: 560, roof: false, pad: false }); }),
  rails: lab('movers-rails', ({ toy }) => { toy('rail', { path: [[150, 110], [690, 110]], sec: 10, carry: 'plate', n: 3, gap: 150 }); toy('rail', { path: [[140, 330], [330, 330]], sec: 7, carry: 'cup' }); toy('rail', { path: [[560, 640], [560, 330]], sec: 7, carry: 'ledge', to: -1 }); toy('rail', { path: [[250, 560], [250, 740]], sec: 6, carry: 'bumper', r: 30 }); }),
  rounds: lab('movers-rounds', ({ toy }) => { toy('rail', { circle: [420, 300, 120], sec: 9, carry: 'bumper', n: 2, r: 28 }); toy('rail', { path: [[290, 560], [550, 560], [550, 760], [290, 760]], closed: true, sec: 11, carry: 'plate', n: 3 }); toy('rail', { path: [[176, 420], [176, 640]], sec: 8, carry: 'pocket', side: -1, pad: {} }); }),
};
for (const l of Object.values(SETS)) l.runs = true;      // as the new levels are: the dots tell the truth to the digit there, and bumpers count in a run
const which = globalThis.location ? new URLSearchParams(globalThis.location.search).get('set') : null;
export default SETS[which] || SETS.mix;
