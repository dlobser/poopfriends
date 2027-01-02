// The assignments. Every card is made from what people in the park really look like and do; exactly one person fits it. deal() picks one of the right difficulty.
//   card = { n, id, text, kind: 'person' | 'thing', who (person, or -1), what: '' | 'coffee' 'icecream' 'hotdog' 'paper' 'tuba' 'general' 'cake', left, limit, result }
import { covered } from './park.js';
import { HELD, headX, headY } from './people.js';

const NOUN = { man: 'the man', lady: 'the lady' }, HAT = { yellow: 'the yellow hat', bowler: 'the bowler hat', cap: 'the red cap', sun: 'the sun hat' };
const ITEM = { umbrella: 'with the umbrella', balloon: 'with the balloon', briefcase: 'with the briefcase' };
/* looks: [name, does it fit, the words, the words with man or lady in front of them (when it takes both to tell them apart)] */
const LOOKS = [
  ['redhead', (p) => p.hair === 'red', () => 'the redhead', (g) => `${NOUN[g]} with red hair`], ['blonde', (p) => p.hair === 'yellow', () => 'the blonde', (g) => `${NOUN[g]} with yellow hair`],
  ['grey', (p) => p.hair === 'grey', null, (g) => `${NOUN[g]} with grey hair`], ['bald', (p) => p.hair === 'none', () => 'the bald man', null],
  ...Object.keys(HAT).map((h) => [h, (p) => p.hat === h, () => `whoever is in ${HAT[h]}`, (g) => `${NOUN[g]} in ${HAT[h]}`]),
  ...['pink', 'teal', 'green', 'purple', 'blue', 'white', 'brown', 'orange'].map((c) => [c, (p) => p.coat === c, null, (g) => `${NOUN[g]} in the ${c} coat`]),
];
const ROLES = { jogger: 'the jogger', cyclist: 'the cyclist', waiter: 'the waiter', keeper: 'the park keeper', bride: 'the bride', groom: 'the groom', busker: 'the tuba player' };
const DOES = [
  ['umbrella', (p) => p.item === 'umbrella', () => 'whoever has the umbrella', (g) => `${NOUN[g]} with the umbrella`], ['balloon', (p) => p.item === 'balloon', () => 'whoever has the balloon', (g) => `${NOUN[g]} with the balloon`],
  ['briefcase', (p) => p.item === 'briefcase', () => 'whoever has the briefcase', null], ['hotdog', (p) => p.item === 'hotdog', () => 'whoever is eating the hot dog', null],
  ['icecream', (p) => p.item === 'icecream', () => 'whoever is eating the ice cream', (g) => `${NOUN[g]} with the ice cream`], ['dog', (p) => p.item === 'dog', () => 'the one walking the dog', null],
  ['paper', (p) => p.item === 'paper', () => 'whoever is reading the paper', (g) => `${NOUN[g]} reading the paper`],
];
export const fits = { looks: LOOKS, does: DOES };
/** where the thing of a card is: { shape } of something that stands or goes about, or { who } holds it */
export function thingOf(run, what) { const m = run.park.mover; if (m && m.name === what) return { shape: m.shape, mover: m }; const s = run.park.shapes.find((c) => c.name === what); if (s) return { shape: s }; const p = run.people.find((q) => HELD[q.item] === what && q.mark); return p ? { who: p } : null; }

