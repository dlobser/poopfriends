// The small screens: loading, title, pause, result, how to play, settings. (Setting up is setup.js.) Still pictures, all of them (HEAT). From Poop Hockey.
import { el, btn, num, clamp01, onCoarse, ICON, setText } from './dom.js';
import { friendName, setFace, G, sprite, dress } from './art.js';
import { PACES } from '../core/catalog.js';
import { howTo, handOf } from './hud.js';
import { createLogo } from './logo.js';

export function createLoading() {
  const node = el('<section class="bp-screen bp-loading pf-table"><div><h1 class="pf-title yel">Bowl Patrol</h1><div class="bp-load"><u><i></i></u></div><p class="bp-note"></p></div></section>'), bar = node.querySelector('u i'), note = node.querySelector('.bp-note'); let f0 = 0;
  return { node, enter() { f0 = 0; this.progress(0.02, ''); }, progress(f, label) { f0 = Math.max(f0, clamp01(num(f))); bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; if (label) note.textContent = label; } };
}
const FULL = `<button type="button" class="pf-btn icon sky bp-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;
export function createTitle(app) {
  const node = el(`<section class="bp-screen bp-title"><div class="bp-title-name"></div><div class="bp-title-go">${btn('one', 'One player', 'pink lg')}${btn('two', 'Two players', 'yel lg')}<div class="bp-more">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>${FULL}</section>`);
  if (window.pfClay) node.prepend(window.pfClay.home()); node.querySelector('.bp-title-name').append(createLogo()); return { node, enter() { dress(app, node); }, get primary() { return app.save.last.mode; } };
}
export function createPause(app) {
  const node = el(`<section class="bp-screen bp-pause"><div class="bp-box pf-slab"><h1 class="pf-plate big">Paused</h1><div class="pf-col">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div><p class="bp-whose"></p></div>${FULL}</section>`), whose = node.querySelector('.bp-whose');
  const paint = () => { const two = app.game && app.game.mode === 'two'; whose.innerHTML = (two ? [0, 1] : [0]).map((p) => `<span class="is-p${p}">${two ? `<b>Player ${p + 1}</b> ` : ''}${`Aim: ${howTo(p, two)[0]}<br>Poop: ${howTo(p, two)[1]}`}</span>`).join(''); }; return { node, primary: 'resume', back: 'resume', enter: paint, repaint: paint };
}
const clockOf = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export function createResult(app) {
  const stat = (k) => `<div class="pf-stat"><span class="pf-num" data-n="${k}"></span><span class="pf-label" data-l="${k}"></span></div>`;
  const node = el(`<section class="bp-screen bp-result"><div class="bp-result-in"><h1 class="pf-plate big yel"></h1><p class="bp-why"></p><div class="bp-solo pf-slab"><i class="bp-pic"></i><div><span class="pf-num"></span><small></small></div></div><div class="bp-pair"></div><div class="bp-stats">${stat('a')}${stat('b')}${stat('c')}</div>
    <div class="pf-row wrap bp-foot">${btn('again', 'Again', 'pink lg')}${btn('setup', 'Change things')}${btn('title', 'Quit to title')}</div></div></section>`), q = (s) => node.querySelector(s), solo = q('.bp-solo'), pair = q('.bp-pair'), put = (k, v, l) => { setText(q(`[data-n=${k}]`), v); setText(q(`[data-l=${k}]`), l); };
  return { node, primary: 'again', back: 'title', enter(r) {
    r = r || app.result; if (!r) return; const one = r.friends.length === 1, name = (p) => friendName(r.friends[p]), best = r.record || r.first ? 'Nobody did better here.' : 'Best: ' + r.best; solo.hidden = !one; pair.hidden = one;
    setText(q('h1'), r.record ? 'New best!' : 'All three are out of order'); setText(q('.bp-why'), one ? 'You held out until flush ' + r.n + '.' : `Together: ${r.score}. ${best}`); put('a', clockOf(r.time), 'on patrol'); put('b', String(r.kept), 'kept out'); put('c', String(r.n), 'last flush');
    if (one) { const S = r.stats[0]; setFace(app, solo.querySelector('.bp-pic'), r.friends[0]); setText(solo.querySelector('.pf-num'), String(r.score)); setText(solo.querySelector('small'), `${PACES[r.pace].name}. ${best}${S.best > 1 ? ` Most in one go: ${S.best}.` : ''}`); return; }
    const w = r.scores[0] === r.scores[1] ? -1 : r.scores[0] > r.scores[1] ? 0 : 1;
    pair.innerHTML = [0, 1].map((p) => `<div class="bp-one pf-slab is-p${p} ${w === p ? 'is-won' : ''}"><i class="bp-pic"></i><div><h2>${name(p)}</h2><small>${r.mode === 'two' ? `player ${p + 1}` : p ? 'the computer' : 'you'}: ${r.stats[p].kept} kept out</small></div><span class="pf-num">${r.scores[p]}</span></div>`).join(''); [...pair.querySelectorAll('.bp-pic')].forEach((n, p) => setFace(app, n, r.friends[p]));
  } };
}
const PIC = (body) => `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-200-200H400V400H-200z" fill="#a4d6cc"/><path d="M-200 0H400M-200 50H400M-200 100H400M-60-200V400M40-200V400M140-200V400M240-200V400" stroke="#86bdb3" stroke-width="3"/><path d="M-200 172H400V400H-200z" fill="#e6dcc6"/>${body}</svg>`, dots = (l, c) => l.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.500" fill="${c}"/>`).join(''), DOWN = (x, y, c, k = 1) => G(x, y, k, `<path d="M-8-26H8V-4H20L0 18-20-4H-8z" fill="${c}" stroke="#2a1026" stroke-width="4" stroke-linejoin="round"/>`);
const CARDS = [
  ['Keep them clear', 'Three things in one toilet and it is out of order. All three out of order: over. A red arrow shows where a thing is headed.', PIC(`${sprite('toilet', 52, 118, 62)}${sprite('toilet', 148, 118, 62)}${sprite('brick', 52, 58, 30, -14)}${DOWN(52, 100, '#f03038', 0.55)}${sprite('sock', 148, 96, 26, 24)}`)],
  ['Aim ahead of them', 'Poop takes a moment to get there. It bursts at your mark, and the cloud stays a little. Two in one cloud: more points.', PIC(`<path d="M150 22L96 128" stroke="#f6efe2" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 13"/>${sprite('sock', 150, 30, 30, 16)}<circle cx="96" cy="132" r="40" fill="#8a5226" fill-opacity=".55" stroke="#ffd147" stroke-width="5"/>${dots([[6, 176], [28, 164], [50, 152]], '#f0227a')}${sprite('bomb', 84, 138, 20)}`)],
  ['Four kinds', '', `<div class="bp-eats">${[['bomb', 'Bomb: bursts at the mark. They run out'], ['handful', 'Pellets: weak, but never run out'], ['cannon', 'Cannonball: goes through everything'], ['floater', 'Floater: hangs there, things bounce off']].map(([k, s]) => `<span><svg viewBox="-26 -26 52 52" aria-hidden="true">${sprite(k, 0, 0, 26)}</svg><em>${s}</em></span>`).join('')}</div>`],
  ['Let the plunger in', 'The one thing that belongs in a toilet. It clears one clog, even in one that is out of order.', PIC(`${sprite('toilet', 100, 118, 66)}${sprite('plunger', 100, 76, 40, 10)}${DOWN(156, 92, '#4ad86a', 0.8)}`)],
];
export function createHow(app) {
  const node = el(`<section class="bp-screen bp-how"><h1 class="pf-plate big">How to play</h1><div class="bp-cards">${CARDS.map(([t, s, p]) => `<article class="pf-slab"><div class="bp-card-pic">${p}</div><h3>${t}</h3>${s ? `<p>${s}</p>` : ''}</article>`).join('')}</div><div class="bp-line"></div><div class="pf-row bp-foot">${btn('back', 'Got it', 'pink')}</div></section>`), line = node.querySelector('.bp-line');
  const paint = () => { dress(app, node); const say = (p, two) => { const [a, b] = howTo(p, two); return `aim: ${a}, poop: ${b}`; }, pad = handOf(0, false) === 'pad' || handOf(0, true) === 'pad'; line.innerHTML = `<span><b>Alone</b> ${say(0, false)}</span>` + (handOf(0, false) === 'touch' ? '' : [0, 1].map((p) => `<span><b>Player ${p + 1}</b> ${say(p, true)}</span>`).join('')) + (pad ? '' : `<span><b>Controller</b> aim: stick, poop: ${howTo(0, false, 'pad')[1]}</span>`); }; onCoarse(() => { if (!node.hidden) paint(); }); return { node, primary: 'back', back: 'back', enter: paint, repaint: paint };
}
export function createSettings(app) {
  const row = (k, name) => `<div class="bp-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="bp-screen bp-settings"><div class="bp-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1>${row('music', 'Music')}${row('fx', 'Effects')}<div class="bp-set"><b class="pf-label">Picture</b><div class="bp-seg pf-seg" role="group" aria-label="Picture">${[['Cool', 'saves the battery'], ['Nice', 'most of us'], ['Sharp', 'every pellet']].map(([a, b], i) => `<button type="button" class="pf-btn" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div><div class="pf-row">${btn('back', 'Done', 'mint')}</div></div></section>`);
  const vol = (k) => num(app.save.vol[k], 0.7), hear = () => { if (app.audio && app.audio.play) app.audio.play('burst'); };
  const paint = () => { for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.bp-set').querySelector('output').textContent = v || 'off'; } for (const b of node.querySelectorAll('[data-q]')) { const on = +b.dataset.q === app.save.quality; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }, set = (k, v) => { app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); }); node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx') hear(); });
  node.addEventListener('click', (e) => { const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]'); if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); if (k === 'fx') hear(); } if (b) { app.setQuality(+b.dataset.q); paint(); } }); return { node, primary: 'back', back: 'back', enter: paint };
}
