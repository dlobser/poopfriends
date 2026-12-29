// The small screens: loading, title, pause, how to play, settings.
import { el, btn, any, num, clamp01, coarse, onCoarse, pad, vs, many, ICON, setText, setOn } from './dom.js';
import { fillPics, setPic, pooSVG, TOILET, foodSVG, animalName, pooText, picTag } from './art.js';
import { ANIMALS, ANIMAL_IDS } from '../core/catalog.js';
import { createLogo } from './logo.js';

const SILLY = ['Holding it in', 'Rolling out the clay', 'Mowing the green', 'Polishing the seats', 'Feeding everyone beans', 'Warming up the caddie', 'Counting the sheets. Two-ply', 'Putting the lid down. Putting it up again',
  'Asking the hippo to face the other way', 'Unblocking something. Do not ask', 'Lighting a match', 'Planting the flag', 'Washing hands. Briefly', 'Filling the ponds'];

/** A clay green behind the menus, plain shapes so there is nothing to wait for. */
export const createBackdrop = () => el(`<div class="pf-table pg-back" hidden>
  <svg viewBox="0 0 1600 420" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120Q260 20 560 110T1120 80t480 40v300H0z" fill="#6fae9c"/><path d="M0 210Q330 90 700 200t900-20v240H0z" fill="#5f9c48"/><path d="M0 200Q330 80 700 190t900-20v26q-530-90-900 20T0 228z" fill="#8cc456"/><path d="M0 320q420-90 860-20t740-10v130H0z" fill="#8c5636"/><path d="M0 306q420-90 860-20t740-10v34q-300 60-740 10T0 344z" fill="#78b04a"/></svg></div>`);

