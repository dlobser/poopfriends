// The one with the microphone. How he sings follows what is sung (catalog.SINGING); when there is nothing to sing he nods along, then turns to the
// dancers and joins in, and is back with the microphone up two seconds before the words are.
import { clamp } from './parts.js';
import { choose } from './moves.js';
import { SINGING } from '../core/catalog.js';

export function createSinger(S) {
  const me = { how: 'mictap', since: 0, line: -9, was: false, dancing: false, loud: 0, voice: 0, noteT: 0, mic: { x: 0, y: 0, a: 0, k: 0, of: '' }, order: 0 };
  /** a way of singing, changed on a beat at the soonest */
  function be(a, id, face) { if (me.how === id && a.move && a.move.id === id) return; me.how = id; me.since = S.time; a.setMove(id, Math.floor(S.B), { face: face || a.face, turn: id === 'croon' ? 0.62 : 0.8, mood: id === 'croon' ? '' : 'happy' }); }
  const inward = (a) => (a.x <= S.W / 2 ? 1 : -1);
  me.start = (a) => { me.how = ''; me.since = -9; me.dancing = false; me.line = S.now.line; if (a) { a.mic = true; be(a, 'mictap', inward(a)); } };
  me.step = (h) => {
    const a = S.singer, N = S.now; if (!a || !a.on) return; if (a.role === 'leaving') { a.talk = 0; return; }
    // the mouth: straight from the words (or the room's own singer)
    const mouth = S.halted ? 0 : clamp(N.mouth, 0, 1); a.talk = mouth; me.voice = Math.max(mouth, me.voice - h * 1.4); const sings = N.singing || (me.voice > 0.12 && N.playing); me.loud += ((sings ? mouth : 0) - me.loud) * Math.min(1, h * 1.5);
    if (S.halted || S.finale || a.act) { me.was = sings; return; }
    if (S.resting) { a.eyes = null; if (!me.dancing) be(a, 'mictap', a.face); return; }
    const age = S.time - me.since, next = N.wordsIn;
    if (sings) {
      if (me.dancing) { me.dancing = false; if (Math.abs(a.x - a.home.x) > 8 * S.U) a.go(a.home.x, a.home.z, 'dance'); } a.eyes = null;
      if (!me.was || N.line !== me.line) {                           // a line begins
        const face = S.R.next() < 0.3 ? -a.face : a.face, r = S.R.next(); me.order++;
        be(a, N.energy < 0.62 ? 'croon' : r < 0.16 && me.how !== 'singout' ? 'singout' : N.energy > 1.4 && r < 0.6 ? 'belt' : 'sing', face);
      } else if (me.how === 'singout' && age > 2.2) be(a, 'sing'); else if (me.how === 'sing' && N.energy > 1.35 && age > 1.1 && mouth > 0.7) be(a, 'belt'); else if (me.how === 'belt' && age > 3.4 && mouth < 0.5) be(a, 'sing'); else if (me.how === 'mictap' || !SINGING[me.how]) be(a, N.energy < 0.62 ? 'croon' : 'sing');
      if (me.how === 'belt') S.camera.sung = S.time;
    } else {
      const idle = N.hasWords ? N.idleFor : N.phaseT, back = N.hasWords && next < 2;
      if (me.how !== 'mictap' && !me.dancing && idle > 0.7) be(a, 'mictap', inward(a));
      if (me.dancing && back) { me.dancing = false; be(a, 'mictap', a.face); if (a.motion || Math.abs(a.x - a.home.x) > 8 * S.U) a.go(a.home.x, a.home.z, 'dance'); a.eyes = null; }
      else if (!me.dancing && (idle > 8 || (!N.hasWords && idle > 3)) && next > 3.5 && S.dancers.length && S.bar && !a.motion) me.join(a);
      else if (me.dancing && S.bar && S.time - me.since > 7) { if (S.R.next() < 0.5) me.join(a); else { me.dancing = false; be(a, 'mictap', inward(a)); } }
      else if (!me.dancing && !back) { const l = S.dancers, i = l.length ? Math.floor(S.time / 3.1) % l.length : 0; a.eyes = idle > 1.5 && l.length ? S.soloist || l[i] : null; } else if (back) a.eyes = null;
    }
    me.line = N.line; me.was = sings;
    // notes float up
    me.noteT -= h; if (sings && mouth > 0.35 && me.noteT <= 0) { me.noteT = S.R.range(0.35, 0.8) / (0.7 + 0.4 * N.energy); const q = S.live(a, 'mouth'), p = S.fx.sign(`note.${S.R.int(2)}`, q.x + a.face * 20 * S.U, q.y - 10 * S.U, a.face * S.R.range(20, 90), -S.R.range(70, 120), S.R.range(1.5, 2.3), 0.35, 0.8, 34, S.tint(S.R.int(4))); p.fx = 1; }
  };
  /** he turns to them and does what they do, or something gentle */
  me.join = (a) => { me.dancing = true; me.since = S.time; me.how = 'dance'; const p = S.plan.plan, D = p && p.move && S.now.energy > 0.6 && S.R.next() < 0.6 ? p.move : '', id = D && !/worm|twerk|bumshake/.test(D) ? D : choose(S.R, Math.min(1, S.now.energy), [], { sure: S.now.measured, bum: false }); a.setMove(id, S.B0, { face: inward(a), turn: 0.6 }); a.eyes = S.soloist; };
  /** where the microphone is: in the hand, its head toward the mouth */
  me.draw = (D) => {
    const a = S.singer; if (!a || !a.on || !a.mic) return; const q = S.live(a, 'hand'), m = S.live(a, 'mouth'), dx = m.x - q.x, dy = m.y - q.y, l = Math.hypot(dx, dy), said = Number.isFinite(q.a), near = l < a.tall * 0.42 ? 1 : 0, want = said ? q.a : near && l > a.tall * 0.05 ? clamp(Math.atan2(dx, -dy), -1.25, 1.25) : -a.face * 0.25, M = me.mic;
    // the figure module says which way it points and how long it may be (47 from grip to top as painted); without it: toward the mouth
    const full = q.len > 0 ? Math.min(S.U * a.p, q.len / 47) : M.of === a.id && M.k > 0 ? M.k : S.U * a.p * 0.8; if (M.of !== a.id || !(M.k > 0)) { M.k = full; M.a = want; M.of = a.id; } M.k += (full - M.k) * 0.2; M.a = said ? want : M.a + (want - M.a) * 0.3; D.add('prop.mic', q.x, q.y, M.a + a.lean, 2, M.k); M.x = q.x; M.y = q.y;
  };
  return me;
}
