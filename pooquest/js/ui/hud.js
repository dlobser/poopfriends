// The HUD: light, at the edges. Hearts and the gut top left; the pantry chip, ripe garden beds, corn and pause top right; the basket, the pack and what is said at the
// bottom; for fingers a big Poop button and Jump. In the kitchen all of it keeps clear of the kitchen panel (--dock-r, --dock-b, set by index.js).
import { POOPS, POOP_IDS, INGREDIENTS, INGREDIENT_IDS, RECIPES, SUITS, KEYS, HOME } from '../core/catalog.js';
import { el, num, clamp01, btn, cap, keyName, coarse, padOn, padTwo, padName, setText, setHTML, setOn, setHidden, ICON } from './dom.js';
import { pic, setPic, fillPics } from './pics.js';
import { progress } from './cards.js';

const PROMPT = { bus: 'the bus', outhouse: 'the outhouse', cauldron: 'the pot', seamstress: 'the Seamstress', ride: 'ask for a lift', skip: 'skip' };
/** what each kind looks like in the belly: the poops' own colours are all brown, so one in three is lighter and one darker */
const shade = (id, i) => { const c = num(POOPS[id].color), k = [1.25, 0.85, 1.75][i % 3]; return `rgb(${[c >> 16, c >> 8 & 255, c & 255].map((v) => Math.min(255, Math.round(v * k))).join(',')})`; };
/** A gut drawn as loads by kind: used as the belly here (up) and as a bar in the kitchen (across). */
export const gutHTML = (cls) => `<div class="pq-gut ${cls}">${POOP_IDS.map((id, i) => `<i style="background-color:${shade(id, i)}"></i>`).join('')}<b></b></div>`;
export function paintGut(n, p, across) {
  const c = Math.max(1, num(p.gutCap, 1)); POOP_IDS.forEach((id, i) => { const s = `${(num((p.gut || {})[id]) / c * 100).toFixed(1)}%`, x = n.children[i]; if (x._s !== s) { x._s = s; x.style[across ? 'width' : 'height'] = s; } });
  setText(n.lastElementChild, `${num(p.gutN)} / ${num(p.gutCap)}`); setOn(n, 'is-full', p.gutN >= p.gutCap); setOn(n, 'is-empty', !p.gutN);
}
/** The picture of what is in a pack slot */
export const packPic = (s) => (!s ? '' : s.kind === 'suit' ? 'face.' + (SUITS[s.id] || {}).figure : 'f.' + s.id);
export const packName = (s) => (!s ? 'Empty' : ((s.kind === 'suit' ? SUITS : RECIPES)[s.id] || {}).name || s.id);