export function createLoading() {
  const node = el(`<section class="pf-table pg-screen pg-loading"><div>
    <h1 class="pf-title yel">Poo Golf</h1><p class="pg-silly">${SILLY[0]}...</p>
    <div class="pg-load"><u><i></i></u><b>${pooSVG('cow')}</b><span>${TOILET}</span></div><p class="pg-loadnote"></p></div></section>`);
  const line = node.querySelector('.pg-silly'), bar = node.querySelector('u i'), poo = node.querySelector('b'), note = node.querySelector('.pg-loadnote');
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
const FULL = `<button type="button" class="pf-btn icon pg-round sky pg-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;

/** Eight heads to choose from. */
const picker = (cls = '') => `<div class="pf-list grid pg-pick ${cls}" role="radiogroup" aria-label="Your golfer">${ANIMAL_IDS.map((a) => `<button type="button" role="radio" class="pf-item" data-animal="${a}" aria-label="${ANIMALS[a].name}, ${ANIMALS[a].animal}">${picTag('face.' + a)}</button>`).join('')}</div>`;
function wirePicker(node, app, after) {
  const paint = () => { const me = app.save && app.save.animal; for (const b of node.querySelectorAll('[data-animal]')) { const on = b.dataset.animal === me; setOn(b, 'on', on); b.setAttribute('aria-checked', on); } };
  node.addEventListener('click', (e) => { const b = e.target.closest('[data-animal]'); if (!b || b.disabled) return; if (app.setAnimal) app.setAnimal(b.dataset.animal); if (app.audio && app.audio.play) app.audio.play('yum', { step: ANIMAL_IDS.indexOf(b.dataset.animal) }); paint(); after(); });
  return paint;
}
const standing = (s) => { const T = (s && s.total) || {}, d = num(T.strokes) - num(T.par); return num(T.holes) ? `${d ? vs(d) : 'Level par'} after ${many(T.holes, 'hole')}` : ''; };

export function createTitle(app) {
  const node = el(`<section class="pg-screen pg-title"><div class="pg-title-name"></div>
    <div class="pg-title-go"><button type="button" class="pf-btn lg pink" data-act="play"></button><p class="pf-toast pg-sofar"></p></div>
    <div class="pf-slab pg-title-who">${picker()}<p class="pg-who"><i class="pg-pic"></i><span><b></b><small></small></span></p></div>
    <nav class="pg-links">${btn('new', 'New course')}${btn('card', 'Card')}${btn('how', 'How to play')}${btn('settings', 'Settings')}</nav>
    ${FULL}
    <div class="pf-table veil pg-sure" hidden><div class="pf-slab"><h2 class="pf-plate big yel">Flush this course?</h2><p></p><div class="pg-pair">${btn('keep', 'Keep it')}${btn('flush', 'Flush it', 'pink')}</div></div></div></section>`);
  const q = (s) => node.querySelector(s), sure = q('.pg-sure'), pic = q('.pg-who .pg-pic');
  if (window.pfClay) node.prepend(window.pfClay.home());      // the way back to the main page: here and nowhere else
  q('.pg-title-name').append(createLogo());
  const who = () => { const a = (app.save && app.save.animal) || 'rabbit'; setPic(pic, 'poo.' + a); setText(q('.pg-who b'), `${animalName(a)}, ${(ANIMALS[a] || {}).title || ''}`); setText(q('.pg-who small'), pooText(a)); };
  const paint = wirePicker(node, app, who);
  const line0 = () => (pad() ? 'Left stick pulls back, A lets go. Get it in the toilet' : 'Drag back, let go, and get it in the toilet'), sofar = () => { const line = standing(app.save || {}); setText(q('.pg-sofar'), line ? `You are ${line.replace(/^Level/, 'level')}` : line0()); };
  onCoarse(() => { if (!node.hidden) sofar(); });
  const used = () => { const s = app.save || {}; return num(s.hole, 1) > 1 || num(s.strokes) > 0; };
  return {
    node, get primary() { return sure.hidden ? 'play' : 'keep'; }, get back() { return sure.hidden ? '' : 'keep'; },
    enter() {
      const s = app.save || {}; sure.hidden = true;
      setText(q('[data-act=play]'), used() ? `Hole ${num(s.hole, 1)}: go on` : 'Play');
      sofar();
      q('[data-act=new]').hidden = !used(); fillPics(node); paint(); who();
    },
    /** New course: at once if nothing would be lost. */
    ask() { if (!used()) return true; const s = app.save, line = standing(s); setText(q('.pg-sure p'), `${line ? `Hole ${s.hole}, ${line.replace(/^Level/, 'level')}: all of it goes` : 'This hole goes'} down the drain and you tee off at hole 1. Your records stay.`); sure.hidden = false; return false; },
    keep() { sure.hidden = true; },
  };
}

export function createPause(app) {
  const node = el(`<section class="pf-table veil pg-screen pg-pause"><div class="pf-slab pg-box"><h1 class="pf-plate big yel">Paused</h1><p class="pg-line"></p>
    <div class="pg-col">${btn('resume', 'Resume', 'lg pink')}<div class="pg-pair">${btn('card', 'Card')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div></div>
    <div class="pf-slab sunk pg-swap"><p></p>${picker('is-row')}</div><p class="pg-tiny">It is all saved. You come back to this very spot.</p></div>${FULL}</section>`);
  const swap = node.querySelector('.pg-swap p'); let can = false;
  const say = () => setText(swap, can ? `Golfer: ${animalName(app.save.animal)}` : `Golfer: ${animalName(app.save.animal)}. Change at the next tee`);
  const paint = wirePicker(node, app, say);
  return {
    node, primary: 'resume', back: 'resume',
    enter() {
      const g = app.golf || {}, st = (app.world && app.world.state) || {}; can = !!app.world && num(st.strokes) === 0 && /^(arrive|aim|pull)$/.test(st.phase || 'aim');
      setText(node.querySelector('.pg-line'), g.hole ? `Hole ${g.hole}, ${g.name}. Par ${g.par}` : any(['Good time for a loo break.', 'Go on. You know you need to.']));
      fillPics(node); paint(); say(); for (const b of node.querySelectorAll('[data-animal]')) b.disabled = !can; setOn(node.querySelector('.pg-pick'), 'is-off', !can);
    },
  };
}

/* ------------------------------------------------------------------ how to play: pictures over words */
const S = (body) => `<svg viewBox="0 0 320 170" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${body}</svg>`;
const put = (inner, x, y, s) => inner.replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);
const GROUND = '<path d="M-200 138q180-14 360-4t360-2v60h-720z" fill="#8c5636"/><path d="M-200 138q180-14 360-4t360-2v11q-180-8-360 2t-360 3z" fill="#78b04a"/>';
const HAND = (x, y, s = 0.62) => `<g transform="translate(${x} ${y}) rotate(-20) scale(${s})"><path d="M-9 4q9-14 18 0l2 30q23-4 31 8l-2 36q-26 20-54 2l-18-28q2-14 18-4z" fill="#fbf5e8" stroke="#d9c3a2" stroke-width="4" stroke-linejoin="round"/></g>`;
const DOTS = (d) => `<path d="${d}" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 14" fill="none"/>`;
const ARROW = (d, c = '#fffaf0') => `<path d="${d}" stroke="${c}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
/** Somebody in a rabbit suit, bent over, his behind toward the right. (x, y): his feet. */
const BEND = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" stroke-linecap="round" stroke-linejoin="round"><path d="M-8 0V-34M14 0V-36" stroke="#cdb9a8" stroke-width="13"/><path d="M-20 2h16M4 2h16" stroke="#cdb9a8" stroke-width="10"/><path d="M-52-34q-6 16 2 26" stroke="#ead9cb" stroke-width="10" fill="none"/>
  <path d="M-52-46Q-34-74 8-72" stroke="#ead9cb" stroke-width="34" fill="none"/><circle cx="12" cy="-56" r="25" fill="#ead9cb"/><path d="M14-80q16 0 24 14t0 26q-10 12-24 8z" fill="#f5b99a"/><path d="M37-57q-12 2-18-2" stroke="#b9705a" stroke-width="4" fill="none"/><circle cx="4" cy="-84" r="8" fill="#fff"/>
  <path d="M-68-60q-26-14-34 2M-62-68q-20-24-34-12" stroke="#ead9cb" stroke-width="11" fill="none"/><circle cx="-54" cy="-44" r="21" fill="#ead9cb"/><circle cx="-48" cy="-42" r="13" fill="#f1c3a0"/><circle cx="-51" cy="-45" r="3.500" fill="#17100f"/><circle cx="-42" cy="-45" r="3.500" fill="#17100f"/><path d="M-51-36q5 4 9 0" stroke="#17100f" stroke-width="2.500" fill="none"/></g>`;
const FLAG = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0V-96" stroke="#7a4524" stroke-width="7" stroke-linecap="round"/><path d="M2-96q18-6 34 0t30-2v26q-14 6-32 1T2-70z" fill="#fbf5e8"/></g>`;
const CUP = (x, y, s) => FLAG(x + s * 0.62, y + s * 0.5, s / 118) + put(TOILET, x, y, s);
const POND = '<path d="M-200 138q180-14 312-4 10 34 60 34t62-34q180-6 286 0v60h-720z" fill="#8c5636"/><path d="M-200 138q180-14 312-4l5 12q-137-9-317 3zM232 134q180-6 286 0v11q-150-6-290 1z" fill="#78b04a"/><path d="M116 142q14-6 28 0t28 0 28 0 30 0q-10 22-58 22t-56-22z" fill="#35b3b0"/>';
const PADS = [
  ['Drag back, let go', 'Start anywhere. Back is on, down is up, further is harder.', S(`${GROUND}${DOTS('M150 66Q220-14 330 34')}${BEND(104, 138, 1)}${ARROW('M236 66 176 104m4-20-4 20 20 2', '#fabc34')}${HAND(160, 100)}`)],
  ['He goes where it lands', 'Then he drops another. One poo, one stroke.', S(`${GROUND}<g opacity=".35">${BEND(56, 138, 0.72)}</g>${DOTS('M88 88Q150 10 218 104')}${BEND(262, 137, 0.86)}${put(pooSVG('cow'), 200, 104, 36)}<g fill="#fffaf0" opacity=".8"><circle cx="40" cy="70" r="9"/><circle cx="62" cy="60" r="12"/><circle cx="84" cy="68" r="8"/></g>`)],
  ['The toilet with the flag', 'Get it in. Par is how many strokes a good bottom needs.', S(`${GROUND}${DOTS('M-10 90Q90-40 192 62')}${CUP(176, 44, 98)}${put(pooSVG('penguin'), 178, 28, 42)}<g fill="#5fd6d0"><circle cx="248" cy="40" r="6"/><circle cx="266" cy="54" r="5"/><circle cx="162" cy="50" r="5"/></g>`)],
  ['Water', 'You play that one again from the same spot.', S(`${POND}${DOTS('M34 60Q110-20 168 120')}<g fill="#bff0ec"><path d="M150 138q-6-26-20-34 4 18 6 36zM186 138q6-26 20-34-4 18-6 36z"/><circle cx="168" cy="92" r="7"/><circle cx="142" cy="86" r="5"/><circle cx="196" cy="84" r="6"/></g>`)],
  ['Too far', 'Off the end of the hole, and it is back to the tee.', S(`${GROUND}${CUP(118, 50, 90)}${DOTS('M-10 40Q140-40 268 118')}<path d="M262 20V140" stroke="#ff5a46" stroke-width="7" stroke-dasharray="14 11"/>${put(pooSVG('goose'), 272, 100, 38)}${ARROW('M214 28H62m22-18L62 28l22 18', '#fabc34')}`)],
  ['Snacks', 'Hit them to win them. Eat one before a stroke and the poo gets ideas.', S(`${put(pooSVG('hippo'), 208, 48, 88)}${ARROW('M116 90h70m-22-22 24 22-24 22')}${put(foodSVG('chili'), 22, 14, 62)}${put(foodSVG('magnet'), 40, 92, 62)}<circle cx="53" cy="45" r="42" fill="#d6f2f0" opacity=".28"/><circle cx="53" cy="45" r="42" fill="none" stroke="#d6f2f0" stroke-width="4"/>`)],
];
export function createHow() {
  const node = el(`<section class="pf-table pg-screen pg-how"><h1 class="pf-plate big yel">How to play</h1><div class="pg-pads">${PADS.map(([t, s, p]) => `<article class="pf-slab"><div class="pg-pad-pic">${p}</div><h3>${t}</h3><p>${s}</p></article>`).join('')}</div>
    <div class="pg-foot"><p class="pg-keys"></p>${btn('back', 'Got it', 'pink')}</div></section>`);
  const K = (k) => `<kbd class="pf-key">${k}</kbd>`;
  const first = node.querySelector('article');
  const paint = () => { const P = pad(); setText(first.querySelector('h3'), P ? 'Left stick pulls, A lets go' : PADS[0][0]); setText(first.querySelector('p'), P ? 'Back is on, down is up, further is harder. B puts it back.' : PADS[0][1]);
    node.querySelector('.pg-keys').innerHTML = P ? `${K('D-pad')} the last stroke again, then a hair at a time. ${K('X')} ${K('Y')} ${K('RB')} eat a snack. ${K('Right stick')} looks around, with ${K('LT')} it zooms. ${K('LB')} the whole hole. ${K('Start')} pauses.` : coarse() ? 'Two fingers look around and zoom. The eye shows the whole hole.' : `Right drag looks around, the wheel zooms, ${K('V')} shows the whole hole. ${K(1)} ${K(2)} ${K(3)} eat a snack, ${K('P')} pauses.`; };
  onCoarse(() => { if (!node.hidden) paint(); });
  return { node, primary: 'back', back: 'back', enter: paint };
}

/* ------------------------------------------------------------------ settings */
export function createSettings(app) {
  const row = (k, name) => `<div class="pf-field pg-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon pg-round" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input type="range" class="pf-slider" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon pg-round" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="pf-table pg-screen pg-settings"><div class="pf-slab pg-box"><h1 class="pf-plate big yel">Settings</h1>
    ${row('music', 'Music')}${row('fx', 'Effects')}
    <div class="pf-field pg-set"><b class="pf-label">Picture</b><div class="pf-seg pg-seg">${[['Quick', 'old laptops'], ['Nice', 'most of us'], ['Glorious', 'every drip']].map(([a, b], i) => `<button type="button" class="pf-btn" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <p class="pg-line">If it judders, go for Quick. The poo does not mind.</p>
    ${btn('back', 'Done', 'pink')}</div></section>`);
  const vol = (k) => num(app.save && app.save.vol && app.save.vol[k], 0.7);
  const paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.pg-set').querySelector('output').textContent = v || 'off'; }
    const quality = num(app.save && app.save.quality, 1);
    for (const b of node.querySelectorAll('[data-q]')) b.classList.toggle('on', +b.dataset.q === quality);
  };
  const set = (k, v) => { if (app.setVolume) app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); });
  node.addEventListener('change', (e) => e.target.blur());
  node.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]');
    if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); if (k === 'fx' && app.audio && app.audio.play) app.audio.play('click'); }
    if (b && app.setQuality) { app.setQuality(+b.dataset.q); paint(); }
  });
  return { node, primary: 'back', back: 'back', enter: paint };
}
