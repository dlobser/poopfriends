// Every screen that is not the game. Each is { node, enter(), repaint(), tick(time), primary, back }: primary is what Enter, Start and A on a fresh screen do, back what Escape and B do (index.js: act).
import { SKILLS, WEAPONS } from '../core/catalog.js';
import { el, btn, cap, num, clamp, esc, upper, clock, likely, ICON, safely } from './dom.js';
import { weaponPic } from './pix.js';

const copy = (c) => { const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.className = 'pq-pix'; k.getContext('2d').drawImage(c, 0, 0); return k; };
/** a friend from the cast's sheet, or null while there is none */
export function friend(app, who, frame = 'stand_r0') {
  const s = app.cast && app.cast[who], f = s && s.frames && s.frames[frame]; if (!f || !s.img) return null;
  const c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.className = 'pq-pix'; c.getContext('2d').drawImage(s.img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h); return c;
}
/* poop somebody flung at the wall: splats with runs, one path each */
const SPLAT = `<path d="M50 14c9-3 15 4 17 11 8-4 19-1 20 8 1 7-5 10-10 12 8 3 11 11 6 17-5 5-12 3-16-1l1 33c0 6-8 6-8 0l-1-22c-2 4-5 5-8 5l-1 27c0 6-8 6-8 0l-1-29c-8 4-16 2-19-4-2-6 1-10 5-13-10 1-17-4-16-11 1-8 10-11 17-8-4-8-1-15 6-16 6-1 10 2 12 6 1-7 1-14 4-15z"/><circle cx="96" cy="22" r="4.5"/><circle cx="8" cy="66" r="3.5"/><circle cx="90" cy="76" r="3"/>`;
export const splat = (cls) => `<svg class="pq-splat ${cls}" viewBox="0 0 104 112" aria-hidden="true"><g fill="#3f2410" transform="translate(2 3)" opacity=".45">${SPLAT}</g><g fill="#7a4a24">${SPLAT}</g><path d="M36 33c5-6 12-8 18-6M70 33c4-2 8-1 10 1M30 60c3-3 7-4 10-3" fill="none" stroke="#b77a40" stroke-width="4" stroke-linecap="round"/></svg>`;

export function createLoading() { return { node: el('<section class="pq-screen pq-loading"><p class="pf-plate">Filling the cistern…</p></section>') }; }

export function createTitle(app) {
  const name = esc(app.title), node = el(`<section class="pq-screen pq-title">${splat('a')}${splat('b')}${splat('c')}<div class="pq-name"><h1 class="pf-plate big yel" style="--n:${Math.max(6, String(app.title).length)}">${name}</h1><p>Somebody left the seat up.</p></div>
    <div class="pq-low"><div class="pq-pals is-l"></div><div class="pf-col pq-go">${btn('play', 'Play<small hidden></small>', 'pink lg')}<div class="pf-row pq-more">${btn('levels', 'Levels', 'yel')}${btn('duel', '1 v 1', 'mint')}</div><div class="pf-row pq-more">${btn('how', 'How to play')}${btn('settings', 'Settings')}</div></div><div class="pq-pals is-r"></div></div></section>`);
  if (window.pfClay) node.prepend(window.pfClay.home());
  const say = node.querySelector('small'); let drawn = false;
  return { node, primary: 'play', enter() {
    const n = Math.min(num(app.save.reached), app.levels.length - 1), L = app.levels[n]; say.hidden = !(n > 0 && L); if (n > 0 && L) say.textContent = `Level ${n + 1}: ${L.title}`;
    if (!drawn && app.cast) { drawn = true; for (const [side, list] of [['l', ['kengo']], ['r', ['penguin', 'rabbit']]]) for (const w of list) { const c = safely(() => friend(app, w)); if (c) node.querySelector('.is-' + side).append(c); } node.classList.toggle('has-pals', !!node.querySelector('.pq-pals canvas')); }
  } };
}

