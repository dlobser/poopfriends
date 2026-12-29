// The small screens: loading, title, pause, result, how to play, settings, the keys. (Setting up a race is in setup.js, the timing check in timing.js.)
import { el, btn, any, num, clamp01, coarse, onCoarse, many, ICON, cap, setText, setOn } from './dom.js';
import { fillPics, pooSVG, ROLL, foodAt, pooAt, faceAt, animalName, picTag } from './art.js';
import { ANIMAL_IDS, SONGS } from '../core/catalog.js';
import { ACTS, ACT_NAME, SETS, PAD, isFixed } from './keys.js';
import { PAD_NAME } from './pads.js';
import { createLogo } from './logo.js';
import { duel } from './duel.js';

const SILLY = ['Holding it in', 'Rolling out the clay', 'Stacking the toilet rolls', 'Tuning the band', 'Laying the pipes', 'Cooking the beans', 'Mopping the finish line', 'Counting the sheets. Two-ply', 'Putting the lid down. Putting it up again',
  'Locking all the other toilets', 'Crossing everybody\'s legs', 'Lighting a match', 'Icing the donuts', 'Washing hands. Briefly'];

/** Behind the menus: a wall of clay, two fat pipes and a floor of three lanes with somebody's skid marks. Plain shapes, so there is nothing to wait for. */
export const createBackdrop = () => el(`<div class="ru-back pf-table" hidden><i class="ru-pipe pf-slab"></i><i class="ru-pipe pf-slab is-right"></i>
  <i class="ru-floor pf-slab"><svg viewBox="0 0 1600 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H1600V20H0z" fill="#F6EBD6"/><path d="M0 20H1600V27H0z" fill="#3e1232" opacity=".35"/><path d="M0 118H1600M0 196H1600" stroke="#3e1232" stroke-opacity=".4" stroke-width="8"/><path d="M0 124H1600M0 202H1600" stroke="#fffae8" stroke-opacity=".3" stroke-width="4"/><path d="M80 158q300-26 620-4t560-10" stroke="#7a4a2a" stroke-width="15" stroke-linecap="round" fill="none" opacity=".75"/><path d="M420 250q260 18 700-6" stroke="#7a4a2a" stroke-width="13" stroke-linecap="round" fill="none" opacity=".6"/><g fill="#f4eee0" opacity=".55">${[0, 1, 2].map((r) => Array.from({ length: 11 }, (_, i) => `<ellipse cx="${70 + i * 148 - r * 26}" cy="${94 + r * 78}" rx="13" ry="6"/>`).join('')).join('')}</g></svg></i></div>`);

