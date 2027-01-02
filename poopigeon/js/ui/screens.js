// The small screens: loading, title, pause, result, how to play, settings. (Setting up is setup.js.) Still pictures, all of them (HEAT). From poohockey/js/ui/screens.js.
import { el, btn, num, clamp01, ICON, setText } from './dom.js';
import { at, dots, person, pigeon, poopDrop, splat } from './art.js';
import { PACES, RANKS, SPECIALS, WORLDS, ZOOM_NAMES } from '../core/catalog.js';
import { howTo, PRE } from './hud.js';
import { createLogo } from './logo.js';

export function createLoading() {
  const node = el('<section class="pg-screen pg-loading pf-table"><div><h1 class="pf-title yel">Look Out Below</h1><div class="pg-load"><u><i></i></u></div><p class="pg-note"></p></div></section>'), bar = node.querySelector('u i'), note = node.querySelector('.pg-note'); let f0 = 0;
  return { node, enter() { f0 = 0; this.progress(0.02, ''); }, progress(f, label) { f0 = Math.max(f0, clamp01(num(f))); bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; if (label) note.textContent = label; } };
}
const FULL = `<button type="button" class="pf-btn icon sky pg-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;
export function createTitle() {
  const node = el(`<section class="pg-screen pg-title"><div class="pg-title-name"></div><div class="pg-title-go">${btn('one', 'Fly', 'pink lg')}<div class="pg-more">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>${FULL}</section>`);
  if (window.pfClay) node.prepend(window.pfClay.home()); node.querySelector('.pg-title-name').append(createLogo()); return { node, primary: 'one' };
}
const lines = () => howTo().map((l) => `<p>${l}</p>`).join('');
export function createPause() {
  const node = el(`<section class="pg-screen pg-pause"><div class="pg-box pf-slab"><h1 class="pf-plate big">Paused</h1><div class="pf-col">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div><div class="pg-lines"></div></div>${FULL}</section>`);
  const paint = () => { node.querySelector('.pg-lines').innerHTML = lines(); }; return { node, primary: 'resume', back: 'resume', enter: paint, repaint: paint };
}
const HOW = { head: ['Bullseye', 'good'], body: ['Got them', 'good'], named: ['Right in it', 'good'], wrong: ['Wrong one', 'bad'], late: ['Too slow', 'bad'] };
export function createResult(app) {
  const node = el(`<section class="pg-screen pg-result"><div class="pg-result-in"><h1 class="pf-plate big yel"></h1><p class="pg-why"></p><div class="pg-sum"><div class="pg-total pf-slab"><span class="pf-num"></span><small></small><p class="pg-special"></p></div><ol class="pg-list pf-slab"></ol></div><div class="pf-row wrap pg-foot">${btn('again', 'Again', 'pink lg')}${btn('onward', 'Next', 'mint')}${btn('setup', 'Choose')}${btn('title', 'Quit to title')}</div></div></section>`), q = (s) => node.querySelector(s);
  return { node, primary: 'again', back: 'title', enter(r) {
    r = r || app.result; if (!r) return; const W = WORLDS[r.world] || WORLDS.park; let k = RANKS[0]; for (const x of RANKS) if (r.score >= x[0]) k = x; setText(q('h1'), k[1]); setText(q('.pg-why'), k[2]); setText(q('.pg-total .pf-num'), String(r.score)); setText(q('.pg-total small'), r.record ? `the best yet in ${W.name}, ${PACES[r.pace].name}` : `best in ${W.name}, ${PACES[r.pace].name}: ${Math.max(r.before, 0) || r.score}`); setText(q('[data-act=onward]'), `Next: ${WORLDS[app.nextWorld(r.world)].name}`);
    const n = Object.keys(r.specials).length; setText(q('.pg-special'), r.best ? `${SPECIALS[r.best].name}: ${SPECIALS[r.best].points}${n > 1 ? `, and ${n - 1} more of the ${W.specials.length} specials here` : ''}` : `None of the ${W.specials.length} specials here yet`);
    q('.pg-list').innerHTML = r.results.slice(0, 6).map((c) => `<li class="is-${HOW[c.result][1]}"><span>${/coffee$|tuba$|bowl$|horn$|saxophone$|pool$/.test(c.text) ? PRE.tuba : 'Poop on'} ${c.text}</span><small>${HOW[c.result][0]}${HOW[c.result][1] === 'good' ? `, ${Math.round(c.time)} s` : ''}</small><b>${c.points}</b></li>`).join('');
  } };
}
const SKY = '<path d="M-200-200H400V400H-200z" fill="#7fc3c4"/><path d="M-200 60Q0-10 200 60T400 50V400H-200z" fill="#8fb585"/><path d="M-200 164H400V400H-200z" fill="#e8cca4"/><path d="M-200 160H400" stroke="#7aa552" stroke-width="10"/>', PIC = (b) => `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SKY}${b}</svg>`, W = (d, w = 6) => `<path d="${d}" stroke="#fff3cf" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const CARDS = [
  ['Soar, flap, dive', 'Hold nothing and you soar. Up flaps. Down dives: let go near the ground and you swoop back up.', PIC(`${dots('M22 34Q50 50 84 108T150 128Q176 116 184 62')}${at(70, 78, 0.5, pigeon, 38)}`)],
  ['Let it go', 'Tap to drop. Hold to see where it would land. Drop low and close: people do not stand still. Berry trees fill you up again.', PIC(`${at(62, 62, 0.5, pigeon)}${dots('M56 84Q112 88 146 112')}${at(148, 146, 0.44, person('#249ea0', '#ee541a', 'smile'))}`)],
  ['Read the card', 'It shows who. A yellow arrow bobs over them, and they stay between the two flags. People in dull coats are only passing by. Hang about and they look up.', PIC(`${at(48, 134, 0.5, person('#b0a89e', '#70523f', 'smile'))}${at(104, 138, 0.5, `<g stroke="#ffe22c" stroke-width="17" stroke-linejoin="round"><path d="M-32 60Q-34 4 0 4T32 60Q0 72-32 60z"/><circle cy="-26" r="32"/><path d="M-12 52v36M12 52v36" stroke-width="32" stroke-linecap="round"/></g>` + person('#249ea0', '#ee541a', 'smile'))}<path d="M104 104L88 86h9V72h14v14h9z" fill="#ffe22c" stroke="#2a1026" stroke-width="4" stroke-linejoin="round"/>${at(158, 134, 0.5, person('#86909a', '#3a2a34', 'smile'))}<g transform="rotate(-3 100 40)"><rect x="24" y="16" width="152" height="42" rx="12" fill="#f6ebd6"/><text x="100" y="45" text-anchor="middle" font-size="19" font-weight="900" fill="#432536" font-family="Arial Rounded MT Bold,Trebuchet MS,sans-serif">the redhead</text></g>`)],
  ['Make it count', 'On the head is best. The splatter counts for everything it reaches. Coffee, ice cream, tubas and cakes are extra. The wrong person ends the card.', PIC(`${at(100, 128, 0.7, person('#f64a8e', '#fcd04a', 'mad', `<g transform="translate(4 -54) scale(.7)">${splat}</g>`))}${at(100, 22, 0.8, poopDrop)}${W('M46 76l-14-10M154 76l14-10M40 108H22M160 108h18')}`)],
];
export function createHow() {
  const node = el(`<section class="pg-screen pg-how"><h1 class="pf-plate big">How to play</h1><div class="pg-cards">${CARDS.map(([t, s, p]) => `<article class="pf-slab"><div class="pg-card-pic">${p}</div><h3>${t}</h3><p>${s}</p></article>`).join('')}</div><div class="pg-lines is-row"></div><div class="pf-row pg-foot">${btn('back', 'Got it', 'pink')}</div></section>`);
  const paint = () => { node.querySelector('.pg-lines').innerHTML = lines(); }; return { node, primary: 'back', back: 'back', enter: paint, repaint: paint };
}
export function createSettings(app) {
  const row = (k, name) => `<div class="pg-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`, seg = (name, k, list) => `<div class="pg-set"><b class="pf-label">${name}</b><div class="pg-seg pf-seg" role="group" aria-label="${name}">${list.map((a, i) => `<button type="button" class="pf-btn" data-${k}="${i}">${a}</button>`).join('')}</div></div>`;
  const node = el(`<section class="pg-screen pg-settings"><div class="pg-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1>${row('music', 'Music')}${row('fx', 'Effects')}${seg('Zoom', 'zoom', ZOOM_NAMES)}${seg('Camera eases by itself', 'ease', ['No', 'Yes'])}${seg('Mark the target', 'mark', ['No', 'Yes'])}${seg('Picture', 'q', ['Cool', 'Nice', 'Sharp'])}<div class="pf-row">${btn('back', 'Done', 'mint')}</div></div></section>`);
  const vol = (k) => num(app.save.vol[k], 0.7), hear = () => { if (app.audio && app.audio.play) app.audio.play('splat'); }, mark = (k, v) => { for (const b of node.querySelectorAll(`[data-${k}]`)) { const on = +b.dataset[k] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
  const paint = () => { for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.pg-set').querySelector('output').textContent = v || 'off'; } mark('q', app.save.quality); mark('zoom', app.save.zoom); mark('ease', app.save.ease ? 1 : 0); mark('mark', app.save.mark ? 1 : 0); }, set = (k, v) => { app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); }); node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx') hear(); });
  node.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset; if (D.vol) { const [k, d] = D.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); if (k === 'fx') hear(); } if (D.q) app.setQuality(+D.q); if (D.zoom) app.zoom(+D.zoom); if (D.ease) app.setEase(+D.ease); if (D.mark) app.setMark(+D.mark); paint(); }); return { node, primary: 'back', back: 'back', enter: paint };
}
