// The small screens: loading, title, pause, result, how to play, settings. (Setting up is setup.js.) Still pictures, all of them (HEAT). From Poople.
import { el, btn, cap, num, clamp01, ICON, setText } from './dom.js';
import { friendName, setFace, sprite, dress } from './art.js';
import { FACES, SETS, TIMES, TEMPERS, COLORS } from '../core/catalog.js';
import { hand, CAPS } from './hud.js';
import { createLogo } from './logo.js';

export function createLoading() {
  const node = el('<section class="pp-screen pp-loading pf-table"><div><h1 class="pf-title yel">Poople</h1><div class="pp-load"><u><i></i></u></div><p class="pp-note"></p></div></section>'), bar = node.querySelector('u i'), note = node.querySelector('.pp-note'); let f0 = 0;
  return { node, enter() { f0 = 0; this.progress(0.02, ''); }, progress(f, label) { f0 = Math.max(f0, clamp01(num(f))); bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; if (label) note.textContent = label; } };
}
const FULL = `<button type="button" class="pf-btn icon sky pp-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;
export function createTitle(app) {
  const node = el(`<section class="pp-screen pp-title"><div class="pp-title-name"><div class="pp-title-in"><p>Stack it. Keep it. Or roll again.</p></div></div><div class="pp-title-go"><div class="pp-main">${btn('play', 'Play', 'pink lg')}${btn('train', 'Training', 'yel lg')}</div><div class="pp-more">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>${FULL}</section>`);
  if (window.pfClay) node.prepend(window.pfClay.home()); node.querySelector('.pp-title-in').prepend(createLogo()); return { node, enter() { dress(app, node); }, primary: 'play' };
}
const line = (h) => (h === 'touch' ? 'Two buttons: <b>Roll</b> and <b>Keep</b>.' : `${h === 'pad' ? 'Any controller: ' : ''}${cap(CAPS[h][0])} rolls, ${h === 'pad' ? cap('B') + ' or ' + cap('X') : cap(CAPS[h][1])} keeps.`);
/** the coach's switch, in the pause menu and before a game: the whole lump is the button */
export const COACH = '<button type="button" class="pf-btn pp-coachsw" data-coach aria-pressed="false"><span>Coach<small>explains every roll</small></span><i class="pf-toggle" aria-hidden="true"></i></button>';
export function coachSwitch(app, node) {
  const b = node.querySelector('[data-coach]'), on = () => (app.run && app.game ? app.game.coach : app.save.coach), paint = () => { const v = !!on(); b.setAttribute('aria-pressed', v); b.lastElementChild.classList.toggle('on', v); }; b.addEventListener('click', () => { app.setCoach(!on()); paint(); }); return paint;
}
export function createPause(app) {
  const node = el(`<section class="pp-screen pp-pause"><div class="pp-box pf-slab"><h1 class="pf-plate big">Paused</h1><div class="pf-col">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div>${COACH}<p class="pp-whose"></p></div>${FULL}</section>`), whose = node.querySelector('.pp-whose'), sw = coachSwitch(app, node);
  const paint = () => { whose.innerHTML = line(hand()); sw(); }; return { node, primary: 'resume', back: 'resume', enter: paint, repaint: paint };
}
export function createResult(app) {
  const node = el(`<section class="pp-screen pp-result"><div class="pp-result-in"><h1 class="pf-plate big yel"></h1><div class="pp-ranks"></div><p class="pp-why"></p><div class="pf-row wrap pp-foot">${btn('again', 'Again', 'pink lg')}${btn('setup', 'Change things')}${btn('title', 'Quit to title')}</div></div></section>`), q = (s) => node.querySelector(s);
  return { node, primary: 'again', back: 'title', enter(r) {
    r = r || app.result; if (!r) return; const L = r.order, w = L[0], most = L.reduce((a, b) => (b.lost > a.lost ? b : a)); setText(q('h1'), `${friendName(w.f)} wins!`); node.classList.toggle('is-many', L.length > 4);
    q('.pp-ranks').innerHTML = L.map((o, i) => `<div class="pp-rank pf-slab ${i ? '' : 'is-won'}" style="--c:rgb(${COLORS[o.p]})"><i class="pp-pic"></i><div><h2>${friendName(o.f)}</h2><small>${o.who === 'me' ? '' : TEMPERS[o.who].name + ' · '}best ${o.best} · poopled ${o.poopled}</small></div><span class="pf-num">${o.points}</span></div>`).join(''); [...node.querySelectorAll('.pp-rank .pp-pic')].forEach((n, i) => setFace(app, n, L[i].f, 200));
    setText(q('.pp-why'), `${r.rolloff ? 'Settled by a roll-off. ' : ''}${most.lost ? `${friendName(most.f)} dropped the most: ${most.lost} lumps on the floor.` : 'And nobody dropped a thing.'}`);
  } };
}
const pics = (l, r = 15) => l.map(([k, x, y, a = 0, s = r]) => sprite(k, x, y, s, a)).join(''), PIC = (body) => `<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-200-200H400V400H-200z" fill="#a4d6cc"/><path d="M-200 0H400M-200 50H400M-200 100H400M-60-200V400M40-200V400M140-200V400M240-200V400" stroke="#86bdb3" stroke-width="3"/><path d="M-200 124H400V400H-200z" fill="#e6dcc6"/>${body}</svg>`;
const tower = (x, y, n) => Array.from({ length: n }, (_, i) => { const q = i % 5, r = 2 * Math.floor(i / 5) + (q > 2), c = q > 2 ? q - 3.5 : q - 1; return ['lump' + (i * 7 % 5), x + c * 15 + r * r * 0.35, y - r * 12, i * 50, 11]; });
const CARDS = [
  ['1. Roll', 'Roll five dice. Every die that scores is set aside and becomes lumps on your stack.', PIC(pics(tower(100, 112, 13)) + pics([['die0', 34, 122, -8], ['die1', 166, 122, 8]], 24))],
  ['2. Keep it, or roll again', '<b>Keep:</b> the stack is yours for good. <b>Roll</b> the dice that are left: more lumps. But if nothing scores, that is a poople: the stack falls and your turn is over.', PIC(pics([['lump0', 30, 50], ['lump1', 62, 30], ['lump3', 96, 24], ['lump0', 130, 40], ['lump2', 158, 66], ['lump4', 178, 98], ['lump3', 54, 126, 40], ['lump4', 146, 124, 80], ['lump0', 98, 112], ['lump1', 118, 118], ['lump0', 76, 118]], 13))],
  ['What scores', 'Three or more count only in one roll. When all five dice have scored, all five come back.', `<div class="pp-prices"><div class="pp-ph"><span></span><em>one</em><em>three</em><em>four</em><em>five</em></div>${FACES.map((f, i) => `<div><span><svg viewBox="-36 -36 72 72" aria-hidden="true">${sprite(f.id, 0, 0, 34)}</svg>${f.name}</span>${SETS[i] ? `<em>${f.one || '·'}</em><em>${SETS[i]}</em><em>${SETS[i] * TIMES[4]}</em><em>${SETS[i] * TIMES[5]}</em>` : '<em class="pp-wide">never. Only trouble</em>'}</div>`).join('')}</div>`],
  ['Gambles', 'Win: the prize and five new dice. Lose: a poople.', `<div class="pp-dares">${[['Now and then', 'a roll offers one more roll, all or nothing. A card shows your chance'], ['Squeeze', 'You have two beans, prunes or chilis. Roll for a third'], ['The Big Push', 'You have three the same. Roll for a fourth'], ['Flies!', 'They eat your lumps. Let them, or roll them away'], ['The Buffet', 'Five different ones. Roll for the one that is missing']].map(([a, b]) => `<p><b>${a}</b> ${b}.</p>`).join('')}</div>`],
];
export function createHow(app) {
  const node = el(`<section class="pp-screen pp-how"><h1 class="pf-plate big">How to play</h1><div class="pp-cards">${CARDS.map(([t, s, p]) => `<article class="pf-slab"><div class="pp-card-pic">${p}</div><h3>${t}</h3>${s ? `<p>${s}</p>` : ''}</article>`).join('')}</div><div class="pp-line"></div><div class="pf-row pp-foot">${btn('back', 'Got it', 'pink')}${btn('train', 'Try Training', 'yel')}</div></section>`), say = node.querySelector('.pp-line'), train = node.querySelector('[data-act=train]');
  const paint = () => { dress(app, node); say.innerHTML = `<span>${line(hand())}</span><span>Whoever reaches the number at the top starts the last round: everybody else gets one more turn. Most lumps wins.</span><span>Half of a fallen stack stays on the floor. The next player whose first roll scores scoops it up.</span>`; train.hidden = !!app.run; }; return { node, primary: 'back', back: 'back', enter: paint, repaint: paint };
}
export function createSettings(app) {
  const row = (k, name) => `<div class="pp-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`, seg = (name, k, l) => `<div class="pp-set"><b class="pf-label">${name}</b><div class="pp-seg pf-seg" role="group" aria-label="${name}">${l.map(([v, a, b]) => `<button type="button" class="pf-btn" data-${k}="${v}">${a}<small>${b}</small></button>`).join('')}</div></div>`;
  const node = el(`<section class="pp-screen pp-settings"><div class="pp-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1>${row('music', 'Music')}${row('fx', 'Effects')}${seg('Leftovers', 'left', [[1, 'On', 'half of a fall stays for the next'], [0, 'Off', 'what falls is gone']])}${seg('Picture', 'q', [[0, 'Cool', 'saves the battery'], [1, 'Nice', 'most of us'], [2, 'Sharp', 'every lump']])}<p class="pp-soon"></p><div class="pf-row">${btn('back', 'Done', 'mint')}</div></div></section>`);
  const vol = (k) => num(app.save.vol[k], 0.7), hear = () => { if (app.audio && app.audio.play) app.audio.play('lump'); };
  const paint = () => { for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.pp-set').querySelector('output').textContent = v || 'off'; } for (const [k, v] of [['q', app.save.quality], ['left', +app.save.left]]) for (const b of node.querySelectorAll(`[data-${k}]`)) { const on = +b.dataset[k] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } setText(node.querySelector('.pp-soon'), app.run && app.run.leftovers !== app.save.left ? 'Leftovers change with the next game.' : ''); }, set = (k, v) => { app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); }); node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx') hear(); });
  node.addEventListener('click', (e) => { const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q],[data-left]'); if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); if (k === 'fx') hear(); } if (b) { if (b.dataset.q) app.setQuality(+b.dataset.q); else { app.save.left = b.dataset.left === '1'; app.saveNow(); } paint(); } }); return { node, primary: 'back', back: 'back', enter: paint };
}
