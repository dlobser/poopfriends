// The HUD. In the strip above the pitch: the score, the clock, and between them the ball with what it is worth right now; pause; for each person a small meter near the edge with
// the boost that is left and whether the ram is ready (one person with thumbs has both on the buttons themselves: touch.js). Over the pitch: the count, "Goal!", "Next goal
// wins", "Time!", and before the first kick-off a line that says what to press. (The small words, Saved! and +1, are the picture's: js/render/words.js.)
// The DOM is only touched when something changes (HEAT). facts: what the result screen tells about, gathered from the events.
import { LAY, VIEW, KART, KEYS, PAD_CAPS, DOES, RULE, TEAMS, pointsOf } from '../core/catalog.js';
import { TALLY } from '../audio/score.js';
import { el, setText, setHidden, setOn, ICON, cap, coarse } from './dom.js';
import { friendName } from './art.js';

/** what person n (of count) plays with, in words and key caps: [name, how to steer, [boost, ram, handbrake]] */
export function howTo(app, n, count) {
  const d = app.input ? app.input.of(n, count) : { kind: 'keys', sets: [0, 1] }; if (d.kind === 'pad') return [`controller ${d.pad + 1}`, 'the stick', PAD_CAPS]; if (d.kind === 'touch') return ['your thumbs', 'left thumb', ['Boost', 'Ram', 'Slide']]; if (d.kind === 'none') return ['nothing yet', 'plug in a controller', []];
  const K = KEYS[d.sets[0]]; return [d.sets.length > 1 ? 'the keyboard' : d.sets[0] ? 'arrow keys' : 'W A S D', d.sets.length > 1 ? `${KEYS[0].move}, or ${KEYS[1].move}` : K.move, K.caps];
}
export const says = (h) => `<span>drive: ${h[1]}</span>` + h[2].map((c, i) => `<span>${DOES[i]}: ${cap(c)}</span>`).join('');
const clockOf = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
/** a kart is 80 units long and, let us say, 1.6 m: units a second -> km/h */
export const kmh = (v) => Math.round(v / 50 * 3.6);
export function createHud(app, act) {
  const meter = (i) => `<div class="pc-meter" data-m="${i}" hidden><b></b><i class="pc-fuel"><u></u></i><em>Ram</em></div>`;
  const node = el(`<div class="pc-hud" hidden><div class="pc-score"><strong class="pc-num is-p0">0</strong><div class="pc-mid"><span class="pc-worth"><b>1</b></span><span class="pc-clock">3:00</span></div><strong class="pc-num is-p1">0</strong></div>${[0, 1, 2, 3].map(meter).join('')}<button type="button" tabindex="-1" class="pf-btn icon pc-pausebtn" data-act="pause" aria-label="Pause">${ICON.pause}</button><div class="pc-call" hidden><strong></strong><span></span></div><div class="pc-hands pf-slab" hidden></div></div>`);
  const q = (s) => node.querySelector(s), board = q('.pc-score'), nums = [...node.querySelectorAll('.pc-num')], clock = q('.pc-clock'), worth = q('.pc-worth'), pause = q('.pc-pausebtn'), hands = q('.pc-hands'), call = q('.pc-call'), big = call.firstElementChild, sub = call.lastElementChild;
  const meters = [...node.querySelectorAll('.pc-meter')].map((n) => ({ n, tag: n.querySelector('b'), fill: n.querySelector('u'), ram: n.querySelector('em'), fuel: -1 })); let game = null, showing = false, key = '', callT = 0, last = null, facts = null, was = null; pause.addEventListener('click', () => act('pause'));
  const at = (n, x, y) => { n.style.left = `calc(var(--s) * ${x.toFixed(1)})`; n.style.top = `calc(var(--s) * ${y.toFixed(1)})`; }, again = (n, c) => { n.classList.remove(c); void n.offsetWidth; n.classList.add(c); };
  function paint() { if (!game || !showing) return; const P = game.people, h = P.map((_, n) => howTo(app, n, P.length)), k = JSON.stringify(h); if (k === key) return; key = k; hands.innerHTML = h.map((q, n) => `<div class="is-p${P[n] & 1}">${P.length > 1 ? `<b>Player ${n + 1}</b>` : `<b>You are ${TEAMS[P[n] & 1].name}</b>`}${says(q)}</div>`).join(''); }
  const show = (v) => { showing = v && game.people.length > 0; key = ''; setHidden(hands, !showing); paint(); };
  /** a big word for `secs`; team colours it */
  function say(text, under = '', secs = 1, team = -1) { setText(big, text); setText(sub, under); setHidden(sub, !under); call.dataset.t = team; callT = secs; setHidden(call, false); again(call, 'is-new'); }
  const who = (k) => { const g = game, p = g.people.indexOf(k); return p >= 0 ? (g.people.length > 1 ? `Player ${p + 1}` : 'you') : friendName(g.friends[k]); };
  const ON = {
    kickoff: (e, m) => say(String(Math.ceil(m.t - 1e-6)), e.golden ? 'Next goal wins' : '', 0.8), count: (e, m) => say(String(e.n), m.golden ? 'Next goal wins' : '', 0.8), go: () => say('Go!', '', 0.6), whistle: () => say('Time!', '', 3),
    goal(e) { const w = who(e.by); say(e.own ? 'Own goal!' : 'Goal!', e.by < 0 ? '' : e.own ? `${w === 'you' ? 'That was you' : 'Thank you, ' + w}. ${e.pts} for ${TEAMS[e.team].name}` : `${w === 'you' ? 'You' : w}, ${e.pts} point${e.pts > 1 ? 's' : ''}`, 1.9, e.team); if (!facts.goal || e.pts > facts.goal.pts || (e.pts === facts.goal.pts && !e.own && facts.goal.own)) facts.goal = { pts: e.pts, k: e.by, own: e.own }; },
    hit(e) { if (!facts.hit || e.v > facts.hit.v) facts.hit = { v: e.v, k: e.k }; },
  };
  return {
    node, hands: paint, get facts() { return facts; }, say,
    place() {
      const up = LAY.upright; at(board, VIEW.w / 2 - (up ? 42 : 0), LAY.top / 2); at(pause, VIEW.w - (up ? 58 : 52), LAY.top / 2); const H = VIEW.h - LAY.top - LAY.foot; at(hands, VIEW.w / 2, up ? LAY.top + H * 0.645 : VIEW.h * 0.84); at(call, VIEW.w / 2, LAY.top + H * (up ? 0.41 : 0.27));
      if (!game) return; const P = game.people, sides = [P.filter((s) => !(s & 1)), P.filter((s) => s & 1)]; meters.forEach((M, n) => { const s = P[n]; if (s == null) return; const t = s & 1, j = sides[t].indexOf(s); if (up) at(M.n, n % 2 ? VIEW.w - 150 : 150, VIEW.h - 40 - 56 * (n >> 1)); else at(M.n, t ? VIEW.w - 104 - 115 - (sides[1].length - 1 - j) * 238 : 22 + 115 + j * 238, LAY.top / 2); });
    },
    setGame(g) {
      if (!g || g === game) return; game = g; last = null; facts = { goal: null, hit: null }; callT = 0; was = null; setHidden(call, true); setText(nums[0], '0'); setText(nums[1], '0'); const t = (app.save.seen.hands | 0) + 1; if (t <= 5) { app.save.seen.hands = t; app.saveNow(); } show(app.save.keys !== false && (t <= 5 || g.people.length > 1));
      meters.forEach((M, n) => { const s = g.people[n]; setHidden(M.n, s == null); if (s == null) return; M.n.classList.toggle('is-p1', !!(s & 1)); setText(M.tag, g.people.length > 1 ? 'P' + (n + 1) : 'You'); M.fuel = -1; }); this.place();
    },
    handle(evs, m) {
      if (!game || !m) return; for (const e of evs) if (ON[e.type]) ON[e.type](e, m); if (callT > 0 && (callT -= 1 / 60) <= 0) setHidden(call, true);
      // the points of a goal are counted onto the board one by one, in time with the sound
      for (const e of evs) if (e.type === 'goal') last = e; if (last && m.phase !== 'goal') last = null; for (const t of [0, 1]) { let v = m.score[t]; if (last && last.team === t) { const done = Math.floor((RULE.goal - m.t + 0.14 - TALLY.from) / TALLY.every) + 1; v -= last.pts - Math.min(last.pts, Math.max(0, done)); } if (nums[t]._t !== String(v)) { setText(nums[t], String(v)); if (v) again(nums[t], 'is-new'); } }
      setText(clock, m.golden ? 'Next goal wins' : clockOf(Math.ceil(m.clock))); setOn(clock, 'is-last', m.golden || m.clock <= 10); const p = last ? last.pts : pointsOf(m.ball.s); if (p !== was) { setText(worth.firstElementChild, '+' + p); worth.style.setProperty('--w', (0.76 + 0.05 * p).toFixed(2)); if (was != null && p > was) again(worth, 'is-new'); setOn(worth, 'is-big', p > 3); was = p; }
      const thumbs = coarse() && game.people.length === 1; game.people.forEach((s, n) => { const M = meters[n], k = m.karts[s]; setHidden(M.n, thumbs); if (thumbs) return; const f = Math.round(k.boost / 4) * 4; if (f !== M.fuel) { M.fuel = f; M.fill.style.transform = `scaleX(${f / 100})`; } setOn(M.fill, 'is-low', k.boost < KART.boost.least + 5); setOn(M.ram, 'is-ready', k.ramWait <= 0); setOn(M.n, 'is-on', k.boosting); });
      if (showing && m.stats.play > 2.5) show(false);
    },
  };
}
