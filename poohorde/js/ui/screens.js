// The small screens: loading, title, pause, result, how to play, settings, the keys. (Choosing friends is in setup.js, the break in break.js.)
import { el, btn, any, num, clamp01, coarse, onCoarse, many, ICON, setText, setOn } from './dom.js';
import { fillPics, pooSVG, foeAt, pooAt, faceAt, animalName, picTag, iconSVG } from './art.js';
import { ANIMAL_IDS, ANIMALS, WEAPONS, ROOMS, WAVES } from '../core/catalog.js';
import { ACTS, ACT_NAME, SETS, isFixed } from './keys.js';
import { createLogo } from './logo.js';
import { picture } from './picture.js';
import { holdsHTML } from './holds.js';
import { clock } from './hud.js';

const SILLY = ['Mopping one last time', 'Rolling out the clay', 'Lining up the soap', 'Polishing the marble', 'Cooking the beans', 'Making the sponge angry', 'Counting the sheets. Two-ply', 'Unwrapping the corn', 'Hiding the air freshener', 'Winding up the ducks', 'Buttering the muffins',
  'Reading the label on the bleach', 'Holding it in', 'Not holding it in'];

/** Behind the menus: a tiled wall and a floor that was clean this morning. Plain shapes, so there is nothing to wait for. */
export const createBackdrop = () => el(`<div class="sk-back" hidden><i class="sk-tiles"></i>
  <svg viewBox="0 0 1600 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40H1600V300H0z" fill="#ecd3cd"/><path d="M0 26H1600V46H0z" fill="#8a3f58"/><g stroke="#8fb7b2" stroke-width="4" opacity=".7"><path d="M0 104H1600M0 186H1600M60 46-60 300M300 46 220 300M540 46 490 300M780 46 770 300M1020 46 1050 300M1260 46 1330 300M1500 46 1610 300"/></g>
  <g stroke-linecap="round" fill="none"><path d="M-20 236q210-60 430-34t420-22 330 24 460-40" stroke="#4d2a14" stroke-width="44"/><path d="M-20 230q210-60 430-34t420-22 330 24 460-40" stroke="#7a4524" stroke-width="37"/><path d="M40 210q180-44 360-24M860 168q160 0 280 18" stroke="#c98d5e" stroke-width="6" opacity=".6"/></g><g fill="#7a4524"><ellipse cx="190" cy="120" rx="34" ry="13"/><ellipse cx="980" cy="262" rx="46" ry="15"/><ellipse cx="1420" cy="96" rx="28" ry="10"/><ellipse cx="620" cy="270" rx="26" ry="10"/></g></svg></div>`);

