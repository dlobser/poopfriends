// The small screens: loading, title, pause, result, how to play, settings. (Setting up a race is setup.js.) Still pictures, all of them (HEAT).
import { el, btn, any, num, clamp01, coarse, onCoarse, ICON, setText, setHidden, clock } from './dom.js';
import { fillPics, friendName, picTag, pooSVG } from './art.js';
import { DIFFS, SIZES } from '../core/catalog.js';
import { buttons, handOf } from './hud.js';
import { createLogo } from './logo.js';

const SILLY = ['Lifting the lid', 'Rolling out the clay', 'Bending the pipes', 'Bending them again', 'Growing roots in the plumbing', 'Losing a toy car', 'Collecting hair', 'Asking the goldfish to move over', 'Holding it in', 'Counting the sheets. Two-ply'];
export function createLoading() {
  const node = el(`<section class="rb-screen rb-loading pf-table"><div><h1 class="pf-title pink">Round the Bend</h1><p class="rb-silly">${SILLY[0]}...</p>
    <div class="rb-load"><u><i></i></u><b>${pooSVG('cow')}</b></div><p class="rb-note"></p></div></section>`);
  const line = node.querySelector('.rb-silly'), bar = node.querySelector('u i'), poo = node.querySelector('b'), note = node.querySelector('.rb-note'); let f0 = 0, at = 0, turn = 0;
  return {
    node, enter() { f0 = 0; this.progress(0.02, ''); },
    /** (the silly line changes when there is progress to show, not by a timer) */
    progress(f, label) { f0 = Math.max(f0, clamp01(num(f))); bar.style.transform = `translateX(${(f0 - 1) * 100}%)`; poo.style.left = `${f0 * 88}%`; if (label) note.textContent = label; const t = performance.now(); if (t - at > 1600) { at = t; line.textContent = SILLY[turn++ % SILLY.length] + '...'; } },
  };
}

