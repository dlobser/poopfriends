// What can be danced, sung and struck: the catalog's names turned into poses the figure module has, and how fast music is danced.
import { DANCES, ACCENTS, SINGING, POSES } from '../core/catalog.js';

/* What the figure module says it has. A pose it lacks is danced as one of the Studio's. In node (or before the figures exist) the catalog is believed. */
let KNOWN = new Set(POSES);
export let STRIDE = { walk: 225, run: 500, sneak: 150, hop: 280, waddle: 180 };
export const MOMENTS = { jump: 0.88, fart: 0.22, slip: 0.42, hit8: 0.12, drop: 0.17, spin: 0.85, bow: 0.35, cheer: 0.19, wave: 0.16 };      // seconds into a pose when its action lands: the figure module's own where it says
try {
  const m = await import('../figure/index.js'); if (m.STRIDE && m.STRIDE.walk > 0) STRIDE = m.STRIDE; if (m.MOMENTS) for (const k in m.MOMENTS) if (m.MOMENTS[k] >= 0) MOMENTS[k] = m.MOMENTS[k];
  const p = Array.isArray(m.POSES) ? m.POSES : m.POSES && typeof m.POSES === 'object' ? Object.keys(m.POSES) : null; if (p && p.length > 10) KNOWN = new Set(p);
} catch { /* no figures here */ }
const INSTEAD = {
  sway: 'idle', bop: 'nod', steptouch: 'dance4', hips: 'dance3', clap: 'dance1', shimmy: 'dance3', chicken: 'dance3', robot: 'dance1', pump: 'dance1', skyarms: 'dance1', runman: 'dance4', kicks: 'dance1', bumshake: 'dance2',
  hit8: 'flex', drop: 'squat', sing: 'talk', croon: 'whisper', belt: 'shout', singout: 'point', mictap: 'idle',
};
export const poseOf = (p) => (KNOWN.has(p) ? p : INSTEAD[p] && KNOWN.has(INSTEAD[p]) ? INSTEAD[p] : 'idle');
export const has = (p) => KNOWN.has(p);
export const dance = (id) => DANCES[id], isDance = (id) => Object.hasOwn(DANCES, id);
export const poseOfMove = (id) => poseOf((DANCES[id] || SINGING[id] || ACCENTS[id] || { pose: id }).pose);

/** song beats to danced beats: fast songs at half time, slow ones at double */
export const timeOf = (bpm) => (!(bpm > 0) ? 1 : bpm > 300 ? 0.25 : bpm > 152 ? 0.5 : bpm < 36 ? 4 : bpm < 73 ? 2 : 1);

/* What each of them likes: a solo is one of these, and in a quiet part, where everybody does his own thing, he leans to them. */
export const LIKES = {
  rabbit: ['runman', 'pump', 'shimmy', 'steptouch'], wombat: ['twerk', 'hips', 'bumshake', 'bop'], penguin: ['steptouch', 'robot', 'moonwalk', 'floss'], goose: ['chicken', 'kicks', 'shimmy', 'bop'], cow: ['kicks', 'clap', 'bumshake', 'sway'],
  hippo: ['twerk', 'hips', 'shimmy', 'sway'], bird: ['chicken', 'robot', 'floss', 'bop'], elephant: ['bumshake', 'disco', 'robot', 'sway'], kengo: ['worm', 'moonwalk', 'disco', 'twerk'],
};
/* Arms that go through bodies (measured by the figure module's own check): these three are never danced by these two; another of the same energy is. */
export const NEVER = { wombat: { skyarms: 'pump', clap: 'disco' }, elephant: { hips: 'disco' } };
export const fit = (id, who) => (NEVER[who] && NEVER[who][id]) || id;
export const LEVEL = [[], [], []]; for (const id in DANCES) LEVEL[DANCES[id].energy].push(id);
const EASY = ['sway', 'bop', 'steptouch'];

/**
 * A dance for a part. e: 0 quiet .. 2 big. not: danced lately. o: { together, floor (there is room to lie down), sure (the tempo is known), bum (may be danced backwards), tight (no room for wide arms), who }
 */
export function choose(R, e, not = [], o = {}) {
  let list; if (o.sure === false) list = EASY; else { const r = R.next(), l = e < 0.7 ? (r < 0.78 ? 0 : 1) : e < 1.35 ? (r < 0.16 ? 0 : r < 0.84 ? 1 : 2) : r < 0.2 ? 1 : 2; list = LEVEL[l]; if (o.who && R.next() < 0.5) { const own = (LIKES[o.who] || []).filter((d) => Math.abs(DANCES[d].energy - e) < 0.9); if (own.length) list = own; } }
  let c = list.filter((d) => !not.includes(d) && !(o.tight && d === 'kicks') && (!DANCES[d].floor || o.floor) && (!DANCES[d].bum || o.bum !== false)); if (!c.length) c = list.filter((d) => !DANCES[d].floor && (!DANCES[d].bum || o.bum !== false)); if (!c.length) c = ['bop'];
  return c[R.int(c.length)];
}