export function createLoading() {
  const node = el(`<section class="sk-screen sk-loading"><div>
    <h1>Skid Marks</h1><p class="sk-silly">${SILLY[0]}...</p>
    <div class="sk-load"><u><i></i></u><b>${pooSVG('cow')}</b></div><p class="sk-loadnote"></p></div></section>`);
  const line = node.querySelector('.sk-silly'), bar = node.querySelector('u i'), poo = node.querySelector('b'), note = node.querySelector('.sk-loadnote');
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
const FULL = `<button type="button" class="sk-round sk-full" data-act="full" aria-label="Full screen" hidden>${ICON.full}</button>`;
/** the wave a saved run goes on with (1..12), or 0 */
export const savedWave = (app) => { const s = app.save && app.save.run; if (!s) return 0; return Math.max(1, Math.min(WAVES.length, (num(s.wave) | 0) + (s.phase === 'break' ? 2 : 1))); };          // (kept in a break: the wave it is about to be)

export function createTitle(app) {
  const node = el(`<section class="sk-screen sk-title"><div class="sk-title-name"></div>
    <div class="sk-title-go">${btn('carry', '', 'gold is-huge', 'hidden')}${btn('one', 'One player', 'pink is-huge')}${btn('two', 'Two players', 'teal is-huge')}<nav class="sk-links">${btn('how', 'How to play', 'ghost')}${btn('settings', 'Settings', 'ghost')}</nav></div>
    <div class="sk-title-pic"></div>
    <a class="sk-home" href="../">${window.IN_APP ? 'All games' : 'poopfriends.com'}</a>${FULL}</section>`);
  node.querySelector('.sk-title-name').append(createLogo()); const pic = node.querySelector('.sk-title-pic'), carry = node.querySelector('[data-act=carry]');
  return {
    node, get primary() { return carry.hidden ? 'one' : 'carry'; },
    enter() {
      const w = savedWave(app), L = (app.save && app.save.last) || {}, s = app.save && app.save.run; carry.hidden = !w; setOn(node, 'has-run', w); if (w) { const f = ((s.players || []).map((p) => (typeof p === 'string' ? p : p && p.friend)).filter((id) => ANIMALS[id])); carry.innerHTML = `Carry on (wave ${w})<small>${(f.length ? f : L.friends || []).map(animalName).join(' and ')}</small>`; }
      pic.replaceChildren(picture([ANIMALS[(L.friends || [])[0]] && w ? L.friends[0] : any(ANIMAL_IDS)], 'run'));
    },
  };
}

/* ------------------------------------------------------------------ what the hands do, in one line */
export function hands(keys, p, two) {
  if (coarse()) return `<span><b>Drag</b> ${two ? `on the ${p ? 'right' : 'left'} half` : 'anywhere'} to walk</span><span><b>Big button</b> lets it all go</span>`;
  return `<span>${keys.walk(p)} walk</span><span>${keys.cap(p, 'big')} the Big One</span>` + (two ? '' : `<span>or ${keys.walk(1)} and ${keys.cap(1, 'big')}</span>`);
}

/* ------------------------------------------------------------------ pause */
export function createPause(app, keys) {
  const node = el(`<section class="sk-screen sk-shade sk-pause"><div class="sk-box"><h1>Hold it!</h1>
    <div class="sk-col">${btn('resume', 'Carry on', 'pink is-huge')}<div class="sk-pair">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div>
    <div class="sk-sides2"></div>
    <div class="sk-pair">${btn('again', 'Start again', 'ghost')}${btn('title', 'Leave', 'ghost')}</div><p class="sk-line"></p></div>${FULL}</section>`);
  const sides = node.querySelector('.sk-sides2');
  return {
    node, primary: 'resume', back: 'resume',
    enter(g) {
      g = g || app.game || {}; const P = (app.run && app.run.players) || [], two = P.length > 1 || !!g.two, F = P.length ? P : (g.players || []).map((friend) => ({ friend }));
      sides.innerHTML = F.map((p, i) => `<div class="sk-side2 is-p${i}">${picTag('face.' + p.friend)}<div><b>${animalName(p.friend)}${two ? `, player ${i + 1}` : ''}</b><p class="sk-keyline">${hands(keys, i, two)}</p><div class="sk-holds">${holdsHTML(p, false)}</div></div></div>`).join('');
      fillPics(sides); const w = savedWave(app); setText(node.querySelector('.sk-line'), w ? `If you leave, you can carry on from wave ${w}.` : 'If you leave now, this run is gone.');
    },
  };
}

/* ------------------------------------------------------------------ the result of a run */
const WON = ['Nobody will ever eat off that floor again.', 'The marble will never be white again.', 'It was their pride and joy. Was.', 'Somebody should open a window.'],
  LOST = ['Spotless. How awful.', 'You have been tidied away.', 'It smells of lemons in here.', 'They even did the corners.'];
const OTHER = { mess: ['The Trail', 'poo'], trail: ['The Trail', 'poo'], big: ['The Big One', 'big'] };
export function createResult(app) {
  const node = el(`<section class="sk-screen sk-shade sk-result"><div class="sk-result-pic"></div><div class="sk-result-say"><h1></h1><p class="sk-line"></p><div class="sk-chips"></div><div class="sk-did"></div><div class="sk-foot"></div></div></section>`), q = (s) => node.querySelector(s);
  return {
    node, primary: 'again', back: 'title',
    enter(r) {
      r = r || app.result || {}; const f = (r.players || []).filter((id) => ANIMALS[id]), who = f.length ? f : ['rabbit'], won = !!r.won, waves = num(r.waves, 12), room = (ROOMS[r.room] || {}).name || 'the room', B = r.best || {};
      q('.sk-result-pic').replaceChildren(picture(who, won ? 'won' : 'lost')); setText(q('h1'), won ? 'The Big Suck is stuffed!' : `Cleaned up in ${room}`); setText(q('.sk-line'), any(won ? WON : LOST) + (!won && num(B.wave) > num(r.wave) ? ` (Your furthest: wave ${B.wave}.)` : ''));
      const chip = (icon, big, small) => `<span class="sk-chip">${picTag(icon)}<b>${big}</b><small>${small}</small></span>`;
      q('.sk-chips').innerHTML = chip('flag', `${num(r.wave, 1)} / ${waves}`, 'waves') + chip('clock', clock(num(r.time)), 'minutes') + chip('big', num(r.kills) | 0, 'cleaners') + chip('poo', Math.round(clamp01(num(r.covered)) * 100) + '%', 'of the floor');
      const all = (app.run && app.run.tallyAll) || {}, by = { ...(num(all.mess) ? { mess: all.mess } : {}), ...(num(all.big) ? { big: all.big } : {}), ...(r.byWeapon || {}) }, builds = r.builds || [], ids = Object.keys(by).filter((k) => num(by[k]) >= 1).sort((a, b) => by[b] - by[a]).slice(0, 6), top = ids.length ? by[ids[0]] : 1, sum = Object.values(by).reduce((a, v) => a + num(v), 0) || 1;
      const lvl = (id) => builds.map((b, p) => { const w = (b.weapons || []).find((x) => x.id === id); return w ? `<em class="${r.two ? 'is-p' + p : ''}">${w.level}</em>` : ''; }).join('');
      q('.sk-did').innerHTML = `<h3>What did the damage</h3>` + (ids.length ? ids.map((id) => { const o = OTHER[id], n = WEAPONS[id] ? WEAPONS[id].name : o ? o[0] : id; return `<div class="sk-bar">${picTag(WEAPONS[id] ? 'w.' + id : o ? o[1] : 'poo')}<span>${n}${lvl(id)}</span><i><u style="width:${Math.max(3, by[id] / top * 100).toFixed(1)}%"></u></i><b>${Math.round(by[id] / sum * 100)}%</b></div>`; }).join('') : '<p>Nothing much, to be honest.</p>')
        + `<div class="sk-ate">${builds.map((b, p) => { const has = Object.values(b.foods || {}).some((n) => n > 0); return `<div class="is-p${p}">${picTag('face.' + b.friend)}<span>${r.two ? `<b>${many(num(b.kills) | 0, 'cleaner')}</b>` : ''}${has ? '' : '<small>ate nothing</small>'}</span>${has ? `<div class="sk-holds">${holdsHTML({ foods: b.foods }, false)}</div>` : ''}</div>`; }).join('')}</div>`;
      q('.sk-foot').innerHTML = btn('again', won ? 'Do it again!' : 'Try again', 'pink is-huge') + btn('setup', r.two ? 'Other friends' : 'Another friend', 'ghost') + btn('title', 'Menu', 'ghost'); fillPics(node);
    },
  };
}

/* ------------------------------------------------------------------ how to play: pictures over words */
const INK = '#2a1026', line = (d, w, c) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`, ARROW = (d, c = '#ffe28a') => line(d, 14, INK) + line(d, 8, c);
const S = (body) => `<svg viewBox="0 0 320 170" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="M-200 42H520M-200 100H520M-200 158H520M-200 216H520M-200-16H520M-80-200V400M-10-200V400M60-200V400M130-200V400M200-200V400M270-200V400M340-200V400" stroke="#8fb7b2" stroke-width="3" opacity=".6"/>${body}</svg>`;
const icon = (id, x, y, s) => iconSVG(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `), TRAIL = (d, w = 26) => line(d, w + 6, '#4d2a14') + line(d, w, '#7a4524');
/** somebody walking, feet at x, y */
const WALK = (id, x, y) => `<g transform="translate(${x} ${y})">${line('M-8-14Q-14-8-14 0M8-14Q14-8 12 0', 8, INK)}<ellipse cx="0" cy="-24" rx="17" ry="15" fill="#e9ddc6" stroke="${INK}" stroke-width="3"/>${faceAt(id, -24, -76, 48)}</g>`;
const DEAL = (x, i, a) => `<g transform="rotate(${a} ${x + 34} 90)"><rect x="${x}" y="34" width="68" height="100" rx="13" fill="#fbf5e8" stroke="${INK}" stroke-width="4"/>${icon(i, x + 12, 44, 44)}<path d="M${x + 14} 102h40M${x + 20} 116h28" stroke="#b9a98d" stroke-width="6" stroke-linecap="round"/></g>`;
const PADS = [
  ['Just walk', (k) => (coarse() ? 'Drag anywhere. ' : `${k.walk(0)} or ${k.walk(1)} `) + 'Everything fires by itself.', S(`${TRAIL('M20 132Q80 132 118 116')}${WALK('rabbit', 150, 122)}${ARROW('M196 86H286m-16-15 16 15-16 15')}`)],
  ['You never stop', () => 'What you leave slows them and hurts them. Lead them through it.', S(`${TRAIL('M-10 120Q70 70 160 112T300 104', 34)}${foeAt('soap', 34, 42, 62)}${foeAt('roll', 120, 50, 54)}${WALK('goose', 270, 104)}`)],
  ['Eat the corn', () => 'It fills your gut, and it takes you up a level.', S(`${[[44, 96], [88, 60], [104, 116], [142, 84]].map(([x, y]) => icon('corn', x - 17, y - 17, 34)).join('')}${WALK('elephant', 236, 132)}${ARROW('M170 92q14-3 26 0m-11-11 12 11-13 10')}`)],
  ['Gut full? The Big One', (k) => (coarse() ? 'The big button. ' : `${k.cap(0, 'big')} or ${k.cap(1, 'big')} `) + 'Everything near you goes flying.', S(`<path d="M160 4l20 34 42-20-4 44 52-2-30 36 36 30-48 6 8 44-44-16-32 28-32-28-44 16 8-44-48-6 36-30-30-36 52 2-4-44 42 20z" fill="#f0227a" stroke="${INK}" stroke-width="5"/>${WALK('hippo', 160, 132)}<g transform="rotate(-28 40 50)">${foeAt('soap', 10, 26, 54)}</g><g transform="rotate(32 280 60)">${foeAt('sponge', 254, 34, 56)}</g>`)],
  ['Choose something', () => 'After every wave: a weapon, or something to eat.', S(`${DEAL(48, 'w.squirt', -7)}${DEAL(206, 'f.beans', 7)}${DEAL(127, 'w.pats', 0)}`)],
  ['They clean it up', () => 'Sponges, mops, robots. Get those first: a dirty floor pays corn.', S(`${TRAIL('M-10 112Q90 96 170 110', 40)}${foeAt('sponge', 150, 48, 92)}<path d="M262 66l8 18 18 8-18 8-8 18-8-18-18-8 18-8zM296 38l5 11 11 5-11 5-5 11-5-11-11-5 11-5z" fill="#fff"/>${pooAt('cow', 24, 46, 46)}`)],
];
export function createHow(app, keys) {
  const node = el(`<section class="sk-screen sk-how"><h1>How to play</h1><div class="sk-pads">${PADS.map(([t, , p]) => `<article><div class="sk-pad-pic">${p}</div><h3>${t}</h3><p></p></article>`).join('')}</div>
    <div class="sk-foot"><p class="sk-line">Two players: if your friend goes down, stand by them and they get up.</p>${btn('back', 'Got it', 'pink')}</div></section>`);
  const lines = [...node.querySelectorAll('article p')], paint = () => PADS.forEach(([, say], i) => { lines[i].innerHTML = say(keys); });
  onCoarse(() => { if (!node.hidden) paint(); });
  return { node, primary: 'back', back: 'back', enter: paint };
}

