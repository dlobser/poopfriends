// What to say to somebody who has never played, at the moment it matters: one short line on their own floor, about the very thing that is coming
// (an arrow points at it: overlay.js). Each is said the first two times it matters, ever (app.save.seen), a full gut until it has been used.
import { num } from './dom.js';

const TIMES = { block: 2, low: 2, wall: 2, poo: 2, snack: 1, full: 2, half: 1, beat: 1 }, AHEAD = 4.6, HOLD = 5;

export function createLessons(app, input, words) {
  let P = [];
  const seen = () => (app.save && app.save.seen) || {}, count = (k) => num(seen()[k]) < TIMES[k];
  const learnt = (k) => { if (!app.save) return; (app.save.seen ||= {})[k] = num(app.save.seen[k]) + 1; if (app.saveNow) app.saveNow(); };
  return {
    begin(people) { P = people.map((p) => ({ p, now: null, t: 0, done: new Set(), other: 1 - p })); },
    /** -> { html, thing | null } for player p, or null */
    line(p, race, dt) {
      const q = P.find((x) => x.p === p), r = race.runners && race.runners[p], st = race.state || {}; if (!q || !r) return null; if (st.phase !== 'run' || r.finished) { q.now = null; return null; }
      const pos = num(r.pos), N = q.now;
      if (N) { q.t += dt; const T = N.thing; if (T ? T.beat < pos - 0.1 || T.state !== 'there' : N.k === 'full' ? num(r.gut) < 1 : q.t > HOLD) q.now = null; }
      const say = (k, thing) => { q.now = { k, thing, html: words[k](p, thing) }; q.t = 0; learnt(k); };
      if ((!q.now || q.now.k === 'beat') && num(r.gut) >= 1 && count('full')) say('full', null);
      if (!q.now || q.now.k === 'beat') for (const t of (race.things && race.things[p]) || []) {
        if (t.beat <= pos + 0.9) continue; if (t.beat > pos + AHEAD) break; if (t.state !== 'there' || q.done.has(t.id) || !count(t.kind)) continue;
        if (t.kind !== 'snack' && t.lane >= 0 && t.lane !== r.lane) continue; q.done.add(t.id); say(t.kind, t); break;
      }
      if (!q.now && !race.solo && num(r.gut) >= 0.5 && num(r.gut) < 1 && !(input.did[p] || {}).drop && seen().full && count('half')) say('half', null);
      if (!q.now && num(race.beat) > 1 && num(race.beat) < 6 && count('beat')) say('beat', null);
      return q.now;
    },
  };
}
