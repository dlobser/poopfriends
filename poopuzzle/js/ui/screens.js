// The small screens: loading, title, pause, result, how to play, settings, the keys. (Choosing a friend is in setup.js.)
import { el, btn, any, num, clamp01, coarse, onCoarse, many, ICON, cap, setText, setOn } from './dom.js';
import { fillPics, pooSVG, ROLL, foodAt, animalName, picTag } from './art.js';
import { ANIMALS, ANIMAL_IDS } from '../core/catalog.js';
import { ACTS, ACT_NAME, SETS, isFixed } from './keys.js';
import { createLogo } from './logo.js';
import { duel } from './duel.js';
import { hasPad, onPads, padCount, PAD_ROW, PAD_ALL } from './pads.js';

const SILLY = ['Holding it in', 'Rolling out the clay', 'Icing the donuts', 'Counting the peas', 'Teaching the corn to come back', 'Bending the pipes', 'Counting the sheets. Two-ply', 'Putting the lid down. Putting it up again',
  'Asking the hippo to face the other way', 'Unblocking something. Do not ask', 'Lighting a match', 'Hiding the plunger', 'Washing hands. Briefly'];

/** Behind the menus: a sheet of clay, two fat pipes and what has got out of them. Plain shapes, so there is nothing to wait for. */
export const createBackdrop = () => el(`<div class="bu-back pf-table" hidden><i class="bu-pipe pf-slab"></i><i class="bu-pipe pf-slab is-right"></i>
  <svg viewBox="0 0 1600 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 138Q140 68 300 128T640 118 1000 138 1330 108 1600 138V300H0z" fill="#a06a40"/><path d="M0 150Q140 80 300 140T640 130 1000 150 1330 120 1600 150V300H0z" fill="#7a4a2a"/></svg></div>`);

export function createLoading() {
  const node = el(`<section class="bu-screen bu-loading pf-table"><div>
    <h1 class="pf-title">Backed Up</h1><p class="bu-silly">${SILLY[0]}...</p>
    <div class="bu-load"><u><i></i></u><b>${pooSVG('cow')}</b></div><p class="bu-loadnote"></p></div></section>`);
  const line = node.querySelector('.bu-silly'), bar = node.querySelector('u i'), poo = node.querySelector('b'), note = node.querySelector('.bu-loadnote');
  let at = 0, turn = 0, f0 = 0, timer = 0;
  const next = () => { const t = Date.now(); if (t - at < 1900) return; at = t; turn = (turn + 1 + Math.floor(Math.random() * (SILLY.length - 1))) % SILLY.length; line.textContent = SILLY[turn] + '...'; };
  return {
    node,
    enter() { note.textContent = ''; f0 = 0; this.progress(0.02, ''); at = Date.now(); clearInterval(timer); timer = setInterval(next, 700); },
    leave() { clearInterval(timer); },
    progress(f, label) { f0 = Math.max(f0, clamp01(num(f))); bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; poo.style.left = `${f0 * 88}%`; if (label) note.textContent = label; next(); },
  };
}

