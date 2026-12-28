// The small screens: loading, title, pause, how to play, settings.
import { el, btn, any, num, clamp01, coarse, onCoarse, words, ICON, setText } from './dom.js';
import { fillPics, setPic, pooSVG, TOILET, foodSVG } from './art.js';
import { ANIMAL_IDS } from '../core/catalog.js';
import { createLogo } from './logo.js';

const SILLY = ['Holding it in', 'Rolling out the clay', 'Teaching poo to frown', 'Polishing the seats', 'Feeding everyone beans', 'Warming up the slingshot', 'Counting the sheets. Two-ply', 'Putting the lid down. Putting it up again',
  'Asking the hippo to face the other way', 'Unblocking something. Do not ask', 'Lighting a match', 'Checking behind the door', 'Washing hands. Briefly', 'Spraying the lavender'];
const TAGS = ['Pull back. Let go. Do not breathe in.', 'Physics, but it smells.', 'Educational in no way whatsoever.', 'Your parents will be so proud.', 'Now wash your hands.', 'Aim for the bowl. For once.', 'If it fits, it flushes.', 'Somebody is missing a phone.'];

/** The bathroom behind the menus, plain shapes so there is nothing to wait for. */
export const createBackdrop = () => el(`<div class="ap-back" hidden><i class="ap-back-wall"></i>
  <svg viewBox="0 0 1600 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 74C160 20 300 34 470 78s330 60 520 18 380-70 610-14v218H0z" fill="#7f3f5c"/><path d="M0 64C160 10 300 24 470 68s330 60 520 18 380-70 610-14v44C1400 70 1180 76 990 122s-340 34-520-10S160 66 0 108z" fill="#f4eee0"/><path d="M0 108c160-42 290-40 470 4s330 56 520 10 410-52 610-6v184H0z" fill="#d07c84"/></svg></div>`);

