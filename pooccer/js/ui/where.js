// Where to play: every place of core/arenas.js with a small map, and "Surprise me". Opened from the setup, and back there as soon as one is chosen.
import { ARENAS, ARENA_IDS, FLOORS } from '../core/arenas.js';
import { PITCH as P, TEAMS } from '../core/catalog.js';
import { el, btn, setOn } from './dom.js';
let n = 0;
/** a small map of a place, drawn from what the match runs into */
export function mapOf(id) {
  const A = ARENAS[id], L = P.L, W = P.W, k = 'pcm' + ++n, rgb = (c) => `rgb(${c.map((v) => v | 0).join()})`, box = `<rect width="${L}" height="${W}" rx="${P.corner}"`, team = TEAMS.map((t) => rgb(t.color));
  const [floor, solid] = A ? A.look.map : ['#a487c8', '#fff'], side = A ? A.look.side : [[120, 84, 160], [120, 84, 160]], bowl = (x, c) => `<ellipse cx="${x}" cy="${W / 2}" rx="62" ry="${P.mouth + 8}" fill="#fffaf0" stroke="${c}" stroke-width="26"/>`;
  const pills = (l, c, w = 0) => l.map((s) => `<path d="M${s.a}L${s.b[0] + 0.01} ${s.b[1]}" stroke="${c}" stroke-width="${2 * s.r + w}" stroke-linecap="round"/>`).join('');
  const inside = A ? `<path d="M${L / 2} 0V${W}" stroke="#fffaf0" stroke-width="9" opacity=".8"/>${A.patches.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${p.r}" fill="#62a8d4"/>`).join('')}${A.launch ? [-1, 1].map((s) => `<path d="M${L / 2 + s * 30} ${W / 2 - 110}l${s * 70} 110l${-s * 70} 110M${L / 2 + s * 110} ${W / 2 - 110}l${s * 70} 110l${-s * 70} 110" stroke="#f0a020" stroke-width="34" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('') : ''}${pills(A.solids, 'rgba(50,20,50,.35)', 24)}${pills(A.solids, solid)}<circle cx="${A.balls[0][0]}" cy="${A.balls[0][1]}" r="34" fill="#6b3d1c"/>` : `<text x="${L / 2}" y="${W / 2 + 190}" text-anchor="middle" font-size="560" font-weight="900" fill="#fffaf0">?</text>`;
  return `<svg class="pc-map" viewBox="-90 -40 ${L + 180} ${W + 80}" aria-hidden="true"><defs><clipPath id="${k}">${box}/></clipPath></defs>${bowl(-8, team[0])}${bowl(L + 8, team[1])}<g clip-path="url(#${k})">${box} fill="${floor}"/>${inside}</g><path d="M${L / 2} -14H${P.corner}A${P.corner + 14} ${P.corner + 14} 0 0 0 -14 ${P.corner}V${W / 2 - P.mouth}M-14 ${W / 2 + P.mouth}V${W - P.corner}A${P.corner + 14} ${P.corner + 14} 0 0 0 ${P.corner} ${W + 14}H${L / 2}" fill="none" stroke="${rgb(side[0])}" stroke-width="36"/><path d="M${L / 2} -14H${L - P.corner}A${P.corner + 14} ${P.corner + 14} 0 0 1 ${L + 14} ${P.corner}V${W / 2 - P.mouth}M${L + 14} ${W / 2 + P.mouth}V${W - P.corner}A${P.corner + 14} ${P.corner + 14} 0 0 1 ${L - P.corner} ${W + 14}H${L / 2}" fill="none" stroke="${rgb(side[1])}" stroke-width="36"/></svg>`;
}
export const placeName = (id) => (ARENAS[id] ? ARENAS[id].name : 'Surprise me');
/** setup: { place } */
export function createWhere(app, setup) {
  const card = (id) => { const A = ARENAS[id], F = A && FLOORS[A.floor]; return `<button type="button" class="pf-btn pc-place" data-place="${id}">${mapOf(id)}<b>${placeName(id)}</b><small>${A ? A.say : 'Another place every match'}</small><small class="pc-floor">${A ? `${F.name}: ${F.say}` : ''}</small></button>`; };
  const node = el(`<section class="pc-screen pc-where"><h1 class="pf-plate big">Where?</h1><div class="pc-places">${['random', ...ARENA_IDS].map(card).join('')}</div><div class="pf-row pc-foot">${btn('placed', 'Back')}</div></section>`), all = [...node.querySelectorAll('[data-place]')];
  // the one that is chosen is also what Enter, Start and the controller's mark begin with
  const paint = () => { for (const b of all) { const on = b.dataset.place === setup.place; setOn(b, 'on', on); setOn(b, 'yel', on); b.setAttribute('aria-pressed', on); if (on) b.dataset.act = 'place'; else delete b.dataset.act; } };
  node.addEventListener('click', (e) => { const b = e.target.closest('[data-place]'); if (!b) return; setup.place = b.dataset.place; paint(); }, true);      // before the screen's own listener, which then sees data-act=place on it and goes back
  return { node, primary: 'place', back: 'placed', enter: paint };
}