/** Only where the browser can, and only for fingers (index.js shows it). */
const FULL = `<button type="button" class="pf-btn icon sky rb-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;

export function createTitle(app) {
  const node = el(`<section class="rb-screen rb-title"><div class="rb-title-name"></div>
    <div class="rb-title-go">${btn('one', 'One player', 'pink lg')}${btn('two', 'Two players', 'yel lg')}<div class="rb-more">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>${FULL}</section>`);
  if (window.pfClay) node.prepend(window.pfClay.home());      // the way back to the main page: the kit's own, first thing in the menu
  node.querySelector('.rb-title-name').append(createLogo());
  return { node, get primary() { return app.save && app.save.last && app.save.last.mode === 'two' ? 'two' : 'one'; } };
}

/* ------------------------------------------------------------------ pause */
const sideOf = (p) => ['Player 1', 'Player 2'][p];
export function createPause(app) {
  const node = el(`<section class="rb-screen rb-pause"><div class="rb-box pf-slab"><h1 class="pf-plate big">Paused</h1>
    <div class="pf-col">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div><p class="rb-whose"></p></div>${FULL}</section>`);
  const whose = node.querySelector('.rb-whose');
  const paint = () => {
    const g = app.game || {}, two = g.mode === 'two';
    whose.innerHTML = (two ? [0, 1] : [0]).map((p) => { const h = handOf(p, two), B = buttons(p, two, h); return `<span class="is-p${p}">${two ? `<b>${sideOf(p)}</b> ` : ''}${h === 'touch' ? `Tap the left or right half${two ? ' of your view' : ''}` : `${B[0]} left ${B[1]} right`}</span>`; }).join('') + `<span>Drain No. ${g.seed || '?'}</span>`;
  };
  return { node, primary: 'resume', back: 'resume', enter: paint, repaint: paint };
}

/* ------------------------------------------------------------------ the result */
const pct = (q) => `${Math.min(99, Math.floor(100 * num(q.depth)))}%`;
const YAY = ['Fresh air. Sort of.', 'Hello, ocean.', 'Free as a turd.', 'Somebody warn the swimmers.'], AWW = ['A plumber has been called.', 'It will smell for weeks.', 'They will need a plunger.', 'That is somebody\'s kitchen sink now.'];
/** who won and why, in plain words: [headline, why] */
export function verdict(r) {
  const Q = r.poops || [{}, {}], two = r.mode === 'two', w = r.winner, name = (p) => (two ? friendName((r.friends || [])[p]) : p ? friendName((r.friends || [])[1]) : 'You'), You = (p) => !two && p === 0;
  if (w !== 0 && w !== 1) return ['Nobody wins', 'Both stuck, in the same spot. Romantic.'];
  const l = 1 - w, head = You(w) ? 'You win' : `${name(w)} wins`, W = Q[w] || {}, L = Q[l] || {};
  if (r.why === 'further') return [head, `Both stuck. ${name(w)} got further${pct(W) === pct(L) ? ', by a smear' : `: ${pct(W)} against ${pct(L)}`}.`];
  if (L.state === 'out') return [head, `${name(l)} got stuck at ${pct(L)}. ${name(w)} did not.`];
  return [head, `First one out. ${name(l)} ${You(l) ? 'were' : 'was'} ${pct(L)} of the way down.`];
}
export function createResult(app) {
  const node = el(`<section class="rb-screen rb-result"><div class="rb-result-in"><h1 class="pf-plate big yel"></h1><p class="rb-why"></p>
    <div class="rb-pair"></div><p class="rb-best pf-toast"></p><p class="rb-which"></p>
    <div class="pf-row wrap rb-foot">${btn('again', 'Same drain again', 'pink lg')}${btn('next', 'New drain', 'yel lg')}${btn('setup', 'Change things')}${btn('title', 'Menu')}</div></div></section>`), q = (s) => node.querySelector(s);
  return {
    node, primary: 'again', back: 'title',
    enter(r) {
      r = r || app.result || {}; const [head, why] = verdict(r), two = r.mode === 'two', Q = r.poops || [], F = r.friends || ['rabbit', 'penguin'], B = r.best || {}, D = DIFFS[r.diff] || DIFFS.easy, S = SIZES[r.size] || SIZES.normal, w = r.winner;
      setText(q('h1'), head); setText(q('.rb-why'), `${why} ${any(r.why === 'further' || (!two && w === 1) ? AWW : YAY)}`);
      q('.rb-pair').innerHTML = [0, 1].map((p) => {
        const x = Q[p] || {}, done = x.state === 'done' && num(x.time) > 0, stuck = x.state === 'out';
        return `<div class="rb-one pf-slab is-p${p} ${w === p ? 'is-won' : ''}">${picTag(`poo.${F[p]}.${stuck ? 'out' : w === p ? 'win' : 'swim'}`)}<h2>${friendName(F[p])}</h2><small>${two ? sideOf(p) : p ? 'the computer' : 'you'}</small>
          <div class="pf-row"><div class="pf-stat"><span class="pf-num">${done ? clock(x.time) : pct(x)}</span><span class="pf-label">${done ? 'out' : stuck ? 'then stuck' : 'of the way'}</span></div><div class="pf-stat"><span class="pf-num">${x.hits | 0}</span><span class="pf-label">${(x.hits | 0) === 1 ? 'hit' : 'hits'}</span></div></div></div>`;
      }).join('');
      const best = q('.rb-best'); setHidden(best, !(num(B.time) > 0)); best.classList.toggle('mint', !!B.fresh);
      setText(best, B.fresh ? `New best: ${clock(B.time)}${two ? ', by player 1' : ''}` : `Best: ${clock(B.time)}`); setText(q('.rb-which'), `Drain No. ${r.seed}. ${S.name}, ${D.name.toLowerCase()}.`); fillPics(node);
    },
  };
}

/* ------------------------------------------------------------------ how to play: pictures over words */
const PIC = (body) => `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-200-200H400V400H-200z" fill="#8b5b4a"/>${body}</svg>`;
const TUBE = (d, w = 92) => `<path d="${d}" fill="none" stroke="#e9e4d6" stroke-width="${w}"/><path d="${d}" fill="none" stroke="#2d6d78" stroke-width="${w - 18}"/>`;
const POO = (x, y, k = 0.42, id = 'rabbit', mood = '') => pooSVG(id, mood).replace('<svg ', `<svg x="${x - 50 * k}" y="${y - 55 * k}" width="${100 * k}" height="${100 * k}" `);
const LINE = (d, c = '#ffd566', w = 7, more = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none" ${more}/>`, DOTS = 'stroke-dasharray="1 13"';
/** as in the race: the pipe runs down the picture */
const CARDS = [
  ['You always lean', 'You start off straight. From your first press you lean left or right, and letting go does nothing.', PIC(`${TUBE('M100-200V400', 178)}${LINE('M96 74Q92 126 50 146m20-18-20 18 25 9')}${LINE('M104 74Q108 126 150 146m-20-18 20 18-25 9', '#ff8fbe')}${POO(100, 60, 0.6)}`)],
  ['Waggle to go straight', 'Left, right, left, right. Little taps.', PIC(`${TUBE('M100-200V400', 118)}${LINE('M100-8q-38 20 0 40t0 40 0 40', '#ffd566', 7, DOTS)}${POO(98, 146, 0.56)}`)],
  ['Round a bend', 'Hold its side. Tap the other way before you hit the inside.', PIC(`${TUBE('M52-200V56Q52 138 134 138H400', 84)}${LINE('M54-6V50Q56 122 112 134', '#ffd566', 7, DOTS)}${POO(142, 136, 0.54)}`)],
  ['Walls hurt', 'Slide along one and it drags you slow. <b>Two players:</b> a bump only costs time, more on Hard. Nobody is ever out. <b>One player:</b> three lives; a scrape costs half of one. On Hard, one touch and you are stuck. Ducks count too.', PIC(`${TUBE('M122-200V400', 134)}${LINE('M94 72l12-22M112 98l26-4M98 124l18 18', '#ff6a52', 9)}${LINE('M150-6Q148 60 92 88', '#ffd566', 7, DOTS)}${POO(76, 98, 0.62, 'rabbit', 'out')}`)],
];
const PICKS = [['life', 'a life (one player)'], ['shield', 'pops instead of you'], ['boost', 'faster'], ['small', 'smaller'], ['flush', 'a free ride'], ['clog', 'lands in their way']];
export function createHow(app) {
  const node = el(`<section class="rb-screen rb-how"><h1 class="pf-plate big">How to play</h1><div class="rb-cards">${CARDS.map(([t, s, p]) => `<article class="pf-slab"><div class="rb-card-pic">${p}</div><h3>${t}</h3><p>${s}</p></article>`).join('')}</div>
    <div class="rb-picks pf-slab">${PICKS.map(([k, s]) => `<span>${picTag('icon.' + k)}${s}</span>`).join('')}</div><p class="rb-line"></p><div class="pf-row rb-foot">${btn('back', 'Got it', 'pink')}</div></section>`);
  const line = node.querySelector('.rb-line'), paint = () => { const k = (B) => `${B[0]}${B[1]}`; line.innerHTML = handOf(0, false) === 'pad' ? `Stick, d-pad or ${k(buttons(0, false, 'pad'))}. First one out wins.` : coarse() ? 'Tap the left or right half of your view. First one out wins.' : `Player 1 ${k(buttons(0, true, 'keys'))} Player 2 ${k(buttons(1, true, 'keys'))} One player: either. First one out wins.`; };
  onCoarse(() => { if (!node.hidden) paint(); });
  return { node, primary: 'back', back: 'back', enter() { paint(); fillPics(node); }, repaint: paint };
}

/* ------------------------------------------------------------------ settings */
export function createSettings(app) {
  const row = (k, name) => `<div class="rb-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="rb-screen rb-settings"><div class="rb-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1>${row('music', 'Music')}${row('fx', 'Effects')}
    <div class="rb-set" data-row="q"><b class="pf-label">Picture</b><div class="rb-seg pf-seg" role="group" aria-label="Picture">${[['Cool', 'saves the battery'], ['Nice', 'most of us'], ['Sharp', 'every drip']].map(([a, b], i) => `<button type="button" class="pf-btn" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <div class="rb-set" data-row="pace"><b class="pf-label">Pace</b><div class="rb-seg pf-seg" role="group" aria-label="Pace">${[[0.85, 'Gentle', 'time to think'], [1, 'Normal', 'as built'], [1.15, 'Brisk', 'you asked']].map(([v, a, b]) => `<button type="button" class="pf-btn" data-pace="${v}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <div class="rb-set" data-row="cam"><b class="pf-label">Camera</b><div class="rb-seg pf-seg" role="group" aria-label="Camera">${[['steady', 'Steady', 'the room stays put'], ['turn', 'Turning', 'down is always ahead']].map(([v, a, b]) => `<button type="button" class="pf-btn" data-cam="${v}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <div class="pf-row">${btn('back', 'Done', 'mint')}</div></div></section>`);
  const vol = (k) => num(app.save && app.save.vol && app.save.vol[k], 0.7), rude = () => { if (app.audio && app.audio.play) app.audio.play('boost'); };
  const paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.rb-set').querySelector('output').textContent = v || 'off'; }
    const quality = num(app.save && app.save.quality, 1); for (const b of node.querySelectorAll('[data-q]')) { const on = +b.dataset.q === quality; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    const cam = app.save && app.save.cam === 'turn' ? 'turn' : 'steady'; for (const b of node.querySelectorAll('[data-cam]')) { const on = b.dataset.cam === cam; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    const pace = num(app.save && app.save.pace, 1); for (const b of node.querySelectorAll('[data-pace]')) { const on = Math.abs(+b.dataset.pace - pace) < 0.01; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }      // main, 2026-12-29: the whole game's clock, so the drains stay as fair as they were proved
  };
  const set = (k, v) => { if (app.setVolume) app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); });
  node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx') rude(); });
  node.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]');
    if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); if (k === 'fx') rude(); }
    if (b && app.setQuality) { app.setQuality(+b.dataset.q); paint(); }
    const cm = e.target.closest('[data-cam]'); if (cm && app.setCamera) { app.setCamera(cm.dataset.cam); paint(); }
    const pc = e.target.closest('[data-pace]'); if (pc && app.setPace) { app.setPace(+pc.dataset.pace); paint(); }
  });
  return { node, primary: 'back', back: 'back', enter: paint };
}
