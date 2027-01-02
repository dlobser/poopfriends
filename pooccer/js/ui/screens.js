// The small screens: loading, title, pause, result, how to play, settings. (Setting up is setup.js.) Still pictures, all of them (HEAT); the logo rolls in once.
import { el, btn, num, clamp01, ICON, setText, setHidden, cap, coarse } from './dom.js';
import { friendName, setFace, PIC, KART, BALLP, PILEP, BEANS, BOWLP, LINES, PINK, TEAL } from './art.js';
import { TEAMS, KEYS, PAD_CAPS, DOES, LEVELS, RULE, FEEL } from '../core/catalog.js';
import { howTo, kmh, says } from './hud.js';
import { createLogo } from './logo.js';

export function createLoading() {
  const node = el('<section class="pc-screen pc-loading pf-table"><div><h1 class="pf-title yel">Pooccer</h1><div class="pc-load"><u><i></i></u></div><p class="pc-note"></p></div></section>'), bar = node.querySelector('u i'), note = node.querySelector('.pc-note'); let f0 = 0;
  return { node, enter() { f0 = 0; this.progress(0.02, ''); }, progress(f, label) { f0 = Math.max(f0, clamp01(num(f))); bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; if (label) note.textContent = label; } };
}
const FULL = `<button type="button" class="pf-btn icon sky pc-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;

/** what Play on the title starts: the last match if one person played it, else that person's kart against one computer */
export function quick(app) { const L = app.save.last, people = L.seats.slice(0, L.size * 2).filter((w) => w === 'person').length; return people === 1 ? { size: L.size, seats: L.seats.slice(), level: L.level, friends: L.friends.slice() } : { size: 1, seats: ['person', 'cpu', 'cpu', 'cpu'], level: L.level, friends: L.friends.slice() }; }
export function createTitle(app) {
  const node = el(`<section class="pc-screen pc-title"><div class="pc-title-name"></div><div class="pc-title-low"><i class="pc-pic pc-face is-p0"></i><div class="pc-title-go"><button type="button" class="pf-btn pink lg pc-play" data-act="quick"><b>Play</b><small></small></button>${btn('setup', 'Set up a match<small>friends, sides, controllers</small>', 'yel')}<div class="pc-more">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div><i class="pc-pic pc-face is-p1"></i></div>${FULL}</section>`);
  if (window.pfClay) node.prepend(window.pfClay.home()); const logo = createLogo(), faces = [...node.querySelectorAll('.pc-face')]; node.querySelector('.pc-title-name').append(logo); let timer = 0;
  return { node, primary: 'quick', enter() { const c = quick(app), n = c.size * 2, me = c.seats.indexOf('person'), them = [0, 1, 2, 3].slice(0, n).find((i) => (i ^ me) & 1); setText(node.querySelector('.pc-play small'), c.size > 1 ? `you and three computers, ${LEVELS[c.level].name}` : `you against a computer, ${LEVELS[c.level].name}`); logo.play(); clearTimeout(timer); timer = setTimeout(() => { if (!node.hidden) { setFace(app, faces[me & 1], c.friends[me], 260); setFace(app, faces[1 - (me & 1)], c.friends[them], 260); } }, 60); } };
}

const vol = (app, k) => num(app.save.vol[k], 0.7), row = (k, name) => `<div class="pc-set is-vol"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
/** the Music and Effects rows, on whatever screen they stand. -> repaint */
function sliders(app, node) {
  const paint = () => { for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(app, r.dataset.range) * 10); r.value = v; r.closest('.pc-set').querySelector('output').textContent = v || 'off'; } }, hear = () => { if (app.audio && app.audio.play) { app.audio.unlock(); app.audio.play('hit'); } }, set = (k, v) => { app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); }); node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx') hear(); });
  node.addEventListener('click', (e) => { const v = e.target.closest('[data-vol]'); if (!v) return; const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(app, k) * 10 + +d) / 10); if (k === 'fx') hear(); }); return paint;
}
export function createPause(app) {
  const node = el(`<section class="pc-screen pc-pause"><div class="pc-box pf-slab"><h1 class="pf-plate big">Paused</h1><div class="pc-two"><div class="pf-col">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div><div class="pc-side">${row('music', 'Music')}${row('fx', 'Effects')}<p class="pc-whose"></p></div></div></div>${FULL}</section>`), whose = node.querySelector('.pc-whose'), levels = sliders(app, node);
  const paint = () => { levels(); const P = (app.game && app.game.people) || []; whose.innerHTML = P.map((s, n) => `<span class="is-p${s & 1}"><b>${P.length > 1 ? `Player ${n + 1}` : `You are ${TEAMS[s & 1].name}`}</b> ${says(howTo(app, n, P.length)).replace(/<\/span><span>/g, ' &nbsp; ')}</span>`).join(''); }; return { node, primary: 'resume', back: 'resume', enter: paint, repaint: paint };
}

