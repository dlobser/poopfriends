// Pooraoke: who 'auto' means. Pure (node and both windows): the same settings and seed always give the same cast, so the control
// window can say who is on and a stage that connects in the middle of a song shows the same friends. Owned by the main session.
import { ANIMALS, ANIMAL_IDS, THEMES, THEME_IDS, DANCERS, SETTINGS } from './catalog.js';

/** a small seeded random: rng(seed)() -> 0..1 */
export function rng(seed) {
  let a = (Number.isFinite(seed) ? seed : 1) >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
// sets that suit a song when nobody chose one (the bright daytime rooms are for people who ask for them)
const AUTO_SETS = ['club', 'arena', 'stage', 'tokyo', 'cave', 'space', 'forest', 'sewer'].filter((t) => has(THEMES, t));

/**
 * settings: catalog.SETTINGS shape (anything missing or wrong is the default).  seed: the song's number.  dj: jukebox mode, nobody sings.
 * -> { singer: id | null, dancers: [ids], set: THEMES id }
 */
export function castFor(settings, seed, { dj = false } = {}) {
  const s = settings && typeof settings === 'object' ? settings : SETTINGS, R = rng((seed >>> 0) ^ 0x9e3779b9);
  const shuffled = ANIMAL_IDS.slice(); for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
  const set = has(THEMES, s.set) ? s.set : AUTO_SETS[Math.floor(R() * AUTO_SETS.length)] || THEME_IDS[0];
  const singer = dj ? null : has(ANIMALS, s.singer) ? s.singer : shuffled[0];
  let dancers;
  if (Array.isArray(s.dancers)) dancers = [...new Set(s.dancers.filter((d) => has(ANIMALS, d) && d !== singer))];
  else { const n = Math.max(0, Math.min(DANCERS.max, Number.isFinite(+s.count) ? Math.round(+s.count) : DANCERS.usual)); dancers = shuffled.filter((d) => d !== singer).slice(0, n + (dj ? 1 : 0)); }      // in jukebox mode the place of the singer is danced in
  return { singer, dancers: dancers.slice(0, dj ? DANCERS.max + 1 : DANCERS.max), set };
}
