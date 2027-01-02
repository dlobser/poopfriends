// The two screens of 1 v 1 (CONTRACT.md section 20): who plays, with what, where and for how long; and who won.
import { FRIENDS } from '../core/catalog.js';
import { TO, MINUTES, WHO } from '../duel/rules.js';
import { el, btn, num, clamp, esc, clock, safely, phone, ICON } from './dom.js';
import { friend, splat } from './screens.js';
const HARD = ['Gentle', 'Fair', 'Mean'], pads = () => (window.pfPad ? window.pfPad.connected : 0);

/** who holds what. Two controllers: one each. One: the keyboard and the mouse, and the controller. → [d, d] with d 'keys' | 'any' | 'bot' | the controller's number, or null when two cannot play */
export function devices(s) { if (s.two === false) return ['any', 'bot']; const n = pads(); if (n >= 2) return s.swap ? [1, 0] : [0, 1]; if (n === 1 && !phone) return s.swap ? [0, 'keys'] : ['keys', 0]; return null; }
const NAME = (d) => (d === 'keys' ? 'Keyboard and mouse' : d === 'any' ? 'You' : d === 'bot' ? 'Computer' : Number.isInteger(d) ? (pads() > 1 ? `Controller ${d + 1}` : 'Controller') : 'Nobody yet');
/** what was chosen last time, made whole */
export function chosen(app) { const s = app.save.duel && typeof app.save.duel === 'object' ? app.save.duel : (app.save.duel = {}); const ok = (v, list, d) => (list.includes(v) ? v : d); s.two = s.two !== false; s.swap = !!s.swap; s.who = [ok(s.who && s.who[0], WHO, 'rabbit'), ok(s.who && s.who[1], WHO, 'goose')]; const A = app.arenas; if (A.length) s.arena = ok(s.arena, A.map((a) => a.id), A[0].id); s.to = ok(s.to, TO, 10); s.minutes = ok(s.minutes, MINUTES, 5); s.level = ok(s.level, [1, 2, 3], 2); return s; }