export function createLoading() {
  const node = el(`<section class="ap-screen ap-loading"><div>
    <h1>Angry Poop 2</h1><p class="ap-silly">${SILLY[0]}...</p>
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
const FULL = `<button type="button" class="ap-round ap-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;

export function createTitle(app, act) {
  const node = el(`<section class="ap-screen ap-title">
    <div class="ap-arc"><i class="ap-arc-x"><b class="ap-arc-y"><u></u></b></i></div>
    <i class="ap-pic ap-title-who"></i><i class="ap-title-bowl">${TOILET}</i>
    <div class="ap-logo-slot"></div>
    <p class="ap-tag"></p>
    <div class="ap-main">
      <button type="button" class="ap-btn is-pink is-huge" data-act="levels">Play<small>Fill every toilet</small></button>
      <button type="button" class="ap-btn is-teal is-huge" data-act="turns">Take Turns<small>2 players, 1 bowl</small></button>
      <button type="button" class="ap-btn is-gold is-huge" data-act="wars">Poo Wars<small>2 players, or the computer</small></button></div>
    <nav class="ap-links">${btn('how', 'How to play', 'ghost')}${btn('sound', '<span class="ap-ico"></span><span data-sound></span>', 'ghost')}${btn('settings', 'Settings', 'ghost')}<a class="ap-btn is-ghost" href="../angrypoop/">The original</a><a class="ap-btn is-ghost" href="../">poopfriends.com</a></nav>${FULL}</section>`);
  node.querySelector('.ap-logo-slot').append(createLogo());
  const who = node.querySelector('.ap-title-who'), poo = node.querySelector('.ap-arc u'), tag = node.querySelector('.ap-tag');
  return {
    node, primary: 'levels',
    enter() { const a = any(ANIMAL_IDS); setPic(who, 'face.' + a); poo._pic = null; poo.innerHTML = pooSVG(a); tag.textContent = any(TAGS); },
  };
}

export function createPause() {
  const node = el(`<section class="ap-screen ap-shade"><div class="ap-box"><h1>Paused</h1><p class="ap-line"></p>
    <div class="ap-col">${btn('resume', 'Carry on', 'pink')}${btn('retry', 'Start again')}${btn('out', 'Pick another level')}
    <div class="ap-pair">${btn('how', 'How to play', 'ghost')}${btn('settings', 'Settings', 'ghost')}${btn('title', 'Leave', 'ghost')}</div></div></div>${FULL}</section>`);
  return {
    node, primary: 'resume', back: 'resume',
    enter(d) {
      const L = d && d.level, mode = (d && d.mode) || 'solo';
      node.querySelector('.ap-line').textContent = mode === 'wars' ? 'A gentlemanly truce.' : L && L.hint ? `Tip: ${words(L.hint)}` : any(['Good time for a loo break.', 'Go on. You know you need to.', 'The poo is still angry.']);
      setText(node.querySelector('[data-act=out]'), mode === 'solo' ? 'Pick another level' : 'Change the players');
    },
  };
}

/* ------------------------------------------------------------------ how to play: pictures over words */
const S = (body) => `<svg viewBox="0 0 320 170" aria-hidden="true">${body}</svg>`;
const put = (inner, x, y, s) => inner.replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);
const GROUND = '<g transform="translate(-160) scale(2 1)"><path d="M0 138q80-14 160-4t160-2v38H0z" fill="#d07c84"/><path d="M0 138q80-14 160-4t160-2v9q-80 8-160 2T0 147z" fill="#f4eee0"/></g>';
const FORK = (x) => `<path d="M${x} 142V98M${x} 100q-17-6-17-32M${x} 100q17-6 17-32" stroke="#7a4524" stroke-width="11" stroke-linecap="round" fill="none"/>`;
const HAND = (x, y) => `<g transform="translate(${x} ${y}) rotate(-20) scale(.62)"><path d="M-9 4q9-14 18 0l2 30q23-4 31 8l-2 36q-26 20-54 2l-18-28q2-14 18-4z" fill="#fbf5e8" stroke="#2a1026" stroke-width="7" stroke-linejoin="round"/></g>`;
const DOTS = (d) => `<path d="${d}" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 14" fill="none"/>`;
const PADS = [
  ['Pull and let go', 'Drag back from anywhere. The dots show where it goes. Further back, further away.',
    S(`${GROUND}${DOTS('M150 62Q225 6 300 84')}${FORK(140)}<path d="M125 70 62 112M156 70 62 112" stroke="#ee4290" stroke-width="7" stroke-linecap="round"/>${put(pooSVG('cow'), 38, 84, 50)}${HAND(76, 120)}`)],
  ['Tap for the trick', 'Tap anywhere while it flies. Every animal has its own trick.',
    S(`${DOTS('M10 140Q60 60 140 60')}<circle cx="160" cy="66" r="42" fill="none" stroke="#fabc34" stroke-width="7"/>${put(pooSVG('rabbit'), 130, 36, 60)}${[[236, 30], [252, 60], [250, 92], [232, 122]].map(([x, y]) => put(pooSVG('rabbit'), x, y, 26)).join('')}${HAND(176, 96)}`)],
  ['Anything counts', 'Fill every toilet to win. Anything in the bowl counts: a poo, a phone, somebody\'s teeth.',
    S(`${GROUND}${DOTS('M0 112Q84-40 178 40')}${DOTS('M300 6Q246 6 222 44')}${put(TOILET, 166, 44, 100)}${put(pooSVG('penguin'), 64, 12, 40)}%T${'<g fill="#5fd6d0"><circle cx="246" cy="60" r="6"/><circle cx="262" cy="72" r="5"/><circle cx="172" cy="62" r="4"/></g>'}`)],
  ['Wreck it', 'Every building has a weak point. Knock that out and the lot comes down.',
    S(`${GROUND}<g transform="rotate(9 170 130)"><g fill="#a9683a" stroke="#5a3016" stroke-width="4"><rect x="128" y="76" width="134" height="13" rx="4"/><rect x="128" y="26" width="134" height="13" rx="4"/><rect x="136" y="40" width="13" height="35" rx="3"/><rect x="240" y="40" width="13" height="35" rx="3"/><rect x="240" y="90" width="13" height="44" rx="3"/></g><g fill="#ff9cc0" stroke="#a0446c" stroke-width="4"><rect x="164" y="44" width="29" height="31" rx="5"/><rect x="198" y="44" width="29" height="31" rx="5"/><rect x="172" y="-6" width="30" height="31" rx="5"/></g></g>${DOTS('M0 74Q60 68 112 100')}${put(pooSVG('wombat'), 104, 84, 42)}<g fill="#bff0ee" stroke="#3b8f90" stroke-width="3" stroke-linejoin="round"><path d="M150 96l12 6-9 9zM158 118l14-2-7 13zM146 126l-9 9 13 2z"/></g>`)],
  ['Set off the machine', 'Cut a rope, tip a domino. Every step makes the next bowl worth more: x2, x3, up to x10.',
    S(`${GROUND}<path d="M44 0v26M44 38v8" stroke="#e8b27a" stroke-width="6" stroke-linecap="round"/><path d="M28 24l32 14M60 24L28 38" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/><circle cx="44" cy="68" r="21" fill="#35347e"/><circle cx="38" cy="60" r="4" fill="#fff"/><g fill="#a9683a" stroke="#5a3016" stroke-width="4"><rect x="92" y="86" width="14" height="48" rx="3" transform="rotate(34 99 134)"/><rect x="128" y="86" width="14" height="48" rx="3" transform="rotate(18 135 134)"/><rect x="164" y="86" width="14" height="48" rx="3"/></g><rect x="198" y="124" width="46" height="12" rx="4" fill="#5c2666"/><rect x="205" y="114" width="32" height="12" rx="6" fill="#e8322c"/>${put(TOILET, 250, 76, 64)}<g font-weight="900" font-family="Trebuchet MS, system-ui" fill="#fabc34" stroke="#2a1026" stroke-width="8" paint-order="stroke" stroke-linejoin="round"><text x="78" y="38" font-size="26">x2</text><text x="132" y="54" font-size="33">x3</text><text x="196" y="52" font-size="43">x4</text></g>`)],
  ['Bounce it in', 'Walls, pads and pipes count as steps too. Moving things do not.',
    S(`${GROUND}<rect x="80" y="124" width="82" height="18" rx="9" fill="#ee4290"/>${DOTS('M14 20Q90 40 118 112Q160-6 236 58')}${put(TOILET, 214, 52, 90)}<text x="164" y="42" font-size="40" font-weight="900" font-family="Trebuchet MS, system-ui" fill="#fabc34" stroke="#2a1026" stroke-width="9" paint-order="stroke" stroke-linejoin="round">x2</text>`)],
  ['Eat the snacks', 'Hit bubbles to win them. Tap one before you shoot: explosions, bounce, homing...',
    S(`${put(pooSVG('hippo'), 206, 48, 88)}<path d="M108 84h74m-22-22 24 22-24 22" stroke="#fffaf0" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${put(foodSVG('chili'), 16, 14, 62)}${put(foodSVG('magnet'), 34, 90, 62)}<circle cx="47" cy="45" r="42" fill="#d6f2f0" opacity=".28"/><circle cx="47" cy="45" r="42" fill="none" stroke="#d6f2f0" stroke-width="4"/>`)],
  ['Poo Wars', 'Fling it at each other. Mind the wind. Hits earn upgrades. Win two rounds.',
    S(`<path d="M-100 118h104v54h-104zM316 114h110v58H316z" fill="#8c5636"/><path d="M-100 118h104v10h-104zM316 114h110v10H316z" fill="#78b04a"/><path d="M0 118q50-14 96 2 60 44 126 6 50-20 98-10v54H0z" fill="#8c5636"/><path d="M0 118q50-14 96 2 60 44 126 6 50-20 98-10v10q-50-8-98 10-66 38-126-6Q50 114 0 128z" fill="#78b04a"/>${DOTS('M78 60Q160-30 246 60')}${put(pooSVG('goose'), 142, 2, 40)}<g>${'%A'}${'%B'}</g>`)],
];
export function createHow() {
  const face = (n, x) => `<foreignObject x="${x}" y="46" width="74" height="74"><i xmlns="http://www.w3.org/1999/xhtml" class="ap-pic" style="display:block;width:74px;height:74px" data-pic="face.${n}"></i></foreignObject>`;
  const thing = (n, x, y, s, a) => `<foreignObject x="${x}" y="${y}" width="${s}" height="${s}" transform="rotate(${a} ${x + s / 2} ${y + s / 2})"><i xmlns="http://www.w3.org/1999/xhtml" class="ap-pic" style="display:block;width:${s}px;height:${s}px" data-pic="thing.${n}"></i></foreignObject>`;
  const loose = thing('phone', 206, 0, 52, 24) + thing('teeth', 262, 6, 46, -14) + thing('ring', 142, 4, 34, 12);
  const node = el(`<section class="ap-screen ap-how"><h1>How to play</h1><div class="ap-pads">${PADS.map(([t, s, p], i) => `<article class="${t === 'Bounce it in' ? 'is-spare' : ''}"><div class="ap-pad-pic">${p.replace('%T', loose).replace('%A', face('goose', 20)).replace('%B', face('cow', 226))}</div><h3><b>${i + 1}</b>${t}</h3><p>${s}</p></article>`).join('')}</div>
    <div class="ap-foot"><p class="ap-keys"></p>${btn('back', 'Got it', 'pink')}</div></section>`);
  const heads = [...node.querySelectorAll('h3')].map((n) => n.lastChild), texts = [...node.querySelectorAll('article p')];
  const paint = () => {
    PADS.forEach(([t, s], i) => { heads[i].textContent = words(t); setText(texts[i], words(s)); });
    setText(node.querySelector('.ap-keys'), coarse() ? 'Slide two fingers to look around, pinch to zoom. The eye button shows the whole level.' : 'Right drag to look around, wheel to zoom, V for the whole level. Space trick, 1 2 3 eat, R again, P pause.');
  };
  onCoarse(() => { if (!node.hidden) paint(); });
  return { node, primary: 'back', back: 'back', enter() { fillPics(node); paint(); } };
}

/* ------------------------------------------------------------------ settings */
export function createSettings(app) {
  const row = (k, name) => `<div class="ap-set"><b>${name}</b><button type="button" class="ap-round" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="ap-round" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="ap-screen ap-settings"><div class="ap-box"><h1>Settings</h1>
    ${row('music', 'Music')}${row('fx', 'Rude noises')}
    <div class="ap-set"><b>Picture</b><div class="ap-seg">${[['Quick', 'old laptops'], ['Nice', 'most of us'], ['Glorious', 'every drip']].map(([a, b], i) => `<button type="button" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <p class="ap-line">If it judders, go for Quick. The poo does not mind.</p>
    <div class="ap-col">${btn('back', 'Done', 'pink')}${btn('secret', 'Staff only', 'ghost', 'hidden')}</div></div></section>`);
  const vol = (k) => num(app.save && app.save.vol && app.save.vol[k], 0.7);
  const paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.style.setProperty('--f', v * 10 + '%'); r.closest('.ap-set').querySelector('output').textContent = v || 'off'; }
    const quality = num(app.save && app.save.quality, 1);
    for (const b of node.querySelectorAll('[data-q]')) b.classList.toggle('is-on', +b.dataset.q === quality);
  };
  const set = (k, v) => { if (app.setVolume) app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); });
  node.addEventListener('change', (e) => e.target.blur());
  node.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]');
    if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); }
    if (b && app.setQuality) { app.setQuality(+b.dataset.q); paint(); }
  });
  return { node, primary: 'back', back: 'back', enter() { node.querySelector('[data-act=secret]').hidden = !(app.save && app.save.seen && app.save.seen.secret); paint(); } };
}

/* ------------------------------------------------------------------ the secret menu: seven quick taps on the logo, or typing "poop" (index.js) */
export function createSecret(app) {
  const row = (k, name, note) => `<button type="button" class="ap-switch" data-cheat="${k}" role="switch"><span><b>${name}</b><small>${note}</small></span><i></i></button>`;
  const node = el(`<section class="ap-screen ap-secret"><div class="ap-box"><h1>Staff only</h1><p class="ap-line">You found the cleaners' cupboard. Touch anything you like.</p>
    ${row('unlock', 'All levels open', 'Go anywhere on the map')}${row('foods', 'Full tray on every level', 'Three snacks to start with. Not in Poo Wars')}
    <div class="ap-forget"><button type="button" class="ap-btn is-ghost" data-forget="ask">Forget my progress</button>
      <div hidden><p class="ap-line">All rolls and best scores go down the drain. There is no getting them back.</p><div class="ap-pair"><button type="button" class="ap-btn is-ghost" data-forget="no">Keep them</button><button type="button" class="ap-btn is-pink" data-forget="yes">Flush it all</button></div></div><p class="ap-line ap-forgot" hidden>Gone. Fresh as a new bowl.</p></div>
    <div class="ap-col">${btn('back', 'Done', 'pink')}</div></div></section>`);
  const ask = node.querySelector('[data-forget=ask]'), sure = node.querySelector('.ap-forget>div'), gone = node.querySelector('.ap-forgot');
  const step = (n) => { ask.hidden = n !== 0; sure.hidden = n !== 1; gone.hidden = n !== 2; };
  const paint = () => { for (const b of node.querySelectorAll('[data-cheat]')) { const on = !!app.save.cheat[b.dataset.cheat]; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on); } };
  node.addEventListener('click', (e) => {
    const c = e.target.closest('[data-cheat]'), f = e.target.closest('[data-forget]');
    if (c) { const k = c.dataset.cheat; app.save.cheat[k] = !app.save.cheat[k]; app.saveNow(); paint(); }
    if (f) { const a = f.dataset.forget; if (a === 'yes') { app.save.levels = {}; app.save.seen = { secret: 1 }; app.saveNow(); } step(a === 'ask' ? 1 : a === 'yes' ? 2 : 0); }
  });
  return {
    node, primary: 'back', back: 'back',
    enter() { if (!app.save.cheat) app.save.cheat = { unlock: false, foods: false }; if (!app.save.seen) app.save.seen = {}; if (!app.save.seen.secret) { app.save.seen.secret = 1; app.saveNow(); } step(0); paint(); },
  };
}
