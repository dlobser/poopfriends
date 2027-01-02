// Which poop is drawn: the one of 2027 (thin and lumpy, matt), or with ?poop=old in the address the first one (one smooth glossy liquid), for comparison.
export const OLD_POO = typeof location !== 'undefined' && new URLSearchParams(location.search || '').get('poop') === 'old';

const BROWN = [106, 66, 34], LUMP = [88, 54, 28];
const mix3 = (a, b, k) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k));
const far = (c) => Math.min(1, (Math.abs(c[0] - BROWN[0]) + Math.abs(c[1] - BROWN[1]) + Math.abs(c[2] - BROWN[2])) / 140);      // 0 for a brown, 1 for pink, green and white
/** the thin part keeps whose it is (the penguin's is rosy, the goose's green), but it has been through somebody: a good part of it is brown */
export const earthy = (c) => (OLD_POO ? c : mix3(c, BROWN, 0.12 + 0.4 * far(c)));
/** piles and pellets stand in the light: as rosy as the liquid they look like meatballs, so they get more brown (only how they are drawn: the pool they pour into goes by the other colour) */
export const solid = (c) => (OLD_POO ? c : mix3(c, BROWN, 0.85 * far(c)));
/** the lumps in it are browner still */
export const lumpy = (c) => mix3(c, LUMP, 0.3 + 0.32 * far(c));