/** Only where the browser can, and only for fingers (index.js shows it). */
const FULL = `<button type="button" class="pf-btn icon sky bu-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;

export function createTitle(app) {
  const node = el(`<section class="bu-screen bu-title"><div class="bu-title-name"></div>
    <div class="bu-title-go">${btn('one', 'One player', 'pink lg')}${btn('two', 'Two players', 'lg')}<nav class="pf-row bu-links">${btn('how', 'How to play')}${btn('settings', 'Settings')}</nav></div>
    <div class="bu-title-pic"></div>${FULL}</section>`);
  if (window.pfClay) node.prepend(window.pfClay.home());      // the way back to the main page: the kit's own, first thing in the menu
  node.querySelector('.bu-title-name').append(createLogo()); const pic = node.querySelector('.bu-title-pic');
  const two = node.querySelector('[data-act=two]'), say = () => { two.innerHTML = coarse() && padCount() < 2 ? `Two players<small>needs ${padCount() ? 'one more controller' : 'a keyboard'}</small>` : 'Two players'; }; onCoarse(say); onPads(say);
  return {
    node, get primary() { return app.save && app.save.last && app.save.last.mode === 'two' && (!coarse() || padCount() > 1) ? 'two' : 'one'; },
    enter() { say(); const a = any(ANIMAL_IDS), b = any(ANIMAL_IDS.filter((x) => x !== a)); pic.replaceChildren(duel(a, b, 0.42)); },
  };
}

/* ------------------------------------------------------------------ pause */
const handsOf = (i) => (i === 0 ? 'left hand' : 'right hand');
export function keyRow(keys, i) { const k = (a) => cap(keys.of(i, a)); return `<span>${k('left')}${k('right')} move</span><span>${k('ccw')}${k('cw')} turn</span><span>${k('down')} faster</span><span>${k('drop')} drop</span>`; }
export const THUMB = '<span><b>Drag</b> to move</span><span><b>Tap</b> to turn</span><span><b>Flick down</b> to drop</span>';

export function createPause(app, keys) {
  const node = el(`<section class="bu-screen bu-pause"><div class="bu-box pf-slab"><h1 class="pf-plate big">Paused</h1>
    <div class="pf-col bu-menu">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div>
    <div class="bu-sides"></div></div>${FULL}</section>`);
  const sides = node.querySelector('.bu-sides'); let last = null;
  const it = {
    node, primary: 'resume', back: 'resume',
    enter(g) {
      last = g; g = g || app.game || {}; const two = g.mode === 'two', f = g.friends || [];
      sides.innerHTML = f.map((a, p) => `<div class="bu-side pf-slab sunk is-p${p}">${picTag('face.' + a)}<div><b>${animalName(a)}${two ? `, ${hasPad(p, true) ? `controller ${p + 1}` : handsOf(p)}` : p ? '' : ', you'}</b><small>${(ANIMALS[a] || {}).attackName || ''}. ${(ANIMALS[a] || {}).text || ''}</small>${two ? `<p class="bu-keyline">${hasPad(p, true) ? PAD_ROW : keyRow(keys, p)}</p>` : p ? '' : `<p class="bu-keyline">${hasPad(0, false) ? PAD_ROW : coarse() ? THUMB : keyRow(keys, 2)}</p>`}</div></div>`).join('');
      fillPics(sides);
    },
  };
  onPads(() => { if (!node.hidden) it.enter(last); });
  return it;
}

/* ------------------------------------------------------------------ the result of a match */
const WON = ['Flushed with success.', 'Somebody fetch a mop.', 'A clean win. Sort of.', 'That will take some scrubbing.'], LOST = ['It happens to everybody.', 'Hold your nose and try again.', 'You will want a towel.', 'It washes out. Mostly.'];
export function createResult(app) {
  const node = el(`<section class="bu-screen bu-result"><div class="bu-result-pic"></div><div class="bu-result-say"><h1 class="pf-plate big yel"></h1><p class="bu-line"></p>
    <div class="bu-table pf-slab"></div><div class="pf-row wrap bu-foot"></div></div></section>`);
  const q = (s) => node.querySelector(s); let first = 'menu';
  return {
    node, get primary() { return first; }, back: 'menu',
    enter(r) {
      r = r || app.result || {}; const f = r.friends || ['rabbit', 'cow'], two = r.mode === 'two', w = r.champion === 1 ? 1 : 0, won = !!r.won, wins = r.wins || [0, 0], pair = (k) => (Array.isArray(r[k]) ? r[k] : [0, 0]).map((v) => Math.round(num(v))), name = (p) => animalName(f[p]);
      q('.bu-result-pic').replaceChildren(duel(f[w], f[1 - w], 1));
      setText(q('h1'), two ? `${name(w)} wins!` : r.top ? 'Top of the heap!' : won ? 'You win!' : `${name(1)} wins`);
      setText(q('.bu-line'), two ? `Player ${w + 1} takes it. ${any(WON)}` : r.top ? `${name(0)} has backed up every last friend.` : any(won ? WON : LOST));
      const row = (label, v, say = (x) => x) => `<div role="row"><b class="${v[0] > v[1] ? 'is-best' : ''}">${say(v[0])}</b><span>${label}</span><b class="${v[1] > v[0] ? 'is-best' : ''}">${say(v[1])}</b></div>`, rolls = (n) => (n > 0 ? `<i class="bu-rolls">${ROLL.repeat(Math.min(5, n))}</i>` : '0');
      q('.bu-table').innerHTML = `<div role="row" class="is-head"><b>${picTag('face.' + f[0])}</b><span>${two ? 'Player 1 and player 2' : `You and ${name(1)}`}</span><b>${picTag('face.' + f[1])}</b></div>${row('Rounds', wins, rolls)}${row('Longest chain', pair('best'))}${row('Bites digested', pair('cleared'))}${row('Poop sent', pair('sent').map((v) => Math.round(v / 4)), (v) => many(v, 'square'))}`;
      const next = !two && r.hasNext && r.ladder && r.ladder[r.rung + 1];
      first = next ? 'next' : won && !two && r.top ? 'setup' : 'again';
      q('.bu-foot').innerHTML = (next ? btn('next', `Next: ${animalName(next.friend)}`, 'pink lg') : '') + btn('again', two ? 'Again!' : won ? 'Play that again' : 'Try again', first === 'again' ? 'pink lg' : '') + btn('setup', two ? 'Change friends' : first === 'setup' ? 'Pick another friend' : 'Change friend', first === 'setup' ? 'pink' : '') + btn('menu', 'Menu');
      fillPics(node);
    },
  };
}

/* ------------------------------------------------------------------ how to play: pictures over words */
const S = (body) => `<svg viewBox="0 0 320 170" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${body}</svg>`;
const C = 34, X = (c, x0) => x0 + c * C, Y = (r) => 150 - (r + 1) * C;
/** a bit of a well: columns from the left, each a string from the floor up. r red, y corn, g pea, b berry, k crust */
const LET = { r: 'chili', y: 'corn', g: 'pea', b: 'berry', d: 'donut', k: 'crust', q: 'cube' };
const well = (cols, x0) => `<path d="M${x0 - 7} -30V${152}q0 8 8 8H${x0 + cols.length * C - 1}q8 0 8-8V-30" fill="#2c1c2b" stroke="#e9ddc6" stroke-width="8"/>${cols.map((s, c) => [...s].map((ch, r) => (LET[ch] ? foodAt(LET[ch], X(c, x0) + 1, Y(r) + 1, C - 2) : '')).join('')).join('')}`;
const ARROW = (d, c = '#ffd566') => `<path d="${d}" transform="translate(2.500 4)" stroke="#300e28" stroke-opacity=".62" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${d}" stroke="${c}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const BURST = (x, y, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0-34l8 20 20-10-10 20 22 8-22 7 10 20-20-9-8 21-8-21-20 9 10-20-22-7 22-8-10-20 20 10z" fill="#ffe28a" opacity=".85"/>`;
const WET = (d) => `<path d="${d}" fill="#8a5a34"/>`, SHINE = (d) => `<path d="${d}" stroke="#d9a06a" stroke-width="5" stroke-linecap="round" fill="none"/>`;
const RINGS = (list) => list.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="19" fill="none" stroke="#fff" stroke-width="4"/>`).join('');
const mid = (c, r, x0) => [X(c, x0) + C / 2, Y(r) + C / 2];
const PADS = [
  ['Move it, turn it, drop it', '', S(`${well(['yy', 'g', '', 'b'], 92)}${foodAt('chili', 160, 8, 34)}${foodAt('pea', 160, -26, 34)}${ARROW('M146 26H112m12-11-12 11 12 11')}${ARROW('M210 26h34m-12-11 12 11-12 11')}${ARROW('M177 52v36m-11-12 11 12 11-12')}<g transform="translate(262 10)">${ARROW('M0 30A20 20 0 1 1 26 44m-2-15 2 15-14 4', '#ff8cbc')}</g>`)],
  ['Four of a colour go', 'Touching side by side or one on top of the other.', S(`${well(['ggy', 'gb', 'g', 'yb', 'b'], 74)}${RINGS([mid(0, 0, 74), mid(0, 1, 74), mid(1, 0, 74), mid(2, 0, 74)])}`.replace('gb', 'gb'))],
  ['Chains send more', 'What falls makes another four? Each step sends far more next door.', S(`${well(['yr', 'yr', 'b'], 10)}${BURST(44, 100, 0.9)}${ARROW('M128 60Q158 14 190 44m-1-17 1 17-17 1')}${well(['bg', 'g', 'yb'], 206)}${WET('M203 50q12-10 34-6t34 0 37 2v52h-34v-34q-20 8-34 4v32h-34v-34q-5-8-3-16z')}${SHINE('M212 52q12-5 24-2')}<text x="150" y="96" class="bu-pad-x">x3</text>`)],
  ['Flush the puddle', 'Drop bites in it. A four in the wet pulls the plug.', S(`${well(['yg', 'r', 'rr', 'bg'], 92)}${WET('M126 72q16-8 34 0t34-1V116h-34V116h-34z')}${foodAt('chili', 127, 46, 33)}${SHINE('M134 78q9-4 16 0')}${ARROW('M143 -6V34m-11-12 11 12 11-12')}<path d="M206 96a26 14 0 1 1 40 12 18 9 0 1 1-28-10 9 5 0 1 1 14 6" transform="translate(28 -20)" stroke="#5fd6d0" stroke-width="8" stroke-linecap="round" fill="none"/>`)],
  ['Too late? It dries', 'Crust stays put until a four goes right next to it.', S(`${well(['k', 'k', 'kbb', 'gbb'], 92)}${BURST(177, 100, 0.8)}<circle cx="42" cy="66" r="28" fill="#fbf5e8" stroke="#c9b48e" stroke-width="6"/><path d="M42 48v18l12 9" stroke="#2a1026" stroke-width="6" stroke-linecap="round" fill="none"/>`)],
  ['Full to the top? You lose', 'Best of three. The winner sits on your box. You know the rest.', '<div class="bu-pad-duel"></div>'],
];
export function createHow(app, keys) {
  const node = el(`<section class="bu-screen bu-how"><h1 class="pf-plate big">How to play</h1><div class="bu-pads">${PADS.map(([t, s, p]) => `<article class="pf-slab"><div class="bu-pad-pic">${p}</div><h3>${t}</h3><p>${s}</p></article>`).join('')}</div>
    <div class="pf-row bu-foot">${btn('back', 'Got it', 'pink')}</div></section>`);
  const line = node.querySelector('article p'), paint = () => { line.className = 'bu-keyline'; line.innerHTML = hasPad(0, false) ? PAD_ROW : coarse() ? THUMB : keyRow(keys, 2); };
  onPads(() => { if (!node.hidden) paint(); });
  onCoarse(() => { if (!node.hidden) paint(); });
  return { node, primary: 'back', back: 'back', enter() { paint(); const h = node.querySelector('.bu-pad-duel'), g = app.game && app.game.friends; h.replaceChildren(duel(g ? g[0] : 'elephant', g ? g[1] : 'rabbit', 0.5)); } };
}

/* ------------------------------------------------------------------ settings */
export function createSettings(app) {
  const row = (k, name) => `<div class="bu-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="bu-screen bu-settings"><div class="bu-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1>
    ${row('music', 'Music')}${row('fx', 'Effects')}
    <div class="bu-set" data-row="q"><b class="pf-label">Picture</b><div class="bu-seg pf-seg" role="group" aria-label="Picture">${[['Quick', 'old laptops'], ['Nice', 'most of us'], ['Glorious', 'every drip']].map(([a, b], i) => `<button type="button" class="pf-btn" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <div class="pf-row wrap">${btn('keys', 'Change the keys')}${btn('back', 'Done', 'mint')}</div></div></section>`);
  const vol = (k) => num(app.save && app.save.vol && app.save.vol[k], 0.7);
  const paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.bu-set').querySelector('output').textContent = v || 'off'; }
    const quality = num(app.save && app.save.quality, 1); node.querySelector('[data-row=q]').hidden = !app.setQuality;
    for (const b of node.querySelectorAll('[data-q]')) { const on = +b.dataset.q === quality; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  };
  const set = (k, v) => { if (app.setVolume) app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); });
  node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx' && app.audio && app.audio.play) app.audio.play('digest', { step: 2 }); });
  node.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]');
    if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); if (k === 'fx' && app.audio && app.audio.play) app.audio.play('digest', { step: 2 }); }
    if (b && app.setQuality) { app.setQuality(+b.dataset.q); paint(); }
  });
  return { node, primary: 'back', back: 'back', enter: paint };
}