export function createResult(app) {
  const tile = (k, t) => `<div class="pc-tile" data-k="${k}"><i class="pc-pic"></i><div><small>${t}</small><strong></strong><span></span></div></div>`;
  const node = el(`<section class="pc-screen pc-result"><div class="pc-result-in"><h1 class="pf-plate big yel"></h1><div class="pc-final"><i class="pc-pic pc-face is-p0"></i><strong class="pc-num is-p0"></strong><strong class="pc-num is-p1"></strong><i class="pc-pic pc-face is-p1"></i></div><p class="pc-why"></p><div class="pc-tiles pf-slab">${tile('goal', 'Biggest goal')}${tile('hit', 'Hardest hit')}${tile('piles', 'Most piles')}${tile('saves', 'Most saves')}</div><div class="pf-row wrap pc-foot">${btn('again', 'Again', 'pink lg')}${btn('change', 'Change things')}${btn('title', 'Quit to title')}</div></div></section>`), q = (s) => node.querySelector(s);
  return { node, primary: 'again', back: 'title', enter(r) {
    r = r || app.result; if (!r) return; const solo = r.people.length === 1 ? r.people[0] & 1 : -1, w = r.winner, F = app.ui.hud.facts || {}, face = (i, host) => setFace(app, host, r.friends[i], 160), who = (i) => { const p = r.people.indexOf(i); return p < 0 ? friendName(r.friends[i]) : r.people.length > 1 ? `Player ${p + 1}` : 'You'; };
    setText(q('h1'), w < 0 ? 'Level' : solo >= 0 ? (solo === w ? 'You win!' : 'Flushed away') : `${TEAMS[w].name} wins!`); [...node.querySelectorAll('.pc-num')].forEach((n, t) => setText(n, String(r.score[t]))); [...node.querySelectorAll('.pc-face')].forEach((h, t) => { const s = r.people.find((i) => (i & 1) === t); face(s ?? t, h); h.classList.toggle('is-won', w === t); });
    const own = r.goals.filter((g) => g.own).length; setText(q('.pc-why'), [r.golden ? 'The next goal decided it.' : '', `${r.goals.length || 'No'} goal${r.goals.length === 1 ? '' : 's'}${own ? `, ${own} of them into the wrong toilet` : ''}.`].join(' ').trim());
    const top = (k) => r.stats.reduce((a, s) => (s[k] > a[k] ? s : a), r.stats[0]), P = top('piles'), S = top('saves'), put = (k, i, big, small) => { const t = q(`[data-k=${k}]`), none = i == null || i < 0; t.classList.toggle('is-none', none); setText(t.querySelector('strong'), none ? 'none' : big); setText(t.querySelector('span'), none ? '' : small); if (!none) face(i, t.querySelector('.pc-pic')); setHidden(t.querySelector('.pc-pic'), none); };
    const level = (k, s) => r.stats.filter((o) => o[k] === s[k]).length > 1; put('goal', F.goal ? F.goal.k : null, F.goal ? `${F.goal.pts} point${F.goal.pts > 1 ? 's' : ''}` : '', F.goal ? who(F.goal.k) + (F.goal.own ? ', own goal' : '') : ''); put('hit', F.hit ? F.hit.k : null, F.hit ? `${kmh(F.hit.v)} km/h` : '', F.hit ? who(F.hit.k) : ''); put('piles', P.piles ? P.i : null, String(P.piles), who(P.i) + (level('piles', P) ? ', shared' : '')); put('saves', S.saves ? S.i : null, String(S.saves), who(S.i) + (level('saves', S) ? ', shared' : ''));
  } };
}

