// The small screens: loading, title, pause, how to play, settings.
import { el, btn, any, num, fmt, clamp01, coarse, onCoarse, words, ICON, setText } from './dom.js';
import { fillPics, setPic, pooSVG, TOILET, foodSVG } from './art.js';
import { ANIMAL_IDS } from '../core/catalog.js';
import { createLogo } from './logo.js';

const SILLY = ['Holding it in', 'Rolling out the clay', 'Teaching poo to frown', 'Polishing the seats', 'Feeding everyone beans', 'Warming up the slingshot', 'Counting the sheets. Two-ply', 'Putting the lid down. Putting it up again',
  'Asking the hippo to face the other way', 'Unblocking something. Do not ask', 'Lighting a match', 'Checking behind the door', 'Washing hands. Briefly', 'Spraying the lavender'];
const TAGS = ['It is a long way down.', 'Gravity does the work. You do the plumbing.', 'What goes down must go round.', 'Mind the snake.', 'Six poos. One throne.', 'It all goes round before it goes down.'];

/** The table behind the menus: pricked clay, light at the top and dark at the bottom, like the shaft. */
export const createBackdrop = () => el('<div class="ap-back pf-table" hidden><i></i></div>');

export function createLoading() {
  const node = el(`<section class="ap-screen ap-loading pf-table"><i></i><div>
    <h1 class="pf-title yel">Poochinko</h1><p class="ap-silly">${SILLY[0]}...</p>
    <div class="ap-load"><u><i></i></u><b>${pooSVG('cow')}</b><span>${TOILET}</span></div><p class="ap-loadnote"></p></div></section>`);
  const line = node.querySelector('.ap-silly'), bar = node.querySelector('u i'), poo = node.querySelector('b'), note = node.querySelector('.ap-loadnote');
  let at = 0, turn = 0, f0 = 0;
  const next = () => { const t = Date.now(); if (t - at < 1900) return; at = t; turn = (turn + 1 + Math.floor(Math.random() * (SILLY.length - 1))) % SILLY.length; line.textContent = SILLY[turn] + '...'; };
  let timer = 0;
  return {
    node,
    enter(data) { note.textContent = ''; f0 = 0; this.progress(data && data.f != null ? data.f : 0.02, ''); at = Date.now(); clearInterval(timer); timer = setInterval(next, 700); },
    leave() { clearInterval(timer); },
    progress(f, label) {
      f0 = Math.max(f0, clamp01(num(f)));
      bar.style.transform = `translateX(${(f0 - 1) * 100}%)`;
      poo.style.left = `${f0 * 88}%`;
      if (label) note.textContent = label;
      next();
    },
  };
}