export function createDuelSetup(app) {
  const ARENAS = app.arenas;
  const seg = (k, name, list) => `<div class="pf-field"><span class="pf-label">${name}</span><div class="pf-seg" role="group" aria-label="${name}">${list.map(([v, t]) => `<button type="button" class="pf-btn sm" data-set="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`, arrow = (i, d) => `<button type="button" class="pf-btn icon" data-who="${i}" data-d="${d}" aria-label="${d < 0 ? 'The friend before' : 'The next friend'}">${d < 0 ? ICON.left : ICON.right}</button>`;
  const card = (i) => `<div class="pf-slab pq-seat is-${i ? 'b' : 'a'}"><b class="pq-hold"></b><div class="pq-pick">${arrow(i, -1)}<span class="pq-me"></span>${arrow(i, 1)}</div><b class="pq-whose"></b></div>`;
  const node = el(`<section class="pq-screen pq-duel"><h1 class="pf-plate big yel">1 v 1</h1><div class="pf-seg" role="group" aria-label="Who plays"><button type="button" class="pf-btn" data-set="two" data-v="true">Two players</button><button type="button" class="pf-btn" data-set="two" data-v="false">You and the computer</button></div>
    <div class="pq-seats">${card(0)}<div class="pq-vs"><b>v</b><button type="button" class="pf-btn sm" data-swap>Swap</button></div>${card(1)}</div>
    <div class="pq-where4">${ARENAS.map((a) => `<button type="button" class="pf-btn" data-set="arena" data-v="${a.id}"><img src="assets/arenas/${a.id}.jpg" alt=""><b>${esc(a.title)}</b><small>${esc(a.blurb)}</small></button>`).join('')}</div>
    <div class="pf-row wrap pq-rules">${seg('to', 'First to', TO.map((n) => [n, n]))}${seg('minutes', 'Minutes', MINUTES.map((n) => [n, n]))}${seg('level', 'Computer', HARD.map((n, i) => [i + 1, n]))}</div>
    <p class="pq-need" hidden></p><div class="pf-row">${btn('title', 'Back')}${btn('duelgo', 'Start', 'pink lg')}</div></section>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)]; let sig = '';
  function paint() {
    const s = chosen(app), d = devices(s); sig = String(pads());
    all('[data-set]').forEach((b) => { const on = String(s[b.dataset.set]) === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    all('.pq-seat').forEach((c, i) => { c.querySelector('.pq-hold').textContent = NAME(d && d[i]); c.querySelector('.pq-whose').textContent = FRIENDS[s.who[i]].name; const k = safely(() => friend(app, s.who[i])); c.querySelector('.pq-me').replaceChildren(...(k ? [k] : [])); });
    q('[data-swap]').hidden = !s.two || !d; q('[data-set=level]').closest('.pf-field').hidden = s.two; const need = q('.pq-need'); need.hidden = !!d; need.textContent = phone ? 'Two players need two controllers here.' : 'Two players need a controller: one has it, the other has the keyboard and the mouse. Or plug in two.'; q('[data-act=duelgo]').disabled = !d;
  }
  node.addEventListener('click', (e) => {
    const s = chosen(app), b = e.target.closest('[data-set]'), w = e.target.closest('[data-who]'); if (b) { const k = b.dataset.set, v = b.dataset.v; s[k] = k === 'two' ? v === 'true' : k === 'arena' ? v : +v; } if (w) { const i = +w.dataset.who; s.who[i] = WHO[(WHO.indexOf(s.who[i]) + +w.dataset.d + WHO.length) % WHO.length]; } if (e.target.closest('[data-swap]')) s.swap = !s.swap;
    if (b || w || e.target.closest('[data-swap]')) { app.store(); paint(); }
  });
  return { node, back: 'title', primary: 'duelgo', guard: 250, enter: paint, repaint: paint,
    /** a controller came or went; and whoever presses something on his controller sees his card light up */
    tick() { if (String(pads()) !== sig) paint(); const d = devices(chosen(app)) || [], l = window.pfPad ? window.pfPad.pads() : []; all('.pq-seat').forEach((c, i) => { const p = Number.isInteger(d[i]) && l[d[i]]; c.classList.toggle('on', !!p && (p.buttons.some((b) => b && b.pressed) || (p.axes || []).some((a) => Math.abs(a) > 0.4))); }); } };
}

export function createWon(app) {
  const ARENAS = app.arenas;
  const node = el(`<section class="pq-screen pq-won">${splat('a')}${splat('b')}<div class="pf-slab"><h1 class="pf-plate big pink"></h1><div class="pq-final"><span></span><b></b><span></span></div><p class="pq-where"></p><table><thead><tr><th></th><th></th><th></th></tr></thead><tbody></tbody></table><div class="pf-row wrap">${btn('again', 'Rematch', 'pink lg')}${btn('next', 'Next arena<small></small>', 'yel')}</div><div class="pf-row wrap">${btn('duel', 'Change things')}${btn('title', 'Quit to title')}</div></div></section>`), q = (s) => node.querySelector(s);
  return { node, primary: 'again', back: 'duel', guard: 700, home: () => q('[data-act=again]'), enter() {
    const g = app.game; if (!g || !g.players) return; const [a, b] = g.players, w = g.winner, same = a.name === b.name, name = (p) => (same ? `${p.name} ${p.seat + 1}` : p.name); q('h1').textContent = w < 0 ? 'A draw!' : `${name(g.players[w])} wins!`; q('.pq-final b').textContent = `${a.score} : ${b.score}`;
    q('.pq-final').querySelectorAll('span').forEach((n, i) => { const p = g.players[i], c = safely(() => friend(app, p.type, w >= 0 && w !== i ? 'hurt_r0' : 'stand_r0') || friend(app, p.type)); n.replaceChildren(...(c ? [c] : [])); }); q('.pq-where').textContent = `${app.map.title}, ${clock(g.stats.time)}`;
    q('thead').querySelectorAll('th').forEach((n, i) => { n.textContent = i ? name(g.players[i - 1]) : ''; }); const row = (t, f) => `<tr><th>${t}</th><td>${f(a)}</td><td>${f(b)}</td></tr>`; q('tbody').innerHTML = row('Hits', (p) => num(p.tally.hits)) + row('Most in a row', (p) => num(p.tally.best)) + row('Things taken', (p) => num(p.tally.items));
    const n = ARENAS[(ARENAS.findIndex((x) => x.id === app.map.id) + 1) % ARENAS.length]; q('[data-act=next] small').textContent = n.title; void clamp;
  } };
}
