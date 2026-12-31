// The kitchen panel: the idle half of the game. Everything shown is read from game.kitchen and game.player every frame; nothing is kept here but which tab is
// open, which oven is choosing, and where each bar was drawn last (a tap's bright chunk is the gap between that and the truth).
import { RECIPES, RECIPE_IDS, OVEN_IDS, INGREDIENTS, INGREDIENT_IDS, POOPS, UPGRADES, UPGRADE_IDS, SUITS, SUIT_IDS, KITCHEN } from '../core/catalog.js';
import { el, cap, padName, padTwo, num, clamp01, many, setText, setHTML, setOn, setOff, setHidden } from './dom.js';
import { pic, setPic, fillPics } from './pics.js';
import { gutHTML, paintGut, packPic, packName } from './hud.js';

const TABS = [['bake', 'Bake'], ['suits', 'Suits'], ['buy', 'Upgrades']];
const needs = (id) => Object.keys((RECIPES[id] || {}).needs || {});
/** "Needs an egg": the recipe's own words if it has them */
const missing = (id) => { const m = /^Needs [^.]+/.exec((RECIPES[id] || {}).text || ''); return m ? m[0] : 'Needs ' + needs(id).map((k) => (INGREDIENTS[k] || { name: k }).name.toLowerCase()).join(' and '); };

