// The small screens: loading, title, pause, result, how to play, settings. (Setting up is setup.js.) Still pictures, all of them (HEAT). From poodrain/js/ui/screens.js.
import { el, btn, num, clamp01, onCoarse, ICON, setText } from './dom.js';
import { friendName, plungerSVG, plunger, cake } from './art.js';
import { CPUS, TABLES, kmh } from '../core/catalog.js';
import { howTo, handOf } from './hud.js';
import { createLogo } from './logo.js';

export function createLoading() {
  const node = el('<section class="ch-screen ch-loading pf-table"><div><h1 class="pf-title yel">Cake Hockey</h1><div class="ch-load"><u><i></i></u></div><p class="ch-note"></p></div></section>'), bar = node.querySelector('u i'), note = node.querySelector('.ch-note'); let f0 = 0;
  return { node, enter() { f0 = 0; this.progress(0.02, ''); }, progress(f, label) { f0 = Math.max(f0, clamp01(num(f))); bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; if (label) note.textContent = label; } };
}
const FULL = `<button type="button" class="pf-btn icon sky ch-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;
export function createTitle(app) {
  const node = el(`<section class="ch-screen ch-title"><div class="ch-title-name"></div><div class="ch-title-go">${btn('one', 'One player', 'pink lg')}${btn('two', 'Two players', 'yel lg')}<div class="ch-more">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>${FULL}</section>`);
  if (window.pfClay) node.prepend(window.pfClay.home()); node.querySelector('.ch-title-name').append(createLogo()); return { node, get primary() { return app.save.last.mode === 'two' ? 'two' : 'one'; } };
}
export function createPause(app) {
  const node = el(`<section class="ch-screen ch-pause"><div class="ch-box pf-slab"><h1 class="pf-plate big">Paused</h1><div class="pf-col">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div><p class="ch-whose"></p></div>${FULL}</section>`), whose = node.querySelector('.ch-whose');
  const paint = () => { const two = app.game && app.game.mode === 'two'; whose.innerHTML = (two ? [0, 1] : [0]).map((p) => `<span class="is-p${p}">${two ? `<b>Player ${p + 1}</b> ` : ''}${howTo(p, two)}</span>`).join(''); }; return { node, primary: 'resume', back: 'resume', enter: paint, repaint: paint };
}
export function createResult(app) {
  const node = el(`<section class="ch-screen ch-result"><div class="ch-result-in"><h1 class="pf-plate big yel"></h1><p class="ch-why"></p><div class="ch-pair"></div><div class="ch-stats"><div class="pf-stat"><span class="pf-num" data-n="rally"></span><span class="pf-label">hits in the longest rally</span></div><div class="pf-stat"><span class="pf-num" data-n="fast"></span><span class="pf-label" data-n="by"></span></div></div>
    <div class="pf-row wrap ch-foot">${btn('again', 'Again', 'pink lg')}${btn('setup', 'Change things')}${btn('title', 'Quit to title')}</div></div></section>`), q = (s) => node.querySelector(s);
  return { node, primary: 'again', back: 'title', enter(r) {
    r = r || app.result; if (!r) return; const two = r.mode === 'two', w = r.winner, name = (p) => friendName(r.friends[p]), gap = Math.abs(r.score[0] - r.score[1]);
    setText(q('h1'), two ? `${name(w)} wins!` : w ? 'You lose' : 'You win!'); setText(q('.ch-why'), `${gap === 1 ? 'By a crumb.' : r.score[1 - w] === 0 ? 'Not one down the drain for the other side.' : gap > 3 ? 'A proper flushing.' : 'Clean work. Sort of.'} ${TABLES[r.table].name} table, first to ${r.goals}${two ? '' : `, against ${CPUS[r.cpu].name}`}.`);
    q('.ch-pair').innerHTML = [0, 1].map((p) => `<div class="ch-one pf-slab is-p${p} ${w === p ? 'is-won' : ''}"><i class="ch-pic">${plungerSVG(r.friends[p], p)}</i><div><h2>${name(p)}</h2><small>${two ? `player ${p + 1}` : p ? 'the computer' : 'you'}</small></div><span class="pf-num">${r.score[p]}</span></div>`).join('');
    setText(q('[data-n=rally]'), String(r.rally)); setText(q('[data-n=fast]'), `${kmh(r.fastest.speed)} km/h`); setText(q('[data-n=by]'), r.fastest.p < 0 ? 'the fastest shot' : `fastest shot, by ${name(r.fastest.p)}`);
  } };
}
const PIC = (body) => `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-200-200H400V400H-200z" fill="#4c4682"/><path d="M-200 20H400M-200 100H400M-200 180H400M20-200V400M100-200V400M180-200V400" stroke="#352f60" stroke-width="5"/>${body}</svg>`, G = (x, y, k, s) => `<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`, W = (d, w = 7) => `<path d="${d}" stroke="#ffd566" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const POOL = '<path d="M-52 0C-60-40-20-56 8-50 50-54 62-20 54 8 58 44 20 56-8 50-44 56-54 26-52 0z" fill="#78c8ec" opacity=".9"/><path d="M-26 8A28 28 0 0 1 26-10M28 10A26 26 0 0 1-14 26M26-10l3-14M26-10l-14-2" stroke="#e8f8ff" stroke-width="7" stroke-linecap="round" fill="none"/>';
const CARDS = [
  ['Push the cake', 'Your plunger stays in your own half. The harder you swing, the faster it goes.', PIC(`${G(62, 128, 0.75, plunger('goose', 0))}${G(128, 72, 0.8, cake())}${W('M96 98l10-9')}${W('M150 50l24-22m-20 0h20v20')}`)],
  ['Down their drain', 'That is a goal. Down your own counts for them.', PIC(`<path d="M150-200H400V400H150z" fill="#1fa3a9"/><rect x="136" y="30" width="50" height="140" rx="8" fill="#1a1422"/><path d="M136 50h50M136 74h50M136 98h50M136 122h50M136 146h50" stroke="#b4c0cc" stroke-width="7"/><rect x="136" y="30" width="50" height="140" rx="8" fill="none" stroke="#b4c0cc" stroke-width="8"/>${G(84, 100, 0.8, cake())}${W('M14 84h26M4 102h34M14 120h26')}`)],
  ['Nobody dawdles', 'Leave the cake in one half for seven seconds and the ceiling drips on it.', PIC(`${G(100, 146, 0.85, cake())}<path d="M100 18c18 28 24 38 24 50a24 24 0 0 1-48 0c0-12 6-22 24-50z" fill="#8fd8f5"/><path d="M88 66q0 12 10 14" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/>${W('M50 118l-14-10M150 118l14-10')}`)],
  ['The messy table', 'Puddles bend its path. A second cake, a big one, a tiny one. Always announced first.', PIC(`${G(66, 66, 0.95, POOL)}${G(146, 134, 1.15, cake([255, 190, 214]))}${G(54, 158, 0.55, cake([214, 190, 255]))}`)],
];
export function createHow(app) {
  const node = el(`<section class="ch-screen ch-how"><h1 class="pf-plate big">How to play</h1><div class="ch-cards">${CARDS.map(([t, s, p]) => `<article class="pf-slab"><div class="ch-card-pic">${p}</div><h3>${t}</h3><p>${s}</p></article>`).join('')}</div><div class="ch-line"></div><div class="pf-row ch-foot">${btn('back', 'Got it', 'pink')}</div></section>`), line = node.querySelector('.ch-line');
  const paint = () => { if (handOf(0, false) === 'touch' && handOf(0, true) === 'touch') { line.innerHTML = '<span>Drag the plunger with a finger.</span><span>Two players: one finger in each half.</span>'; return; } const two = [0, 1].map((p) => `<span><b class="is-p${p}">Player ${p + 1}</b> ${howTo(p, true)}</span>`).join(''); line.innerHTML = `<span><b>Alone</b> ${howTo(0, false)}</span>${two}`; }; onCoarse(() => { if (!node.hidden) paint(); }); return { node, primary: 'back', back: 'back', enter: paint, repaint: paint };
}
export function createSettings(app) {
  const row = (k, name) => `<div class="ch-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="ch-screen ch-settings"><div class="ch-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1>${row('music', 'Music')}${row('fx', 'Effects')}<div class="ch-set"><b class="pf-label">Picture</b><div class="ch-seg pf-seg" role="group" aria-label="Picture">${[['Cool', 'saves the battery'], ['Nice', 'most of us'], ['Sharp', 'every drip']].map(([a, b], i) => `<button type="button" class="pf-btn" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div><div class="pf-row">${btn('back', 'Done', 'mint')}</div></div></section>`);
  const vol = (k) => num(app.save.vol[k], 0.7), hear = () => { if (app.audio && app.audio.play) app.audio.play('knock'); };
  const paint = () => { for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.ch-set').querySelector('output').textContent = v || 'off'; } for (const b of node.querySelectorAll('[data-q]')) { const on = +b.dataset.q === app.save.quality; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }, set = (k, v) => { app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); }); node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx') hear(); });
  node.addEventListener('click', (e) => { const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]'); if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); if (k === 'fx') hear(); } if (b) { app.setQuality(+b.dataset.q); paint(); } }); return { node, primary: 'back', back: 'back', enter: paint };
}
