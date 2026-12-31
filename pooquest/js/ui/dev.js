// The ~ menu, for testing: a button for everything in game.debug (CONTRACT.md 3.7). A plain panel; the game goes on beside it.
import { RECIPES, RECIPE_IDS, POOPS, POOP_IDS, INGREDIENTS, INGREDIENT_IDS, SUITS, SUIT_IDS, UPGRADES, UPGRADE_IDS, CROPS, CROP_IDS, AREAS, AREA_IDS, CREW, CREW_IDS } from '../core/catalog.js';
import { el, num, setText, setOn, setOff, ICON } from './dom.js';

const b = (label, call, cls = '') => `<button type="button" tabindex="-1" class="pf-btn sm ${cls}" data-dev="${call}">${label}</button>`;
const give = (name, what, id) => `<div class="pq-dev-row"><span>${name}</span>${b('+1', `give ${what} ${id} 1`)}${b('+10', `give ${what} ${id} 10`)}</div>`;
const group = (name, html, cls = '') => `<div class="pq-dev-group ${cls}"><h3>${name}</h3>${html}</div>`;

export function createDev(app, ask) {
  const node = el(`<section class="pq-dev pq-solid pf-slab" hidden><header><b>Testing</b><small></small><button type="button" tabindex="-1" class="pf-btn icon sm" data-act="dev" aria-label="Close">${ICON.close}</button></header><div class="pf-scroll pq-dev-body">
    ${group('Me', b('+10 corn', 'give corn - 10', 'yel') + b('+100', 'give corn - 100', 'yel') + b('+1000', 'give corn - 1000', 'yel') + b('+1 heart', 'give heart - 1', 'pink') + b('Fill gut and hearts', 'fill', 'pink') + b('God mode', 'god', 'is-switch'), 'is-wide')}
    ${group('Go to', AREA_IDS.map((id) => b(AREAS[id].name, `goto ${id}`, 'sky')).join(''), 'is-wide')}
    ${group('Ways about', b('Every outhouse works', 'outhouses true', 'mint') + b('None', 'outhouses false') + b('Break logs and rocks', 'broken true', 'mint') + b('Put them back', 'broken false'), 'is-wide')}
    ${group('The Moon', b('Fill the tank', 'tank 4', 'mint') + b('Empty it', 'tank 0') + b('+3 moon cheese in the basket', 'find mooncheese 3', 'yel') + b('+3 star fruit', 'find starfruit 3', 'yel') + b('The end', 'ending', 'pink'), 'is-wide')}
    ${group('Time', b('Skip 1 min', 'skip 60') + b('1 hour', 'skip 3600') + b('8 hours', 'skip 28800') + b('Away 10 min', 'away 600', 'tan') + b('8 hours', 'away 28800', 'tan'), 'is-wide')}
    ${group('Kitchen speed', [1, 10, 100].map((x) => b(x + 'x', `speed ${x}`, 'is-switch')).join('') + `<h3>Animals</h3>` + b('Calm', 'calm', 'is-switch') + b('Daze all', 'daze'), 'is-wide')}
    ${group('Garden', b('Ripen garden', 'ripen', 'mint') + '<h3>Plant</h3>' + CROP_IDS.map((id) => b(CROPS[id].name, `plant ${id}`)).join(''), 'is-wide')}
    ${group('Food', RECIPE_IDS.map((id) => give(RECIPES[id].name, 'food', id)).join(''))}${group('Gut', POOP_IDS.map((id) => give(POOPS[id].name, 'load', id)).join(''))}
    ${group('Ingredients', INGREDIENT_IDS.map((id) => give(INGREDIENTS[id].name, 'stock', id)).join(''))}
    ${group('Upgrades', UPGRADE_IDS.map((id) => `<div class="pq-dev-row" data-lv="${id}"><span>${UPGRADES[id].name}</span>${b('-', `up ${id} -1`)}<em></em>${b('+', `up ${id} 1`)}</div>`).join(''))}
    ${group('Suits', SUIT_IDS.map((id) => `<div class="pq-dev-row"><span>${SUITS[id].name}</span>${b('Own it', `give suit ${id} 1`)}</div>`).join(''))}
    ${group('Friends', CREW_IDS.filter((id) => CREW[id].area).map((id) => `<div class="pq-dev-row" data-crew="${id}"><span>${CREW[id].name}</span>${b('Find', `rescue ${id}`)}${b('Lose', `unrescue ${id}`)}</div>`).join(''))}
    ${group('Start over', b('Reset the save', 'reset', 'pink'), 'is-wide')}</div></section>`);
  const state = node.querySelector('header small'), body = node.querySelector('.pq-dev-body'), levels = [...node.querySelectorAll('[data-lv]')], crew = [...node.querySelectorAll('[data-crew]')], switches = [...node.querySelectorAll('.is-switch')];
  let on = {}, of = null, busy = null;          // the switches, for the game they were set in (the game does not say how they stand)
  const fresh = () => { if (of !== app.game) { of = app.game; on = { god: false, calm: false, speed: 1 }; } };
  /** At the title there is no game: go on with the saved one, or start one. */
  async function ready() { if (app.game) return true; if (!busy) busy = Promise.resolve(app.hasSave && app.hasSave() ? app.carryOn() : app.newGame()).catch((e) => console.warn('ui:', e)); await busy; busy = null; return !!app.game; }

  async function press(call) {
    const [name, ...a] = call.split(' '); if (name === 'reset') { ask('Throw the save away and start from nothing?', 'Throw it away', () => { node.hidden = true; if (app.reset) app.reset(); }); return; }
    if (!(await ready())) return; fresh(); const run = (...x) => app.act('debug.' + name, ...x);
    if (name === 'give') run(a[0], a[1] === '-' ? undefined : a[1], +a[2]);
    else if (name === 'god' || name === 'calm') run(on[name] = !on[name]);
    else if (name === 'speed') run(on.speed = +a[0]);
    else if (name === 'up') run(a[0], Math.max(0, Math.min(UPGRADES[a[0]].cost.length, num((app.game.up || {})[a[0]]) + +a[1])));
    else if (name === 'outhouses' || name === 'broken') run(a[0] === 'true');
    else if (name === 'skip' || name === 'away' || name === 'tank') run(+a[0]);
    else if (name === 'find') run(a[0], +a[1]);
    else run(...a);
    paint();
  }
  node.addEventListener('click', (e) => { const n = e.target.closest('[data-dev]'); if (n) press(n.dataset.dev); });

  function paint() {
    fresh(); const g = app.game; setText(state, g ? `${(AREAS[g.area] || {}).name || g.area}` : 'No game yet: any button starts one');
    for (const n of levels) { const id = n.dataset.lv, l = num(((g && g.up) || {})[id]); setText(n.querySelector('em'), l); setOff(n.children[1], l <= 0); setOff(n.children[3], l >= UPGRADES[id].cost.length); }
    for (const n of crew) { const f = !!((g && g.crew) || {})[n.dataset.crew]; setOff(n.children[1], f); setOff(n.children[2], !f); }
    for (const n of switches) { const [k, x] = n.dataset.dev.split(' '); setOn(n, 'on', x ? on.speed === +x : on[k]); }
  }
  return { node, paint, toggle(v = node.hidden) { node.hidden = !v; if (v) { body.scrollTop = 0; paint(); } } };
}
