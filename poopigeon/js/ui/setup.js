// Before a run: where, and how fast. Both are as they were last time: straight to Fly is one press. (One player: see CONTRACT.md section 4.)
import { PACES, PACE_IDS, WORLDS, WORLD_IDS } from '../core/catalog.js';
import { el, btn, setText } from './dom.js';
import { howTo } from './hud.js';
const PICS = 1;      // the pictures in worlds/ (dev/worlds.mjs takes them): count up when they are taken again
export function createSetup(app) {
  const node = el(`<section class="pg-screen pg-setup"><h1 class="pf-plate big">Where to?</h1>
    <div class="pg-worlds" role="group" aria-label="Place">${WORLD_IDS.map((w) => `<button type="button" class="pf-btn" data-world="${w}"><img src="worlds/${w}.jpg?v=${PICS}" alt="" draggable="false"><b>${WORLDS[w].name}</b><small>${WORLDS[w].say}</small></button>`).join('')}</div>
    <div class="pg-paces" role="group" aria-label="Pace">${PACE_IDS.map((p) => `<button type="button" class="pf-btn" data-pace="${p}"><b>${PACES[p].name}</b><small class="pg-say">${PACES[p].say}</small><small class="pg-best" data-best="${p}"></small></button>`).join('')}</div>
    <div class="pg-lines"></div><div class="pf-row pg-foot">${btn('title', 'Back')}${btn('go', 'Fly', 'pink lg')}</div></section>`); let pace = 'regular', world = 'park';
  const on = (list, now) => { for (const b of list) { const y = (b.dataset.world || b.dataset.pace) === now; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); } };
  const paint = () => { on(node.querySelectorAll('[data-pace]'), pace); on(node.querySelectorAll('[data-world]'), world); for (const b of node.querySelectorAll('[data-best]')) { const v = app.save.best[world][b.dataset.best]; setText(b, v ? `best here ${v}` : 'not flown here yet'); } node.querySelector('.pg-lines').innerHTML = howTo().map((l) => `<p>${l}</p>`).join(''); };
  node.addEventListener('click', (e) => { const b = e.target.closest('[data-pace],[data-world]'); if (!b) return; if (b.dataset.pace) pace = b.dataset.pace; else world = b.dataset.world; paint(); });
  const turn = (list, now, d) => list[Math.max(0, Math.min(list.length - 1, list.indexOf(now) + d))];
  return { node, back: 'title', primary: 'go', repaint: paint, enter() { pace = PACES[app.save.pace] ? app.save.pace : 'regular'; world = WORLDS[app.save.world] ? app.save.world : 'park'; paint(); }, get choice() { return { mode: 'one', world, pace }; },
    /** left and right go through the places, up and down through the paces */
    key(e) { const d = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 }[e.code], q = { KeyW: -1, ArrowUp: -1, KeyS: 1, ArrowDown: 1 }[e.code]; if (!d && !q) return false; if (d) world = turn(WORLD_IDS, world, d); else pace = turn(PACE_IDS, pace, q); paint(); return true; } };
}