/** every card that is true and unmistakable right now: [{ id, tier 1..3, text, kind, who, what, ok(person) }] */
export function cards(run) {
  const W = run.world, P = run.people.filter((p) => !p.gone), out = [], one = (f) => { let hit = null; for (const p of P) if (f(p)) { if (hit) return null; hit = p; } return hit; };
  const put = (tier, id, text, who, what, ok) => out.push({ tier, id, text, kind: what ? 'thing' : 'person', who: who ? who.i : -1, what: what || '', ok });
  // names[i]: the plain words that fit person i alone, for "the redhead's coffee"
  const names = new Map(), plain = (p) => p.mark && p.item !== 'pram';
  const both = (tier, [id, f, a, b]) => {
    if (a) { const p = one(f); if (p && plain(p)) { put(p.role ? 3 : tier === 1 && (p.doing === 'jog' || p.doing === 'cycle') ? 2 : tier, id, a(), p, '', f); if (!names.has(p.i)) names.set(p.i, a()); return; } }
    if (b) for (const g of ['man', 'lady']) { const F = (p) => p.kind === g && f(p), p = one(F); if (p && plain(p)) { put(p.role ? 3 : tier, id + '-' + g, b(g), p, '', F); if (!names.has(p.i)) names.set(p.i, b(g)); } }
  };
  // a world with a cast of its own: whoever is dressed up, by name
  if (W.cast.length) for (const c of W.cast) { const f = (p) => p.role === c.role, p = one(f); if (p) put(c.tier, c.role, c.say, p, '', f); }
  else {
  for (const l of LOOKS) both(1, l); for (const l of DOES) both(2, l);
  for (const r in ROLES) { const f = (p) => p.role === r, p = one(f); if (p) put(r === 'bride' || r === 'groom' || r === 'busker' ? 3 : 2, r, ROLES[r], p, '', f); }
  // two looks at once, where neither will do alone
  for (const [ia, fa] of LOOKS.slice(0, 3)) for (const [ib, fb, , wb] of LOOKS.slice(4)) { const f = (p) => fa(p) && fb(p), p = one(f); if (p && !p.role && plain(p) && !names.has(p.i)) put(3, `${ia}-${ib}`, `${ia === 'redhead' ? 'the redhead' : ia === 'blonde' ? 'the blonde' : `the grey-haired ${p.kind}`} in ${wb(p.kind).split(' in ')[1]}`, p, '', f); }
  // things: somebody's coffee, and what everybody knows
  for (const c of run.park.shapes) if (c.special === 'coffee' && c.owner >= 0 && names.has(c.owner) && !run.specials.coffee) put(3, 'coffee', `${names.get(c.owner)}'s coffee`, run.people[c.owner], 'coffee', null);
  }
  for (const [what, say] of W.things) { const t = thingOf(run, what); if (t) put(3, what, say, t.who || null, what, null); }
  return out;
}
const FAR = [2600, 3200, 4000, 9000, 9000, 9000];      // how far off the first cards may be
/** the next card. want: the id of one that was asked for by name */
export function deal(run, want = '') {
  const { rng, state } = run, all = cards(run), used = run.used, n = state.n, tier = 1 + (n >> 1), b = run.birds[0];
  if (want) { const w = all.find((c) => c.id === want) || all.find((c) => c.id.startsWith(want)); if (w) return take(run, w); }
  const X = (c) => { if (c.who >= 0) return run.people[c.who].x; const s = thingOf(run, c.what).shape; return (s.lo + s.hi) / 2; };
  for (let loose = 0; loose < 4; loose++) {
    const list = all.filter((c) => !used.has(c.id) && !(c.who >= 0 && used.has(c.who)) && (loose > 2 || (loose ? Math.abs(c.tier - tier) <= 1 : c.tier === tier)) && (loose > 1 || Math.abs(X(c) - b.x) < FAR[n]) && Math.abs(X(c) - b.x) > (loose ? 0 : 500)
      && (n > 1 || loose > 1 || (run.people[c.who].speed < 120 && !covered(run.park, headX(run.people[c.who]), headY(run.people[c.who])))));
    if (list.length) return take(run, rng.pick(list));
  }
  return take(run, all.find((c) => !(c.who >= 0 && used.has(c.who))) || all[0]);
}
function take(run, c) { run.used.add(c.id); if (c.who >= 0) run.used.add(c.who); return { n: run.state.n, id: c.id, text: c.text, kind: c.kind, who: c.who, what: c.what, ok: c.ok, left: run.pace.time, limit: run.pace.time, result: '', points: 0, more: 0 }; }
