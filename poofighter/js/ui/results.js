import { CAST } from '../core/catalog.js';
import { el, ART, menuOf, num } from './dom.js';

// who: whose numbers a row shows. 'burials' are counted for the one who did the burying.
const ROWS = [
  ['Direct deposits', 'deposits'], ['Headshots', 'headshots'], ['Splats landed', 'hits'], ['Squashed with a boulder', 'squashes'],
  ['Times buried alive', 'burials', true], ['Things eaten', 'eaten'], ['Loads dropped', 'loads'], ['Farts', 'farts'], ['Slips on own mess', 'slips'],
];
const DEAF = 1.1;   // seconds of ignoring "ok": people are still mashing when the match ends

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function headline({ w, l, ws, ls, target, st, cpuWon }) {
  if (ls < target * 0.2) return ls < 1 ? `${l} never even squeezed one out` : 'Flawless. Disgusting, but flawless.';
  if (ws - ls < target * 0.1) return 'Photo finish. Nobody wants the photo.';
  if (cpuWon) return pick(['Beaten by a computer. It does not even have a bum.', `${w} was only following orders`]);
  if (num(st.burials) >= 2) return `${l} is in there somewhere`;
  if (num(st.deposits) >= 3) return `${w} mistook ${l} for a toilet`;
  if (ls < target * 0.5) return `${w} wins by a landslide`;
  return pick([`${w} takes the throne`, `${w} is number one at number two`, `${l} got a proper dumping`, `${w} wins. The floor lost.`]);
}

export function createResults(app, act, sound) {
  const who = (k) => `<div class="pf-res-who pf-p${k}"><canvas width="440" height="440"></canvas><b></b><em></em></div>`;
  const node = el(`<section class="pf-screen pf-table veil pf-results">
    <div class="pf-confetti">${Array.from({ length: 16 }, (_, k) => `<i style="left:${(k * 6.4 + 2).toFixed(1)}%;animation-delay:${((k * 7) % 16) * 0.19}s"></i>`).join('')}</div>
    <h1 class="pf-plate big"></h1>
    <div class="pf-res-body">${who(0)}
      <div class="pf-slab pf-res-table"><table><thead><tr><th class="pf-p0"></th><td></td><th class="pf-p1"></th></tr></thead><tbody></tbody></table></div>${who(1)}</div>
    <nav class="pf-row pf-endrow">
      <button tabindex="-1" class="pf-btn lg pink" data-act="rematch">Rematch</button>
      <button tabindex="-1" class="pf-btn" data-act="change">Change fighters</button>
      <button tabindex="-1" class="pf-btn" data-act="leave">Title</button></nav></section>`);
  const head = node.querySelector('h1'), ths = node.querySelectorAll('th'), tbody = node.querySelector('tbody');
  const whos = [...node.querySelectorAll('.pf-res-who')], menu = menuOf(node, act);
  let open = 0;

  return {
    node,
    enter() {
      open = 0;
      menu.reset();
      const s = app.game.state || {}, P = s.players || [], S = s.stats || [];
      const score = [0, 1].map((i) => Math.floor(num(P[i] && P[i].score) + 1e-6));
      const win = s.winner === 0 || s.winner === 1 ? s.winner : score[1] > score[0] ? 1 : 0;
      const chars = [0, 1].map((i) => (P[i] && P[i].char) || CAST.find((c) => c.id === app.store.state.picks[i]) || CAST[i]);
      const names = chars.map((c, i) => (chars[0].id === chars[1].id ? `${c.name} ${i + 1}` : c.name));
      const lose = 1 - win;
      head.textContent = headline({ w: names[win], l: names[lose], ws: score[win], ls: score[lose], target: num(s.target, 100),
        st: S[win] || {}, cpuWon: !!(P[win] && P[win].cpu) });
      whos.forEach((n, i) => {
        const won = i === win;
        n.classList.toggle('is-winner', won); n.classList.toggle('is-loser', !won);
        ART.portrait(n.querySelector('canvas'), chars[i].id, { pose: won ? 'win' : 'lose', facing: i ? -1 : 1, bg: true });
        n.querySelector('b').textContent = names[i];
        n.querySelector('em').textContent = won ? 'wins' : 'needs a bath';
      });
      ths.forEach((n, i) => { n.textContent = score[i]; });
      tbody.innerHTML = ROWS.map(([label, key, flip]) => {
        const v = [0, 1].map((i) => Math.round(num(S[flip ? 1 - i : i] && S[flip ? 1 - i : i][key])));
        return `<tr><td class="${v[0] > v[1] ? 'is-more' : ''}">${v[0]}</td><th>${label}</th><td class="${v[1] > v[0] ? 'is-more' : ''}">${v[1]}</td></tr>`;
      }).join('');
    },
    update(dt) { open += dt; },
    input(e) {
      if (open < DEAF) return;
      if (e.ok) { menu.pick(); return; }
      if (e.pause) { act('leave'); return; }
      if (e.left || e.up) { menu.move(-1); sound('tick'); }
      if (e.right || e.down) { menu.move(1); sound('tick'); }
    },
  };
}
