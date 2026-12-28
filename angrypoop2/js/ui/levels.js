// The map: four places, a pipe through each, a toilet seat per level with the rolls earned on it.
import { THEMES, THEME_IDS } from '../core/catalog.js';
import { el, btn, rgb, esc, num, fmt, ICON } from './dom.js';
import { picTag, fillPics } from './art.js';

export const recordOf = (app, i) => { const L = app.levels && app.levels[i]; return (L && app.save && app.save.levels && app.save.levels[L.id || `level-${i}`]) || null; };
export const isCleared = (app, i) => { const r = recordOf(app, i); return !!r && (r.cleared === true || num(r.stars) > 0); };
export const isOpen = (app, i) => i === 0 || !!(app.params && app.params.has('unlock')) || !!(app.save && app.save.cheat && app.save.cheat.unlock) || isCleared(app, i - 1) || isCleared(app, i);
/** The first level that is open and not cleared, or the last one. */
export function nextUp(app) { const n = (app.levels || []).length; for (let i = 0; i < n; i++) if (isOpen(app, i) && !isCleared(app, i)) return i; return Math.max(0, n - 1); }
export const rolls = (k) => `<span class="ap-rolls">${[0, 1, 2].map((j) => picTag('star', j < k ? 'is-got' : '')).join('')}</span>`;

const W = 764, H = 268;       // the room inside a panel, sheet units
export function createLevels(app, act) {
  const node = el(`<section class="ap-screen ap-map"><header>${btn('title', ICON.left, 'round', 'aria-label="Back"')}<h1>Pick a toilet</h1><p class="ap-total"></p></header><div class="ap-places"></div></section>`);
  const places = node.querySelector('.ap-places');
  node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-level]');
    if (!b) return;
    if (b.classList.contains('is-locked')) { b.animate && b.animate([0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), 280); return; }
    act('level', +b.dataset.level);
  });
  return {
    node, back: 'title',
    primary() { act('level', nextUp(app)); },
    enter() {
      const L = app.levels || [], next = nextUp(app), by = Object.fromEntries(THEME_IDS.map((t) => [t, []]));
      L.forEach((l, i) => (by[l.theme] || by[THEME_IDS[0]]).push(i));
      let got = 0;
      places.textContent = '';
      for (const t of THEME_IDS) {
        const T = THEMES[t], list = by[t], rows = list.length > 6 ? 2 : 1, per = Math.ceil(list.length / rows) || 1;
        const at = list.map((_, k) => {
          const r = Math.floor(k / per), c = r % 2 ? per - 1 - (k % per) : k % per;
          return [W * (c + 0.5) / per, rows === 1 ? 92 + (k % 2 ? 26 : -6) : 62 + r * 132 + (c % 2 ? 8 : -4)];
        });
        const path = at.map(([x, y], k) => { if (!k) return `M${x} ${y}`; const [px, py] = at[k - 1]; return Math.abs(px - x) < 5 ? `L${x} ${y}` : `C${(px + x) / 2} ${py} ${(px + x) / 2} ${y} ${x} ${y}`; }).join('');
        const best = list.reduce((s, i) => s + num((recordOf(app, i) || {}).stars), 0), shut = list.length > 0 && !isOpen(app, list[0]);
        got += best;
        places.append(el(`<article class="ap-place ${shut ? 'is-shut' : ''}" style="--s0:${rgb(T.sky[0])};--s1:${rgb(T.sky[1])};--dirt:${rgb(T.dirt)};--crust:${rgb(T.crust)}">
          <h2>${esc(T.name)}</h2><b class="ap-place-n">${picTag('star', 'is-got')}${best}/${list.length * 3}</b>
          <svg class="ap-pipe" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" stroke="rgba(30,14,30,.35)" stroke-width="30" transform="translate(0 7)"/><path d="${path}" stroke="#efe6d6" stroke-width="26"/><path d="${path}" stroke="#c9b999" stroke-width="7" transform="translate(0 8)"/></svg>
          ${list.map((i, k) => {
            const open = isOpen(app, i), rec = recordOf(app, i) || {}, l = L[i];
            return `<button type="button" class="ap-node ${open ? '' : 'is-locked'} ${i === next && open ? 'is-next' : ''} ${isCleared(app, i) ? 'is-done' : ''}" data-level="${i}" style="left:${(at[k][0] / W * 100).toFixed(2)}%;--y:${(at[k][1] + 28).toFixed(0)}" aria-label="${esc(`Level ${i + 1}: ${l.name || ''}${open ? '' : ', locked'}`)}"><b>${open ? i + 1 : ICON.lock}</b>${rolls(num(rec.stars))}${rows === 1 ? `<em style="width:calc(var(--u) * ${Math.min(190, W / per - 4).toFixed(0)});margin-left:calc(var(--u) * ${(-Math.min(190, W / per - 4) / 2).toFixed(0)})">${esc(l.name || '')}</em>` : ''}</button>`;
          }).join('')}
          ${list.length ? '' : '<p class="ap-soon">The plumber has not been yet.</p>'}</article>`));
      }
      node.querySelector('.ap-total').innerHTML = `${picTag('star', 'is-got')}<b>${got}</b> of ${L.length * 3} rolls`;
      fillPics(node);
      const total = L.reduce((s, _, i) => s + num((recordOf(app, i) || {}).best), 0);
      node.querySelector('h1').textContent = total ? 'Pick a toilet' : app.view.upright ? 'Start small' : 'Start with a small one';
      node.querySelector('.ap-total').title = total ? `Total score ${fmt(total)}` : '';
    },
  };
}