export function createKitchen(app) {
  let tab = 'bake', choosing = -1; let ovens = [];
  const node = el(`<section class="pq-kitchen pq-solid pf-slab" hidden>
    <div class="pf-seg pq-tabs">${TABS.map(([id, name]) => `<button type="button" tabindex="-1" class="pf-btn" data-tab="${id}">${name}<em hidden>!</em></button>`).join('')}</div>
    <p class="pq-padline"></p>
    <div class="pq-page pf-scroll" data-page="bake"><div class="pq-ovens"></div>
      <h3 class="pq-gutrow"><span>Pantry <b class="pq-count"></b></span><span>Gut</span>${gutHTML('is-bar')}</h3><div class="pq-foods">${RECIPE_IDS.map((id) => `<div class="pq-food" data-food="${id}">${pic('f.' + id)}<span><b></b><small>${many(RECIPES[id].loads, POOPS[RECIPES[id].poop].name.toLowerCase().replace(/s$/, ''))} each</small></span>
        <button type="button" tabindex="-1" class="pf-btn sm mint" data-game="eat ${id} 1">Eat</button><button type="button" tabindex="-1" class="pf-btn sm mint" data-game="eat ${id} 999">Fill up</button><button type="button" tabindex="-1" class="pf-btn sm" data-game="stow food ${id}">Pack</button></div>`).join('')}</div></div>
    <div class="pq-page pf-scroll" data-page="suits" hidden><h3>Suits</h3>${SUIT_IDS.map((id) => `<div class="pq-row" data-suit="${id}">${pic('face.' + SUITS[id].figure)}<span><b>${SUITS[id].name}</b><small></small></span><button type="button" tabindex="-1" class="pf-btn sm"></button></div>`).join('')}
      <h3>Backpack <small>tap to take out</small></h3><div class="pq-pack"></div><h3>In the house</h3><div class="pq-stock">${INGREDIENT_IDS.map((id) => `<span class="pq-chip" data-stock="${id}">${pic(id)}<b></b><small>${INGREDIENTS[id].name}</small></span>`).join('')}</div></div>
    <div class="pq-page pf-scroll" data-page="buy" hidden>${UPGRADE_IDS.map((id) => `<div class="pq-row" data-up="${id}">${pic('u.' + id)}<span><b>${UPGRADES[id].name} <em></em></b><small>${UPGRADES[id].text}</small></span><button type="button" tabindex="-1" class="pf-btn sm yel" data-game="buy ${id}">${pic('corn')}<b></b></button></div>`).join('')}</div></section>`);
  const q = (s) => node.querySelector(s), all = (s) => [...node.querySelectorAll(s)], host = q('.pq-ovens'), padline = q('.pq-padline'), count = q('.pq-count'), bar = q('.pq-gut'), pack = q('.pq-pack');
  const tabs = all('[data-tab]'), pages = all('[data-page]'), foods = all('[data-food]'), suits = all('[data-suit]'), stock = all('[data-stock]'), ups = all('[data-up]');
  fillPics(node);

  /* ---- what has ever been in the basket or the house: a recipe is offered once you have had its ingredients */
  const had = (k) => !!((app.save && app.save.seen) || {})['had.' + k], known = (id) => needs(id).every(had);
  function remember(game) {
    if (!app.save) return; const seen = (app.save.seen ||= {}), k = game.kitchen, note = (i) => { if (!seen['had.' + i]) { seen['had.' + i] = 1; if (app.saveNow) app.saveNow(); } };
    for (const i of INGREDIENT_IDS) if (num(k.stock[i]) > 0 || num((game.player.basket || {})[i]) > 0) note(i);
    for (const id of RECIPE_IDS) if (num(k.pantry[id]) > 0 || k.ovens.some((o) => o.recipe === id)) needs(id).forEach(note);
  }

  /* ---- ovens */
  function build(n) {
    host.innerHTML = Array.from({ length: n }, (_, i) => `<div class="pq-oven" data-oven="${i}"><button type="button" tabindex="-1" class="pf-btn pq-recipe" data-choose="${i}" aria-label="Change what it bakes">${pic('')}<small>change</small></button>
      <button type="button" tabindex="-1" class="pf-btn tan pq-tap" data-do="tap ${i}"><span class="pq-line"><b></b><em></em></span><span class="pq-bar"><u></u><i></i></span><small>tap to hurry it</small><strong hidden></strong></button><div class="pq-choice" hidden></div></div>`).join('');
    host.dataset.n = n; choosing = -1;
    ovens = [...host.children].map((n) => ({ n, pic: n.querySelector('.pq-pic'), change: n.querySelector('.pq-recipe'), tap: n.querySelector('.pq-tap'), name: n.querySelector('.pq-line b'), left: n.querySelector('.pq-line em'), now: n.querySelector('u'), was: n.querySelector('.pq-bar i'), stop: n.querySelector('strong'), choice: n.querySelector('.pq-choice'), shown: 0, knockAt: 0 }));
  }
  const slide = (n, f) => { const s = `translateX(${((f - 1) * 100).toFixed(2)}%)`; if (n._f !== s) { n._f = s; n.style.transform = s; } };
  function paintOven(o, s, i, dt) {
    const waits = s.state !== 'bake', f = waits ? 0 : clamp01(s.t / Math.max(0.01, num(s.need, 1))); if (f < o.shown) o.shown = 0; o.shown += (f - o.shown) * Math.min(1, dt * 7);
    slide(o.now, f); slide(o.was, o.shown); setPic(o.pic, 'f.' + s.recipe); setText(o.name, (RECIPES[s.recipe] || {}).name || s.recipe); setText(o.left, waits ? '' : `${Math.max(1, Math.ceil(num(s.need) - num(s.t)))} s`);
    setOn(o.n, 'is-full', s.state === 'full'); setOn(o.n, 'is-need', s.state === 'need'); setHidden(o.stop, !waits); if (waits) setText(o.stop, s.state === 'full' ? 'Pantry full' : missing(s.recipe));
    const pick = choosing === i; setHidden(o.tap, pick); setHidden(o.choice, !pick); setOn(o.change, 'on', pick); setOn(o.n, 'is-choosing', pick);
    if (pick && setHTML(o.choice, OVEN_IDS.filter((id) => known(id) || id === s.recipe).map((id) => `<button type="button" tabindex="-1" class="pf-btn ${id === s.recipe ? 'yel' : ''}" data-game="recipe ${i} ${id}">${pic('f.' + id)}<span>${RECIPES[id].name}</span></button>`).join(''))) fillPics(o.choice);
  }
  /** A tap was felt: the lump jolts and the seconds it saved fly off. at: where the finger is (or none: the middle) */
  function knock(i, at) {
    const o = ovens[i], t = performance.now(); if (!o || node.hidden || t - o.knockAt < 45) return; o.knockAt = t; if (o.n.classList.contains('is-full') || o.n.classList.contains('is-need')) return;
    if (!o.pic.animate) return; o.pic.animate([{ transform: 'scale(1.22) rotate(-7deg)' }, { transform: 'none' }], { duration: 170, easing: 'ease-out' }); o.tap.animate([{ filter: 'brightness(1.25)' }, { filter: 'none' }], 150);
    if (document.hidden || o.n.querySelectorAll('.pq-fly').length > 7) return; const r = o.n.getBoundingClientRect(), n = el(`<s class="pq-fly">-${KITCHEN.tap} s</s>`); n.style.left = `${at ? at.x - r.left : r.width * 0.6}px`; n.style.top = `${at ? at.y - r.top : r.height * 0.4}px`; o.n.append(n);
    n.animate([{ transform: 'translate(-50%,-60%) scale(.7)', opacity: 1 }, { transform: 'translate(-50%,-230%) scale(1.15)', opacity: 0 }], { duration: 600, easing: 'ease-out' }); setTimeout(() => n.remove(), 600);
  }

  node.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]'), c = e.target.closest('[data-choose]'); if (t) tab = t.dataset.tab; if (c) choosing = choosing === +c.dataset.choose ? -1 : +c.dataset.choose; else if (!e.target.closest('[data-do]')) choosing = -1;
  });

  return {
    node, knock, remember,
    /** a bake came out while you watch */
    baked(i, recipe) { const o = ovens[i]; if (o) o.shown = 0; const f = foods.find((n) => n.dataset.food === recipe); if (f && f.animate) f.firstElementChild.animate([{ transform: 'scale(1.45)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); },
    /** for a controller: the page before or after this one; the recipes put away (true: they were open); where its mark starts */
    turn(d) { const i = TABS.findIndex(([id]) => id === tab); tab = TABS[(i + d + TABS.length) % TABS.length][0]; choosing = -1; },
    shut() { const was = choosing; choosing = -1; return was; },
    first: () => { const p = pages.find((n) => n.dataset.page === tab); return [...p.querySelectorAll('.pq-tap,.pf-btn')].find((b) => (b.matches('.pq-tap') || tab !== 'bake') && b.getClientRects().length) || tabs.find((b) => b.dataset.tab === tab); },
    reset() { tab = 'bake'; choosing = -1; },
    /** walks: with a controller that has one stick or d-pad and no more, it is walking now and not steering this */
    update(game, dt, walks) {
      const says = (k, t) => `<span>${k.map((b) => cap(padName(b))).join('')} ${t}</span>`; setHTML(padline, walks ? says(['select'], 'back to this panel') + '<span>Walk onto the mat to go out</span>' : says(['D-pad'], 'choose') + says(['a'], 'press') + (padTwo() ? '' : says(['select'], 'walk about')) + says(['lb', 'rb'], 'pages') + says(['y'], 'hurry all')); setOn(node, 'is-walking', !!walks);
      const k = game.kitchen, p = game.player, free = (p.pack || []).some((s) => !s), room = num(p.gutCap) - num(p.gutN);
      for (const b of tabs) setOn(b, 'on', b.dataset.tab === tab); for (const n of pages) setHidden(n, n.dataset.page !== tab);
      const canSew = (id) => !(p.suits || []).includes(id) && num(k.stock[SUITS[id].tuft]) >= SUITS[id].need, cost = (id) => UPGRADES[id].cost[num((game.up || {})[id])];
      setHidden(tabs[1].lastElementChild, !SUIT_IDS.some(canSew)); setHidden(tabs[2].lastElementChild, !UPGRADE_IDS.some((id) => cost(id) <= num(p.corn)));
      if (ovens.length !== k.ovens.length) build(k.ovens.length);
      if (tab === 'bake') {
        k.ovens.forEach((s, i) => paintOven(ovens[i], s, i, dt)); const full = k.pantryN >= k.cap; setText(count, `${num(k.pantryN)} / ${num(k.cap)}${full ? '  Full!' : ''}`); setOn(count, 'is-full', full); paintGut(bar, p, true);
        for (const n of foods) {
          const id = n.dataset.food, c = num(k.pantry[id]), [, words, eat, fill, stow] = n.children; setHidden(n, !c && (!!RECIPES[id].at || !known(id))); setText(words.firstElementChild, `${c} ${RECIPES[id].name}`);
          setOff(eat, !c || room < RECIPES[id].loads); setOff(fill, !c || room < RECIPES[id].loads); setOff(stow, !c || !free);
        }
      } else if (tab === 'suits') {
        for (const n of stock) setText(n.children[1], num(k.stock[n.dataset.stock]));
        for (const n of suits) {
          const id = n.dataset.suit, S = SUITS[id], own = (p.suits || []).includes(id), at = (p.pack || []).findIndex((s) => s && s.kind === 'suit' && s.id === id), b = n.lastElementChild, c = num(k.stock[S.tuft]);
          setText(n.children[1].lastElementChild, own ? S.text : `${Math.min(c, S.need)} of ${S.need}: ${INGREDIENTS[S.tuft].name.toLowerCase()}. ${S.text}`); setText(b, !own ? 'Sew' : at >= 0 ? (p.suit === id ? 'Take off' : 'Put on') : 'Pack');
          const g = !own ? `sew ${id}` : at >= 0 ? `slot ${at}` : `stow suit ${id}`; if (b.dataset.game !== g) b.dataset.game = g; setOff(b, own ? at < 0 && !free : !canSew(id)); setOn(b, 'pink', !own && canSew(id));
        }
        if (setHTML(pack, (p.pack || []).map((s, i) => `<button type="button" tabindex="-1" class="pq-slot${s ? '' : ' is-free'}" data-game="unstow ${i}" aria-label="${packName(s)}">${s ? pic(packPic(s)) : ''}</button>`).join(''))) fillPics(pack);
      } else for (const n of ups) {
        const id = n.dataset.up, U = UPGRADES[id], c = cost(id), b = n.lastElementChild; setText(n.querySelector('em'), `${num((game.up || {})[id])} / ${U.cost.length}`); setText(b.lastElementChild, c == null ? 'Done' : c); setHidden(b.firstElementChild, c == null); setOff(b, c == null || c > num(p.corn));
      }
    },
  };
}