/** Changing the keys. While it waits for one it takes the whole keyboard (index.js asks take() first). */
export function createKeysScreen(app, keys) {
  const HEAD = [['Player 1', 'one player as well'], ['Player 2', 'one player as well'], ['One player', 'on top of the others']], HELLO = 'Choose one, then press its new key.', hello = () => (padCount() ? PAD_ALL : HELLO);
  const node = el(`<section class="bu-screen bu-keyset"><h1 class="pf-plate big">Keys</h1><div class="bu-binds">${Array.from({ length: SETS }, (_, i) => `<div class="bu-bind pf-slab is-p${i}"><h3>${HEAD[i][0]}<small>${HEAD[i][1]}</small></h3>${ACTS.map((a) => `<button type="button" class="pf-item" data-bind="${i} ${a}"><span>${ACT_NAME[a]}</span><kbd class="pf-key"></kbd></button>`).join('')}</div>`).join('')}</div>
    <p class="bu-line pf-toast" aria-live="polite">${HELLO}</p><div class="pf-row bu-foot">${btn('usual', 'The usual keys')}${btn('back', 'Done', 'mint')}</div></section>`);
  const note = node.querySelector('.bu-line'), binds = [...node.querySelectorAll('[data-bind]')]; let wait = null;
  const paint = (text) => { if (text) setText(note, text); for (const b of binds) { const [i, a] = b.dataset.bind.split(' '), on = !!wait && wait.i === +i && wait.a === a; setOn(b, 'on', on); setText(b.lastElementChild, on ? '...' : keys.of(+i, a)); } };
  const who = (i, a) => `${HEAD[i][0]}, ${ACT_NAME[a].toLowerCase()}`;
  keys.onChange(() => { if (!node.hidden) paint(); }); onPads(() => { if (!node.hidden && !wait) paint(hello()); });
  node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bind]'), u = e.target.closest('[data-act=usual]'); if (u) { wait = null; keys.reset(); paint('Back to the usual keys.'); } if (!b) return;
    const [i, a] = b.dataset.bind.split(' '); wait = { i: +i, a }; paint(`Press the new key for ${who(+i, a)}. ${hasPad(0, false) ? 'B' : 'Esc'} leaves it as it was.`);
  });
  return {
    node, primary: 'back', back: 'back', enter() { wait = null; paint(hello()); }, leave() { wait = null; },
    /** true = the key was meant for this */
    take(code) {
      if (!wait) return false; const { i, a } = wait; if (code === 'Escape') { wait = null; paint(hello()); return true; }
      if (isFixed(code)) { paint('The game keeps that one for itself. Press another, or Esc.'); return true; }
      wait = null; const had = keys.bind(i, a, code); paint(`${who(i, a)} is now ${keys.label(code)}.${had ? ` ${who(had.set, had.act)} is now ${keys.of(had.set, had.act)}.` : ''}`); return true;
    },
  };
}