const SAY = ['They throw softly, and there is plenty to throw back.', 'A fair fight. Bring a towel.', 'They throw hard and you run short. Bring two towels.'];
export function createSkill(app, pick) {
  const node = el(`<section class="pq-screen pq-skill"><h1 class="pf-plate big yel">How messy?</h1><div class="pq-cards">${SKILLS.map((s, i) => `<button type="button" class="pf-btn ${['mint', 'yel', 'tan'][i] || ''}" data-act="skill${s.id}"><b>${s.name}</b><small>${SAY[i] || ''}</small></button>`).join('')}</div><p class="pq-where"></p><div class="pf-row">${btn('back', 'Back')}</div></section>`);
  return { node, back: 'back', get primary() { return 'skill' + (app.skill || 2); }, enter() { const L = app.levels[pick()]; node.querySelector('.pq-where').textContent = L ? `Level ${pick() + 1}: ${L.title}` : ''; } };
}
export function createLevels(app) {
  const node = el(`<section class="pq-screen pq-levels"><h1 class="pf-plate big yel">Levels</h1><div class="pf-scroll pq-list"></div><div class="pf-row">${btn('back', 'Back')}</div></section>`), list = node.querySelector('.pq-list');
  return { node, back: 'back', primary: 'back', home: () => [...list.querySelectorAll('button:not(:disabled)')].pop(), enter() {
    const top = num(app.save.reached), best = app.save.best || {};
    list.innerHTML = app.levels.map((L, i) => `<button type="button" class="pf-item ${i > top ? 'locked' : i === top ? 'on' : ''}" ${i > top ? 'disabled' : ''} data-act="level${i}"><b class="pq-no">${i + 1}</b><span><b>${i > top ? 'Not yet' : esc(L.title)}</b><small>${i > top ? 'Get out of the one before.' : esc(L.blurb)}</small></span>${best[L.id] ? `<em>${clock(best[L.id])}</em>` : ''}</button>`).join('');
  } };
}

