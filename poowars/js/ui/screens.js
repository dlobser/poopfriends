// The small screens: loading, title, pause, result, how to play, settings. (Setting up a match is setup.js.) Still pictures, all of them (HEAT).
// How they are built comes from poodrain/js/ui/screens.js.
import { el, btn, any, num, clamp01, coarse, cap, ICON, setText } from './dom.js';
import { fillPics, animalName, picTag, pooSVG, TOILET } from './art.js';
import { FOOD, FOOD_IDS } from '../core/catalog.js';
import { createLogo } from './logo.js';

const SILLY = ['Lifting the lid', 'Rolling out the clay', 'Nailing the stalls together', 'Painting the doors', 'Digging the holes', 'Asking the ducks to move', 'Holding it in', 'Counting the sheets. Two-ply'];
export function createLoading() {
  const node = el(`<section class="sw-screen sw-loading pf-table"><div><h1 class="pf-title pink">Stall Wars</h1><p class="sw-silly">${SILLY[0]}...</p>
    <div class="sw-load"><u><i></i></u><b>${pooSVG('cow')}</b></div><p class="sw-note"></p></div></section>`);
  const line = node.querySelector('.sw-silly'), bar = node.querySelector('u i'), poo = node.querySelector('b'), note = node.querySelector('.sw-note'); let f0 = 0, at = 0, turn = 0;
  return {
    node, enter() { f0 = 0; this.progress(0.02, ''); },
    progress(f, label) { f0 = Math.max(f0, clamp01(num(f))); bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; poo.style.left = `${f0 * 88}%`; if (label) note.textContent = label; const t = performance.now(); if (t - at > 1600) { at = t; line.textContent = SILLY[turn++ % SILLY.length] + '...'; } },
  };
}
/** Only where the browser can, and only for fingers (index.js shows it). */
const FULL = `<button type="button" class="pf-btn icon sky sw-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;

export function createTitle(app) {
  const node = el(`<section class="sw-screen sw-title"><div class="sw-title-name"></div>
    <div class="sw-title-go">${btn('two', 'Two players', 'pink lg')}${btn('one', 'One player', 'yel lg')}<div class="sw-more">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>${FULL}</section>`);
  if (window.pfClay) node.prepend(window.pfClay.home());      // the way back to the main page: the kit's own, first thing in the menu
  node.querySelector('.sw-title-name').append(createLogo());
  return { node, get primary() { return app.save.last && app.save.last.two === false ? 'one' : 'two'; } };
}

export function createPause(app) {
  const node = el(`<section class="sw-screen sw-pause"><div class="sw-box pf-slab"><h1 class="pf-plate big">Paused</h1>
    <div class="pf-col">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div><p class="sw-where"></p></div>${FULL}</section>`);
  return { node, primary: 'resume', back: 'resume', enter() { const p = app.play, st = app.world && app.world.state; setText(node.querySelector('.sw-where'), p ? `${p.level.name}. ${p.wins > 1 ? `Round ${st.round}, first to ${p.wins}` : 'One round'}.` : ''); } };
}

const YAY = ['A clean win. Not literally.', 'The bathroom is theirs.', 'Somebody open a window.', 'Flushed with victory.'], AWW = ['Beaten by a calculator.', 'It never even needed to go.', 'The computer is not sorry.'];
export function createResult(app) {
  const node = el(`<section class="sw-screen sw-result"><div class="sw-result-in"><h1 class="pf-plate big yel"></h1><p class="sw-why"></p><div class="sw-pair"></div>
    <div class="pf-row wrap sw-foot">${btn('rematch', 'Rematch', 'pink lg')}${btn('setup', 'Change things', 'yel lg')}${btn('title', 'Menu', 'lg')}</div></div></section>`), q = (s) => node.querySelector(s);
  return {
    node, primary: 'rematch', back: 'title',
    enter(r) {
      r = r || app.result; if (!r) return; const w = r.winner, P = r.players, lone = P.filter((p) => !(p.cpu > 0)).length === 1, me = (i) => lone && !(P[i].cpu > 0);
      setText(q('h1'), w < 0 ? 'Nobody wins' : me(w) ? 'You win!' : `${P[w].name} wins!`); setText(q('.sw-why'), w < 0 ? 'Both of you went down. Romantic.' : any(lone && !me(w) ? AWW : YAY));
      q('.sw-pair').innerHTML = P.map((p, i) => `<div class="sw-one pf-slab is-p${i} ${w === i ? 'is-won' : ''}">${picTag('face.' + p.animal)}<h2>${p.name}</h2><small>${animalName(p.animal)}</small><div class="pf-stat"><span class="pf-num">${r.rounds[i]}</span><span class="pf-label">${r.rounds[i] === 1 ? 'round won' : 'rounds won'}</span></div></div>`).join(''); fillPics(node);
    },
  };
}

/* ------------------------------------------------------------------ how to play: pictures over words */
const PIC = (body) => `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="M-200-200H400V400H-200z" fill="#8fcfd6"/>${body}</svg>`;
const POO = (x, y, k = 0.42, id = 'cow') => pooSVG(id).replace('<svg ', `<svg x="${x - 50 * k}" y="${y - 50 * k}" width="${100 * k}" height="${100 * k}" `);
const BOG = (x, y, k) => TOILET.replace('<svg ', `<svg x="${x}" y="${y}" width="${64 * k}" height="${64 * k}" `);
const LINE = (d, c = '#fff6d8', w = 7, more = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none" ${more}/>`, DOTS = 'stroke-dasharray="1 14"';
const DIRT = (d) => `<path d="${d}V400H-200z" fill="#8a5a38"/><path d="${d}" fill="none" stroke="#6fae4e" stroke-width="13"/>`, FLAT = 'M-200 158H400';
const HUT = (x, c, whole = true) => `<g fill="${c}" stroke="#3b1a33" stroke-opacity=".35" stroke-width="2"><rect x="${x}" y="78" width="9" height="38" rx="2"/><rect x="${x}" y="116" width="9" height="38" rx="2"/>${whole ? `<rect x="${x + 72}" y="78" width="9" height="38" rx="2"/><rect x="${x + 72}" y="116" width="9" height="38" rx="2"/><rect x="${x - 8}" y="68" width="97" height="10" rx="3"/>` : `<rect x="${x + 80}" y="120" width="9" height="38" rx="2" transform="rotate(64 ${x + 84} 139)"/><rect x="${x + 6}" y="70" width="97" height="10" rx="3" transform="rotate(36 ${x + 50} 75)"/>`}</g>`;
const CARDS = [
  ['Pull and let go', '', PIC(`${DIRT(FLAT)}<path d="M118 158v-46m-14-20 14 24 14-24" stroke="#c98a52" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${LINE('M106 92 48 120 130 92', '#f0227a', 6)}${LINE('M126 82Q160 48 208 36', '#fff6d8', 8, DOTS)}${POO(48, 118, 0.42)}`)],
  ['Wreck the stall', 'Planks soak up most of a blast. Your own stall lets your poo out.', PIC(`${DIRT(FLAT)}${BOG(92, 104, 0.85)}${HUT(74, '#7cc9c4', false)}<g fill="#ffd566"><path d="M58 40l10 20 20-8-8 20 20 10-20 10 8 20-20-8-10 20-10-20-20 8 8-20-20-10 20-10-8-20 20 8z"/></g>${POO(58, 82, 0.4)}`)],
  ['Then the friend', 'Out of health, or down a hole: you win the round.', PIC(`${DIRT('M-200 158H60Q100 214 140 158H400')}<g transform="translate(66 34)"><rect width="72" height="15" rx="7" fill="#2a1026"/><rect x="3" y="3" width="20" height="9" rx="4" fill="#ff5a46"/></g><g transform="translate(62 66) scale(.8)">FACE</g>`)],
  ['Mind the wind', 'It changes every turn. The number says how hard it blows.', PIC(`${DIRT(FLAT)}${LINE('M20 58h108m-26-22 28 22-28 22', '#fff6d8', 11)}<text x="162" y="74" font-size="46" font-weight="900" text-anchor="middle" fill="#2a1026" font-family="Trebuchet MS,sans-serif">7</text>${[[34, 104], [84, 122], [140, 100], [176, 130]].map(([x, y]) => `<rect x="${x}" y="${y}" width="17" height="12" rx="2" fill="#fffaf0" transform="rotate(${x} ${x} ${y})"/>`).join('')}`)],
];
export function createHow(app) {
  const face = el(picTag('face.penguin')), node = el(`<section class="sw-screen sw-how"><h1 class="pf-plate big">How to play</h1><div class="sw-cards">${CARDS.map(([t, s, p], i) => `<article class="pf-slab"><div class="sw-card-pic">${p.replace('FACE', '')}${i === 2 ? picTag('face.penguin', 'sw-how-face') : ''}</div><h3>${t}</h3><p ${i ? '' : 'class="sw-how-pull"'}>${s}</p></article>`).join('')}</div>
    <div class="sw-picks pf-slab"><h3>Cards: hit things, pick one, keep it for the match</h3>${FOOD_IDS.map((k) => `<span>${picTag('food.' + k)}${FOOD[k].card}</span>`).join('')}</div><p class="sw-line"></p><div class="pf-row sw-foot">${btn('back', 'Got it', 'pink')}</div></section>`);
  const paint = () => {
    const how = app.how();
    setText(node.querySelector('.sw-how-pull'), how === 'pad' ? 'Left stick pulls, A lets go. Far back flies far.' : 'Drag back from anywhere. Far back flies far.');
    const s = how === 'pad' ? 'D-pad: shuffle, or fine aim while pulling. B puts it back. X Y RB eat a snack. LB shows the whole place. A again in the air: a trick.' : how === 'touch' ? 'Arrows: shuffle. Tap while it flies: a trick. Two fingers: look around.' : `${cap('A')}${cap('D')} shuffle. Click or ${cap('Space')} while it flies: a trick. Right drag: look around. ${cap('V')} the whole place.`;
    node.querySelector('.sw-line').innerHTML = s;
  };
  return { node, primary: 'back', back: 'back', enter() { paint(); fillPics(node); }, repaint: paint };
}

