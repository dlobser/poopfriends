// What to say to somebody who has never played, at the moment it matters: one short line on their own floor, about the very thing that is coming
// (an arrow points at it: overlay.js). Each is said the first few times it matters, ever (app.save.seen), a full gut until it has been used.
import { THINGS, RACE } from '../core/catalog.js';
import { num } from './dom.js';

const TIMES = { block: 2, low: 2, wall: 2, poo: 2, snack: 1, full: 2, throw: 1, beat: 1, jet: 1, flyer: 1, roller: 1, lob: 1 }, HOLD = 5;
const AHEAD = 4.6, SOON = { roller: 3.2, flyer: 3.8 };      // beats before it arrives that a thing is spoken of: one from behind when its sign is about to come up
const ANY = new Set(['snack', 'jet', 'roller']);            // spoken of in whatever lane they come (what is said about them is right in every lane)
const IDLE = new Set(['beat', 'throw']);                     // a line that gives way to something that is coming

export function createLessons(app, input, words) {
  let P = [];
  const seen = () => (app.save && app.save.seen) || {}, count = (k) => num(seen()[k]) < TIMES[k];
  const learnt = (k) => { if (!app.save) return; (app.save.seen ||= {})[k] = num(app.save.seen[k]) + 1; if (app.saveNow) app.saveNow(); };
  return {
    begin(people) { P = people.map((p) => ({ p, now: null, t: 0, done: new Set(), other: 1 - p })); },
    /** -> { html, thing | null } for player p, or null */
    line(p, race, dt) {
      const q = P.find((x) => x.p === p), r = race.runners && race.runners[p], st = race.state || {}; if (!q || !r) return null; if (st.phase !== 'run' || r.finished) { q.now = null; return null; }
      const pos = num(r.pos), N = q.now, free = () => !q.now || IDLE.has(q.now.k);
      if (N) { q.t += dt; const T = N.thing; if (T ? T.beat + Math.min(0.6, num(T.len)) < pos - 0.1 || T.state !== 'there' || T.kind !== N.kind : N.k === 'full' ? num(r.gut) < 1 : q.t > HOLD || (N.k === 'throw' && num(r.gut) < RACE.dropCost)) q.now = null; }
      const say = (k, thing) => { q.now = { k, thing, kind: thing && thing.kind, html: words[k](p, thing) }; q.t = 0; learnt(k); };
      if (free() && num(r.gut) >= 1 && count('full')) say('full', null);
      if (free()) { let next = null;      // the nearest one worth a word (a throw is not in its place in the list)
        for (const t of (race.things && race.things[p]) || []) {
          if (t.beat <= pos + 0.9 || t.beat > pos + (SOON[t.kind] || AHEAD) || (next && t.beat >= next.beat) || t.state !== 'there' || !THINGS[t.kind] || q.done.has(t.id) || !words[t.kind] || !count(t.kind)) continue;
          if (!ANY.has(t.kind) && t.lane >= 0 && t.lane !== r.lane) continue; next = t;
        }
        if (next) { q.done.add(next.id); say(next.kind, next); } }
      if (!q.now && !race.solo && num(r.gut) >= RACE.dropCost && num(r.gut) < 1 && !(input.did[p] || {}).drop && count('throw')) say('throw', null);
      if (!q.now && num(race.beat) > 1 && num(race.beat) < 6 && count('beat')) say('beat', null);
      return q.now;
    },
  };
}