const HELP = {
  keys: ['Keyboard and mouse', [['Move', cap('W') + cap('A') + cap('S') + cap('D')], ['Turn', 'Mouse, or ' + cap('←') + cap('→')], ['Throw', 'Left button, or ' + cap('F')], ['Doors, switches', cap('E') + ' or ' + cap('Space')], ['Weapon', cap('1') + ' to ' + cap('7') + ', or the wheel'], ['Walk', cap('Shift')], ['Map', cap('Tab')], ['On the map', 'Zoom ' + cap('+') + cap('-') + ', turn ' + cap('N')], ['Pause', cap('Esc')]]],
  pad: ['Controller', [['Move', 'Left stick'], ['Turn', 'Right stick'], ['Throw', cap('RT') + cap('RB') + ' or ' + cap('X')], ['Doors, switches', cap('A') + ' or ' + cap('LB')], ['Next weapon', cap('Y') + ' or D-pad right'], ['Weapon before', 'D-pad left'], ['Map', cap('Select') + ' or D-pad up'], ['On the map', 'D-pad down: near, far'], ['Pause', cap('Start')]]],
  touch: ['Touch', [['Move', 'Left thumb, anywhere on the left'], ['Turn', 'Drag on the right'], ['Throw', 'Hold Fire (and drag it to turn)'], ['Doors, switches', 'Use'], ['Weapon', 'Tap one in the strip'], ['Map, pause', 'Top right']]],
};
export function createHow() {
  const ways = Object.keys(HELP), row = (w, i) => `<article class="pq-arm" tabindex="0"><i></i><div><b>${i}. ${w.name}</b><p>${esc(upper(w.what))}.</p></div></article>`;
  const node = el(`<section class="pq-screen pq-how"><h1 class="pf-plate big yel">How to play</h1><div class="pq-two"><div class="pf-slab pq-ways"><div class="pf-seg" role="group" aria-label="Controls for">${ways.map((k) => `<button type="button" class="pf-btn sm" data-way="${k}">${{ keys: 'Keys', pad: 'Controller', touch: 'Touch' }[k]}</button>`).join('')}</div><dl></dl></div>
    <div class="pf-slab pq-arms"><p class="pq-goal">Cover your friends before they cover you. Find the keys, find the way out. In 1 v 1, whoever covers the other more often wins; things come back when all the lamps round their plate are lit.</p><div class="pf-scroll">${WEAPONS.map((w, i) => (w ? row(w, i) : '')).join('')}</div></div></div><div class="pf-row">${btn('back', 'Got it', 'pink')}</div></section>`);
  node.querySelectorAll('.pq-arm i').forEach((n, i) => n.append(copy(weaponPic()[i + 1]))); const dl = node.querySelector('dl');
  const show = (k) => { dl.innerHTML = HELP[k][1].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); dl.dataset.way = k; for (const b of node.querySelectorAll('[data-way]')) if (b !== dl) { const on = b.dataset.way === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
  node.addEventListener('click', (e) => { const b = e.target.closest('button[data-way]'); if (b) show(b.dataset.way); });
  return { node, primary: 'back', back: 'back', enter() { show(likely()); node.querySelector('.pq-arms .pf-scroll').scrollTop = 0; } };
}

export function createSettings(app, { full, isFull, canFull, onLines }) {
  const slide = (k, name, min, max, step) => `<div class="pf-field"><span class="pf-label">${name}</span><input class="pf-slider" type="range" min="${min}" max="${max}" step="${step}" data-range="${k}" aria-label="${name}"><output></output></div>`, flip = (k, name) => `<div class="pf-field"><span class="pf-label">${name}</span><button type="button" class="pf-toggle" data-flip="${k}" aria-label="${name}"></button></div>`;
  const node = el(`<section class="pq-screen pq-settings"><div class="pf-slab"><h1 class="pf-plate big yel">Settings</h1><div class="pq-sets">${slide('music', 'Music', 0, 1, 0.1)}${slide('fx', 'Effects', 0, 1, 0.1)}<div class="pf-field"><span class="pf-label">Picture</span><div class="pf-seg" role="group" aria-label="Picture"><button type="button" class="pf-btn" data-lines="240">Chunky</button><button type="button" class="pf-btn" data-lines="400">Fine</button></div></div>${slide('look', 'Look speed', 0.4, 2, 0.1)}${flip('mouse', 'Turn with mouse')}${flip('run', 'Always run')}${flip('shake', 'Screen shake')}${canFull ? flip('full', 'Full screen') : ''}</div><div class="pf-row">${btn('back', 'Done', 'pink')}</div></div></section>`), S = () => app.save.settings;
  const paint = () => {
    for (const r of node.querySelectorAll('[data-range]')) { const k = r.dataset.range, v = num(S()[k], 1); r.value = v; r.nextElementSibling.textContent = k === 'look' ? v.toFixed(1) : v ? Math.round(v * 10) : 'Off'; }
    for (const b of node.querySelectorAll('[data-flip]')) b.setAttribute('aria-pressed', b.dataset.flip === 'full' ? !!isFull() : S()[b.dataset.flip] !== false); for (const b of node.querySelectorAll('[data-lines]')) { const on = +b.dataset.lines === (num(S().lines, 240) >= 400 ? 400 : 240); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  };
  node.addEventListener('input', (e) => { const k = e.target.dataset.range; if (!k) return; S()[k] = Math.round(e.target.value * 10) / 10; if (k !== 'look' && app.audio) safely(() => app.audio.setVolume(k, S()[k])); app.store(); paint(); });
  node.addEventListener('change', (e) => e.target.blur());
  node.addEventListener('click', (e) => { const f = e.target.closest('[data-flip]'), l = e.target.closest('[data-lines]'); if (f) { if (f.dataset.flip === 'full') full(); else { S()[f.dataset.flip] = S()[f.dataset.flip] === false; app.store(); } } if (l) { S().lines = +l.dataset.lines; app.store(); onLines(S().lines); } if (f || l) paint(); });
  document.addEventListener('fullscreenchange', paint);
  return { node, primary: 'back', back: 'back', enter: paint, repaint: paint };
}

const stats = (app) => (app.game && app.game.stats) || {}, levelName = (app) => { const L = app.levels[app.level]; return (app.map && app.map.title) || (L && L.title) || ''; };
export function createPause(app) {
  const node = el(`<section class="pq-screen pq-pause"><div class="pf-slab"><h1 class="pf-plate big yel">Paused</h1><p class="pq-where"></p><div class="pf-col">${btn('resume', 'Resume', 'pink lg')}${btn('again', 'Restart')}${btn('settings', 'Settings')}${btn('how', 'How to play')}${btn('title', 'Quit to title')}</div></div></section>`);
  return { node, primary: 'resume', back: 'resume', enter() { const s = stats(app), d = app.duel; node.querySelector('[data-act=title]').textContent = d ? 'Leave the match' : 'Quit to title'; if (d) { const [a, b] = app.game.players; node.querySelector('.pq-where').textContent = app.ui && app.ui.missing ? 'A controller has gone. Plug it in again.' : `${levelName(app)}. ${a.name} ${a.score} : ${b.score} ${b.name}`; return; } node.querySelector('.pq-where').textContent = `${levelName(app)}${Number.isFinite(s.friends) ? `. Covered ${num(s.covered)} of ${s.friends}` : ''}`; } };
}
export function createFlopped(app) {
  const node = el(`<section class="pq-screen pq-flopped">${splat('a')}${splat('b')}${splat('c')}<h1 class="pf-plate big tan">You are covered.</h1><div class="pf-col">${btn('again', 'Try again', 'pink lg')}${btn('title', 'Quit to title')}</div></section>`);
  return { node, primary: 'again', back: 'title', guard: 500, home: () => node.querySelector('[data-act=again]'), enter() { void app; } };
}

/** each row counts up after the one before it. ui.draw gives the time: nothing runs by itself */
export function createTally(app, totals) {
  const node = el(`<section class="pq-screen pq-tally"><h1 class="pf-plate big mint">All out!</h1><p class="pq-where"></p><div class="pf-slab"><dl><div><dt>Friends covered</dt><dd></dd></div><div><dt>Things found</dt><dd></dd></div><div><dt>Secrets</dt><dd></dd></div><div><dt>Time</dt><dd></dd></div></dl><p class="pq-par"></p></div><div class="pf-row">${btn('next', 'Next<small hidden></small>', 'pink lg')}</div></section>`), out = [...node.querySelectorAll('dd')], par = node.querySelector('.pq-par'), next = node.querySelector('small');
  let rows = [], t0 = -1, done = true; const ROW = 0.55;
  const paint = (t) => { done = true; rows.forEach((r, i) => { const k = clamp((t - i * ROW) / (ROW * 0.85), 0, 1); if (k < 1) done = false; const s = t < i * ROW ? '' : r.time ? `${clock(r.n * k)}<small>par ${clock(r.of)}</small>` : `${Math.round(r.n * k)}<small>of ${r.of}</small>`; if (out[i].innerHTML !== s) out[i].innerHTML = s; out[i].classList.toggle('full', k >= 1 && !r.time && r.of > 0 && r.n >= r.of); }); par.classList.toggle('is-in', done); };
  return {
    node, primary: 'next', guard: 400, get counting() { return !done; }, finish() { paint(1e9); },
    enter() {
      const s = stats(app), P = num(s.par, num(app.map && app.map.par)); rows = [{ n: num(s.covered), of: num(s.friends) }, { n: num(s.items), of: num(s.itemsAll) }, { n: num(s.secrets), of: num(s.secretsAll) }, { n: num(s.time), of: P, time: true }]; t0 = -1; paint(0);
      const id = (app.map && app.map.id) || app.level; totals.set(id, rows.map((r) => [r.n, r.of])); node.querySelector('.pq-where').textContent = levelName(app);
      const all = rows.slice(0, 3).every((r) => r.n >= r.of); par.textContent = all ? 'Everybody and everything. Spotless work.' : P && num(s.time) <= P ? `${clock(P - num(s.time))} faster than par!` : 'Somebody will have to clean that up.';
      const L = app.levels[app.level + 1]; next.hidden = !L; if (L) next.textContent = L.title;
    },
    tick(time) { if (done) return; if (t0 < 0) t0 = time; paint(time - t0); },
  };
}
export function createEnd(app, totals) {
  const node = el(`<section class="pq-screen pq-end">${splat('a')}${splat('b')}<div class="pf-slab"><h1 class="pf-plate big pink">The seat is down.</h1><p>Everybody is covered, everybody is laughing, and nobody is cleaning it up.</p><div class="pf-row wrap pq-sums"></div><div class="pf-row">${btn('title', 'Back to the title', 'pink lg')}</div></div></section>`);
  return { node, primary: 'title', back: 'title', guard: 400, enter() {
    const sum = [0, 1, 2, 3].map((i) => [...totals.values()].reduce((a, r) => [a[0] + r[i][0], a[1] + r[i][1]], [0, 0])), one = (n, l) => `<div class="pf-stat"><span class="pf-num">${n}</span><span class="pf-label">${l}</span></div>`;
    node.querySelector('.pq-sums').innerHTML = one(`${sum[0][0]}/${sum[0][1]}`, 'friends covered') + one(`${sum[1][0]}/${sum[1][1]}`, 'things found') + one(`${sum[2][0]}/${sum[2][1]}`, 'secrets') + one(clock(sum[3][0]), 'on the clock');
  } };
}