export function createSettings(app) {
  const row = (k, name) => `<div class="sw-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const pick = (name, key, list) => `<div class="sw-set"><b class="pf-label">${name}</b><div class="sw-seg pf-seg" role="group" aria-label="${name}">${list.map(([v, a, b]) => `<button type="button" class="pf-btn" data-${key}="${v}">${a}<small>${b}</small></button>`).join('')}</div></div>`;
  const node = el(`<section class="sw-screen sw-settings"><div class="sw-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1>${row('music', 'Music')}${row('fx', 'Effects')}
    ${pick('Picture', 'q', [[0, 'Cool', 'saves the battery'], [1, 'Nice', 'most of us'], [2, 'Sharp', 'every drip']])}${pick('Shot clock', 'clock', [[1, '30 seconds', 'then you lose the turn'], [0, 'Off', 'take all day']])}
    <p class="sw-note2"></p><div class="pf-row">${btn('back', 'Done', 'mint')}</div></div></section>`);
  const vol = (k) => num(app.save.vol[k], 0.7), rude = () => app.audio.play && app.audio.play('click');
  const on = (sel, f) => { for (const b of node.querySelectorAll(sel)) { const y = f(b); b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); } };
  const paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; setText(r.closest('.sw-set').querySelector('output'), v ? String(v) : 'off'); }
    on('[data-q]', (b) => +b.dataset.q === app.save.quality); on('[data-clock]', (b) => !!+b.dataset.clock === app.save.clock); setText(node.querySelector('.sw-note2'), app.world && !!app.world.clock !== app.save.clock ? 'The clock changes with the next match.' : '');
  };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) { app.setVolume(k, e.target.value / 10); paint(); } });
  node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx') rude(); });
  node.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]'), c = e.target.closest('[data-clock]');
    if (v) { const [k, d] = v.dataset.vol.split(' '); app.setVolume(k, clamp01(Math.round(vol(k) * 10 + +d) / 10)); if (k === 'fx') rude(); } if (b) app.setQuality(+b.dataset.q); if (c) app.setClock(!!+c.dataset.clock); if (v || b || c) paint();
  });
  return { node, primary: 'back', back: 'back', enter: paint };
}