/** Only where the browser can, and only for fingers (index.js shows it). */
const FULL = `<button type="button" class="pf-btn icon tan ap-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;

export function createTitle(app, act) {
  const node = el(`<section class="ap-screen ap-title">
    <div class="ap-logo-slot"></div>
    <p class="ap-tag"></p>
    <div class="ap-scene"><div class="ap-arc"><i class="ap-arc-x"><b class="ap-arc-y"><u></u></b></i></div><i class="ap-pic ap-title-who"></i><i class="ap-title-bowl">${TOILET}</i></div>
    <div class="ap-main"><button type="button" class="pf-btn lg pink" data-act="play">Play<small class="ps-best"></small></button></div>
    <nav class="ap-links">${btn('how', 'How to play')}${btn('settings', 'Settings')}</nav>
    <div class="ap-foot">${btn('sound', '<span class="ap-ico pf-ico"></span><span data-sound></span>', 'sm sky')}${FULL}</div></section>`);
  if (window.pfClay) node.prepend(window.pfClay.home());      // the way back to the main page: the same on every game, and only here
  node.querySelector('.ap-logo-slot').append(createLogo());
  const who = node.querySelector('.ap-title-who'), poo = node.querySelector('.ap-arc u'), tag = node.querySelector('.ap-tag');
  return {
    node, primary: 'play',
    enter() { node.querySelector('.ps-best').textContent = app.save.best ? `Best ${fmt(app.save.best)}` : 'Six poos, one long drop'; const a = any(ANIMAL_IDS); setPic(who, 'face.' + a); poo._pic = null; poo.innerHTML = pooSVG(a); tag.textContent = any(TAGS); },
  };
}

const SPEED = `<div class="ap-set"><b class="pf-label">Speed</b><button type="button" class="pf-btn icon" data-speed="-1" aria-label="Slower">${ICON.minus}</button><label><input class="pf-slider" type="range" min="60" max="140" step="5" data-pace aria-label="Game speed"></label><button type="button" class="pf-btn icon" data-speed="1" aria-label="Faster">${ICON.plus}</button><output class="ps-pace"></output></div>`;
/** The speed slider, wherever it stands. -> paint */
function bindSpeed(app, node) {
  const paint = () => { const v = Math.round(num(app.save && app.save.rate, 1) * 100), r = node.querySelector('[data-pace]'); r.value = v; node.querySelector('.ps-pace').textContent = v + '%'; };
  node.addEventListener('input', (e) => { if (e.target.matches('[data-pace]')) { app.setSpeed(e.target.value / 100); paint(); } });
  node.addEventListener('click', (e) => { const f = e.target.closest('[data-speed]'); if (f) { app.setSpeed(app.save.rate + 0.05 * +f.dataset.speed); paint(); } });
  return paint;
}
export function createPause(app) {
  const node = el(`<section class="ap-screen pf-table veil"><div class="ap-box ap-pause pf-slab"><h1 class="pf-plate big">Paused</h1><p class="ap-line"></p>
    ${btn('resume', 'Resume', 'lg pink')}<div class="ap-duo">${btn('retry', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div>
    <div class="pf-slab sunk ps-speed">${SPEED}</div></div><div class="ap-corner">${FULL}</div></section>`);
  const paint = bindSpeed(app, node); node.addEventListener('change', (e) => e.target.blur());
  return {
    node, primary: 'resume', back: 'resume',
    enter() { paint(); node.querySelector('.ap-line').textContent = any(['Good time for a loo break.', 'The poo will wait. It has nowhere to go.', 'Go on. You know you need to.']); },
  };
}

/* ------------------------------------------------------------------ how to play: pictures over words */
const S = (body) => `<svg viewBox="0 0 320 170" aria-hidden="true">${body}</svg>`;
const put = (inner, x, y, s) => inner.replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);
const GROUND = '<g transform="translate(-160) scale(2 1)"><path d="M0 138q80-14 160-4t160-2v38H0z" fill="#d07c84"/><path d="M0 138q80-14 160-4t160-2v9q-80 8-160 2T0 147z" fill="#f4eee0"/></g>';
const FORK = (x) => `<path d="M${x} 142V98M${x} 100q-17-6-17-32M${x} 100q17-6 17-32" stroke="#7a4524" stroke-width="11" stroke-linecap="round" fill="none"/>`;
const HAND = (x, y) => `<g transform="translate(${x} ${y}) rotate(-20) scale(.62)"><path d="M-9 4q9-14 18 0l2 30q23-4 31 8l-2 36q-26 20-54 2l-18-28q2-14 18-4z" fill="#fbf5e8" stroke="#2a1026" stroke-width="7" stroke-linejoin="round"/></g>`;
const DOTS = (d) => `<path d="${d}" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 14" fill="none"/>`;
const KNOB = (x, y, g = '') => `<g transform="translate(${x} ${y})"><circle r="21" fill="#5c2666"/><circle r="17" fill="#f0227a"/>${g}</g>`, AR = (a) => `<path d="M-8 0H8M2-6 8 0 2 6" transform="rotate(${a})" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const WALL = (d, w = 11) => `<path d="${d}" stroke="#efe3cc" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`, HOT = (d, w = 12) => `<path d="${d}" stroke="#f0227a" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
const PADS = [
  ['Aim for the rim', 'Drag back and let go. Up or down picks the rim and the way round, harder means more turns. Same throw, same way out.',
    S(`<ellipse cx="190" cy="74" rx="112" ry="52" fill="#f3e9da"/><ellipse cx="190" cy="74" rx="94" ry="40" fill="#bfe4e6"/><ellipse cx="190" cy="92" rx="15" ry="8" fill="#2a1826"/>${DOTS('M52 70Q80 10 118 48Q190 14 258 58Q290 92 214 108')}${put(pooSVG('cow'), 16, 62, 44)}${HAND(44, 116)}`)],
  ['Everything pink is yours', 'Tap it as the poo goes by. A ring marks the next one; it turns gold when it is time. Too soon, and it has to rest all over again.',
    S(`<path d="M20 40V130" stroke="#f0227a" stroke-width="22" stroke-linecap="round"/>${KNOB(60, 140, AR(0))}<circle cx="60" cy="140" r="28" fill="none" stroke="#fabc34" stroke-width="5"/>${DOTS('M50 78Q150 20 262 110')}${put(pooSVG('rabbit'), 40, 56, 44)}${HAND(96, 150)}`)],
  ['Flippers: hold or flick', 'Hold one up to carry a poo back along it. Flick it when the ring turns gold: near the hinge throws far, near the tip throws high. Hammering only tires it.',
    S(`${HOT('M60 66 148 112', 20)}${HOT('M262 66 206 28', 20)}<circle cx="60" cy="66" r="8" fill="#fffaf0"/><circle cx="262" cy="66" r="8" fill="#fffaf0"/>${DOTS('M130 92Q150 30 166 0')}${put(pooSVG('penguin'), 104, 58, 42)}`)],
  ['Slots and gates', 'A gold-rimmed slot is a quick ride: it lights up when a press would get it there. Each gold gate in one drop pays 200 more than the last.',
    S(`<path d="M250 58Q300 90 236 108T232 160" stroke="#a9b4b8" stroke-width="40" stroke-linecap="round" fill="none"/><path d="M250 58Q300 90 236 108T232 160" stroke="#55656e" stroke-width="30" stroke-linecap="round" fill="none"/><circle cx="246" cy="52" r="29" fill="#fabc34"/><circle cx="246" cy="52" r="23" fill="#2a1826"/><path d="M246 36V70" stroke="#2fb5b2" stroke-width="15" stroke-linecap="round"/><path d="M20 50V130" stroke="#f0227a" stroke-width="22" stroke-linecap="round"/>${DOTS('M80 92Q140 20 212 44')}${put(pooSVG('goose'), 40, 78, 44)}`)],
  ['Tap anywhere: a nudge', 'A tap beside the poo shoves it the other way; from below it hops. Then it needs a second. Knock things over and fall in every hole: it all pays.',
    S(`<circle cx="176" cy="74" r="39" fill="none" stroke="#5a4456" stroke-width="7"/><path d="M176 35A39 39 0 1 1 138 84" fill="none" stroke="#9fe6f2" stroke-width="7" stroke-linecap="round"/>${put(pooSVG('goose'), 152, 48, 48)}${HAND(84, 74)}<circle cx="80" cy="66" r="25" fill="none" stroke="#fffaf0" stroke-width="4"/>${DOTS('M226 72H292')}`)],
  ['The throne', 'At the bottom, blow and kick it to the middle and spread the arms as it drops. 5,000 on the throne, nothing in the gutter. Mess stays: it even builds up.',
    S(`${put(TOILET, 118, 74, 88)}${HOT('M112 112 72 62')}${HOT('M212 112 252 62')}${put(pooSVG('wombat'), 142, 6, 44)}${put(TOILET, 6, 108, 54)}${put(TOILET, 262, 108, 54)}`)],
];
export function createHow() {
  const node = el(`<section class="ap-screen ap-how"><h1 class="pf-plate big yel">How to play</h1><div class="ap-pads pf-scroll">${PADS.map(([t, s, p], i) => `<article class="pf-slab"><div class="ap-pad-pic">${p}</div><h3><b class="pf-key yel">${i + 1}</b>${t}</h3><p>${s}</p></article>`).join('')}</div>
    <p class="ap-keys"></p>${btn('back', 'Got it', 'pink ap-done')}</section>`);
  const texts = [...node.querySelectorAll('article p')];
  const paint = () => { PADS.forEach(([, s], i) => setText(texts[i], words(s))); setText(node.querySelector('.ap-keys'), coarse() ? 'Too fast, too slow? Pause: the speed slider is right there. The strip at the side is the whole shaft: slide along it to look.' : 'Space presses the part with the ring. Left and right press what is on that side. A, D, W nudge. Wheel or drag to look. P pause, and there you can set the speed.'); };
  onCoarse(() => { if (!node.hidden) paint(); });
  return { node, primary: 'back', back: 'back', enter() { fillPics(node); paint(); } };
}

/* ------------------------------------------------------------------ settings */
export function createSettings(app) {
  const row = (k, name) => `<div class="ap-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="ap-screen ap-settings"><div class="ap-box pf-slab"><h1 class="pf-plate big yel">Settings</h1><div class="pf-scroll ap-rows">
    ${row('music', 'Music')}${row('fx', 'Effects')}
    ${SPEED}
    <div class="ap-set is-pick"><b class="pf-label">Tap to nudge</b><div class="pf-seg">${[['On', 'tap anywhere to shove it'], ['Off', 'only the pink parts']].map(([a, b], i) => `<button type="button" class="pf-btn" data-nudge="${1 - i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <div class="ap-set is-pick"><b class="pf-label">Picture</b><div class="pf-seg">${[['Quick', 'old laptops'], ['Nice', 'most of us'], ['Glorious', 'every drip']].map(([a, b], i) => `<button type="button" class="pf-btn" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <p class="ap-line">If it judders, go for Quick. The poo does not mind.</p></div>
    ${btn('back', 'Done', 'pink')}</div></section>`);
  const vol = (k) => num(app.save && app.save.vol && app.save.vol[k], 0.7);
  const speed = bindSpeed(app, node), paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.ap-set').querySelector('output').textContent = v || 'off'; }
    speed(); for (const b of node.querySelectorAll('[data-nudge]')) b.setAttribute('aria-pressed', !!+b.dataset.nudge === app.save.nudge);
    const quality = num(app.save && app.save.quality, 1);
    for (const b of node.querySelectorAll('[data-q]')) b.setAttribute('aria-pressed', +b.dataset.q === quality);
  };
  const set = (k, v) => { if (app.setVolume) app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); });
  node.addEventListener('change', (e) => e.target.blur());
  node.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]');
    if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); }
    const f = e.target.closest('[data-nudge]'); if (f) { app.setNudge(!!+f.dataset.nudge); paint(); }
    if (b && app.setQuality) { app.setQuality(+b.dataset.q); paint(); }
  });
  return { node, primary: 'back', back: 'back', enter() { paint(); } };
}

