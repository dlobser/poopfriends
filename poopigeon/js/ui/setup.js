// Before a run: how fast. It is as it was last time: straight to Fly is one press. (One player: see CONTRACT.md section 4.)
import { PACES, PACE_IDS } from '../core/catalog.js';
import { el, btn, setText } from './dom.js';
import { howTo } from './hud.js';
export function createSetup(app) {
  const node = el(`<section class="pg-screen pg-setup"><h1 class="pf-plate big">Six assignments</h1><div class="pg-paces" role="group" aria-label="Pace">${PACE_IDS.map((p) => `<button type="button" class="pf-btn" data-pace="${p}"><b>${PACES[p].name}</b><small>${PACES[p].say}</small><small class="pg-best" data-best="${p}"></small></button>`).join('')}</div><div class="pg-lines pf-slab"></div><div class="pf-row pg-foot">${btn('title', 'Back')}${btn('go', 'Fly', 'pink lg')}</div></section>`); let pace = 'regular';
  const paint = () => { for (const b of node.querySelectorAll('[data-pace]')) { const on = b.dataset.pace === pace; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } for (const b of node.querySelectorAll('[data-best]')) { const v = app.save.best[b.dataset.best]; setText(b, v ? `best ${v}` : 'not flown yet'); } node.querySelector('.pg-lines').innerHTML = howTo().map((l) => `<p>${l}</p>`).join(''); };
  node.addEventListener('click', (e) => { const b = e.target.closest('[data-pace]'); if (b) { pace = b.dataset.pace; paint(); } });
  return { node, back: 'title', primary: 'go', repaint: paint, enter() { pace = PACES[app.save.pace] ? app.save.pace : 'regular'; paint(); }, get choice() { return { mode: 'one', pace }; }, key(e) { const d = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 }[e.code]; if (!d) return false; pace = PACE_IDS[Math.max(0, Math.min(2, PACE_IDS.indexOf(pace) + d))]; paint(); return true; } };
}
