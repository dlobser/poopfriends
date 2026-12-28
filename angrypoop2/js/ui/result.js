// How it went. Solo: the rolls, the score, the next level. Two players: who won.
import { ANIMALS, SCORE } from '../core/catalog.js';
import { el, btn, any, num, fmt, esc, setText } from './dom.js';
import { setPic, picTag, fillPics, RUBBLE } from './art.js';

const WON = [['Relieved', 'It went in. That is all anyone asks.'], ['Good aim', 'One roll. Fold it, do not scrunch.'], ['Beautiful plops', 'Two rolls. That is nearly hygiene.'], ['Flushed with pride', 'Three rolls! Frame them.']];
const LOST = [['Missed the bowl', 'We have all been there. Usually at night.'], ['So close', 'The carpet will never be the same.'], ['Out of poo', 'Eat something and try again.']];
const LOSER = ['Better luck next flush.', 'You will need a bath.', 'Technically, a participant.', 'Smells like second place.'];

export function createResult(app) {
  const node = el('<section class="ap-screen ap-shade ap-result"></section>');
  let timers = [], hasNext = false;
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  function count(n, to, ms) {
    const t0 = performance.now();
    const id = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); setText(n, fmt(to * (1 - (1 - k) ** 3))); if (k >= 1) clearInterval(id); }, 33);
    timers.push(id);
  }
  /** What happened, in small tiles: only what the level had to offer. */
  function counts(d, won) {
    const st = d.state || {}, y = d.tally || {}, t = st.things || {}, W = (Array.isArray(st.wreck) ? st.wreck : []).filter((w) => w && w.total > 0), out = [], tile = (pic, n, what, cls = '') => out.push(`<span class="${cls}">${pic}<b>${n}</b><small>${what}</small></span>`);
    const first = ((d.level && d.level.things) || [])[0];
    if (num(t.total)) tile(picTag('thing.' + ((first && first.id) || 'phone')), `${num(t.sunk)}/${num(t.total)}`, 'things sunk');
    if (W.length) { const n = W.filter((w) => w.done).length; tile(`<i class="ap-pic ap-rubble">${RUBBLE}</i>`, `${n}/${W.length}`, W.length > 1 ? 'buildings flattened' : 'building flattened'); }
    if (num(y.chain)) tile('', `x${1 + num(y.chain)}`, 'best chain');
    if (won && num(y.spare)) tile(picTag('face.' + (((st.queue || [])[0] || [])[0] || ((d.level || {}).queue || []).slice(-1)[0] || 'rabbit')), num(y.spare), num(y.spare) > 1 ? 'shooters spare' : 'shooter spare');
    if (y.sweep) tile('', 'Clean sweep!', `everything went in: +${fmt(SCORE.cleanSweep)}`, 'is-sweep');
    return out.length ? `<div class="ap-counts">${out.join('')}</div>` : '';
  }
  function solo(d) {
    const st = d.state || {}, won = d.won != null ? !!d.won : st.phase === 'won', stars = won ? Math.max(0, Math.min(3, num(d.stars))) : 0, score = num((d.score || [])[0]);
    const [title, line] = won ? WON[stars] : any(LOST), L = d.level || {}, goals = Array.isArray(L.rolls) ? L.rolls : [], t = st.toilets || {};
    const need = won ? goals.find((r) => r > score) : null;
    hasNext = won && !!d.hasNext;
    node.innerHTML = `<div class="ap-box ap-wide"><h1>${title}!</h1><p class="ap-line">${line}</p>
      ${won ? `<div class="ap-bigrolls">${[0, 1, 2].map(() => `<span>${picTag('star')}</span>`).join('')}</div>` : `<div class="ap-bowls">${Array.from({ length: Math.min(8, num(t.total)) }, (_, k) => `<span class="${k < num(t.used) ? 'is-used' : ''}">${picTag('toilet')}</span>`).join('')}</div><p class="ap-line">${num(t.used)} of ${num(t.total)} toilets filled</p>`}
      <div class="ap-tally"><b>0</b>${d.isBest && score > 0 ? '<em>New best!</em>' : `<small>Best ${fmt(Math.max(num(d.best), num(st.best), score))}</small>`}</div>
      ${counts(d, won)}
      <p class="ap-line ap-need">${need ? `${fmt(need - score)} more for the next roll.` : won && stars === 3 && !d.hasNext && d.index >= 0 ? 'That was the last toilet. You may now wash your hands.' : ''}</p>
      <div class="ap-row">${btn('levels', 'Levels', 'ghost')}${btn('retry', won ? 'Again' : 'Try again', won ? '' : 'pink')}${hasNext ? btn('next', 'Next level', 'pink') : ''}</div></div>`;
    fillPics(node);
    count(node.querySelector('.ap-tally b'), score, 900);
    [...node.querySelectorAll('.ap-bigrolls span')].forEach((s, k) => { if (k < stars) later(() => s.classList.add('is-got'), 350 + k * 330); });
  }
  function duo(d) {
    const st = d.state || {}, w = d.winner === 0 || d.winner === 1 ? d.winner : -1, wars = d.mode === 'wars', P = d.players || (app.play && app.play.players) || [];
    const name = (i) => esc((P[i] && P[i].name) || `Player ${i + 1}`), cpu = !!(P[1] && P[1].cpu > 0), sc = wars ? st.rounds || [0, 0] : d.score || [0, 0];
    hasNext = !wars && !!d.hasNext;
    const title = w < 0 ? 'A stinking draw!' : cpu ? (w === 0 ? 'You win!' : 'The computer wins!') : `${name(w)} wins!`;
    const line = w < 0 ? 'Nobody wins. Everybody smells.' : cpu ? (w === 0 ? 'It is only a machine, but it knows shame.' : 'It does not even have a bottom.') : wars ? 'The other one needs a towel.' : Math.abs(sc[0] - sc[1]) <= 0.12 * Math.max(sc[0], sc[1]) ? 'By a whisker. A horrible whisker.' : 'It was not close. It was not clean either.';
    const who = (i) => `<div class="ap-end ap-p${i} ${w === i ? 'is-winner' : w < 0 ? '' : 'is-loser'}"><i class="ap-pic" data-pic="face.${P[i] && ANIMALS[P[i].animal] ? P[i].animal : i ? 'penguin' : 'rabbit'}"></i><b>${name(i)}</b><strong>${wars ? `${num(sc[i])} ${num(sc[i]) === 1 ? 'round' : 'rounds'}` : fmt(sc[i])}</strong><small>${w < 0 || w === i ? (w === i ? any(['Champion of the bowl.', 'Undisputed. Unwashed.', 'Never been prouder.']) : '') : any(LOSER)}</small></div>`;
    node.innerHTML = `<div class="ap-box ap-wide"><h1 class="${w >= 0 ? 'ap-p' + w : ''}">${title}</h1><p class="ap-line">${line}</p><div class="ap-ends">${who(0)}${who(1)}</div>
      <div class="ap-row">${btn('title', 'Leave', 'ghost')}${btn('setup', 'Change players', 'ghost')}${btn('retry', 'Rematch', 'pink')}${hasNext ? btn('next', 'Next level', 'teal') : ''}</div></div>`;
    fillPics(node);
  }
  return {
    node, back: 'levels',
    get primary() { return hasNext && node.querySelector('.ap-tally') ? 'next' : 'retry'; },
    enter(data) {
      this.leave();
      const d = data || app.result || {};
      if ((d.mode || 'solo') === 'solo') solo(d); else duo(d);
    },
    leave() { timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); timers = []; },
  };
}
