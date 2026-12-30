// Every screen but the play screen: loading, title, setting up, pause, the card between rounds, the result, how to play, settings. Still pictures, all of them.
import { el, btn, any, num, clamp01, coarse, ICON, setText, setHidden, setOn } from './dom.js';
import { ANIMALS, LEVELS, TUNE as T } from '../core/catalog.js';
import { createLogo } from './logo.js';
import { handsOf } from './hud.js';

const SILLY = ['Putting out the chairs', 'Turning magazines face down', 'Locking the only toilet', 'Practising an innocent face', 'Opening no windows whatsoever', 'Refilling the water cooler', 'Removing the air freshener', 'Taking a number'];
export function createLoading() {
  const node = el(`<section class="wd-screen wd-loading pf-table"><div><h1 class="pf-title pink">Who Dealt It?</h1><p class="wd-silly">${SILLY[0]}...</p><div class="wd-load"><i></i></div><p class="wd-note"></p></div></section>`), line = node.querySelector('.wd-silly'), bar = node.querySelector('i'), note = node.querySelector('.wd-note'); let turn = 0, at = 0, f0 = 0;
  return { node, enter() { f0 = 0; this.progress(0, ''); }, progress(f, label) { f = clamp01(num(f)); f0 = f; bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; if (label) setText(note, label); const t = performance.now(); if (t - at > 1500) { at = t; line.textContent = SILLY[turn++ % SILLY.length] + '...'; } } };
}
const FULL = `<button type="button" class="pf-btn icon sky wd-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;
const hang = (n, c) => { if (c && n.firstChild !== c) { n.textContent = ''; n.append(c); } };
export function createTitle(app) {
  const node = el(`<section class="wd-screen wd-title"><div class="wd-title-name"></div><div class="wd-title-go">${btn('one', 'One player', 'pink lg')}${btn('two', 'Two players', 'yel lg')}<div class="wd-more">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>${FULL}</section>`), queue = el('<div class="wd-queue"></div>');
  if (window.pfClay) node.prepend(window.pfClay.home()); node.querySelector('.wd-title-name').append(createLogo(), queue);
  return { node, enter() { hang(queue, app.pics.queue); }, get primary() { return app.save.last.mode === 'two' ? 'two' : 'one'; } };
}
const seg = (name, list) => `<div class="wd-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div>`, who = (p, two) => (two ? `Player ${p + 1}` : p ? 'The computer' : 'You');
const controls = (app, two) => (two ? [0, 1] : [0]).map((p) => { const h = handsOf(p, two, app.touch); return `<div class="wd-keys is-p${p}"><b class="pf-plate">${who(p, two)}</b><span><i>Walk</i>${h.walk}</span><span><i>Let one go</i>${h.deal}</span><span><i>Accuse</i>${h.accuse}</span></div>`; }).join('');
export function createSetup(app) {
  const node = el(`<section class="wd-screen wd-setup"><div class="wd-box pf-slab"><h1 class="pf-plate big"></h1><div class="wd-sharp"><h3>The computer is...</h3>${seg('The computer', [1, 2, 3].map((i) => `<button type="button" class="pf-btn" data-cpu="${i}">${LEVELS[i].name}<small>${LEVELS[i].say}</small></button>`))}</div><div class="wd-hands"></div><p class="wd-line">First to ${T.wins} rounds wins.</p><div class="pf-row wd-foot">${btn('title', 'Back')}${btn('go', 'Take a seat', 'pink lg')}</div></div></section>`), q = (s) => node.querySelector(s); let two = false, cpu = 1;
  const paint = () => { setText(q('h1'), two ? 'Two players' : 'One player'); setHidden(q('.wd-sharp'), two); for (const b of node.querySelectorAll('[data-cpu]')) { const on = +b.dataset.cpu === cpu; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } q('.wd-hands').innerHTML = controls(app, two); };
  node.addEventListener('click', (e) => { const b = e.target.closest('[data-cpu]'); if (b) { cpu = +b.dataset.cpu; paint(); } });
  return { node, back: 'title', primary: 'go', repaint: paint, enter(d) { two = d && d.mode ? d.mode === 'two' : app.save.last.mode === 'two'; cpu = app.save.last.cpu; paint(); }, get choice() { return { mode: two ? 'two' : 'one', cpu }; } };
}
export function createPause(app) {
  const node = el(`<section class="wd-screen wd-paused"><div class="wd-box pf-slab"><h1 class="pf-plate big">Paused</h1><div class="pf-col">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div><div class="wd-hands"></div></div>${FULL}</section>`), paint = () => { node.querySelector('.wd-hands').innerHTML = app.game ? controls(app, app.game.mode === 'two') : ''; };
  return { node, primary: 'resume', back: 'resume', enter: paint, repaint: paint };
}
/** who won the round, and how, in plain words */
export function verdict(o, two) {
  const W = o.winner, L = 1 - W, n = (p) => who(p, two), you = (p) => !two && p === 0, low = (p) => (you(p) ? 'you' : two ? n(p) : 'the computer'), one = (k) => (k === 1 ? '1' : String(k));
  if (W < 0) return ['A draw', `${o.pts[0]} dealt each. This one is played again.`]; const head = you(W) ? 'You win the round' : `${n(W)} wins the round`;
  if (o.why === 'caught') return [head, `${n(W)} pointed at ${low(L)}, and ${you(W) ? 'you were' : 'was'} right.`]; if (o.why === 'dealt') return [head, `${n(W)} dealt ${o.pts[W]} and nobody could prove a thing.`];
  return [head, `Time ran out. ${n(W)} had dealt ${one(o.pts[W])}, ${low(L)} ${one(o.pts[L])}.`];
}
const figure = (app, name, i = 0) => { const s = app.sheet, f = s && s.frames && s.frames[name] && s.frames[name][0][i]; if (!f) return null; const c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d').putImageData(f.im, 0, 0); c.style.setProperty('--tall', f.h * f.s); c.style.setProperty('--foot', f.w * f.s); return c; };
const pair = (app, two, w, why, end) => { const box = el('<div class="wd-pair"></div>'); for (const p of [0, 1]) { const d = el(`<div class="wd-one pf-slab is-p${p} ${w === p ? 'is-won' : ''}"><div class="wd-fig"></div><b class="pf-plate">${who(p, two)}</b><span class="wd-dots">${Array.from({ length: T.wins }, (_, i) => `<u class="${i < app.match.score[p] ? 'on' : ''}"></u>`).join('')}</span></div>`), c = figure(app, w < 0 ? 'shrug' : w === p ? (why === 'caught' || end ? 'cheer' : 'bow') : why === 'caught' && !end ? 'blush' : 'down', w === p && (why === 'caught' || end) ? 1 : 0); if (c) d.firstChild.append(c); box.append(d); } return box; };
export function createCard(app) {
  const node = el(`<section class="wd-screen wd-card"><div class="wd-card-in"><h1 class="pf-plate big yel"></h1><p class="wd-why"></p><div class="wd-put"></div><p class="wd-nextup pf-toast"></p><div class="pf-row wd-foot">${btn('next', 'Next round', 'pink lg')}${btn('title', 'Menu')}</div></div></section>`), q = (s) => node.querySelector(s);
  return { node, primary: 'next', back: 'title', enter() { const m = app.match, o = m && m.log[m.log.length - 1]; if (!o) return; const two = app.game.mode === 'two', [h, w] = verdict(o, two); setText(q('h1'), h); setText(q('.wd-why'), w); q('.wd-put').replaceChildren(pair(app, two, o.winner, o.why)); setText(q('.wd-nextup'), `Next in the waiting room: twenty ${ANIMALS[m.nextFriend].many}`); } };
}
const YAY = ['Silent, but deadly.', 'A nose for it.', 'Somebody open a window.', 'The toilet is still occupied.'], AWW = ['Whoever smelt it...', 'It was written all over your face.', 'Blame the magazines.'];
export function createResult(app) {
  const node = el(`<section class="wd-screen wd-card"><div class="wd-card-in"><h1 class="pf-plate big yel"></h1><p class="wd-why"></p><div class="wd-put"></div><div class="wd-log pf-slab"></div><div class="pf-row wrap wd-foot">${btn('again', 'Play again', 'pink lg')}${btn('setup', 'Change things')}${btn('title', 'Menu')}</div></div></section>`), q = (s) => node.querySelector(s), HOW = { caught: 'caught them', dealt: `dealt ${T.need}`, time: 'on time' };
  return { node, primary: 'again', back: 'title', enter() { const m = app.match; if (!m) return; const two = app.game.mode === 'two', w = m.winner; setText(q('h1'), who(w, two) + (two || w ? ' wins the match' : ' win the match')); setText(q('.wd-why'), `${m.score[w]} rounds to ${m.score[1 - w]}. ${any(!two && w === 1 ? AWW : YAY)}`); const last = m.log[m.log.length - 1]; q('.wd-put').replaceChildren(pair(app, two, w, last.why, true));
    q('.wd-log').innerHTML = m.log.map((o, i) => `<span class="is-p${o.winner}"><b>${i + 1}</b>${o.winner < 0 ? 'a draw' : `${who(o.winner, two)}: ${HOW[o.why]}`}</span>`).join(''); } };
}
const CARDS = [
  ['find', 'Find yourself', 'Everybody looks the same. Two of them are players. Walk, and see who walks.'],
  ['deal', 'Let five go', 'Press, and it is out at once, right where you stand. You have one each time the ring at the top fills. The others do it too.'],
  ['look', 'Act bored', 'Stroll, stop, sit down. Stand still too long and you fidget. The score only counts up when the ring fills, so it never says whose cloud it was.'],
  ['accuse', 'Point the finger', 'Walk up to them and accuse. Right: you win the round. Wrong: you blush, and everybody sees who you are.'],
];
export function createHow(app) {
  const node = el(`<section class="wd-screen wd-how"><h1 class="pf-plate big">How to play</h1><div class="wd-cards">${CARDS.map(([k, t, s]) => `<article class="pf-slab"><div class="wd-card-pic" data-pic="${k}"></div><h3>${t}</h3><p>${s}</p></article>`).join('')}</div><div class="pf-row wd-foot">${btn('back', 'Got it', 'pink lg')}</div></section>`);
  return { node, primary: 'back', back: 'back', enter() { for (const n of node.querySelectorAll('[data-pic]')) hang(n, app.pics[n.dataset.pic]); } };
}
export function createSettings(app) {
  const row = (k, name) => `<div class="wd-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="wd-screen wd-settings"><div class="wd-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1>${row('music', 'Music')}${row('fx', 'Effects')}<div class="wd-set"><b class="pf-label">Picture</b>${seg('Picture', [['Cool', 'saves the battery'], ['Nice', 'most of us'], ['Sharp', 'every crease']].map(([a, b], i) => `<button type="button" class="pf-btn" data-q="${i}">${a}<small>${b}</small></button>`))}</div><div class="pf-row">${btn('back', 'Done', 'mint')}</div></div></section>`);
  const rude = () => app.audio && app.audio.play && app.audio.play('fart', { step: 1 }), paint = () => { for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(app.save.vol[r.dataset.range] * 10); r.value = v; r.closest('.wd-set').querySelector('output').textContent = v || 'off'; } for (const b of node.querySelectorAll('[data-q]')) { const on = +b.dataset.q === app.save.quality; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }, set = (k, v) => { app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); }); node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx') rude(); });
  node.addEventListener('click', (e) => { const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]'); if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(app.save.vol[k] * 10 + +d) / 10); if (k === 'fx') rude(); } if (b) { app.setQuality(+b.dataset.q); paint(); } });
  void coarse; void setOn; return { node, primary: 'back', back: 'back', enter: paint };
}
