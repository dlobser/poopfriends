// What is in cake n: its flavour, what its inside is like, who lives in it, what drops, what he can find. Ten cakes that each bring something new, then mixes of everything from a seed.
//   planOf(n, { seed, players }) -> { name, flavour, inside: [..], kinds: [..], drops: [..], many (how many places something hangs), tools, foods, fresh: [hints for what is new here] }
import { FLAVOURS, KINDS } from '../core/catalog.js';
import { createRng, mix } from './rng.js';
const L = (name, flavour, inside, kinds, drops, tools, foods, fresh, many = 5) => ({ name, flavour, inside, kinds, drops, tools, foods, fresh, many });
export const LEVELS = [
  L('Birthday cake',    0,  [],          { mite: 3 },                                                        ['boil'],                     [],               ['pepper'],          ['mite']),
  L('Cloud cheesecake', 10, ['mousse'],  { mite: 2, scooter: 2 },                                            ['roller', 'boil'],           [],               ['pepper'],          ['scooter', 'mousse', 'roller']),
  L('Gingerbread maze', 7,  ['maze'],    { mite: 4, fizzer: 1 },                                             ['mallow', 'boil'],           ['bell'],         ['pepper'],          ['fizzer', 'maze', 'mallow']),
  L('Jammy lemon',      1,  ['jam'],     { mite: 2, scooter: 2, guzzler: 2 },                                ['jelly', 'roller'],          ['trap'],         ['pepper'],          ['guzzler', 'jam', 'jellydrop'], 6),
  L('Battenberg bricks', 8, ['fondant'], { mite: 3, fizzer: 1, borer: 2 },                                   ['toffee', 'boil'],           ['trap', 'bell'], ['mouth'],           ['borer', 'fondant', 'toffee']),
  L('Rising banana bread', 9, ['dough'], { mite: 2, scooter: 2, snail: 2 },                                  ['popper', 'mallow'],         ['bell'],         ['mouth'],           ['snail', 'dough', 'popper']),
  L('The hole in the road', 12, ['hollow'], { mite: 2, fizzer: 1, lurker: 3 },                               ['glass', 'popper'],          ['trap'],         ['pepper', 'jelly'], ['lurker', 'hollow', 'glass']),
  L('Trembling trifle', 11, ['jam', 'mousse'], { mite: 2, scooter: 1, doubler: 3 },                          ['bead', 'jelly'],            ['trap', 'bell'], ['jelly'],           ['doubler', 'bead']),
  L('Blueberry rings',  3,  ['rings'],   { mite: 2, fizzer: 1, snail: 1, borer: 1, plasterer: 2 },           ['toffee', 'glass', 'bead'],  ['bell'],         ['mouth', 'jelly'],  ['plasterer', 'rings']),
  L('The works',        2,  ['fondant', 'jam'], { mite: 1, scooter: 1, fizzer: 1, guzzler: 1, borer: 1, snail: 1, lurker: 1, doubler: 1 }, ['roller', 'popper', 'mallow', 'jelly', 'boil', 'glass'], ['trap', 'bell'], ['pepper', 'mouth'], [], 6),
];
/** insides that go together in a mix, and what a mix is called by them */
const MIXES = [[['maze'], 'maze'], [['rings'], 'rings'], [['hollow', 'jam'], 'cave'], [['fondant'], 'bricks'], [['dough'], 'loaf'], [['mousse', 'jam'], 'slop'], [['dough', 'jam'], 'pudding'], [['hollow', 'fondant'], 'ruin'], [['shelves'], 'shelves'], [['shelves', 'mousse'], 'tower']];
const EXTRA = ['scooter', 'fizzer', 'guzzler', 'borer', 'snail', 'lurker', 'doubler', 'plasterer'];
export function planOf(n, { seed = 1, players = 1 } = {}) {
  let p; if (n <= LEVELS.length) { const l = LEVELS[n - 1]; p = { ...l, kinds: Object.entries(l.kinds).flatMap(([k, m]) => Array(m).fill(k)) }; }
  else {
    /* never the same inside or flavour twice running: both walk through a shuffled list of their own, one list for every round of it */
    const turn = (list, salt) => { const q = n - LEVELS.length - 1, round = Math.floor(q / list.length), deck = (r) => createRng(mix(seed, salt, r)).shuffle(list.slice()), d = deck(round); if (round && deck(round - 1).at(-1) === d[0]) d.push(d.shift()); return d[q % list.length]; };
    const rng = createRng(mix(seed, n, 41)), [inside, word] = turn(MIXES, 1), flavour = turn(FLAVOURS.map((_, i) => i), 2), who = rng.shuffle(EXTRA.slice()).slice(0, 4), many = Math.min(10, 7 + ((n - 9) >> 2)), kinds = ['mite', 'mite']; for (let i = 0; kinds.length < many; i++) kinds.push(who[i % 4]);
    p = { name: `${FLAVOURS[flavour].name} ${word}`, flavour, inside, kinds, drops: rng.shuffle(['boil', 'roller', 'mallow', 'jelly', 'toffee', 'popper', 'glass', 'bead']).slice(0, 4), tools: rng() < 0.5 ? ['bell', 'trap'] : ['trap', 'bell'], foods: rng.shuffle(['pepper', 'mouth', 'jelly']).slice(0, 2), fresh: [], many: 6 };
  }
  if (players > 1) p.kinds = [...p.kinds, 'mite']; return p;
}
/** how many creatures have to be beaten before cake n is finished (the halves of a doubler counted) */
export const beatsOf = (kinds) => kinds.reduce((a, k) => a + (KINDS[k].splits ? 2 : 1), 0);