export function createLoading() {
  const node = el(`<section class="ru-screen ru-loading pf-table"><div>
    <h1 class="pf-title pink">The Runs</h1><p class="ru-silly">${SILLY[0]}...</p>
    <div class="ru-load"><u><i></i></u><b>${pooSVG('cow')}</b></div><p class="ru-loadnote"></p></div></section>`);
  const line = node.querySelector('.ru-silly'), bar = node.querySelector('u i'), poo = node.querySelector('b'), note = node.querySelector('.ru-loadnote');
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
const FULL = `<button type="button" class="pf-btn icon sky ru-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;

export function createTitle(app, pads) {
  const node = el(`<section class="ru-screen ru-title"><div class="ru-title-name"></div>
    <div class="ru-title-go">${btn('one', 'One player', 'pink lg')}<div class="ru-more">${btn('two', 'Two players')}${btn('solo', 'Fun Run<small>nobody to beat</small>')}${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>
    <div class="ru-title-pic"></div>${FULL}</section>`);
  if (window.pfClay) node.prepend(window.pfClay.home());      // the way back to the main page: the kit's own, first thing in the menu
  node.querySelector('.ru-title-name').append(createLogo()); const pic = node.querySelector('.ru-title-pic');
  const two = node.querySelector('[data-act=two]'), say = () => { two.innerHTML = coarse() && !pads.count ? 'Two players<small>needs a keyboard</small>' : 'Two players'; }; onCoarse(say);
  return {
    node, get primary() { return app.save && app.save.last && app.save.last.mode === 'two' && !coarse() ? 'two' : app.save && app.save.last && app.save.last.mode === 'solo' ? 'solo' : 'one'; },
    repaint: say, enter() { say(); const a = any(ANIMAL_IDS), b = any(ANIMAL_IDS.filter((x) => x !== a)); pic.replaceChildren(duel(a, b)); },
  };
}

/* ------------------------------------------------------------------ what the hands do, in one line. drop: false in a fun run, where there is nobody to throw one at */
/** The key caps for some of the things one can do. i: which keys, or PAD: then the controller's buttons, one or the other (several things: the first of each) */
export function caps(keys, i, ...acts) {
  if (i !== PAD) return acts.map((a) => cap(keys.of(i, a))).join('');
  const all = [...new Set(acts.map((a) => PAD_NAME[a]).map(String))].map((s) => s.split(',')); return all.length > 1 ? all.map((n) => cap(n[0])).join('') : all[0].map(cap).join(' or ');
}
export function keyRow(keys, i, drop = true) { const k = (...a) => caps(keys, i, ...a); return `<span>${k('up', 'down')} change lane</span><span>${k('jump')} jump</span><span>${k('boost')} blast off</span>${drop ? `<span>${k('drop')} throw a poo</span>` : ''}`; }
export const thumb = (drop = true) => '<span><b>Swipe up, down</b> change lane</span><span><b>Tap</b> jump</span><span><b>Swipe right</b> blast off</span>' + (drop ? '<span><b>Swipe left</b> throw a poo</span>' : '');

/* ------------------------------------------------------------------ pause */
export function createPause(app, keys, pads) {
  const node = el(`<section class="ru-screen ru-pause"><div class="ru-box pf-slab"><h1 class="pf-plate big">Paused</h1>
    <div class="pf-col ru-menu">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div>
    <div class="ru-sides"></div></div>${FULL}</section>`);
  const sides = node.querySelector('.ru-sides'); let shown;
  return {
    node, primary: 'resume', back: 'resume', repaint() { this.enter(shown); },
    enter(g) {
      shown = g; g = g || app.game || {}; const two = g.mode === 'two', drop = g.mode !== 'solo', f = (g.friends || []).slice(0, two ? 2 : 1);
      sides.innerHTML = f.map((a, p) => `<div class="ru-side pf-slab sunk is-p${p}">${picTag('face.' + a)}<div><b>${animalName(a)}${two ? `, player ${p + 1}` : ', you'}</b><p class="ru-keyline">${two || pads.using ? keyRow(keys, pads.on(p, two) ? PAD : p, drop) : coarse() ? thumb(drop) : keyRow(keys, 2, drop)}</p></div></div>`).join('');
      fillPics(sides);
    },
  };
}

/* ------------------------------------------------------------------ the result of a race */
const WON = ['Sweet, sweet relief.', 'Ahhhh.', 'And there was even paper.', 'Take your time in there.'], LOST = ['It happens to everybody.', 'You will want a towel.', 'So close. And yet so warm.', 'Nobody look down.'];
export function createResult(app, input) {
  const node = el(`<section class="ru-screen ru-result"><div class="ru-result-pic"></div><div class="ru-result-say"><h1 class="pf-plate big yel"></h1><p class="ru-line"></p>
    <div class="ru-table pf-slab"></div><p class="ru-offer pf-slab" hidden></p><div class="pf-row wrap ru-foot"></div></div></section>`);
  const q = (s) => node.querySelector(s); let shown = null;
  /** a fun run: this run beside the best one on this song. r.solo = { best: { score, clean, streak }, fresh: the same names, true where this run has just set it } */
  function solo(r, me) {
    const x = (r.runners || [])[0] || {}, { best = {}, fresh = {} } = r.solo || {}, n = (k) => Math.round(num(x[k])), row = (label, v, k) => `<div role="row"><span>${label}</span><b>${v}</b><b class="${k && fresh[k] ? 'is-best' : ''}">${k ? (fresh[k] ? 'New best!' : Math.round(num(best[k]))) : ''}</b></div>`;
    setText(q('h1'), 'Made it!'); setText(q('.ru-line'), `${fresh.score ? 'Your best run yet. ' : ''}${any(WON)}`);
    q('.ru-table').innerHTML = `<div role="row" class="is-head"><span>${animalName(me)}, ${(SONGS[r.song] || {}).name || ''}</span><span>This run</span><span>Best run</span></div>${row('Score', n('score'), 'score')}${row('Clean presses', n('clean'), 'clean')}${row('Near, and off', `${n('near')}, ${n('off')}`)}${row('Best streak', n('best'), 'streak')}${row('Trips', n('trips'))}${row('Splats', n('splats'))}${row('Snacks', n('snacks'))}`;
  }
  return {
    node, primary: 'again', back: 'title',
    enter(r) {
      r = r || app.result || {}; const alone = r.mode === 'solo'; setOn(node, 'is-solo', alone);
      const f = r.friends || ['rabbit', 'cow'], two = r.mode === 'two', w = !alone && r.winner === 1 ? 1 : 0, name = (p) => animalName(f[p]), R = [0, 1].map((p) => (r.runners || [])[p] || {}), gap = Math.round(num(r.gap));
      q('.ru-result-pic').replaceChildren(duel(f[w], alone ? null : f[1 - w]));
      if (alone) solo(r, f[0]); else {
      setText(q('h1'), two || w ? `${name(w)} got the toilet!` : 'You got the toilet!');
      setText(q('.ru-line'), `${gap >= 1 ? `By ${many(gap, 'beat')}.` : 'By a whisker: more clean presses.'} ${any(two || !w ? WON : LOST)}`);
      const row = (label, k, less) => { const v = R.map((x) => Math.round(num(x[k]))), best = (p) => (less ? v[p] < v[1 - p] : v[p] > v[1 - p]); return `<div role="row"><b class="${best(0) ? 'is-best' : ''}">${v[0]}</b><span>${label}</span><b class="${best(1) ? 'is-best' : ''}">${v[1]}</b></div>`; };
      q('.ru-table').innerHTML = `<div role="row" class="is-head"><b>${picTag('face.' + f[0])}</b><span>${two ? 'Player 1 and player 2' : `You and ${name(1)}`}<br>${(SONGS[r.song] || {}).name || ''}</span><b>${picTag('face.' + f[1])}</b></div>${row('Clean presses', 'clean')}${row('Best streak', 'best')}${row('Falls', 'trips', true)}${row('Splats', 'splats', true)}${row('Direct hits', 'hits')}${row('Snacks', 'snacks')}`;
      }
      // once ever, and only if the presses were steadily off to one side: perhaps it is the headphones and not the player
      if (r !== shown) { shown = r; const h = !two && input && input.habit, seen = app.save && (app.save.seen ||= {}), offer = h && h.steady && Math.abs(h.ms) > 45 && seen && !seen.timing; q('.ru-offer').hidden = !offer; setOn(node, 'has-offer', offer);
        if (offer) { seen.timing = 1; if (app.saveNow) app.saveNow(); q('.ru-offer').innerHTML = `<span>Nearly all your presses came a little ${h.ms > 0 ? 'late' : 'early'}. It may be your speaker or your screen, not you.</span>${btn('timing', 'Check the timing', 'sky sm')}`; } }
      q('.ru-foot').innerHTML = btn('again', two ? 'Race again!' : w ? 'Try again' : 'Run it again', 'pink lg') + btn('setup', 'Another song') + btn('title', 'Menu');
      fillPics(node);
    },
  };
}

/* ------------------------------------------------------------------ how to play: pictures over words */
const LANE = [62, 100, 138];
const S = (body) => `<svg viewBox="0 0 320 170" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="M0 44H320V170H0z" fill="#b8646e"/><path d="M0 37H320V47H0z" fill="#f4eee0"/><path d="M0 82H320M0 120H320" stroke="#8d4552" stroke-width="4"/>${LANE.map((y) => [40, 100, 160, 220, 280].map((x) => `<ellipse cx="${x}" cy="${y + 9}" rx="7" ry="3" fill="#f4eee0" opacity=".6"/>`).join('')).join('')}<g class="ru-lump">${body}</g></svg>`;
const INK = '#2a1026', line = (d, w, c) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const ARROW = (d, c = '#ffd566') => line(d, 10, c);
/** somebody running, feet at x, y */
const RUN = (id, x, y, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a})">${line('M-4-16Q-16-10-22 0M4-16Q16-14 14-2', 8, INK)}<ellipse cx="0" cy="-26" rx="14" ry="15" fill="#e9ddc6"/>${faceAt(id, -21, -72, 42)}</g>`;
const ROLLS = (x, y) => [0, 1, 2].map((i) => `<rect x="${x - 17}" y="${y - 20 * (i + 1)}" width="34" height="19" rx="7" fill="#fbf5e8"/><path d="M${x - 13} ${y - 20 * i - 3}h26" stroke="#d6c3a0" stroke-width="3" stroke-linecap="round"/><ellipse cx="${x}" cy="${y - 20 * (i + 1) + 5}" rx="6" ry="2.500" fill="#b98a58"/>`).join('');
const PIPE = (x) => `<path d="M${x + 14} 50L${x - 12} 152" stroke="#17605f" stroke-width="24" stroke-linecap="round"/><path d="M${x + 14} 50L${x - 12} 152" stroke="#2ba3a2" stroke-width="20" stroke-linecap="round"/><path d="M${x + 9} 52L${x - 16} 148" stroke="#9fe6df" stroke-width="5" stroke-linecap="round"/>`;
const GAS = (x, y) => [[0, 0, 15], [-22, 6, 12], [-14, -13, 11], [-38, -4, 8]].map(([a, b, r]) => `<circle cx="${x + a}" cy="${y + b}" r="${r}" fill="#c9cf7a" opacity=".9"/>`).join('');
const TARGET = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="34" ry="12" fill="none" stroke="#a3141c" stroke-width="7"/><ellipse cx="${x}" cy="${y}" rx="34" ry="12" fill="none" stroke="#e8282e" stroke-width="5"/><ellipse cx="${x}" cy="${y}" rx="15" ry="5" fill="none" stroke="#fbf5e8" stroke-width="4"/>`;
const PLANE = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-40 4L34-20 26 2z" fill="#fff"/><path d="M-40 4L26 2 32 20z" fill="#e6d9c0"/></g>${line(`M${x + 44} ${y - 14}h24M${x + 40} ${y + 2}h36M${x + 44} ${y + 18}h22`, 4, '#fbf5e8')}`;
const SPRAY = (x, y) => `<path d="M${x - 30} ${y - 74}H${x + 30}M${x} ${y - 74}V${y - 58}" stroke="#17605f" stroke-width="22"/><path d="M${x - 30} ${y - 74}H${x + 30}M${x} ${y - 74}V${y - 58}" stroke="#2ba3a2" stroke-width="18"/><ellipse cx="${x}" cy="${y}" rx="40" ry="10" fill="#7a4a2a"/>${line(`M${x - 9} ${y - 44}q-3 20-10 40M${x} ${y - 44}v42M${x + 9} ${y - 44}q3 20 10 40`, 8, '#7a4a2a')}`;
const BALL = (x, y) => `<circle cx="${x}" cy="${y}" r="26" fill="#7a4a2a"/><path d="M${x - 10} ${y + 5}q-4-17 9-16t7 13-9 3" stroke="#a5703f" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="${x + 13}" cy="${y - 13}" r="3.500" fill="#ffe28a"/><circle cx="${x - 15}" cy="${y - 9}" r="3.500" fill="#ffe28a"/>`;
const TAB = (x, y) => `<rect x="${x - 17}" y="${y - 22}" width="34" height="44" rx="9" fill="#e8282e" stroke="#fbf5e8" stroke-width="4"/>${line(`M${x} ${y - 12}v13M${x} ${y + 12}v0`, 7, '#ffe28a')}`;
const PADS = [
  ['Change lane', ['up', 'down'], '<b>Swipe up or down</b>', S(`${ROLLS(206, 112)}${RUN('rabbit', 92, 108)}${ARROW('M122 92Q150 88 160 66m-14 5 14-5 6 14')}`)],
  ['Jump', ['jump'], '<b>Tap</b>', S(`${PIPE(190)}${RUN('goose', 186, 78, -8)}${ARROW('M92 118Q116 40 158 34m-14-9 14 9-10 13')}`)],
  ['Do it on the beat', null, 'A clean press fills your gut.', S(`${[40, 100, 160, 220, 280].map((x, i) => `<circle cx="${x}" cy="104" r="${i === 2 ? 27 : 14}" fill="${i === 2 ? '#F0307F' : '#ffd566'}"/>`).join('')}<text x="160" y="58" class="ru-pad-x">clean!</text>`)],
  ['Gut full? Blast off', ['boost'], '<b>Swipe right</b>', S(`${foodAt('beans', 14, 78, 34)}${foodAt('chili', 50, 78, 34)}${GAS(150, 96)}${RUN('elephant', 192, 118, 16)}${ARROW('M232 92H292m-14-12 14 12-14 12')}`)],
  ['Flying or spraying?', ['up', 'down'], '<b>Swipe up or down</b>. No jumping these!', S(`${SPRAY(252, 76)}${PLANE(196, 94)}${RUN('cow', 78, 116)}${ARROW('M106 104Q128 112 132 140m-13-9 13 9 9-13')}`)],
  ['! It is behind you', ['jump', 'up', 'down'], 'Jump it or change lane.', S(`${TAB(26, 62)}${BALL(92, 106)}${line('M46 92h16M40 108h20M46 124h16', 4, '#fbf5e8')}${RUN('bird', 206, 78, -8)}${ARROW('M126 108H252m-14-12 14 12-14 12')}`)],
  ['Throw one at them', ['drop'], '<b>Swipe left</b>. Half a gut each.', S(`${TARGET(246, 122)}${RUN('penguin', 66, 118)}${RUN('cow', 250, 118)}${ARROW('M92 62Q150-22 226 38m-1-19 1 19-19-1')}${pooAt('penguin', 128, -2, 44)}`)],
  ['One toilet. First one in wins', null, 'The other one does not make it.', '<div class="ru-pad-duel"></div>'],
];
export function createHow(app, keys, pads) {
  const node = el(`<section class="ru-screen ru-how"><h1 class="pf-plate big">How to play</h1><div class="ru-pads">${PADS.map(([t, , , p]) => `<article class="pf-slab"><div class="ru-pad-pic">${p}</div><h3>${t}</h3><p></p></article>`).join('')}</div>
    <div class="pf-row ru-foot">${btn('back', 'Got it', 'pink')}</div></section>`);
  const lines = [...node.querySelectorAll('article p')], paint = () => PADS.forEach(([, k, touch], i) => { lines[i].innerHTML = k && (pads.using || !coarse()) ? caps(keys, pads.using ? PAD : 2, ...k) + (k[0] === 'drop' ? ' Half a gut each.' : k.length > 2 ? ' Jump it or change lane.' : i === 4 ? ' Change lane. No jumping these.' : '') : touch; });
  onCoarse(() => { if (!node.hidden) paint(); });
  return { node, primary: 'back', back: 'back', repaint: paint, enter() { paint(); const g = app.game && app.game.friends, alone = !!app.game && app.game.mode === 'solo'; setOn(node, 'is-solo', alone); [...node.querySelectorAll('article')].forEach((a, i) => { a.hidden = alone && i > 5; });      // from a fun run: not the two about somebody else
    if (!alone) node.querySelector('.ru-pad-duel').replaceChildren(duel(g ? g[0] : 'elephant', g ? g[1] : 'rabbit')); } };
}

/* ------------------------------------------------------------------ settings */
export const offsetWords = (ms) => (ms ? `${Math.abs(ms)} ms ${ms < 0 ? 'earlier' : 'later'}` : 'as they come');
export function createSettings(app) {
  const row = (k, name) => `<div class="ru-set"><b class="pf-label">${name}</b><button type="button" class="pf-btn icon" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input class="pf-slider" type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="pf-btn icon" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="ru-screen ru-settings"><div class="ru-panel pf-slab"><h1 class="pf-plate big yel">Settings</h1>
    ${row('music', 'Music')}${row('fx', 'Effects')}
    <div class="ru-set" data-row="q"><b class="pf-label">Picture</b><div class="ru-seg pf-seg" role="group" aria-label="Picture">${[['Quick', 'old laptops'], ['Nice', 'most of us'], ['Glorious', 'every drip']].map(([a, b], i) => `<button type="button" class="pf-btn" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <div class="pf-row wrap">${btn('timing', 'Timing check<small></small>')}${btn('keys', 'Change the keys')}${btn('back', 'Done', 'mint')}</div></div></section>`);
  const vol = (k) => num(app.save && app.save.vol && app.save.vol[k], 0.7), rude = () => { if (app.audio && app.audio.play) app.audio.play('boost'); };
  const paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.closest('.ru-set').querySelector('output').textContent = v || 'off'; }
    const quality = num(app.save && app.save.quality, 1); node.querySelector('[data-row=q]').hidden = !app.setQuality; node.querySelector('[data-act=timing] small').textContent = `presses count ${offsetWords(Math.round(num(app.save && app.save.offset)))}`;
    for (const b of node.querySelectorAll('[data-q]')) { const on = +b.dataset.q === quality; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  };
  const set = (k, v) => { if (app.setVolume) app.setVolume(k, clamp01(v)); paint(); };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (k) set(k, e.target.value / 10); });
  node.addEventListener('change', (e) => { e.target.blur(); if (e.target.dataset.range === 'fx') rude(); });
  node.addEventListener('click', (e) => {
    const v = e.target.closest('[data-vol]'), b = e.target.closest('[data-q]');
    if (v) { const [k, d] = v.dataset.vol.split(' '); set(k, Math.round(vol(k) * 10 + +d) / 10); if (k === 'fx') rude(); }
    if (b && app.setQuality) { app.setQuality(+b.dataset.q); paint(); }
  });
  return { node, primary: 'back', back: 'back', enter: paint };
}

/** Changing the keys. While it waits for one it takes the whole keyboard (index.js asks take() first). */
export function createKeysScreen(app, keys, pads) {
  const HEAD = [['Player 1', 'one player as well'], ['Player 2', 'one player as well'], ['One player', 'on top of the others']], HELLO = 'Choose one, then press its new key.', hello = () => (pads.using ? 'These are for the keyboard. The buttons of a controller stay as they are.' : HELLO);
  const node = el(`<section class="ru-screen ru-keyset"><h1 class="pf-plate big">Keys</h1><div class="ru-binds">${Array.from({ length: SETS }, (_, i) => `<div class="ru-bind pf-slab is-p${i}"><h3>${HEAD[i][0]}<small>${HEAD[i][1]}</small></h3>${ACTS.map((a) => `<button type="button" class="pf-item" data-bind="${i} ${a}"><span>${ACT_NAME[a]}</span><kbd class="pf-key"></kbd></button>`).join('')}</div>`).join('')}</div>
    <p class="ru-line pf-toast" aria-live="polite">${HELLO}</p><div class="pf-row ru-foot">${btn('usual', 'The usual keys')}${btn('back', 'Done', 'mint')}</div></section>`);
  const note = node.querySelector('.ru-line'), binds = [...node.querySelectorAll('[data-bind]')]; let wait = null;
  const paint = (text) => { if (text) setText(note, text); for (const b of binds) { const [i, a] = b.dataset.bind.split(' '), on = !!wait && wait.i === +i && wait.a === a; setOn(b, 'on', on); setText(b.lastElementChild, on ? '...' : keys.of(+i, a)); } };
  const who = (i, a) => `${HEAD[i][0]}, ${ACT_NAME[a].toLowerCase()}`;
  keys.onChange(() => { if (!node.hidden) paint(); });
  node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bind]'), u = e.target.closest('[data-act=usual]'); if (u) { wait = null; keys.reset(); paint('Back to the usual keys.'); } if (!b) return;
    const [i, a] = b.dataset.bind.split(' '); wait = { i: +i, a }; paint(`Press the new key for ${who(+i, a)}. Esc leaves it as it was.`);
  });
  return {
    node, primary: 'back', back: 'back', repaint() { if (!wait) paint(hello()); }, enter() { wait = null; paint(hello()); }, leave() { wait = null; },
    /** true = the key was meant for this */
    take(code) {
      if (!wait) return false; const { i, a } = wait; if (code === 'Escape') { wait = null; paint(hello()); return true; }
      if (isFixed(code)) { paint('The game keeps that one for itself. Press another, or Esc.'); return true; }
      wait = null; const had = keys.bind(i, a, code); paint(`${who(i, a)} is now ${keys.label(code)}.${had ? ` ${who(had.set, had.act)} is now ${keys.of(had.set, had.act)}.` : ''}`); return true;
    },
  };
}