export function createHud() {
  const node = el(`<div class="pq-hud" hidden><u class="pq-edge"></u>
    <div class="pq-tl"><div class="pq-hearts" role="img" aria-label="Hearts"></div><div class="pq-belly">${gutHTML('is-belly')}<div class="pq-kinds">${POOP_IDS.map((id) => `<button type="button" tabindex="-1" class="pf-btn" data-game="select ${id}" aria-label="${POOPS[id].name}">${pic('p.' + id)}<b></b></button>`).join('')}</div></div></div>
    <div class="pq-tr"><span class="pq-chip pq-found" aria-label="Friends found">${pic('bus')}<b></b></span><span class="pq-chip pq-corn">${pic('corn')}<b></b></span><span class="pq-chip pq-ripe" aria-label="Ripe garden beds" hidden>${pic('u.garden')}<b></b></span><span class="pq-chip pq-shelf">${pic('pantry')}<b></b></span>${btn('pause', ICON.pause, 'icon', 'tabindex="-1" aria-label="Pause"')}</div>
    <div class="pq-bottom"><p class="pf-toast pq-hint" hidden></p><button type="button" tabindex="-1" class="pf-btn yel pq-prompt" data-game="use" hidden></button><div class="pq-bags"><div class="pq-chip pq-basket" hidden></div><p class="pq-bagline" hidden></p><div class="pq-pack"></div></div></div>
    <div class="pq-thumbs"><button type="button" tabindex="-1" class="pf-btn sky" data-do="jump">Jump</button><button type="button" tabindex="-1" class="pf-btn pink pq-poop" data-do="poop">${pic('p.' + POOP_IDS[0])}Poop</button></div></div>`);
  const q = (s) => node.querySelector(s), hearts = q('.pq-hearts'), gut = q('.pq-gut'), kinds = [...node.querySelectorAll('.pq-kinds button')], corn = q('.pq-corn b'), shelf = q('.pq-shelf'), ripe = q('.pq-ripe'), found = q('.pq-found b'), hint = q('.pq-hint'), prompt = q('.pq-prompt'), basket = q('.pq-basket'), pack = q('.pq-pack'), bagline = q('.pq-bagline'), thumbs = q('.pq-thumbs'), poop = q('.pq-poop'), edge = q('.pq-edge');
  const parts = [...node.querySelectorAll('.pq-tl,.pq-tr,.pq-ripe,.pq-hint,.pq-prompt,.pq-bags,.pq-thumbs')]; let hurt = 0;
  fillPics(node);
  return {
    node, parts, hurt() { hurt = 1; },
    /** bag: the backpack's mark (packpad.js). chord: the left trigger is held */
    update(game, dt, line, bag, chord) {
      const p = game.player || {}, k = game.kitchen || {}, home = game.area === HOME;
      const hp = Math.max(0, num(p.hp)), max = Math.max(1, num(p.hpMax, 3)); if (setHTML(hearts, Array.from({ length: Math.min(12, max) }, (_, i) => pic(i < hp ? 'heart' : 'heart.empty')).join(''))) fillPics(hearts);
      paintGut(gut, p, false); kinds.forEach((b, i) => { const id = POOP_IDS[i], n = num((p.gut || {})[id]); setText(b.lastElementChild, n); setOn(b, 'is-sel', p.sel === id); setOn(b, 'is-none', !n); if (POOPS[id].late) setHidden(b, !n && !num((game.stats || {})['ate.fondue'])); });
      setHidden(gut.closest('.pq-belly'), home || !!game.scene); setHidden(shelf, home);      /* the kitchen panel shows both, and here they would cover the ovens */
      const f = progress(game); setText(found, `${f.n} / ${f.of}`); setText(corn, num(p.corn)); setText(shelf.lastElementChild, `${num(k.pantryN)} / ${num(k.cap)}`); setOn(shelf, 'is-full', k.pantryN >= k.cap);
      const beds = (game.garden || []).filter((b) => b && b.state === 2).length; setHidden(ripe, !beds); setText(ripe.lastElementChild, beds);
      const things = INGREDIENT_IDS.filter((id) => num((p.basket || {})[id]) > 0); setHidden(basket, !things.length); if (setHTML(basket, things.map((id) => `<span aria-label="${INGREDIENTS[id].name}">${pic(id)}<b>${p.basket[id]}</b></span>`).join(''))) fillPics(basket);
      const slots = p.pack || [], pad = !coarse() && padOn(), any = pad && !!bag && !home && slots.some(Boolean), two = padTwo(), mark = any ? bag.at : -1;
      const tag = (i) => (!pad ? (coarse() ? '' : i + 1) : chord ? (i < 4 ? padName('abxy'[i]) : '') : i !== mark ? '' : bag.open ? padName('a') : two ? '\u25B2' : padName('select'));
      setHidden(bagline, !any || chord); if (any) setHTML(bagline, bag.open ? `${cap(padName('a'))} ${bag.verb(p)} ${slots.filter(Boolean).length > 1 ? `${cap(padName('select'))} next` : ''}` : two ? `${cap('\u25B2')} ${bag.verb(p)} ${slots.filter(Boolean).length > 1 ? `${cap('\u25C0 \u25B6')} choose` : ''}` : `${cap(padName('select'))} backpack`);
      if (setHTML(pack, slots.map((s, i) => `<button type="button" tabindex="-1" class="pq-slot${s ? '' : ' is-free'}${s && s.kind === 'suit' && p.suit === s.id ? ' is-worn' : ''}${i === mark ? (bag.open ? ' is-marked is-open' : ' is-marked') : ''}" data-game="slot ${i}" aria-label="${packName(s)}">${s ? pic(packPic(s)) : ''}${tag(i) ? `<b>${tag(i)}</b>` : ''}</button>`).join(''))) fillPics(pack);
      setHidden(hint, !line); if (line) setText(hint, line);
      setHidden(prompt, !p.prompt); if (p.prompt) setHTML(prompt, `${coarse() ? '' : cap(padOn() ? padName('x') : keyName(KEYS.use[0])) + ' '}${PROMPT[p.prompt] || p.prompt}`);
      setHidden(thumbs, !coarse() || home); setPic(poop.firstElementChild, 'p.' + (p.sel || POOP_IDS[0])); setOn(poop, 'is-none', !p.gutN);
      hurt = Math.max(0, hurt - dt * 2.2); const low = hp === 1 && max > 1 ? 0.35 : 0, o = (num(p.out) > 0 ? 1 : clamp01(Math.max(hurt, low))).toFixed(2); if (edge._o !== o) { edge._o = o; edge.style.opacity = o; }
    },
  };
}