/* [title, words, picture, which of boost, ram, handbrake (or -1 for the stick)] */
const CARDS = [
  ['Drive', 'Push where you want to go: you face it at once, and slide a bit. Some floors slide more.', PIC(`<path d="M22 186Q30 78 128 74" stroke="#6d5570" stroke-width="9" fill="none" opacity=".45"/><path d="M44 196Q52 98 132 94" stroke="#6d5570" stroke-width="9" fill="none" opacity=".45"/>${KART(142, 84, 12, PINK, 1.15)}`), [-1, 2]],
  ['Grow the ball', 'It takes up every pile it rolls over. Two piles more: worth a point more, up to 6.', PIC(`${PILEP(150, 38, 1.1)}${PILEP(28, 70)}${BALLP(48, 142, 22, 1)}<path d="M80 130 98 122" stroke="#fffae8" stroke-width="7" stroke-linecap="round"/>${BALLP(142, 106, 44, 4)}`), []],
  ['Ram it', 'A short lunge. Press just as you reach the ball: that is the shot.', PIC(`${LINES(26, 146, -28)}${KART(68, 126, -28, PINK, 1.1)}${BALLP(136, 84, 23, 2)}<path d="M162 62 188 42M168 80 196 74M146 50 158 24" stroke="#ffd94f" stroke-width="8" stroke-linecap="round"/>`), [1]],
  ['Boost', 'Beans fill it up. Hit somebody at full boost and they spin.', PIC(`<g opacity=".8" fill="#b9cf7a"><circle cx="24" cy="128" r="15"/><circle cx="44" cy="112" r="12"/><circle cx="10" cy="106" r="10"/></g>${KART(96, 108, -8, TEAL, 1.15)}${BEANS(160, 48, 1.15)}${BEANS(52, 40, .8)}`), [0]],
  ['Score', 'Into the other side\'s toilet: pink shoots <u>right</u>, teal <u>left</u>. A big ball is slower, but it counts.', PIC(`${BOWLP(104, 100, 1.05, TEAL)}${LINES(56, 100, 0)}${BALLP(94, 100, 30, 3)}`), []],
];
export function createHow(app) {
  const node = el(`<section class="pc-screen pc-how"><h1 class="pf-plate big">How to play</h1><div class="pc-cards">${CARDS.map(([t, s, p]) => `<article class="pf-slab"><div class="pc-card-pic">${p}</div><div class="pc-card-say"><h3>${t}</h3><p>${s}</p><div class="pc-card-keys"></div></div></article>`).join('')}</div><div class="pc-line"></div><div class="pf-row pc-foot">${btn('back', 'Got it', 'pink')}</div></section>`), line = node.querySelector('.pc-line'), caps = (l) => l.map((c, i) => `${DOES[i]} ${cap(c)}`).join(' ');
  const paint = () => {
    const h = howTo(app, 0, 1), upright = app.view && app.view.upright, touch = coarse(); node.querySelectorAll('.pc-card-keys').forEach((n, i) => { n.innerHTML = CARDS[i][3].map((k) => (k < 0 ? (touch ? '<em>left thumb</em>' : h[1] === 'the stick' ? cap('stick') : cap('W A S D')) : cap(h[2][k]))).join(' '); });
    line.innerHTML = touch ? '<span>Left thumb steers, right thumb has three buttons.</span>' : KEYS.map((K, i) => `<span><b>${i ? 'Arrows' : 'W A S D'}</b> ${caps(K.caps)}</span>`).join('') + `<span><b>Controller</b> stick, ${caps(PAD_CAPS)}</span>`; node.querySelectorAll('.pc-cards u').forEach((n, i) => setText(n, upright ? (i ? 'down' : 'up') : i ? 'left' : 'right'));
  };
  return { node, primary: 'back', back: 'back', enter: paint, repaint: paint };
}

const SAY = { point: 'By screen: push where you want to go and the kart faces that way at once. It slides a little the old way first; how much depends on the floor.', wheel: 'By kart: right always turns the kart to its own right, whichever way it faces. On a stick or a thumb any push drives and pulling back reverses; on the keys, up is the gas and down the brake.' };
const STEER = [['point', 'By screen'], ['wheel', 'By kart']].map(([k, a]) => `<button type="button" class="pf-btn" data-scheme="${k}">${a}</button>`).join('');
export function createSettings(app) {
  const seg = (name, list) => `<div class="pc-seg pf-seg" role="group" aria-label="${name}">${list.join('')}</div>`, set = (name, body, cls = '') => `<div class="pc-set ${cls}"><b class="pf-label">${name}</b>${body}</div>`;
  const node = el(`<section class="pc-screen pc-settings"><div class="pc-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1><div class="pc-sets">${row('music', 'Music')}${row('fx', 'Effects')}${set('Steering', seg('Steering', [STEER]) + '<p class="pc-steer"></p>', 'is-wide')}${set('Match', seg('Match', RULE.mins.map((n) => `<button type="button" class="pf-btn" data-mins="${n}">${n} min</button>`)))}${set('Shake', seg('Screen shake', [[0, 'Off'], [0.5, 'Some'], [1, 'Full']].map(([v, a]) => `<button type="button" class="pf-btn" data-shake="${v}">${a}</button>`)))}${set('Picture', seg('Picture', ['Cool', 'Nice', 'Sharp'].map((a, i) => `<button type="button" class="pf-btn" data-q="${i}">${a}</button>`)))}${set('Show keys', seg('Show the keys', [[1, 'At the start'], [0, 'Never']].map(([v, a]) => `<button type="button" class="pf-btn" data-keys="${v}">${a}</button>`)))}</div><div class="pf-row pc-foot">${btn('back', 'Done', 'mint')}</div></div></section>`), levels = sliders(app, node), S = app.save;
  const near = (v) => [0, 0.5, 1].reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)), chosen = (d) => (d.scheme ? d.scheme === S.scheme : d.mins ? +d.mins === S.mins : d.shake ? +d.shake === near(num(S.shake, 1)) : d.q ? +d.q === S.quality : d.keys ? (d.keys === '1') === (S.keys !== false) : false);
  const paint = () => { levels(); for (const b of node.querySelectorAll('.pc-seg .pf-btn')) { const on = chosen(b.dataset); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } setText(node.querySelector('.pc-steer'), SAY[S.scheme] || SAY.point); };
  node.addEventListener('click', (e) => { const b = e.target.closest('.pc-seg .pf-btn'); if (!b) return; const d = b.dataset; if (d.q) app.setQuality(+d.q); else { if (d.scheme) S.scheme = d.scheme; else if (d.mins) S.mins = +d.mins; else if (d.shake) S.shake = FEEL.shake = +d.shake; else if (d.keys) S.keys = d.keys === '1'; app.saveNow(); } paint(); }); return { node, primary: 'back', back: 'back', enter: paint };
}
