// The small screens: loading, title, pause, how to play, settings.
import { el, btn, any, num, fmt, clamp01, coarse, onCoarse, words, ICON, setText } from './dom.js';
import { fillPics, setPic, pooSVG, TOILET, foodSVG } from './art.js';
import { ANIMAL_IDS } from '../core/catalog.js';
import { createLogo } from './logo.js';
import { LEVELS } from '../shaft/levels.js';

const SILLY = ['Holding it in', 'Rolling out the clay', 'Teaching poo to frown', 'Polishing the seats', 'Feeding everyone beans', 'Warming up the slingshot', 'Counting the sheets. Two-ply', 'Putting the lid down. Putting it up again',
  'Asking the hippo to face the other way', 'Unblocking something. Do not ask', 'Lighting a match', 'Checking behind the door', 'Washing hands. Briefly', 'Spraying the lavender'];
const TAGS = ['It is a long way down.', 'Gravity does the work. You do the plumbing.', 'What goes down stays down.', 'Mind the gap.', 'Six poos. One throne.', 'There is more under the house.'];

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
    <style>
      .ps-levels.is-five{display:grid;grid-template-columns:1fr 1fr;gap:.5em .7em}.ps-levels.is-five .pf-btn{min-width:0;padding-left:.5em;padding-right:.5em}.ps-levels.is-five .pf-btn:first-child{grid-column:1/-1}.is-upright .ps-levels.is-five{width:min(24em,94%)}.is-upright .ap-title .ap-links{flex-direction:row;width:min(24em,94%)}.is-upright .ap-title .ap-links .pf-btn{flex:1;min-width:0}.ps-levels.is-five .pf-btn.lg{font-size:1.12em}
      #ui:not(.is-upright) .ps-levels.is-five{display:flex;flex-flow:row wrap;justify-content:center;max-width:50em}#ui:not(.is-upright) .ps-levels.is-five .pf-btn{min-width:13.5em}
    </style><div class="ap-main ps-levels is-five">${LEVELS.map((L, i) => `<button type="button" class="pf-btn lg ${i ? 'yel' : 'pink'}" data-act="play${L.no}"><span>${L.no}. ${L.name}</span><small></small></button>`).join('')}</div>
    <nav class="ap-links">${btn('how', 'How to play')}${btn('settings', 'Settings')}</nav>
    <div class="ap-foot">${btn('sound', '<span class="ap-ico pf-ico"></span><span data-sound></span>', 'sm sky')}${FULL}</div></section>`);
  if (window.pfClay) node.prepend(window.pfClay.home());      // the way back to the main page: the same on every game, and only here
  node.querySelector('.ap-logo-slot').append(createLogo());
  const who = node.querySelector('.ap-title-who'), poo = node.querySelector('.ap-arc u'), tag = node.querySelector('.ap-tag');
  return {
    node, primary: 'play1',
    enter() { LEVELS.forEach((L) => { const b = app.save.bests[L.no]; node.querySelector(`[data-act="play${L.no}"] small`).textContent = b ? `Best ${fmt(b)}` : L.under; }); const a = any(ANIMAL_IDS); setPic(who, 'face.' + a); poo._pic = null; poo.innerHTML = pooSVG(a); tag.textContent = any(TAGS); },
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
const HOLE = (x, y, n, c = '#fabc34', r = 22) => `<g transform="translate(${x} ${y})"><circle r="${r + 6}" fill="${c}"/><circle r="${r}" fill="#2a1826"/><circle cx="${r + 20}" cy="4" r="14" fill="${c}"/><text x="${r + 20}" y="11" text-anchor="middle" font-size="20" font-weight="900" fill="#3a1430" font-family="sans-serif">${n}</text></g>`;
const PLATE = (x, y, n, c = '#f3ead6') => `<g transform="translate(${x} ${y})"><circle r="16" fill="${c}" stroke="#2a1826" stroke-width="4"/><text y="7" text-anchor="middle" font-size="20" font-weight="900" fill="#3a1430" font-family="sans-serif">${n}</text></g>`;
const PADS = [
  ['Pick a side', 'Drag back and let go. Soft lands on the left of the bowl, hard on the right, and it comes out of the neck on that side. A flat throw comes out faster than a lob.',
    S(`<ellipse cx="190" cy="74" rx="112" ry="52" fill="#f3e9da"/><ellipse cx="190" cy="74" rx="94" ry="40" fill="#bfe4e6"/><ellipse cx="190" cy="92" rx="15" ry="8" fill="#2a1826"/>${DOTS('M52 70Q88 2 132 72')}${DOTS('M52 70Q140 -34 250 78')}<path d="M182 124 166 158M198 124 214 158" stroke="#f3ead6" stroke-width="7" stroke-linecap="round"/>${put(pooSVG('cow'), 16, 62, 44)}${HAND(44, 116)}`)],
  ['Two hands', 'The left half of the screen lifts the left flippers, the right half the right ones. Only pink things move for you, and they stay up while you hold.',
    S(`<path d="M160 10V160" stroke="#fffaf0" stroke-width="4" stroke-dasharray="3 12" stroke-linecap="round"/>${HOT('M52 76 132 112', 20)}${HOT('M268 76 192 44', 20)}<circle cx="52" cy="76" r="8" fill="#fffaf0"/><circle cx="268" cy="76" r="8" fill="#fffaf0"/>${HAND(74, 120)}${HAND(262, 120)}`)],
  ['Catch, let go, flip', 'Hold one up and the poo comes to rest on it. Let go and it rolls down; the dots show where a flip would send it. Near the hinge goes back, the middle goes up, the tip goes across.',
    S(`${HOT('M60 92 190 146', 22)}<circle cx="60" cy="92" r="9" fill="#fffaf0"/>${DOTS('M112 84Q92 40 60 14')}${DOTS('M140 84Q150 40 156 10')}${DOTS('M168 98Q226 36 286 26')}${put(pooSVG('penguin'), 116, 76, 42)}`)],
  ['Golden holes', 'Every table has chutes higher up. Only a shot from below opens one. They pay well, and more for each one in a row. The rim lights up when a flip would do it. A roof over one means: not from above. Its arrows show the way in.',
    S(`${HOLE(226, 48, 5)}<path d="M212 62 240 40" stroke="#2fb5b2" stroke-width="9" stroke-linecap="round"/>${HOT('M44 118 122 150', 20)}<circle cx="44" cy="118" r="8" fill="#fffaf0"/>${DOTS('M112 112Q150 40 196 62')}${put(pooSVG('goose'), 84, 96, 42)}`)],
  ['Ways out have numbers', 'White ones, at the bottom, drop it into the pins above the next table: from there it is luck. A golden one has a pipe that runs past the pins and comes out at its own number: the only way to choose where you start.',
    S(`<path d="M0 52H60M112 52H320" stroke="#efe3cc" stroke-width="12" stroke-linecap="round"/><path d="M86 52V84" stroke="#cfc4aa" stroke-width="26"/><path d="M86 52V82" stroke="#4a3a40" stroke-width="16"/><path d="M286 0V134" stroke="#fabc34" stroke-width="15"/>${[[40, 108], [84, 108], [128, 108], [172, 108], [216, 108], [62, 134], [106, 134], [150, 134], [194, 134], [40, 160], [84, 160], [128, 160], [172, 160], [216, 160]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#fffaf0"/>`).join('')}${PLATE(120, 74, 1)}${PLATE(286, 146, 5, '#fabc34')}${put(pooSVG('rabbit'), 64, 0, 44)}`)],
  ['The middle one', 'Five tables down there are five places to land. The middle one is worth 5,000, and the golden holes of the last table lead right over it. Mess stays: it even builds up.',
    S(`${put(TOILET, 118, 74, 88)}${put(pooSVG('wombat'), 142, 6, 44)}${put(TOILET, 6, 108, 54)}${put(TOILET, 262, 108, 54)}`)],
  ['Keep it going', 'From level 3 on, good things in quick succession are a run: the first pays once, the second twice, up to six times. Take a breath and it starts again at one.',
    S(`${[[52, 116, 15], [112, 84, 19], [176, 60, 23], [248, 48, 28]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r + 5}" fill="#2a1826"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff0a0"/><text x="${x}" y="${y + r * 0.4}" text-anchor="middle" font-size="${r * 1.1}" font-weight="900" fill="#3a1430" font-family="sans-serif">x${i + 1}</text>`).join('')}${DOTS('M20 150Q36 140 44 134M74 104 92 96M134 76 152 70M202 56 216 52')}${put(pooSVG('rabbit'), 268, 92, 44)}`)],
  ['Two of them', 'Now and then a poo splits in two. Both score; the first one out is gone and the other plays on. A pink arm with a coil in it is a whip: its springy end throws highest.',
    S(`${put(pooSVG('cow'), 60, 18, 46)}${put(pooSVG('cow'), 210, 18, 46)}${DOTS('M152 96Q130 30 108 34')}${DOTS('M164 96Q186 30 208 34')}${HOT('M84 112 150 130', 22)}${HOT('M150 130 190 136', 16)}${HOT('M190 136 222 138', 12)}<circle cx="84" cy="112" r="9" fill="#fffaf0"/><path d="M144 120v18M150 121v18M156 122v18M185 128v15M191 129v15" stroke="#fffaf0" stroke-width="3" stroke-linecap="round"/>`)],
];
export function createHow() {
  const node = el(`<section class="ap-screen ap-how"><h1 class="pf-plate big yel">How to play</h1><div class="ap-pads pf-scroll">${PADS.map(([t, s, p], i) => `<article class="pf-slab"><div class="ap-pad-pic">${p}</div><h3><b class="pf-key yel">${i + 1}</b>${t}</h3><p>${s}</p></article>`).join('')}</div>
    <p class="ap-keys"></p>${btn('back', 'Got it', 'pink ap-done')}</section>`);
  const texts = [...node.querySelectorAll('article p')];
  const paint = () => { PADS.forEach(([, s], i) => setText(texts[i], words(s))); setText(node.querySelector('.ap-keys'), coarse() ? 'Too fast, too slow? Pause: the speed slider is right there. Before a throw, tap one of the small tables to look at it.' : 'Left and right arrows, or A and D: the two hands. Space: both. Before a throw, up and down or the wheel look at the tables. P: pause, with the speed. Controller: LB and RB or LT and RT, stick and A to throw, Start to pause.'); };
  onCoarse(() => { if (!node.hidden) paint(); });
  return { node, primary: 'back', back: 'back', enter() { fillPics(node); paint(); } };
}

/* ------------------------------------------------------------------ settings */
export function createSettings(app) {
  const row = (k, name) => `<div class="ap-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="ap-screen ap-settings"><div class="ap-box pf-slab"><h1 class="pf-plate big yel">Settings</h1><div class="pf-scroll ap-rows">
    ${row('music', 'Music')}${row('fx', 'Effects')}
    ${SPEED}
    <div class="ap-set is-pick"><b class="pf-label">Aiming dots</b><div class="pf-seg">${[['On', 'show where a flip goes'], ['Off', 'by eye']].map(([a, b], i) => `<button type="button" class="pf-btn" data-dots="${1 - i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <div class="ap-set is-pick"><b class="pf-label">Picture</b><div class="pf-seg">${[['Quick', 'old laptops'], ['Nice', 'most of us'], ['Glorious', 'every drip']].map(([a, b], i) => `<button type="button" class="pf-btn" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <p class="ap-line">If it judders, go for Quick. The poo does not mind.</p></div>
    ${btn('back', 'Done', 'pink')}</div></section>`);
  const vol = (k) => num(app.save && app.save.vol && app.save.vol[k], 0.7);
  const speed = bindSpeed(app, node), paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.ap-set').querySelector('output').textContent = v || 'off'; }
    speed(); for (const b of node.querySelectorAll('[data-dots]')) b.setAttribute('aria-pressed', !!+b.dataset.dots === app.save.dots);
    const quality = num(app.save && app.save.quality, 1);
    for (const b of node.querySelectorAll('[data-q]')) b.setAttribute('aria-pressed', +b.dataset.q === quality);
  };
  const set = (k, v) => { if (app.setVolume) app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); });
  node.addEventListener('change', (e) => e.target.blur());
  node.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]');
    if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); }
    const f = e.target.closest('[data-dots]'); if (f) { app.setDots(!!+f.dataset.dots); paint(); }
    if (b && app.setQuality) { app.setQuality(+b.dataset.q); paint(); }
  });
  return { node, primary: 'back', back: 'back', enter() { paint(); } };
}

