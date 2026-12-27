// What to say to somebody who has never played, at the moment it matters: a few words, one thing at a time. Each is said the first time or two it
// matters, ever (app.save.seen). With two players "walk", "let go" and "help them up" go to the one it is about, on their own side.
import { num } from './dom.js';

const TIMES = { walk: 2, full: 3, down: 2, trail: 1, corn: 1, level: 1, floor: 1, soak: 1, boss: 9, 'boss.plunger': 2, 'boss.sponge': 2, 'boss.washer': 2, 'boss.vacuum': 2 }, HOLD = 5, GAP = 2;

/** words: { [lesson]: (p) => html } */
export function createLessons(app, words) {
  let mine = [null, null], all = null, two = false, walked = [0, 0], look = 0, rest = 0, said = new Set(), wave = -1, lastFloor = 0;
  const seen = () => (app.save && app.save.seen) || {}, may = (k) => num(seen()[k]) < TIMES[k] && !said.has(k);
  const learnt = (k) => { said.add(k); if (!app.save) return; (app.save.seen ||= {})[k] = num(app.save.seen[k]) + 1; if (app.saveNow) app.saveNow(); };
  const start = (k, p) => ({ k, p, t: 0, html: words[k](p) });

  /** the one thing there is to say about player p */
  function own(p, r, dt) {
    const P = r.players[p], ph = r.state.phase, now = mine[p]; if (!P) return null; if (P.moving && ph === 'wave') walked[p] += dt;
    if (now) {
      now.t += dt; const k = now.k, over = k === 'walk' ? walked[p] > 1.2 || now.t > 14 : k === 'full' ? num(P.gut) < 1 || P.down : !(r.players[1 - p] || {}).down || P.down; if (!over) return now; mine[p] = null; rest = GAP;
    }
    if (ph !== 'wave' && ph !== 'intro') return null; const o = r.players[1 - p];
    if (two && o && o.down && !P.down && num(seen().down) < TIMES.down * 2 && !said.has('down' + num(r.wave) + p)) { said.add('down' + num(r.wave) + p); learnt('down'); said.delete('down'); return (mine[p] = start('down', p)); }
    if (num(P.gut) >= 1 && !P.down && ph === 'wave' && num(seen().full) < TIMES.full && !said.has('full' + p)) { said.add('full' + p); learnt('full'); return (mine[p] = start('full', p)); }
    if (ph === 'wave' && num(r.wave) < 1 && walked[p] < 0.6 && !said.has('walk' + p) && (two || num(seen().walk) < TIMES.walk)) { said.add('walk' + p); learnt('walk'); return (mine[p] = start('walk', p)); }
    return null;
  }
  function shared(r, dt) {
    if (all) { all.t += dt; if (all.t < HOLD && r.state.phase === 'wave') return all; all = null; rest = GAP; } if (r.state.phase !== 'wave' || (rest -= dt) > 0) return null;
    const st = r.state, say = (k) => { learnt(k); return (all = start(k, 0)); };
    if (st.boss) { const k = 'boss.' + st.boss.type; if (words[k] && may(k)) return say(k); return null; }
    if (walked[0] > 2 && may('trail')) return say('trail');
    if (num(r.dropN) > 0 && num(r.time) > 6 && may('corn')) return say('corn');
    if (num(st.banked) > 0 && may('level')) return say('level');
    if ((look -= dt) < 0) { look = 0.5; const c = r.mess ? num(r.mess.covered) : 0; if (may('soak')) for (let i = 0; i < num(r.enemyN); i++) { const e = r.enemies[i]; if (e && (e.type === 'sponge' || e.type === 'mop')) return say('soak'); } if (c > 0.2 && lastFloor <= 0.2 && may('floor')) { lastFloor = c; return say('floor'); } }
    return null;
  }
  return {
    begin(isTwo) { two = isTwo; mine = [null, null]; all = null; walked = [0, 0]; said = new Set(); rest = 1; look = 0; lastFloor = 0; wave = -1; },
    /** -> [player 1's, player 2's, everybody's]: { k, html } or null; never everybody's while somebody has their own */
    lines(r, dt) { if (wave !== r.wave) { wave = r.wave; } const a = own(0, r, dt), b = two ? own(1, r, dt) : null; return [a, b, a || b ? null : shared(r, dt)]; },
  };
}