/* ------------------------------------------------------------------ settings */
export function createSettings(app) {
  const row = (k, name) => `<div class="sk-set"><b>${name}</b><button type="button" class="sk-round" data-vol="${k} -1" aria-label="${name} down">${ICON.minus}</button><label><input type="range" min="0" max="10" step="1" data-range="${k}" aria-label="${name}"></label><button type="button" class="sk-round" data-vol="${k} 1" aria-label="${name} up">${ICON.plus}</button><output></output></div>`;
  const node = el(`<section class="sk-screen sk-settings"><div class="sk-panel"><h1>Settings</h1>
    ${row('music', 'Music')}${row('fx', 'Rude noises')}
    <div class="sk-set" data-row="q"><b>Picture</b><div class="sk-seg">${[['Quick', 'old laptops'], ['Nice', 'most of us'], ['Glorious', 'every drip']].map(([a, b], i) => `<button type="button" data-q="${i}">${a}<small>${b}</small></button>`).join('')}</div></div>
    <div class="sk-pair">${btn('keys', 'Change the keys', 'ghost')}${btn('back', 'Done', 'pink')}</div></div></section>`);
  const vol = (k) => num(app.save && app.save.vol && app.save.vol[k], 0.7), rude = () => { if (app.audio && app.audio.play) app.audio.play('card'); };
  const paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const v = Math.round(vol(r.dataset.range) * 10); r.value = v; r.style.setProperty('--f', v * 10 + '%'); r.closest('.sk-set').querySelector('output').textContent = v || 'off'; }
    const quality = num(app.save && app.save.quality, 1); node.querySelector('[data-row=q]').hidden = !app.setQuality; for (const b of node.querySelectorAll('[data-q]')) b.classList.toggle('is-on', +b.dataset.q === quality);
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
export function createKeysScreen(app, keys) {
  const HEAD = [['Player 1', 'and one player'], ['Player 2', 'and one player']], HELLO = 'Choose one, then press its new key.';
  const node = el(`<section class="sk-screen sk-keyset"><h1>Keys</h1><div class="sk-binds">${Array.from({ length: SETS }, (_, i) => `<div class="sk-bind is-p${i}"><h3>${HEAD[i][0]}<small>${HEAD[i][1]}</small></h3>${ACTS.map((a) => `<button type="button" data-bind="${i} ${a}"><span>${ACT_NAME[a]}</span><kbd></kbd></button>`).join('')}</div>`).join('')}</div>
    <p class="sk-line" aria-live="polite">${HELLO}</p><div class="sk-foot">${btn('usual', 'The usual keys', 'ghost')}${btn('back', 'Done', 'pink')}</div></section>`);
  const note = node.querySelector('.sk-line'), binds = [...node.querySelectorAll('[data-bind]')]; let wait = null;
  const paint = (text) => { if (text) setText(note, text); for (const b of binds) { const [i, a] = b.dataset.bind.split(' '), on = !!wait && wait.i === +i && wait.a === a; setOn(b, 'is-on', on); setText(b.lastElementChild, on ? '...' : keys.of(+i, a)); } };
  const who = (i, a) => `${HEAD[i][0]}, ${a === 'big' ? ACT_NAME.big : ACT_NAME[a].toLowerCase()}`;
  keys.onChange(() => { if (!node.hidden) paint(); });
  node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bind]'), u = e.target.closest('[data-act=usual]'); if (u) { wait = null; keys.reset(); paint('Back to the usual keys.'); } if (!b) return;
    const [i, a] = b.dataset.bind.split(' '); wait = { i: +i, a }; paint(`Press the new key for ${who(+i, a)}. Esc leaves it as it was.`);
  });
  return {
    node, primary: 'back', back: 'back', enter() { wait = null; paint(HELLO); }, leave() { wait = null; },
    /** true = the key was meant for this */
    take(code) {
      if (!wait) return false; const { i, a } = wait; if (code === 'Escape') { wait = null; paint(HELLO); return true; }
      if (isFixed(code)) { paint('The game keeps that one for itself. Press another, or Esc.'); return true; }
      wait = null; const had = keys.bind(i, a, code); paint(`${who(i, a)} is now ${keys.label(code)}.${had ? ` ${who(had.set, had.act)} is now ${keys.of(had.set, had.act)}.` : ''}`); return true;
    },
  };
}
